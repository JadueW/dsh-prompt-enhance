import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable, Writable } from 'node:stream'
import { once } from 'node:events'

import { Config, DEFAULT_CONFIG, apply, createEnhanceHandler, createModesHandler, normalizeConfig, resolveRoute, ROUTE_PATH } from '../index.js'

function makeResponse() {
  const chunks = []
  let resolveDone
  const done = new Promise((resolve) => { resolveDone = resolve })

  class Response extends Writable {
    constructor() {
      super({
        write: (chunk, _encoding, callback) => {
          chunks.push(Buffer.from(chunk))
          callback()
        },
      })
      this.statusCode = 0
      this.headers = {}
      this.headersSent = false
    }

    writeHead(status, headers = {}) {
      this.statusCode = status
      this.headers = { ...headers }
      this.headersSent = true
      return this
    }

    flushHeaders() {
      this.headersSent = true
    }
  }

  const res = new Response()
  res.on('finish', () => resolveDone())
  res.on('close', () => resolveDone())
  return {
    res,
    done,
    text: () => Buffer.concat(chunks).toString('utf8'),
    json() {
      return JSON.parse(Buffer.concat(chunks).toString('utf8'))
    },
  }
}

function makeRequest(body, { method = 'POST', contentType = 'application/json' } = {}) {
  const payload = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body)
  const req = Readable.from(payload === '' ? [] : [Buffer.from(payload)])
  req.method = method
  req.headers = contentType === undefined ? {} : { 'content-type': contentType }
  return req
}

async function invoke(handler, request) {
  const response = makeResponse()
  handler(request, response.res)
  await Promise.race([
    response.done,
    new Promise((_, reject) => setTimeout(() => reject(new Error('handler did not settle in time')), 4500)),
  ])
  return {
    status: response.res.statusCode,
    headers: response.res.headers,
    text: response.text(),
    json: () => response.json(),
  }
}

function parseNdjson(text) {
  return text.split('\n').filter((line) => line.trim() !== '').map((line) => JSON.parse(line))
}

function makeLlm({ chunks, info = { name: 'Test Model', reasoning: { efforts: [{ id: 'off' }, { id: 'low' }, { id: 'high' }] } }, onStream } = {}) {
  const calls = []
  return {
    calls,
    async resolveModelInfo(provider, model) {
      return info === undefined ? undefined : { ...info, provider, id: model }
    },
    stream(options) {
      calls.push(options)
      onStream?.(options)
      return (async function* () {
        for (const item of chunks ?? []) {
          if (item && item.delay) await new Promise((resolve) => setTimeout(resolve, item.delay))
          yield item
        }
      })()
    },
  }
}

function makeCtx({ llm, agentBySession = {}, defaultSelection, hasAgents = true } = {}) {
  return {
    get(name) {
      if (name === 'llm') return llm
      if (name === 'agents') {
        return hasAgents ? { get: (id) => agentBySession[id] } : undefined
      }
      if (name === 'agentDefaultModel') return { currentSelection: () => defaultSelection }
      return undefined
    },
  }
}

function sessionAgent(selection) {
  return { model: { current: () => selection } }
}

test('Config validates defaults, overrides, and bounds through its Standard Schema', () => {
  const schema = Config['~standard']
  assert.equal(schema.version, 1)
  assert.deepEqual(schema.validate(undefined), { value: DEFAULT_CONFIG })

  const valid = schema.validate({
    provider: ' provider-a ',
    model: ' model-a ',
    timeoutMs: 30_000,
    maxInputChars: 8_000,
    maxOutputTokens: 1_024,
    temperature: 0.7,
  })
  assert.equal(valid.issues, undefined)
  assert.deepEqual(valid.value, {
    provider: 'provider-a',
    model: 'model-a',
    timeoutMs: 30_000,
    maxInputChars: 8_000,
    maxOutputTokens: 1_024,
    temperature: 0.7,
    useAuxiliaryModel: false,
    customModes: [],
  })

  const invalid = schema.validate({ provider: 7, timeoutMs: 10, maxInputChars: 'lots', temperature: 9 })
  assert.ok(Array.isArray(invalid.issues))
  assert.equal(invalid.issues.length, 4)
  assert.deepEqual(invalid.issues.map((issue) => issue.path[0].key).sort(), ['maxInputChars', 'provider', 'temperature', 'timeoutMs'])
  assert.ok(invalid.issues.every((issue) => typeof issue.message === 'string' && issue.message !== ''))
  assert.ok(schema.validate([]).issues)
})

