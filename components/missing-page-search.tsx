"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";

const faces = [
  ["profiles/tabby-cat", "profiles/floppy-dog"],
  ["bloom/oops", "doodles/starry-grin"],
  ["blocks/cheeky-bleb", "profiles/blue-boater"],
  ["stamps/wink", "bloom/chuckle"],
];

function Four({ gaze }: { gaze: number }) {
  return (
    <svg viewBox="0 0 220 220" fill="currentColor" aria-hidden="true">
      <path d="M114 11C128 3 158 5 168 15Q176 21 175 42L172 124C190 124 202 125 204 140C207 160 199 168 172 168L172 190C172 207 165 214 142 214C120 214 114 208 114 190L114 169L48 170C27 170 17 165 16 146C15 136 18 126 25 116L94 28Q105 15 114 11ZM115 124L119 67L73 125Z" fillRule="evenodd" />
      <g fill="white" stroke="#252324" strokeWidth="2">
        <ellipse cx="132" cy="51" rx="11" ry="16" />
        <ellipse cx="157" cy="51" rx="11" ry="16" />
      </g>
      <g fill="#252324" transform={`translate(${gaze} 0)`}>
        <ellipse cx="132" cy="54" rx="6" ry="9" />
        <ellipse cx="157" cy="54" rx="6" ry="9" />
      </g>
    </svg>
  );
}

function Mascot() {
  return (
    <svg className="wf-missing-mascot" viewBox="0 0 220 220" fill="#252324" stroke="#252324" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <g transform="rotate(-9 110 116)">
        <path fill="#ffcf42" d="M44 105C35 66 70 55 84 82L89 96L93 79C99 55 125 56 129 81L132 94L139 75C148 51 184 59 177 95L165 150C158 185 122 185 109 157C95 186 62 180 56 149Z" />
        <path fill="#ffae24" stroke="none" d="M56 133Q69 190 109 151Q147 186 166 133L162 151C155 181 123 182 109 152C94 186 62 177 56 133Z" />
        <path fill="none" stroke="#ffe884" strokeWidth="6" d="M52 94Q50 80 61 76M101 80Q103 73 109 72M149 76Q153 70 160 71" />
        <g stroke="none">
          <ellipse cx="71" cy="133" rx="10" ry="6" fill="#ff9265" />
          <ellipse cx="145" cy="133" rx="10" ry="6" fill="#ff9265" />
          <g className="wf-missing-eyes">
            <ellipse cx="84" cy="118" rx="7.5" ry="13" />
            <ellipse cx="132" cy="118" rx="7.5" ry="13" />
            <circle cx="86" cy="112" r="2.5" fill="white" />
            <circle cx="134" cy="112" r="2.5" fill="white" />
          </g>
          <ellipse cx="108" cy="137" rx="8" ry="10" />
          <path d="M103 142Q108 136 113 142Q108 148 103 142" fill="#ff8877" />
        </g>
      </g>
      <path fill="none" strokeWidth="4" d="M86 54L81 44M99 49L98 38M74 63L67 58" />
    </svg>
  );
}

function GlassFrame() {
  return (
    <svg className="wf-missing-frame" viewBox="0 0 220 220" stroke="#252324" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <g transform="rotate(-39 110 110)">
        <path d="M96 201H124V241H96Z" fill="#f4a31a" />
        <path d="M96 207L124 204V218L96 223Z" stroke="none" fill="#c77b1d" />
        <rect x="86" y="224" width="48" height="92" rx="21" fill="#fb5950" />
        <path d="M127 234Q132 241 131 258V294Q129 320 99 311Q119 310 120 289L121 248Q121 236 111 231Z" fill="#df3739" stroke="none" />
        <path d="M97 246V282M97 292V294" stroke="#ffaba0" strokeWidth="6" />
        <rect x="86" y="219" width="48" height="17" rx="7" fill="#ffcd46" />
        <path d="M94 225H107" stroke="#fff1aa" strokeWidth="4" />
      </g>
      <circle cx="110" cy="110" r="103" fill="none" strokeWidth="9" />
      <circle cx="110" cy="110" r="96" fill="none" stroke="#f7a81b" strokeWidth="17" />
      <circle cx="110" cy="107" r="96" fill="none" stroke="#ffcf42" strokeWidth="13" />
      <circle cx="110" cy="110" r="88" fill="none" strokeWidth="4.5" />
      <path d="M29 55A97 97 0 0 1 85 14M98 12L105 11" fill="none" stroke="#fff1a2" strokeWidth="5" />
      <path d="M36 95Q39 77 50 66M59 56L65 52M171 155L177 146" fill="none" stroke="white" strokeWidth="8" />
    </svg>
  );
}

