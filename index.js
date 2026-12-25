/**
 * Prompt Studio — Host half.
 *
 * Registers one authenticated, exact-path route used by the composer UI. The
 * route owns a single streaming model call through the Harness `llm` service.
 * It never reads files, writes files, or adds a message to a Session.
 */

import {
  SYSTEM_PROMPT,
  buildUserMessage,
  cleanErrorMessage,
  countChars,
  finalizeEnhanced,
  normalizeMode,
} from './prompt.js'

export const name = 'dsh-prompt-studio'

export const ROUTE_PATH = '/prompt-studio/api/enhance'

export const DEFAULT_CONFIG = Object.freeze({
  provider: '',
  model: '',
  timeoutMs: 90_000,
  maxInputChars: 12_000,
  maxOutputTokens: 4_096,
  temperature: 0.3,
})

const LIMITS = Object.freeze({
  timeoutMs: [1_000, 300_000],
  maxInputChars: [1_000, 50_000],
  maxOutputTokens: [256, 16_384],
  temperature: [0, 2],
})

const MAX_REQUEST_BYTES = 512 * 1024

function configIssue(path, message) {
  return { message, path: [{ key: path }] }
}

/**
 * Validate the row config through Standard Schema v1. Cordis validates
 * `Config` synchronously before `apply`, so a simple own implementation keeps
 * the bundle dependency-free and still gives useful diagnostics.
 */
export const Config = {
  '~standard': {
    version: 1,
    vendor: 'dsh-prompt-studio',
    validate(value) {
      if (value === undefined || value === null) value = {}
      if (typeof value !== 'object' || Array.isArray(value)) {
        return { issues: [configIssue('', 'Config must be an object.')] }
      }
      const issues = []
      const result = { ...DEFAULT_CONFIG }

      for (const key of ['provider', 'model']) {
        if (value[key] === undefined) continue
        if (typeof value[key] !== 'string') {
          issues.push(configIssue(key, `${key} must be a string.`))
          continue
        }
        result[key] = value[key].trim()
      }

      for (const key of Object.keys(LIMITS)) {
        if (value[key] === undefined) continue
        const number = value[key]
        const [min, max] = LIMITS[key]
        if (typeof number !== 'number' || !Number.isFinite(number) || number < min || number > max) {
          issues.push(configIssue(key, `${key} must be a number from ${min} to ${max}.`))
          continue
        }
        result[key] = number
      }

      return issues.length > 0 ? { issues } : { value: result }
    },
  },
}

/** Normalize a row config without relying on Cordis validation having run. */
export function normalizeConfig(value) {
  const result = { ...DEFAULT_CONFIG }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result
  for (const key of ['provider', 'model']) {
    if (typeof value[key] === 'string') result[key] = value[key].trim()
  }
  for (const key of Object.keys(LIMITS)) {
    const number = value[key]
    const [min, max] = LIMITS[key]
    if (typeof number === 'number' && Number.isFinite(number) && number >= min && number <= max) {
      result[key] = number
    }
  }
  return result
}

function failure(code, message, details) {
  return { code, message, ...(details === undefined ? {} : { details }) }
}

function timeoutFailure(timeoutMs) {
  return failure('timeout', `Optimization took longer than ${Math.max(1, Math.round(timeoutMs / 1000))} seconds.`)
}

/** Reject promptly when the signal aborts, even if the wrapped call ignores it. */
function abortable(promise, signal) {
  if (signal.aborted) return Promise.reject(signal.reason ?? new Error('Request aborted'))
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason ?? new Error('Request aborted'))
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (error) => {
        signal.removeEventListener('abort', onAbort)
        reject(error)
      },
    )
  })
}

function sendJson(res, status, body) {
  if (res.writableEnded || res.destroyed) return
  const encoded = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(encoded),
  })
  res.end(encoded)
}

function writeEvent(res, event) {
  if (res.writableEnded || res.destroyed) return
  res.write(`${JSON.stringify(event)}\n`)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      if (tooLarge) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > MAX_REQUEST_BYTES) {
        tooLarge = true
        chunks.length = 0
        return
      }
      chunks.push(buffer)
    })
    req.on('end', () => {
      if (tooLarge) {
        reject(failure('body_too_large', 'The request body is too large.'))
        return
      }
      const raw = Buffer.concat(chunks).toString('utf8')
      try {
        resolve(raw === '' ? undefined : JSON.parse(raw))
      } catch {
        reject(failure('invalid_json', 'The request body must be valid JSON.'))
      }
    })
    req.on('error', (error) => {
      reject(failure('invalid_request', cleanErrorMessage(error, 'Could not read the request body.')))
    })
  })
}

