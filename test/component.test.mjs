import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import assert from 'node:assert/strict'

const clientSource = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

// The shipped test suite stays dependency-free. Component checks run when the
// optional devDependencies (react, react-dom, jsdom) are installed and skip
// cleanly otherwise.
let JSDOM
try { ({ JSDOM } = await import('jsdom')) } catch {}
let hasReact = true
try {
  const require = createRequire(import.meta.url)
  require.resolve('react')
  require.resolve('react-dom/client')
} catch {
  hasReact = false
}
const skip = typeof JSDOM !== 'function' || !hasReact
  ? 'install devDependencies (npm install) to run component tests'
  : false

async function runComponentChecks() {
const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', {
  url: 'http://127.0.0.1:62370/',
  pretendToBeVisual: true,
})
const { window } = dom
globalThis.window = window
globalThis.document = window.document
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true })
globalThis.HTMLElement = window.HTMLElement
globalThis.Node = window.Node
globalThis.Event = window.Event
globalThis.CustomEvent = window.CustomEvent
globalThis.IS_REACT_ACT_ENVIRONMENT = true
Object.defineProperty(window, 'innerWidth', { value: 1200, configurable: true })
Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
window.HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect() {
  return { top: 600, right: 900, bottom: 626, left: 780, width: 120, height: 26, x: 780, y: 600, toJSON() { return {} } }
}
window.scrollTo = () => {}
window.localStorage.clear()

// Import React only after the jsdom globals exist, so React DOM detects a
// browser environment exactly as it does in the Web app.
const ReactMod = await import('react')
const ReactDOMMod = await import('react-dom/client')
const React = ReactMod.default ?? ReactMod
const act = ReactMod.act ?? React.act
const createRoot = ReactDOMMod.createRoot ?? ReactDOMMod.default.createRoot

// Extract the English copy for t().
const copyMatch = /\/\* COPY:en:start \*\/([\s\S]*?)\/\* COPY:en:end \*\//.exec(clientSource)
const enBlock = copyMatch[1].trim()
const EN = vm.runInNewContext(`(${enBlock.slice(enBlock.indexOf('=') + 1).trim()})`, Object.create(null))
const t = (key, params) => {
  let text = EN[key] ?? key
  if (params) text = text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
  return text
}

// ---- Fetch mock -----------------------------------------------------------
const requests = []
let enhanceImpl = (body) => ndjson([
  startEvent(body),
  { type: 'delta', text: 'First ' },
  { type: 'delta', text: 'result.' },
  { type: 'done', text: 'First result.', originalChars: 5, enhancedChars: 13 },
])
let modesImpl = () => jsonResponse({
  customModes: [{ id: 'friendly', name: 'Friendly', description: 'Warmer tone' }],
  auxiliaryAvailable: true,
  defaultUseAuxiliary: false,
  limits: { contextItems: 4, contextChars: 8000, contextItemChars: 4000, feedbackChars: 4000 },
})
let contextImpl = (body) => jsonResponse({ label: 'AGENTS.md', path: 'AGENTS.md', text: 'Project rules: use pnpm.', bytes: 25, fileBytes: 25, truncated: false })

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}
function ndjson(events) {
  return new Response(events.map((event) => JSON.stringify(event)).join('\n') + '\n', {
    status: 200,
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' },
  })
}
function startEvent(body, route = { provider: 'prov', model: 'model-a', name: 'Model A', source: 'session' }) {
  return { type: 'start', action: body.action ?? 'enhance', mode: body.mode, model: route }
}
const fetchMock = async (url, init = {}) => {
  let body
  if (typeof init.body === 'string') {
    try { body = JSON.parse(init.body) } catch { body = init.body }
  }
  requests.push({ url, method: init.method ?? 'GET', body, headers: init.headers })
  if (url === '/prompt-studio/api/modes') return modesImpl()
  if (url === '/prompt-studio/api/context') return contextImpl(body)
  if (url === '/prompt-studio/api/enhance') return enhanceImpl(body)
  return new Response('missing', { status: 404 })
}