test('normalizeConfig silently exposes only accepted fields with safe fallbacks', () => {
  assert.deepEqual(normalizeConfig(null), DEFAULT_CONFIG)
  assert.deepEqual(normalizeConfig({ provider: ' p ', model: 'm', mystery: true, timeoutMs: 1 }), {
    ...DEFAULT_CONFIG,
    provider: 'p',
    model: 'm',
  })
})

test('resolveRoute prefers a configured pair, then the session model, then the profile default', async () => {
  const llm = makeLlm()
  const ctx = makeCtx({
    llm,
    agentBySession: { s1: sessionAgent({ provider: 'session-provider', model: 'session-model' }) },
    defaultSelection: { provider: 'default-provider', model: 'default-model' },
  })
  const config = normalizeConfig({})

  assert.deepEqual(await resolveRoute(ctx, config, 's1'), {
    provider: 'session-provider',
    model: 'session-model',
    name: 'Test Model',
    source: 'session',
    reasoningEffort: 'low',
  })
  assert.deepEqual(await resolveRoute(ctx, config, 'missing'), {
    provider: 'default-provider',
    model: 'default-model',
    name: 'Test Model',
    source: 'default',
    reasoningEffort: 'low',
  })
  assert.deepEqual(await resolveRoute(ctx, { ...config, provider: 'configured', model: 'chosen' }, 's1'), {
    provider: 'configured',
    model: 'chosen',
    name: 'Test Model',
    source: 'custom',
    reasoningEffort: 'low',
  })
  // One-sided config is not treated as an override.
  assert.equal((await resolveRoute(ctx, { ...config, provider: 'configured' }, 's1')).provider, 'session-provider')

  const noModel = makeCtx({ llm, defaultSelection: undefined })
  assert.equal(await resolveRoute(noModel, config, undefined), undefined)
})

test('resolveRoute degrades when model discovery is unavailable or fails', async () => {
  const infoFailure = {
    stream() { throw new Error('not used') },
    async resolveModelInfo() { throw new Error('catalog offline') },
  }
  const ctx = makeCtx({ llm: infoFailure, defaultSelection: { provider: 'p', model: 'm' } })
  assert.deepEqual(await resolveRoute(ctx, normalizeConfig({}), undefined), { provider: 'p', model: 'm', name: 'm', source: 'default' })
})

test('reasoning effort is chosen from advertised light levels rather than assumed', async () => {
  const withOff = makeLlm({ info: { name: 'Off Only', reasoning: { efforts: [{ id: 'off' }, { id: 'high' }] } } })
  const offCtx = makeCtx({ llm: withOff, defaultSelection: { provider: 'p', model: 'm' } })
  assert.equal((await resolveRoute(offCtx, normalizeConfig({}), undefined)).reasoningEffort, 'off')

  const withoutReasoning = makeLlm({ info: { name: 'Plain' } })
  const plainCtx = makeCtx({ llm: withoutReasoning, defaultSelection: { provider: 'p', model: 'm' } })
  assert.equal('reasoningEffort' in await resolveRoute(plainCtx, normalizeConfig({}), undefined), false)
})

test('the auxiliary task configure policy supplies the reasoning effort for that route', async () => {
  class FakeAuxiliaryModel {
    static bindSlot() {
      return {
        async resolve() {
          return {
            route: { provider: 'aux-provider', model: 'aux-model' },
            configure(controls, info) {
              assert.equal(info.reasoning.efforts.some((effort) => effort.id === 'high'), true)
              return { ...controls, reasoningEffort: 'high' }
            },
          }
        },
      }
    }
  }
  const llm = makeLlm({ info: { name: 'Aux Model', reasoning: { efforts: [{ id: 'off' }, { id: 'low' }, { id: 'high' }] } } })
  const base = makeCtx({ llm, defaultSelection: { provider: 'session-provider', model: 'session-model' } })
  const ctx = {
    get(name) {
      if (name === 'auxiliaryModel') return new FakeAuxiliaryModel()
      return base.get(name)
    },
  }
  assert.deepEqual(await resolveRoute(ctx, normalizeConfig({ useAuxiliaryModel: true }), 's1'), {
    provider: 'aux-provider',
    model: 'aux-model',
    name: 'Aux Model',
    source: 'auxiliary',
    reasoningEffort: 'high',
  })
})