function contentTypeOf(req) {
  const header = req.headers?.['content-type']
  return typeof header === 'string' ? header.toLowerCase() : ''
}

/** Pick the least expensive useful reasoning level the resolved model offers. */
function chooseReasoningEffort(info) {
  const efforts = info?.reasoning?.efforts
  if (!Array.isArray(efforts) || efforts.length === 0) return undefined
  const ids = efforts.map(effort => (typeof effort?.id === 'string' ? effort.id : String(effort?.id ?? '')))
  for (const candidate of ['low', 'off', 'minimal']) {
    if (ids.includes(candidate)) return candidate
  }
  return undefined
}

/**
 * Resolve the model route for this request:
 * row provider/model (only when both are set) → the Session's current model →
 * the profile's default model for new Sessions.
 */
export async function resolveRoute(ctx, config, sessionId, signal) {
  let selection
  if (sessionId) {
    try {
      selection = ctx.get?.('agents')?.get?.(sessionId)?.model?.current?.()
    } catch {
      // A stale or malformed Session id falls through to the profile default.
    }
  }
  if (!selection) {
    try {
      selection = ctx.get?.('agentDefaultModel')?.currentSelection?.()
    } catch {
      // Missing default-model service is reported as no available model below.
    }
  }

  const override = Boolean(config.provider && config.model)
  const provider = override ? config.provider : selection?.provider
  const model = override ? config.model : selection?.model
  if (typeof provider !== 'string' || provider === '' || typeof model !== 'string' || model === '') return undefined

  let modelName = model
  let reasoningEffort
  const llm = ctx.get?.('llm')
  if (llm && typeof llm.resolveModelInfo === 'function') {
    try {
      const info = await llm.resolveModelInfo(provider, model, signal)
      if (info && typeof info.name === 'string' && info.name !== '') modelName = info.name
      reasoningEffort = chooseReasoningEffort(info)
    } catch {
      if (signal?.aborted) throw signal.reason ?? new Error('Request aborted')
      // Discovery is optional. A route that cannot be inspected may still stream.
    }
  }

  return {
    provider,
    model,
    name: modelName,
    ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
  }
}

function modelError(message, details) {
  return failure('model_unavailable', message, details)
}

/**
 * Build the HTTP handler. Kept exported so the handler can be tested against a
 * fake `ctx` without mounting the bundle in a live profile.
 */
