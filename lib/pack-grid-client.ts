import type { AvatarShape } from "@winkfold/avatars/core";
import { buildAvatarHref } from "@/lib/avatar-api";
import type { PaletteSelection } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";
import {
  buildSyncedPackDownloadHref,
  packGridSponsorSignature as packGridSponsorSignatureJs,
  packGridSsrKey as packGridSsrKeyJs,
  readReusablePackGridSsr as readReusablePackGridSsrJs,
  revokeBlobHref,
} from "@/lib/pack-grid-ssr-reuse.js";

export function packGridSponsorSignature(sponsor?: Sponsor | null): string {
  return packGridSponsorSignatureJs(sponsor);
}

export function packGridSsrKey(packId: string, sponsor?: Sponsor | null): string {
  return packGridSsrKeyJs(packId, sponsor);
}

export function readReusablePackGridSsr(
  root: { getAttribute(name: string): string | null; innerHTML: string } | null | undefined,
  expectedKey: string,
): { key: string; html: string } | null {
  return readReusablePackGridSsrJs(root, expectedKey);
}

export { revokeBlobHref };

/** Rebuild one download link so it matches the current shape/palette selection. */
export function syncPackGridDownloadLink(
  link: HTMLAnchorElement,
  shape: AvatarShape,
  palette: PaletteSelection,
): void {
  const previous = link.getAttribute("href") || link.href;
  const next = buildSyncedPackDownloadHref(
    previous,
    (input) => buildAvatarHref({
      avatar: input.avatar,
      shape: input.shape as AvatarShape,
      palette: input.palette as PaletteSelection,
      download: true,
      name: input.name,
    }),
    {
      shape,
      palette,
      name: link.closest("li")?.querySelector(".wf-lib-card-name")?.textContent ?? undefined,
    },
  );
  if (!next) return;
  revokeBlobHref(previous);
  link.href = next;
}

/** Update every SSR grid SVG download link under `root`. */
export function syncPackGridDownloadHrefs(
  root: ParentNode,
  shape: AvatarShape,
  palette: PaletteSelection,
): void {
  for (const node of root.querySelectorAll("a.wf-lib-mini-link[href]")) {
    if (node instanceof HTMLAnchorElement) {
      syncPackGridDownloadLink(node, shape, palette);
    }
  }
}
