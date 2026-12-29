"use client";

import { createContext, memo, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { ResolvedAvatar } from "@winkfold/avatars/art";
import type { Season } from "@/packages/avatars/dist/seasons/calendar.js";
import type { docsIdentity, PreviewAvatarProps } from "@/lib/docs-previews";
import type { PaletteSelection } from "@/lib/library-palettes";
import InteractiveAvatarZone from "./interactive-avatar-zone";

export interface DocsPreviewSnapshot {
  avatars: Record<string, { signature: string; node: ReactNode }>;
  identity: { props: ReturnType<typeof docsIdentity>; palette: PaletteSelection; resolved: Pick<ResolvedAvatar, "id" | "color"> };
  season: Season;
}

async function importArt() {
  const [{ default: Avatar }, { resolveArtAvatar }] = await Promise.all([
    import("@winkfold/avatars/art/react"),
    import("@winkfold/avatars/art"),
  ]);
  return { Avatar: memo(Avatar), resolveArtAvatar };
}

let artPromise: ReturnType<typeof importArt> | undefined;

const DocsPreviewContext = createContext<{
  snapshot: DocsPreviewSnapshot;
  art: Awaited<ReturnType<typeof importArt>> | null;
  edited: boolean;
  failed: boolean;
  requestArt: (forEdit?: boolean) => void;
} | null>(null);

export function DocsPreviewProvider({ snapshot, children }: { snapshot: DocsPreviewSnapshot; children: ReactNode }) {
  const [art, setArt] = useState<Awaited<ReturnType<typeof importArt>> | null>(null);
  const [edited, setEdited] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const requestArt = useCallback((forEdit = false) => {
    if (forEdit) setEdited(true);
    if (pending.current) return;
    pending.current = true;
    artPromise ??= importArt().catch(error => {
      artPromise = undefined;
      throw error;
    });
    void artPromise.then(setArt, () => {
      pending.current = false;
      setFailed(true);
    });
  }, []);
  return (
    <DocsPreviewContext value={{ snapshot, art, edited, failed, requestArt }}>
      <InteractiveAvatarZone selector="svg[data-wf-docs-interactive]" matchAvatarBehavior>
        {children}
      </InteractiveAvatarZone>
    </DocsPreviewContext>
  );
}

export function useDocsPreviews() {
  const context = useContext(DocsPreviewContext);
  if (!context) throw new Error("Missing DocsPreviewProvider");
  return context;
}

export function useDocsPreviewArt(changed: boolean, signature: string) {
  const { art, requestArt } = useDocsPreviews();
  useEffect(() => {
    if (changed) requestArt(true);
  }, [changed, requestArt, signature]);
  return art;
}

export function DocsAvatar({ slot, ...props }: PreviewAvatarProps & { slot: string }) {
  const { snapshot } = useDocsPreviews();
  const initial = snapshot.avatars[slot];
  const signature = JSON.stringify(props);
  const changed = initial?.signature !== signature;
  const art = useDocsPreviewArt(changed, signature);
  return changed && art ? <art.Avatar {...props} embedStyles={false} /> : initial?.node;
}

const visibilityHandlers = new WeakMap<Element, () => void>();
let observer: IntersectionObserver | undefined;

export function useDocsVisibility(eager = false) {
  const [visible, setVisible] = useState(false);
  const show = visible || eager;
  const ref = useCallback((node: HTMLSpanElement | null) => {
    if (!node || show) return;
    if (!window.IntersectionObserver) {
      setVisible(true);
      return;
    }
    observer ??= new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visibilityHandlers.get(entry.target)?.();
      }
    }, { rootMargin: "300px" });
    const reveal = () => setVisible(true);
    const target = node.closest("button, .wf-docs-row, .wf-team-demo") ?? node;
    target.addEventListener("click", reveal);
    target.addEventListener("focusin", reveal);
    visibilityHandlers.set(node, reveal);
    observer.observe(node);
    return () => {
      target.removeEventListener("click", reveal);
      target.removeEventListener("focusin", reveal);
      observer?.unobserve(node);
      visibilityHandlers.delete(node);
    };
  }, [show]);
  return { show, ref };
}

export function DocsDeferredAvatar({ eager = false, ...props }: PreviewAvatarProps & { eager?: boolean }) {
  const { art, edited, failed, requestArt } = useDocsPreviews();
  const { show, ref } = useDocsVisibility(eager || edited);
  const signature = JSON.stringify(props);
  useEffect(() => {
    if (show && !art) requestArt();
  }, [art, requestArt, show, signature]);
  if (show && art) return <art.Avatar {...props} embedStyles={false} />;
  const unavailable = show && failed ? "Preview unavailable" : undefined;
  return (
    <span ref={ref} aria-hidden={unavailable ? undefined : "true"} role={unavailable ? "img" : undefined}
      aria-label={unavailable} title={unavailable}
      style={{ display: unavailable ? "grid" : "block", placeItems: unavailable ? "center" : undefined, width: props.size, height: props.size, flex: "none" }}>
      {unavailable ? "—" : null}
    </span>
  );
}
