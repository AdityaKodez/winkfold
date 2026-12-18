"use client";

import { useEffect, useRef, useState } from "react";
import GardenIllustration from "@/components/garden-illustration";
import { useReducedMotion } from "@/lib/motion";
import "./sponsor-garden-footer.css";

const street = "/sponsor-houses.svg";

const streetTrees = [
  { id: "west-cypress", x: 64, y: 78, rootX: 64 },
  { id: "west-crown", x: 120, y: 45, rootX: 100 },
  { id: "east-crown", x: 445, y: 36, rootX: 453 },
  { id: "east-cypress", x: 542, y: 82, rootX: 535 },
];

function Tenant() {
  return (
    <g transform="translate(255 98) rotate(-2)">
      <svg x="-8" y="4" width="16" height="16" viewBox="-8 -8 16 16" overflow="hidden">
        <g className="wf-tenant">
          <use href={`${street}#tenant`} />
          <g className="wf-tenant-eyes">
            <path stroke="#fff9e5" strokeWidth="5.4" d="M-2.7 1.9h.1m5.3 0h.1" />
            <path stroke="#252138" strokeWidth="2.7" d="M-1.8 3h.1m5.3 0h.1" />
          </g>
        </g>
      </svg>
      <path className="wf-tenant-hands" stroke="#ffb477" strokeWidth="1.7" d="M-6 20v.9m1.5-1.3v1m1.5-.6v.9M3 20v.9m1.5-1.3v1m1.5-.6v.9" />
      <g transform="translate(-8 4) scale(-1 1)"><use className="wf-shutter" href={`${street}#shutter`} /></g>
      <g transform="translate(8 4)"><use className="wf-shutter" href={`${street}#shutter`} /></g>
      <path className="wf-shutter-slam" stroke="#fff" strokeWidth="1.8" d="m-13 6-5-4m5 9h-6m6 5-5 4M13 6l5-4m-5 9h6m-6 5 5 4" />
    </g>
  );
}

function Landlord() {
  return (
    <g transform="translate(269 173.5) scale(1.17)">
      <g className="wf-landlord">
        <ellipse fill="#51374b" opacity=".42" rx="10" ry="1.2" />
        <g transform="translate(-2 -9)"><use className="wf-stride" href={`${street}#boot`} /></g>
        <g transform="translate(2 -9)"><use className="wf-stride wf-stride-front" href={`${street}#boot`} /></g>
        <g className="wf-landlord-body">
          <g transform="translate(3 -15)">
            <g className="wf-knocking-arm">
              <path stroke="#24263b" strokeWidth="4.4" d="M0 0Q3 4 10 0" />
              <use href={`${street}#fist`} x="10" />
            </g>
          </g>
          <use href={`${street}#landlord-coat`} />
          <g transform="translate(0 -21.6)"><use className="wf-landlord-head" href={`${street}#landlord-head`} /></g>
          <g transform="translate(-4 -15)">
            <g className="wf-posting-arm">
              <path stroke="#202238" strokeWidth="4.8" d="M0 0Q2 2 9 0" />
              <path stroke="#464f6b" strokeWidth="3.2" d="M0 0Q2 1 9 0" />
              <use href={`${street}#fist`} x="9" />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

export default function SponsorGardenFooter() {
  const button = useRef<HTMLButtonElement>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const [take, setTake] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const target = button.current;
    const audio = sound.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        audio?.pause();
        setTake(0);
      } else if (!reducedMotion && entry.intersectionRatio >= 0.9) {
        setTake((current) => current || 1);
      }
    }, { threshold: [0, 0.9] });
    observer.observe(target);
    return () => {
      observer.disconnect();
      audio?.pause();
    };
  }, [reducedMotion]);

  function replay() {
    setTake((current) => current + 1);
    const audio = sound.current;
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch((error: DOMException) => {
      if (error.name !== "AbortError") console.warn("Street sound unavailable", error);
    });
  }

  return (
    <footer aria-label="Colorful houses with tiled roofs and laundry drying in the sun">
      <button ref={button} type="button" className="wf-street" aria-label="Play the landlord scene with sound" onClick={replay}>
        <GardenIllustration source={street} viewBox="0 0 600 176" plants={streetTrees} foreground="houses" />
        <svg className="wf-street-actors" viewBox="0 0 600 176" fill="none" strokeLinecap="round" aria-hidden="true">
          {take ? (
            <g key={take}>
              <Tenant />
              <Landlord />
              <path className="wf-door-knock" stroke="#fff6c7" strokeWidth="2" d="m289 150 4-5m-2 9 6-1m-7 5 5 4" />
              <use className="wf-notice" href={`${street}#notice`} />
              <use href={`${street}#lamp`} transform="translate(231 175) scale(.91 .95)" />
            </g>
          ) : (
            <>
              <use href={`${street}#window`} color="#17647a" transform="translate(255 98) rotate(-2)" />
              <use href={`${street}#shade`} x="255" y="98" />
              <use href={`${street}#box`} transform="translate(254 119) scale(.8)" />
            </>
          )}
        </svg>
      </button>
      <audio ref={sound} src="/sounds/landlord.mp3" preload="none" />
    </footer>
  );
}
