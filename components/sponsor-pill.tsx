import Image from "next/image";
import Link from "next/link";
import { isSponsorActive, type Sponsor } from "@/lib/title-sponsor";
import "./sponsor-pill.css";

export type SponsorBadgeVariant = "hero" | "banner" | "inline" | "compact" | "bare";

function ExternalArrow() {
  return (
    <svg
      className="wf-sponsor-badge-arrow"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 8.5 8.5 3.5M4.25 3.5h4.25v4.25"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface SponsorPillProps {
  sponsor: Sponsor;
  label?: string;
  variant?: SponsorBadgeVariant;
  className?: string;
}

export default function SponsorPill({
  sponsor,
  label = "Supported by",
  variant = "inline",
  className,
}: SponsorPillProps) {
  const classes = ["wf-sponsor-badge", `wf-sponsor-badge-${variant}`, className]
    .filter(Boolean)
    .join(" ");

  if (variant === "hero") {
    return (
      <a
        href={sponsor.href}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className={classes}
        title={sponsor.tagline ? `${sponsor.name} — ${sponsor.tagline}` : sponsor.name}
        aria-label={`${label} ${sponsor.name}`}
      >
        {label && <span className="wf-sponsor-badge-label">{label}</span>}
        <span className="wf-sponsor-badge-brand">
          {sponsor.logo && (
            <Image
              src={sponsor.logo}
              alt=""
              width={17}
              height={17}
              unoptimized={sponsor.logo.startsWith("/api/")}
              className="wf-sponsor-badge-mark"
            />
          )}
          <span className="wf-sponsor-badge-name">{sponsor.name}</span>
        </span>
        <ExternalArrow />
      </a>
    );
  }

  if (variant === "banner") {
    return (
      <div className="wf-sponsor-block">
        <span className="wf-sponsor-block-eyebrow">{label || "Sponsor"}</span>
        <a
          href={sponsor.href}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className={classes}
          aria-label={`Sponsored by ${sponsor.name}`}
        >
          {sponsor.logo && (
            <Image
              src={sponsor.logo}
              alt=""
              width={16}
              height={16}
              unoptimized={sponsor.logo.startsWith("/api/")}
              className="wf-sponsor-banner-mark"
            />
          )}
          <span className="wf-sponsor-banner-copy">
            <span className="wf-sponsor-badge-name">{sponsor.name}</span>
            {sponsor.tagline && (
              <span className="wf-sponsor-banner-tagline">{sponsor.tagline}</span>
            )}
            <ExternalArrow />
          </span>
        </a>
      </div>
    );
  }

  const iconSize = variant === "compact" || variant === "bare" ? 13 : 14;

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
      <span className="wf-sponsor-badge-brand">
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
        {variant === "inline" && sponsor.tagline && (
          <span className="wf-sponsor-inline-tagline">— {sponsor.tagline}</span>
        )}
      </span>
      {variant !== "compact" && <ExternalArrow />}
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
  variant = "inline",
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

  if (variant === "hero") {
    return (
      <Link
        href={href}
        className={classes}
        title={hint ?? `${placeholder} — sponsor this spot`}
        aria-label={hint ?? `Sponsor this spot (${placeholder})`}
      >
        {label && <span className="wf-sponsor-badge-label">{label}</span>}
        <span className="wf-sponsor-badge-brand">
          <span className="wf-sponsor-badge-blank" aria-hidden="true" />
          <span className="wf-sponsor-badge-dotted">{placeholder}</span>
        </span>
        <ExternalArrow />
      </Link>
    );
  }

  if (variant === "banner") {
    return (
      <div className="wf-sponsor-block">
        <span className="wf-sponsor-block-eyebrow">{label || "Title sponsor"}</span>
        <Link
          href={href}
          className={classes}
          title={hint ?? `${placeholder} — sponsor this spot`}
          aria-label={hint ?? `Sponsor this spot (${placeholder})`}
        >
          <span className="wf-sponsor-banner-blank" aria-hidden="true" />
          <span className="wf-sponsor-banner-copy">
            <span className="wf-sponsor-badge-dotted">{placeholder}</span>
            {placeholderTagline && (
              <span className="wf-sponsor-banner-tagline">{placeholderTagline}</span>
            )}
            <ExternalArrow />
          </span>
        </Link>
      </div>
    );
  }

  return (
    <Link
      href={href}
      className={classes}
      title={hint ?? `${placeholder} — sponsor this spot`}
      aria-label={hint ?? `Sponsor this spot (${placeholder})`}
    >
      {label && <span className="wf-sponsor-badge-label">{label}</span>}
      <span className="wf-sponsor-badge-brand">
        <span className="wf-sponsor-badge-blank" aria-hidden="true" />
        <span className="wf-sponsor-badge-dotted">{placeholder}</span>
      </span>
      {variant !== "compact" && <ExternalArrow />}
    </Link>
  );
}