// ---- Client module in a vm sandbox --------------------------------------
let definition
const sandbox = {
  window,
  document: window.document,
  console,
  TextDecoder,
  TextEncoder,
  CustomEvent: window.CustomEvent,
  AbortController,
  fetch: fetchMock,
  setTimeout,
  clearTimeout,
}
window.__ModuleLoader__ = { load(value) { definition = value } }
vm.runInContext(clientSource, vm.createContext(sandbox), { filename: 'client.js' })
assert.ok(definition, 'client must register a definition')
const plugin = definition.factory((name) => {
  assert.equal(name, 'react')
  return React
})
let capturedShortcut
const registrations = []
const fakeCtx = {
  effect(callback) { return callback() },
  locale: { register: () => () => {} },
  slots: {
    inject(key, callback) { callback() },
    register(options, component) { registrations.push({ options, component }); return () => {} },
  },
  inject(deps, callback) {
    if (deps.includes('shortcuts')) {
      callback({
        effect(fn) { return fn() },
        shortcuts: { register(command) { capturedShortcut = command; return () => {} } },
      })
    }
  },
}
plugin.apply(fakeCtx)
assert.equal(registrations.length, 1)
const Component = registrations[0].component
assert.ok(capturedShortcut, 'shortcut should be registered in the harness')

// ---- Input store and actions --------------------------------------------
let inputState = { draft: '', phase: 'plain', occurrences: [], draftRev: 1 }
const listeners = new Set()
function setInput(next) {
  inputState = { ...inputState, ...next }
  for (const listener of [...listeners]) listener()
}
const useInput = (selector) => React.useSyncExternalStore(
  (listener) => { listeners.add(listener); return () => listeners.delete(listener) },
  () => selector(inputState),
)
let insertShouldSucceed = true
let captureReportsStale = false
const actionCalls = { insertText: [], setDraft: [] }
const inputActions = {
  setDraft(text) {
    actionCalls.setDraft.push(text)
    setInput({ draft: text, draftRev: inputState.draftRev + 1 })
  },
  insertText(text, span) {
    actionCalls.insertText.push({ text, span })
    if (!insertShouldSucceed) return false
    if (!span || span.draftRev !== inputState.draftRev) return false
    if (span.start !== 0 || span.end !== inputState.draft.length) return false
    setInput({ draft: text, draftRev: inputState.draftRev + 1 })
    return true
  },
  captureInsertion() {
    return { start: 0, end: inputState.draft.length, draftRev: inputState.draftRev + (captureReportsStale ? 1 : 0) }
  },
}

// ---- Render ---------------------------------------------------------------
const container = document.getElementById('root')
const root = createRoot(container)
function App() {
  return React.createElement('div', { 'data-composer-card': 'card', id: 'card' },
    React.createElement(Component, {
      t,
      useInput,
      inputActions,
      sessionId: 's1',
      useDocumentPortal: () => React.Fragment,
    }))
}

const $ = (selector) => document.querySelector(selector)
const all = (selector) => [...document.querySelectorAll(selector)]
async function settle(ms = 15) {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)) })
}
async function click(element) {
  assert.ok(element, `element to click missing: ${element}`)
  await act(async () => {
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))
  })
  await settle()
}
function setValue(element, value) {
  assert.ok(element, 'input to set missing')
  const proto = element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value)
  element.dispatchEvent(new window.Event('input', { bubbles: true }))
  element.dispatchEvent(new window.Event('change', { bubbles: true }))
}
async function typeInto(element, value) {
  await act(async () => { setValue(element, value) })
  await settle()
}
const trigger = () => $('[data-prompt-studio="trigger"]')
const panel = () => $('[data-prompt-studio="panel"]')
const panelPhase = () => panel()?.getAttribute('data-phase')
const enhanceRequests = () => requests.filter((request) => request.url === '/prompt-studio/api/enhance')
const lastEnhance = () => enhanceRequests().at(-1)
const lastContext = () => requests.filter((request) => request.url === '/prompt-studio/api/context').at(-1)

await act(async () => { root.render(React.createElement(App)) })
await settle(30)

// 1. Modes metadata, custom mode, auxiliary toggle and warning.
assert.equal(panel(), null)
assert.equal(requests.some((request) => request.url === '/prompt-studio/api/modes'), true)

// 2. First optimization from the trigger.
await act(async () => { setInput({ draft: 'make a script' }) })
await settle()
await click(trigger())
assert.equal(panelPhase(), 'ready')
assert.deepEqual(all('[data-mode]').map((button) => button.getAttribute('data-mode')), ['enhance', 'concise', 'structured', 'friendly'])
assert.equal($('[data-mode="friendly"]').textContent, 'Friendly')
assert.equal($('[data-mode="friendly"]').getAttribute('title'), 'Friendly — Warmer tone')
assert.ok($('[data-prompt-studio="aux-toggle"]'), 'aux toggle should be visible when available')
assert.equal(lastEnhance().body.text, 'make a script')
assert.equal(lastEnhance().body.mode, 'enhance')
assert.equal(lastEnhance().body.useAuxiliaryModel, false)
assert.equal('feedback' in lastEnhance().body, false)
assert.match(panel().textContent, /Model A/)
assert.match(panel().textContent, /Route: prov\/model-a · session model/)
assert.equal($('textarea[aria-label="Optimized prompt"]').value, 'First result.')
assert.deepEqual(all('.ps-tab').map((button) => button.textContent), ['Optimized', 'Original', 'Changes'])