test('the handler streams NDJSON from the selected Session model and cleans the final response', async () => {
  const llm = makeLlm({
    chunks: [
      { type: 'block-start', index: 0, blockType: 'reasoning' },
      { type: 'reasoning-delta', index: 0, text: 'hidden thoughts' },
      { type: 'block-start', index: 1, blockType: 'text' },
      { type: 'text-delta', index: 1, text: '```markdown\n' },
      { type: 'text-delta', index: 1, text: '请说明目标，' },
      { type: 'text-delta', index: 1, text: '并列出两项验收标准。\n```' },
      { type: 'finish', reason: { kind: 'stop' } },
    ],
  })
  const ctx = makeCtx({
    llm,
    agentBySession: { 'session-1': sessionAgent({ provider: 'session-provider', model: 'session-model' }) },
    defaultSelection: { provider: 'default-provider', model: 'default-model' },
  })
  const handler = createEnhanceHandler(ctx, {})
  const result = await invoke(handler, makeRequest({
    text: '帮我解释这个需求',
    mode: 'structured',
    sessionId: 'session-1',
  }))

  assert.equal(result.status, 200)
  assert.match(result.headers['content-type'], /^application\/x-ndjson/)
  assert.equal(result.headers['cache-control'], 'no-store')
  const events = parseNdjson(result.text)
  assert.equal(events[0].type, 'start')
  assert.equal(events[0].mode, 'structured')
  assert.deepEqual(events[0].model, {
    provider: 'session-provider',
    model: 'session-model',
    name: 'Test Model',
    source: 'session',
    reasoningEffort: 'low',
  })
  assert.deepEqual(events.filter((event) => event.type === 'delta').map((event) => event.text).join(''), '```markdown\n请说明目标，并列出两项验收标准。\n```')
  assert.deepEqual(events.at(-1), {
    type: 'done',
    text: '请说明目标，并列出两项验收标准。',
    originalChars: 8,
    enhancedChars: 16,
  })
  assert.equal(llm.calls.length, 1)
  const call = llm.calls[0]
  assert.equal(call.provider, 'session-provider')
  assert.equal(call.model, 'session-model')
  assert.equal(call.reasoningEffort, 'low')
  assert.equal(call.temperature, DEFAULT_CONFIG.temperature)
  assert.equal(call.maxTokens, DEFAULT_CONFIG.maxOutputTokens)
  assert.equal(call.tools, undefined)
  assert.ok(call.signal instanceof AbortSignal)
  assert.match(call.system, /prompt editor/i)
  assert.equal(call.messages.length, 1)
  assert.equal(call.messages[0].role, 'user')
  assert.equal(call.messages[0].content.length, 1)
  assert.equal(call.messages[0].content[0].type, 'text')
  assert.match(call.messages[0].content[0].text, /MODE: Give the prompt a clear structure\./)
  assert.match(call.messages[0].content[0].text, /"帮我解释这个需求"/)
})

test('configured provider/model override the session route and invalid modes fall back to enhance', async () => {
  const llm = makeLlm({ chunks: [{ type: 'text-delta', index: 0, text: 'Cleaned prompt.' }, { type: 'finish', reason: { kind: 'stop' } }] })
  const ctx = makeCtx({
    llm,
    agentBySession: { s: sessionAgent({ provider: 'session-provider', model: 'session-model' }) },
    defaultSelection: { provider: 'default-provider', model: 'default-model' },
  })
  const handler = createEnhanceHandler(ctx, { provider: 'fixed-provider', model: 'fixed-model' })
  const result = await invoke(handler, makeRequest({ text: 'draft', mode: 'not-a-mode', sessionId: 's' }))
  const events = parseNdjson(result.text)
  assert.equal(events[0].mode, 'enhance')
  assert.equal(events[0].model.provider, 'fixed-provider')
  assert.equal(events[0].model.model, 'fixed-model')
  assert.equal(llm.calls[0].provider, 'fixed-provider')
  assert.equal(events.at(-1).type, 'done')
})

test('request validation never reaches the model', async () => {
  let streamed = 0
  const llm = makeLlm({ chunks: [], onStream: () => { streamed += 1 } })
  const ctx = makeCtx({ llm, defaultSelection: { provider: 'p', model: 'm' } })
  const handler = createEnhanceHandler(ctx, { maxInputChars: 12000 })

  let response = await invoke(handler, makeRequest(undefined, { method: 'GET' }))
  assert.equal(response.status, 405)
  assert.equal(response.headers.allow, 'POST')

  response = await invoke(handler, makeRequest({ text: 'hi' }, { contentType: 'text/plain' }))
  assert.equal(response.status, 415)
  assert.equal(response.json().error.code, 'unsupported_media_type')

  response = await invoke(handler, makeRequest('{not json'))
  assert.equal(response.status, 400)
  assert.equal(response.json().error.code, 'invalid_json')

  response = await invoke(handler, makeRequest({ text: '   ' }))
  assert.equal(response.status, 400)
  assert.equal(response.json().error.code, 'empty_input')

  response = await invoke(handler, makeRequest({ text: 'x'.repeat(12001) }))
  assert.equal(response.status, 413)
  assert.equal(response.json().error.code, 'too_long')
  assert.equal(response.json().error.details.maxInputChars, 12000)

  response = await invoke(handler, makeRequest([]))
  assert.equal(response.status, 400)
  assert.equal(response.json().error.code, 'invalid_request')

  assert.equal(streamed, 0)
})

