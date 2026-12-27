import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const clientSource = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

// Values created inside the vm context carry that realm's prototypes; compare
// them through plain JSON so deepStrictEqual checks structure, not realms.
const plain = (value) => JSON.parse(JSON.stringify(value))

function extractCopy(tag) {
  const startMarker = `/* COPY:${tag}:start */`
  const endMarker = `/* COPY:${tag}:end */`
  const start = clientSource.indexOf(startMarker)
  const end = clientSource.indexOf(endMarker)
  assert.ok(start >= 0 && end > start, `missing ${tag} copy block`)
  const block = clientSource.slice(start + startMarker.length, end).trim()
  const equals = block.indexOf('=')
  assert.ok(equals > 0)
  const literal = block.slice(equals + 1).trim()
  return vm.runInNewContext(`(${literal})`, Object.create(null))
}

function loadClient(source = clientSource) {
  let definition
  let appendedStyle
  const document = {
    head: {
      appendChild(node) {
        appendedStyle = node
      },
    },
    createElement(tag) {
      return {
        tag,
        attrs: {},
        textContent: '',
        removed: false,
        setAttribute(key, value) { this.attrs[key] = value },
        remove() { this.removed = true },
      }
    },
  }
  const window = {
    __ModuleLoader__: { load(value) { definition = value } },
  }
  const context = vm.createContext({
    window,
    document,
    console,
    TextDecoder,
    TextEncoder,
    CustomEvent,
    AbortController,
    fetch: async () => { throw new Error('not called') },
    setTimeout,
    clearTimeout,
  })
  vm.runInContext(source, context, { filename: 'client.js' })
  assert.ok(definition, 'client must register a ModuleLoader definition')

  const reactStub = {
    createElement: (...args) => ({ args }),
    Fragment: Symbol('Fragment'),
    useState: () => [undefined, () => {}],
    useEffect: () => {},
    useLayoutEffect: () => {},
    useRef: () => ({ current: null }),
    useCallback: (fn) => fn,
  }
  const plugin = definition.factory((name) => {
    assert.equal(name, 'react', 'the client imports only the host-provided React runtime')
    return reactStub
  })
  return { definition, plugin, document, getStyle: () => appendedStyle, context }
}

function loadClientInternals() {
  const needle = "    return { inject: ['slots', 'locale'], apply }"
  assert.equal(clientSource.split(needle).length - 1, 1, 'test seam: plugin return must stay recognizable')
  const patched = clientSource.replace(needle, "    return { inject: ['slots', 'locale'], apply, __test: { normalizeMode, isMode, normalizeClientModes, normalizeLimits, normalizeModeMeta, countChars, normalizeClientError, describeError, requestEnhancement, requestModes, requestContext, readNdjson, computeDiff, buildClarifyAnswerList, buildContextPayload, registerShortcutCommand } }")
  const loaded = loadClient(patched)
  assert.ok(loaded.plugin.__test)
  return { ...loaded, test: loaded.plugin.__test }
}

