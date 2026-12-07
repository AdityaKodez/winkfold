"use client";

import { useRef, useState, type FormEvent } from "react";
import type { SponsorPlacementId } from "@/lib/sponsor-placements";

export default function SponsorForm({ placement }: { placement: SponsorPlacementId }) {
  const attemptRef = useRef<string>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = new FormData(event.currentTarget);
    const storageKey = `winkfold-sponsor-${placement}`;
    let attempt = attemptRef.current ?? crypto.randomUUID();
    try {
      attempt = sessionStorage.getItem(storageKey) ?? attempt;
      sessionStorage.setItem(storageKey, attempt);
    } catch {
      // The in-memory value also supports retrying on this page.
    }
    attemptRef.current = attempt;
    form.set("placement", placement);
    form.set("attempt", attempt);

    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/sponsor-checkout", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(25000),
      });
      const body = await response.json();
      if (response.ok && typeof body.checkoutUrl === "string") {
        window.location.assign(body.checkoutUrl);
        return;
      }
      setError(typeof body.error === "string" ? body.error : "Checkout could not start. Please try again.");
    } catch {
      setError("Checkout could not start. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form method="post" encType="multipart/form-data" onSubmit={submit} className="wf-checkout-form" aria-label="Sponsor checkout">
      <fieldset disabled={busy}>
        <legend>Company details</legend>
        <label>
          Company
          <input name="company" autoComplete="organization" placeholder="Your company name" maxLength={100} required />
        </label>
        <label>
          Website
          <input name="website" inputMode="url" autoComplete="url" placeholder="yourcompany.com" maxLength={480} required />
        </label>
        <label>
          Tagline
          <input name="tagline" placeholder="What does your company do?" maxLength={120} required />
        </label>
        <label>
          Mark / logo <span className="wf-checkout-optional">(optional)</span>
          <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" aria-describedby="sponsor-logo-note" />
        </label>
        <p id="sponsor-logo-note">Square icon or mark works best — PNG, JPEG, or WebP up to 512 KB (shown alongside your company name).</p>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Contact details</legend>
        <label>
          Your name
          <input name="name" autoComplete="name" placeholder="Your full name" maxLength={100} required />
        </label>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" placeholder="you@yourcompany.com" maxLength={254}
            aria-describedby="sponsor-contact-note" required />
        </label>
        <p id="sponsor-contact-note">We’ll use this email to follow up after payment.</p>
      </fieldset>
      {error && <p className="wf-checkout-error" role="alert">{error}</p>}
      <button type="submit" className="wf-checkout-submit" disabled={busy}>
        {busy ? "Opening checkout…" : "Continue to checkout"} <span aria-hidden="true">↗</span>
      </button>
    </form>
  );
}
