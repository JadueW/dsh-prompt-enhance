import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const clientSource = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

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
  const patched = clientSource.replace(needle, "    return { inject: ['slots', 'locale'], apply, __test: { normalizeMode, countChars, normalizeClientError, describeError, requestEnhancement, readNdjson } }")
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
