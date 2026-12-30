import { BAUHAUS_AVATARS, renderSvgFromPool } from "@winkfold/avatars/core";
import { escapeXml } from "@winkfold/avatars/art";
import { bauhausPreviewStyles } from "./bauhaus-preview-styles";

export const SAMPLE_NAMES = ["Maria Mitchell", "Ada Lovelace", "Alan Turing", "Grace Hopper", "Katherine Johnson", "Hedy Lamarr"] as const;

export function renderBauhausPreview(): string {
  const members = SAMPLE_NAMES.map((name, index) => {
    const svg = renderSvgFromPool(BAUHAUS_AVATARS, {
      name, colors: "boring", size: 42, shape: "circle", motion: "hover", interactive: true, embedStyles: false,
      idPrefix: `wf-migration-stack-${index}`,
    }).replace('aria-hidden="true"', `role="button" tabindex="0" aria-label="${escapeXml(name)}"`);
    return `<span data-wf-member${index >= 4 ? " data-wf-extra" : ""}>${svg}</span>`;
  });

  return `<style>${bauhausPreviewStyles}</style><div class="wf-migration-stack" role="group" aria-label="${members.length} avatars" data-wf-group="true">
    <span id="wf-migration-stack-track" data-wf-track data-wf-slide>${members.slice(0, 4).join("")}</span>
    <button type="button" data-wf-overflow="true" data-wf-overflow-btn aria-label="2 more members" aria-expanded="false" aria-controls="wf-migration-stack-track" disabled>
      <span>+2</span><span>×</span>
    </button>
    <span data-wf-tooltip role="tooltip" aria-hidden="true"><span></span><span></span></span>
    <noscript><span class="wf-migration-stack-sr">Other members: ${SAMPLE_NAMES.slice(4).map(escapeXml).join(", ")}</span></noscript>
  </div><template>${members.slice(4).join("")}</template>`;
}
