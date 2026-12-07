"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import type { SponsorPlacementId } from "@/lib/sponsor-placements";

type TextFieldName = "company" | "website" | "tagline" | "name" | "email";
type FieldName = TextFieldName | "logo";
type DraftFields = Record<TextFieldName, string>;

const DRAFT_STORAGE_KEY = "winkfold-sponsor-draft";
const EMPTY_DRAFT: DraftFields = {
  company: "",
  website: "",
  tagline: "",
  name: "",
  email: "",
};

const draftListeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedDraft: DraftFields = EMPTY_DRAFT;
let draftInitialized = false;
let storageWriteFailed = false;

function normalizeDraft(value: unknown): DraftFields {
  if (!value || typeof value !== "object") return EMPTY_DRAFT;
  const record = value as Record<string, unknown>;
  return {
    company: typeof record.company === "string" ? record.company : "",
    website: typeof record.website === "string" ? record.website : "",
    tagline: typeof record.tagline === "string" ? record.tagline : "",
    name: typeof record.name === "string" ? record.name : "",
    email: typeof record.email === "string" ? record.email : "",
  };
}

function getDraftSnapshot(): DraftFields {
  if (storageWriteFailed) return cachedDraft;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!draftInitialized) {
      draftInitialized = true;
      cachedRaw = raw;
      cachedDraft = raw ? normalizeDraft(JSON.parse(raw)) : EMPTY_DRAFT;
      return cachedDraft;
    }
    if (raw === cachedRaw) return cachedDraft;
    cachedRaw = raw;
    cachedDraft = raw ? normalizeDraft(JSON.parse(raw)) : EMPTY_DRAFT;
    return cachedDraft;
  } catch {
    draftInitialized = true;
    storageWriteFailed = true;
    return cachedDraft;
  }
}

function getServerDraftSnapshot(): DraftFields {
  return EMPTY_DRAFT;
}

function subscribeDraft(listener: () => void) {
  draftListeners.add(listener);
  function onStorage(event: StorageEvent) {
    if (storageWriteFailed) return;
    if (event.key === null || event.key === DRAFT_STORAGE_KEY) {
      listener();
    }
  }
  window.addEventListener("storage", onStorage);
  return () => {
    draftListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function updateDraftField(field: TextFieldName, value: string) {
  const next: DraftFields = { ...getDraftSnapshot(), [field]: value };
  const serialized = JSON.stringify(next);
  draftInitialized = true;
  cachedRaw = serialized;
  cachedDraft = next;
  if (!storageWriteFailed) {
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, serialized);
    } catch {
      // Keep the in-memory draft authoritative once browser storage rejects writes.
      storageWriteFailed = true;
    }
  }
  for (const listener of draftListeners) listener();
}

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

export default function SponsorForm({
  placement,
  submitLabel = "Continue to checkout",
  existingLogoUrl,
}: {
  placement: SponsorPlacementId;
  submitLabel?: string;
  existingLogoUrl?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const attemptRef = useRef<string>(null);
  const draft = useSyncExternalStore(
    subscribeDraft,
    getDraftSnapshot,
    getServerDraftSnapshot
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<FieldName | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);
  const [removeExistingLogo, setRemoveExistingLogo] = useState(false);
  const [hasNewLogo, setHasNewLogo] = useState(false);

  useEffect(() => {
    if (busy || !errorField) return;
    const input = formRef.current?.elements.namedItem(errorField);
    if (input instanceof HTMLElement) {
      input.focus();
    }
  }, [busy, errorField, errorSeq]);

  function showError(message: string, field: FieldName | null = null) {
    setError(message);
    setErrorField(field);
    setErrorSeq((seq) => seq + 1);
  }

  function clearFieldError(field: FieldName) {
    if (errorField === field) {
      setError("");
      setErrorField(null);
    }
  }

  function handleTextChange(field: TextFieldName, value: string) {
    updateDraftField(field, value);
    clearFieldError(field);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = new FormData(event.currentTarget);
    const company = draft.company.trim();
    const website = draft.website.trim();
    const tagline = draft.tagline.trim();
    const name = draft.name.trim();
    const email = draft.email.trim();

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
      // The in-memory value and server-side cookie also support retrying on this page.
    }
    attemptRef.current = attempt;
    form.set("placement", placement);
    form.set("attempt", attempt);
    if (existingLogoUrl && removeExistingLogo && !hasNewLogo) {
      form.set("removeLogo", "1");
    }

    setError("");
    setErrorField(null);
    setBusy(true);
    try {
      const response = await fetch("/api/sponsor-checkout", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(25000),
      });
      const body: Record<string, unknown> = await response.json().catch(() => ({}));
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
            value={draft.company}
            aria-invalid={errorField === "company" ? "true" : undefined}
            onChange={(event) => handleTextChange("company", event.target.value)}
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
            value={draft.website}
            aria-invalid={errorField === "website" ? "true" : undefined}
            onChange={(event) => handleTextChange("website", event.target.value)}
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
            value={draft.tagline}
            aria-invalid={errorField === "tagline" ? "true" : undefined}
            onChange={(event) => handleTextChange("tagline", event.target.value)}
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
            onChange={(event) => {
              const selected = Boolean(event.currentTarget.files && event.currentTarget.files.length > 0);
              setHasNewLogo(selected);
              if (selected) setRemoveExistingLogo(false);
              clearFieldError("logo");
            }}
          />
          {errorField === "logo" && <span className="wf-checkout-field-error" role="alert">{error}</span>}
        </label>
        {existingLogoUrl && !hasNewLogo && (
          <div className="wf-checkout-saved-logo">
            {removeExistingLogo ? (
              <>
                <span>Previously uploaded logo will be removed.</span>
                <button
                  type="button"
                  className="wf-checkout-logo-toggle"
                  onClick={() => setRemoveExistingLogo(false)}
                >
                  Keep logo
                </button>
              </>
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={existingLogoUrl} alt="" width={20} height={20} />
                <span>Saved logo will be kept unless you choose a new file.</span>
                <button
                  type="button"
                  className="wf-checkout-logo-toggle"
                  onClick={() => setRemoveExistingLogo(true)}
                >
                  Remove
                </button>
              </>
            )}
          </div>
        )}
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
            value={draft.name}
            aria-invalid={errorField === "name" ? "true" : undefined}
            onChange={(event) => handleTextChange("name", event.target.value)}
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
            value={draft.email}
            aria-invalid={errorField === "email" ? "true" : undefined}
            onChange={(event) => handleTextChange("email", event.target.value)}
            required
          />
          {errorField === "email" && <span className="wf-checkout-field-error" role="alert">{error}</span>}
        </label>
        <p id="sponsor-contact-note">Used for Dodo receipts and sponsorship support if needed.</p>
      </fieldset>
      {error && !errorField && <p className="wf-checkout-error" role="alert">{error}</p>}
      <button type="submit" className="wf-checkout-submit" disabled={busy}>
        {busy ? "Opening checkout…" : submitLabel} <span aria-hidden="true">↗</span>
      </button>
    </form>
  );
}
