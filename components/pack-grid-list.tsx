import type { AvatarShape, CompiledAvatar } from "@winkfold/avatars/art";
import { createGridAvatar } from "@/components/grid-avatar";
import PackSponsorCard from "@/components/pack-sponsor-card";
import { buildAvatarHref } from "@/lib/avatar-api";
import { paletteColors, type PaletteSelection } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";

type GridAvatarComponent = ReturnType<typeof createGridAvatar>;

export function PackGridList({
  items,
  Avatar,
  packLabel,
  firstIndex,
  shape,
  previewShape = shape,
  palette,
  sponsor,
  staticLogo = false,
}: {
  items: readonly CompiledAvatar[];
  Avatar: GridAvatarComponent;
  packLabel: string;
  firstIndex: number;
  shape: AvatarShape;
  previewShape?: AvatarShape;
  palette: PaletteSelection;
  sponsor?: Sponsor;
  staticLogo?: boolean;
}) {
  const colors = paletteColors(palette);
  return (
    <ul className="wf-lib-grid" aria-label={`${packLabel} avatars`}>
      {sponsor && <PackSponsorCard
        packLabel={packLabel}
        sponsor={sponsor}
        items={items}
        palette={palette}
        Avatar={Avatar}
        previewShape={items[0]?.pack === "fruits" ? previewShape : "auto"}
        staticLogo={staticLogo}
      />}
      {items.map((item, index) => {
        const svgHref = buildAvatarHref({
          avatar: item.id,
          shape,
          palette,
          download: true,
          name: item.name,
        });
        return (
          <li key={item.id} className="wf-lib-card">
            <div className="wf-lib-card-stage" title={item.name}>
              <Avatar
                name={item.name}
                avatar={item.id}
                shape={previewShape}
                palette={palette}
                colors={colors}
                size={56}
                interactive
                title={item.name}
                idPrefix={`wf-p${firstIndex + index}`}
                accessibleLabel={item.name}
              />
            </div>
            <span className="wf-docs-caption wf-lib-card-name">{item.name}</span>
            <div className="wf-lib-card-actions">
              <a href={svgHref} download className="wf-lib-mini-link" aria-label={`Download ${item.name} SVG`}>
                svg
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