test('missing model service, missing route, and missing selected model are explicit errors', async () => {
  let handler = createEnhanceHandler(makeCtx({}), {})
  let response = await invoke(handler, makeRequest({ text: 'hello' }))
  assert.equal(response.status, 503)
  assert.equal(response.json().error.code, 'model_unavailable')

  handler = createEnhanceHandler(makeCtx({ llm: makeLlm(), defaultSelection: undefined }), {})
  response = await invoke(handler, makeRequest({ text: 'hello' }))
  assert.equal(response.status, 503)
  assert.equal(response.json().error.code, 'model_unavailable')
  assert.match(response.json().error.message, /No model is selected/)
})

test('stream errors become an error frame, with provider details, and never a done frame', async () => {
  const llm = makeLlm({
    chunks: [
      { type: 'text-delta', index: 0, text: 'partial' },
      { type: 'finish', reason: { kind: 'error', failure: { message: 'Provider is overloaded.', code: 'SERVER_ERROR', status: 503 } } },
    ],
  })
  const ctx = makeCtx({ llm, defaultSelection: { provider: 'p', model: 'm' } })
  const handler = createEnhanceHandler(ctx, {})
  const result = await invoke(handler, makeRequest({ text: 'draft' }))
  assert.equal(result.status, 200)
  const events = parseNdjson(result.text)
  assert.deepEqual(events.map((event) => event.type), ['start', 'delta', 'error'])
  assert.equal(events[2].error.code, 'llm_error')
  assert.equal(events[2].error.message, 'Provider is overloaded.')
  assert.equal(events[2].error.details.providerCode, 'SERVER_ERROR')
  assert.equal(events[2].error.details.status, 503)
})

test('thrown stream failures, max-token stops, and empty output are errors', async () => {
  const ctxFor = (llm) => makeCtx({ llm, defaultSelection: { provider: 'p', model: 'm' } })

  const throwing = {
    async resolveModelInfo() { return { name: 'M' } },
    stream() {
      return (async function* () {
        yield { type: 'text-delta', index: 0, text: 'partial' }
        throw Object.assign(new Error('socket reset'), { code: 'TRANSPORT' })
      })()
    },
  }
  let result = await invoke(createEnhanceHandler(ctxFor(throwing), {}), makeRequest({ text: 'draft' }))
  let events = parseNdjson(result.text)
  assert.equal(events.at(-1).type, 'error')
  assert.equal(events.at(-1).error.message, 'socket reset')
  assert.equal(events.at(-1).error.details.providerCode, 'TRANSPORT')

  const maxTokens = makeLlm({ chunks: [{ type: 'text-delta', index: 0, text: 'cut off' }, { type: 'finish', reason: { kind: 'max-tokens' } }] })
  result = await invoke(createEnhanceHandler(ctxFor(maxTokens), {}), makeRequest({ text: 'draft' }))
  events = parseNdjson(result.text)
  assert.equal(events.at(-1).error.code, 'truncated')
  assert.equal(events.at(-1).error.details.maxOutputTokens, DEFAULT_CONFIG.maxOutputTokens)

  const empty = makeLlm({ chunks: [{ type: 'finish', reason: { kind: 'stop' } }] })
  result = await invoke(createEnhanceHandler(ctxFor(empty), {}), makeRequest({ text: 'draft' }))
  events = parseNdjson(result.text)
  assert.equal(events.at(-1).error.code, 'empty_result')
  assert.equal(events.some((event) => event.type === 'done'), false)
})

test('apply registers three authenticated exact routes and cleans them up through its effects', () => {
  const routes = []
  const disposers = []
  let injected
  const scope = {
    webServer: {
      register(route) {
        routes.push(route)
        return () => disposers.push('route')
      },
    },
    effect(callback) {
      disposers.push(callback())
    },
  }
  const ctx = {
    inject(dependencies, callback) {
      injected = dependencies
      callback(scope)
    },
  }
  apply(ctx, { timeoutMs: 30_000 })
  assert.deepEqual(injected, ['webServer'])
  assert.equal(routes.length, 3)
  assert.deepEqual(routes.map((route) => route.path), [ROUTE_PATH, '/prompt-studio/api/modes', '/prompt-studio/api/context'])
  for (const route of routes) {
    assert.equal(route.kind, 'exact')
    assert.equal(typeof route.handler, 'function')
    assert.equal(route.auth, undefined, 'WebServer default auth: required')
  }
  assert.equal(disposers.length, 3)
  for (const dispose of [...disposers]) {
    assert.equal(typeof dispose, 'function')
    dispose()
  }
})

