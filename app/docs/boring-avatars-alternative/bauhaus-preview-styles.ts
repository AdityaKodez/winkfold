export const bauhausPreviewStyles = `
.wf-migration-stack-sr {
  position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;
}
.wf-migration-stack {
  display: inline-flex; align-items: center; position: relative; isolation: isolate;
  vertical-align: middle; max-width: 100%; min-width: 0;
}
.wf-migration-stack [data-wf-track] {
  display: flex; align-items: center; min-width: 0; overflow-x: auto;
  scrollbar-width: none; padding: 10px; margin: -10px;
  --wf-overlap: -8px; --wf-fold: -42px;
}
.wf-migration-stack [data-wf-member] { position: relative; flex: 0 1 auto; min-width: 31.5px; }
.wf-migration-stack [data-wf-member]:focus-within { z-index: 1; }
.wf-migration-stack [data-wf-member]:last-child { flex: none; }
.wf-migration-stack [data-wf-member] + [data-wf-member] { margin-inline-start: var(--wf-overlap); }
.wf-migration-stack [data-wf-member] > svg {
  display: block; flex-shrink: 0; vertical-align: middle; cursor: pointer; overflow: hidden;
  border-radius: 9999px; box-shadow: 0 0 0 2px var(--wf-ring, Canvas);
}
.wf-migration-stack [data-wf-overflow-btn] {
  display: inline-grid; place-items: center; position: relative; flex: none; vertical-align: middle;
  white-space: nowrap; box-sizing: border-box; margin-inline-start: 5px; height: 25px; min-width: 30px;
  padding: 0 .48em; border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
  border-radius: 999px; background: var(--wf-overflow-bg, color-mix(in srgb, CanvasText 7%, Canvas));
  color: var(--wf-overflow-ink, CanvasText); font-family: inherit; font-size: 11px; font-weight: 600;
  font-variant-numeric: tabular-nums; letter-spacing: -.02em; line-height: 1; user-select: none; cursor: pointer;
}
.wf-migration-stack [data-wf-overflow-btn]:disabled { cursor: default; opacity: 1; }
.wf-migration-stack [data-wf-overflow-btn] > :last-child {
  position: absolute; font-size: 1.55em; opacity: 0; transform: rotate(-65deg) scale(.78);
}
.wf-migration-stack [data-wf-overflow-btn][aria-expanded="true"] > :first-child { opacity: 0; }
.wf-migration-stack [data-wf-overflow-btn][aria-expanded="true"] > :last-child { opacity: 1; transform: none; }
.wf-migration-stack [data-wf-tooltip] {
  visibility: hidden; opacity: 0; transform: translateY(4px) scale(.96);
  position: absolute; bottom: calc(100% + 12px); z-index: 3; pointer-events: none; translate: -50% 0;
  transform-origin: bottom; width: max-content; max-width: min(16rem, calc(100vw - 24px)); box-sizing: border-box;
  overflow-wrap: anywhere; padding: 5px 9px; border-radius: 8px; text-align: center; font-size: 12px;
  font-weight: 650; line-height: 1.3; background: var(--wf-tooltip-bg, CanvasText); color: var(--wf-tooltip-ink, Canvas);
}
.wf-migration-stack [data-wf-tooltip][data-show] { visibility: visible; opacity: 1; transform: none; }
.wf-migration-stack [data-wf-tooltip] > :last-child {
  position: absolute; bottom: -3px; left: var(--wf-tip); width: 7px; height: 7px;
  border-radius: 1.5px; background: inherit; transform: translateX(-50%) rotate(45deg);
}
.wf-migration-stack [data-wf-closing] [data-wf-extra] {
  margin-inline-start: var(--wf-fold); opacity: 0; pointer-events: none;
}
@media (prefers-reduced-motion: no-preference) {
  .wf-migration-stack [data-wf-slide] [data-wf-extra] {
    transition: margin-inline-start 275ms cubic-bezier(.23,1,.32,1), opacity 170ms ease-out;
  }
  @starting-style {
    .wf-migration-stack [data-wf-slide=""] [data-wf-extra] { margin-inline-start: var(--wf-fold); opacity: 0; }
  }
}`;
