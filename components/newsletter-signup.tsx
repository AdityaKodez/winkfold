"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode, type SubmitEvent } from "react";
import { applyPointerTracking, resetPointerTracking } from "@winkfold/avatars/interact";
import { createNewsletterForm } from "@/lib/newsletter-form";
import InteractiveAvatarZone from "./interactive-avatar-zone";
import "./newsletter-signup.css";

const submit = createNewsletterForm(
  process.env.NEXT_PUBLIC_LOOPS_FORM_URL,
  process.env.NEXT_PUBLIC_LOOPS_LIST_ID,
);
// Without Loops settings the form stays off the live site, but still renders in development.
const enabled = submit !== null || process.env.NODE_ENV === "development";
const subscribe = () => () => {};
const messages = {
  idle: "",
  pending: "",
  "check-inbox": "Check your inbox for a link to confirm your subscription.",
  throttled: "Please wait a minute before trying again.",
  error: "That didn’t go through. Check your address and try again.",
  unconfigured: "Signup isn’t connected yet. Add the Loops variables from docs/newsletter.md.",
};

export default function NewsletterSignup({ source, faces, heading: Heading = "h2" }: { source: string; faces: ReactNode; heading?: "h1" | "h2" }) {
  const [status, setStatus] = useState<keyof typeof messages>("idle");
  const id = useId();
  const root = useRef<HTMLElement>(null);
  // A submit before hydration would reload the page and lose the address.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);

  // The faces wait behind the pill until it scrolls into view.
  useEffect(() => {
    const crowd = root.current?.querySelector(".wf-signup-faces");
    if (!crowd) return;
    if (typeof IntersectionObserver === "undefined") return crowd.removeAttribute("data-waiting");
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      crowd.removeAttribute("data-waiting");
      observer.disconnect();
    }, { rootMargin: "0px 0px -18% 0px" });
    observer.observe(crowd);
    return () => observer.disconnect();
  }, []);

  if (!enabled) return null;

  const pending = status === "pending";
  const sent = status === "check-inbox";

  function look(at: { x: number; y: number } | null) {
    for (const face of root.current?.querySelectorAll<SVGSVGElement>(".wf-signup-faces svg") ?? []) {
      if (at) applyPointerTracking(face, "bauhaus", at.x, at.y);
      else resetPointerTracking(face, "bauhaus");
    }
  }

  // Email inputs don't expose the caret, so follow the end of the text.
  function watchTyping(input: HTMLInputElement) {
    const style = getComputedStyle(input);
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return;
    context.font = style.font;
    const box = input.getBoundingClientRect();
    const end = parseFloat(style.paddingLeft) + context.measureText(input.value).width;
    look({ x: box.left + Math.min(end, box.width), y: box.bottom });
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || sent) return;
    if (!submit) return setStatus("unconfigured");
    const email = String(new FormData(event.currentTarget).get("email"));
    setStatus("pending");
    setStatus(await submit(email, source));
    look(null);
  }

  return (
    <section
      ref={root}
      className="wf-signup"
      aria-labelledby={id}
      data-status={status}
      onPointerMove={event => { if (event.pointerType === "mouse") look({ x: event.clientX, y: event.clientY }); }}
      onPointerLeave={() => look(null)}
    >
      <Heading id={id}>Meet the new faces first</Heading>
      <p>Get an email when a new pack or a big update is out. Unsubscribe anytime.</p>
      <InteractiveAvatarZone>
        <div className="wf-signup-faces" data-waiting="" aria-hidden="true">
          {faces}
        </div>
      </InteractiveAvatarZone>
      <form method="post" onSubmit={handleSubmit} aria-labelledby={id} aria-busy={pending}>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          aria-label="Email address"
          aria-describedby={`${id}-status`}
          placeholder="you@example.com"
          readOnly={pending}
          onFocus={event => watchTyping(event.currentTarget)}
          onBlur={() => look(null)}
          onChange={event => {
            setStatus("idle");
            watchTyping(event.currentTarget);
          }}
        />
        <button type="submit" disabled={!ready || pending} aria-disabled={sent || undefined}>
          {sent && (
            <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path pathLength="1" d="m4 9.25 3.25 3.25L14 5.75" />
            </svg>
          )}
          {pending ? "Sending…" : sent ? "Sent" : "Subscribe"}
        </button>
      </form>
      <p className="wf-signup-status" role="status" id={`${id}-status`}>{messages[status]}</p>
    </section>
  );
}
