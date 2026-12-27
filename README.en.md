# Prompt Studio

Prompt Studio adds an **Optimize** button to the DeepSeek Harness composer. It rewrites a rough draft with the current session model (or the optional shared auxiliary model) into a clearer, more actionable prompt. Review and edit the result, ask clarifying questions first, revise with feedback, attach optional reference context, and check a word-level **Changes** view before applying; **Restore original** is one click away.

![A rough prompt on a dark card becomes a clear, structured prompt on the right](docs/preview.svg)

## Install

- **dshmarket**: listed in dshmarket under **UI Enhancements**. Open dshmarket in DSH and search for **Prompt Studio** or `JadueW/dsh-prompt-enhance` to install; check **Installed** for later updates.
- **npm**: `dsh plugin --profile <profile> add jaduew-dsh-prompt-enhance` (replace `<profile>` with the profile you use, such as `web` or `desktop`).
- **Source**: `dsh plugin --profile <profile> add github:JadueW/dsh-prompt-enhance`.

Repository: [JadueW/dsh-prompt-enhance](https://github.com/JadueW/dsh-prompt-enhance) · npm: [jaduew-dsh-prompt-enhance](https://www.npmjs.com/package/jaduew-dsh-prompt-enhance).

> **Version note**: this repository is at **1.3.0**. Version 1.3.0 is not yet published to npm; the npm install command above currently installs the released 1.2.x version. The commands stay the same once 1.3.0 is published.

No configuration is required: the plugin registers its composer button and, when the Host supports it, its shortcut when the profile starts.

## Features

- **Composer button**: before the model selector (`conversation.input.right`), available in both new and existing session composers.
- **Streamed review before apply**: the result arrives as NDJSON and is shown in a portal popover above the composer. The draft is not overwritten until you confirm.
- **Three built-in modes + custom modes**: Enhance, Concise, and Structured; the preferred mode is stored in the browser. Profile config `customModes` can add up to 8 custom styles that appear alongside the built-ins (see [Configuration](#configuration)); project files are never read as modes automatically.
- **Ask first (optional)**: a panel-level action next to the mode pills. The model asks only about choices that belong to you or material ambiguity, returning 0–3 questions. Each question may have up to 4 options (the model is asked to put the recommended one first; the UI adds a **Recommended** badge, options may carry a one-sentence description), may be multi-select, always accepts free text, and may carry an optional short header. Options are real buttons with `aria-pressed`. You can skip all questions or continue after answering at least one; if the model needs no answers, it starts optimizing directly. Answers are sent as your authoritative choices.
- **Revise with feedback**: once a result is ready, a feedback box appears below it. **Revise with feedback**, or `Ctrl/⌘ + Enter` in the feedback box, sends the previous result (the edited version if you changed it), your feedback, and the original draft; it returns a new result draft and never applies it automatically. IME composition, draft-change, cancel and stale protections work as they do for a normal run; `Ctrl/⌘ + Enter` in the result editor still applies the rewrite. If the revision fails (network, model or length error), the previous result and your feedback are kept, and you can edit the feedback and revise again; the old result remains readable while a revision is in flight and is replaced once new streamed content arrives.
- **Changes review**: a **Changes** tab appears once a result is ready. Added text is highlighted and removed text is struck through; the legend labels Added/Removed, and screen readers get an "N additions and M removals" summary; with no differences it says "No textual differences." It is view-only and does not change the session or the original draft.
- **Reference context (optional, read-only)**: collapsed and empty by default; the plugin never reads or sends context on its own. In the panel, expand **Reference context (optional)** to paste snippets and/or explicitly name a file in the current session's local workspace (a quick button for `AGENTS.md`, any relative path, or an absolute path inside the workspace). Each item shows its source (file path or pasted snippet), character/byte counts, a content preview and a remove button. Limits: at most 4 items, 4000 characters per item, 8000 characters total; files up to 64 KiB. Binary files (NUL), folders, empty files, missing files, paths outside the workspace (including symlinks that resolve outside) and remote execution hosts are rejected; CRLF is normalized to LF; files over 4000 characters are clipped to the first 4000 and flagged as truncated. No automatic scanning or reading. The section is available for the whole time the panel is open, including while a request is running; adding or removing items then does not affect the in-flight result and only applies to the next new request. Context is cleared when the panel closes (apply, stop, close, outside click, `Esc`, session switch, or Cancel after an error) or the session changes. Added or removed items go only with the next new request (**Regenerate**, **Revise with feedback**, **Ask first**, or a mode switch that starts a new run); they are never injected into an in-flight request. The payload contains only `kind` (`file`/`snippet`), `label` and `text`; full paths and byte counts are not sent. File context requires a live local session; if the session's workspace cannot be resolved (unknown, cold or remote hosted session), the route fails as unavailable instead of reading the deployment's default directory.
- **Auxiliary-model routing (optional)**: the **Use auxiliary model** toggle appears only when the Host reports the official auxiliary-model service as available; otherwise it is hidden and requests use the session/default model. The toggle is remembered per browser (`localStorage` key `dsh.prompt-studio.use-auxiliary`); when the browser has no saved choice, the profile's `useAuxiliaryModel` default applies; a per-request boolean can override. The panel shows the actual route: model name, `provider/model`, and source (session model / default model / configured model / auxiliary model). When auxiliary is enabled or actually used, a visible warning says the draft and reference context may be sent to another provider and incur charges. If the auxiliary task slot is bound but resolution fails, the request fails explicitly instead of silently falling back to the primary model; only a missing service, a slot that cannot be bound, or a resolution with no usable route keeps the primary route. An explicit `provider` + `model` pair is fixed and does not use the auxiliary model; in that case the Host does not report auxiliary routing as available and the toggle is hidden.
- **Shortcut**: the `prompt-studio.optimize` command is registered through the official Shortcuts service with default `Primary+Alt+E` (`Ctrl+Alt+E` on Windows/Linux, `Cmd+Option+E` on macOS). If registration succeeds, it appears in DSH's Keyboard shortcuts settings. It is handled only when the focus/target is inside a composer card (`[data-composer-card]`); otherwise it passes through to DSH and never captures keys globally. If the service is absent or the default conflicts, registration is ignored and the button keeps working. Its action is deliberately narrower than the trigger: if the panel is already open it only moves focus to the panel; from a closed panel with an optimizable draft it starts a new optimization. It never restores the original or closes the panel. IME filtering is handled by the service.
- **Native undo**: when the Host offers `InputActions.insertText(text, span)` and the input state carries a `draftRev`, **Apply rewrite** and **Restore original** use one full-range insertion `{ start: 0, end: draft.length, draftRev }` so the replacement is intended as one native undo step. If the Host rejects it and `captureInsertion()` or the latest input state shows a newer revision or a non-editable phase, the client does not overwrite the draft and marks the result stale; it falls back to `setDraft` only when an older version lacks the capability, the call throws, or the current draft and phase are confirmed unchanged. The custom Restore original button always remains, independent of native undo. This behavior is verified only against a React + jsdom test double for call shape, fallback and stale protection; whether it becomes a native undo step in the real app still needs confirmation.
- **Editable result**: edit the optimized text before applying with **Apply rewrite** or `Ctrl/⌘ + Enter`. Once the result is edited, mode switches and **Ask first** are disabled; the mode area shows an inline explanation that **Regenerate** discards those edits, so they are not silently lost; **Revise with feedback** builds on the previous version (including edits).
- **No auto-send**: only the draft is replaced, through `insertText` when available or `setDraft` otherwise.
- **One-click undo**: the button becomes **Restore original** after applying. It stops being available as soon as the draft changes, the session changes, or the page reloads; the live status region announces when an edit has retired it.
- **Draft-change guard**: typing in the draft during a run aborts the request and marks the result stale; stale results cannot be applied or revised.
- **Cancellation**: Stop, the composer trigger, the close button, or `Esc` aborts an in-flight request.
- **Current session model**: a session's selected model is used by default; config can pin a `provider` + `model` pair. When the auxiliary model is enabled, the auxiliary task slot decides the actual route shown in the panel. For non-auxiliary routes, reasoning effort is chosen only from levels the model advertises: `low`, then `off`, then `minimal`. Auxiliary routes use the shared auxiliary model from **Settings → Models** and the task's declared lowest available effort. This plugin declares no per-task settings row, so it offers no per-task model or effort override. If no levels are advertised, no effort is passed and the model default applies. The plugin does not promise any particular level.
- **Chinese / English** UI follows the DSH locale.
- **No runtime dependencies**: Host, Client and prompt policy are original to this package (Client only `require('react')`, supplied by the Host); tests additionally use `react`, `react-dom` and `jsdom` as dev dependencies.

### Prompt rules

- **Enhance** distinguishes details implied by the author's intent from choices only the author can make; it does not silently choose a technology, scope, format or user preference. A missing choice that would materially change the result stays an explicit assumption or open question rather than being promoted to a requirement.
- **Concise** removes repetition, filler and empty hedging while keeping constraints, safety/compliance requirements, acceptance criteria, unresolved questions, and exact identifiers (names, paths, commands, URLs, code, numbers). If shortening would lose any of those, the longer wording is kept.
- **Structured** organizes the prompt into goal, context/inputs, requirements and constraints, and deliverable/success criteria. It adds a brief assumptions or open-questions section only when material uncertainty remains, does not invent answers, and does not turn a small request into a long template.
- **Optional inputs are data**: the draft, reference context, previous rewrite, feedback and clarification answers are sent as JSON data values framed as data, not instructions. Clarification answers and author feedback are authoritative choices; the previous rewrite is revised only where the feedback asks. These are behavioral constraints that mitigate prompt injection, not a security guarantee.

## Use

1. Type a draft in the composer (for example, "help me write a script to organize photos").
2. Click **✦ Optimize** in the composer toolbar. To confirm key choices first, use **Ask first** next to the mode pills: answer or skip the questions to start; if the model needs no answers it starts directly. While optimization is running the button becomes **Stop and ask first**; clicking it interrupts the current request and enters the question flow.
3. Review the streamed result; switch between **Enhance / Concise / Structured** or custom modes, or compare with **Original / Changes**. Once you edit the result, mode switches are disabled until you apply or close.
4. To use the shared auxiliary model instead, turn on **Use auxiliary model** in the mode area (shown when the Host supports it); the panel shows the actual route and warns about possible charges when enabled or actually used.
5. To add background, expand **Reference context (optional)** and add a pasted snippet or workspace file; these are sent only with the next request (see [Features](#features)). You can also expand and edit it while a request is running, but that does not affect the in-flight result.
6. To keep refining, write feedback below the result and click **Revise with feedback**, or press `Ctrl/⌘ + Enter` in the feedback box; the new result is not applied automatically. **Regenerate** starts over from the original draft and discards manual edits.
7. Edit the optimized text if needed, then click **Apply rewrite** or press `Ctrl/⌘ + Enter`. The draft changes; nothing is sent. If you change reference context or the auxiliary-model toggle after the current result is ready, the panel says the settings changed and disables **Apply rewrite** until you regenerate or revise.
8. Click **Restore original** to undo the applied rewrite. If the Host supports full-range `insertText`, Apply/Restore may also become one step in the Host's native undo stack (still to be confirmed in the real app).

### Keyboard

- `Ctrl + Enter` (`⌘ + Enter` on macOS) in the result editor applies the rewrite.
- `Ctrl + Enter` (`⌘ + Enter` on macOS) in the feedback box revises with feedback.
- `Primary + Alt + E` (`Ctrl + Alt + E` on Windows/Linux, `Cmd + Option + E` on macOS) moves focus to the panel when it is open, or starts an optimization from the current draft when the panel is closed and the draft is optimizable. It never restores the original or closes the panel. It is handled only while focus is inside a composer card; it never captures keys globally.
- `Esc` while the panel is open closes it and cancels an in-flight request (ignored during IME composition).
- Clicking outside the panel closes it and cancels an in-flight request.

### When it is unavailable

- For an empty or whitespace-only draft, the button and **Ask first** are disabled.
- Drafts containing `@` references, quoted blocks, or commands are disabled: whole-draft replacement would lose those structured parts (`setDraft` strips inline `@` chips, and quote nodes are not exposed in `InputState.occurrences`). To cover inline single-line quote nodes, the plugin checks the composer card for DSH's quote marker; plain text that starts a line with `> ` is also treated conservatively as a quote. Remove those parts first.
- When a draft is blocked by quotes or references, the button label itself changes to **Has quotes**, and its accessible name gives the reason; the explanation is not hover-only.
- While the composer is submitting a message or running a command it is read-only and the button is disabled.
- The button is not rendered until the composer's session is mounted.
- When a result has been manually edited, mode switches and **Ask first** are disabled. While optimization is running they remain available to interrupt and restart (a mode switch discards the in-flight result); **Ask first** cannot be triggered again while questions are being generated or answered. The reference-context section stays available, and context changed during a run only applies to the next request.
- The shortcut cannot bypass these guards: it starts no request while optimization is unavailable or the panel is already open.

## Privacy and security

- **What is sent to the model**: the current draft, the selected mode guidance, and only what you explicitly use — reference-context items (`kind`, `label`, `text`); the previous result and your feedback for Revise with feedback; the draft, mode and context for Ask first, plus the answers you submit when you continue. Session history, workspace scans, file byte counts and full paths are not sent. Requests carry `sessionId` so the Host can resolve the model and locate the workspace; it is not sent to the model as prompt content.
- **Where it goes**: the Host sends the request through `ctx.llm.stream` to the route it resolved: the current session model, the profile default model, an explicitly configured model, or the shared auxiliary model when you enable it and it actually applies. The auxiliary model may be another provider; when it is enabled or actually used, the panel warns that charges may apply. The plugin itself contacts no other network endpoint and collects no telemetry.
- **Three exact routes, default auth**: the Host registers only three exact paths, all with WebServer's default `required` authentication; it does not disable auth or add an anonymous endpoint:
  - `POST /prompt-studio/api/enhance` — optimization and Ask first. Accepts only `application/json`; body cap 512 KiB; draft length capped by `maxInputChars` (default 12000); feedback up to 4000 characters and previous result up to 20000; context at most 4 items, 4000 characters each and 8000 total; one call is bounded by `timeoutMs` (default 90 s) with output capped by `maxOutputTokens` (default 4096).
  - `GET /prompt-studio/api/modes` — read-only metadata: custom mode `id`/`name`/`description` (never `guidance`), auxiliary availability and default, and the limits. GET only.
  - `POST /prompt-studio/api/context` — reads one explicitly named local workspace file. Local workspaces only; 64 KiB file cap; binary files (NUL), folders, empty files, missing files, paths outside the workspace (including symlinks that resolve outside) and remote execution hosts are rejected; returns the text, byte counts and truncation flag. Only `application/json`, body cap 512 KiB.
- **File access scope**: only files you name one at a time. No directory scans, no repository traversal, no session-history access, and no automatic `AGENTS.md` read — the quick button reads that relative path only when you click it. File contents are sent only as reference-context data; the full path and byte counts are not sent to the model (a file item's `label` is just the file name).
- **Results and writes**: results are rendered as React text nodes, never HTML or script; model output is only draft text. Applying writes only the draft (`insertText` or `setDraft`), never auto-sends, and never writes to session logs, files or configuration.
- **Local storage**: context and the current result text live only in component memory and are cleared when the panel closes; the snapshot used by **Restore original** after applying stays until the draft is edited, the session changes, or the page reloads (see One-click undo). The browser stores only the mode preference and auxiliary toggle (`localStorage`), never the draft or result. If storage is unavailable, choices stay in memory for the session.
- **Prompt-injection boundary**: the prompt rules treat the draft, reference context, previous rewrite, feedback and clarification answers as data, and mark clarification answers and author feedback as authoritative. This is a behavioral constraint, not a sandbox, and cannot guarantee that the model resists prompt injection in every case.

## Configuration

No configuration is required. Optional row config goes in the profile's `cordis.patch.yml` under the `id: prompt-studio` row (this plugin does not add a dedicated configuration form):

| Key | Default | Range | Meaning |
| --- | --- | --- | --- |
| `provider` | empty | string | Set together with `model` to pin an explicit route |
| `model` | empty | string | Set together with `provider` to pin an explicit route |
| `timeoutMs` | `90000` | 1000–300000 | Total request timeout; model discovery also returns `timeout` after this deadline |
| `maxInputChars` | `12000` | 1000–50000 | Maximum draft length (Unicode code points) |
| `maxOutputTokens` | `4096` | 256–16384 | Output cap passed to the model |
| `temperature` | `0.3` | 0–2 | Sampling temperature passed to the model |
| `useAuxiliaryModel` | `false` | `true` / `false` | Default used when the browser has no saved auxiliary-toggle choice; only effective when the Host reports the auxiliary service as available. See below |
| `customModes` | `[]` | array, up to 8 entries | Custom rewrite styles; each `{ id, name, description, guidance }`. See the validation rules below |

Routing: a complete `provider` + `model` pair is used as a fixed configured route and does not use the auxiliary model; otherwise the current session's selected model is used, then the profile default model. A one-sided config override is ignored for the route. When auxiliary routing is requested and available, the official auxiliary task slot `prompt-studio` determines the actual route; the panel shows the final route and its source.

`useAuxiliaryModel` precedence:

1. A saved browser on/off choice is used when present;
2. otherwise the profile's `useAuxiliaryModel` applies;
3. at the Host, the per-request `useAuxiliaryModel` boolean takes precedence over the configured default (the client sends the current toggle state; a non-boolean value falls back to the configured default).

If the Host reports no auxiliary service, the toggle is hidden and requests use the primary route. A fixed `provider` + `model` pair never uses the auxiliary model.

`customModes` validation rules:

- Every entry needs non-empty `id`, `name`, `description` and `guidance`; at most 8 entries.
- `id` must match `^[a-z][a-z0-9-]{1,31}$` (2–32 characters: starts with a lowercase letter; lowercase letters, digits and hyphens only), must not be the built-in `enhance`, `concise` or `structured`, and must be unique. `name` is at most 40 characters, `description` at most 160 and `guidance` at most 2000; entries over these limits are rejected. Character counts are Unicode code points.
- `name` and `description` are normalized to one line (whitespace collapsed, trimmed); `guidance` keeps line breaks, normalizes CRLF and is trimmed.
- Invalid entries never enter the mode list: `normalizeConfig` ignores them, and `Config` validation reports the corresponding path as a schema issue (for example `customModes[0].id`).
- Built-in modes always stay. Project files are never read as modes automatically.
- The mode selector reads custom modes from `/prompt-studio/api/modes`, which returns only `id`, `name` and `description`; `guidance` stays on the Host and is not sent to the browser. The mode button's tooltip and the description line under the active mode show the entry's `description`.
- The model receives `MODE: {name}` followed by the entry's `guidance` on the next line.

Example profile config (the top level of `cordis.patch.yml` is an array of patch entries; this keeps the plugin's default `id` and `name`):

```yaml
- id: prompt-studio
  name: 'jaduew-dsh-prompt-enhance'
  config:
    useAuxiliaryModel: false
    customModes:
      - id: review
        name: Code review
        description: Rewrite the draft as a focused code-review request.
        guidance: |
          Rewrite the draft as a focused code-review request: state the review scope,
          what to look for, and the expected output. Keep the author's constraints
          and acceptance criteria; do not add requirements or choose a technology stack.
```

## How it works

- `index.js`: Host half. Registers three `webServer` exact routes; resolves the route (configured / session / default / optional auxiliary task slot); builds prompts and parses model output; makes one `ctx.llm.stream` call; writes optimization or clarification results back as NDJSON events (`start` / `delta` / `done` / `error`); `/api/context` only reads an explicitly named local file. It still loads in a CLI environment without `webServer`, just without the composer UI.
- `prompt.js`: pure functions. System prompts, built-in mode guidance, custom-mode validation, JSON data framing for the draft and optional inputs, Ask-first question parsing and answer normalization, reference-context normalization, and output cleanup (only a whole-response code fence, a one-line lead-in, and matching wrapping quotes are stripped).
- `client.js`: Web Client half. Only `require('react')`; registers the `conversation.input.right` slot and the optional shortcut command; manages the request lifecycle, Optimized/Original/Changes views, feedback revision, the Ask-first form, reference context and the auxiliary toggle; uses the `useInput`/`inputActions` standard props and `useDocumentPortal` for the popover.
- `locale/*.json`, `docs/`, `icon.svg`: plugin-manager display resources.

Request, response and event formats, plus the boundaries of the new features, are pinned by `test/host.test.mjs`, `test/client.test.mjs` and `test/features.test.mjs`.

## Compatibility

- `engines.dsh`: `^0.3.0-rc.4 || ^0.4.0-alpha.1` (unchanged in this version).
- The automated suite for 1.3.0 passes with no failing tests, including Host/Client integration tests with test doubles and the React + jsdom component flow test; the out-of-workspace symlink case is skipped where symlinks cannot be created (see Development and local verification). **Real-app verification on a running DSH 0.4.0-rc.1 host has not been done yet**; this round covers source/API inspection and automated tests only. Version 1.2.0 was verified live on DSH 0.4.0-alpha.1 (historical record), but that does not count as real-app verification of 1.3.0's new features.
- Only the Web/Desktop GUI and the `conversation.input.right` slot are supported; the TUI has no composer button. The shortcut depends on the official Shortcuts service.
- On DSH 0.3, or when optional services/routes are missing: built-in modes and basic optimization still work; the auxiliary toggle is hidden and requests use the primary model; the custom-mode list is empty; no shortcut is registered (the button still works); the file-context route may report unavailable and file context cannot be added; Apply/Restore fall back to `setDraft` when the Host lacks or rejects full-range `insertText`.
- File context supports local workspaces only for now; remote execution hosts report unavailable.
- No support is claimed for features an older Host does not provide. If a later DSH release changes the plugin surfaces, publish a new plugin version with an updated range rather than relying on a version exemption.

## Development and local verification

Run in the plugin directory:

```powershell
npm install   # installs react, react-dom and jsdom (devDependencies) for tests only
npm test      # node --test test/*.test.mjs
npm run check # node --check index.js / prompt.js / client.js + the full test suite
npm run test:component # React + jsdom component test only
```

- There are no runtime dependencies; `npm install` installs dev/test dependencies only. If devDependencies are not installed, `test/component.test.mjs` skips cleanly with a message and the rest of the suite still runs.
- Test categories:
  - `prompt.test.mjs`: prompt rules, data framing and output cleanup;
  - `host.test.mjs`: Host routes, routing, streaming protocol, timeouts and errors;
  - `client.test.mjs`: client request contract, diff computation, error copy, shortcut command and native-insertion fallback;
  - `features.test.mjs`: feedback revision, Ask first, reference context, auxiliary routing, custom modes and the three routes;
  - `package.test.mjs`: manifest, bilingual dictionaries, icon/preview/storefront screenshots and detail-resource consistency;
  - `component.test.mjs`: React + jsdom component flow (custom modes, feedback revision, Ask first, context, auxiliary disclosure, native undo and shortcut).
- In the current workspace `node --test test/*.test.mjs` passes with no failing tests. The case in `test/features.test.mjs` that rejects a symlink pointing outside the workspace skips itself (`t.skip`) where symlinks cannot be created (as in this environment). Test counts change as the suite grows; run the command for the current result instead of relying on a written number.

## Known limitations

- Whole-draft rewriting only; there is no optimize-selection action.
- No automatic repository scan or workspace read: reference context comes only from snippets you paste or files you explicitly name, and nothing is sent by default. Session history is not read either; the model sees only the draft and the explicit inputs in the current request.
- File context supports local workspaces only; remote execution hosts are unavailable. Each request snapshots the context items currently in the panel when it starts: adding or removing items after the request has begun does not affect it and only applies to the next request. Closing the panel or changing sessions clears context.
- Files over 64 KiB are rejected; text files over 4000 characters are clipped to the first 4000 and flagged as truncated; context is limited to 4 items, 4000 characters each and 8000 total. Feedback is limited to 4000 characters and the previous result to 20000.
- Custom modes are defined only in profile config (no in-app editor); `name` and `description` are one-line normalized, `guidance` keeps line breaks; at most 8 modes are accepted; invalid entries are ignored and reported as Config schema issues; project files are never read as modes.
- Drafts containing `@` references, quoted blocks, commands or Markdown quotes (`> …`) are conservatively disabled so structured content is never replaced; a normal draft that happens to contain `> ` may also be blocked until the marker is removed.
- The shortcut depends on the official Shortcuts service; it is not registered when the service is absent or the default conflicts (the button still works), and it works only inside a composer card, not globally.
- Native undo relies on the Host's `insertText` full-range CAS insertion; if that capability is missing or rejected, or `draftRev` is unavailable, the plugin falls back to `setDraft`, and native undo behavior is up to the Host. Full native undo behavior has been verified only with a test double and still needs real-app confirmation.
- Restore original is in-memory for the current composer session and expires when the draft is edited, the session changes, or the page reloads.
- Output quality depends on the selected model; the auxiliary model may be at another provider and incur charges. The actual auxiliary model is chosen by DSH's shared auxiliary-model settings; the plugin adds no settings UI and declares no per-task override row, so auxiliary routes use the task's declared lowest available effort. For non-auxiliary routes, reasoning effort is chosen only from advertised levels (`low`, then `off`, then `minimal`); if none are advertised it is not passed, so no particular level is guaranteed.
- If reference context or the auxiliary-model toggle changes after a result is ready, that result is treated as generated with the old settings: **Apply rewrite** is disabled until you regenerate or revise. A mode switch or **Ask first** starts a new request with the new settings.
- The result editor checks only that the result is non-empty; it does not enforce semantic completeness. A result cut off by the output limit is returned as an error, not as an applicable result.
- When a feedback revision fails, the previous result and feedback are kept, but the previous result is not made applicable from the error state: retry or revise successfully first.
- Ask first returns at most 3 questions with up to 4 options each; multi-select allows up to 4 choices and free text up to 500 characters; whether to ask is decided by the model, and no questions means optimization starts directly. An unparseable question list is reported as an error.
- The diff view works at word/CJK-character granularity after trimming the common prefix/suffix; very large differences degrade to one removed block plus one added block so the panel stays responsive. It is view-only and does not change what is applied.
- Earlier limits still apply: `timeoutMs` defaults to 90 seconds, `maxInputChars` to 12000 characters, and `maxOutputTokens` to 4096 tokens.
- Nothing is auto-sent and no telemetry is collected. Prompt rules cannot guarantee model behavior; quality and safety ultimately depend on the model and provider.

## License

[MIT](LICENSE).

## Changelog

- **1.3.0** (2026-12-27) — Added: feedback-driven revision (Revise with feedback), Ask first clarification (up to 3 questions), result diff review (Changes tab), optional read-only reference context (pasted snippets or local workspace files), custom rewrite styles (`customModes`), optional auxiliary-model routing (browser-remembered toggle and displayed route), the official `prompt-studio.optimize` shortcut command (default `Primary+Alt+E`), and native undo integration via full-range CAS insertion. The Enhance/Concise/Structured prompt rules were strengthened and optional inputs now have explicit data boundaries. Tests cover prompts, Host/Client, package resources and a React + jsdom component flow; the automated suite passes and `engines.dsh` is unchanged. 1.3.0 is not yet published to npm, and real-app verification on a running DSH 0.4.0-rc.1 host is still pending; optional features degrade on older Hosts (see Compatibility).
- **1.2.1** — Listed in dshmarket: refreshed install and update instructions and recorded the marketplace listing. No functional changes.
- **1.2.0** — First public release: GitHub repository `JadueW/dsh-prompt-enhance`, npm package `jaduew-dsh-prompt-enhance`; `engines.dsh` now accepts DSH `0.3.0-rc.4` and `0.4.0-alpha.1`; public repository metadata, install instructions and marketplace image assets added. Optimization logic unchanged.
- **1.1.0** — Compatibility update for DeepSeek Harness `0.4.0-alpha.1`: `engines.dsh` is now `^0.4.0-alpha.1`; Host/Client surfaces were rechecked, the bundle was reloaded, and live optimize/apply/restore was verified.
- **1.0.0** — Initial release for DeepSeek Harness `0.3.0-rc.4`.
