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
[data-atlas-manager] h3 { margin: 0; font-size: 14px; line-height: 22px; font-weight: 600; }
[data-atlas-manager] .atlas-heading { margin: 18px 0 4px; flex-wrap: wrap; }
[data-atlas-manager] .atlas-group { padding-inline: 14px 0; border-inline-start: 1.5px solid var(--dsw-alias-border-l2); }
[data-atlas-manager] article { display: grid; gap: 4px; padding: 12px 0; }
[data-atlas-manager] article + article { border-top: .5px solid var(--dsw-alias-border-l2); }
[data-atlas-manager] .atlas-line { display: flex; align-items: center; justify-content: space-between; gap: 4px 12px; }
[data-atlas-manager] .atlas-name { display: flex; align-items: center; gap: 3px 6px; flex-wrap: wrap; font-size: 14px; font-weight: 500; }
[data-atlas-manager] .atlas-state, [data-atlas-manager] .dsh-search-reason, [data-atlas-manager] .atlas-hint {
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; font-weight: 400;
}
[data-atlas-manager] label[data-action] { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
[data-atlas-manager] [data-action=detail] { padding: 0; width: 24px; }
[data-atlas-manager] [data-sources] { font-size: 12px; font-variant-numeric: tabular-nums; }
[data-atlas-manager] .atlas-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-block-start: 3px; }
[data-atlas-manager] .atlas-actions button { height: auto; min-height: 28px; white-space: normal; }
[data-atlas-manager] .atlas-actions button[aria-pressed=true] {
  background: var(--dsw-alias-interactive-bg-active); font-weight: 600;
  box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l2);
}
[data-atlas-manager] [role=alert] {
  margin-block: 4px; padding-inline-start: 8px; border-inline-start: 3px solid var(--dsw-alias-state-warn-primary);
}
[data-atlas-manager] progress { display: block; width: 100%; height: 4px; }
@container (width < 440px) {
  [data-atlas-manager] article .atlas-line { display: grid; grid-template-columns: minmax(0, 1fr); }
  [data-atlas-manager] [data-action=runtime-master] { flex-basis: 100%; }
  [data-atlas-manager] .atlas-group { padding-inline-start: 10px; }
}
@media (pointer: coarse) {
  [data-atlas-manager] .atlas-actions button, [data-atlas-manager] [data-action=runtime] { min-height: 36px; }
}
`