// 3. Diff tab.
await click(all('.ps-tab')[2])
assert.equal(all('.ps-tab')[2].getAttribute('aria-pressed'), 'true')
assert.ok($('.ps-diff'))
assert.ok($('.ps-diff-add'))
assert.ok($('.ps-diff-del'))
assert.match($('.ps-diff').textContent, /make a script/)
assert.match($('.ps-diff').textContent, /First result\./)

// 4. Feedback revision uses the previous (edited) result and does not auto-apply.
await click(all('.ps-tab')[0])
const resultEditable = $('textarea[aria-label="Optimized prompt"]')
await typeInto(resultEditable, 'Edited first result.')
const reviseButton = all('.ps-revise button').find((button) => button.textContent.includes('Revise with feedback'))
assert.equal(reviseButton.disabled, true, 'revise is disabled while feedback is empty')
const feedbackBox = $('#ps-feedback-input')
await typeInto(feedbackBox, '  Make it shorter, keep the acceptance criteria.  ')
assert.equal(reviseButton.disabled, false)
enhanceImpl = (body) => ndjson([
  startEvent(body, { provider: 'prov', model: 'model-a', name: 'Model A', source: 'session' }),
  { type: 'done', text: 'Second result.', originalChars: 15, enhancedChars: 14 },
])
await click(reviseButton)
assert.equal(panelPhase(), 'ready')
assert.equal(lastEnhance().body.feedback, 'Make it shorter, keep the acceptance criteria.')
assert.equal(lastEnhance().body.previous, 'Edited first result.')
assert.equal(lastEnhance().body.text, 'make a script')
assert.equal($('textarea[aria-label="Optimized prompt"]').value, 'Second result.')
assert.equal(inputState.draft, 'make a script', 'revision must never auto-apply')
assert.equal(all('.ps-revise button').find((button) => button.textContent.includes('Revise with feedback')).disabled, true)

// 5. Clarification: ask first, options, recommendation, custom answer, continue.
let clarifyBody
enhanceImpl = (body) => {
  if (body.action === 'clarify') {
    clarifyBody = body
    return ndjson([
      startEvent(body),
      { type: 'delta', text: '[...]' },
      { type: 'done', action: 'clarify', questions: [
        { id: 'q1', header: 'Output', question: 'Which format?', options: [
          { label: 'List', description: 'Bullet points' },
          { label: 'Table', description: 'A compact table', recommended: true },
        ] },
        { id: 'q2', question: 'Anything else?', multiSelect: true, options: [{ label: 'Add tests' }, { label: 'Add docs' }] },
      ] },
    ])
  }
  return ndjson([
    startEvent(body),
    { type: 'done', text: body.clarifyAnswers ? 'Answer-aware result.' : 'Plain result.', originalChars: 15, enhancedChars: 20 },
  ])
}
await click($('[data-prompt-studio="clarify"]'))
assert.equal(panelPhase(), 'clarify')
assert.equal(clarifyBody.action, 'clarify')
assert.equal(clarifyBody.text, 'make a script')
assert.equal('feedback' in clarifyBody, false)
assert.match(panel().textContent, /Which format\?/)
const options = all('.ps-clarify-option')
assert.equal(options.length, 4)
assert.ok(options[0].textContent.includes('Recommended'))
assert.equal(all('.ps-clarify-option')?.[0]?.getAttribute('aria-pressed'), 'false')
await click(options[0])
assert.equal(all('.ps-clarify-option')[0].getAttribute('aria-pressed'), 'true')
const customInputs = all('.ps-clarify-custom')
await typeInto(customInputs[1], 'Only unit tests')
const continueButton = all('.ps-footer button').find((button) => button.textContent.includes('Continue with answers'))
assert.equal(continueButton.disabled, false)
enhanceImpl = (body) => ndjson([
  startEvent(body),
  { type: 'done', text: 'Answer-aware result.', originalChars: 15, enhancedChars: 20 },
])
await click(continueButton)
assert.equal(panelPhase(), 'ready')
const answerRun = lastEnhance()
assert.equal(answerRun.body.action, undefined)
assert.deepEqual(answerRun.body.clarifyAnswers, [
  { question: 'Which format?', selected: ['Table'] },
  { question: 'Anything else?', custom: 'Only unit tests' },
])
assert.equal($('textarea[aria-label="Optimized prompt"]').value, 'Answer-aware result.')

