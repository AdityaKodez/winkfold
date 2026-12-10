"use client";

import { useMemo, useState } from "react";
import Avatar, { AvatarGroup } from "@winkfold/avatars";
import { ALL_AVATARS, PALETTES, type PaletteName } from "@winkfold/avatars/core";
import { buildZipHref } from "@/lib/avatar-api";
import { copyText } from "@/lib/clipboard";
import { avatarApiUrl, buildPlaygroundSnippet, DEFAULT_SETTINGS, settingsParams, type PlaygroundSettings } from "@/lib/playground";

type Target = "react" | "rsc" | "js" | "html" | "url";
const PACKS = ["all", "doodles", "blocks", "profiles", "bloom"] as const;
const SHAPES = ["auto", "circle", "squircle", "square"] as const;
const MOTIONS = ["auto", "hover", "always", "off"] as const;

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="wf-play-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export default function Playground({ initialSettings }: { initialSettings: PlaygroundSettings }) {
  const [settings, setSettings] = useState<PlaygroundSettings>(initialSettings);
  const [target, setTarget] = useState<Target>("react");
  const [notice, setNotice] = useState("");
  const [zoom, setZoom] = useState(100);
  const update = <K extends keyof PlaygroundSettings>(key: K, value: PlaygroundSettings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  const items = useMemo(() => ALL_AVATARS.filter((item) => settings.variant === "all" || item.pack === settings.variant), [settings.variant]);
  const colors = settings.colors.trim() ? settings.colors.split(",").map((color) => color.trim()).filter(Boolean).slice(0, 12) : settings.palette === "default" ? undefined : settings.palette;
  const names = settings.names.split(",").map((name) => name.trim()).filter(Boolean).slice(0, 30);
  const snippet = buildPlaygroundSnippet(settings, target);
  const selected = ALL_AVATARS.find((item) => item.id === settings.avatar);
  const isProfile = selected ? selected.pack === "profiles" : settings.variant === "profiles";
  const common = { variant: settings.variant, shape: settings.shape, colors, motion: settings.motion, interactive: settings.interactive, background: settings.background.trim() || undefined };
  const copy = async (text: string, message: string) => {
    try { await copyText(text); setNotice(message); } catch { setNotice("Could not copy. Please copy the text manually."); }
  };
  const share = () => {
    const url = new URL("/playground", window.location.origin);
    url.search = settingsParams(settings).toString();
    void copy(url.toString(), "Share link copied");
  };
  const reset = () => { setSettings(DEFAULT_SETTINGS); setTarget("react"); setZoom(100); setNotice("Settings reset"); window.history.replaceState(null, "", "/playground"); };
  const randomize = () => {
    const item = items[Math.floor(Math.random() * items.length)];
    if (item) setSettings((current) => ({ ...current, avatar: item.id, name: `Friend ${Math.floor(Math.random() * 10000)}` }));
  };
  return (
    <main className="wf-play">
      <header className="wf-play-heading">
        <div><span className="wf-play-eyebrow">A LITTLE SPACE TO CREATE</span><h1>Make it yours.</h1><p>Pick a personality, make a few tweaks, and take your new friend with you.</p></div>
        <div className="wf-play-heading-actions"><button type="button" className="wf-play-button" onClick={reset}>Reset</button><button type="button" className="wf-play-button" onClick={share}>Share playground <span aria-hidden="true">↗</span></button></div>
      </header>
      <div className="wf-play-layout">
        <section className="wf-play-workspace" aria-label="Avatar preview and export">
          <div className="wf-play-stage">
            <div className="wf-play-stage-top"><span><span className="wf-play-live-dot" /> LIVE PREVIEW</span><button type="button" onClick={randomize}>↻ <span>Surprise me</span></button></div>
            <div className="wf-play-avatar-stage">
              {settings.mode === "avatar" ? <Avatar {...common} name={settings.name} avatar={settings.avatar || undefined} size={Math.round(Math.min(settings.size, 260) * zoom / 100)} reaction={settings.reaction === "none" ? undefined : settings.reaction} src={settings.photo || undefined} alt={settings.name || "Avatar"} title={settings.name || "Avatar"} /> : <AvatarGroup {...common} names={names} size={Math.round(Math.min(settings.size, 100) * zoom / 100)} max={settings.max} overlap={settings.overlap} ringWidth={settings.ringWidth} />}
            </div>
            <div className="wf-play-stage-bottom"><span>{settings.mode === "avatar" ? selected?.name ?? "A friend for every name" : `${names.length} friends together`}</span><div className="wf-play-zoom"><button type="button" aria-label="Zoom out" onClick={() => setZoom((n) => Math.max(50, n - 25))}>−</button><span>{zoom}%</span><button type="button" aria-label="Zoom in" onClick={() => setZoom((n) => Math.min(125, n + 25))}>+</button></div></div>
          </div>
          <div className="wf-play-export"><div><h2>Ready to take it home?</h2><p>SVG keeps its vector detail. PNG is a static image.</p></div><div className="wf-play-export-actions">{settings.mode === "avatar" && !settings.photo ? <><a className="wf-play-button" href={avatarApiUrl(settings, "svg", true)} download>↓ SVG</a><a className="wf-play-button wf-play-primary" href={avatarApiUrl(settings, "png", true)} download>↓ PNG</a></> : <span className="wf-play-note">Image export is available for individual generated avatars.</span>}</div></div>
          {settings.mode === "avatar" && settings.motion === "hover" && <p className="wf-play-note">The hosted SVG uses automatic motion; hover interactions require the React or web component.</p>}
          {settings.mode === "avatar" && settings.reaction !== "none" && <p className="wf-play-note">PNG exports the neutral pose; reactions are available in SVG and code.</p>}
          <section className="wf-play-code"><div className="wf-play-code-head"><div><span className="wf-play-eyebrow">MADE FOR YOUR PROJECT</span><h2>Use your creation</h2></div><button type="button" className="wf-play-button" onClick={() => void copy(target === "url" ? new URL(snippet, window.location.origin).toString() : snippet, "Code copied")}>Copy {target === "url" ? "URL" : "code"}</button></div><div className="wf-play-tabs" aria-label="Code format">{(["react", "rsc", ...(settings.mode === "avatar" ? ["js", "html", "url"] : [])] as Target[]).map((item) => <button key={item} type="button" data-active={target === item} onClick={() => setTarget(item)}>{item === "js" ? "JavaScript" : item.toUpperCase()}</button>)}</div><pre><code>{snippet}</code></pre>{settings.mode === "group" && <p className="wf-play-note">Groups are exported as React or server component code. Individual SVG packs are available below.</p>}<a className="wf-play-text-link" href={buildZipHref(settings.variant, settings.shape, settings.palette)} download>Download {settings.variant === "all" ? "all packs" : settings.variant} as SVG ZIP ↗</a>{settings.colors.trim() && <p className="wf-play-note">Pack ZIP uses the selected preset palette, not custom colors.</p>}</section>
        </section>
        <aside className="wf-play-controls" aria-label="Customize avatar">
          <div className="wf-play-panel-title"><div><span className="wf-play-eyebrow">THE FUN PART</span><h2>Make a friend</h2></div><span aria-hidden="true">✳</span></div>
          <div className="wf-play-segment" aria-label="Preview mode"><button type="button" data-active={settings.mode === "avatar"} onClick={() => { update("mode", "avatar"); setTarget("react"); }}>Single avatar</button><button type="button" data-active={settings.mode === "group"} onClick={() => { update("mode", "group"); setTarget("react"); }}>Avatar group</button></div>
          <div className="wf-play-control-section"><h3>Personality</h3>{settings.mode === "avatar" ? <Field label="Name" hint="Same name, same avatar."><input value={settings.name} maxLength={120} onChange={(event) => update("name", event.target.value)} placeholder="Give them a name" /></Field> : <Field label="Names" hint="Separate names with commas."><textarea value={settings.names} maxLength={500} rows={3} onChange={(event) => update("names", event.target.value)} /></Field>}
            <Field label="Collection"><select value={settings.variant} onChange={(event) => { const variant = event.target.value as PlaygroundSettings["variant"]; setSettings((current) => ({ ...current, variant, avatar: "", reaction: "none" })); }}>{PACKS.map((pack) => <option key={pack} value={pack}>{pack === "all" ? "All collections" : pack[0].toUpperCase() + pack.slice(1)}</option>)}</select></Field>
            {settings.mode === "avatar" && <Field label="Character"><select value={settings.avatar} onChange={(event) => update("avatar", event.target.value)}><option value="">Based on name</option>{items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>}
          </div>
          <div className="wf-play-control-section"><h3>Appearance</h3><div className="wf-play-field"><span>Shape</span><div className="wf-play-options" role="group" aria-label="Shape">{SHAPES.map((shape) => <button key={shape} type="button" aria-pressed={settings.shape === shape} data-active={settings.shape === shape} onClick={() => update("shape", shape)}>{shape}</button>)}</div></div><Field label="Palette"><select value={settings.palette} onChange={(event) => update("palette", event.target.value as PaletteName | "default")}><option value="default">Original colors</option>{Object.keys(PALETTES).map((palette) => <option key={palette} value={palette}>{palette}</option>)}</select></Field><Field label="Custom colors" hint="Optional comma-separated colors override the palette."><input value={settings.colors} maxLength={200} onChange={(event) => update("colors", event.target.value)} placeholder="#F2B562, #108DFB" /></Field><Field label="Background" hint="Optional CSS color, for example #f2b562."><input value={settings.background} maxLength={40} onChange={(event) => update("background", event.target.value)} placeholder="Default" /></Field><Field label={`Size · ${settings.size}px`}><input type="range" min="16" max="512" step="8" value={settings.size} onChange={(event) => update("size", Number(event.target.value))} /></Field>{settings.mode === "avatar" && <Field label="Photo URL" hint="Optional image with avatar fallback. Image exports use generated avatars only."><input type="url" value={settings.photo} maxLength={500} onChange={(event) => update("photo", event.target.value)} placeholder="https://…" /></Field>}</div>
          <div className="wf-play-control-section"><h3>Bring it to life</h3><Field label="Motion"><select value={settings.motion} onChange={(event) => update("motion", event.target.value as PlaygroundSettings["motion"])}>{MOTIONS.map((motion) => <option key={motion} value={motion}>{motion}</option>)}</select></Field><label className="wf-play-toggle"><span>Interactive <small>Move, hover, or click the avatar</small></span><input type="checkbox" checked={settings.interactive} onChange={(event) => update("interactive", event.target.checked)} /></label>{settings.mode === "avatar" && isProfile && <Field label="Profile reaction"><select value={settings.reaction} onChange={(event) => update("reaction", event.target.value as PlaygroundSettings["reaction"])}><option value="none">Automatic</option><option value="delight">Delight</option><option value="curious">Curious</option><option value="sleepy">Sleepy</option></select></Field>}{settings.mode === "group" && <><Field label={`Visible avatars · ${settings.max}`}><input type="range" min="1" max="12" value={settings.max} onChange={(event) => update("max", Number(event.target.value))} /></Field><Field label={`Overlap · ${settings.overlap}px`}><input type="range" min="0" max="60" value={settings.overlap} onChange={(event) => update("overlap", Number(event.target.value))} /></Field><Field label={`Ring width · ${settings.ringWidth}px`}><input type="range" min="0" max="8" value={settings.ringWidth} onChange={(event) => update("ringWidth", Number(event.target.value))} /></Field></>}</div>
        </aside>
      </div><div className="wf-play-status" role="status" aria-live="polite">{notice}</div>
    </main>
  );
}
