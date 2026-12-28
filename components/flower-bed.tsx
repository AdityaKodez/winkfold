"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/motion";
import type { BedInput, BedLabel, SpeciesId } from "@/lib/flower-bed-engine";
import "./flower-bed.css";

/** A full-width strip of flowers that ends a page. */
export default function FlowerBed({ species }: { species: SpeciesId }) {
  const reducedMotion = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = root.current;
    const tag = label.current;
    if (!host || !tag) return;

    // A canvas can only be handed to a worker once, so every run gets its own.
    let surface = document.createElement("canvas");
    host.prepend(surface);
    let worker: Worker | undefined;
    let send: ((input: BedInput) => void) | undefined;
    let visible = false;
    let disposed = false;

    function show(flower: BedLabel) {
      tag!.hidden = !flower;
      if (!flower) return;
      tag!.children[0].textContent = flower.name;
      tag!.children[1].textContent = `${flower.count} planted`;
      tag!.style.transform = `translate(${flower.x.toFixed(1)}px, ${flower.y.toFixed(1)}px) translate(-50%, -100%)`;
    }

    function resize() {
      const { width, height } = host!.getBoundingClientRect();
      if (width && height) send?.({ type: "size", width, height, ratio: Math.min(2, window.devicePixelRatio || 1) });
    }

    function connect(input: (input: BedInput) => void) {
      send = input;
      resize();
      send({ type: "visible", value: visible });
    }

    function drawHere() {
      void import("@/lib/flower-bed-engine").then(({ createBed }) => {
        if (!disposed) connect(createBed(surface, species, reducedMotion, show));
      });
    }

    // The worker can be blocked or fail to load or run. A transferred canvas can't be taken back, so draw on a new one.
    function abandonWorker() {
      worker?.terminate();
      worker = undefined;
      send = undefined;
      const fresh = document.createElement("canvas");
      surface.replaceWith(fresh);
      surface = fresh;
      show(null);
      drawHere();
    }

    function start() {
      if (!("transferControlToOffscreen" in surface)) return drawHere();
      try {
        const thread = new Worker(new URL("../lib/flower-bed-thread.ts", import.meta.url), { type: "module" });
        worker = thread;
        thread.onerror = abandonWorker;
        const canvas = surface.transferControlToOffscreen();
        thread.onmessage = ({ data }: MessageEvent<BedLabel>) => show(data);
        thread.postMessage({ canvas, species, reducedMotion }, [canvas]);
        connect((input) => thread.postMessage(input));
      } catch {
        abandonWorker();
      }
    }

    const local = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    function onMove(event: PointerEvent) {
      if (event.pointerType === "mouse") send?.({ type: "point", at: local(event) });
    }
    function onLeave() {
      send?.({ type: "point", at: null });
    }
    function onDown(event: PointerEvent) {
      if (event.button === 0) send?.({ type: "poke", at: local(event) });
    }

    // Paint the sprites shortly before the bed scrolls into view.
    const nearby = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      nearby.disconnect();
      start();
    }, { rootMargin: "900px 0px" });
    const watching = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      send?.({ type: "visible", value: visible });
    }, { threshold: 0.12 });
    const resized = new ResizeObserver(resize);
    nearby.observe(host);
    watching.observe(host);
    resized.observe(host);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerdown", onDown);
    return () => {
      disposed = true;
      send?.({ type: "visible", value: false });
      worker?.terminate();
      surface.remove();
      tag.hidden = true;
      nearby.disconnect();
      watching.disconnect();
      resized.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerdown", onDown);
    };
  }, [species, reducedMotion]);

  return (
    <div ref={root} className="wf-flower-bed" aria-hidden="true">
      <div ref={label} className="wf-flower-label" hidden><strong /><span /></div>
    </div>
  );
}
