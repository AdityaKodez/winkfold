"use client";

import { useRef, useState, type FormEvent } from "react";
import type { SponsorPlacementId } from "@/lib/sponsor-placements";

type FieldName = "company" | "website" | "tagline" | "logo" | "name" | "email";

function isValidWebsite(raw: string) {
  const input = raw.trim();
  if (!input || /\s/.test(input)) return false;
  try {
    const url = new URL(input.includes("://") ? input : `https://${input}`);
    return (
      ["https:", "http:"].includes(url.protocol) &&
      url.hostname.includes(".") &&
      !url.username &&
      !url.password &&
      url.href.length <= 500
    );
  } catch {
    return false;
  }
}

export default function SponsorForm({ placement }: { placement: SponsorPlacementId }) {
  const formRef = useRef<HTMLFormElement>(null);
  const attemptRef = useRef<string>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<FieldName | null>(null);

  function showError(message: string, field: FieldName | null = null) {
    setError(message);
    setErrorField(field);
    if (field) {
      const input = formRef.current?.elements.namedItem(field);
      if (input instanceof HTMLElement) input.focus();
    }
  }

  function clearFieldError(field: FieldName) {
    if (errorField === field) {
      setError("");
      setErrorField(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = new FormData(event.currentTarget);
    const company = String(form.get("company") ?? "").trim();
    const website = String(form.get("website") ?? "").trim();
    const tagline = String(form.get("tagline") ?? "").trim();
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();

    if (!company) return showError("Enter your company or product name.", "company");
    if (!isValidWebsite(website)) {
      return showError("Enter a valid website URL (for example, yourcompany.com).", "website");
    }
    if (!tagline) return showError("Enter a short tagline describing your product.", "tagline");
    if (!name) return showError("Enter your full name.", "name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return showError("Enter a valid email address.", "email");
    }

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
    setErrorField(null);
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
      const field =
        body.field === "company" ||
        body.field === "website" ||
        body.field === "tagline" ||
        body.field === "logo" ||
        body.field === "name" ||
        body.field === "email"
          ? body.field
          : null;
      showError(
        typeof body.error === "string" ? body.error : "Checkout could not start. Please try again.",
        field
      );
    } catch {
      showError("Checkout could not start. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      ref={formRef}
      method="post"
      encType="multipart/form-data"
      onSubmit={submit}
      className="wf-checkout-form"
      aria-label="Sponsor checkout"
      noValidate
    >
      <fieldset disabled={busy}>
        <legend>Company details</legend>
        <label>
          Company
          <input
            name="company"
            autoComplete="organization"
            placeholder="Your company name"
            maxLength={100}
            required
            aria-invalid={errorField === "company" ? "true" : undefined}
            onChange={() => clearFieldError("company")}
          />
          {errorField === "company" && <span className="wf-checkout-field-error" role="alert">{error}</span>}
        </label>
        <label>
          Website
          <input
            name="website"
            inputMode="url"
            autoComplete="url"
            placeholder="yourcompany.com"
            maxLength={480}
            required
            aria-invalid={errorField === "website" ? "true" : undefined}
            onChange={() => clearFieldError("website")}
          />
          {errorField === "website" && <span className="wf-checkout-field-error" role="alert">{error}</span>}
        </label>
        <label>
          Tagline
          <input
            name="tagline"
            placeholder="What does your company do?"
            maxLength={120}
            required
            aria-invalid={errorField === "tagline" ? "true" : undefined}
            onChange={() => clearFieldError("tagline")}
          />
          {errorField === "tagline" && <span className="wf-checkout-field-error" role="alert">{error}</span>}
        </label>
        <label>
          Mark / logo <span className="wf-checkout-optional">(optional)</span>
          <input
            type="file"
            name="logo"
            accept="image/png,image/jpeg,image/webp"
            aria-describedby="sponsor-logo-note"
            aria-invalid={errorField === "logo" ? "true" : undefined}
            onChange={() => clearFieldError("logo")}
          />
          {errorField === "logo" && <span className="wf-checkout-field-error" role="alert">{error}</span>}
        </label>
        <p id="sponsor-logo-note">Square icon or mark works best — PNG, JPEG, or WebP up to 512 KB (shown alongside your company name).</p>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Contact details</legend>
        <label>
          Your name
          <input
            name="name"
            autoComplete="name"
            placeholder="Your full name"
            maxLength={100}
            required
            aria-invalid={errorField === "name" ? "true" : undefined}
            onChange={() => clearFieldError("name")}
          />
          {errorField === "name" && <span className="wf-checkout-field-error" role="alert">{error}</span>}
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@yourcompany.com"
            maxLength={254}
            aria-describedby="sponsor-contact-note"
            aria-invalid={errorField === "email" ? "true" : undefined}
            onChange={() => clearFieldError("email")}
            required
          />
          {errorField === "email" && <span className="wf-checkout-field-error" role="alert">{error}</span>}
        </label>
        <p id="sponsor-contact-note">We’ll use this email to follow up after payment.</p>
      </fieldset>
      {error && !errorField && <p className="wf-checkout-error" role="alert">{error}</p>}
      <button type="submit" className="wf-checkout-submit" disabled={busy}>
        {busy ? "Opening checkout…" : "Continue to checkout"} <span aria-hidden="true">↗</span>
      </button>
    </form>
  );
}
