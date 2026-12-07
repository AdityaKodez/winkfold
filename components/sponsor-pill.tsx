import Image from "next/image";
import Link from "next/link";
import { isSponsorActive, type Sponsor } from "@/lib/title-sponsor";
import "./sponsor-pill.css";

export type SponsorBadgeVariant = "hero" | "banner" | "pill" | "inline" | "compact" | "bare";

interface SponsorPillProps {
  sponsor: Sponsor;
  label?: string;
  variant?: SponsorBadgeVariant;
  className?: string;
}

export default function SponsorPill({
  sponsor,
  label = "Supported by",
  variant = "pill",
  className,
}: SponsorPillProps) {
  const classes = ["wf-sponsor-badge", `wf-sponsor-badge-${variant}`, className]
    .filter(Boolean)
    .join(" ");

  if (variant === "banner") {
    return (
      <a
        href={sponsor.href}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className={classes}
        title={sponsor.tagline ? `${sponsor.name} — ${sponsor.tagline}` : sponsor.name}
        aria-label={`Sponsored by ${sponsor.name}`}
      >
        <span className="wf-sponsor-banner-main">
          {sponsor.logo && (
            <Image
              src={sponsor.logo}
              alt=""
              width={22}
              height={22}
              className="wf-sponsor-banner-mark"
            />
          )}
          <span className="wf-sponsor-banner-copy">
            <span className="wf-sponsor-badge-name">{sponsor.name}</span>
            {sponsor.tagline && (
              <>
                <span className="wf-sponsor-banner-dot" aria-hidden="true">·</span>
                <span className="wf-sponsor-banner-tagline">{sponsor.tagline}</span>
              </>
            )}
          </span>
        </span>
        <span className="wf-sponsor-banner-tag">
          <span>{label || "Sponsored"}</span>
          <span className="wf-sponsor-badge-arrow" aria-hidden="true">↗</span>
        </span>
      </a>
    );
  }

  const iconSize = variant === "compact" || variant === "bare" ? 13 : variant === "inline" ? 14 : 16;
  const showDivider = Boolean(label) && variant !== "compact" && variant !== "bare";

  return (
    <a
      href={sponsor.href}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className={classes}
      title={sponsor.tagline ? `${sponsor.name} — ${sponsor.tagline}` : sponsor.name}
      aria-label={`${label ? `${label} ` : ""}${sponsor.name}`}
    >
      {label && <span className="wf-sponsor-badge-label">{label}</span>}
      {showDivider && <span className="wf-sponsor-badge-sep" aria-hidden="true" />}
      <span className="wf-sponsor-badge-brand">
        {sponsor.logo && (
          <Image
            src={sponsor.logo}
            alt=""
            width={iconSize}
            height={iconSize}
            className="wf-sponsor-badge-mark"
          />
        )}
        <span className="wf-sponsor-badge-name">{sponsor.name}</span>
        {variant === "inline" && sponsor.tagline && (
          <span className="wf-sponsor-inline-tagline">— {sponsor.tagline}</span>
        )}
      </span>
      {variant !== "compact" && (
        <span className="wf-sponsor-badge-arrow" aria-hidden="true">
          ↗
        </span>
      )}
    </a>
  );
}

interface SponsorSlotProps {
  sponsor?: Sponsor | null;
  href: string;
  label?: string;
  placeholder?: string;
  placeholderTagline?: string;
  hint?: string;
  variant?: SponsorBadgeVariant;
  className?: string;
}

export function SponsorSlot({
  sponsor,
  href,
  label = "Supported by",
  placeholder = "Your brand",
  placeholderTagline,
  hint,
  variant = "pill",
  className,
}: SponsorSlotProps) {
  if (isSponsorActive(sponsor)) {
    return (
      <SponsorPill
        sponsor={sponsor}
        label={label}
        variant={variant}
        className={className}
      />
    );
  }

  const classes = [
    "wf-sponsor-badge",
    `wf-sponsor-badge-${variant}`,
    "wf-sponsor-badge-open",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (variant === "banner") {
    return (
      <Link
        href={href}
        className={classes}
        title={hint ?? `${placeholder} — sponsor this spot`}
        aria-label={hint ?? `Sponsor this spot (${placeholder})`}
      >
        <span className="wf-sponsor-banner-main">
          <span className="wf-sponsor-banner-blank" aria-hidden="true" />
          <span className="wf-sponsor-banner-copy">
            <span className="wf-sponsor-badge-dotted">{placeholder}</span>
            {placeholderTagline && (
              <>
                <span className="wf-sponsor-banner-dot" aria-hidden="true">·</span>
                <span className="wf-sponsor-banner-tagline">{placeholderTagline}</span>
              </>
            )}
          </span>
        </span>
        <span className="wf-sponsor-banner-tag">
          <span>{label || "Title sponsor"}</span>
          <span className="wf-sponsor-badge-arrow" aria-hidden="true">↗</span>
        </span>
      </Link>
    );
  }

  const showDivider = Boolean(label) && variant !== "compact" && variant !== "bare";

  return (
    <Link
      href={href}
      className={classes}
      title={hint ?? `${placeholder} — sponsor this spot`}
      aria-label={hint ?? `Sponsor this spot (${placeholder})`}
    >
      {label && <span className="wf-sponsor-badge-label">{label}</span>}
      {showDivider && <span className="wf-sponsor-badge-sep" aria-hidden="true" />}
      <span className="wf-sponsor-badge-brand">
        <span className="wf-sponsor-badge-blank" aria-hidden="true" />
        <span className="wf-sponsor-badge-dotted">{placeholder}</span>
      </span>
      {variant !== "compact" && (
        <span className="wf-sponsor-badge-arrow" aria-hidden="true">
          ↗
        </span>
      )}
    </Link>
  );
}