export default function MissingPageSearch() {
  const lens = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; width: number; moved: boolean } | null>(null);
  const [searched, setSearched] = useState(false);
  const returnTimer = useRef<number>(undefined);
  const nextSide = useRef(-1);
  const [pair, setPair] = useState(0);
  const [found, setFound] = useState("");

  useEffect(() => () => window.clearTimeout(returnTimer.current), []);

  // The artwork moves by the inverse distance inside the lens so it stays put on the page.
  function position(x: number, y: number) {
    lens.current?.style.setProperty("--x", x + "%");
    lens.current?.style.setProperty("--y", y + "%");
  }

  function home(advance: boolean) {
    position(0, 0);
    if (advance) {
      returnTimer.current = window.setTimeout(() => setPair(i => (i + 1) % faces.length), 420);
    }
  }

  function peek(side: number) {
    setSearched(true);
    setFound(faces[pair][side < 0 ? 0 : 1].split("/")[1].replaceAll("-", " "));
    window.clearTimeout(returnTimer.current);
    position(side * 100, 0);
    nextSide.current = -side;
    // A tap visits one side at a time. Keep the pair until the second tap.
    returnTimer.current = window.setTimeout(() => home(side === 1), 1250);
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const button = event.currentTarget;
    const { width, left, top } = button.getBoundingClientRect();
    const stage = button.parentElement?.getBoundingClientRect();
    if (!stage) return;
    button.setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX - (left - stage.left - width),
      y: event.clientY - (top - stage.top),
      width,
      moved: false,
    };
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const origin = drag.current;
    if (!origin || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const x = (event.clientX - origin.x) * 100 / origin.width;
    const y = (event.clientY - origin.y) * 100 / origin.width;
    if (!origin.moved) {
      if (Math.hypot(x, y) < 3) return;
      window.clearTimeout(returnTimer.current);
      origin.moved = true;
      setSearched(true);
      event.currentTarget.dataset.dragging = "true";
    }
    position(Math.max(-100, Math.min(100, x)), Math.max(-23, Math.min(23, y)));
  }

  return (
    <div className="wf-missing-art">
      <Four gaze={4} />
      <Four gaze={-4} />
      <svg className="wf-missing-hint" data-hidden={searched} aria-hidden="true" viewBox="0 0 132 68" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path strokeWidth="2" d="M51 23C27 16 15 31 17 40C20 52 35 40 25 34C16 29 4 46 6 61M1 53L6 63L15 56" />
        <g transform="translate(58 8) rotate(7) skewX(-12)" strokeWidth="2.3">
          <path d="M10 9C6 4 0 12 2 17Q5 21 10 9L12 0Q9 13 11 18M16 7L16 18Q19 5 24 7M35 9C29 4 24 14 26 17Q29 21 35 8Q33 16 36 18M49 9C45 4 38 12 40 17Q43 20 49 8C52 32 38 32 42 25L52 17" />
          <path transform="translate(-3 25)" d="M35 6L35 17Q39 4 42 7L43 17Q48 2 50 9Q50 19 54 17M56 14C69 9 60 2 56 12C53 20 62 19 66 14" />
        </g>
      </svg>
      <button
        ref={lens}
        type="button"
        aria-label="Find a hidden avatar. Drag, tap or use the left and right arrow keys."
        className="wf-missing-lens"
        onPointerDown={start}
        onPointerMove={move}
        onLostPointerCapture={event => {
          delete event.currentTarget.dataset.dragging;
          if (drag.current?.moved) {
            nextSide.current = -1;
            home(true);
          }
        }}
        onClick={event => {
          if (!event.detail || !drag.current?.moved) peek(nextSide.current);
        }}
        onKeyDown={event => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          peek(event.key === "ArrowLeft" ? -1 : 1);
        }}
      >
        <span className="wf-missing-window" aria-hidden="true">
          <span className="wf-missing-world">
            <Mascot />
            {faces[pair].map(id => {
              const [pack, slug] = id.split("/");
              return <Image key={id} src={`/art/${pack}/still/${slug}.svg${process.env.WINKFOLD_ART_QUERY}`} alt="" width={150} height={150} loading="eager" unoptimized draggable={false} />;
            })}
          </span>
        </span>
        <GlassFrame />
      </button>
      <span role="status" className="wf-missing-result">{found && `Found the ${found} avatar.`}</span>
    </div>
  );
}
