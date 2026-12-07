import Image from "next/image";
import Link from "next/link";
import { isSponsorActive, type Sponsor } from "@/lib/title-sponsor";
import { ExternalArrow } from "./icons";
import "./sponsor-pill.css";

export type SponsorBadgeVariant = "hero" | "banner" | "compact" | "bare";

function SponsorBadgeBody({
  sponsor,
  label,
  placeholder,
  placeholderTagline,
  variant,
}: {
  sponsor?: Sponsor;
  label: string;
  placeholder: string;
  placeholderTagline?: string;
  variant: SponsorBadgeVariant;
}) {
  if (variant === "banner") {
    return (
      <>
        {sponsor ? (
          sponsor.logo && (
            <Image
              src={sponsor.logo}
              alt=""
              width={16}
              height={16}
              unoptimized={sponsor.logo.startsWith("/api/")}
              className="wf-sponsor-banner-mark"
            />
          )
        ) : (
          <span className="wf-sponsor-banner-blank" aria-hidden="true" />
        )}
        <span className="wf-sponsor-banner-copy">
          {sponsor ? (
            <span className="wf-sponsor-badge-name">{sponsor.name}</span>
          ) : (
            <span className="wf-sponsor-badge-dotted">{placeholder}</span>
          )}
          {(sponsor ? sponsor.tagline : placeholderTagline) && (
            <span className="wf-sponsor-banner-tagline">
              {sponsor ? sponsor.tagline : placeholderTagline}
            </span>
          )}
          <ExternalArrow className="wf-sponsor-badge-arrow" />
        </span>
      </>
    );
  }

  const iconSize = variant === "hero" ? 17 : 13;
  return (
    <>
      {label && <span className="wf-sponsor-badge-label">{label}</span>}
      <span className="wf-sponsor-badge-brand">
        {sponsor ? (
          <>
            {sponsor.logo && (
              <Image
                src={sponsor.logo}
                alt=""
                width={iconSize}
                height={iconSize}
                unoptimized={sponsor.logo.startsWith("/api/")}
                className="wf-sponsor-badge-mark"
              />
            )}
            <span className="wf-sponsor-badge-name">{sponsor.name}</span>
          </>
        ) : (
          <>
            <span className="wf-sponsor-badge-blank" aria-hidden="true" />
            <span className="wf-sponsor-badge-dotted">{placeholder}</span>
          </>
        )}
      </span>
      {variant !== "compact" && <ExternalArrow className="wf-sponsor-badge-arrow" />}
    </>
  );
}

export default function SponsorPill({
  sponsor,
  label = "Supported by",
  variant = "bare",
  className,
}: {
  sponsor: Sponsor;
  label?: string;
  variant?: SponsorBadgeVariant;
  className?: string;
}) {
  const classes = ["wf-sponsor-badge", `wf-sponsor-badge-${variant}`, className]
    .filter(Boolean)
    .join(" ");
  const link = (
    <a
      href={sponsor.href}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className={classes}
      title={variant === "banner" ? undefined : sponsor.tagline ? `${sponsor.name} — ${sponsor.tagline}` : sponsor.name}
      aria-label={variant === "banner" ? `Sponsored by ${sponsor.name}` : `${label ? `${label} ` : ""}${sponsor.name}`}
    >
      <SponsorBadgeBody sponsor={sponsor} label={label} placeholder="" variant={variant} />
    </a>
  );

  return variant === "banner" ? (
    <div className="wf-sponsor-block">
      <span className="wf-sponsor-block-eyebrow">{label || "Sponsor"}</span>
      {link}
    </div>
  ) : (
    link
  );
}

export function SponsorSlot({
  sponsor,
  href,
  label = "Supported by",
  placeholder = "Your brand",
  placeholderTagline,
  hint,
  variant = "bare",
  className,
}: {
  sponsor?: Sponsor | null;
  href: string;
  label?: string;
  placeholder?: string;
  placeholderTagline?: string;
  hint?: string;
  variant?: SponsorBadgeVariant;
  className?: string;
}) {
  if (isSponsorActive(sponsor)) {
    return <SponsorPill sponsor={sponsor} label={label} variant={variant} className={className} />;
  }

  const classes = ["wf-sponsor-badge", `wf-sponsor-badge-${variant}`, "wf-sponsor-badge-open", className]
    .filter(Boolean)
    .join(" ");
  const link = (
    <Link
      href={href}
      className={classes}
      title={hint ?? `${placeholder} — sponsor this spot`}
      aria-label={hint ?? `Sponsor this spot (${placeholder})`}
    >
      <SponsorBadgeBody
        label={label}
        placeholder={placeholder}
        placeholderTagline={placeholderTagline}
        variant={variant}
      />
    </Link>
  );

  return variant === "banner" ? (
    <div className="wf-sponsor-block">
      <span className="wf-sponsor-block-eyebrow">{label || "Title sponsor"}</span>
      {link}
    </div>
  ) : (
    link
  );
}