// 6. Context: snippet, AGENTS.md file, preview, counts, removal, and request payload.
await click($('[data-prompt-studio="context-toggle"]'))
assert.equal($('[data-prompt-studio="context-toggle"]').getAttribute('aria-expanded'), 'true')
const snippetBox = $('#ps-context-snippet')
await typeInto(snippetBox, 'Use British spelling.')
let addSnippetButton = all('.ps-context-btn').find((button) => button.textContent === 'Add snippet')
assert.equal(addSnippetButton.disabled, false)
await click(addSnippetButton)
assert.equal(all('.ps-context-item').length, 1)
assert.match(all('.ps-context-item')[0].textContent, /Pasted snippet 1/)
assert.match(all('.ps-context-item')[0].textContent, /21 chars/)
assert.ok(all('.ps-context-item')[0].querySelector('.ps-context-text').textContent.includes('Use British spelling.'))
const pathBox = $('#ps-context-path')
await typeInto(pathBox, 'AGENTS.md')
const readFileButton = all('.ps-context-btn').find((button) => button.textContent === 'Read file')
await click(readFileButton)
assert.equal(lastContext().body.sessionId, 's1')
assert.equal(lastContext().body.path, 'AGENTS.md')
assert.equal(all('.ps-context-item').length, 2)
assert.match(all('.ps-context-item')[1].textContent, /AGENTS\.md/)
assert.match(all('.ps-context-item')[1].textContent, /Project rules: use pnpm\./)
// Remove the first item and verify only the file remains.
await click(all('.ps-context-remove')[0])
assert.equal(all('.ps-context-item').length, 1)
// Regenerate sends the remaining context.
enhanceImpl = (body) => ndjson([startEvent(body), { type: 'done', text: 'Context-aware result.', originalChars: 15, enhancedChars: 21 }])
await click(all('.ps-footer button').find((button) => button.textContent.includes('Regenerate')))
assert.equal(panelPhase(), 'ready')
assert.deepEqual(lastEnhance().body.context, [{ kind: 'file', label: 'AGENTS.md', text: 'Project rules: use pnpm.' }])

// 7. Auxiliary toggle changes routing and shows the warning.
const auxBox = $('[data-prompt-studio="aux-toggle"]')
await click(auxBox)
assert.equal(auxBox.checked, true)
assert.match(panel().textContent, /Auxiliary model enabled/)
enhanceImpl = (body) => ndjson([
  startEvent(body, { provider: 'aux-prov', model: 'fast-model', name: 'Fast Model', source: 'auxiliary' }),
  { type: 'done', text: 'Aux result.', originalChars: 15, enhancedChars: 11 },
])
await click(all('.ps-footer button').find((button) => button.textContent.includes('Regenerate')))
assert.equal(lastEnhance().body.useAuxiliaryModel, true)
assert.match(panel().textContent, /Route: aux-prov\/fast-model · auxiliary model/)
assert.match(panel().textContent, /Auxiliary model enabled/)
await click($('[data-prompt-studio="aux-toggle"]'))
assert.equal(lastEnhance().body.useAuxiliaryModel, true, 'toggling after a run does not change the completed request')
assert.equal(all('.ps-footer button').find((button) => button.textContent.includes('Apply rewrite')).disabled, true, 'a route change invalidates Apply for the current result')
assert.match(panel().textContent, /auxiliary-model setting changed/)
{
  const insertsBeforeKey = actionCalls.insertText.length
  const resultBox = $('textarea[aria-label="Optimized prompt"]')
  await act(async () => { resultBox.focus() })
  await act(async () => {
    resultBox.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }))
  })
  await settle()
  assert.equal(panel() !== null, true, 'Ctrl+Enter must not apply a result whose settings are stale')
  assert.equal(actionCalls.insertText.length, insertsBeforeKey)
  assert.equal(inputState.draft, 'make a script')
}
enhanceImpl = (body) => ndjson([
  startEvent(body, { provider: 'prov', model: 'model-a', name: 'Model A', source: 'session' }),
  { type: 'done', text: 'Session result.', originalChars: 13, enhancedChars: 15 },
])
await click(all('.ps-footer button').find((button) => button.textContent.includes('Regenerate')))
assert.equal(lastEnhance().body.useAuxiliaryModel, false)
assert.equal(all('.ps-footer button').find((button) => button.textContent.includes('Apply rewrite')).disabled, false)

