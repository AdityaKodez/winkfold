"use client";

import { useState } from "react";
import { findSponsorPlacement, normalizeWebsiteUrl, type SponsorPlacementId } from "@/lib/sponsor-placements";
import { ExternalArrow } from "./icons";
import { PackBotanical } from "./pack-sponsor-card";
import "./sponsor-pill.css";
import "./pack-sponsor-card.css";

interface SponsorLivePreviewProps {
  placement: SponsorPlacementId;
  company: string;
  website: string;
  tagline: string;
  logoUrl: string | null;
}

function previewHost(rawWebsite: string): string {
  const normalized = normalizeWebsiteUrl(rawWebsite);
  if (normalized) {
    try {
      return new URL(normalized).hostname.replace(/^www\./, "");
    } catch {
      // fall through
    }
  }
  const trimmed = rawWebsite.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").split("/")[0];
  return trimmed || "yourcompany.com";
}

export default function SponsorLivePreview({
  placement,
  company,
  website,
  tagline,
  logoUrl,
}: SponsorLivePreviewProps) {
  const [surface, setSurface] = useState<"light" | "dark">("light");
  const info = findSponsorPlacement(placement);
  const name = company.trim() || "Your brand";
  const copy = tagline.trim() || "A short one-line tagline about what you’re building.";
  const host = previewHost(website);

  return (
    <section className="wf-checkout-preview" aria-label="Live placement preview">
      <div className="wf-checkout-preview-bar">
        <span className="wf-checkout-preview-title">
          Live preview · {placement === "title" ? "Hero & Docs banner" : `${info?.label ?? "Pack"} card`}
        </span>
        <div className="wf-checkout-surface-toggle" role="group" aria-label="Preview theme">
          <button
            type="button"
            className="wf-checkout-surface-btn"
            aria-pressed={surface === "light"}
            onClick={() => setSurface("light")}
          >
            Light
          </button>
          <button
            type="button"
            className="wf-checkout-surface-btn"
            aria-pressed={surface === "dark"}
            onClick={() => setSurface("dark")}
          >
            Dark
          </button>
        </div>
      </div>

      <div className="wf-checkout-preview-stage" data-preview-theme={surface}>
        {placement === "title" ? (
          <div className="wf-checkout-preview-stack">
            <div className="wf-checkout-preview-row">
              <span className="wf-checkout-preview-kicker">Home hero</span>
              <span className="wf-sponsor-badge wf-sponsor-badge-hero">
                <span className="wf-sponsor-badge-label">Supported by</span>
                <span className="wf-sponsor-badge-brand">
                  {logoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={logoUrl} alt="" width={17} height={17} className="wf-sponsor-badge-mark" />
                  ) : (
                    <span className="wf-sponsor-badge-blank" aria-hidden="true" />
                  )}
                  <span className="wf-sponsor-badge-name">{name}</span>
                </span>
                <ExternalArrow className="wf-sponsor-badge-arrow" />
              </span>
            </div>

            <div className="wf-checkout-preview-row">
              <span className="wf-checkout-preview-kicker">/docs &amp; /library banner</span>
              <div className="wf-sponsor-block">
                <span className="wf-sponsor-block-eyebrow">Sponsor</span>
                <span className="wf-sponsor-badge wf-sponsor-badge-banner">
                  {logoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={logoUrl} alt="" width={16} height={16} className="wf-sponsor-banner-mark" />
                  ) : (
                    <span className="wf-sponsor-banner-blank" aria-hidden="true" />
                  )}
                  <span className="wf-sponsor-banner-copy">
                    <span className="wf-sponsor-badge-name">{name}</span>
                    <span className="wf-sponsor-banner-tagline">{copy}</span>
                    <ExternalArrow className="wf-sponsor-badge-arrow" />
                  </span>
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="wf-checkout-preview-pack">
            <div className="wf-pack-card-tray">
              <span className="wf-pack-card">
                <span className="wf-pack-card-dots" aria-hidden="true" />
                <PackBotanical pack={placement} />
                <span className="wf-pack-card-body">
                  <span className="wf-pack-card-top">
                    {logoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={logoUrl} alt="" width={20} height={20} className="wf-pack-card-mark" />
                    ) : (
                      <span className="wf-sponsor-badge-blank" aria-hidden="true" />
                    )}
                    <span className="wf-pack-card-name">{name}</span>
                  </span>
                  <span className="wf-pack-card-tagline">{copy}</span>
                  <span className="wf-pack-card-link">
                    <span>{host}</span>
                    <ExternalArrow className="wf-pack-card-arrow" strokeWidth={1.5} />
                  </span>
                </span>
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
