"use client";

import { useEffect, useRef, useState } from "react";
import type { AvatarPack } from "@winkfold/avatars/core";
import { LIBRARY_PACKS, type PackMeta } from "@/lib/avatar-packs";
import { hasSponsorProduct, packPlacements, packPrice } from "@/lib/sponsor-placements";
import { isSponsorActive, type Sponsor } from "@/lib/title-sponsor";
import IntentLink from "./intent-link";
import { ExternalArrow } from "./icons";
import SponsorPill from "./sponsor-pill";
import "./pack-sponsor-strip.css";

export default function PackSponsorStrip({ activePack, packSponsors, paused = false, compact = false }: {
  activePack?: PackMeta;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
  paused?: boolean;
  compact?: boolean;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const booked = LIBRARY_PACKS.filter((pack) => isSponsorActive(packSponsors[pack.id]));
  const rotation = booked.length ? booked : packPlacements;
  const pack = activePack ?? rotation[index % rotation.length];

  useEffect(() => {
    if (activePack || paused || rotation.length < 2) return;
    const timer = window.setInterval(() => {
      if (document.hidden || stripRef.current?.matches(":hover, :focus-within, :active")) return;
      setIndex((current) => (current + 1) % rotation.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [activePack, paused, rotation.length]);

  if (!pack || (!hasSponsorProduct(pack.id) && !isSponsorActive(packSponsors[pack.id]))) return null;
  return (
    <div ref={stripRef} className="wf-pack-sponsor-strip">
      <PackSponsor key={pack.id} compact={compact} pack={pack} sponsor={packSponsors[pack.id]} />
    </div>
  );
}

function PackSponsor({ pack, sponsor, compact }: { pack: PackMeta; sponsor?: Sponsor; compact: boolean }) {
  if (isSponsorActive(sponsor)) {
    return (
      <SponsorPill
        className="wf-pack-sponsor-link"
        sponsor={sponsor}
        label={compact ? `${pack.label} sponsor` : `${pack.label} sponsored by`}
        variant="hero"
      />
    );
  }
  return (
    <IntentLink className="wf-pack-sponsor-link" href={`/sponsor/checkout/${pack.id}`}>
      <svg className="wf-pack-sponsor-heart" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#ff637f" d="M12 22C10 21 1 15 1 8.5 1 2 8.5.5 12 6 15.5.5 23 2 23 8.5 23 15 14 21 12 22Z" />
        <path d="M8 9.5v2m8-2-2.5 1.3 2.5 1M10 14q2 2 4 0" fill="none" stroke="#252324" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <strong>Sponsor {pack.label}</strong>
      {!compact && <span>{packPrice} / month</span>}
      <ExternalArrow className="wf-pack-sponsor-arrow" strokeWidth={1.25} />
    </IntentLink>
  );
}
