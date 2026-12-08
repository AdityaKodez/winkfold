"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import LinkArrow from "@/components/link-arrow";
import {
  normalizeWebsiteUrl,
  SPONSOR_EMAIL_RE,
  type SponsorPlacementId,
} from "@/lib/sponsor-placements";

type TextFieldName = "company" | "website" | "tagline" | "name" | "email";
type FieldName = TextFieldName | "logo";
type DraftFields = Record<TextFieldName, string>;

const DRAFT_STORAGE_KEY = "winkfold-sponsor-draft";
const EMPTY_DRAFT: DraftFields = { company: "", website: "", tagline: "", name: "", email: "" };
const VALID_FIELDS = new Set<FieldName>(["company", "website", "tagline", "logo", "name", "email"]);

const draftListeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedDraft: DraftFields = EMPTY_DRAFT;
let draftInitialized = false;
let storageWriteFailed = false;

function normalizeDraft(value: unknown): DraftFields {
  if (!value || typeof value !== "object") return EMPTY_DRAFT;
  const r = value as Record<string, unknown>;
  return {
    company: typeof r.company === "string" ? r.company : "",
    website: typeof r.website === "string" ? r.website : "",
    tagline: typeof r.tagline === "string" ? r.tagline : "",
    name: typeof r.name === "string" ? r.name : "",
    email: typeof r.email === "string" ? r.email : "",
  };
}

function getDraftSnapshot(): DraftFields {
  if (storageWriteFailed) return cachedDraft;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!draftInitialized || raw !== cachedRaw) {
      draftInitialized = true;
      cachedRaw = raw;
      cachedDraft = raw ? normalizeDraft(JSON.parse(raw)) : EMPTY_DRAFT;
    }
    return cachedDraft;
  } catch {
    draftInitialized = true;
    storageWriteFailed = true;
    return cachedDraft;
  }
}

const getServerDraftSnapshot = (): DraftFields => EMPTY_DRAFT;

function subscribeDraft(listener: () => void) {
  draftListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (!storageWriteFailed && (event.key === null || event.key === DRAFT_STORAGE_KEY)) listener();
  };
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
      storageWriteFailed = true;
    }
  }
  for (const listener of draftListeners) listener();
}

export default function SponsorForm({
  placement,
}: {
  placement: SponsorPlacementId;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const draft = useSyncExternalStore(subscribeDraft, getDraftSnapshot, getServerDraftSnapshot);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<FieldName | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);

  useEffect(() => {
    if (busy || !errorField) return;
    const input = formRef.current?.elements.namedItem(errorField);
    if (input instanceof HTMLElement) input.focus();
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
    if (!draft.company.trim()) return showError("Enter your company or product name.", "company");
    if (!normalizeWebsiteUrl(draft.website)) {
      return showError("Enter a valid website URL (for example, yourcompany.com).", "website");
    }
    if (!draft.tagline.trim()) return showError("Enter a short tagline describing your product.", "tagline");
    if (!draft.name.trim()) return showError("Enter your full name.", "name");
    if (!SPONSOR_EMAIL_RE.test(draft.email.trim())) {
      return showError("Enter a valid email address.", "email");
    }

    form.set("placement", placement);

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
        typeof body.field === "string" && VALID_FIELDS.has(body.field as FieldName)
          ? (body.field as FieldName)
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

  const fieldError = (field: FieldName) =>
    errorField === field ? (
      <span className="wf-checkout-field-error" role="alert">
        {error}
      </span>
    ) : null;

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
          {fieldError("company")}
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
          {fieldError("website")}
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
          {fieldError("tagline")}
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
          {fieldError("logo")}
        </label>
        <p id="sponsor-logo-note">
          Square icon or mark works best — PNG, JPEG, or WebP up to 512 KB (shown alongside your company name).
        </p>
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
          {fieldError("name")}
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
          {fieldError("email")}
        </label>
        <p id="sponsor-contact-note">Used for Dodo receipts and sponsorship support if needed.</p>
      </fieldset>
      {error && !errorField && <p className="wf-checkout-error" role="alert">{error}</p>}
      <button type="submit" className="wf-checkout-submit" disabled={busy}>
        {busy ? "Opening checkout…" : "Continue to checkout"} <LinkArrow />
      </button>
    </form>
  );
}