// 8. Apply uses one full-range native insertion; undo restores the original.
insertShouldSucceed = true
const beforeApplyRev = inputState.draftRev
await click(all('.ps-footer button').find((button) => button.textContent.includes('Apply rewrite')))
assert.equal(panel(), null)
assert.equal(inputState.draft, 'Session result.')
assert.equal(actionCalls.insertText.at(-1).text, 'Session result.')
assert.deepEqual(JSON.parse(JSON.stringify(actionCalls.insertText.at(-1).span)), { start: 0, end: 13, draftRev: beforeApplyRev })
assert.equal(actionCalls.setDraft.length, 0)
assert.match(trigger().textContent, /Restore original/)
assert.equal(trigger().getAttribute('data-undo'), 'true')
await click(trigger())
assert.equal(inputState.draft, 'make a script')
assert.equal(actionCalls.insertText.at(-1).text, 'make a script')
assert.equal(actionCalls.setDraft.length, 0)

// 9. Fallback to setDraft when insertText refuses the revision.
insertShouldSucceed = false
enhanceImpl = (body) => ndjson([startEvent(body), { type: 'done', text: 'Fallback result.', originalChars: 15, enhancedChars: 16 }])
await click(trigger())
assert.equal(panelPhase(), 'ready')
await click(all('.ps-footer button').find((button) => button.textContent.includes('Apply rewrite')))
assert.equal(inputState.draft, 'Fallback result.')
assert.equal(actionCalls.setDraft.at(-1), 'Fallback result.')
const insertCallsBeforeUndo = actionCalls.insertText.length
insertShouldSucceed = true
await click(trigger())
assert.equal(inputState.draft, 'make a script')

// 10. Context is cleared when the panel closes.
await click(trigger())
assert.equal(panelPhase(), 'ready')
// (Context was already cleared by the previous close; reopen fresh and add a snippet.)
await click($('[data-prompt-studio="context-toggle"]'))
await typeInto($('#ps-context-snippet'), 'Temporary context')
await click(all('.ps-context-btn').find((button) => button.textContent === 'Add snippet'))
assert.equal(all('.ps-context-item').length, 1)
await click($('.ps-close'))
assert.equal(panel(), null)
await click(trigger())
assert.equal(panelPhase(), 'ready')
assert.equal(all('.ps-context-item').length, 0, 'context must clear on close')
assert.equal('context' in lastEnhance().body, false, 'closed-panel context must not leak into the next run')
assert.equal(all('[data-mode]').length, 4)

// 10b. A clarification run that finds nothing material continues straight into optimization.
enhanceImpl = (body) => body.action === 'clarify'
  ? ndjson([startEvent(body), { type: 'done', action: 'clarify', questions: [] }])
  : ndjson([startEvent(body), { type: 'done', text: 'Direct result.', originalChars: 13, enhancedChars: 14 }])
await click($('[data-prompt-studio="clarify"]'))
assert.equal(panelPhase(), 'ready')
assert.equal(lastEnhance().body.action, undefined, 'the follow-up optimization is a normal enhance request')
assert.equal(lastEnhance().body.mode, 'enhance')
assert.equal($('textarea[aria-label="Optimized prompt"]').value, 'Direct result.')

// 10c. Custom modes are selectable and sent as the mode id.
enhanceImpl = (body) => ndjson([startEvent(body), { type: 'done', text: 'Friendly result.', originalChars: 13, enhancedChars: 16 }])
await click($('[data-mode="friendly"]'))
assert.equal(panelPhase(), 'ready')
assert.equal(lastEnhance().body.mode, 'friendly')
assert.equal($('[data-mode="friendly"]').getAttribute('aria-pressed'), 'true')
assert.equal($('[data-mode="enhance"]').getAttribute('aria-pressed'), 'false')

// 10d. Editing the composer draft makes the result stale; retry uses the current draft and mode.
await act(async () => { setInput({ draft: 'changed draft' }) })
await settle()
assert.equal(panelPhase(), 'stale')
assert.match(panel().textContent, /The draft changed/)
await click(all('.ps-footer button').find((button) => button.textContent.includes('Retry with current draft')))
assert.equal(panelPhase(), 'ready')
assert.equal(lastEnhance().body.text, 'changed draft')
assert.equal(lastEnhance().body.mode, 'friendly')

