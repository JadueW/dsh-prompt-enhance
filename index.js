/**
 * Prompt Studio — Host half.
 *
 * Registers one authenticated, exact-path route used by the composer UI. The
 * route owns a single streaming model call through the Harness `llm` service.
 * It never reads files, writes files, or adds a message to a Session.
 */

import {
  CLARIFY_SYSTEM_PROMPT,
  PROMPT_LIMITS,
  SYSTEM_PROMPT,
  buildClarifyMessage,
  buildUserMessage,
  cleanErrorMessage,
  countChars,
  finalizeEnhanced,
  normalizeClarifyAnswers,
  normalizeContext,
  normalizeMode,
  normalizeCustomModes,
  parseClarification,
  validateCustomModes,
} from './prompt.js'
import { readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'

export const name = 'dsh-prompt-studio'

export const ROUTE_PATH = '/prompt-studio/api/enhance'
export const MODES_PATH = '/prompt-studio/api/modes'
export const CONTEXT_PATH = '/prompt-studio/api/context'

export const DEFAULT_CONFIG = Object.freeze({
  provider: '',
  model: '',
  timeoutMs: 90_000,
  maxInputChars: 12_000,
  maxOutputTokens: 4_096,
  temperature: 0.3,
  useAuxiliaryModel: false,
  customModes: [],
})

const LIMITS = Object.freeze({
  timeoutMs: [1_000, 300_000],
  maxInputChars: [1_000, 50_000],
  maxOutputTokens: [256, 16_384],
  temperature: [0, 2],
})

const MAX_REQUEST_BYTES = 512 * 1024
const MAX_CONTEXT_FILE_BYTES = 64 * 1024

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

      if (value.useAuxiliaryModel !== undefined) {
        if (typeof value.useAuxiliaryModel !== 'boolean') {
          issues.push(configIssue('useAuxiliaryModel', 'useAuxiliaryModel must be a boolean.'))
        } else {
          result.useAuxiliaryModel = value.useAuxiliaryModel
        }
      }

      if (value.customModes !== undefined) {
        const checked = validateCustomModes(value.customModes)
        for (const issue of checked.issues) issues.push(configIssue(issue.path, issue.message))
        result.customModes = checked.modes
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
  if (typeof value.useAuxiliaryModel === 'boolean') result.useAuxiliaryModel = value.useAuxiliaryModel
  if (value.customModes !== undefined) result.customModes = normalizeCustomModes(value.customModes)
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

const auxiliarySlots = new WeakMap()

/**
 * Bind our optional auxiliary task through the installed AuxiliaryModel class.
 * The class is reached through the live service because plugin bundles do not
 * need to import a DSH-internal package. On 0.3, or when the service is absent,
 * callers fall back to the primary/session model.
 */
function getAuxiliarySlot(ctx) {
  if (!ctx || (typeof ctx !== 'object' && typeof ctx !== 'function')) return null
  if (auxiliarySlots.has(ctx)) return auxiliarySlots.get(ctx)
  const service = ctx.get?.('auxiliaryModel')
  const bindSlot = service && service.constructor && service.constructor.bindSlot
  if (typeof bindSlot !== 'function') return null
  try {
    const slot = bindSlot.call(service.constructor, ctx, {
      id: 'prompt-studio',
      label: { en: 'Prompt Studio', zh: '提示词工坊' },
      defaultModel: 'auxiliary',
      defaultEffort: 'lowest',
    }, 'builtin')
    if (!slot || typeof slot.resolve !== 'function') return null
    auxiliarySlots.set(ctx, slot)
    return slot
  } catch {
    return null
  }
}

/**
 * Resolve the model route for this request:
 * row provider/model (only when both are set) → the Session's current model →
 * the profile's default model for new Sessions. When requested through the
 * official auxiliary-model task slot, the task may redirect that primary route.
 */
export async function resolveRoute(ctx, config, sessionId, signal, options = {}) {
  let selection
  let source = 'default'
  if (sessionId) {
    try {
      selection = ctx.get?.('agents')?.get?.(sessionId)?.model?.current?.()
      if (selection) source = 'session'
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
  let provider = override ? config.provider : selection?.provider
  let model = override ? config.model : selection?.model
  if (typeof provider !== 'string' || provider === '' || typeof model !== 'string' || model === '') return undefined
  if (override) source = 'custom'

  const useAuxiliary = !override && (typeof options.useAuxiliaryModel === 'boolean'
    ? options.useAuxiliaryModel
    : Boolean(config.useAuxiliaryModel))
  let auxiliaryConfigure
  if (useAuxiliary) {
    const slot = getAuxiliarySlot(ctx)
    if (slot) {
      let chosen
      try {
        chosen = await slot.resolve({ provider, model }, signal)
      } catch (error) {
        if (signal?.aborted) throw signal.reason ?? error
        throw error
      }
      if (chosen && chosen.route && typeof chosen.route.provider === 'string' && typeof chosen.route.model === 'string') {
        provider = chosen.route.provider
        model = chosen.route.model
        source = 'auxiliary'
        if (typeof chosen.configure === 'function') auxiliaryConfigure = chosen.configure
      }
    }
  }

  let modelName = model
  let reasoningEffort
  const llm = ctx.get?.('llm')
  let info
  if (llm && typeof llm.resolveModelInfo === 'function') {
    try {
      info = await llm.resolveModelInfo(provider, model, signal)
      if (info && typeof info.name === 'string' && info.name !== '') modelName = info.name
    } catch {
      if (signal?.aborted) throw signal.reason ?? new Error('Request aborted')
      // Discovery is optional. A route that cannot be inspected may still stream.
    }
  }
  if (info) {
    if (auxiliaryConfigure) {
      // Honor the task row's configured effort policy (shared model effort,
      // task override, or the declared "lowest" default). An explicitly
      // unsupported override rejects here rather than silently using another
      // effort or provider.
      const controls = auxiliaryConfigure({}, info)
      if (controls && typeof controls.reasoningEffort === 'string') reasoningEffort = controls.reasoningEffort
    } else {
      reasoningEffort = chooseReasoningEffort(info)
    }
  }

  return {
    provider,
    model,
    name: modelName,
    source,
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

    const action = payload.action === undefined || payload.action === 'enhance'
      ? 'enhance'
      : payload.action === 'clarify' ? 'clarify' : null
    if (action === null) {
      sendJson(res, 400, { error: failure('invalid_request', 'action must be "enhance" or "clarify".') })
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

    const mode = normalizeMode(payload.mode, options.customModes)
    const sessionId = typeof payload.sessionId === 'string' && payload.sessionId.length <= 256
      ? payload.sessionId
      : undefined
    const feedback = typeof payload.feedback === 'string' ? payload.feedback.trim() : ''
    if (countChars(feedback) > PROMPT_LIMITS.feedbackChars) {
      sendJson(res, 413, { error: failure('feedback_too_long', `Feedback must be at most ${PROMPT_LIMITS.feedbackChars} characters.`, { maxFeedbackChars: PROMPT_LIMITS.feedbackChars }) })
      return
    }
    const previous = typeof payload.previous === 'string' ? payload.previous : ''
    if (countChars(previous) > PROMPT_LIMITS.previousChars) {
      sendJson(res, 413, { error: failure('previous_too_long', 'The previous rewrite is too long to revise.', { maxPreviousChars: PROMPT_LIMITS.previousChars }) })
      return
    }
    if (payload.context !== undefined && !Array.isArray(payload.context)) {
      sendJson(res, 400, { error: failure('invalid_request', 'context must be an array.') })
      return
    }
    const rawContext = Array.isArray(payload.context) ? payload.context : []
    if (rawContext.length > PROMPT_LIMITS.contextItems) {
      sendJson(res, 413, { error: failure('context_too_long', `At most ${PROMPT_LIMITS.contextItems} context items are allowed.`, { maxContextItems: PROMPT_LIMITS.contextItems }) })
      return
    }
    let rawContextChars = 0
    for (const item of rawContext) {
      if (item && typeof item === 'object' && typeof item.text === 'string') {
        const itemChars = countChars(item.text)
        if (itemChars > PROMPT_LIMITS.contextItemChars) {
          sendJson(res, 413, { error: failure('context_too_long', `One context item must be at most ${PROMPT_LIMITS.contextItemChars} characters.`, { maxContextItemChars: PROMPT_LIMITS.contextItemChars }) })
          return
        }
        rawContextChars += itemChars
      }
    }
    if (rawContextChars > PROMPT_LIMITS.contextChars) {
      sendJson(res, 413, { error: failure('context_too_long', `Reference context must be at most ${PROMPT_LIMITS.contextChars} characters in total.`, { maxContextChars: PROMPT_LIMITS.contextChars }) })
      return
    }
    const context = normalizeContext(rawContext)
    const clarifyAnswers = action === 'enhance' ? normalizeClarifyAnswers(payload.clarifyAnswers) : []
    const useAuxiliaryModel = typeof payload.useAuxiliaryModel === 'boolean'
      ? payload.useAuxiliaryModel
      : options.useAuxiliaryModel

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
        route = await abortable(resolveRoute(ctx, options, sessionId, abort.signal, { useAuxiliaryModel }), abort.signal)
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
        action,
        mode,
        model: {
          provider: route.provider,
          model: route.model,
          name: route.name,
          source: route.source,
          ...(route.reasoningEffort === undefined ? {} : { reasoningEffort: route.reasoningEffort }),
        },
        maxInputChars: options.maxInputChars,
      })

      const system = action === 'clarify' ? CLARIFY_SYSTEM_PROMPT : SYSTEM_PROMPT
      const userText = action === 'clarify'
        ? buildClarifyMessage(text, mode, { customModes: options.customModes, context })
        : buildUserMessage(text, mode, {
            customModes: options.customModes,
            context,
            feedback,
            previous,
            clarifyAnswers,
          })
      let raw = ''
      let failureReason
      let finishKind
      try {
        const stream = llm.stream({
          provider: route.provider,
          model: route.model,
          ...(route.reasoningEffort === undefined ? {} : { reasoningEffort: route.reasoningEffort }),
          system,
          messages: [
            { role: 'user', content: [{ type: 'text', text: userText }] },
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

      if (action === 'clarify') {
        const parsed = parseClarification(raw)
        if (!parsed.ok) {
          writeEvent(res, { type: 'error', error: failure('clarify_failed', parsed.error) })
          return
        }
        writeEvent(res, { type: 'done', action: 'clarify', questions: parsed.questions })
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

/** Safe, read-only capabilities and limits for the Client. */
export function createModesHandler(ctx, config = {}) {
  const options = normalizeConfig(config)
  return (req, res) => {
    if (req.method !== 'GET') {
      res.writeHead(405, { allow: 'GET', 'cache-control': 'no-store' })
      res.end()
      return
    }
    sendJson(res, 200, {
      customModes: options.customModes.map(({ id, name, description }) => ({ id, name, description })),
      // An explicit provider+model pair always wins, so do not offer a toggle
      // that could not change the route.
      auxiliaryAvailable: !(options.provider && options.model) && getAuxiliarySlot(ctx) !== null,
      defaultUseAuxiliary: options.useAuxiliaryModel,
      limits: {
        contextItems: PROMPT_LIMITS.contextItems,
        contextChars: PROMPT_LIMITS.contextChars,
        contextItemChars: PROMPT_LIMITS.contextItemChars,
        feedbackChars: PROMPT_LIMITS.feedbackChars,
      },
    })
  }
}

/**
 * Read one explicitly chosen UTF-8 file from the current session's local
 * workspace. This route never scans directories and never accepts paths that
 * escape the session working directory. Remote execution hosts are rejected.
 */
export function createContextHandler(ctx) {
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
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      sendJson(res, 400, { error: failure('invalid_request', 'The request body must be a JSON object.') })
      return
    }
    const sessionId = typeof payload.sessionId === 'string' && payload.sessionId.length <= 256 ? payload.sessionId : ''
    const requested = typeof payload.path === 'string' ? payload.path.trim() : ''
    if (sessionId === '' || requested === '' || requested.length > 512 || requested.includes('\0')) {
      sendJson(res, 400, { error: failure('invalid_request', 'Provide a session id and a workspace file path.') })
      return
    }

    const wd = ctx.get?.('workingDirectory')
    const agent = ctx.get?.('agents')?.get?.(sessionId)
    let cwd = ''
    let remote = false
    try {
      if (agent && agent.session && wd) {
        cwd = wd.get?.(agent.session) || ''
        remote = Boolean(wd.host?.(agent.session))
      }
    } catch {
      cwd = ''
    }
    if (remote) {
      sendJson(res, 503, { error: failure('context_unavailable', 'File context is currently available for local workspaces only.') })
      return
    }
    if (cwd === '') {
      sendJson(res, 503, { error: failure('context_unavailable', 'The current workspace directory is unavailable.') })
      return
    }

    const absolute = path.isAbsolute(requested) ? path.resolve(requested) : path.resolve(cwd, requested)
    const relative = path.relative(cwd, absolute)
    if (relative === '' || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      sendJson(res, 400, { error: failure('context_outside_workspace', 'Choose a file inside the current workspace.') })
      return
    }

    try {
      const cwdReal = await realpath(cwd)
      const real = await realpath(absolute)
      const realRelative = path.relative(cwdReal, real)
      if (realRelative === '' || realRelative === '..' || realRelative.startsWith(`..${path.sep}`) || path.isAbsolute(realRelative)) {
        sendJson(res, 400, { error: failure('context_outside_workspace', 'Choose a file inside the current workspace.') })
        return
      }
      const info = await stat(real)
      if (!info.isFile()) {
        sendJson(res, 400, { error: failure('context_not_file', 'Only regular files can be added as context.') })
        return
      }
      if (info.size > MAX_CONTEXT_FILE_BYTES) {
        sendJson(res, 413, { error: failure('context_too_large', 'That file is too large to add as reference context.', { maxBytes: MAX_CONTEXT_FILE_BYTES }) })
        return
      }
      const bytes = await readFile(real)
      if (bytes.length > MAX_CONTEXT_FILE_BYTES) {
        sendJson(res, 413, { error: failure('context_too_large', 'That file is too large to add as reference context.', { maxBytes: MAX_CONTEXT_FILE_BYTES }) })
        return
      }
      if (bytes.includes(0)) {
        sendJson(res, 415, { error: failure('context_binary', 'Binary files cannot be added as reference context.') })
        return
      }
      const text = bytes.toString('utf8').replace(/\r\n?/g, '\n').trim()
      if (text === '') {
        sendJson(res, 400, { error: failure('context_empty', 'That file is empty.') })
        return
      }
      const limit = PROMPT_LIMITS.contextItemChars
      const truncated = countChars(text) > limit
      const clipped = truncated ? Array.from(text).slice(0, limit).join('').trim() : text
      sendJson(res, 200, {
        label: path.basename(absolute),
        path: relative.split(path.sep).join('/'),
        text: clipped,
        bytes: Buffer.byteLength(clipped, 'utf8'),
        fileBytes: info.size,
        truncated,
      })
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        sendJson(res, 404, { error: failure('context_not_found', 'That file was not found in the current workspace.') })
        return
      }
      sendJson(res, 503, { error: failure('context_unavailable', cleanErrorMessage(error, 'Could not read that workspace file.')) })
    }
  }

  return (req, res) => {
    void handle(req, res).catch((error) => {
      if (res.writableEnded || res.destroyed) return
      sendJson(res, 500, { error: failure('internal_error', cleanErrorMessage(error, 'Prompt Studio could not read that file.')) })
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
    scope.effect(
      () => scope.webServer.register({
        kind: 'exact',
        path: MODES_PATH,
        handler: createModesHandler(ctx, options),
      }),
      'prompt-studio: read-only mode metadata route',
    )
    scope.effect(
      () => scope.webServer.register({
        kind: 'exact',
        path: CONTEXT_PATH,
        handler: createContextHandler(ctx),
      }),
      'prompt-studio: explicit workspace context route',
    )
  })
}
