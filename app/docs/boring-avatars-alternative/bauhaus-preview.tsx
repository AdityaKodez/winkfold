"use client";

import { useEffect, useRef, useState } from "react";
import InteractiveAvatarZone from "@/components/interactive-avatar-zone";
import { renderBauhausPreview } from "@/app/docs/boring-avatars-alternative/bauhaus-preview-markup";

const previewId = "wf-migration-bauhaus-preview";
const previewUrl = "/docs/boring-avatars-alternative/bauhaus-preview-content";

function attachPreview(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>("[data-wf-track]");
  const trigger = root.querySelector<HTMLButtonElement>("[data-wf-overflow-btn]");
  const tip = root.querySelector<HTMLElement>("[data-wf-tooltip]");
  const extraMembers = root.querySelector("template");
  const tipText = tip?.firstElementChild;
  const group = tip?.parentElement;
  if (!track || !trigger || !tip || !tipText || !group || !extraMembers) return;

  const moreLabel = trigger.getAttribute("aria-label") ?? "";
  const events = new AbortController();
  const options = { signal: events.signal };
  let transition = 0;

  const hideName = () => tip.removeAttribute("data-show");
  const showName = (face: SVGSVGElement) => {
    const label = face.getAttribute("aria-label");
    if (!label) return;
    const { left, width } = face.getBoundingClientRect();
    const center = left + width / 2;
    tipText.textContent = label;
    const inset = tip.offsetWidth / 2 + 8;
    const clamped = Math.max(inset, Math.min(center, root.ownerDocument.documentElement.clientWidth - inset));
    tip.style.left = `${clamped - group.getBoundingClientRect().left}px`;
    tip.style.setProperty("--wf-tip", `calc(50% + ${center - clamped}px)`);
    tip.setAttribute("data-show", "");
  };

  const updateTrigger = (open: boolean) => {
    trigger.setAttribute("aria-expanded", String(open));
    trigger.setAttribute("aria-label", open ? "Show fewer members" : moreLabel);
  };

  const expanded = () => trigger.getAttribute("aria-expanded") === "true";
  const extras = () => track.querySelectorAll<HTMLElement>("[data-wf-extra]");

  const close = () => {
    const closing = ++transition;
    const members = extras();
    track.setAttribute("data-wf-closing", "");
    updateTrigger(false);
    for (const member of members) member.inert = true;
    const animations = members[0]?.getAnimations?.() ?? [];
    void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (closing !== transition) return;
      for (const member of members) member.remove();
      track.removeAttribute("data-wf-closing");
      track.setAttribute("data-wf-slide", "");
    });
  };

  trigger.disabled = false;
  trigger.addEventListener("click", event => {
    hideName();
    if (expanded()) {
      close();
      return;
    }
    transition++;
    track.removeAttribute("data-wf-closing");
    track.setAttribute("data-wf-slide", event.detail === 0 ? "instant" : "");
    const members = extras();
    if (members.length) {
      for (const member of members) member.inert = false;
    } else {
      track.append(extraMembers.content.cloneNode(true));
    }
    updateTrigger(true);
    if (event.detail === 0) track.querySelector<SVGSVGElement>("[data-wf-extra] > svg")?.focus();
  }, options);

  function faceAt(target: EventTarget | null) {
    if (!(target instanceof Element)) return null;
    const face = target.closest("[data-wf-member]")?.firstElementChild;
    return face instanceof SVGSVGElement ? face : null;
  }

  track.addEventListener("pointerover", event => {
    const face = faceAt(event.target);
    if (face && event.pointerType !== "touch" && face !== faceAt(event.relatedTarget)) showName(face);
  }, options);
  track.addEventListener("pointerout", event => {
    if (faceAt(event.target) !== faceAt(event.relatedTarget)) hideName();
  }, options);
  track.addEventListener("focusin", event => {
    const face = faceAt(event.target);
    if (face?.matches(":focus-visible")) showName(face);
  }, options);
  track.addEventListener("focusout", hideName, options);
  track.addEventListener("scroll", hideName, options);
  root.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.key !== "Escape") return;
    hideName();
    if (expanded()) {
      event.stopPropagation();
      trigger.focus();
      close();
    }
  }, options);
  return () => { transition++; events.abort(); };
}

export default function BauhausPreview() {
  const root = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(() => renderBauhausPreview?.() ??
    (typeof document === "undefined" ? null : document.getElementById(previewId)?.innerHTML ?? null));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (html !== null) return;
    const controller = new AbortController();
    void fetch(previewUrl, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Unable to load Bauhaus preview");
        const markup: unknown = await response.json();
        if (typeof markup !== "string") throw new Error("Invalid Bauhaus preview");
        if (!controller.signal.aborted) setHtml(markup);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [html]);

  useEffect(() => {
    if (html !== null && root.current) return attachPreview(root.current);
  }, [html]);

  return (
    <InteractiveAvatarZone matchAvatarBehavior selector="svg[data-wf-id]">
      <div
        id={previewId}
        ref={root}
        style={{ minWidth: 0, minHeight: 42 }}
        dangerouslySetInnerHTML={html === null ? undefined : { __html: html }}
      />
      {failed && <span role="status">Couldn’t load the avatar group.</span>}
    </InteractiveAvatarZone>
  );
}
