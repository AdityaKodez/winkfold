import Image from "next/image";
import Link from "next/link";
import type { Sponsor } from "@/lib/title-sponsor";
import "./sponsor-pill.css";

export type SponsorBadgeVariant = "hero" | "pill" | "inline" | "compact" | "bare";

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
  const iconSize = variant === "compact" || variant === "bare" ? 13 : variant === "inline" ? 14 : 16;
  const showDivider = Boolean(label) && variant !== "compact" && variant !== "bare";
  const classes = ["wf-sponsor-badge", `wf-sponsor-badge-${variant}`, className]
    .filter(Boolean)
    .join(" ");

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
  hint?: string;
  variant?: SponsorBadgeVariant;
  className?: string;
}

export function SponsorSlot({
  sponsor,
  href,
  label = "Supported by",
  placeholder = "Your brand",
  hint,
  variant = "pill",
  className,
}: SponsorSlotProps) {
  if (sponsor) {
    return (
      <SponsorPill
        sponsor={sponsor}
        label={label}
        variant={variant}
        className={className}
      />
    );
  }

  const showDivider = Boolean(label) && variant !== "compact" && variant !== "bare";
  const classes = [
    "wf-sponsor-badge",
    `wf-sponsor-badge-${variant}`,
    "wf-sponsor-badge-open",
    className,
  ]
    .filter(Boolean)
    .join(" ");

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
