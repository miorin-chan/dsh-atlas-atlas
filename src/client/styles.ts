import { SEARCH_FILTER_CSS } from './search-filters.js'

export const CSS = `
${SEARCH_FILTER_CSS}
[data-atlas-manager] {
  min-width: 0;
  container-type: inline-size;
  overflow-wrap: anywhere;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
}
[data-atlas-manager] .dsh-search-mark {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 24%, transparent);
  color: var(--dsw-alias-label-primary);
  border-radius: 3px;
}
.dsh-atlas-search { display: grid; gap: 6px; margin-block: 12px; }
.dsh-atlas-search-field { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-items: center; }
.dsh-atlas-search-field input { padding-inline-end: 30px; }
.dsh-atlas-search-field input::-webkit-search-cancel-button { display: none; }
.dsh-atlas-search-field .dsh-atlas-search-clear {
  position: absolute;
  inset-inline-end: 2px;
  width: 28px;
  padding: 0;
  color: var(--dsw-alias-label-secondary);
}
[data-atlas-manager] h3, [data-atlas-manager] .atlas-expand {
  display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; min-width: 0;
  margin: 0; font-size: 14px; line-height: 22px; font-weight: 600;
}
[data-atlas-manager] .atlas-expand {
  height: auto; min-height: 32px; white-space: normal; text-align: start;
  justify-content: flex-start; padding: 4px 6px; margin-inline-start: -6px;
}
[data-atlas-manager] .atlas-expand[aria-expanded=false] svg { transform: rotate(-90deg); }
[data-atlas-manager] .atlas-warning { font-size: 12px; font-weight: 500; color: var(--dsw-alias-state-warn-primary); }
[data-atlas-manager] .atlas-heading { margin-block: 10px 4px; flex-wrap: wrap; }
[data-atlas-manager] section + section { border-top: .5px solid var(--dsw-alias-border-l2); margin-block-start: 8px; }
[data-atlas-manager] .atlas-group { padding-inline: 14px 0; border-inline-start: 1.5px solid var(--dsw-alias-border-l2); }
[data-atlas-manager] article { display: grid; gap: 4px; padding: 12px 0; }
[data-atlas-manager] article + article { border-top: .5px solid var(--dsw-alias-border-l2); }
[data-atlas-manager] .atlas-line { display: flex; align-items: center; justify-content: space-between; gap: 4px 12px; }
[data-atlas-manager] .atlas-name { display: flex; align-items: center; gap: 3px 6px; flex-wrap: wrap; font-size: 14px; font-weight: 500; }
[data-atlas-manager] .atlas-state, [data-atlas-manager] .dsh-search-reason, [data-atlas-manager] .atlas-hint {
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; font-weight: 400;
}
[data-atlas-manager] label[data-action] { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; }
[data-atlas-manager] label[data-action] button { flex-shrink: 0; }
[data-atlas-manager] .atlas-heading label { margin-inline-start: auto; }
[data-atlas-manager] [data-action=detail] { padding: 0; width: 24px; }
[data-atlas-manager] [data-sources] { font-size: 12px; font-variant-numeric: tabular-nums; }
[data-atlas-manager] .atlas-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-block-start: 3px; }
[data-atlas-manager] .atlas-intro { flex-wrap: wrap; }
[data-atlas-manager] .atlas-intro > .atlas-hint { flex: 1 1 320px; }
[data-atlas-manager] .atlas-actions button { height: auto; min-height: 28px; white-space: normal; }
[data-atlas-manager] .atlas-actions button[aria-pressed=true] {
  background: var(--dsw-alias-interactive-bg-active); font-weight: 600;
  box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l2);
}
[data-atlas-manager] [role=alert] {
  margin-block: 4px; padding-inline-start: 8px; border-inline-start: 3px solid var(--dsw-alias-state-warn-primary);
}
[data-atlas-manager] progress { display: block; width: 100%; height: 4px; accent-color: var(--dsw-alias-brand-primary); }
.atlas-announcement { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
[data-atlas-batch] { padding-block: 12px; scroll-margin-block: 12px; border-bottom: .5px solid var(--dsw-alias-border-l2); }
[data-atlas-batch] .atlas-batch-heading { flex-wrap: wrap; margin-block-end: 6px; font-variant-numeric: tabular-nums; }
[data-atlas-batch] .atlas-batch-heading button {
  height: auto; min-height: 28px; max-width: 100%; white-space: normal; margin-inline-start: auto;
}
[data-atlas-batch] ol {
  max-height: min(28dvh, 210px); overflow-y: auto; margin: 6px 0 0; padding: 0; list-style: none;
}
[data-atlas-batch] ol:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));
}
[data-atlas-step] {
  display: grid; grid-template-columns: minmax(0, 1fr) fit-content(48%); gap: 0 12px; padding-block: 4px;
}
[data-atlas-step] span:last-child { color: var(--dsw-alias-label-secondary); text-align: end; }
[data-atlas-step] small { display: block; }
[data-atlas-step][aria-current=step] { font-weight: 600; }
[data-atlas-step][data-step-state=failed] span:last-child { color: var(--dsw-alias-state-error-primary); }
[data-atlas-step]:is([data-step-state=blocked], [data-step-state=restart-required]) span:last-child {
  color: var(--dsw-alias-state-warn-primary);
}
[data-atlas-installs], [data-atlas-version-review] ul, [data-atlas-cleanup-review] ul {
  max-height: min(44dvh, 360px); overflow-y: auto; overscroll-behavior: contain;
  margin: 0; padding: 0; list-style: none; font-size: 13px; line-height: 20px;
}
[data-atlas-installs] li, [data-atlas-version], [data-atlas-cleanup-row] { padding: 7px 8px; }
[data-atlas-installs] li + li, [data-atlas-version] + li, [data-atlas-cleanup-row] + li { border-top: .5px solid var(--dsw-alias-border-l2); }
[data-atlas-installs] code, [data-atlas-version] code, [data-atlas-cleanup-row] code { overflow-wrap: anywhere; white-space: normal; }
[data-atlas-version-review], [data-atlas-cleanup-review] {
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; overflow-wrap: anywhere; font-size: 13px; line-height: 20px;
}
[data-atlas-version-review] ul:focus-visible, [data-atlas-cleanup-review] ul:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));
}
[data-atlas-cleanup-row] label { display: flex; gap: 8px; align-items: start; cursor: pointer; }
[data-atlas-cleanup-row] input { flex: none; width: 16px; height: 16px; margin: 2px 0; accent-color: var(--dsw-alias-brand-primary); }
[data-atlas-cleanup-row] .atlas-cleanup-info { display: grid; min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
[data-atlas-cleanup-row] strong { color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 20px; }
[data-atlas-cleanup-review] [role=alert] { color: var(--dsw-alias-state-warn-primary); }
[data-atlas-remove]:enabled { color: var(--dsw-alias-state-error-primary); }
[data-atlas-version] .atlas-version-name { display: flex; gap: 0 8px; flex-wrap: wrap; justify-content: space-between; }
[data-atlas-version] code, [data-version-sources], [data-atlas-version][data-kind=skip] { color: var(--dsw-alias-label-secondary); font-size: 12px; }
[data-atlas-version][data-kind=downgrade] .atlas-version-name span, [data-atlas-reinstall], [data-atlas-version-review] [role=alert] { color: var(--dsw-alias-state-warn-primary); }
@container (width < 440px) {
  [data-atlas-manager] article .atlas-line { display: grid; grid-template-columns: minmax(0, 1fr); }
  [data-atlas-manager] .atlas-heading label { flex-basis: 100%; }
  [data-atlas-manager] .atlas-group { padding-inline-start: 10px; }
}
@media (pointer: coarse) {
  [data-atlas-batch] .atlas-batch-heading button { min-height: 36px; }
  [data-atlas-manager] .atlas-actions button, [data-atlas-manager] label[data-action], [data-atlas-manager] .atlas-expand { min-height: 36px; }
}
`
