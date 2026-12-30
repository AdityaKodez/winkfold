import type { AvatarShape } from "@winkfold/avatars/art";
import type { createGridAvatar } from "./grid-avatar";
import { paletteColors, type PaletteSelection } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";
import { ExternalArrow } from "./icons";
import SponsorLogo from "./sponsor-logo";
import "./pack-sponsor-card.css";

type GridAvatarComponent = ReturnType<typeof createGridAvatar>;

export default function PackSponsorCard({
  packLabel,
  sponsor,
  items,
  palette,
  Avatar,
  previewShape = "auto",
  staticLogo = false,
}: {
  packLabel: string;
  sponsor: Sponsor;
  items: readonly { id: string; name: string }[];
  palette: PaletteSelection;
  Avatar: GridAvatarComponent;
  previewShape?: AvatarShape;
  staticLogo?: boolean;
}) {
  const colors = paletteColors(palette);
  return (
    <li className="wf-pack-card-item">
      <a
        href={sponsor.href}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className="wf-pack-card"
        aria-label={`${packLabel} sponsor: ${sponsor.name}`}
      >
        <span className="wf-pack-card-body">
          <span className="wf-pack-card-label">Sponsor</span>
          <span className="wf-pack-card-top">
            {sponsor.logo && (staticLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sponsor.logo} alt="" width={20} height={20} loading="lazy" decoding="async" className="wf-pack-card-mark" style={{ color: "transparent" }} />
            ) : (
              <SponsorLogo src={sponsor.logo} size={20} className="wf-pack-card-mark" />
            ))}
            <span className="wf-pack-card-name">{sponsor.name}</span>
            <ExternalArrow className="wf-pack-card-arrow" />
          </span>
          {sponsor.tagline && <span className="wf-pack-card-tagline">{sponsor.tagline}</span>}
        </span>
        <span className="wf-pack-card-bed" aria-hidden="true">
          {/* The last avatars, so the bed doesn't repeat the row right below it. */}
          {items.slice(-3).map((item) => (
            <span key={item.id} className="wf-pack-card-sprout">
              <Avatar
                avatar={item.id}
                name={item.name}
                shape={previewShape}
                palette={palette}
                colors={colors}
                size={56}
                idPrefix={`wf-bed-${item.id.replace("/", "-")}`}
              />
            </span>
          ))}
        </span>
      </a>
    </li>
  );
}