test('the module definition uses the package name and imports only React', () => {
  const { definition, plugin } = loadClient()
  assert.equal(definition.id, packageJson.name)
  assert.equal(typeof definition.factory, 'function')
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale'])
  assert.equal(typeof plugin.apply, 'function')

  const imports = [...clientSource.matchAll(/\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g)].map((match) => match[1])
  assert.deepEqual(imports, ['react'])
  assert.equal(/\bimport\s+.+from\b/.test(clientSource), false)
  assert.equal(/require\(['"]@deepseek-ai\//.test(clientSource), false)
})

test('apply registers the composer slot, locale dictionaries, and cleanable styles', () => {
  const { plugin, document, getStyle } = loadClient()
  let copyRegistration
  const effects = []
  const injections = []
  const registrations = []
  const ctx = {
    effect(callback) {
      effects.push(callback())
    },
    locale: {
      register(ns, dicts) {
        copyRegistration = { ns, dicts }
        return () => {}
      },
    },
    slots: {
      inject(key, callback) {
        injections.push(key)
        callback()
        return () => {}
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }
  plugin.apply(ctx)

  assert.deepEqual(injections, ['conversation.input.right'])
  assert.equal(registrations.length, 1)
  const { options, component } = registrations[0]
  assert.equal(options.name, 'conversation.input.right')
  assert.equal(options.id, 'prompt-studio')
  assert.equal(options.locale, 'prompt-studio')
  assert.equal(typeof component, 'function')

  assert.equal(copyRegistration.ns, 'prompt-studio')
  assert.equal(effects.length, 2)
  const style = getStyle()
  assert.ok(style, 'a stylesheet is appended')
  assert.equal(style.attrs['data-prompt-studio'], 'styles')
  assert.match(style.textContent, /\.ps-panel\b/)
  assert.match(style.textContent, /\.ps-trigger\b/)
  assert.match(style.textContent, /prefers-reduced-motion/)

  // The style effect returns a disposer, not a document mutation on teardown.
  assert.equal(typeof effects[1], 'function')
  effects[1]()
  assert.equal(style.removed, true)
  assert.equal(document.head.appendChild.length, 1)
})

test('both locale dictionaries cover every copy key used by the component', () => {
  const zh = extractCopy('zh')
  const en = extractCopy('en')
  assert.equal(typeof zh, 'object')
  assert.equal(typeof en, 'object')
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  assert.ok(Object.keys(zh).length > 50)

  const used = new Set([...clientSource.matchAll(/\bt\(\s*'([^']+)'/g)].map((match) => match[1]))
  for (const mode of ['enhance', 'concise', 'structured']) {
    used.add(`mode.${mode}`)
    used.add(`mode.${mode}.desc`)
  }
  for (const key of used) {
    assert.ok(Object.hasOwn(zh, key), `missing zh copy for ${key}`)
    assert.ok(Object.hasOwn(en, key), `missing en copy for ${key}`)
    assert.notEqual(zh[key].trim(), '', `zh copy for ${key} must not be blank`)
    assert.notEqual(en[key].trim(), '', `en copy for ${key} must not be blank`)
  }
  assert.equal(zh['panel.apply'], '应用改写')
  assert.equal(en['panel.apply'], 'Apply rewrite')
  assert.notEqual(zh['trigger.optimize'], '')
  assert.notEqual(en['trigger.undo'], '')
})

test('the stylesheet uses only host tokens for color and keeps component class names scoped', () => {
  const { plugin, getStyle } = loadClient()
  plugin.apply({
    effect(callback) { callback() },
    locale: { register: () => () => {} },
    slots: { inject: (_key, callback) => { callback(); return () => {} }, register: () => () => {} },
  })
  const css = getStyle().textContent
  // No hard-coded colors. currentColor and transparent are the only escape hatches.
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(css), false, 'no literal hex colors in CSS')
  assert.equal(/\brgba?\(/.test(css), false, 'no literal rgb()/rgba() colors in CSS')
  assert.equal(/\bhsla?\(/.test(css), false, 'no literal hsl()/hsla() colors in CSS')
  assert.match(css, /var\(--dsw-alias-label-primary\)/)
  assert.match(css, /var\(--dsw-alias-bg-overlay\)/)
  assert.match(css, /var\(--dsw-alias-button-primary-fill\)/)
  assert.equal(/(^|\})\s*(body|button|input|textarea|div)\s*\{/.test(css), false)
})

test('client error normalization and localized descriptions cover the server contract', () => {
  const { test, ...loaded } = loadClientInternals()
  const en = extractCopy('en')
  const t = (key, params) => {
    let text = en[key] ?? key
    if (params) text = text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
    return text
  }
  const raw = test.normalizeClientError(new Error('raw'))
  assert.equal(raw.code, 'internal_error')
  assert.equal(raw.message, 'raw')
  assert.deepEqual(Object.keys(raw.details), [])
  const upstream = test.normalizeClientError({ code: 'llm_error', message: 'upstream', details: { status: 429 } })
  assert.equal(upstream.code, 'llm_error')
  assert.equal(upstream.message, 'upstream')
  assert.equal(upstream.details.status, 429)
  assert.equal(test.describeError({ code: 'too_long', details: { maxInputChars: 5000 } }, t), 'The draft exceeds the 5000-character limit. Shorten it first.')
  assert.equal(test.describeError({ code: 'timeout' }, t), 'Optimization timed out. Please try again.')
  assert.equal(test.describeError({ code: 'connection' }, t), 'Could not reach the optimization service. Refresh the page and try again.')
  assert.equal(test.describeError({ code: 'empty_result' }, t), 'The model returned no usable prompt. Please try again.')
  assert.equal(test.describeError({ code: 'llm_error', details: { status: 429 }, message: 'slow down' }, t), 'The model service is busy right now. Try again in a moment.')
  assert.equal(test.describeError({ code: 'llm_error', details: { providerCode: 'INSUFFICIENT_QUOTA' } }, t), 'The current model’s quota or credentials are unavailable. Check them and try again.')
  assert.equal(test.describeError({ code: 'llm_error', details: { status: 401 } }, t), 'The current model’s quota or credentials are unavailable. Check them and try again.')
  assert.equal(test.describeError({ code: 'llm_error', details: { providerCode: 'INVALID_MODEL' } }, t), 'The current model cannot run this optimization. Switch models and try again.')
  assert.equal(test.describeError({ code: 'llm_error', message: 'socket closed' }, t), 'The model request failed: socket closed')
  assert.equal(test.describeError({ code: 'internal_error' }, t), 'Something went wrong in Prompt Studio. Please try again.')
  assert.equal(test.normalizeMode('structured'), 'structured')
  assert.equal(test.normalizeMode('weird'), 'enhance')
  assert.equal(test.countChars('提示词🧪'), 4)
  assert.ok(loaded.plugin.__test)
})

function ndjsonResponse(chunks) {
  const encoder = new TextEncoder()
  let index = 0
  return new Response(new ReadableStream({
    pull(controller) {
      if (index < chunks.length) controller.enqueue(encoder.encode(chunks[index++]))
      else controller.close()
    },
  }), {
    status: 200,
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8' },
  })
}

test('requestEnhancement posts the contract and parses split NDJSON frames', async () => {
  const { test, context } = loadClientInternals()
  const calls = []
  context.fetch = async (url, init) => {
    calls.push({ url, init })
    return ndjsonResponse([
      '{"type":"start","model":{"provider":"p","model":"m","name":"M"}}\n{"type":"de',
      'lta","text":"你好"}\n{"type":"delta","text":"，世界"}\n{"type":"done","text":"你好，世界"}\n',
    ])
  }
  const events = []
  await test.requestEnhancement({
    text: 'hi', mode: 'concise', sessionId: 'session-x', signal: new AbortController().signal,
    onEvent: (event) => events.push(event),
  })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/prompt-studio/api/enhance')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.credentials, 'same-origin')
  assert.equal(calls[0].init.headers['content-type'], 'application/json')
  assert.deepEqual(JSON.parse(calls[0].init.body), { text: 'hi', mode: 'concise', sessionId: 'session-x' })
  assert.deepEqual(events.map((event) => event.type), ['start', 'delta', 'delta', 'done'])
  assert.equal(events[2].text, '，世界')
})

test('requestEnhancement handles pre-stream JSON errors, broken frames, and network failures', async () => {
  const { test, context } = loadClientInternals()

  context.fetch = async () => new Response(JSON.stringify({
    error: { code: 'too_long', message: 'too long', details: { maxInputChars: 12000, inputChars: 20000 } },
  }), { status: 413, headers: { 'content-type': 'application/json' } })
  await assert.rejects(
    test.requestEnhancement({ text: 'x', mode: 'enhance', signal: new AbortController().signal, onEvent() {} }),
    (error) => error.code === 'too_long' && error.details.maxInputChars === 12000 && error.message === 'too long',
  )

  context.fetch = async () => new Response('<html>unauthorized</html>', { status: 401, headers: { 'content-type': 'text/html' } })
  await assert.rejects(
    test.requestEnhancement({ text: 'x', mode: 'enhance', signal: new AbortController().signal, onEvent() {} }),
    (error) => error.code === 'connection',
  )

  context.fetch = async () => {
    throw new TypeError('Failed to fetch')
  }
  await assert.rejects(
    test.requestEnhancement({ text: 'x', mode: 'enhance', signal: new AbortController().signal, onEvent() {} }),
    (error) => error.code === 'connection',
  )

  context.fetch = async () => ndjsonResponse(['not json\n'])
  await assert.rejects(
    test.requestEnhancement({ text: 'x', mode: 'enhance', signal: new AbortController().signal, onEvent() {} }),
    (error) => error.code === 'internal_error',
  )

  context.fetch = async () => new Response('{"type":"done"}', { status: 200, headers: { 'content-type': 'application/json' } })
  await assert.rejects(
    test.requestEnhancement({ text: 'x', mode: 'enhance', signal: new AbortController().signal, onEvent() {} }),
    (error) => error.code === 'internal_error',
  )
})

test('requestEnhancement rethrows an aborted fetch without masking it as a connection error', async () => {
  const { test, context } = loadClientInternals()
  const controller = new AbortController()
  context.fetch = async () => {
    controller.abort()
    throw Object.assign(new Error('aborted'), { name: 'AbortError' })
  }
  await assert.rejects(
    test.requestEnhancement({ text: 'x', mode: 'enhance', signal: controller.signal, onEvent() {} }),
    (error) => error.name === 'AbortError',
  )
})

test('requestEnhancement sends optional revision, context, clarification, and auxiliary fields only when supplied', async () => {
  const { test, context } = loadClientInternals()
  const calls = []
  context.fetch = async (url, init) => {
    calls.push({ url, init })
    return ndjsonResponse(['{"type":"done","action":"clarify","questions":[]}\n'])
  }
  const customModes = [{ id: 'friendly', name: 'Friendly', description: 'Warmer tone', guidance: 'Be warm.' }]
  await test.requestEnhancement({
    action: 'clarify',
    text: 'draft',
    mode: 'friendly',
    sessionId: 's1',
    feedback: '  keep it short  ',
    previous: 'previous rewrite',
    context: [{ kind: 'file', label: 'AGENTS.md', text: 'rules' }],
    clarifyAnswers: [{ question: 'Which format?', selected: ['Table'] }],
    useAuxiliaryModel: true,
    customModes,
    signal: new AbortController().signal,
    onEvent() {},
  })
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    text: 'draft',
    mode: 'friendly',
    sessionId: 's1',
    action: 'clarify',
    feedback: 'keep it short',
    previous: 'previous rewrite',
    context: [{ kind: 'file', label: 'AGENTS.md', text: 'rules' }],
    clarifyAnswers: [{ question: 'Which format?', selected: ['Table'] }],
    useAuxiliaryModel: true,
  })
  // Unknown custom modes still normalize to the built-in safe default.
  await test.requestEnhancement({
    text: 'draft', mode: 'unknown-mode', signal: new AbortController().signal, onEvent() {},
  })
  assert.equal(JSON.parse(calls[1].init.body).mode, 'enhance')
  assert.equal('feedback' in JSON.parse(calls[1].init.body), false)
  assert.equal('useAuxiliaryModel' in JSON.parse(calls[1].init.body), false)
})

test('mode metadata and client-side limits are normalized defensively', () => {
  const { test } = loadClientInternals()
  const modes = test.normalizeClientModes([
    { id: 'friendly', name: 'Friendly', description: 'Warmer tone', guidance: 'ignored in metadata' },
    { id: 'Friendly', name: 'Bad', description: 'x' },
    { id: 'enhance', name: 'Hijack', description: 'x' },
    { id: 'a', name: 'Too short', description: 'x' },
    { id: 'friendly', name: 'Duplicate', description: 'x' },
    null,
    { id: 'short', name: '  Short  ', description: '  Brief  ' },
  ])
  assert.deepEqual(plain(modes), [
    { id: 'friendly', name: 'Friendly', description: 'Warmer tone' },
    { id: 'short', name: 'Short', description: 'Brief' },
  ])
  assert.equal(test.isMode('friendly', modes), true)
  assert.equal(test.isMode('friendly'), false)
  assert.equal(test.normalizeMode('friendly', modes), 'friendly')
  assert.equal(test.normalizeMode('enhance', modes), 'enhance')
  const meta = test.normalizeModeMeta({
    customModes: modes,
    auxiliaryAvailable: true,
    defaultUseAuxiliary: true,
    limits: { contextItems: 99, contextChars: 3000, contextItemChars: 0, feedbackChars: 'lots' },
  })
  assert.equal(meta.auxiliaryAvailable, true)
  assert.equal(meta.defaultUseAuxiliary, true)
  assert.deepEqual(plain(meta.limits), { contextItems: 4, contextChars: 3000, contextItemChars: 4000, feedbackChars: 4000 })
  assert.deepEqual(plain(test.normalizeModeMeta(undefined)), {
    customModes: [],
    auxiliaryAvailable: false,
    defaultUseAuxiliary: false,
    limits: { contextItems: 4, contextChars: 8000, contextItemChars: 4000, feedbackChars: 4000 },
  })
  assert.deepEqual(plain(test.normalizeLimits({ contextItems: -2, contextChars: 'x' })), {
    contextItems: 4, contextChars: 8000, contextItemChars: 4000, feedbackChars: 4000,
  })
})

test('computeDiff reconstructs both sides and highlights added and removed text', () => {
  const { test } = loadClientInternals()
  const before = '请说明目标，并列出两项验收标准。'
  const after = '请说明目标、范围，并列出三项验收标准。'
  const segments = test.computeDiff(before, after)
  assert.equal(segments.filter((segment) => segment.type !== 'added').map((segment) => segment.text).join(''), before)
  assert.equal(segments.filter((segment) => segment.type !== 'removed').map((segment) => segment.text).join(''), after)
  assert.ok(segments.some((segment) => segment.type === 'added' && segment.text.includes('范围')))
  assert.ok(segments.some((segment) => segment.type === 'removed' && segment.text.includes('两')))
  assert.ok(segments.some((segment) => segment.type === 'added' && segment.text.includes('三')))
  assert.deepEqual(plain(test.computeDiff('same text', 'same text')), [{ type: 'same', text: 'same text' }])
  assert.deepEqual(plain(test.computeDiff('', 'new')), [{ type: 'added', text: 'new' }])
  assert.deepEqual(plain(test.computeDiff('old', '')), [{ type: 'removed', text: 'old' }])
  // Oversized middles take the linear fallback but still reconstruct exactly.
  const left = 'a '.repeat(2000)
  const right = 'b '.repeat(2000)
  const large = test.computeDiff(left, right)
  assert.equal(large.filter((segment) => segment.type !== 'added').map((segment) => segment.text).join(''), left)
  assert.equal(large.filter((segment) => segment.type !== 'removed').map((segment) => segment.text).join(''), right)
})

test('clarification answers and context payloads are built from the current panel state only', () => {
  const { test } = loadClientInternals()
  const questions = [
    { id: 'q1', question: 'Which format?', options: [{ label: 'Table' }, { label: 'List' }] },
    { id: 'q2', question: 'Anything else?' },
    { id: 'q3', question: 'Skipped?' },
  ]
  assert.deepEqual(plain(test.buildClarifyAnswerList(questions, {
    q1: { selected: ['Table'], custom: '  with a caption  ' },
    q2: { selected: [], custom: '   ' },
    q3: { selected: [], custom: 'Use the existing style' },
  })), [
    { question: 'Which format?', selected: ['Table'], custom: 'with a caption' },
    { question: 'Skipped?', custom: 'Use the existing style' },
  ])
  assert.deepEqual(plain(test.buildClarifyAnswerList(questions, {})), [])
  assert.deepEqual(plain(test.buildContextPayload([
    { kind: 'file', label: 'AGENTS.md', path: 'AGENTS.md', text: 'rules', bytes: 5 },
    { kind: 'snippet', label: 'Snippet', text: '  example  ' },
    { kind: 'file', label: '', text: 'missing label' },
  ])), [
    { kind: 'file', label: 'AGENTS.md', text: 'rules' },
    { kind: 'snippet', label: 'Snippet', text: '  example  ' },
  ])
  assert.equal(test.buildContextPayload(Array.from({ length: 8 }, (_, index) => ({ label: `l${index}`, text: 'x' }))).length, 4)
})

test('new error codes have localized descriptions and context reads map server errors', async () => {
  const { test, context } = loadClientInternals()
  const en = extractCopy('en')
  const t = (key, params) => {
    let text = en[key] ?? key
    if (params) text = text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
    return text
  }
  assert.equal(test.describeError({ code: 'feedback_too_long', details: { maxFeedbackChars: 4000 } }, t), 'Feedback exceeds the 4000-character limit.')
  assert.equal(test.describeError({ code: 'previous_too_long', details: { maxPreviousChars: 20000 } }, t), 'The previous result exceeds the 20000-character limit and cannot be revised. Shorten it and try again.')
  assert.equal(test.describeError({ code: 'context_too_long', details: { maxContextChars: 8000 } }, t), 'Reference context exceeds the limit (8000 characters). Remove some content and try again.')
  assert.equal(test.describeError({ code: 'clarify_failed' }, t), 'The model did not return a readable question list. Please try again.')
  assert.equal(test.describeError({ code: 'context_outside_workspace' }, t), 'Only files inside the current workspace can be added.')
  assert.equal(test.describeError({ code: 'context_not_found' }, t), 'That file was not found in the current workspace.')
  assert.equal(test.describeError({ code: 'context_binary' }, t), 'Binary files cannot be added.')
  assert.equal(test.describeError({ code: 'context_count', details: { max: 4 } }, t), 'At most 4 context items can be added.')
  assert.equal(test.describeError({ code: 'context_total_too_long', details: { max: 8000 } }, t), 'Reference context can hold at most 8000 characters in total. Remove some content first.')

  const calls = []
  context.fetch = async (url, init) => {
    calls.push({ url, init })
    return new Response(JSON.stringify({ label: 'AGENTS.md', path: 'AGENTS.md', text: 'rules', bytes: 5, fileBytes: 5, truncated: false }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  const result = await test.requestContext({ sessionId: 's1', path: 'AGENTS.md', signal: new AbortController().signal })
  assert.equal(calls[0].url, '/prompt-studio/api/context')
  assert.equal(calls[0].init.method, 'POST')
  assert.deepEqual(JSON.parse(calls[0].init.body), { sessionId: 's1', path: 'AGENTS.md' })
  assert.equal(result.text, 'rules')

  context.fetch = async () => new Response(JSON.stringify({ error: { code: 'context_outside_workspace', message: 'outside' } }), {
    status: 400, headers: { 'content-type': 'application/json' },
  })
  await assert.rejects(test.requestContext({ sessionId: 's1', path: '../secret', signal: new AbortController().signal }), (error) => error.code === 'context_outside_workspace')

  context.fetch = async () => new Response('missing', { status: 404, headers: { 'content-type': 'text/plain' } })
  await assert.rejects(test.requestContext({ sessionId: 's1', path: 'x', signal: new AbortController().signal }), (error) => error.code === 'context_unavailable')

  let modesUrl
  context.fetch = async (url) => {
    modesUrl = url
    return new Response('{"customModes":[],"auxiliaryAvailable":true,"defaultUseAuxiliary":true,"limits":{"contextItems":3}}', {
    status: 200, headers: { 'content-type': 'application/json' },
    })
  }
  const meta = await test.requestModes(new AbortController().signal)
  assert.equal(modesUrl, '/prompt-studio/api/modes')
  assert.equal(meta.auxiliaryAvailable, true)
  assert.equal(meta.limits.contextItems, 3)
  context.fetch = async () => new Response('nope', { status: 404, headers: { 'content-type': 'text/plain' } })
  await assert.rejects(test.requestModes(new AbortController().signal), (error) => error.code === 'modes_unavailable')
})

test('the optional shortcut command is scoped to a composer card and never steals other keys', () => {
  const { test, document } = loadClientInternals()
  const registered = []
  const ctx = {
    locale: { getSnapshot: () => ({ active: 'zh-CN' }) },
    shortcuts: {
      register(command) {
        registered.push(command)
        return () => {}
      },
    },
  }
  const dispose = test.registerShortcutCommand(ctx)
  assert.equal(typeof dispose, 'function')
  assert.equal(registered.length, 1)
  const command = registered[0]
  assert.equal(command.id, 'prompt-studio.optimize')
  assert.equal(command.label(), '优化提示词')
  assert.deepEqual(plain(command.regions), ['editable'])
  // DSH has no Web-Linux profile: declaring web:linux makes the whole command
  // invalid (unsupported-browser), so only the five supported profiles appear.
  for (const profile of ['desktop:macos', 'desktop:windows', 'desktop:linux', 'web:macos', 'web:windows']) {
    assert.deepEqual(plain(command.defaults[profile]), { code: 'KeyE', modifiers: ['primary', 'alt'] })
  }
  assert.equal('web:linux' in command.defaults, false)

  const card = {}
  const targetInCard = { closest: (selector) => (selector === '[data-composer-card]' ? card : null) }
  const handled = command.resolve({ target: targetInCard })
  assert.equal(handled.status, 'handled')
  assert.equal(typeof handled.run, 'function')
  assert.deepEqual(plain(command.resolve({ target: null })), { status: 'pass' })
  assert.deepEqual(plain(command.resolve({ target: { closest: () => null } })), { status: 'pass' })

  const dispatched = []
  document.dispatchEvent = (event) => dispatched.push(event)
  handled.run()
  assert.equal(dispatched.length, 1)
  assert.equal(dispatched[0].type, 'prompt-studio:shortcut')
  assert.equal(dispatched[0].detail.card, card)

  // A conflicting default binding makes register throw; registration is optional.
  const conflict = { shortcuts: { register() { throw new Error('overlap') } } }
  assert.equal(test.registerShortcutCommand(conflict), undefined)
  assert.equal(test.registerShortcutCommand({}), undefined)
  // No locale: English fallback.
  const english = []
  test.registerShortcutCommand({ shortcuts: { register(command) { english.push(command); return () => {} } } })
  assert.equal(english[0].label(), 'Optimize prompt')
})

test('the composer integration uses undoable whole-draft insertion with a setDraft fallback', () => {
  assert.match(clientSource, /inputActions\.insertText\(text, \{ start: 0, end: currentDraft\.length, draftRev \}\)/)
  assert.match(clientSource, /inputActions\.setDraft\(text\)/)
  assert.match(clientSource, /ctx\.inject\(\['shortcuts'\]/)
  assert.match(clientSource, /CustomEvent\('prompt-studio:shortcut'/)
  assert.match(clientSource, /data-prompt-studio': 'clarify'/)
  assert.match(clientSource, /data-prompt-studio': 'aux-toggle'/)
  assert.match(clientSource, /data-prompt-studio': 'context-toggle'/)
  assert.match(clientSource, /ps-diff-add/)
})