// 10e. A rejected CAS insertion must not fall back to setDraft when the editor
// reports a newer revision; the panel becomes stale and leaves the draft alone.
insertShouldSucceed = false
captureReportsStale = true
const setDraftsBeforeStaleApply = actionCalls.setDraft.length
await click(all('.ps-footer button').find((button) => button.textContent.includes('Apply rewrite')))
assert.equal(panelPhase(), 'stale')
assert.equal(actionCalls.setDraft.length, setDraftsBeforeStaleApply, 'a newer draft revision is never overwritten through setDraft')
assert.equal(inputState.draft, 'changed draft')
captureReportsStale = false
insertShouldSucceed = true
await click(all('.ps-footer button').find((button) => button.textContent.includes('Retry with current draft')))
assert.equal(panelPhase(), 'ready')
assert.equal(inputState.draft, 'changed draft')

// 10f. A failed feedback revision keeps the previous result and the editable
// feedback; revising again from that error state succeeds.
const previousResult = $('textarea[aria-label="Optimized prompt"]').value
await typeInto($('#ps-feedback-input'), 'Try shorter')
enhanceImpl = (body) => ndjson([
  startEvent(body),
  { type: 'error', error: { code: 'llm_error', message: 'Provider failed', details: { providerCode: 'SERVER_ERROR', status: 503 } } },
])
await click(all('.ps-revise button').find((button) => button.textContent.includes('Revise with feedback')))
assert.equal(panelPhase(), 'error')
assert.equal($('textarea[aria-label="Optimized prompt"]').value, previousResult, 'the previous result survives a failed revision')
assert.equal($('#ps-feedback-input').value, 'Try shorter', 'feedback stays editable after a failed revision')
assert.equal(all('.ps-revise button').find((button) => button.textContent.includes('Revise with feedback')).disabled, false)
enhanceImpl = (body) => ndjson([startEvent(body), { type: 'done', text: 'Revised after error.', originalChars: 13, enhancedChars: 20 }])
await click(all('.ps-revise button').find((button) => button.textContent.includes('Revise with feedback')))
assert.equal(panelPhase(), 'ready')
assert.equal($('textarea[aria-label="Optimized prompt"]').value, 'Revised after error.')
assert.equal($('#ps-feedback-input').value, '', 'feedback clears after a successful revision')

// 11. The registered shortcut is scoped to the composer card. It focuses an open
// panel and starts a new optimization from the composer when the panel is closed.
const shortcutTarget = trigger()
const resolution = capturedShortcut.resolve({ target: shortcutTarget, region: 'editable', modal: null })
assert.equal(resolution.status, 'handled')
const requestsBeforeShortcut = enhanceRequests().length
await act(async () => { resolution.run() })
await settle()
assert.equal(panel() !== null, true, 'shortcut keeps an open panel open')
assert.equal(enhanceRequests().length, requestsBeforeShortcut, 'focusing an open panel starts no request')
await click($('.ps-close'))
assert.equal(panel(), null)
enhanceImpl = (body) => ndjson([startEvent(body), { type: 'done', text: 'Shortcut result.', originalChars: 13, enhancedChars: 16 }])
await act(async () => { resolution.run() })
await settle()
assert.equal(panelPhase(), 'ready', 'shortcut starts optimization from a closed panel')
assert.equal(lastEnhance().body.text, 'changed draft')
assert.equal(lastEnhance().body.mode, 'friendly')
const outsideResolution = capturedShortcut.resolve({ target: window.document.body, region: 'editable', modal: null })
assert.equal(outsideResolution.status, 'pass')

// 12. Session change clears the panel, context, and undo state.
await act(async () => { setInput({ draft: 'next session draft' }) })
await settle()
// The session prop is fixed in App; rerender with another session by editing the tree.
function App2() {
  return React.createElement('div', { 'data-composer-card': 'card', id: 'card' },
    React.createElement(Component, {
      t, useInput, inputActions, sessionId: 's2', useDocumentPortal: () => React.Fragment,
    }))
}
await act(async () => { root.render(React.createElement(App2)) })
await settle(30)
assert.equal(panel(), null, 'session switch closes the panel')
assert.equal(all('.ps-context-item').length, 0)

await act(async () => { root.unmount() })
dom.window.close()
}

test('React component: custom modes, feedback revision, clarification, context, auxiliary disclosure, native undo, and shortcuts', { skip }, runComponentChecks)
