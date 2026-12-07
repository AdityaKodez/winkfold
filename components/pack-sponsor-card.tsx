import Image from "next/image";
import type { AvatarPack } from "@winkfold/avatars/core";
import type { Sponsor } from "@/lib/title-sponsor";
import "./pack-sponsor-card.css";

function CardArrow() {
  return (
    <svg
      className="wf-pack-card-arrow"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 8.5 8.5 3.5M4.25 3.5h4.25v4.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Hand-crafted botanical corner sprigs using the exact petal/stem vocabulary
 * from Winkfold's cottage garden & wildflowers illustrations.
 */
function PackBotanical({ pack }: { pack: AvatarPack }) {
  if (pack === "doodles") {
    return (
      <svg
        className="wf-pack-card-flora"
        viewBox="0 0 140 132"
        fill="none"
        aria-hidden="true"
      >
        <g stroke="var(--wf-flora-stem, #5d8460)" strokeWidth="2.1" strokeLinecap="round">
          <path d="M98 134c-6-22-14-44-26-66" />
          <path d="M110 134c3-24 10-46 21-68" />
          <path d="M104 134c-1-30 3-58 10-86" />
        </g>
        {/* Leaves */}
        <path
          fill="var(--wf-flora-leaf, #6f986d)"
          d="M84 96c-12-4-20-12-22-20 11 1 20 8 22 20Zm26-8c10-6 18-16 20-26-10 3-18 12-20 26Z"
        />
        {/* Nasturtium blossom */}
        <g transform="translate(72 64) rotate(-14) scale(1.05)">
          <path
            fill="#ec743b"
            d="M0 4c-11 3-18-3-16-9 2-5 9-4 15 0-4-9-1-16 5-16 6 0 8 8 4 15 6-7 15-8 17-3 2 6-6 11-14 12 9 2 12 8 8 12-5 4-11 0-15-6-1 8-5 12-10 10-5-4-2-11 6-15Z"
          />
          <path
            fill="#ffa34a"
            d="M0 3C-10 2-13-3-11-6c3-2 8 2 11 5-1-6 0-11 3-12 4 0 4 5 2 11 5-4 12-6 13-4 1 4-7 6-11 7l3 5-7-3-5 4Z"
          />
          <circle cx="2.5" cy="2.5" r="2.6" fill="#f7d072" />
        </g>
        {/* Chamomile daisies */}
        <g transform="translate(115 44) scale(1.35)">
          <g fill="#fff6dd" stroke="#b7ad91" strokeWidth=".65">
            <ellipse rx="2.7" ry="5.2" cy="-4.6" />
            <ellipse rx="2.7" ry="5.2" cy="-4.6" transform="rotate(52)" />
            <ellipse rx="2.6" ry="5" cy="-4.6" transform="rotate(103)" />
            <ellipse rx="2.8" ry="5" cy="-4.6" transform="rotate(155)" />
            <ellipse rx="2.8" ry="5.2" cy="-4.6" transform="rotate(210)" />
            <ellipse rx="2.7" ry="5.2" cy="-4.6" transform="rotate(262)" />
            <ellipse rx="2.6" ry="5.2" cy="-4.6" transform="rotate(312)" />
          </g>
          <circle r="3.4" fill="#e5ae44" />
        </g>
        <g transform="translate(128 74) rotate(16) scale(1.05)">
          <g fill="#fff6dd" stroke="#b7ad91" strokeWidth=".65">
            <ellipse rx="2.7" ry="5.2" cy="-4.6" />
            <ellipse rx="2.7" ry="5.2" cy="-4.6" transform="rotate(52)" />
            <ellipse rx="2.6" ry="5" cy="-4.6" transform="rotate(103)" />
            <ellipse rx="2.8" ry="5" cy="-4.6" transform="rotate(155)" />
            <ellipse rx="2.8" ry="5.2" cy="-4.6" transform="rotate(210)" />
            <ellipse rx="2.7" ry="5.2" cy="-4.6" transform="rotate(262)" />
            <ellipse rx="2.6" ry="5.2" cy="-4.6" transform="rotate(312)" />
          </g>
          <circle r="3.4" fill="#e5ae44" />
        </g>
      </svg>
    );
  }

  if (pack === "blocks") {
    return (
      <svg
        className="wf-pack-card-flora"
        viewBox="0 0 140 132"
        fill="none"
        aria-hidden="true"
      >
        <g stroke="var(--wf-flora-stem, #43775c)" strokeWidth="2.2" strokeLinecap="round">
          <path d="M100 135c-4-26-13-50-24-72" />
          <path d="M108 135c6-24 14-46 21-68" />
          <path d="M104 135c1-28 2-56 7-86" />
        </g>
        <path
          fill="var(--wf-flora-leaf, #3f8e68)"
          d="M88 106c-14-4-23-14-26-24 12 2 22 10 26 24Zm23-14c10-8 18-19 21-30-10 4-19 15-21 30Z"
        />
        {/* Blue star flower */}
        <g transform="translate(110 46) rotate(8) scale(0.46)">
          <path fill="#AFC7E3" d="M0 0C-23-5-41-28-43-49c22 6 42 25 43 49Z" />
          <path fill="#A6C1E0" d="M0 0c-6-25 2-50 17-64C23-40 18-17 0 0Z" />
          <path fill="#B3CAE3" d="M0 0c15-23 44-30 66-22C51-4 27 5 0 0Z" />
          <path fill="#A5BFDD" d="M0 0c22 5 42 23 45 48C21 42 5 24 0 0Z" />
          <path fill="#B7CDE6" d="M0 0c2 25-8 45-25 58C-30 36-19 13 0 0Z" />
          <path fill="#A6C2E0" d="M0 0c-19 16-42 20-62 12C-47-3-23-9 0 0Z" />
          <path fill="#FAF5E4" d="M-11-1c0-7 5-12 12-12 7 1 12 6 11 13s-7 12-13 11C-8 11-12 6-11-1Z" />
          <path fill="#293936" d="M-6-1c0-5 4-7 8-6 4 0 6 4 5 8-1 4-4 6-8 5-3-1-6-4-5-7Z" />
        </g>
        {/* Golden buttercups */}
        <g transform="translate(74 62) rotate(-18) scale(0.42)">
          <path
            fill="#FFCA16"
            d="M-2 2C-15 4-41-7-40-19c1-12 19-9 29 1 4 4 8 10 10 15-3-12-2-31 5-36 5-4 12-1 13 5 1 9-6 24-14 34 13-13 30-21 40-16 8 5 4 15-4 20-9 6-23 7-35 3 12 6 22 18 21 27-2 9-13 8-20-1C-2 23-3 11-2 5c-5 12-16 23-26 23-7 0-11-7-6-14 6-8 20-11 32-12Z"
          />
          <circle cx="0" cy="0" r="8" fill="#EDA914" />
        </g>
        <g transform="translate(126 78) rotate(16) scale(0.32)">
          <path
            fill="#FFCA16"
            d="M-2 2C-15 4-41-7-40-19c1-12 19-9 29 1 4 4 8 10 10 15-3-12-2-31 5-36 5-4 12-1 13 5 1 9-6 24-14 34 13-13 30-21 40-16 8 5 4 15-4 20-9 6-23 7-35 3 12 6 22 18 21 27-2 9-13 8-20-1C-2 23-3 11-2 5c-5 12-16 23-26 23-7 0-11-7-6-14 6-8 20-11 32-12Z"
          />
          <circle cx="0" cy="0" r="8" fill="#EDA914" />
        </g>
      </svg>
    );
  }

  if (pack === "profiles") {
    return (
      <svg
        className="wf-pack-card-flora"
        viewBox="0 0 140 132"
        fill="none"
        aria-hidden="true"
      >
        {/* Purple sage stem */}
        <g transform="translate(120 132) rotate(-10) scale(1.15)">
          <path stroke="#758960" strokeWidth="2" strokeLinecap="round" d="M0 0C0-27-4-51-1-83" />
          <path fill="#839773" d="M-1-19c-7-10-13-11-15-10 2 7 6 11 15 13Zm-1-17c5-9 12-13 15-11-1 6-7 12-15 14Z" />
          <g fill="#9885ac">
            <path d="M-2-48c-7-2-9-8-6-10 3-2 6 3 6 6 1-5 6-10 8-7 2 4-2 9-8 11Z" />
            <path d="M-3-57c-6-2-8-8-5-10 3-2 5 3 6 6 1-4 5-8 7-6 2 3-2 8-8 10Z" />
            <path d="M-2-66c-6-3-7-8-4-9 2-1 4 1 4 5 2-4 5-7 7-5 1 3-2 6-7 9Z" />
            <path d="M-2-74c-4-3-4-7-2-9 2 0 3 2 3 4 1-3 4-5 5-3 0 3-2 6-6 8Z" />
          </g>
          <path fill="#b5a4c4" d="M-1-81c-3-2-3-6-1-8 3 0 4 4 1 8Z" />
        </g>
        {/* Pink blossom stem */}
        <path
          stroke="var(--wf-flora-stem, #5d8460)"
          strokeWidth="2.1"
          strokeLinecap="round"
          d="M95 134c-4-26-10-48-18-72"
        />
        <g transform="translate(76 62) rotate(12) scale(1.15)">
          <path
            fill="#EAC0CB"
            d="M-2 1C-10 3-21-1-19-6c2-5 12-4 17 2-6-6-8-16-3-18 6-2 10 7 8 16 3-8 10-13 14-10 5 4-1 12-11 16 10-3 18 0 17 5-1 6-12 7-20 0 7 6 9 16 4 18-6 2-11-8-10-15-3 8-12 12-16 8-4-5 4-12 15-16Z"
          />
          <path
            fill="#D690A5"
            d="M-3 0c-4-1-9-4-10-7 5 0 10 4 12 7-3-6-3-12-1-14 3 4 3 10 2 14 3-5 8-9 12-9-2 4-6 8-11 10 6-1 12 1 14 4-4 1-11-1-15-3 4 4 6 9 5 13-4-3-6-8-6-12-3 4-7 7-11 7 2-4 6-7 9-9Z"
          />
          <circle cx="-1" cy="0" r="4.5" fill="#f4c85d" />
        </g>
        <g transform="translate(106 88) rotate(-14) scale(0.75)">
          <path
            fill="#EAC0CB"
            d="M-2 1C-10 3-21-1-19-6c2-5 12-4 17 2-6-6-8-16-3-18 6-2 10 7 8 16 3-8 10-13 14-10 5 4-1 12-11 16 10-3 18 0 17 5-1 6-12 7-20 0 7 6 9 16 4 18-6 2-11-8-10-15-3 8-12 12-16 8-4-5 4-12 15-16Z"
          />
          <circle cx="-1" cy="0" r="4.5" fill="#f4c85d" />
        </g>
      </svg>
    );
  }

  // Bloom: coral poppy + golden buttercup
  return (
    <svg
      className="wf-pack-card-flora"
      viewBox="0 0 140 132"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="var(--wf-flora-stem, #43775c)" strokeWidth="2.3" strokeLinecap="round">
        <path d="M98 135c2-24-5-46-10-68" />
        <path d="M110 135c6-22 14-44 18-66" />
      </g>
      <path
        fill="var(--wf-flora-leaf, #3f8e68)"
        d="M92 110c-14-6-22-16-25-26 12 3 21 12 25 26Zm19-12c11-8 18-19 20-29-10 4-18 14-20 29Z"
      />
      {/* Coral poppy */}
      <g transform="translate(88 60) rotate(-8) scale(0.95)">
        <path fill="#F5C237" d="M-20-4c-2-8 4-17 11-16 5-9 15-8 19-1 8-1 14 7 12 17L1 15Z" />
        <path fill="#FA7336" d="M3 18C-12 18-29 4-29-11c1-8 10-7 16-3C-1-7 2 6 3 18Z" />
        <path fill="#EF4933" d="M-6 15C-7 1 2-12 15-16c9-3 15 1 13 9C24 8 11 21-1 21c-4 0-5-2-5-6Z" />
        <path fill="#D94031" d="M-6 16c1-6 4-12 10-17C0 6-1 12-1 18Z" />
      </g>
      {/* Pink blossom accent */}
      <g transform="translate(125 66) rotate(14) scale(0.85)">
        <path
          fill="#EAC0CB"
          d="M-2 1C-10 3-21-1-19-6c2-5 12-4 17 2-6-6-8-16-3-18 6-2 10 7 8 16 3-8 10-13 14-10 5 4-1 12-11 16 10-3 18 0 17 5-1 6-12 7-20 0 7 6 9 16 4 18-6 2-11-8-10-15-3 8-12 12-16 8-4-5 4-12 15-16Z"
        />
        <circle cx="-1" cy="0" r="4" fill="#e5ae44" />
      </g>
    </svg>
  );
}

function displayHost(href: string) {
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return href;
  }
}

export default function PackSponsorCard({
  pack,
  packLabel,
  sponsor,
}: {
  pack: AvatarPack;
  packLabel: string;
  sponsor: Sponsor;
}) {
  return (
    <li className="wf-pack-card-item">
      <a
        href={sponsor.href}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className="wf-pack-card-tray"
        aria-label={`${packLabel} sponsored by ${sponsor.name}`}
      >
        <span className="wf-pack-card">
          <span className="wf-pack-card-dots" aria-hidden="true" />
          <PackBotanical pack={pack} />
          <span className="wf-pack-card-body">
            <span className="wf-pack-card-top">
              {sponsor.logo && (
                <Image
                  src={sponsor.logo}
                  alt=""
                  width={20}
                  height={20}
                  unoptimized={sponsor.logo.startsWith("/api/")}
                  className="wf-pack-card-mark"
                />
              )}
              <span className="wf-pack-card-name">{sponsor.name}</span>
            </span>

            {sponsor.tagline && (
              <span className="wf-pack-card-tagline">{sponsor.tagline}</span>
            )}

            <span className="wf-pack-card-link">
              <span>{displayHost(sponsor.href)}</span>
              <CardArrow />
            </span>
          </span>
        </span>
      </a>
    </li>
  );
}
