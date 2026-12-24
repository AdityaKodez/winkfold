"use client";

import { useState } from "react";
import IntentLink from "@/components/intent-link";
import { REDUCED_MOTION_QUERY } from "@/lib/motion";
import "./page-curl.css";

const BLOOM_FACES = [
  { slug: "wink", name: "Wink" },
  { slug: "giddy", name: "Giddy" },
  { slug: "chuckle", name: "Chuckle" },
] as const;

// Flat dog-ear geometry in a 0..400 box (page corner at 400,400).
// CREASE: the diagonal fold line from the top edge to the left edge of the box.
// FLAP: the corner reflected across the crease, lying flat on the hero side (tip at 0,0).
const CREASE = "M 400 0 L 0 400";
const FLAP = "M 400 0 L 0 0 L 0 400 Z";

export default function PageCurl() {
  const [peeled, setPeeled] = useState(false);
  const artQuery = process.env.WINKFOLD_ART_QUERY ?? "";

  return (
    <aside
      className="wf-page-curl"
      data-peeled={peeled ? "true" : undefined}
      aria-label="Peek inside the avatar library"
      onMouseEnter={() => setPeeled(true)}
      onMouseLeave={() => setPeeled(false)}
    >
      {/* Deep botanical navy backstage revealed behind the folded corner */}
      <div className="wf-curl-stage">
        <svg className="wf-curl-botanicals" viewBox="0 0 260 260" fill="none" aria-hidden="true">
          <path d="M150 262 C176 214 196 176 214 132" stroke="#3B7D5A" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M96 258 C140 236 176 214 206 184" stroke="#2E6549" strokeWidth="2.2" strokeLinecap="round" />
          <g opacity="0.9">
            <path d="M214 132 C202 110 210 86 225 86 C240 86 240 112 224 132 Z" fill="#F07C2E" />
            <path d="M223 135 C241 114 262 112 262 126 C262 140 244 150 225 142 Z" fill="#F7B733" />
            <path d="M211 140 C190 126 170 132 170 146 C170 160 194 162 213 148 Z" fill="#7D64C9" />
            <path d="M220 146 C234 166 250 182 238 192 C226 200 212 178 214 150 Z" fill="#E35D3B" />
            <path d="M212 146 C195 164 182 180 194 190 C206 198 220 178 218 150 Z" fill="#9E7EE6" />
            <circle cx="218" cy="140" r="10.5" fill="#FFE680" stroke="#D96B1F" strokeWidth="2" />
          </g>
          <path d="M150 226 C130 214 116 220 112 232 C128 238 144 235 150 226 Z" fill="#3B875B" />
          <path d="M186 196 C172 182 160 186 158 198 C170 206 182 204 186 196 Z" fill="#2E6B4A" />
        </svg>

        <div className="wf-curl-avatars" aria-hidden="true">
          {BLOOM_FACES.map((face, idx) => (
            <picture key={face.slug} className={`wf-curl-avatar wf-curl-avatar-${idx + 1}`}>
              <source media={REDUCED_MOTION_QUERY} srcSet={`/art/bloom/still/${face.slug}.svg${artQuery}`} />
              <img src={`/art/bloom/animated/${face.slug}.svg${artQuery}`} alt="" draggable={false} />
            </picture>
          ))}
        </div>

        <div className="wf-curl-copy">
          <span className="wf-curl-caption" aria-hidden="true">163 avatars inside</span>
          <IntentLink
            href="/library"
            className="wf-page-curl-link"
            onFocus={() => setPeeled(true)}
            onBlur={() => setPeeled(false)}
          >
            <span>Go on, open it</span>
            <span className="wf-curl-arrow" aria-hidden="true">→</span>
          </IntentLink>
        </div>
      </div>

      {/* Flat-folded paper corner: ivory underside flap folded back over the diagonal crease */}
      <svg className="wf-curl-flap" viewBox="-60 -60 460 460" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="wf-curl-paper" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="200">
            <stop offset="0%" stopColor="#f4f1e8" />
            <stop offset="55%" stopColor="#fbfaf5" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
          <linearGradient id="wf-curl-paper-dark" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="200">
            <stop offset="0%" stopColor="#f1eef6" />
            <stop offset="55%" stopColor="#faf9fc" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
          <filter id="wf-curl-soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <filter id="wf-curl-softer" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <clipPath id="wf-curl-navy-clip">
            <path d={`${CREASE} L 400 400 Z`} />
          </clipPath>
          <clipPath id="wf-curl-hero-clip">
            <path d="M 0 0 L 400 0 L 0 400 Z" />
          </clipPath>
        </defs>

        {/* Soft diffused drop shadow of the flap onto the hero canvas (outside the flap's free edges) */}
        <g clipPath="url(#wf-curl-hero-clip)">
          <path d={FLAP} fill="rgb(58 44 12 / 0.20)" filter="url(#wf-curl-soft)" transform="translate(-7 -7)" />
          <path d={FLAP} fill="rgb(58 44 12 / 0.12)" filter="url(#wf-curl-softer)" transform="translate(-2 -2)" />
        </g>

        {/* Folded paper underside */}
        <path className="wf-curl-paper-shape" d={FLAP} fill="url(#wf-curl-paper)" />
        {/* Hairline fold edge so the flat flap stays crisp against the hero */}
        <path d="M 400 0 L 0 0 L 0 400" stroke="rgb(120 104 64 / 0.16)" strokeWidth="1" />

        {/* Subtle cast shadow of the folded corner along the crease onto the navy backstage */}
        <g clipPath="url(#wf-curl-navy-clip)">
          <path d={CREASE} stroke="rgb(4 9 18 / 0.42)" strokeWidth="18" filter="url(#wf-curl-soft)" transform="translate(4 4)" />
          <path d={CREASE} stroke="rgb(4 9 18 / 0.30)" strokeWidth="3" filter="url(#wf-curl-softer)" transform="translate(1 1)" />
        </g>
      </svg>
    </aside>
  );
}
