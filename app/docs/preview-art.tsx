import { ALL_AVATAR_ART, resolveArtAvatar } from "@winkfold/avatars/art";
import { BASE_AVATAR_STYLE, resolveSvgA11yProps } from "@/packages/avatars/dist/react/shared.js";
import { currentSeason } from "@/packages/avatars/dist/seasons/calendar.js";
import type { DocsPreviewSnapshot } from "@/components/docs-preview";
import { buildAvatarSvg, escapeXml } from "@/lib/avatar-engine";
import { LIBRARY_PACKS } from "@/lib/avatar-packs";
import {
  docsIdentity, identityPreviews, lineupPreview,
  type PreviewAvatarProps,
} from "@/lib/docs-previews";
import type { LibrarySessionState } from "@/lib/library-preferences";

function StaticDocsAvatar({ options, idPrefix }: { options: PreviewAvatarProps; idPrefix: string }) {
  const { role, interactive = false, size } = options;
  const avatar = buildAvatarSvg(ALL_AVATAR_ART, { ...options, idPrefix }, undefined, false);
  const title = avatar.titleText ? `<title>${escapeXml(avatar.titleText)}</title>` : "";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={avatar.viewBox}
      width={size}
      height={size}
      fill="none"
      className={avatar.rootClass || undefined}
      style={interactive ? { ...BASE_AVATAR_STYLE, cursor: "pointer" } : BASE_AVATAR_STYLE}
      {...avatar.dataAttributes}
      {...resolveSvgA11yProps({ role }, avatar.titleText, avatar.resolved.name, interactive)}
      data-wf-docs-interactive={interactive && options.reaction === undefined ? "" : undefined}
      dangerouslySetInnerHTML={{ __html: title + avatar.innerMarkup }}
    />
  );
}

export function getDocsPreviewSnapshot(initial: LibrarySessionState): DocsPreviewSnapshot {
  const identity = docsIdentity(initial.rawName, initial.pack, initial.shape, initial.palette);
  const season = currentSeason();
  const slots: [string, PreviewAvatarProps][] = [
    ...LIBRARY_PACKS.map(({ id }): [string, PreviewAvatarProps] => [`lineup:${id}`, lineupPreview(identity, id)]),
    ["usage:0", identityPreviews("usage", identity, initial.palette)[0].avatar],
  ];
  const { id, color } = resolveArtAvatar(identity);
  return {
    avatars: Object.fromEntries(slots.map(([slot, options], i) => [slot, {
      signature: JSON.stringify(options),
      node: <StaticDocsAvatar options={options} idPrefix={`wf-docs-${i}`} />,
    }])),
    identity: { props: identity, palette: initial.palette, resolved: { id, color } },
    season,
  };
}
