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
    const STORAGE_KEY = 'dsh.prompt-studio.preferred-mode'
    const MODES = ['enhance', 'concise', 'structured']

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
      'panel.editedModeHint': '结果已手动修改；切换方式会丢弃这些修改，请先应用或关闭面板。',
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
      'panel.editedModeHint': 'You edited this result. Switching modes would discard those edits; apply or close the panel first.',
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
.ps-mode-label { color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 18px; }
.ps-mode-group {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 55%, transparent);
}
.ps-mode {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .12s ease, color .12s ease, box-shadow .12s ease;
}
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
  .ps-trigger, .ps-close, .ps-mode, .ps-btn { transition: none; }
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

    function normalizeMode(value) {
      return MODES.includes(value) ? value : 'enhance'
    }

    function readPreferredMode() {
      try {
        return normalizeMode(window.localStorage.getItem(STORAGE_KEY))
      } catch {
        return 'enhance'
      }
    }

    function storePreferredMode(value) {
      try {
        window.localStorage.setItem(STORAGE_KEY, normalizeMode(value))
      } catch {
        // Private modes or blocked storage keep the in-memory preference only.
      }
    }

    function countChars(text) {
      return Array.from(typeof text === 'string' ? text : '').length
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
        case 'connection':
          return t('panel.error.connection')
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

    async function requestEnhancement({ text, mode, sessionId, signal, onEvent }) {
      let response
      try {
        response = await fetch(ENHANCE_PATH, {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'content-type': 'application/json',
            accept: 'application/x-ndjson, application/json',
          },
          body: JSON.stringify({
            text,
            mode: normalizeMode(mode),
            ...(typeof sessionId === 'string' ? { sessionId } : {}),
          }),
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

      const triggerRef = useRef(null)
      const panelRef = useRef(null)
      const textareaRef = useRef(null)
      const requestRef = useRef(null)
      const requestSeq = useRef(0)
      const undoMatchedRef = useRef(false)
      const prevSessionRef = useRef(sessionId)
      const openedRef = useRef(false)
      const restoreFocusRef = useRef(true)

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

      const startOptimization = useCallback((text, requestedMode) => {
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
        const chosenMode = normalizeMode(requestedMode)

        undoMatchedRef.current = false
        setUndo(null)
        setOpen(true)
        setRunPhase('running')
        setOriginal(source)
        setPreview('')
        setGeneratedPreview('')
        setError(null)
        setRouteInfo(null)
        setTab('result')
        setAnnouncement('')

        let doneEvent = null
        let errorEvent = null
        void (async () => {
          try {
            await requestEnhancement({
              text: source,
              mode: chosenMode,
              sessionId,
              signal: controller.signal,
              onEvent(event) {
                if (requestRef.current !== request) return
                if (event.type === 'start') {
                  setRouteInfo(event.model && typeof event.model === 'object' ? event.model : null)
                } else if (event.type === 'delta' && typeof event.text === 'string') {
                  setPreview((previous) => previous + event.text)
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
            return
          }
          if (requestRef.current !== request) return
          requestRef.current = null
          if (errorEvent) {
            setError(normalizeClientError(errorEvent))
            setRunPhase('error')
            return
          }
          if (!doneEvent || typeof doneEvent.text !== 'string' || doneEvent.text.trim() === '') {
            setError({ code: 'empty_result', message: '', details: {} })
            setRunPhase('error')
            return
          }
          setRunPhase('ready')
          setAnnouncement(t('announce.ready'))
        })()
        return true
      }, [sessionId, t, canStart])

      const closePanel = useCallback((options = {}) => {
        const active = requestRef.current
        if (active) {
          requestSeq.current += 1
          requestRef.current = null
          active.controller.abort()
          setAnnouncement(t('announce.stopped'))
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
      }, [t])

      const undoNow = useCallback(() => {
        if (!undo || !actionsReady) return
        undoMatchedRef.current = false
        setUndo(null)
        setAnnouncement(t('announce.restored'))
        inputActions.setDraft(undo.original)
      }, [undo, actionsReady, inputActions, t])

      const applyRewrite = useCallback(() => {
        if (runPhase !== 'ready' || inputPhase !== 'plain' || draft !== original || !actionsReady) return
        if (preview.trim() === '') return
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
        inputActions.setDraft(preview)
        setAnnouncement(t('announce.applied'))
      }, [runPhase, inputPhase, draft, original, preview, actionsReady, inputActions, t])

      const retry = useCallback(() => startOptimization(draft, mode), [startOptimization, draft, mode])

      const chooseMode = useCallback((nextMode) => {
        if (!MODES.includes(nextMode) || nextMode === mode || resultEdited) return
        setMode(nextMode)
        storePreferredMode(nextMode)
        startOptimization(draft, nextMode)
      }, [mode, draft, startOptimization, resultEdited])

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
      }, [sessionId])

      useEffect(() => () => {
        const active = requestRef.current
        if (active) {
          requestSeq.current += 1
          requestRef.current = null
          active.controller.abort()
        }
      }, [])

      useEffect(() => {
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
        if (runPhase !== 'running' && runPhase !== 'ready') return
        if (draft === original && inputPhase === 'plain') return
        const active = requestRef.current
        if (active) {
          requestSeq.current += 1
          requestRef.current = null
          active.controller.abort()
        }
        setRunPhase('stale')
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
        startOptimization(draft, mode)
      }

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
      const showAlert = runPhase === 'error' || runPhase === 'stale'
      const showTabs = runPhase === 'running' || preview !== '' || runPhase === 'ready'
      const hasPreview = preview !== ''
      const canApply = runPhase === 'ready' && inputPhase === 'plain' && draft === original && preview.trim() !== '' && actionsReady
      const resultChars = countChars(preview)
      const originalChars = countChars(original)
      let triggerTitle = t('trigger.optimizeTitle')
      if (canUndo) triggerTitle = t('trigger.undoTitle')
      else if (open && running) triggerTitle = t('trigger.runningTitle')
      else if (open) triggerTitle = t('trigger.closeTitle')
      else if (!actionsReady) triggerTitle = t('trigger.unavailableTitle')
      else if (inputPhase !== 'plain') triggerTitle = t('trigger.lockedTitle')
      else if (hasBlockingDraft) triggerTitle = t('trigger.referenceTitle')
      else if (draft.trim() === '') triggerTitle = t('trigger.emptyTitle')

      let triggerLabel = t('trigger.optimize')
      if (canUndo) triggerLabel = t('trigger.undo')
      else if (running) triggerLabel = t('trigger.running')
      else if (!open) {
        if (!actionsReady || inputPhase !== 'plain') triggerLabel = t('trigger.lockedLabel')
        else if (hasBlockingDraft) triggerLabel = t('trigger.blockedLabel')
      }
      let triggerAria = t('trigger.optimizeAria')
      if (canUndo) triggerAria = t('trigger.undo')
      else if (running) triggerAria = t('trigger.runningAria')
      else if (open) triggerAria = t('trigger.closeAria')
      else if (!actionsReady || inputPhase !== 'plain') triggerAria = t('trigger.lockedAria')
      else if (hasBlockingDraft) triggerAria = t('trigger.blockedAria')
      const triggerDisabled = !open && !canUndo && !canStart
      const triggerDataState = canUndo ? 'undo' : running ? 'running' : open ? 'open' : 'idle'

      let alertNode = null
      if (showAlert) {
        const isError = runPhase === 'error'
        const title = isError ? t('panel.errorTitle') : t('panel.stale')
        const detail = isError ? describeError(error || { code: 'internal_error' }, t) : t('panel.staleHint')
        alertNode = h('div', {
          key: 'alert',
          className: 'ps-alert',
          'data-tone': isError ? 'error' : 'warn',
          role: isError ? 'alert' : 'status',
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
              : null)
      }

      let footerActions = []
      if (running) {
        footerActions = [
          h('button', {
            key: 'stop',
            type: 'button',
            className: 'ps-btn ps-btn-secondary',
            onClick: () => closePanel(),
            title: t('trigger.runningTitle'),
          }, h(StopIcon, { size: 12 }), h('span', null, t('panel.stop'))),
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
            title: t('panel.applyHint'),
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

      const modeButtons = MODES.map((item) => h('button', {
        key: item,
        type: 'button',
        className: 'ps-mode',
        'aria-pressed': mode === item,
        'data-mode': item,
            title: resultEdited ? t('panel.editedModeHint') : t(`mode.${item}.desc`),
            disabled: !canStart || resultEdited,
        onClick: () => chooseMode(item),
      }, t(`mode.${item}`)))
      const modeRow = h('div', { className: 'ps-modes' },
        h('div', { className: 'ps-mode-row', role: 'group', 'aria-label': t('panel.modesAria') },
          h('span', { className: 'ps-mode-label' }, t('panel.modeLabel')),
          h('div', { className: 'ps-mode-group' }, modeButtons)),
        h('p', { className: 'ps-mode-desc' }, resultEdited ? t('panel.editedModeHint') : t(`mode.${mode}.desc`)))

      const bodyChildren = [alertNode]
      if (showTabs) {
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
          metaNode ? h('div', { className: 'ps-tabs-meta' }, metaNode) : null))
        bodyChildren.push(h('div', { key: 'pane' }, tab === 'original' ? renderOriginalPanel() : renderResultPanel()))
      }

      const panel = open
        ? h('div', {
          ref: panelRef,
          className: 'ps-panel',
          role: 'dialog',
          'aria-modal': 'false',
          'aria-label': t('panel.title'),
          'aria-busy': running ? 'true' : undefined,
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
                : t('panel.subtitlePending'))),
          h('button', {
            type: 'button',
            className: 'ps-close',
            onClick: () => closePanel(),
            title: t('panel.close'),
            'aria-label': t('panel.close'),
          }, h(CloseIcon, { size: 16 }))),
        running ? h('div', { className: 'ps-progress', 'aria-hidden': 'true' }) : null,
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
            'aria-busy': running ? 'true' : undefined,
            disabled: triggerDisabled,
            title: triggerTitle,
            onClick: handleTrigger,
          },
          canUndo
            ? h(UndoIcon, { size: 14 })
            : running
              ? h(SpinnerIcon, { size: 14 })
              : h(SparkleIcon, { size: 14 }),
          h('span', null, triggerLabel))),
        h('span', { className: 'ps-sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, announcement),
        panel ? h(Portal, null, panel) : null)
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
    }

    return { inject: ['slots', 'locale'], apply }
  },
})
