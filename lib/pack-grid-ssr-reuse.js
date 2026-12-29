/** @typedef {{ name: string, href: string, logo?: string, tagline?: string }} PackGridSponsor */

/** Serialized sponsor fields shown in the SSR pack grid card. */
export function packGridSponsorSignature(sponsor) {
  if (!sponsor) return "";
  return JSON.stringify([sponsor.name, sponsor.href, sponsor.logo ?? "", sponsor.tagline ?? ""]);
}

/** Key used for remounts and `#wf-pack-grid-root[data-ssr-key]` reuse checks. */
export function packGridSsrKey(packId, sponsor) {
  return `${packId}:${packGridSponsorSignature(sponsor)}`;
}

/**
 * Reuse SSR markup only when the root carries a matching sponsor signature.
 * Missing `data-ssr-key` must not reuse (stale remount race).
 *
 * @param {{ getAttribute(name: string): string | null, innerHTML: string } | null | undefined} root
 * @param {string} expectedKey
 * @returns {{ key: string, html: string } | null}
 */
export function readReusablePackGridSsr(root, expectedKey) {
  if (!root) return null;
  const key = root.getAttribute("data-ssr-key");
  if (!key || key !== expectedKey) return null;
  return { key, html: root.innerHTML };
}

/** @param {string} href */
export function revokeBlobHref(href) {
  if (!href.startsWith("blob:")) return;
  try {
    URL.revokeObjectURL(href);
  } catch {
    // Ignore revoke failures from already-revoked or non-blob values.
  }
}

/**
 * Rebuild a download href for the current shape/palette without mutating the DOM.
 * Returns null when the current href has no avatar id.
 *
 * @param {string} currentHref
 * @param {(input: {
 *   avatar: string,
 *   shape: string,
 *   palette: string,
 *   download: true,
 *   name?: string,
 * }) => string} buildHref
 * @param {{ shape: string, palette: string, name?: string, baseUrl?: string }} selection
 */
export function buildSyncedPackDownloadHref(currentHref, buildHref, selection) {
  const baseUrl = selection.baseUrl ?? "http://localhost";
  let params;
  try {
    params = new URL(currentHref, baseUrl).searchParams;
  } catch {
    return null;
  }
  const avatar = params.get("avatar");
  if (!avatar) return null;
  return buildHref({
    avatar,
    shape: selection.shape,
    palette: selection.palette,
    download: true,
    name: selection.name,
  });
}
