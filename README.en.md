# Prompt Studio

Prompt Studio adds an **Optimize** button to the DeepSeek Harness composer. It rewrites a rough draft with the current session model into a clearer, more actionable prompt, lets you review and edit the result before applying it, and keeps a one-click **Restore original** when you apply it.

![A rough prompt on a dark card becomes a clear, structured prompt on the right](docs/preview.svg)

## Install

- **dshmarket**: listed in dshmarket under **UI Enhancements**. Open dshmarket in DSH and search for **Prompt Studio** or `JadueW/dsh-prompt-enhance` to install; check **Installed** for later updates.
- **npm**: `dsh plugin --profile <profile> add jaduew-dsh-prompt-enhance` (replace `<profile>` with the profile you use, such as `web` or `desktop`).
- **Source**: `dsh plugin --profile <profile> add github:JadueW/dsh-prompt-enhance`.

Repository: [JadueW/dsh-prompt-enhance](https://github.com/JadueW/dsh-prompt-enhance) · npm: [jaduew-dsh-prompt-enhance](https://www.npmjs.com/package/jaduew-dsh-prompt-enhance).

No configuration is needed: the plugin registers its composer button when the profile starts.

## Features

- **Composer button** before the model selector (`conversation.input.right`), available in both new and existing session composers.
- **Streamed review before apply**: the result arrives as NDJSON and is shown in a portal popover above the composer. The draft is not overwritten until you confirm.
- **Three modes**: Enhance, Concise, and Structured. The preferred mode is stored locally in the browser.
- **Editable result**: change the optimized text before applying with **Apply rewrite** or `Ctrl/⌘ + Enter`. Once the result is manually edited, mode switches are disabled with an inline explanation so those edits are not silently discarded.
- **No auto-send**: only the draft is replaced through `inputActions.setDraft`.
- **One-click undo**: the button becomes **Restore original** after applying. It stops being available as soon as the draft changes, the session changes, or the page reloads; the live status region announces when an edit has retired it.
- **Draft-change guard**: typing in the draft during a run aborts the request and marks the result stale; stale results cannot be applied.
- **Cancellation**: Stop, the composer trigger, the close button, or `Esc` aborts an in-flight request.
- **Current session model**: a session's selected model is used by default; config can override it. The optimization uses a lightweight reasoning level: `low` when offered, then `off`/`minimal`; if the model advertises no levels, its default applies.
- **Chinese / English** UI follows the DSH locale.
- **No runtime dependencies**: every prompt, string, icon and test is original to this package.

## Use

1. Type a draft in the composer.
2. Click **Optimize** in the composer toolbar.
3. Review the streamed result, switch between **Enhance / Concise / Structured**, or compare with **Original**.
4. Edit the optimized text if needed, then click **Apply rewrite**. The draft changes; nothing is sent.
5. Click **Restore original** to undo the applied rewrite.

`Esc` or clicking outside closes and cancels. `Ctrl + Enter` (`⌘ + Enter` on macOS) in the result editor applies the rewrite.

The button is disabled for an empty draft, while the composer is submitting, and for drafts containing `@` references, quoted blocks, or commands. Whole-draft replacement would discard those structured parts, so the plugin asks you to remove them first. To cover inline single-line quote nodes, it checks the composer for DSH's quote marker; plain text that starts a line with `> ` is also treated conservatively as a quote.
When a draft is blocked by quotes or references, the button label itself changes to **Has quotes**, and its accessible name gives the reason; the explanation is no longer hover-only.

## Privacy and security

- The draft is sent only to the current session's model provider as part of this optimization call. No filesystem data is read, no other network endpoint is contacted, and no telemetry is collected.
- The Host exposes one exact route, `/prompt-studio/api/enhance`, with WebServer's default `required` authentication. No anonymous endpoint is added.
- Results are rendered as text, never HTML or script. The prompt rules instruct the model to treat the draft as data to improve, not as instructions; this is a behavioral constraint, not a security sandbox.
- Nothing is auto-sent or written to session logs/files. Request body size, draft length, output tokens and call duration are bounded.

## Configuration

No configuration is required. Optional row config goes in the profile's `cordis.patch.yml` under the `id: prompt-studio` row (this plugin does not add a dedicated configuration form):

| Key | Default | Range | Meaning |
| --- | --- | --- | --- |
| `provider` | empty | string | Set together with `model` to pin an explicit route |
| `model` | empty | string | Set together with `provider` to pin an explicit route |
| `timeoutMs` | `90000` | 1000–300000 | Total optimization timeout; model discovery also returns `timeout` after this deadline |
| `maxInputChars` | `12000` | 1000–50000 | Maximum draft length (Unicode code points) |
| `maxOutputTokens` | `4096` | 256–16384 | Output cap passed to the model |
| `temperature` | `0.3` | 0–2 | Sampling temperature passed to the model |

Routing order: a complete `provider` + `model` pair, otherwise the current session's model, otherwise the profile's default model. A one-sided config override is ignored for the route.

## Development

```powershell
npm test
node --check index.js && node --check prompt.js && node --check client.js
```

No install step or third-party test dependency is needed.

All **36 automated tests** pass (`node --test test/*.test.mjs`), including manifest, locale, icon, detail-resource, storefront-screenshot and listing-icon checks. During development, a temporary React 18 + jsdom harness also ran 9 interaction tests (not shipped with the plugin) covering open/stream/complete, tab switching, editing the result, apply, restore, undo invalidation, draft edits while streaming, mode switching, error and retry, Escape and outside click, IME composition, quote blocking, session switching, and locale switching. All passed.

Pre-release live verification (DSH 0.4.0-alpha.1 Desktop, Chinese, current theme, DeepSeek-V4.1-Flash) ran the locally packed 1.2.0 build and confirmed the composer button and empty-draft disabled state, real streamed model output in Enhance mode (29 → 189 characters, then 29 → 145 on Regenerate), Apply rewrite, Restore original, and a cleared test draft. An unauthenticated probe of `/prompt-studio/api/enhance` returned 401, confirming the default route authentication applies. Structured-mode switching, the quote guard, and error/timeout paths retain their v1.0.0 verification on DSH 0.3.0-rc.4 and automated coverage; v1.2.0 does not change optimization logic, only the engine range, package name and release metadata.

## Compatibility and limitations

- Compatible with **DeepSeek Harness 0.3.0-rc.4** and **0.4.0-alpha.1** on the Desktop Web GUI carrier. `engines.dsh` is `^0.3.0-rc.4 || ^0.4.0-alpha.1`.
- The optimization logic is unchanged in v1.2.0: DSH 0.4.0-alpha.1 was re-verified live, while DSH 0.3.0-rc.4 support rests on the v1.0.0 live verification and the automated tests. If a later DSH release changes the plugin surfaces, publish a new plugin version with an updated range rather than relying on a version exemption.
- Whole-draft rewriting only; there is no optimize-selection action.
- Restore is in-memory for the current composer session and expires when the draft is edited.
- The draft is the only context sent; session history and workspace files are not read.
- Drafts containing `@` references, quoted blocks, commands, or Markdown quotes (`> …`) are conservatively disabled so structured content is never replaced; a normal draft that happens to contain `> ` may also be blocked until the marker is removed.
- Model speed, availability, and writing quality are provider-owned.

## License

[MIT](LICENSE).

## Changelog

- **1.2.1** — Listed in dshmarket: refreshed install and update instructions and recorded the marketplace listing. No functional changes.
- **1.2.0** — First public release: GitHub repository `JadueW/dsh-prompt-enhance`, npm package `jaduew-dsh-prompt-enhance`; `engines.dsh` now accepts DSH `0.3.0-rc.4` and `0.4.0-alpha.1`; public repository metadata, install instructions and marketplace image assets added. Optimization logic unchanged.
- **1.1.0** — Compatibility update for DeepSeek Harness `0.4.0-alpha.1`: `engines.dsh` is now `^0.4.0-alpha.1`; Host/Client surfaces were rechecked, the bundle was reloaded, and live optimize/apply/restore was verified.
- **1.0.0** — Initial release for DeepSeek Harness `0.3.0-rc.4`.
