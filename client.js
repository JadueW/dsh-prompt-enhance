/**
 * Prompt Studio — Web client half.
 *
 * The composer trigger and its review popover live in one component. The
 * popover is rendered through the host's document portal so it clears the
 * composer's overflow and stacking contexts. The only network call is a
 * same-origin POST to this package's Host route; no Harness client package is
 * imported and no DOM outside this component is read or mutated.
 */
window.__ModuleLoader__.load({
  id: 'jaduew-dsh-prompt-enhance',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useLayoutEffect, useRef, useState } = React

    const NS = 'prompt-studio'
    const ENHANCE_PATH = '/prompt-studio/api/enhance'
    const MODES_PATH = '/prompt-studio/api/modes'
    const CONTEXT_PATH = '/prompt-studio/api/context'
    const STORAGE_KEY = 'dsh.prompt-studio.preferred-mode'
    const AUX_STORAGE_KEY = 'dsh.prompt-studio.use-auxiliary'
    const MODES = ['enhance', 'concise', 'structured']
    const DEFAULT_LIMITS = Object.freeze({
      contextItems: 4,
      contextChars: 8000,
      contextItemChars: 4000,
      feedbackChars: 4000,
    })
    const CUSTOM_MODE_ID = /^[a-z][a-z0-9-]{1,31}$/

    /* COPY:zh:start */
    const ZH = {
      'trigger.optimize': '优化',
      'trigger.optimizeAria': '优化提示词',
      'trigger.optimizeTitle': '用 AI 优化当前草稿，生成更清晰、可执行的提示词',
      'trigger.undo': '还原原文',
      'trigger.undoTitle': '已应用优化结果。点击还原原文',
      'trigger.running': '优化中',
      'trigger.runningTitle': '正在优化当前草稿；点击可停止',
      'trigger.stopAria': '停止优化',
      'trigger.runningAria': '优化中，点击停止',
      'trigger.closeAria': '关闭优化面板',
      'trigger.close': '关闭',
      'trigger.blockedLabel': '含引用',
      'trigger.blockedAria': '含引用，无法优化；请先移除 @ 引用或引用块',
      'trigger.lockedLabel': '不可用',
      'trigger.lockedAria': '不可用：输入框暂时不可编辑，完成当前操作后再试',
      'trigger.emptyTitle': '先输入一段草稿，再优化提示词',
      'trigger.lockedTitle': '输入框暂时不可编辑，完成当前操作后再试',
      'trigger.referenceTitle': '草稿中含有 @ 引用或引用块，请先移除后再优化',
      'trigger.unavailableTitle': '优化提示词（当前不可用）',
      'trigger.closeTitle': '关闭优化面板',
      'announce.applied': '已应用优化结果，可在输入框旁还原原文。',
      'announce.restored': '已还原原文。',
      'announce.stopped': '已停止优化。',
      'announce.stale': '草稿已修改，本次结果已失效。',
      'announce.ready': '优化结果已生成，请查看并选择是否应用。',
      'announce.undoExpired': '草稿已修改，原文还原已失效。',
      'panel.title': '优化提示词',
      'panel.close': '关闭',
      'panel.subtitlePending': '正在获取当前会话的模型…',
      'panel.subtitle': '由 {model} 生成 · 只写回草稿，不会发送',
      'panel.modeLabel': '优化方式',
      'panel.modesAria': '选择优化方式',
      'mode.enhance': '增强',
      'mode.concise': '简洁',
      'mode.structured': '结构化',
      'mode.enhance.desc': '补清目标、范围与交付物，保留原意。',
      'mode.concise.desc': '压缩冗余表达，保留关键要求与约束。',
      'mode.structured.desc': '按目标、要求与交付物整理成清晰结构。',
      'panel.tab.result': '优化后',
      'panel.tab.original': '原文',
      'panel.tabsAria': '查看优化结果或原文',
      'panel.editHint': '优化结果可直接编辑，再应用到草稿。',
      'panel.editedModeHint': '结果已手动修改；切换方式或重新优化会丢弃这些修改。可先应用，或用“按反馈再改一版”保留修改。',
      'panel.retryEditedHint': '重新优化会丢弃当前手动修改',
      'panel.originalHint': '这是本次优化使用的原稿。',
      'panel.running': '正在优化… {n} 字',
      'panel.thinking': '正在理解你的目标，稍等片刻…',
      'panel.stop': '停止',
      'panel.retry': '重新优化',
      'panel.apply': '应用改写',
      'panel.applyHint': '替换当前草稿，不会发送消息',
      'panel.cancel': '取消',
      'panel.stale': '草稿已修改，这次结果不再适用。',
      'panel.staleHint': '请基于最新草稿重新优化。',
      'panel.staleRetry': '基于当前草稿重试',
      'panel.errorTitle': '优化没有完成',
      'panel.error.retry': '重试',
      'panel.error.connection': '无法连接到优化服务。请刷新页面后再试。',
      'panel.error.too_long': '草稿超过 {max} 字上限，请先精简。',
      'panel.error.model_unavailable': '没有可用的模型。请先在输入框中选择模型。',
      'panel.error.timeout': '优化超时，请重试。',
      'panel.error.truncated': '结果达到长度上限，未完成。请重试，或改用“简洁”方式。',
      'panel.error.empty_result': '模型没有返回可用的提示词，请重试。',
      'panel.error.empty_input': '草稿为空，请先输入内容。',
      'panel.error.rate_limit': '模型服务当前繁忙，请稍后重试。',
      'panel.error.quota': '当前模型的额度或凭据不可用，请检查后再试。',
      'panel.error.model_unsupported': '当前模型不支持这次优化。请切换模型后重试。',
      'panel.error.generic': '模型调用失败：{detail}',
      'panel.error.internal': '优化服务出了点问题，请稍后重试。',
      'panel.footerNote': '不会自动发送消息',
      'panel.chars': '{before} → {after} 字',
      'panel.applyUnavailable': '优化结果为空，无法应用。',
      'panel.originalAria': '原始草稿',
      'panel.resultAria': '优化后的提示词',
      'shortcut.optimize': '优化提示词',
      'panel.routeLine': '路由：{provider}/{model} · {source}',
      'panel.source.session': '会话模型',
      'panel.source.default': '默认模型',
      'panel.source.custom': '配置模型',
      'panel.source.auxiliary': '辅助模型',
      'panel.source.other': '其他来源',
      'aux.toggle': '使用辅助模型',
      'aux.hint': '改用设置中的共享辅助模型；草稿与参考上下文可能发送到其他提供方并产生费用。更改后对下一次生成生效。',
      'aux.warning': '已启用辅助模型：草稿和参考上下文可能发送到其他提供方并产生费用。',
      'panel.tab.diff': '变更',
      'panel.tabsAria': '查看优化结果、原文或变更',
      'panel.diffAria': '原文与优化结果的差异',
      'panel.diffAdded': '新增',
      'panel.diffRemoved': '删除',
      'panel.diffSummary': '新增 {added} 处，删除 {removed} 处',
      'panel.diffEmpty': '没有文本差异。',
      'panel.diffHint': '删除线为原文中被移除的内容，高亮为新增内容。',
      'panel.feedbackLabel': '这版还哪里不满意？',
      'panel.feedbackPlaceholder': '例如：更口语一些，但保留验收标准；不要新增技术选型。',
      'panel.revise': '按反馈再改一版',
      'panel.reviseHint': '以上一版结果（含你的手动修改）为基础，只返回新草稿，不会自动应用。',
      'panel.reviseEmpty': '先写下希望如何修改。',
      'panel.regenerateHint': '重新优化会从原文开始，丢弃当前手动修改。',
      'panel.controlsChanged': '上下文或辅助模型设置已更改；当前结果是在原设置下生成的。请先重新优化或按反馈再改一版，再应用。',
      'panel.applyStaleControls': '设置已更改，请先重新优化或按反馈再改一版。',
      'panel.errorTitleClarify': '没能准备好问题',
      'panel.error.feedback_too_long': '反馈超过 {max} 字上限。',
      'panel.error.previous_too_long': '上一版结果超过 {max} 字上限，无法按反馈修改；请精简后重试。',
      'panel.error.context_too_long': '参考上下文超过上限（{max} 字）。请移除一些内容后重试。',
      'panel.error.clarify_failed': '模型没有返回可读的问题列表，请重试。',
      'clarify.open': '先问清楚',
      'clarify.openHint': '先让模型判断是否需要确认；必要时只就你需要决定的事项提 1–3 个问题，再开始优化。',
      'clarify.openStop': '停止并先问清楚',
      'clarify.openStopHint': '停止当前优化，先让模型确认几个问题。',
      'clarify.thinking': '正在判断是否需要先问清楚…',
      'clarify.intro': '模型想先确认下面这些事项。只回答你在意的即可；也可以全部跳过，直接优化。',
      'clarify.multi': '可多选',
      'clarify.recommended': '推荐',
      'clarify.customPlaceholder': '或者直接输入你的回答…',
      'clarify.customAria': '补充回答：{question}',
      'clarify.skip': '跳过，直接优化',
      'clarify.continue': '按回答继续',
      'clarify.continueEmpty': '回答至少一项后可继续；也可以跳过。',
      'clarify.maxSelected': '最多选择 {max} 项',
      'announce.clarify': '模型想先确认几个问题。回答或跳过后继续。',
      'announce.revising': '正在根据反馈修改上一版。',
      'context.toggle': '参考上下文（可选）· {n}/{max} 项 · {chars}/{charMax} 字',
      'context.intro': '仅在你明确添加后才会随优化发送给模型。不会自动读取或扫描工作区。关闭面板或切换会话后清空。',
      'context.hintApply': '新增、移除上下文或切换辅助模型，都会随下一次新请求（切换方式、先问清楚、重新优化或按反馈再改一版）发送；当前结果不会自动更新。',
      'context.snippetPlaceholder': '粘贴一段参考片段…',
      'context.addSnippet': '添加片段',
      'context.filePlaceholder': '工作区内的相对路径，例如 AGENTS.md',
      'context.addFile': '读取文件',
      'context.agentsButton': '读取 AGENTS.md',
      'context.snippetLabel': '粘贴片段 {n}',
      'context.source.file': '文件 · {path}',
      'context.source.snippet': '粘贴片段',
      'context.chars': '{chars} 字 · {bytes} 字节',
      'context.truncated': '文件较长，仅截取前 {max} 字。',
      'context.preview': '查看内容预览',
      'context.remove': '移除上下文：{label}',
      'context.empty': '还没有添加上下文。',
      'context.localOnly': '仅支持当前会话的本地工作区文件，单文件上限 64 KiB。',
      'context.loading': '正在读取…',
      'context.error.outside': '只能添加当前工作区目录内的文件。',
      'context.error.not_found': '当前工作区中找不到该文件。',
      'context.error.not_file': '只能添加普通文件，不能添加目录。',
      'context.error.too_large': '文件超过 64 KiB，无法作为上下文。',
      'context.error.binary': '不能添加二进制文件。',
      'context.error.empty': '该文件为空。',
      'context.error.unavailable': '当前会话无法读取本地文件；文件上下文仅支持本地工作区。',
      'context.error.invalid': '请填写当前工作区内的文件路径。',
      'context.error.count': '最多添加 {max} 项上下文。',
      'context.error.item': '单项上下文最多 {max} 字；请缩短片段或换一个文件。',
      'context.error.total': '参考上下文合计最多 {max} 字；请先移除一些内容。',
      'context.error.noSession': '当前没有可用的会话，无法读取工作区文件。',
      'context.error.generic': '无法添加该上下文。',
    }
    /* COPY:zh:end */
    /* COPY:en:start */
    const EN = {
      'trigger.optimize': 'Optimize',
      'trigger.optimizeAria': 'Optimize prompt',
      'trigger.optimizeTitle': 'Refine the current draft into a clearer, more actionable prompt with AI',
      'trigger.undo': 'Restore original',
      'trigger.undoTitle': 'Optimization applied. Click to restore the original draft.',
      'trigger.running': 'Optimizing',
      'trigger.runningTitle': 'Optimizing the current draft. Click to stop.',
      'trigger.stopAria': 'Stop optimizing',
      'trigger.runningAria': 'Optimizing — click to stop',
      'trigger.closeAria': 'Close optimization panel',
      'trigger.close': 'Close',
      'trigger.blockedLabel': 'Has quotes',
      'trigger.blockedAria': 'Has quotes and cannot be optimized. Remove @ references or quoted blocks first.',
      'trigger.lockedLabel': 'Unavailable',
      'trigger.lockedAria': 'Unavailable: the composer is busy and cannot be edited right now.',
      'trigger.emptyTitle': 'Write a draft first, then optimize it',
      'trigger.lockedTitle': 'The composer is busy and cannot be edited right now.',
      'trigger.referenceTitle': '@ references and quoted text in the draft would be lost. Remove them first.',
      'trigger.unavailableTitle': 'Optimize prompt (unavailable)',
      'trigger.closeTitle': 'Close Prompt Studio',
      'announce.applied': 'Optimization applied. You can restore the original from the composer.',
      'announce.restored': 'Original draft restored.',
      'announce.stopped': 'Optimization stopped.',
      'announce.stale': 'The draft changed, so this result is stale.',
      'announce.ready': 'The optimized prompt is ready. Review it and choose whether to apply it.',
      'announce.undoExpired': 'Draft edited — Restore original is no longer available.',
      'panel.title': 'Optimize prompt',
      'panel.close': 'Close',
      'panel.subtitlePending': 'Finding the current session model…',
      'panel.subtitle': 'Drafted with {model} · writes to the draft only, never sends',
      'panel.modeLabel': 'Mode',
      'panel.modesAria': 'Choose an optimization mode',
      'mode.enhance': 'Enhance',
      'mode.concise': 'Concise',
      'mode.structured': 'Structured',
      'mode.enhance.desc': 'Clarify the goal, scope, and deliverable while preserving intent.',
      'mode.concise.desc': 'Tighten the wording while keeping key requirements and constraints.',
      'mode.structured.desc': 'Organize the goal, requirements, and deliverable into a clear structure.',
      'panel.tab.result': 'Optimized',
      'panel.tab.original': 'Original',
      'panel.tabsAria': 'View the optimized prompt or the original',
      'panel.editHint': 'Edit the result before applying it to the draft.',
      'panel.editedModeHint': 'You edited this result. Switching modes or regenerating discards those edits; apply first, or use Revise with feedback to keep them.',
      'panel.retryEditedHint': 'Regenerate discards your manual edits.',
      'panel.originalHint': 'This is the draft this run started from.',
      'panel.running': 'Optimizing… {n} chars',
      'panel.thinking': 'Reading your intent — one moment…',
      'panel.stop': 'Stop',
      'panel.retry': 'Regenerate',
      'panel.apply': 'Apply rewrite',
      'panel.applyHint': 'Replaces the current draft; does not send a message',
      'panel.cancel': 'Cancel',
      'panel.stale': 'The draft changed, so this result is stale.',
      'panel.staleHint': 'Regenerate from the latest draft.',
      'panel.staleRetry': 'Retry with current draft',
      'panel.errorTitle': 'Optimization didn’t finish',
      'panel.error.retry': 'Retry',
      'panel.error.connection': 'Could not reach the optimization service. Refresh the page and try again.',
      'panel.error.too_long': 'The draft exceeds the {max}-character limit. Shorten it first.',
      'panel.error.model_unavailable': 'No model is available. Choose a model in the composer first.',
      'panel.error.timeout': 'Optimization timed out. Please try again.',
      'panel.error.truncated': 'The result hit its length limit before finishing. Try again, or use Concise mode.',
      'panel.error.empty_result': 'The model returned no usable prompt. Please try again.',
      'panel.error.empty_input': 'The draft is empty. Write something first.',
      'panel.error.rate_limit': 'The model service is busy right now. Try again in a moment.',
      'panel.error.quota': 'The current model’s quota or credentials are unavailable. Check them and try again.',
      'panel.error.model_unsupported': 'The current model cannot run this optimization. Switch models and try again.',
      'panel.error.generic': 'The model request failed: {detail}',
      'panel.error.internal': 'Something went wrong in Prompt Studio. Please try again.',
      'panel.footerNote': 'Nothing is sent automatically',
      'panel.chars': '{before} → {after} chars',
      'panel.applyUnavailable': 'The result is empty and cannot be applied.',
      'panel.originalAria': 'Original draft',
      'panel.resultAria': 'Optimized prompt',
      'shortcut.optimize': 'Optimize prompt',
      'panel.routeLine': 'Route: {provider}/{model} · {source}',
      'panel.source.session': 'session model',
      'panel.source.default': 'default model',
      'panel.source.custom': 'configured model',
      'panel.source.auxiliary': 'auxiliary model',
      'panel.source.other': 'other source',
      'aux.toggle': 'Use auxiliary model',
      'aux.hint': 'Use the shared auxiliary model from Settings. The draft and reference context may be sent to another provider and incur charges. Changes take effect on the next run.',
      'aux.warning': 'Auxiliary model enabled: the draft and reference context may be sent to another provider and incur charges.',
      'panel.tab.diff': 'Changes',
      'panel.tabsAria': 'View the optimized prompt, the original, or the changes',
      'panel.diffAria': 'Differences between the original and the optimized prompt',
      'panel.diffAdded': 'Added',
      'panel.diffRemoved': 'Removed',
      'panel.diffSummary': '{added} additions and {removed} removals',
      'panel.diffEmpty': 'No textual differences.',
      'panel.diffHint': 'Strikethrough marks text removed from the original; highlight marks added text.',
      'panel.feedbackLabel': 'What would you change in this version?',
      'panel.feedbackPlaceholder': 'e.g., Make it more conversational, but keep the acceptance criteria; don’t pick a tech stack.',
      'panel.revise': 'Revise with feedback',
      'panel.reviseHint': 'Uses the previous result (including your manual edits) as the base. Returns a new draft; never applies it automatically.',
      'panel.reviseEmpty': 'Write what you want changed first.',
      'panel.regenerateHint': 'Regenerate starts from the original draft and discards your manual edits.',
      'panel.controlsChanged': 'Reference context or the auxiliary-model setting changed. This result was generated with the previous settings; regenerate or revise before applying.',
      'panel.applyStaleControls': 'Settings changed. Regenerate or revise first.',
      'panel.errorTitleClarify': 'Couldn’t prepare questions',
      'panel.error.feedback_too_long': 'Feedback exceeds the {max}-character limit.',
      'panel.error.previous_too_long': 'The previous result exceeds the {max}-character limit and cannot be revised. Shorten it and try again.',
      'panel.error.context_too_long': 'Reference context exceeds the limit ({max} characters). Remove some content and try again.',
      'panel.error.clarify_failed': 'The model did not return a readable question list. Please try again.',
      'clarify.open': 'Ask first',
      'clarify.openHint': 'Ask the model to check whether anything needs confirming, ask up to three questions if needed, then optimize.',
      'clarify.openStop': 'Stop and ask first',
      'clarify.openStopHint': 'Stop the current run and ask a few questions first.',
      'clarify.thinking': 'Checking whether a few questions would help…',
      'clarify.intro': 'The model wants to confirm a few points. Answer only what matters to you, or skip and optimize directly.',
      'clarify.multi': 'Select all that apply',
      'clarify.recommended': 'Recommended',
      'clarify.customPlaceholder': 'Or type your answer…',
      'clarify.customAria': 'Additional answer: {question}',
      'clarify.skip': 'Skip and optimize',
      'clarify.continue': 'Continue with answers',
      'clarify.continueEmpty': 'Answer at least one question to continue, or skip.',
      'clarify.maxSelected': 'Up to {max} choices',
      'announce.clarify': 'The model has a few questions first. Answer or skip them to continue.',
      'announce.revising': 'Revising the previous version with your feedback.',
      'context.toggle': 'Reference context (optional) · {n}/{max} items · {chars}/{charMax} chars',
      'context.intro': 'Only what you explicitly add is sent with an optimization. No automatic reading or workspace scanning. Cleared when the panel closes or the session changes.',
      'context.hintApply': 'Added/removed context or an auxiliary-model change applies to the next new request (mode switch, Ask first, Regenerate, or Revise with feedback). The current result is not updated automatically.',
      'context.snippetPlaceholder': 'Paste a reference snippet…',
      'context.addSnippet': 'Add snippet',
      'context.filePlaceholder': 'Relative path in the workspace, e.g. AGENTS.md',
      'context.addFile': 'Read file',
      'context.agentsButton': 'Read AGENTS.md',
      'context.snippetLabel': 'Pasted snippet {n}',
      'context.source.file': 'File · {path}',
      'context.source.snippet': 'Pasted snippet',
      'context.chars': '{chars} chars · {bytes} bytes',
      'context.truncated': 'This file is long; only the first {max} characters were kept.',
      'context.preview': 'Show content preview',
      'context.remove': 'Remove context: {label}',
      'context.empty': 'No reference context added.',
      'context.localOnly': 'Local files from this session’s workspace only; up to 64 KiB per file.',
      'context.loading': 'Reading…',
      'context.error.outside': 'Only files inside the current workspace can be added.',
      'context.error.not_found': 'That file was not found in the current workspace.',
      'context.error.not_file': 'Only regular files can be added, not folders.',
      'context.error.too_large': 'The file exceeds 64 KiB and cannot be added.',
      'context.error.binary': 'Binary files cannot be added.',
      'context.error.empty': 'That file is empty.',
      'context.error.unavailable': 'Local files are unavailable for this session. File context supports local workspaces only.',
      'context.error.invalid': 'Enter a file path inside the current workspace.',
      'context.error.count': 'At most {max} context items can be added.',
      'context.error.item': 'One context item can hold at most {max} characters. Shorten the snippet or choose another file.',
      'context.error.total': 'Reference context can hold at most {max} characters in total. Remove some content first.',
      'context.error.noSession': 'No active session is available, so workspace files cannot be read.',
      'context.error.generic': 'Could not add that context.',
    }
    /* COPY:en:end */

    const STYLES = `
.ps-root { display: inline-flex; align-items: center; min-width: 0; }
.ps-trigger-wrap { display: inline-flex; align-items: center; }
.ps-trigger {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 400;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease, border-color .14s ease, opacity .14s ease;
}
.ps-trigger[data-active="true"] {
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 17%, transparent);
}
.ps-trigger[data-open="true"] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 25%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.ps-trigger[data-undo="true"] {
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
}
@media (hover: hover) {
  .ps-trigger:hover:not(:disabled) {
    color: var(--dsw-alias-brand-primary);
    background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
    border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent);
  }
}
.ps-trigger:active:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 17%, transparent); }
.ps-trigger:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); }
.ps-trigger:disabled { opacity: .43; cursor: default; }
.ps-trigger svg { display: block; flex: none; }
.ps-spin { animation: ps-spin .85s linear infinite; }
@keyframes ps-spin { to { transform: rotate(360deg); } }

.ps-panel {
  box-sizing: border-box;
  position: fixed;
  z-index: 1200;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 0;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-panel, 16px);
  background: var(--dsw-alias-bg-overlay);
  box-shadow: var(--dsw-elevation-prominent);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 1.5;
  animation: ps-pop .16s ease-out;
}
.ps-panel:focus { outline: none; }
.ps-panel:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset: 2px; }
.ps-panel, .ps-panel * { box-sizing: border-box; }
.ps-panel ::selection { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent); }
@keyframes ps-pop {
  from { opacity: 0; transform: translateY(6px) scale(.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.ps-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: none;
  padding: 15px 14px 10px 16px;
}
.ps-mark {
  display: grid;
  place-items: center;
  flex: none;
  width: 31px;
  height: 31px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);
  border-radius: 10px;
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
}
.ps-heading { flex: 1; min-width: 0; padding-top: 1px; }
.ps-title { font-size: 14px; line-height: 20px; font-weight: 600; letter-spacing: .01em; }
.ps-subtitle {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 5px;
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
  overflow-wrap: anywhere;
}
.ps-close {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  margin: -2px -2px 0 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  transition: background-color .12s ease, color .12s ease;
}
@media (hover: hover) { .ps-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); } }
.ps-close:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); }
.ps-progress {
  position: relative;
  flex: none;
  height: 2px;
  margin: 0 16px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent);
}
.ps-progress::after {
  content: '';
  display: block;
  width: 36%;
  height: 100%;
  border-radius: inherit;
  background: var(--dsw-alias-brand-primary);
  animation: ps-progress 1.25s ease-in-out infinite;
}
@keyframes ps-progress {
  from { transform: translateX(-110%); }
  to { transform: translateX(290%); }
}
.ps-modes { flex: none; padding: 2px 16px 0; }
.ps-mode-row { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; }
.ps-mode-row-main { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; min-width: 0; }
.ps-mode-label { color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 18px; }
.ps-mode-group {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px;
  max-width: 100%;
  min-width: 0;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 55%, transparent);
}
.ps-mode {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  max-width: 100%;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  transition: background-color .12s ease, color .12s ease, box-shadow .12s ease;
}
.ps-mode-text { display: block; min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-mode[aria-pressed="true"] {
  color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);
  font-weight: 500;
}
@media (hover: hover) {
  .ps-mode:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
  .ps-mode[aria-pressed="true"]:hover:not(:disabled) { color: var(--dsw-alias-brand-primary); }
}
.ps-mode:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); }
.ps-mode-desc {
  min-height: 17px;
  margin: 6px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
  overflow-wrap: anywhere;
}
.ps-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 7px 16px 0; }
.ps-alert {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 10px;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.ps-alert[data-tone="error"] {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 24%, transparent);
}
.ps-alert[data-tone="warn"] {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 26%, transparent);
}
.ps-alert-icon { flex: none; margin-top: 1px; }
.ps-alert[data-tone="error"] .ps-alert-icon { color: var(--dsw-alias-state-error-primary); }
.ps-alert[data-tone="warn"] .ps-alert-icon { color: var(--dsw-alias-state-warn-primary); }
.ps-alert-copy { min-width: 0; }
.ps-alert-title { font-weight: 600; }
.ps-alert-detail { margin-top: 1px; color: var(--dsw-alias-label-secondary); }
.ps-tabs {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 8px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.ps-tab {
  position: relative;
  margin: 0;
  padding: 0 0 7px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}
.ps-tab[aria-pressed="true"] { color: var(--dsw-alias-label-primary); font-weight: 500; }
.ps-tab[aria-pressed="true"]::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  border-radius: 999px;
  background: var(--dsw-alias-brand-primary);
}
.ps-tab:hover { color: var(--dsw-alias-label-primary); }
.ps-tab:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); border-radius: 4px; }
.ps-tabs-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-left: auto;
  padding-bottom: 7px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ps-pane { padding-top: 9px; }
.ps-editor {
  display: block;
  width: 100%;
  height: clamp(150px, 26vh, 230px);
  min-height: 122px;
  max-height: 300px;
  padding: 11px 12px;
  resize: vertical;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 10px);
  outline: none;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 1.7;
}
.ps-editor:focus {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-border-l1));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
}
.ps-editor[readonly] { background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 72%, transparent); }
.ps-hint {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 17px;
  margin-top: 6px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
}
.ps-skeleton {
  height: clamp(150px, 26vh, 230px);
  padding: 15px 13px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-layer-1);
}
.ps-skel-line {
  height: 10px;
  margin-bottom: 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 13%, transparent);
  animation: ps-pulse 1.45s ease-in-out infinite;
}
.ps-skel-line:nth-child(1) { width: 88%; }
.ps-skel-line:nth-child(2) { width: 95%; animation-delay: .12s; }
.ps-skel-line:nth-child(3) { width: 72%; animation-delay: .24s; }
.ps-skel-line:nth-child(4) { width: 91%; margin-bottom: 0; animation-delay: .36s; }
@keyframes ps-pulse { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }
.ps-thinking {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 9px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
}
.ps-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 9px 12px;
  flex: none;
  margin-top: 10px;
  padding: 11px 14px 12px 16px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 30%, transparent);
}
.ps-footer-note {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
}
.ps-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 7px; margin-left: auto; }
.ps-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .12s ease, opacity .12s ease;
}
.ps-btn-secondary { border-color: var(--dsw-alias-border-l2); }
.ps-btn-primary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
}
@media (hover: hover) {
  .ps-btn-secondary:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
  .ps-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
}
.ps-btn:active:not(:disabled) { background: var(--dsw-alias-interactive-bg-active); }
.ps-btn-primary:active:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
.ps-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); }
.ps-btn:disabled { opacity: .42; cursor: default; }
.ps-sr-only {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  margin: -1px !important;
  padding: 0 !important;
  overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important;
  white-space: nowrap !important;
  border: 0 !important;
}
.ps-ask {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  height: 24px;
  margin-left: auto;
  padding: 0 8px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  line-height: 17px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .12s ease, color .12s ease, border-color .12s ease;
}
@media (hover: hover) {
  .ps-ask:hover:not(:disabled) {
    color: var(--dsw-alias-brand-primary);
    border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent);
    background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent);
  }
}
.ps-ask:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); }
.ps-ask:disabled { opacity: .42; cursor: default; }
.ps-aux {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 6px;
  margin-top: 6px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}
.ps-aux input { flex: none; margin: 0; accent-color: var(--dsw-alias-brand-primary); }
.ps-aux-name { color: var(--dsw-alias-label-primary); }
.ps-aux-hint { color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 17px; overflow-wrap: anywhere; }
.ps-note { margin: 6px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.ps-note-warn { color: var(--dsw-alias-state-warn-primary); }
.ps-route {
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.ps-context { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--dsw-alias-border-l1); }
.ps-context-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 24px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  line-height: 18px;
  cursor: pointer;
}
@media (hover: hover) { .ps-context-toggle:hover { color: var(--dsw-alias-label-primary); } }
.ps-context-toggle:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); border-radius: 4px; }
.ps-context-caret { font-size: 10px; line-height: 14px; }
.ps-context-body { display: flex; flex-direction: column; gap: 7px; margin-top: 7px; }
.ps-context-note { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; overflow-wrap: anywhere; }
.ps-context-add { display: flex; flex-direction: column; gap: 5px; }
.ps-context-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 7px; }
.ps-context-count { margin-right: auto; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; font-variant-numeric: tabular-nums; }
.ps-context-input {
  width: 100%;
  padding: 6px 8px;
  resize: vertical;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  outline: none;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 17px;
}
.ps-context-path {
  flex: 1 1 180px;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  outline: none;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 17px;
}
.ps-context-input:focus, .ps-context-path:focus, .ps-feedback:focus, .ps-clarify-custom:focus {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-border-l1));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
}
.ps-context-input::placeholder, .ps-context-path::placeholder, .ps-feedback::placeholder, .ps-clarify-custom::placeholder { color: var(--dsw-alias-label-secondary); opacity: .72; }
.ps-context-btn { flex: none; height: 26px; padding: 0 9px; font-size: 11.5px; }
.ps-context-quick {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  font: inherit;
  font-size: 11.5px;
  line-height: 17px;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}
.ps-context-quick:disabled { opacity: .42; cursor: default; text-decoration: none; }
.ps-context-quick:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); border-radius: 4px; }
.ps-context-error { margin-top: 0; }
.ps-context-empty { color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 17px; }
.ps-context-list { display: flex; flex-direction: column; gap: 5px; margin: 0; padding: 0; list-style: none; }
.ps-context-item {
  min-width: 0;
  padding: 7px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 70%, transparent);
}
.ps-context-item-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
.ps-context-item-title { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 6px; min-width: 0; }
.ps-context-item-label { font-size: 12px; line-height: 17px; font-weight: 500; overflow-wrap: anywhere; }
.ps-context-item-source { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; overflow-wrap: anywhere; }
.ps-context-remove {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 15px;
  line-height: 20px;
  cursor: pointer;
}
@media (hover: hover) { .ps-context-remove:hover:not(:disabled) { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); } }
.ps-context-remove:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); }
.ps-context-remove:disabled { opacity: .42; cursor: default; }
.ps-context-item-meta { display: flex; flex-wrap: wrap; gap: 2px 8px; margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; font-variant-numeric: tabular-nums; }
.ps-context-truncated { color: var(--dsw-alias-state-warn-primary); }
.ps-context-details { margin-top: 4px; }
.ps-context-details summary { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; cursor: pointer; }
.ps-context-text {
  max-height: 100px;
  margin: 5px 0 0;
  padding: 6px 7px;
  overflow: auto;
  border-radius: 6px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.ps-revise { display: flex; flex-direction: column; gap: 6px; margin-top: 9px; padding-top: 9px; border-top: 1px solid var(--dsw-alias-border-l1); }
.ps-revise-label { color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 17px; font-weight: 500; }
.ps-feedback {
  width: 100%;
  min-height: 54px;
  max-height: 160px;
  padding: 7px 9px;
  resize: vertical;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  outline: none;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 17px;
}
.ps-revise-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 10px; }
.ps-revise-hint { flex: 1 1 180px; min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; overflow-wrap: anywhere; }
.ps-revise-btn { flex: none; height: 28px; }
.ps-diff-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-bottom: 7px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; }
.ps-legend-item { display: inline-flex; align-items: center; gap: 4px; }
.ps-swatch { display: inline-block; width: 9px; height: 9px; border-radius: 2px; }
.ps-swatch-add { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent); }
.ps-swatch-del { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 22%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, transparent); }
.ps-diff {
  max-height: clamp(150px, 26vh, 230px);
  padding: 10px 11px;
  overflow: auto;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.ps-diff-add { color: inherit; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent); border-radius: 2px; text-decoration: none; }
.ps-diff-del { color: var(--dsw-alias-label-secondary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 14%, transparent); border-radius: 2px; text-decoration: line-through; }
.ps-diff-empty { color: var(--dsw-alias-label-secondary); }
.ps-diff:focus-visible, .ps-context-text:focus-visible, .ps-alert:focus-visible, .ps-clarify:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));
}
.ps-clarify { display: flex; flex-direction: column; gap: 10px; padding-top: 9px; }
.ps-clarify-intro { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.ps-clarify-q {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 60%, transparent);
}
.ps-clarify-header { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; letter-spacing: .02em; }
.ps-clarify-question { font-size: 12.5px; line-height: 18px; font-weight: 500; overflow-wrap: anywhere; }
.ps-clarify-multi { color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 400; }
.ps-clarify-options { display: flex; flex-direction: column; gap: 4px; }
.ps-clarify-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color .12s ease, border-color .12s ease;
}
.ps-clarify-option[aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);
}
@media (hover: hover) { .ps-clarify-option:hover:not(:disabled) { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, var(--dsw-alias-border-l1)); } }
.ps-clarify-option:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); }
.ps-clarify-option:disabled { opacity: .45; cursor: default; }
.ps-clarify-option-main { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; }
.ps-clarify-option-label { font-size: 12px; line-height: 17px; font-weight: 500; overflow-wrap: anywhere; }
.ps-clarify-option-desc { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; overflow-wrap: anywhere; }
.ps-badge {
  display: inline-flex;
  align-items: center;
  height: 16px;
  padding: 0 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
  color: var(--dsw-alias-brand-primary);
  font-size: 10px;
  line-height: 16px;
  font-weight: 500;
}
.ps-clarify-custom {
  width: 100%;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  outline: none;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 17px;
}
@media (max-width: 520px) {
  .ps-head { padding: 13px 12px 9px 13px; }
  .ps-modes, .ps-body { padding-right: 12px; padding-left: 13px; }
  .ps-footer { padding: 10px 12px 10px 13px; }
  .ps-footer-note { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .ps-panel { animation: none; }
  .ps-spin { animation-duration: 2s; }
  .ps-progress::after { animation: none; width: 100%; opacity: .45; }
  .ps-skel-line { animation: none; }
  .ps-trigger, .ps-close, .ps-mode, .ps-btn, .ps-ask, .ps-clarify-option { transition: none; }
}
`

    const EMPTY_INPUT = Object.freeze({ draft: '', phase: 'plain', occurrences: [] })

    function fallbackTranslate(key, params) {
      let template = ZH[key] ?? key
      if (params) {
        template = template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
      }
      return template
    }

    function fallbackUseInput(selector) {
      return selector(EMPTY_INPUT)
    }

    function normalizeClientModes(value) {
      if (!Array.isArray(value)) return []
      const modes = []
      const seen = new Set()
      for (const raw of value) {
        if (modes.length >= 8) break
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue
        const id = typeof raw.id === 'string' ? raw.id.trim() : ''
        if (!CUSTOM_MODE_ID.test(id) || MODES.includes(id) || seen.has(id)) continue
        const name = typeof raw.name === 'string' ? raw.name.trim() : ''
        const description = typeof raw.description === 'string' ? raw.description.trim() : ''
        if (name === '') continue
        seen.add(id)
        modes.push({ id, name: Array.from(name).slice(0, 40).join(''), description: Array.from(description).slice(0, 160).join('') })
      }
      return modes
    }

    function normalizeMode(value, customModes = []) {
      if (MODES.includes(value)) return value
      return Array.isArray(customModes) && customModes.some((mode) => mode && mode.id === value) ? value : 'enhance'
    }

    function isMode(value, customModes = []) {
      return typeof value === 'string' && normalizeMode(value, customModes) === value
    }

    function normalizeLimits(value) {
      const source = value && typeof value === 'object' ? value : {}
      const pick = (key) => {
        const number = Number(source[key])
        const hard = DEFAULT_LIMITS[key]
        return Number.isFinite(number) && number >= 1 ? Math.min(Math.floor(number), hard) : hard
      }
      return {
        contextItems: pick('contextItems'),
        contextChars: pick('contextChars'),
        contextItemChars: pick('contextItemChars'),
        feedbackChars: pick('feedbackChars'),
      }
    }

    function normalizeModeMeta(value) {
      const source = value && typeof value === 'object' ? value : {}
      return {
        customModes: normalizeClientModes(source.customModes),
        auxiliaryAvailable: source.auxiliaryAvailable === true,
        defaultUseAuxiliary: source.defaultUseAuxiliary === true,
        limits: normalizeLimits(source.limits),
      }
    }

    function readPreferredMode() {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY)
        return typeof stored === 'string' && stored !== '' ? stored : 'enhance'
      } catch {
        return 'enhance'
      }
    }

    function storePreferredMode(value) {
      try {
        if (typeof value === 'string' && value !== '') window.localStorage.setItem(STORAGE_KEY, value)
      } catch {
        // Private modes or blocked storage keep the in-memory preference only.
      }
    }

    function readAuxPreference() {
      try {
        const stored = window.localStorage.getItem(AUX_STORAGE_KEY)
        return stored === 'true' ? true : stored === 'false' ? false : null
      } catch {
        return null
      }
    }

    function storeAuxPreference(value) {
      try {
        if (typeof value === 'boolean') window.localStorage.setItem(AUX_STORAGE_KEY, value ? 'true' : 'false')
      } catch {
        // Keep the in-memory choice when storage is unavailable.
      }
    }

    function countChars(text) {
      return Array.from(typeof text === 'string' ? text : '').length
    }

    function byteLength(text) {
      const value = typeof text === 'string' ? text : ''
      try {
        return new TextEncoder().encode(value).length
      } catch {
        return value.length
      }
    }

    function isEditableElement(element) {
      if (!element || typeof element !== 'object') return false
      const tag = typeof element.tagName === 'string' ? element.tagName.toUpperCase() : ''
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || element.isContentEditable === true
    }

    function tokenizeForDiff(text) {
      // Keep trailing whitespace with its word (and each CJK character as its
      // own unit) so a rewritten sentence does not pair up stray spaces and
      // produce misleading interleaved fragments.
      return String(text ?? '').match(/(?:[A-Za-z0-9_]+|[\u3400-\u9fff]|[^\sA-Za-z0-9_\u3400-\u9fff])\s*|\s+/gu) || []
    }

    function mergeDiffSegments(raw) {
      const segments = []
      for (const item of raw) {
        if (item.text === '') continue
        const last = segments[segments.length - 1]
        if (last && last.type === item.type) last.text += item.text
        else segments.push({ type: item.type, text: item.text })
      }
      return segments
    }

    function lcsDiff(a, b) {
      const n = a.length
      const m = b.length
      const width = m + 1
      const table = new Uint32Array((n + 1) * width)
      for (let i = n - 1; i >= 0; i -= 1) {
        for (let j = m - 1; j >= 0; j -= 1) {
          table[i * width + j] = a[i] === b[j]
            ? table[(i + 1) * width + j + 1] + 1
            : Math.max(table[(i + 1) * width + j], table[i * width + j + 1])
        }
      }
      const steps = []
      let i = 0
      let j = 0
      while (i < n && j < m) {
        if (a[i] === b[j]) {
          steps.push({ type: 'same', text: a[i] })
          i += 1
          j += 1
        } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
          steps.push({ type: 'removed', text: a[i] })
          i += 1
        } else {
          steps.push({ type: 'added', text: b[j] })
          j += 1
        }
      }
      while (i < n) {
        steps.push({ type: 'removed', text: a[i] })
        i += 1
      }
      while (j < m) {
        steps.push({ type: 'added', text: b[j] })
        j += 1
      }
      return steps
    }

    /**
     * Word/CJK-level diff for review. Trims the common prefix and suffix first;
     * very large middle sections fall back to one removed block and one added
     * block so an oversized draft can never freeze the panel.
     */
    function computeDiff(before, after) {
      const a = tokenizeForDiff(before)
      const b = tokenizeForDiff(after)
      let start = 0
      while (start < a.length && start < b.length && a[start] === b[start]) start += 1
      let endA = a.length
      let endB = b.length
      while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
        endA -= 1
        endB -= 1
      }
      const prefix = a.slice(0, start).map((text) => ({ type: 'same', text }))
      const suffix = a.slice(endA).map((text) => ({ type: 'same', text }))
      const middleA = a.slice(start, endA)
      const middleB = b.slice(start, endB)
      let middle
      if (middleA.length * middleB.length > 1_500_000) {
        middle = [
          ...middleA.map((text) => ({ type: 'removed', text })),
          ...middleB.map((text) => ({ type: 'added', text })),
        ]
      } else {
        middle = lcsDiff(middleA, middleB)
      }
      return mergeDiffSegments([...prefix, ...middle, ...suffix])
    }

    function buildClarifyAnswerList(questions, answers) {
      const list = []
      if (!Array.isArray(questions)) return list
      for (const question of questions) {
        if (!question || typeof question.question !== 'string') continue
        const answer = answers && typeof answers === 'object' ? answers[question.id] : undefined
        const selected = Array.isArray(answer?.selected)
          ? answer.selected.filter((item) => typeof item === 'string' && item !== '').slice(0, 4)
          : []
        const custom = typeof answer?.custom === 'string' ? answer.custom.trim().slice(0, 500) : ''
        if (selected.length === 0 && custom === '') continue
        list.push({
          question: question.question,
          ...(selected.length === 0 ? {} : { selected }),
          ...(custom === '' ? {} : { custom }),
        })
      }
      return list
    }

    function buildContextPayload(items) {
      if (!Array.isArray(items)) return []
      return items
        .filter((item) => item && typeof item.label === 'string' && item.label.trim() !== '' && typeof item.text === 'string' && item.text.trim() !== '')
        .slice(0, 4)
        .map((item) => ({
          kind: item.kind === 'file' ? 'file' : 'snippet',
          label: item.label,
          text: item.text,
        }))
    }

    function clientError(code, message, details) {
      const error = new Error(typeof message === 'string' ? message : code)
      error.code = code
      error.details = details && typeof details === 'object' ? details : {}
      return error
    }

    function normalizeClientError(value) {
      if (value && typeof value === 'object' && typeof value.code === 'string') {
        return {
          code: value.code,
          message: typeof value.message === 'string' ? value.message : '',
          details: value.details && typeof value.details === 'object' ? value.details : {},
        }
      }
      return {
        code: 'internal_error',
        message: value && typeof value.message === 'string' ? value.message : '',
        details: {},
      }
    }

    function describeError(error, t) {
      const code = error && typeof error.code === 'string' ? error.code : 'internal_error'
      const details = error && error.details && typeof error.details === 'object' ? error.details : {}
      switch (code) {
        case 'too_long':
          return t('panel.error.too_long', { max: details.maxInputChars ?? 12000 })
        case 'model_unavailable':
          return t('panel.error.model_unavailable')
        case 'timeout':
          return t('panel.error.timeout')
        case 'truncated':
          return t('panel.error.truncated')
        case 'empty_result':
          return t('panel.error.empty_result')
        case 'empty_input':
          return t('panel.error.empty_input')
        case 'feedback_too_long':
          return t('panel.error.feedback_too_long', { max: details.maxFeedbackChars ?? 4000 })
        case 'previous_too_long':
          return t('panel.error.previous_too_long', { max: details.maxPreviousChars ?? 20000 })
        case 'context_too_long':
          return t('panel.error.context_too_long', { max: details.maxContextChars ?? 8000 })
        case 'clarify_failed':
          return t('panel.error.clarify_failed')
        case 'connection':
          return t('panel.error.connection')
        case 'context_outside_workspace':
          return t('context.error.outside')
        case 'context_not_found':
          return t('context.error.not_found')
        case 'context_not_file':
          return t('context.error.not_file')
        case 'context_too_large':
          return t('context.error.too_large')
        case 'context_binary':
          return t('context.error.binary')
        case 'context_empty':
          return t('context.error.empty')
        case 'context_unavailable':
          return t('context.error.unavailable')
        case 'context_count':
          return t('context.error.count', { max: details.max ?? 4 })
        case 'context_item_too_long':
          return t('context.error.item', { max: details.max ?? 4000 })
        case 'context_total_too_long':
          return t('context.error.total', { max: details.max ?? 8000 })
        case 'context_no_session':
          return t('context.error.noSession')
        case 'llm_error': {
          const providerCode = String(details.providerCode ?? '').toUpperCase()
          const status = Number(details.status ?? 0)
          if (/QUOTA|INSUFFICIENT|BALANCE|BILLING|CREDIT/.test(providerCode)) return t('panel.error.quota')
          if (status === 401 || status === 403 || /AUTH|CREDENTIAL|API_KEY|UNAUTHORIZED/.test(providerCode)) {
            return t('panel.error.quota')
          }
          if (status === 429 || /RATE|LIMIT|TOO_MANY/.test(providerCode)) return t('panel.error.rate_limit')
          if (/UNSUPPORTED|INVALID_MODEL|MODEL_NOT/.test(providerCode)) return t('panel.error.model_unsupported')
          const detail = error && typeof error.message === 'string' ? error.message.trim() : ''
          if (detail !== '') return t('panel.error.generic', { detail })
          return t('panel.error.internal')
        }
        case 'internal_error':
        default:
          return t('panel.error.internal')
      }
    }

    async function readNdjson(response, onEvent) {
      if (!response.body || typeof response.body.getReader !== 'function') {
        const text = await response.text()
        for (const line of text.split('\n')) {
          if (line.trim() !== '') onEvent(JSON.parse(line))
        }
        return
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      const consume = (line) => {
        if (line.trim() === '') return
        let event
        try {
          event = JSON.parse(line)
        } catch {
          throw clientError('internal_error', 'Received an invalid progress frame.')
        }
        if (event && typeof event === 'object') onEvent(event)
      }
      try {
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let newline = buffer.indexOf('\n')
          while (newline >= 0) {
            consume(buffer.slice(0, newline))
            buffer = buffer.slice(newline + 1)
            newline = buffer.indexOf('\n')
          }
        }
        buffer += decoder.decode()
        if (buffer.trim() !== '') consume(buffer)
      } finally {
        try {
          reader.releaseLock()
        } catch {
          // The reader may already be released after a stream error.
        }
      }
    }

    async function requestEnhancement({
      text,
      mode,
      sessionId,
      signal,
      onEvent,
      action,
      feedback,
      previous,
      context,
      clarifyAnswers,
      useAuxiliaryModel,
      customModes,
    }) {
      const body = {
        text,
        mode: normalizeMode(mode, customModes),
        ...(typeof sessionId === 'string' ? { sessionId } : {}),
      }
      if (action === 'clarify') body.action = 'clarify'
      if (typeof feedback === 'string' && feedback.trim() !== '') body.feedback = feedback.trim()
      if (typeof previous === 'string' && previous !== '') body.previous = previous
      if (Array.isArray(context) && context.length > 0) body.context = context
      if (Array.isArray(clarifyAnswers) && clarifyAnswers.length > 0) body.clarifyAnswers = clarifyAnswers
      if (typeof useAuxiliaryModel === 'boolean') body.useAuxiliaryModel = useAuxiliaryModel
      let response
      try {
        response = await fetch(ENHANCE_PATH, {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'content-type': 'application/json',
            accept: 'application/x-ndjson, application/json',
          },
          body: JSON.stringify(body),
          signal,
        })
      } catch (error) {
        if (signal && signal.aborted) throw error
        throw clientError('connection', error && typeof error.message === 'string' ? error.message : 'Connection failed')
      }

      if (!response.ok) {
        let payload
        try {
          payload = await response.json()
        } catch {
          payload = undefined
        }
        const serverError = payload && payload.error && typeof payload.error === 'object' ? payload.error : undefined
        if (serverError) {
          throw clientError(serverError.code || 'internal_error', serverError.message || '', serverError.details || {})
        }
        if (response.status === 401 || response.status === 403 || response.status === 404) {
          throw clientError('connection', `HTTP ${response.status}`)
        }
        throw clientError('internal_error', `HTTP ${response.status}`)
      }

      const contentType = response.headers.get('content-type') || ''
      if (!contentType.includes('application/x-ndjson')) {
        if (contentType.includes('application/json')) {
          const payload = await response.json().catch(() => null)
          if (payload && payload.error) throw clientError(payload.error.code || 'internal_error', payload.error.message || '', payload.error.details || {})
        }
        throw clientError('internal_error', 'Unexpected optimization response.')
      }

      try {
        await readNdjson(response, onEvent)
      } catch (error) {
        if (signal && signal.aborted) throw error
        if (error && typeof error.code === 'string') throw error
        throw clientError('connection', error && typeof error.message === 'string' ? error.message : 'Stream interrupted')
      }
    }

    async function requestModes(signal) {
      let response
      try {
        response = await fetch(MODES_PATH, {
          method: 'GET',
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
          signal,
        })
      } catch (error) {
        if (signal && signal.aborted) throw error
        throw clientError('connection', error && typeof error.message === 'string' ? error.message : 'Connection failed')
      }
      if (!response.ok) throw clientError('modes_unavailable', `HTTP ${response.status}`)
      let payload
      try {
        payload = await response.json()
      } catch {
        throw clientError('modes_unavailable', 'Unexpected mode metadata.')
      }
      return normalizeModeMeta(payload)
    }

    async function requestContext({ sessionId, path, signal }) {
      let response
      try {
        response = await fetch(CONTEXT_PATH, {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'content-type': 'application/json',
            accept: 'application/json',
          },
          body: JSON.stringify({ sessionId, path }),
          signal,
        })
      } catch (error) {
        if (signal && signal.aborted) throw error
        throw clientError('connection', error && typeof error.message === 'string' ? error.message : 'Connection failed')
      }
      let payload
      try {
        payload = await response.json()
      } catch {
        payload = undefined
      }
      if (!response.ok) {
        const serverError = payload && payload.error && typeof payload.error === 'object' ? payload.error : undefined
        if (serverError) {
          throw clientError(serverError.code || 'internal_error', serverError.message || '', serverError.details || {})
        }
        if (response.status === 404 || response.status === 401 || response.status === 403) {
          throw clientError('context_unavailable', `HTTP ${response.status}`)
        }
        throw clientError('internal_error', `HTTP ${response.status}`)
      }
      if (!payload || typeof payload !== 'object' || typeof payload.text !== 'string') {
        throw clientError('context_unavailable', 'Unexpected context response.')
      }
      return payload
    }

    function SparkleIcon({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        h('path', {
          d: 'M10.7 3.2c.5 4.3 2.7 6.5 7 7-4.3.5-6.5 2.7-7 7-.5-4.3-2.7-6.5-7-7 4.3-.5 6.5-2.7 7-7Z',
          fill: 'currentColor',
        }),
        h('path', {
          d: 'M18.3 2.2c.2 1.7 1.1 2.6 2.8 2.8-1.7.2-2.6 1.1-2.8 2.8-.2-1.7-1.1-2.6-2.8-2.8 1.7-.2 2.6-1.1 2.8-2.8Z',
          fill: 'currentColor',
          opacity: '.72',
        }))
    }

    function SpinnerIcon({ size = 15 }) {
      return h('svg', { className: 'ps-spin', width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        h('circle', { cx: 12, cy: 12, r: 8, stroke: 'currentColor', strokeOpacity: '.25', strokeWidth: 2.3 }),
        h('path', { d: 'M12 4a8 8 0 0 1 8 8', stroke: 'currentColor', strokeWidth: 2.3, strokeLinecap: 'round' }))
    }

    function UndoIcon({ size = 14 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M9 14 4 9l5-5' }),
        h('path', { d: 'M4 9h9.5a5.5 5.5 0 0 1 0 11H9' }))
    }

    function CloseIcon({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M6 6l12 12M18 6 6 18' }))
    }

    function RetryIcon({ size = 14 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M20 11a8 8 0 1 0-2.4 6.2' }),
        h('path', { d: 'M20 4v7h-7' }))
    }

    function ArrowRightIcon({ size = 14 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M5 12h14M13 6l6 6-6 6' }))
    }

    function StopIcon({ size = 12 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        h('rect', { x: 6, y: 6, width: 12, height: 12, rx: 3, fill: 'currentColor' }))
    }

    function AlertIcon({ size = 15 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M12 4.2 21 20H3L12 4.2Z' }),
        h('path', { d: 'M12 10v4.2' }),
        h('circle', { cx: 12, cy: 17, r: .8, fill: 'currentColor', stroke: 'none' }))
    }

    function PromptStudio(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackTranslate
      const useInput = typeof props.useInput === 'function' ? props.useInput : fallbackUseInput
      const inputActions = props.inputActions
      const sessionId = props.sessionId
      const Portal = typeof props.useDocumentPortal === 'function' ? props.useDocumentPortal() : React.Fragment
      const draft = useInput((state) => (state && typeof state.draft === 'string' ? state.draft : '')) || ''
      const inputPhase = useInput((state) => (state && typeof state.phase === 'string' ? state.phase : 'plain')) || 'plain'
      const referenceCount = useInput((state) => (state && Array.isArray(state.occurrences) ? state.occurrences.length : 0)) || 0
      const draftRev = useInput((state) => (state && typeof state.draftRev === 'number' ? state.draftRev : undefined))

      const [mode, setMode] = useState(readPreferredMode)
      const [open, setOpen] = useState(false)
      const [runPhase, setRunPhase] = useState('idle')
      const [original, setOriginal] = useState('')
      const [preview, setPreview] = useState('')
      const [error, setError] = useState(null)
      const [routeInfo, setRouteInfo] = useState(null)
      const [tab, setTab] = useState('result')
      const [undo, setUndo] = useState(null)
      const [announcement, setAnnouncement] = useState('')
      const [panelPos, setPanelPos] = useState(null)
      const [hasQuote, setHasQuote] = useState(false)
      const [generatedPreview, setGeneratedPreview] = useState('')
      const [runContextKey, setRunContextKey] = useState('')
      const [runAuxiliary, setRunAuxiliary] = useState(false)
      const [customModes, setCustomModes] = useState([])
      const [capabilities, setCapabilities] = useState({ auxiliaryAvailable: false, defaultUseAuxiliary: false, limits: DEFAULT_LIMITS })
      const [auxPreference, setAuxPreference] = useState(readAuxPreference)
      const [clarifyQuestions, setClarifyQuestions] = useState([])
      const [clarifyAnswers, setClarifyAnswers] = useState({})
      const [feedback, setFeedback] = useState('')
      const [contextItems, setContextItems] = useState([])
      const [contextOpen, setContextOpen] = useState(false)
      const [contextSnippet, setContextSnippet] = useState('')
      const [contextPath, setContextPath] = useState('')
      const [contextError, setContextError] = useState(null)
      const [contextBusy, setContextBusy] = useState(false)

      const triggerRef = useRef(null)
      const panelRef = useRef(null)
      const textareaRef = useRef(null)
      const requestRef = useRef(null)
      const requestSeq = useRef(0)
      const undoMatchedRef = useRef(false)
      const prevSessionRef = useRef(sessionId)
      const openedRef = useRef(false)
      const restoreFocusRef = useRef(true)
      const contextRequestRef = useRef(null)
      const lastRunRef = useRef(null)
      const shortcutHandlerRef = useRef(null)
      const alertRef = useRef(null)
      const clarifyRef = useRef(null)
      const latestRef = useRef({ draft, inputPhase, contextItems })
      latestRef.current = { draft, inputPhase, contextItems }

      const canUndo = Boolean(undo && draft === undo.enhanced && inputPhase === 'plain')
      const actionsReady = Boolean(inputActions && typeof inputActions.setDraft === 'function')
      // DSH keeps atomic quote nodes outside InputState.occurrences. Their
      // clipboard projection is always a "> " blockquote as well, so guard the
      // draft text as a fallback and inspect the host composer card for the
      // quote marker to cover inline, single-line quote nodes too.
      const draftHasBlockquote = /(^|\n)[\t ]*> /.test(draft)
      const hasBlockingDraft = referenceCount > 0 || hasQuote || draftHasBlockquote
      const canStart = actionsReady && draft.trim() !== '' && inputPhase === 'plain' && !hasBlockingDraft
      const resultEdited = runPhase === 'ready' && generatedPreview !== '' && preview !== generatedPreview
      const busy = runPhase === 'running' || runPhase === 'clarifying'
      const limits = capabilities.limits
      const useAuxiliary = auxPreference === null ? capabilities.defaultUseAuxiliary : auxPreference
      const useAux = useAuxiliary && capabilities.auxiliaryAvailable
      const modeOptions = MODES.map((id) => ({ id, label: t(`mode.${id}`), description: t(`mode.${id}.desc`), custom: false }))
        .concat(customModes.map((item) => ({ id: item.id, label: item.name, description: item.description, custom: true })))
      const activeMode = normalizeMode(mode, customModes)
      const activeModeOption = modeOptions.find((item) => item.id === activeMode)
      const contextCharsUsed = contextItems.reduce((sum, item) => sum + countChars(item.text), 0)

      const measurePanel = useCallback(() => {
        const trigger = triggerRef.current
        if (!trigger) return
        const rect = trigger.getBoundingClientRect()
        const viewportWidth = window.innerWidth
        const viewportHeight = window.innerHeight
        const width = Math.min(620, Math.max(260, viewportWidth - 24))
        const left = Math.max(12, Math.min(rect.right - width, viewportWidth - width - 12))
        const bottom = Math.max(12, viewportHeight - rect.top + 10)
        const maxHeight = Math.max(220, Math.min(620, rect.top - 22))
        setPanelPos((previous) => (
          previous
          && previous.left === left
          && previous.width === width
          && previous.bottom === bottom
          && previous.maxHeight === maxHeight
            ? previous
            : { left, width, bottom, maxHeight }
        ))
      }, [])

      useLayoutEffect(() => {
        if (!open) return
        measurePanel()
        window.addEventListener('resize', measurePanel)
        window.addEventListener('scroll', measurePanel, true)
        return () => {
          window.removeEventListener('resize', measurePanel)
          window.removeEventListener('scroll', measurePanel, true)
        }
      }, [open, measurePanel])

      useEffect(() => {
        if (open) {
          openedRef.current = true
          const frame = window.requestAnimationFrame(() => {
            const panel = panelRef.current
            if (panel && typeof panel.focus === 'function') panel.focus({ preventScroll: true })
          })
          return () => window.cancelAnimationFrame(frame)
        }
        if (openedRef.current) {
          openedRef.current = false
          if (restoreFocusRef.current && triggerRef.current && typeof triggerRef.current.focus === 'function') {
            triggerRef.current.focus({ preventScroll: true })
          }
          restoreFocusRef.current = true
        }
        return undefined
      }, [open])

      const contextPayload = useCallback(() => buildContextPayload(latestRef.current.contextItems), [])
      const liveContextKey = JSON.stringify(contextPayload())
      const controlsChanged = runPhase === 'ready' && (liveContextKey !== runContextKey || runAuxiliary !== useAux)

      const replaceWholeDraft = useCallback((text, currentDraft) => {
        if (inputActions && typeof inputActions.insertText === 'function' && typeof draftRev === 'number') {
          try {
            // One full-range insertion is one native undo step.
            if (inputActions.insertText(text, { start: 0, end: currentDraft.length, draftRev })) return 'inserted'
          } catch {
            // An older or incompatible implementation may throw; fall back only
            // after the freshness checks below.
          }
        }
        // Never overwrite a draft that changed, or an input that left the
        // editable phase, after this render's revision was captured.
        const latest = latestRef.current
        if (!latest || latest.draft !== currentDraft || latest.inputPhase !== 'plain') return 'stale'
        if (inputActions && typeof inputActions.captureInsertion === 'function') {
          try {
            const current = inputActions.captureInsertion()
            if (current && typeof current === 'object' && typeof current.draftRev === 'number' && current.draftRev !== draftRev) return 'stale'
          } catch {
            // No usable insertion snapshot: keep the legacy fallback below.
          }
        }
        inputActions.setDraft(text)
        return 'fallback'
      }, [inputActions, draftRev])

      const startOptimization = useCallback((text, requestedMode, options = {}) => {
        const source = typeof text === 'string' ? text : ''
        if (source.trim() === '' || !canStart) return false
        const current = requestRef.current
        if (current) {
          requestSeq.current += 1
          requestRef.current = null
          current.controller.abort()
        }
        const id = ++requestSeq.current
        const controller = new AbortController()
        const request = { id, controller, sessionId }
        requestRef.current = request
        const chosenMode = normalizeMode(requestedMode, customModes)
        const context = Array.isArray(options.context) ? options.context : contextPayload()
        const revision = {}
        if (typeof options.feedback === 'string' && options.feedback.trim() !== '') revision.feedback = options.feedback.trim()
        if (typeof options.previous === 'string' && options.previous !== '') revision.previous = options.previous
        if (Array.isArray(options.clarifyAnswers) && options.clarifyAnswers.length > 0) revision.clarifyAnswers = options.clarifyAnswers
        lastRunRef.current = { kind: 'enhance', options: revision }
        setRunContextKey(JSON.stringify(context))
        setRunAuxiliary(useAux)
        const keepsPrevious = revision.feedback !== undefined || revision.previous !== undefined
        const previousSnapshot = typeof options.previous === 'string' && options.previous !== '' ? options.previous : preview
        const restorePrevious = () => {
          if (keepsPrevious) {
            setPreview(previousSnapshot)
            setGeneratedPreview(previousSnapshot)
          }
        }

        undoMatchedRef.current = false
        setUndo(null)
        setOpen(true)
        setRunPhase('running')
        setOriginal(source)
        if (!keepsPrevious) {
          setPreview('')
          setGeneratedPreview('')
        }
        setError(null)
        setRouteInfo(null)
        setTab('result')
        setClarifyQuestions([])
        setClarifyAnswers({})
        if (revision.feedback === undefined) setFeedback('')
        setAnnouncement(revision.feedback === undefined ? '' : t('announce.revising'))

        let doneEvent = null
        let errorEvent = null
        let streaming = false
        void (async () => {
          try {
            await requestEnhancement({
              text: source,
              mode: chosenMode,
              sessionId,
              signal: controller.signal,
              customModes,
              context,
              ...revision,
              useAuxiliaryModel: useAux,
              onEvent(event) {
                if (requestRef.current !== request) return
                if (event.type === 'start') {
                  setRouteInfo(event.model && typeof event.model === 'object' ? event.model : null)
                } else if (event.type === 'delta' && typeof event.text === 'string') {
                  if (keepsPrevious && !streaming) {
                    streaming = true
                    setPreview(event.text)
                  } else {
                    setPreview((previous) => previous + event.text)
                  }
                } else if (event.type === 'done' && typeof event.text === 'string') {
                  doneEvent = event
                  setPreview(event.text)
                  setGeneratedPreview(event.text)
                } else if (event.type === 'error') {
                  errorEvent = event.error && typeof event.error === 'object' ? event.error : { code: 'internal_error' }
                }
              },
            })
          } catch (caught) {
            if (requestRef.current !== request) return
            if (controller.signal.aborted) return
            requestRef.current = null
            setError(normalizeClientError(caught))
            setRunPhase('error')
            restorePrevious()
            return
          }
          if (requestRef.current !== request) return
          requestRef.current = null
          if (errorEvent) {
            setError(normalizeClientError(errorEvent))
            setRunPhase('error')
            restorePrevious()
            return
          }
          if (!doneEvent || typeof doneEvent.text !== 'string' || doneEvent.text.trim() === '') {
            setError({ code: 'empty_result', message: '', details: {} })
            setRunPhase('error')
            restorePrevious()
            return
          }
          setFeedback('')
          setRunPhase('ready')
          setAnnouncement(t('announce.ready'))
        })()
        return true
      }, [sessionId, t, canStart, customModes, contextPayload, useAux, preview])

      const startClarify = useCallback(() => {
        const source = draft
        if (source.trim() === '' || !canStart) return false
        const current = requestRef.current
        if (current) {
          requestSeq.current += 1
          requestRef.current = null
          current.controller.abort()
        }
        const id = ++requestSeq.current
        const controller = new AbortController()
        const request = { id, controller, sessionId }
        requestRef.current = request
        const chosenMode = normalizeMode(mode, customModes)
        const context = contextPayload()
        lastRunRef.current = { kind: 'clarify' }

        undoMatchedRef.current = false
        setUndo(null)
        setOpen(true)
        setRunPhase('clarifying')
        setOriginal(source)
        setPreview('')
        setGeneratedPreview('')
        setError(null)
        setRouteInfo(null)
        setTab('result')
        setClarifyQuestions([])
        setClarifyAnswers({})
        setFeedback('')
        setAnnouncement('')

        let questions
        let errorEvent = null
        void (async () => {
          try {
            await requestEnhancement({
              action: 'clarify',
              text: source,
              mode: chosenMode,
              sessionId,
              signal: controller.signal,
              customModes,
              context,
              useAuxiliaryModel: useAux,
              onEvent(event) {
                if (requestRef.current !== request) return
                if (event.type === 'start') {
                  setRouteInfo(event.model && typeof event.model === 'object' ? event.model : null)
                } else if (event.type === 'done' && event.action === 'clarify') {
                  if (Array.isArray(event.questions)) questions = event.questions
                } else if (event.type === 'error') {
                  errorEvent = event.error && typeof event.error === 'object' ? event.error : { code: 'internal_error' }
                }
              },
            })
          } catch (caught) {
            if (requestRef.current !== request) return
            if (controller.signal.aborted) return
            requestRef.current = null
            setError(normalizeClientError(caught))
            setRunPhase('error')
            return
          }
          if (requestRef.current !== request) return
          requestRef.current = null
          if (errorEvent) {
            setError(normalizeClientError(errorEvent))
            setRunPhase('error')
            return
          }
          if (!Array.isArray(questions)) {
            setError({ code: 'clarify_failed', message: '', details: {} })
            setRunPhase('error')
            return
          }
          if (questions.length === 0) {
            const latest = latestRef.current
            if (latest.draft !== source || latest.inputPhase !== 'plain') {
              setRunPhase('stale')
              setAnnouncement(t('announce.stale'))
              return
            }
            if (!startOptimization(source, chosenMode, { context: contextPayload() })) {
              setRunPhase('stale')
              setAnnouncement(t('announce.stale'))
            }
            return
          }
          const initial = {}
          for (const question of questions) initial[question.id] = { selected: [], custom: '' }
          setClarifyQuestions(questions)
          setClarifyAnswers(initial)
          setRunPhase('clarify')
          setAnnouncement(t('announce.clarify'))
        })()
        return true
      }, [draft, canStart, mode, customModes, sessionId, contextPayload, useAux, startOptimization, t])

      const closePanel = useCallback((options = {}) => {
        const active = requestRef.current
        if (active) {
          requestSeq.current += 1
          requestRef.current = null
          active.controller.abort()
          setAnnouncement(t('announce.stopped'))
        }
        const pendingContext = contextRequestRef.current
        if (pendingContext) {
          contextRequestRef.current = null
          pendingContext.abort()
        }
        restoreFocusRef.current = options.restoreFocus !== false
        setOpen(false)
        setRunPhase('idle')
        setOriginal('')
        setPreview('')
        setGeneratedPreview('')
        setError(null)
        setRouteInfo(null)
        setTab('result')
        setPanelPos(null)
        setClarifyQuestions([])
        setClarifyAnswers({})
        setFeedback('')
        setContextItems([])
        setContextSnippet('')
        setContextPath('')
        setContextError(null)
        setContextOpen(false)
        setContextBusy(false)
        lastRunRef.current = null
      }, [t])

      const undoNow = useCallback(() => {
        if (!undo || !actionsReady) return
        const outcome = replaceWholeDraft(undo.original, draft)
        if (outcome === 'stale') {
          undoMatchedRef.current = false
          setUndo(null)
          setAnnouncement(t('announce.undoExpired'))
          return
        }
        undoMatchedRef.current = false
        setUndo(null)
        setAnnouncement(t('announce.restored'))
      }, [undo, actionsReady, draft, replaceWholeDraft, t])

      const applyRewrite = useCallback(() => {
        if (runPhase !== 'ready' || inputPhase !== 'plain' || draft !== original || !actionsReady || controlsChanged) return
        if (preview.trim() === '') return
        const outcome = replaceWholeDraft(preview, draft)
        if (outcome === 'stale') {
          setRunPhase('stale')
          setAnnouncement(t('announce.stale'))
          return
        }
        const record = { original, enhanced: preview }
        undoMatchedRef.current = false
        setUndo(record)
        restoreFocusRef.current = true
        setOpen(false)
        setRunPhase('idle')
        setOriginal('')
        setPreview('')
        setGeneratedPreview('')
        setError(null)
        setRouteInfo(null)
        setTab('result')
        setPanelPos(null)
        setClarifyQuestions([])
        setClarifyAnswers({})
        setFeedback('')
        setContextItems([])
        setContextSnippet('')
        setContextPath('')
        setContextError(null)
        setContextOpen(false)
        const pendingContext = contextRequestRef.current
        if (pendingContext) {
          contextRequestRef.current = null
          pendingContext.abort()
        }
        lastRunRef.current = null
        setAnnouncement(t('announce.applied'))
      }, [runPhase, inputPhase, draft, original, preview, actionsReady, controlsChanged, replaceWholeDraft, t])

      const retry = useCallback(() => {
        const last = lastRunRef.current
        if (runPhase === 'error' && last && last.kind === 'clarify') return startClarify()
        const options = runPhase === 'error' && last && last.kind === 'enhance' ? { ...last.options } : {}
        return startOptimization(draft, mode, { ...options, context: contextPayload() })
      }, [runPhase, startClarify, startOptimization, draft, mode, contextPayload])

      const chooseMode = useCallback((nextMode) => {
        if (!isMode(nextMode, customModes) || nextMode === activeMode || resultEdited) return
        setMode(nextMode)
        storePreferredMode(nextMode)
        startOptimization(draft, nextMode, { context: contextPayload() })
      }, [customModes, activeMode, resultEdited, draft, startOptimization, contextPayload])

      const toggleAuxiliary = useCallback(() => {
        const next = !useAux
        setAuxPreference(next)
        storeAuxPreference(next)
      }, [useAux])

      const toggleClarifyOption = useCallback((question, label) => {
        setClarifyAnswers((previous) => {
          const current = previous[question.id] || { selected: [], custom: '' }
          const selected = current.selected.includes(label)
            ? current.selected.filter((item) => item !== label)
            : question.multiSelect
              ? (current.selected.length >= 4 ? current.selected : [...current.selected, label])
              : [label]
          return { ...previous, [question.id]: { ...current, selected } }
        })
      }, [])

      const changeClarifyCustom = useCallback((question, value) => {
        setClarifyAnswers((previous) => {
          const current = previous[question.id] || { selected: [], custom: '' }
          return { ...previous, [question.id]: { ...current, custom: value } }
        })
      }, [])

      const submitClarify = useCallback((skip) => {
        if (!canStart) return
        const answers = skip ? [] : buildClarifyAnswerList(clarifyQuestions, clarifyAnswers)
        startOptimization(draft, mode, {
          ...(answers.length > 0 ? { clarifyAnswers: answers } : {}),
          feedback: '',
          previous: '',
          context: contextPayload(),
        })
      }, [canStart, clarifyQuestions, clarifyAnswers, startOptimization, draft, mode, contextPayload])

      const revise = useCallback(() => {
        const note = feedback.trim()
        if ((runPhase !== 'ready' && runPhase !== 'error') || !canStart || note === '') return
        const previous = preview !== '' ? preview : generatedPreview
        startOptimization(draft, mode, { feedback: note, previous, context: contextPayload() })
      }, [runPhase, canStart, feedback, preview, generatedPreview, startOptimization, draft, mode, contextPayload])

      const addSnippet = useCallback(() => {
        const text = contextSnippet.trim()
        if (text === '' || contextBusy) return
        if (contextItems.length >= limits.contextItems) {
          setContextError(clientError('context_count', '', { max: limits.contextItems }))
          return
        }
        if (countChars(text) > limits.contextItemChars) {
          setContextError(clientError('context_item_too_long', '', { max: limits.contextItemChars }))
          return
        }
        if (contextCharsUsed + countChars(text) > limits.contextChars) {
          setContextError(clientError('context_total_too_long', '', { max: limits.contextChars }))
          return
        }
        setContextItems((previous) => [...previous, {
          kind: 'snippet',
          label: t('context.snippetLabel', { n: previous.filter((item) => item.kind === 'snippet').length + 1 }),
          text,
        }])
        setContextSnippet('')
        setContextError(null)
      }, [contextSnippet, contextBusy, contextItems, limits, contextCharsUsed, t])

      const loadContextFile = useCallback(async (requestedPath) => {
        const requested = typeof requestedPath === 'string' ? requestedPath.trim() : ''
        if (requested === '' || contextBusy) return
        if (typeof sessionId !== 'string' || sessionId === '') {
          setContextError(clientError('context_no_session', ''))
          return
        }
        if (contextItems.length >= limits.contextItems) {
          setContextError(clientError('context_count', '', { max: limits.contextItems }))
          return
        }
        const pending = contextRequestRef.current
        if (pending) pending.abort()
        const controller = new AbortController()
        contextRequestRef.current = controller
        setContextBusy(true)
        setContextError(null)
        try {
          const result = await requestContext({ sessionId, path: requested, signal: controller.signal })
          if (contextRequestRef.current !== controller) return
          const text = result.text.trim()
          if (text === '') throw clientError('context_empty', '')
          if (countChars(text) > limits.contextItemChars) {
            throw clientError('context_item_too_long', '', { max: limits.contextItemChars })
          }
          if (contextCharsUsed + countChars(text) > limits.contextChars) {
            throw clientError('context_total_too_long', '', { max: limits.contextChars })
          }
          const label = typeof result.label === 'string' && result.label !== ''
            ? result.label
            : (typeof result.path === 'string' && result.path !== '' ? result.path : requested)
          const pathLabel = typeof result.path === 'string' && result.path !== '' ? result.path : requested
          setContextItems((previous) => [...previous, {
            kind: 'file',
            label,
            path: pathLabel,
            text,
            ...(Number.isFinite(result.bytes) ? { bytes: result.bytes } : {}),
            ...(Number.isFinite(result.fileBytes) ? { fileBytes: result.fileBytes } : {}),
            truncated: result.truncated === true,
          }])
          setContextPath('')
        } catch (caught) {
          if (controller.signal.aborted) return
          if (contextRequestRef.current === controller) setContextError(normalizeClientError(caught))
        } finally {
          if (contextRequestRef.current === controller) {
            contextRequestRef.current = null
            setContextBusy(false)
          }
        }
      }, [contextBusy, sessionId, contextItems, limits, contextCharsUsed])

      const addFileFromInput = useCallback(() => {
        void loadContextFile(contextPath)
      }, [loadContextFile, contextPath])

      const addAgentsFile = useCallback(() => {
        void loadContextFile('AGENTS.md')
      }, [loadContextFile])

      const removeContextItem = useCallback((index) => {
        setContextItems((previous) => previous.filter((_, itemIndex) => itemIndex !== index))
        setContextError(null)
      }, [])

      const toggleContextSection = useCallback(() => {
        setContextOpen((previous) => !previous)
        setContextError(null)
      }, [])

      useEffect(() => {
        if (prevSessionRef.current === sessionId) return
        prevSessionRef.current = sessionId
        const active = requestRef.current
        if (active) {
          requestSeq.current += 1
          requestRef.current = null
          active.controller.abort()
        }
        restoreFocusRef.current = false
        setOpen(false)
        setRunPhase('idle')
        setOriginal('')
        setPreview('')
        setGeneratedPreview('')
        setError(null)
        setRouteInfo(null)
        setTab('result')
        setUndo(null)
        undoMatchedRef.current = false
        setAnnouncement('')
        setPanelPos(null)
        const pendingContext = contextRequestRef.current
        if (pendingContext) {
          contextRequestRef.current = null
          pendingContext.abort()
        }
        lastRunRef.current = null
        setClarifyQuestions([])
        setClarifyAnswers({})
        setFeedback('')
        setContextItems([])
        setContextSnippet('')
        setContextPath('')
        setContextError(null)
        setContextOpen(false)
        setContextBusy(false)
      }, [sessionId])

      useEffect(() => () => {
        const active = requestRef.current
        if (active) {
          requestSeq.current += 1
          requestRef.current = null
          active.controller.abort()
        }
        const pendingContext = contextRequestRef.current
        if (pendingContext) {
          contextRequestRef.current = null
          pendingContext.abort()
        }
      }, [])

      useEffect(() => {
        const controller = new AbortController()
        let cancelled = false
        void requestModes(controller.signal).then((meta) => {
          if (cancelled) return
          setCustomModes(meta.customModes)
          setCapabilities({
            auxiliaryAvailable: meta.auxiliaryAvailable,
            defaultUseAuxiliary: meta.defaultUseAuxiliary,
            limits: meta.limits,
          })
          setMode((previous) => {
            if (isMode(previous, meta.customModes)) return previous
            storePreferredMode('enhance')
            return 'enhance'
          })
        }).catch(() => {
          if (cancelled) return
          // Older Host or a transient failure: keep the built-in modes and
          // primary-model routing, and treat the optional features as absent.
          setCustomModes([])
          setCapabilities({ auxiliaryAvailable: false, defaultUseAuxiliary: false, limits: DEFAULT_LIMITS })
          setMode((previous) => {
            if (isMode(previous, [])) return previous
            storePreferredMode('enhance')
            return 'enhance'
          })
        })
        return () => {
          cancelled = true
          controller.abort()
        }
      }, [sessionId])

      useLayoutEffect(() => {
        let present = false
        try {
          const trigger = triggerRef.current
          const card = trigger && typeof trigger.closest === 'function'
            ? trigger.closest('[data-composer-card]')
            : null
          present = Boolean(card && typeof card.querySelector === 'function' && card.querySelector('[data-quote-preview]'))
        } catch {
          present = false
        }
        setHasQuote(present)
      }, [draft, sessionId])

      useEffect(() => {
        if (!undo) {
          undoMatchedRef.current = false
          return
        }
        if (draft === undo.enhanced) {
          undoMatchedRef.current = true
          return
        }
        if (undoMatchedRef.current) {
          undoMatchedRef.current = false
          setUndo(null)
          setAnnouncement(t('announce.undoExpired'))
        }
      }, [draft, undo, t])

      useEffect(() => {
        if (!open) return
        if (runPhase !== 'running' && runPhase !== 'clarifying' && runPhase !== 'clarify' && runPhase !== 'ready') return
        if (draft === original && inputPhase === 'plain') return
        const active = requestRef.current
        if (active) {
          requestSeq.current += 1
          requestRef.current = null
          active.controller.abort()
        }
        setRunPhase('stale')
        setClarifyQuestions([])
        setClarifyAnswers({})
        setAnnouncement(t('announce.stale'))
      }, [draft, inputPhase, open, runPhase, original, t])

      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          const target = event.target
          if (target && typeof target === 'object') {
            if (panelRef.current && typeof panelRef.current.contains === 'function' && panelRef.current.contains(target)) return
            if (triggerRef.current && typeof triggerRef.current.contains === 'function' && triggerRef.current.contains(target)) return
          }
          closePanel({ restoreFocus: false })
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        return () => document.removeEventListener('pointerdown', onPointerDown, true)
      }, [open, closePanel])

      useEffect(() => {
        if (!open) return undefined
        const onKeyDown = (event) => {
          if (event.isComposing || event.keyCode === 229) return
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          restoreFocusRef.current = true
          closePanel()
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
      }, [open, closePanel])

      useEffect(() => {
        const onShortcut = (event) => {
          const card = event && event.detail && event.detail.card
          const trigger = triggerRef.current
          if (!card || !trigger || typeof trigger.closest !== 'function') return
          if (trigger.closest('[data-composer-card]') !== card) return
          const handler = shortcutHandlerRef.current
          if (typeof handler === 'function') handler()
        }
        document.addEventListener('prompt-studio:shortcut', onShortcut)
        return () => document.removeEventListener('prompt-studio:shortcut', onShortcut)
      }, [])

      useEffect(() => {
        if (!open || runPhase !== 'clarify') return undefined
        const frame = window.requestAnimationFrame(() => {
          // Never take focus from someone typing a context snippet while the
          // questions arrive.
          if (isEditableElement(document.activeElement)) return
          const root = clarifyRef.current
          if (!root) return
          const first = typeof root.querySelector === 'function' ? root.querySelector('.ps-clarify-option, .ps-clarify-custom') : null
          const target = first || root
          if (target && typeof target.focus === 'function') target.focus({ preventScroll: true })
        })
        return () => window.cancelAnimationFrame(frame)
      }, [open, runPhase])

      useEffect(() => {
        if (!open || runPhase !== 'ready') return undefined
        const frame = window.requestAnimationFrame(() => {
          if (isEditableElement(document.activeElement)) return
          const editor = textareaRef.current
          if (editor && typeof editor.focus === 'function') editor.focus({ preventScroll: true })
        })
        return () => window.cancelAnimationFrame(frame)
      }, [open, runPhase])

      useEffect(() => {
        if (!open || runPhase !== 'error') return undefined
        const frame = window.requestAnimationFrame(() => {
          if (isEditableElement(document.activeElement)) return
          const alert = alertRef.current
          if (alert && typeof alert.focus === 'function') alert.focus({ preventScroll: true })
        })
        return () => window.cancelAnimationFrame(frame)
      }, [open, runPhase])

      useEffect(() => {
        if (!open || !busy) return undefined
        const frame = window.requestAnimationFrame(() => {
          const panel = panelRef.current
          if (!panel) return
          const active = document.activeElement
          const insidePanel = active && typeof panel.contains === 'function' && panel.contains(active)
          const insideTrigger = active && triggerRef.current && typeof triggerRef.current.contains === 'function' && triggerRef.current.contains(active)
          if (insidePanel || insideTrigger) return
          if (typeof panel.focus === 'function') panel.focus({ preventScroll: true })
        })
        return () => window.cancelAnimationFrame(frame)
      }, [open, busy])

      useEffect(() => {
        if (!open || tab !== 'result' || runPhase !== 'running') return
        const editor = textareaRef.current
        if (editor) editor.scrollTop = editor.scrollHeight
      }, [open, tab, runPhase, preview])

      const handleTrigger = () => {
        if (canUndo) {
          undoNow()
          return
        }
        if (open) {
          closePanel()
          return
        }
        if (!canStart) return
        startOptimization(draft, mode, { context: contextPayload() })
      }
      // The shortcut is labelled "Optimize prompt", so it must never behave as
      // the trigger's undo/close overloads. It starts a run from the composer,
      // or simply brings an already-open panel into focus.
      const handleShortcut = () => {
        if (open || busy) {
          const panel = panelRef.current
          if (panel && typeof panel.focus === 'function') panel.focus({ preventScroll: true })
          return
        }
        if (!canStart) return
        startOptimization(draft, mode, { context: contextPayload() })
      }
      shortcutHandlerRef.current = handleShortcut

      const handleResultChange = (event) => {
        if (runPhase !== 'ready') return
        setPreview(event.target.value)
      }

      const handleResultKeyDown = (event) => {
        if (event.isComposing || event.keyCode === 229 || event.nativeEvent?.isComposing) return
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault()
          if (runPhase === 'ready' && preview.trim() !== '') applyRewrite()
        }
      }

      const running = runPhase === 'running'
      const clarifying = runPhase === 'clarifying'
      const showAlert = runPhase === 'error' || runPhase === 'stale'
      const showTabs = runPhase === 'running' || preview !== '' || runPhase === 'ready'
      const hasPreview = preview !== ''
      const canApply = runPhase === 'ready' && inputPhase === 'plain' && draft === original && preview.trim() !== '' && actionsReady && !controlsChanged
      const canRevise = (runPhase === 'ready' || runPhase === 'error') && hasPreview && canStart && feedback.trim() !== ''
      const showAuxNotice = useAux || Boolean(routeInfo && routeInfo.source === 'auxiliary')
      const resultChars = countChars(preview)
      const originalChars = countChars(original)
      const sourceLabel = (source) => {
        switch (source) {
          case 'session': return t('panel.source.session')
          case 'default': return t('panel.source.default')
          case 'custom': return t('panel.source.custom')
          case 'auxiliary': return t('panel.source.auxiliary')
          default: return t('panel.source.other')
        }
      }
      let triggerTitle = t('trigger.optimizeTitle')
      if (canUndo) triggerTitle = t('trigger.undoTitle')
      else if (open && busy) triggerTitle = t('trigger.runningTitle')
      else if (open) triggerTitle = t('trigger.closeTitle')
      else if (!actionsReady) triggerTitle = t('trigger.unavailableTitle')
      else if (inputPhase !== 'plain') triggerTitle = t('trigger.lockedTitle')
      else if (hasBlockingDraft) triggerTitle = t('trigger.referenceTitle')
      else if (draft.trim() === '') triggerTitle = t('trigger.emptyTitle')

      let triggerLabel = t('trigger.optimize')
      if (canUndo) triggerLabel = t('trigger.undo')
      else if (busy) triggerLabel = t('trigger.running')
      else if (open) triggerLabel = t('trigger.close')
      else {
        if (!actionsReady || inputPhase !== 'plain') triggerLabel = t('trigger.lockedLabel')
        else if (hasBlockingDraft) triggerLabel = t('trigger.blockedLabel')
      }
      let triggerAria = t('trigger.optimizeAria')
      if (canUndo) triggerAria = t('trigger.undo')
      else if (busy) triggerAria = t('trigger.runningAria')
      else if (open) triggerAria = t('trigger.closeAria')
      else if (!actionsReady || inputPhase !== 'plain') triggerAria = t('trigger.lockedAria')
      else if (hasBlockingDraft) triggerAria = t('trigger.blockedAria')
      const triggerDisabled = !open && !canUndo && !canStart
      const triggerDataState = canUndo ? 'undo' : busy ? 'running' : open ? 'open' : 'idle'

      let alertNode = null
      if (showAlert) {
        const isError = runPhase === 'error'
        const title = isError
          ? (lastRunRef.current && lastRunRef.current.kind === 'clarify' ? t('panel.errorTitleClarify') : t('panel.errorTitle'))
          : t('panel.stale')
        const detail = isError ? describeError(error || { code: 'internal_error' }, t) : t('panel.staleHint')
        alertNode = h('div', {
          ref: alertRef,
          key: 'alert',
          className: 'ps-alert',
          'data-tone': isError ? 'error' : 'warn',
          role: isError ? 'alert' : 'status',
          tabIndex: -1,
        },
        h('span', { className: 'ps-alert-icon' }, h(AlertIcon, { size: 15 })),
        h('div', { className: 'ps-alert-copy' },
          h('div', { className: 'ps-alert-title' }, title),
          h('div', { className: 'ps-alert-detail' }, detail)))
      }

      let metaNode = null
      if (showTabs) {
        if (running) {
          metaNode = h(React.Fragment, null,
            h(SpinnerIcon, { size: 12 }),
            h('span', null, t('panel.running', { n: resultChars })))
        } else if (hasPreview) {
          metaNode = h('span', null, t('panel.chars', { before: originalChars, after: resultChars }))
        }
      }

      function renderOriginalPanel() {
        return h('div', { className: 'ps-pane' },
          h('textarea', {
            className: 'ps-editor',
            value: original,
            readOnly: true,
            rows: 7,
            spellCheck: false,
            'aria-label': t('panel.originalAria'),
          }),
          h('div', { className: 'ps-hint' }, t('panel.originalHint')))
      }

      function renderResultPanel() {
        if (running && !hasPreview) {
          return h('div', { className: 'ps-pane' },
            h('div', { className: 'ps-skeleton', 'aria-hidden': 'true' },
              h('div', { className: 'ps-skel-line' }),
              h('div', { className: 'ps-skel-line' }),
              h('div', { className: 'ps-skel-line' }),
              h('div', { className: 'ps-skel-line' })),
            h('div', { className: 'ps-thinking' },
              h(SpinnerIcon, { size: 13 }),
              h('span', null, t('panel.thinking'))))
        }
        if (!hasPreview && !(runPhase === 'ready')) return null
        return h('div', { className: 'ps-pane' },
          h('textarea', {
            ref: textareaRef,
            className: 'ps-editor',
            value: preview,
            readOnly: runPhase !== 'ready',
            rows: 7,
            spellCheck: false,
            'aria-label': t('panel.resultAria'),
            onChange: handleResultChange,
            onKeyDown: handleResultKeyDown,
          }),
          runPhase === 'ready' && hasPreview
            ? h('div', { className: 'ps-hint' }, t('panel.editHint'))
            : runPhase === 'ready'
              ? h('div', { className: 'ps-hint' }, t('panel.applyUnavailable'))
              : null,
          (runPhase === 'ready' || runPhase === 'error') && hasPreview
            ? h('div', { className: 'ps-revise' },
              h('label', { className: 'ps-revise-label', htmlFor: 'ps-feedback-input' }, t('panel.feedbackLabel')),
              h('textarea', {
                id: 'ps-feedback-input',
                className: 'ps-feedback',
                value: feedback,
                rows: 2,
                maxLength: limits.feedbackChars,
                placeholder: t('panel.feedbackPlaceholder'),
                onChange: (event) => setFeedback(event.target.value),
                onKeyDown: (event) => {
                  if (event.isComposing || event.keyCode === 229 || event.nativeEvent?.isComposing) return
                  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                    event.preventDefault()
                    if (canRevise) revise()
                  }
                },
              }),
              h('div', { className: 'ps-revise-row' },
                h('span', { className: 'ps-revise-hint' }, feedback.trim() === '' ? t('panel.reviseEmpty') : t('panel.reviseHint')),
                h('button', {
                  type: 'button',
                  className: 'ps-btn ps-btn-secondary ps-revise-btn',
                  onClick: revise,
                  disabled: !canRevise,
                  title: canRevise ? t('panel.reviseHint') : t('panel.reviseEmpty'),
                }, h(RetryIcon, { size: 14 }), h('span', null, t('panel.revise')))))
            : null)
      }

      function renderDiffPanel() {
        const segments = computeDiff(original, preview)
        const added = segments.filter((segment) => segment.type === 'added').length
        const removed = segments.filter((segment) => segment.type === 'removed').length
        const unchanged = added === 0 && removed === 0
        return h('div', { className: 'ps-pane' },
          h('div', { className: 'ps-diff-legend' },
            h('span', { className: 'ps-legend-item' }, h('span', { className: 'ps-swatch ps-swatch-add', 'aria-hidden': 'true' }), t('panel.diffAdded')),
            h('span', { className: 'ps-legend-item' }, h('span', { className: 'ps-swatch ps-swatch-del', 'aria-hidden': 'true' }), t('panel.diffRemoved')),
            h('span', { className: 'ps-sr-only' }, t('panel.diffSummary', { added, removed }))),
          h('div', { className: 'ps-diff', role: 'group', 'aria-label': t('panel.diffAria'), tabIndex: 0 },
            unchanged
              ? h('span', { className: 'ps-diff-empty' }, t('panel.diffEmpty'))
              : segments.map((segment, index) => {
                if (segment.type === 'added') return h('ins', { key: index, className: 'ps-diff-add' }, segment.text)
                if (segment.type === 'removed') return h('del', { key: index, className: 'ps-diff-del' }, segment.text)
                return h('span', { key: index }, segment.text)
              })),
          h('div', { className: 'ps-hint' }, t('panel.diffHint')))
      }

      function renderClarifyForm() {
        const answered = buildClarifyAnswerList(clarifyQuestions, clarifyAnswers).length
        return h('div', { ref: clarifyRef, className: 'ps-clarify', tabIndex: -1 },
          h('p', { className: 'ps-clarify-intro' }, t('clarify.intro')),
          clarifyQuestions.map((question) => {
            const current = clarifyAnswers[question.id] || { selected: [], custom: '' }
            const selected = Array.isArray(current.selected) ? current.selected : []
            const atMax = question.multiSelect === true && selected.length >= 4
            const orderedOptions = Array.isArray(question.options)
              ? [...question.options].sort((a, b) => Number(b.recommended === true) - Number(a.recommended === true))
              : []
            return h('div', { key: question.id, className: 'ps-clarify-q' },
              question.header ? h('div', { className: 'ps-clarify-header' }, question.header) : null,
              h('div', { className: 'ps-clarify-question', id: `ps-clarify-question-${question.id}` },
                question.question,
                question.multiSelect
                  ? h('span', { className: 'ps-clarify-multi' }, ` · ${t('clarify.multi')}${atMax ? ` · ${t('clarify.maxSelected', { max: 4 })}` : ''}`)
                  : null),
              orderedOptions.length > 0
                ? h('div', { className: 'ps-clarify-options', role: 'group', 'aria-labelledby': `ps-clarify-question-${question.id}` },
                  orderedOptions.map((option) => {
                    const isSelected = selected.includes(option.label)
                    return h('button', {
                      key: option.label,
                      type: 'button',
                      className: 'ps-clarify-option',
                      'aria-pressed': isSelected,
                      disabled: !canStart || (atMax && !isSelected),
                      onClick: () => toggleClarifyOption(question, option.label),
                    },
                    h('span', { className: 'ps-clarify-option-main' },
                      h('span', { className: 'ps-clarify-option-label' }, option.label),
                      option.recommended ? h('span', { className: 'ps-badge' }, t('clarify.recommended')) : null),
                    option.description ? h('span', { className: 'ps-clarify-option-desc' }, option.description) : null)
                  }))
                : null,
              h('input', {
                type: 'text',
                className: 'ps-clarify-custom',
                value: current.custom || '',
                maxLength: 500,
                placeholder: t('clarify.customPlaceholder'),
                'aria-label': t('clarify.customAria', { question: question.question }),
                disabled: !canStart,
                onChange: (event) => changeClarifyCustom(question, event.target.value),
              }))
          }),
          answered === 0
            ? h('p', { className: 'ps-note' }, t('clarify.continueEmpty'))
            : null)
      }

      function renderContextSection() {
        const controlsDisabled = contextBusy
        return h('div', { className: 'ps-context' },
          h('button', {
            type: 'button',
            className: 'ps-context-toggle',
            'aria-expanded': contextOpen,
            'data-prompt-studio': 'context-toggle',
            onClick: toggleContextSection,
          },
          h('span', { className: 'ps-context-caret', 'aria-hidden': 'true' }, contextOpen ? '▾' : '▸'),
          h('span', null, t('context.toggle', {
            n: contextItems.length,
            max: limits.contextItems,
            chars: contextCharsUsed,
            charMax: limits.contextChars,
          }))),
          contextOpen
            ? h('div', { className: 'ps-context-body' },
              h('p', { className: 'ps-context-note' }, t('context.intro')),
              h('p', { className: 'ps-context-note' }, t('context.localOnly')),
              h('div', { className: 'ps-context-add' },
                h('label', { className: 'ps-sr-only', htmlFor: 'ps-context-snippet' }, t('context.snippetPlaceholder')),
                h('textarea', {
                  id: 'ps-context-snippet',
                  className: 'ps-context-input',
                  rows: 2,
                  value: contextSnippet,
                  maxLength: limits.contextItemChars,
                  placeholder: t('context.snippetPlaceholder'),
                  disabled: controlsDisabled,
                  onChange: (event) => setContextSnippet(event.target.value),
                }),
                h('div', { className: 'ps-context-row' },
                  h('span', { className: 'ps-context-count' }, t('context.chars', { chars: countChars(contextSnippet), bytes: byteLength(contextSnippet) })),
                  h('button', {
                    type: 'button',
                    className: 'ps-btn ps-btn-secondary ps-context-btn',
                    onClick: addSnippet,
                    disabled: controlsDisabled || contextSnippet.trim() === '',
                  }, t('context.addSnippet')))),
              h('div', { className: 'ps-context-add' },
                h('label', { className: 'ps-sr-only', htmlFor: 'ps-context-path' }, t('context.filePlaceholder')),
                h('div', { className: 'ps-context-row' },
                  h('input', {
                    id: 'ps-context-path',
                    type: 'text',
                    className: 'ps-context-path',
                    value: contextPath,
                    maxLength: 512,
                    placeholder: t('context.filePlaceholder'),
                    disabled: controlsDisabled,
                    onChange: (event) => setContextPath(event.target.value),
                    onKeyDown: (event) => {
                      if (event.isComposing || event.keyCode === 229) return
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addFileFromInput()
                      }
                    },
                  }),
                  h('button', {
                    type: 'button',
                    className: 'ps-btn ps-btn-secondary ps-context-btn',
                    onClick: addFileFromInput,
                    disabled: controlsDisabled || contextPath.trim() === '',
                  }, t('context.addFile'))),
                h('div', { className: 'ps-context-row' },
                  h('button', {
                    type: 'button',
                    className: 'ps-context-quick',
                    onClick: addAgentsFile,
                    disabled: controlsDisabled,
                  }, t('context.agentsButton')),
                  contextBusy ? h('span', { className: 'ps-context-count' }, t('context.loading')) : null)),
              contextError
                ? h('div', { className: 'ps-alert ps-context-error', 'data-tone': 'error', role: 'status' },
                  h('span', { className: 'ps-alert-icon' }, h(AlertIcon, { size: 14 })),
                  h('div', { className: 'ps-alert-copy' }, h('div', { className: 'ps-alert-detail' }, describeError(contextError, t))))
                : null,
              contextItems.length === 0
                ? h('div', { className: 'ps-context-empty' }, t('context.empty'))
                : h('ul', { className: 'ps-context-list' }, contextItems.map((item, index) => h('li', {
                  key: `${item.kind}-${index}-${item.label}`,
                  className: 'ps-context-item',
                },
                h('div', { className: 'ps-context-item-head' },
                  h('div', { className: 'ps-context-item-title' },
                    h('span', { className: 'ps-context-item-label' }, item.label),
                    h('span', { className: 'ps-context-item-source' }, item.kind === 'file'
                      ? t('context.source.file', { path: item.path || item.label })
                      : t('context.source.snippet'))),
                  h('button', {
                    type: 'button',
                    className: 'ps-context-remove',
                    'aria-label': t('context.remove', { label: item.label }),
                    title: t('context.remove', { label: item.label }),
                    disabled: controlsDisabled,
                    onClick: () => removeContextItem(index),
                  }, '×')),
                h('div', { className: 'ps-context-item-meta' },
                  t('context.chars', { chars: countChars(item.text), bytes: Number.isFinite(item.bytes) ? item.bytes : byteLength(item.text) }),
                  item.truncated ? h('span', { className: 'ps-context-truncated' }, t('context.truncated', { max: limits.contextItemChars })) : null),
                h('details', { className: 'ps-context-details' },
                  h('summary', null, t('context.preview')),
                  h('pre', { className: 'ps-context-text', tabIndex: 0, 'aria-label': t('context.preview') }, item.text))))),
              h('p', { className: 'ps-context-note' }, t('context.hintApply')))
            : null)
      }

      let footerActions = []
      if (busy) {
        footerActions = [
          h('button', {
            key: 'stop',
            type: 'button',
            className: 'ps-btn ps-btn-secondary',
            onClick: () => closePanel(),
            title: t('trigger.runningTitle'),
          }, h(StopIcon, { size: 12 }), h('span', null, t('panel.stop'))),
        ]
      } else if (runPhase === 'clarify') {
        const answered = buildClarifyAnswerList(clarifyQuestions, clarifyAnswers).length
        footerActions = [
          h('button', {
            key: 'clarify-skip',
            type: 'button',
            className: 'ps-btn ps-btn-secondary',
            onClick: () => submitClarify(true),
            disabled: !canStart,
          }, h('span', null, t('clarify.skip'))),
          h('button', {
            key: 'clarify-continue',
            type: 'button',
            className: 'ps-btn ps-btn-primary',
            onClick: () => submitClarify(false),
            disabled: !canStart || answered === 0,
            title: answered === 0 ? t('clarify.continueEmpty') : undefined,
          }, h('span', null, t('clarify.continue')), h(ArrowRightIcon, { size: 14 })),
        ]
      } else if (runPhase === 'ready') {
        footerActions = [
          h('button', {
            key: 'retry',
            type: 'button',
            className: 'ps-btn ps-btn-secondary',
            onClick: retry,
            disabled: !canStart,
            title: resultEdited ? t('panel.retryEditedHint') : undefined,
          }, h(RetryIcon, { size: 14 }), h('span', null, t('panel.retry'))),
          h('button', {
            key: 'apply',
            type: 'button',
            className: 'ps-btn ps-btn-primary',
            onClick: applyRewrite,
            disabled: !canApply,
            title: controlsChanged ? t('panel.applyStaleControls') : t('panel.applyHint'),
            'aria-keyshortcuts': 'Control+Enter Meta+Enter',
          }, h('span', null, t('panel.apply')), h(ArrowRightIcon, { size: 14 })),
        ]
      } else if (runPhase === 'error') {
        footerActions = [
          h('button', {
            key: 'cancel',
            type: 'button',
            className: 'ps-btn ps-btn-secondary',
            onClick: () => closePanel(),
          }, h('span', null, t('panel.cancel'))),
          h('button', {
            key: 'retry',
            type: 'button',
            className: 'ps-btn ps-btn-primary',
            onClick: retry,
            disabled: !canStart,
          }, h(RetryIcon, { size: 14 }), h('span', null, t('panel.error.retry'))),
        ]
      } else if (runPhase === 'stale') {
        footerActions = [
          h('button', {
            key: 'close',
            type: 'button',
            className: 'ps-btn ps-btn-secondary',
            onClick: () => closePanel(),
          }, h('span', null, t('panel.close'))),
          h('button', {
            key: 'stale-retry',
            type: 'button',
            className: 'ps-btn ps-btn-primary',
            onClick: retry,
            disabled: !canStart,
          }, h(RetryIcon, { size: 14 }), h('span', null, t('panel.staleRetry'))),
        ]
      } else if (open) {
        footerActions = [
          h('button', {
            key: 'close',
            type: 'button',
            className: 'ps-btn ps-btn-secondary',
            onClick: () => closePanel(),
          }, h('span', null, t('panel.close'))),
        ]
      }

      const modeButtons = modeOptions.map((item) => h('button', {
        key: item.id,
        type: 'button',
        className: 'ps-mode',
        'aria-pressed': activeMode === item.id,
        'data-mode': item.id,
        ...(item.custom ? { 'data-custom': 'true' } : {}),
        title: resultEdited
          ? t('panel.editedModeHint')
          : (item.description ? `${item.label} — ${item.description}` : item.label),
        disabled: !canStart || resultEdited,
        onClick: () => chooseMode(item.id),
      }, h('span', { className: 'ps-mode-text' }, item.label)))
      const clarifyDisabled = !canStart || resultEdited || runPhase === 'clarifying' || runPhase === 'clarify'
      const askStopsRun = runPhase === 'running'
      const modeRow = h('div', { className: 'ps-modes' },
        h('div', { className: 'ps-mode-row' },
          h('div', { className: 'ps-mode-row-main', role: 'group', 'aria-label': t('panel.modesAria') },
            h('span', { className: 'ps-mode-label' }, t('panel.modeLabel')),
            h('div', { className: 'ps-mode-group' }, modeButtons)),
          h('button', {
            type: 'button',
            className: 'ps-ask',
            'data-prompt-studio': 'clarify',
            onClick: startClarify,
            disabled: clarifyDisabled,
            title: resultEdited
              ? t('panel.editedModeHint')
              : (askStopsRun ? t('clarify.openStopHint') : t('clarify.openHint')),
          }, h(SparkleIcon, { size: 12 }), h('span', null, askStopsRun ? t('clarify.openStop') : t('clarify.open')))),
        h('p', { className: 'ps-mode-desc' }, resultEdited
          ? t('panel.editedModeHint')
          : (activeModeOption ? activeModeOption.description : '')),
        capabilities.auxiliaryAvailable
          ? h('label', { className: 'ps-aux', title: t('aux.hint') },
            h('input', {
              type: 'checkbox',
              checked: useAux,
              'data-prompt-studio': 'aux-toggle',
              onChange: toggleAuxiliary,
            }),
            h('span', { className: 'ps-aux-name' }, t('aux.toggle')),
            h('span', { className: 'ps-aux-hint' }, t('aux.hint')))
          : null,
        showAuxNotice
          ? h('p', { className: 'ps-note ps-note-warn', role: 'status' }, t('aux.warning'))
          : null,
        controlsChanged
          ? h('p', { className: 'ps-note ps-note-warn', role: 'status' }, t('panel.controlsChanged'))
          : null)

      const bodyChildren = [alertNode]
      bodyChildren.push(h('div', { key: 'context' }, renderContextSection()))
      if (clarifying) {
        bodyChildren.push(h('div', { key: 'clarify-loading', className: 'ps-pane' },
          h('div', { className: 'ps-skeleton', 'aria-hidden': 'true' },
            h('div', { className: 'ps-skel-line' }),
            h('div', { className: 'ps-skel-line' }),
            h('div', { className: 'ps-skel-line' }),
            h('div', { className: 'ps-skel-line' })),
          h('div', { className: 'ps-thinking' },
            h(SpinnerIcon, { size: 13 }),
            h('span', null, t('clarify.thinking')))))
      } else if (runPhase === 'clarify') {
        bodyChildren.push(h('div', { key: 'clarify', className: 'ps-pane' }, renderClarifyForm()))
      } else if (showTabs) {
        const showDiff = runPhase === 'ready' && hasPreview
        bodyChildren.push(h('div', { key: 'tabs', className: 'ps-tabs', role: 'group', 'aria-label': t('panel.tabsAria') },
          h('button', {
            type: 'button',
            className: 'ps-tab',
            'aria-pressed': tab === 'result',
            onClick: () => setTab('result'),
          }, t('panel.tab.result')),
          h('button', {
            type: 'button',
            className: 'ps-tab',
            'aria-pressed': tab === 'original',
            onClick: () => setTab('original'),
          }, t('panel.tab.original')),
          showDiff
            ? h('button', {
              type: 'button',
              className: 'ps-tab',
              'aria-pressed': tab === 'diff',
              onClick: () => setTab('diff'),
            }, t('panel.tab.diff'))
            : null,
          metaNode ? h('div', { className: 'ps-tabs-meta' }, metaNode) : null))
        bodyChildren.push(h('div', { key: 'pane' },
          tab === 'original'
            ? renderOriginalPanel()
            : tab === 'diff' && showDiff
              ? renderDiffPanel()
              : renderResultPanel()))
      }

      const panel = open
        ? h('div', {
          ref: panelRef,
          className: 'ps-panel',
          role: 'dialog',
          'aria-modal': 'false',
          'aria-label': t('panel.title'),
          'aria-busy': busy ? 'true' : undefined,
          tabIndex: -1,
          'data-prompt-studio': 'panel',
          'data-phase': runPhase,
          style: panelPos
            ? { left: panelPos.left, width: panelPos.width, bottom: panelPos.bottom, maxHeight: panelPos.maxHeight }
            : { visibility: 'hidden', left: 12, width: 320, bottom: 80, maxHeight: 480 },
        },
        h('div', { className: 'ps-head' },
          h('div', { className: 'ps-mark', 'aria-hidden': 'true' }, h(SparkleIcon, { size: 17 })),
          h('div', { className: 'ps-heading' },
            h('div', { className: 'ps-title' }, t('panel.title')),
            h('div', { className: 'ps-subtitle' },
              routeInfo && (routeInfo.name || routeInfo.model)
                ? t('panel.subtitle', { model: routeInfo.name || routeInfo.model })
                : t('panel.subtitlePending')),
            routeInfo
              ? h('div', { className: 'ps-route', 'data-source': routeInfo.source || 'other' },
                t('panel.routeLine', {
                  provider: routeInfo.provider || '—',
                  model: routeInfo.model || '—',
                  source: sourceLabel(routeInfo.source),
                }))
              : null),
          h('button', {
            type: 'button',
            className: 'ps-close',
            onClick: () => closePanel(),
            title: t('panel.close'),
            'aria-label': t('panel.close'),
          }, h(CloseIcon, { size: 16 }))),
        busy ? h('div', { className: 'ps-progress', 'aria-hidden': 'true' }) : null,
        modeRow,
        h('div', { className: 'ps-body' }, bodyChildren),
        footerActions.length > 0
          ? h('div', { className: 'ps-footer' },
            h('div', { className: 'ps-footer-note' }, h('span', { 'aria-hidden': 'true' }, '✦'), h('span', null, t('panel.footerNote'))),
            h('div', { className: 'ps-actions' }, footerActions))
          : null)
        : null

      return h('span', { className: 'ps-root' },
        h('span', { className: 'ps-trigger-wrap', title: triggerTitle },
          h('button', {
            ref: triggerRef,
            type: 'button',
            className: 'ps-trigger',
            'data-prompt-studio': 'trigger',
            'data-state': triggerDataState,
            'data-active': canUndo || canStart ? 'true' : 'false',
            'data-open': open ? 'true' : 'false',
            'data-undo': canUndo ? 'true' : 'false',
            'aria-label': triggerAria,
            'aria-haspopup': canUndo || open ? undefined : 'dialog',
            'aria-expanded': canUndo ? undefined : open,
            'aria-busy': busy ? 'true' : undefined,
            disabled: triggerDisabled,
            title: triggerTitle,
            onClick: handleTrigger,
          },
          canUndo
            ? h(UndoIcon, { size: 14 })
            : busy
              ? h(SpinnerIcon, { size: 14 })
              : h(SparkleIcon, { size: 14 }),
          h('span', null, triggerLabel))),
        h('span', { className: 'ps-sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, announcement),
        panel ? h(Portal, null, panel) : null)
    }

    function shortcutLabel(ctx) {
      try {
        const locale = (ctx && ctx.locale) || (typeof ctx?.get === 'function' ? ctx.get('locale') : undefined)
        const snapshot = locale && (typeof locale.getSnapshot === 'function' ? locale.getSnapshot() : locale.getLocale?.())
        const active = snapshot && (snapshot.active || snapshot.id || snapshot.locale)
        if (typeof active === 'string' && /^zh/i.test(active)) return ZH['shortcut.optimize']
      } catch {
        // Fall through to English.
      }
      return EN['shortcut.optimize']
    }

    /**
     * Register the composer shortcut through the official Shortcuts service when
     * it exists. Conflicting defaults or an older host are ignored: the button
     * remains the reliable entry point. The command never steals keys outside a
     * composer card and never runs during IME composition (the service filters
     * those before resolve()).
     */
    function registerShortcutCommand(ctx) {
      const shortcuts = (ctx && ctx.shortcuts) || (typeof ctx?.get === 'function' ? ctx.get('shortcuts') : undefined)
      if (!shortcuts || typeof shortcuts.register !== 'function') return undefined
      const binding = { code: 'KeyE', modifiers: ['primary', 'alt'] }
      try {
        return shortcuts.register({
          id: 'prompt-studio.optimize',
          label: () => shortcutLabel(ctx),
          aliases: ['optimize prompt', 'prompt studio', '优化提示词'],
          defaults: {
            'desktop:macos': binding,
            'desktop:windows': binding,
            'desktop:linux': binding,
            'web:macos': binding,
            'web:windows': binding,
          },
          regions: ['editable'],
          modals: [],
          resolve(context) {
            const target = context && context.target
            const card = target && typeof target.closest === 'function' ? target.closest('[data-composer-card]') : null
            if (!card) return { status: 'pass' }
            return {
              status: 'handled',
              run() {
                try {
                  document.dispatchEvent(new CustomEvent('prompt-studio:shortcut', { detail: { card } }))
                } catch {
                  // The shortcut simply has no effect if the event cannot dispatch.
                }
              },
            }
          },
        })
      } catch {
        return undefined
      }
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'prompt-studio: copy')
      ctx.effect(() => {
        if (typeof document === 'undefined' || !document.head) return undefined
        const style = document.createElement('style')
        style.setAttribute('data-prompt-studio', 'styles')
        style.textContent = STYLES
        document.head.appendChild(style)
        return () => style.remove()
      }, 'prompt-studio: composer styles')
      ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
        name: 'conversation.input.right',
        id: 'prompt-studio',
        order: 20,
        locale: NS,
      }, PromptStudio))
      // Optional: do not hard-depend on Shortcuts. When the service is present,
      // register inside a child scope so the command disappears on unload.
      if (typeof ctx.inject === 'function') {
        try {
          ctx.inject(['shortcuts'], (scope) => {
            if (typeof scope.effect === 'function') {
              scope.effect(() => registerShortcutCommand(scope), 'prompt-studio: optimize shortcut')
            } else {
              registerShortcutCommand(scope)
            }
          })
        } catch {
          // Shortcut registration is optional; the button still works.
        }
      } else {
        registerShortcutCommand(ctx)
      }
    }

    return { inject: ['slots', 'locale'], apply }
  },
})
