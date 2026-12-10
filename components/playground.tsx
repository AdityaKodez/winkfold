"use client";

import { useEffect, useMemo, useState } from "react";
import Avatar, { AvatarGroup } from "@winkfold/avatars";
import { ALL_AVATARS } from "@winkfold/avatars/core";
import { copyText } from "@/lib/clipboard";
import { DEFAULT_SETTINGS, parseCustomColors, settingsParams, type PlaygroundSettings } from "@/lib/playground";
import PlaygroundControls from "@/components/playground-controls";

type Target = "react" | "rsc" | "js" | "html" | "url";

export default function Playground({ initialSettings }: { initialSettings: PlaygroundSettings }) {
  const [settings, setSettings] = useState<PlaygroundSettings>(initialSettings);
  const [target, setTarget] = useState<Target>("react");
  const [notice, setNotice] = useState("");
  const [zoom, setZoom] = useState(100);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const query = settingsParams(settings).toString();
      if (window.location.search.replace(/^\?/, "") === query) return;
      window.history.replaceState(window.history.state, "", query ? `/playground?${query}` : "/playground");
    }, 300);
    return () => window.clearTimeout(timer);
  }, [settings]);
  const update = <K extends keyof PlaygroundSettings>(key: K, value: PlaygroundSettings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  const updateMany = (values: Partial<PlaygroundSettings>) => setSettings((current) => ({ ...current, ...values }));
  const items = useMemo(() => ALL_AVATARS.filter((item) => settings.variant === "all" || item.pack === settings.variant), [settings.variant]);
  const colors = settings.colors.trim() ? parseCustomColors(settings.colors) : settings.palette === "default" ? undefined : settings.palette;
  const names = settings.names.split(",").map((name) => name.trim()).filter(Boolean).slice(0, 30);
  const selected = ALL_AVATARS.find((item) => item.id === settings.avatar);
  const isProfile = selected ? selected.pack === "profiles" : settings.variant === "profiles";
  const common = { variant: settings.variant, shape: settings.shape, colors, motion: settings.motion, interactive: settings.interactive, background: settings.background.trim() || undefined };
  const share = async () => {
    const url = new URL("/playground", window.location.origin);
    url.search = settingsParams(settings).toString();
    try { await copyText(url.toString()); setNotice("Share link copied"); } catch { setNotice("Could not copy. Please copy the text manually."); }
  };
  const reset = () => { setSettings(DEFAULT_SETTINGS); setTarget("react"); setZoom(100); setNotice("Settings reset"); window.history.replaceState(null, "", "/playground"); };
  const randomize = () => {
    const item = items[Math.floor(Math.random() * items.length)];
    if (item) setSettings((current) => ({ ...current, avatar: item.id, name: `Friend ${Math.floor(Math.random() * 10000)}` }));
  };
  return <main className="wf-play">
    <div className="wf-play-layout">
      <section className="wf-play-preview" aria-label="Avatar preview">
        <div className="wf-play-preview-head"><span>Preview</span><span className="wf-play-live"><span className="wf-play-live-dot" /> Live</span></div>
        <div className="wf-play-stage">
          <div className="wf-play-avatar-stage" data-mode={settings.mode} {...(settings.mode === "group" ? { tabIndex: 0, role: "region", "aria-label": "Avatar group preview" } : {})}>{settings.mode === "avatar" ? <Avatar {...common} name={settings.name} avatar={settings.avatar || undefined} size={Math.round(Math.min(settings.size, 260) * zoom / 100)} reaction={settings.reaction === "none" ? undefined : settings.reaction} src={settings.photo || undefined} alt={settings.name || "Avatar"} title={settings.name || "Avatar"} /> : <AvatarGroup {...common} names={names} size={Math.round(Math.min(settings.size, 100) * zoom / 100)} max={settings.max} overlap={settings.overlap} ringWidth={settings.ringWidth} />}</div>
          <div className="wf-play-stage-bottom"><span className="wf-play-zoom-value">{zoom}%</span><div className="wf-play-zoom"><button type="button" aria-label="Zoom out" disabled={zoom <= 50} onClick={() => setZoom((n) => Math.max(50, n - 25))}>−</button><button type="button" aria-label="Zoom in" disabled={zoom >= 125} onClick={() => setZoom((n) => Math.min(125, n + 25))}>+</button></div></div>
        </div>
        <div className="wf-play-tags" role="group" aria-label="Current settings"><span>{settings.mode === "avatar" ? selected?.name ?? "Based on name" : `${names.length} friends`}</span><span>{settings.variant}</span><span>{settings.shape}</span><span>{settings.palette === "default" ? "Original colors" : settings.palette}</span><span>{settings.motion}</span></div>
      </section>
      <PlaygroundControls settings={settings} items={items} isProfile={isProfile} target={target} setTarget={setTarget} update={update} updateMany={updateMany} randomize={randomize} reset={reset} share={() => void share()} />
    </div>
    <div className="wf-play-status" role="status" aria-live="polite">{notice}</div>
  </main>;
}