test('the raw HTTP envelope is JSON for pre-stream failures', async () => {
  const llm = makeLlm({ chunks: [] })
  const handler = createEnhanceHandler(makeCtx({ llm, defaultSelection: { provider: 'p', model: 'm' } }), {})
  const response = await invoke(handler, makeRequest({ text: '' }))
  assert.equal(response.status, 400)
  assert.match(response.headers['content-type'], /^application\/json/)
  assert.equal(response.json().error.code, 'empty_input')
})

test('a timeout during model discovery responds 504 timeout instead of an empty 200', async () => {
  const hangingDiscovery = {
    async resolveModelInfo() {
      return new Promise(() => {})
    },
    stream() { throw new Error('must not be called') },
  }
  const ctx = makeCtx({ llm: hangingDiscovery, defaultSelection: { provider: 'p', model: 'm' } })
  const handler = createEnhanceHandler(ctx, { timeoutMs: 1000 })
  const started = Date.now()
  const response = await invoke(handler, makeRequest({ text: 'draft' }))
  assert.equal(response.status, 504)
  assert.match(response.headers['content-type'], /^application\/json/)
  assert.equal(response.json().error.code, 'timeout')
  assert.ok(Date.now() - started < 4000)
})

test('a timeout while streaming produces one timeout error frame and stops the call', async () => {
  let aborted = false
  const llm = {
    async resolveModelInfo() { return { name: 'Slow Model' } },
    stream(options) {
      return (async function* () {
        yield { type: 'text-delta', index: 0, text: 'partial' }
        await new Promise((resolve) => {
          if (options.signal.aborted) resolve()
          else options.signal.addEventListener('abort', resolve, { once: true })
        })
        aborted = true
        yield { type: 'finish', reason: { kind: 'aborted', failure: { message: 'aborted', code: 'ABORTED' } } }
      })()
    },
  }
  const ctx = makeCtx({ llm, defaultSelection: { provider: 'p', model: 'm' } })
  const handler = createEnhanceHandler(ctx, { timeoutMs: 1000 })
  const response = await invoke(handler, makeRequest({ text: 'draft' }))
  assert.equal(response.status, 200)
  const events = parseNdjson(response.text)
  assert.equal(events.at(-1).type, 'error')
  assert.equal(events.at(-1).error.code, 'timeout')
  assert.equal(events.filter((event) => event.type === 'done').length, 0)
  assert.equal(aborted, true)
})

test('a single context item over the per-item limit is rejected before reaching the model', async () => {
  let streamed = 0
  const llm = makeLlm({ chunks: [], onStream: () => { streamed += 1 } })
  const handler = createEnhanceHandler(makeCtx({ llm, defaultSelection: { provider: 'p', model: 'm' } }), {})
  const response = await invoke(handler, makeRequest({
    text: 'draft',
    context: [{ kind: 'snippet', label: 'too big', text: 'x'.repeat(4001) }],
  }))
  assert.equal(response.status, 413)
  assert.equal(response.json().error.code, 'context_too_long')
  assert.equal(response.json().error.details.maxContextItemChars, 4000)
  assert.equal(streamed, 0)
})

test('mode metadata does not offer auxiliary routing when provider and model are pinned', async () => {
  class FakeAuxiliaryModel {
    static bindSlot() { return { resolve: async () => ({ route: { provider: 'aux', model: 'fast' } }) } }
  }
  const base = makeCtx({ llm: makeLlm(), defaultSelection: { provider: 'p', model: 'm' } })
  const ctx = {
    get(name) {
      if (name === 'auxiliaryModel') return new FakeAuxiliaryModel()
      return base.get(name)
    },
  }
  let response = await invoke(createModesHandler(ctx, { provider: 'pinned-provider', model: 'pinned-model' }), makeRequest(undefined, { method: 'GET' }))
  assert.equal(response.status, 200)
  assert.equal(response.json().auxiliaryAvailable, false)
  response = await invoke(createModesHandler(ctx, {}), makeRequest(undefined, { method: 'GET' }))
  assert.equal(response.status, 200)
  assert.equal(response.json().auxiliaryAvailable, true)
})