export function createEnhanceHandler(ctx, config = {}) {
  const options = normalizeConfig(config)

  async function handle(req, res) {
    if (req.method !== 'POST') {
      res.writeHead(405, { allow: 'POST', 'cache-control': 'no-store' })
      res.end()
      return
    }
    if (!contentTypeOf(req).includes('application/json')) {
      sendJson(res, 415, { error: failure('unsupported_media_type', 'Send the request as application/json.') })
      return
    }

    let payload
    try {
      payload = await readBody(req)
    } catch (error) {
      const issue = error && typeof error.code === 'string' ? error : failure('invalid_request', cleanErrorMessage(error))
      sendJson(res, issue.code === 'body_too_large' ? 413 : 400, { error: issue })
      return
    }
    if (payload === undefined || payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
      sendJson(res, 400, { error: failure('invalid_request', 'The request body must be a JSON object.') })
      return
    }

    const text = typeof payload.text === 'string' ? payload.text : ''
    if (text.trim() === '') {
      sendJson(res, 400, { error: failure('empty_input', 'Write a draft before optimizing it.') })
      return
    }
    const inputChars = countChars(text)
    if (inputChars > options.maxInputChars) {
      sendJson(res, 413, {
        error: failure('too_long', `The draft is too long (${inputChars} characters).`, {
          maxInputChars: options.maxInputChars,
          inputChars,
        }),
      })
      return
    }

    const mode = normalizeMode(payload.mode)
    const sessionId = typeof payload.sessionId === 'string' && payload.sessionId.length <= 256
      ? payload.sessionId
      : undefined

    const abort = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      abort.abort()
    }, options.timeoutMs)
    const onAbort = () => abort.abort()
    const onClose = () => {
      if (!res.writableEnded) abort.abort()
    }
    req.on('aborted', onAbort)
    res.on('close', onClose)

    try {
      const llm = ctx.get?.('llm')
      if (!llm || typeof llm.stream !== 'function') {
        sendJson(res, 503, { error: modelError('The model service is not available in this profile.') })
        return
      }

      let route
      try {
        route = await abortable(resolveRoute(ctx, options, sessionId, abort.signal), abort.signal)
      } catch (error) {
        if (timedOut) {
          sendJson(res, 504, { error: timeoutFailure(options.timeoutMs) })
          return
        }
        if (abort.signal.aborted) return
        sendJson(res, 503, { error: modelError(cleanErrorMessage(error, 'Could not resolve a model.')) })
        return
      }
      if (abort.signal.aborted) {
        if (timedOut) sendJson(res, 504, { error: timeoutFailure(options.timeoutMs) })
        return
      }
      if (!route) {
        sendJson(res, 503, { error: modelError('No model is selected. Choose a model in the composer and try again.') })
        return
      }

      res.writeHead(200, {
        'content-type': 'application/x-ndjson; charset=utf-8',
        'cache-control': 'no-store',
        'x-accel-buffering': 'no',
      })
      res.flushHeaders?.()
      writeEvent(res, {
        type: 'start',
        mode,
        model: {
          provider: route.provider,
          model: route.model,
          name: route.name,
          ...(route.reasoningEffort === undefined ? {} : { reasoningEffort: route.reasoningEffort }),
        },
        maxInputChars: options.maxInputChars,
      })

      let raw = ''
      let failureReason
      let finishKind
      try {
        const stream = llm.stream({
          provider: route.provider,
          model: route.model,
          ...(route.reasoningEffort === undefined ? {} : { reasoningEffort: route.reasoningEffort }),
          system: SYSTEM_PROMPT,
          messages: [
            { role: 'user', content: [{ type: 'text', text: buildUserMessage(text, mode) }] },
          ],
          temperature: options.temperature,
          maxTokens: options.maxOutputTokens,
          signal: abort.signal,
        })
        for await (const chunk of stream) {
          if (abort.signal.aborted) break
          if (!chunk || typeof chunk !== 'object') continue
          if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
            raw += chunk.text
            writeEvent(res, { type: 'delta', text: chunk.text })
          } else if (chunk.type === 'finish') {
            finishKind = chunk.reason?.kind
            if (finishKind === 'error' || finishKind === 'aborted') {
              failureReason = chunk.reason?.failure
            }
          }
        }
      } catch (error) {
        if (!abort.signal.aborted) {
          failureReason = { message: cleanErrorMessage(error), code: typeof error?.code === 'string' ? error.code : 'llm_error' }
        }
      }

      if (timedOut) {
        writeEvent(res, {
          type: 'error',
          error: timeoutFailure(options.timeoutMs),
        })
        return
      }
      if (abort.signal.aborted) return
      if (failureReason) {
        const failureMessage = cleanErrorMessage(failureReason.message, 'The model request failed.')
        writeEvent(res, {
          type: 'error',
          error: failure('llm_error', failureMessage, {
            providerCode: typeof failureReason.code === 'string' ? failureReason.code : undefined,
            status: typeof failureReason.status === 'number' ? failureReason.status : undefined,
          }),
        })
        return
      }
      if (finishKind === 'max-tokens') {
        writeEvent(res, {
          type: 'error',
          error: failure('truncated', 'The result reached the output limit before it finished.', {
            maxOutputTokens: options.maxOutputTokens,
          }),
        })
        return
      }

      const final = finalizeEnhanced(raw)
      if (!final.ok) {
        writeEvent(res, { type: 'error', error: failure(final.code, final.error) })
        return
      }
      writeEvent(res, {
        type: 'done',
        text: final.text,
        originalChars: inputChars,
        enhancedChars: countChars(final.text),
      })
    } finally {
      clearTimeout(timer)
      req.off('aborted', onAbort)
      res.off('close', onClose)
      if (!res.writableEnded && !res.destroyed) {
        try {
          res.end()
        } catch {
          // The peer may have closed between the check and end().
        }
      }
    }
  }

  return (req, res) => {
    void handle(req, res).catch((error) => {
      if (res.writableEnded || res.destroyed) return
      const issue = failure('internal_error', cleanErrorMessage(error, 'Prompt Studio could not finish the request.'))
      if (res.headersSent) {
        writeEvent(res, { type: 'error', error: issue })
        try {
          res.end()
        } catch {
          // Already closed.
        }
      } else {
        sendJson(res, 500, { error: issue })
      }
    })
  }
}

export function apply(ctx, config = {}) {
  const options = normalizeConfig(config)
  // The UI route is optional: a Host composition without a Web/Desktop server
  // still loads cleanly and simply has no composer feature to call.
  ctx.inject(['webServer'], (scope) => {
    scope.effect(
      () => scope.webServer.register({
        kind: 'exact',
        path: ROUTE_PATH,
        handler: createEnhanceHandler(ctx, options),
      }),
      'prompt-studio: authenticated enhancement route',
    )
  })
}
