"use client";

import type { ReactNode } from "react";
import { PALETTES, type PaletteName } from "@winkfold/avatars/core";
import { buildZipHref } from "@/lib/avatar-api";
import { avatarApiUrl, buildPlaygroundSnippet, DEFAULT_SETTINGS, supportsPhoto, type PlaygroundSettings } from "@/lib/playground";
import CodeBlock from "@/components/code-block";

type Target = "react" | "rsc" | "js" | "html" | "url";
type AvatarItem = { id: string; name: string };
type Props = {
  settings: PlaygroundSettings;
  items: AvatarItem[];
  isProfile: boolean;
  target: Target;
  setTarget: (target: Target) => void;
  update: <K extends keyof PlaygroundSettings>(key: K, value: PlaygroundSettings[K]) => void;
  updateMany: (values: Partial<PlaygroundSettings>) => void;
  randomize: () => void;
  reset: () => void;
  share: () => void;
};

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="wf-play-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function Card({ title, children, onReset }: { title: string; children: ReactNode; onReset?: () => void }) {
  return <section className="wf-play-card"><div className="wf-play-card-head"><h2>{title}</h2>{onReset && <button type="button" className="wf-play-reset-section" aria-label={`Reset ${title}`} title={`Reset ${title}`} onClick={onReset}>Reset</button>}</div><div className="wf-play-card-body">{children}</div></section>;
}

export default function PlaygroundControls({ settings, items, isProfile, target, setTarget, update, updateMany, randomize, reset, share }: Props) {
  const photoMode = settings.mode === "avatar" && Boolean(settings.photo.trim());
  const activeTarget: Target = photoMode && !supportsPhoto(target) ? "react" : target;
  const snippet = buildPlaygroundSnippet(settings, activeTarget);
  return <aside className="wf-play-controls" aria-label="Customize avatar">
    <div className="wf-play-controls-head"><span>Controls</span><div><button type="button" onClick={reset}>Reset</button><button type="button" onClick={share}>Share ↗</button></div></div>
    <div className="wf-play-control-list">
      <Card title="Your avatar" onReset={() => updateMany({ mode: DEFAULT_SETTINGS.mode, name: DEFAULT_SETTINGS.name, names: DEFAULT_SETTINGS.names, variant: DEFAULT_SETTINGS.variant, avatar: DEFAULT_SETTINGS.avatar })}>
        <div className="wf-play-segment" role="group" aria-label="Preview mode"><button type="button" aria-pressed={settings.mode === "avatar"} data-active={settings.mode === "avatar"} onClick={() => { update("mode", "avatar"); setTarget("react"); }}>Single avatar</button><button type="button" aria-pressed={settings.mode === "group"} data-active={settings.mode === "group"} onClick={() => { update("mode", "group"); setTarget("react"); }}>Avatar group</button></div>
        {settings.mode === "avatar" ? <div className="wf-play-field"><label htmlFor="wf-play-name">Name</label><div className="wf-play-name-row"><input id="wf-play-name" value={settings.name} maxLength={120} onChange={(event) => update("name", event.target.value)} placeholder="Give them a name" /><button type="button" className="wf-play-button" onClick={randomize}>Randomize</button></div><small>Same name, same avatar.</small></div> : <Field label="Names" hint="Separate names with commas."><textarea value={settings.names} maxLength={500} rows={3} onChange={(event) => update("names", event.target.value)} /></Field>}
        <Field label="Collection"><select value={settings.variant} onChange={(event) => updateMany({ variant: event.target.value as PlaygroundSettings["variant"], avatar: "", reaction: "none" })}>{["all", "doodles", "blocks", "profiles", "bloom"].map((pack) => <option key={pack} value={pack}>{pack === "all" ? "All collections" : pack[0].toUpperCase() + pack.slice(1)}</option>)}</select></Field>
        {settings.mode === "avatar" && <Field label="Character"><select value={settings.avatar} onChange={(event) => updateMany({ avatar: event.target.value, reaction: "none" })}><option value="">Based on name</option>{items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>}
      </Card>
      <Card title="Shape & size" onReset={() => updateMany({ shape: DEFAULT_SETTINGS.shape, size: DEFAULT_SETTINGS.size, photo: DEFAULT_SETTINGS.photo, max: DEFAULT_SETTINGS.max, overlap: DEFAULT_SETTINGS.overlap, ringWidth: DEFAULT_SETTINGS.ringWidth })}>
        <div className="wf-play-field"><span>Shape</span><div className="wf-play-options" role="group" aria-label="Shape">{(["auto", "circle", "squircle", "square"] as const).map((shape) => <button key={shape} type="button" aria-pressed={settings.shape === shape} data-active={settings.shape === shape} onClick={() => update("shape", shape)}>{shape}</button>)}</div></div>
        <Field label={`Size · ${settings.size}px`}><input type="range" min="16" max="512" step="1" value={settings.size} onChange={(event) => update("size", Number(event.target.value))} /></Field>
        {settings.mode === "avatar" ? <Field label="Photo URL" hint="Optional image with avatar fallback. Image exports use generated avatars only."><input type="url" value={settings.photo} maxLength={500} onChange={(event) => update("photo", event.target.value)} placeholder="https://…" /></Field> : <><Field label={`Visible avatars · ${settings.max}`}><input type="range" min="1" max="12" value={settings.max} onChange={(event) => update("max", Number(event.target.value))} /></Field><Field label={`Overlap · ${settings.overlap}px`}><input type="range" min="0" max="60" value={settings.overlap} onChange={(event) => update("overlap", Number(event.target.value))} /></Field><Field label={`Ring width · ${settings.ringWidth}px`}><input type="range" min="0" max="8" value={settings.ringWidth} onChange={(event) => update("ringWidth", Number(event.target.value))} /></Field></>}
      </Card>
      <Card title="Colors" onReset={() => updateMany({ palette: DEFAULT_SETTINGS.palette, colors: DEFAULT_SETTINGS.colors, background: DEFAULT_SETTINGS.background })}>
        <Field label="Palette"><select value={settings.palette} onChange={(event) => update("palette", event.target.value as PaletteName | "default")}><option value="default">Original colors</option>{Object.keys(PALETTES).map((palette) => <option key={palette} value={palette}>{palette}</option>)}</select></Field>
        <Field label="Custom colors" hint="Optional comma-separated colors override the palette."><input value={settings.colors} maxLength={200} onChange={(event) => update("colors", event.target.value)} placeholder="#F2B562, #108DFB" /></Field>
        <Field label="Background" hint="Optional CSS color, for example #f2b562."><input value={settings.background} maxLength={40} onChange={(event) => update("background", event.target.value)} placeholder="Default" /></Field>
      </Card>
      <Card title="Motion & interaction" onReset={() => updateMany({ motion: DEFAULT_SETTINGS.motion, interactive: DEFAULT_SETTINGS.interactive, reaction: DEFAULT_SETTINGS.reaction })}>
        <Field label="Motion"><select value={settings.motion} onChange={(event) => update("motion", event.target.value as PlaygroundSettings["motion"])}>{["auto", "hover", "always", "off"].map((motion) => <option key={motion} value={motion}>{motion}</option>)}</select></Field>
        <label className="wf-play-toggle"><span>Interactive <small>Move, hover, or click the avatar</small></span><input type="checkbox" checked={settings.interactive} onChange={(event) => update("interactive", event.target.checked)} /></label>
        {settings.mode === "avatar" && isProfile && <Field label="Profile reaction"><select value={settings.reaction} onChange={(event) => update("reaction", event.target.value as PlaygroundSettings["reaction"])}><option value="none">Automatic</option><option value="delight">Delight</option><option value="curious">Curious</option><option value="sleepy">Sleepy</option></select></Field>}
      </Card>
      <Card title="Download">
        {settings.mode === "avatar" && !settings.photo ? <div className="wf-play-export-actions"><a className="wf-play-button" href={avatarApiUrl(settings, "svg", true)} download>↓ SVG</a><a className="wf-play-button wf-play-primary" href={avatarApiUrl(settings, "png", true)} download>↓ PNG</a></div> : <p className="wf-play-note">Image export is available for individual generated avatars.</p>}
        <a className="wf-play-text-link" href={buildZipHref(settings.variant, settings.shape, settings.palette)} download>Download {settings.variant === "all" ? "all packs" : settings.variant} as SVG ZIP ↗</a>
        {settings.colors.trim() && <p className="wf-play-note">Pack ZIP uses the selected preset palette, not custom colors.</p>}
        {settings.mode === "avatar" && settings.motion === "hover" && <p className="wf-play-note">The hosted SVG uses automatic motion; hover interactions require the React or web component.</p>}
        {settings.mode === "avatar" && settings.reaction !== "none" && <p className="wf-play-note">PNG exports the neutral pose; reactions are available in SVG and code.</p>}
      </Card>
      <Card title="Use in your project">
        <div className="wf-play-tabs" role="group" aria-label="Code format">{(["react", "rsc", ...(settings.mode === "avatar" ? ["js", "html", ...(photoMode ? [] : ["url"])] : [])] as Target[]).filter((item) => !photoMode || supportsPhoto(item)).map((item) => <button key={item} type="button" aria-pressed={activeTarget === item} data-active={activeTarget === item} onClick={() => setTarget(item)}>{item === "js" ? "JavaScript" : item.toUpperCase()}</button>)}</div>
        <CodeBlock code={activeTarget === "url" && typeof window !== "undefined" ? new URL(snippet, window.location.origin).toString() : snippet} language={activeTarget === "html" ? "html" : activeTarget === "js" ? "js" : activeTarget === "url" ? "bash" : "tsx"} />
        {activeTarget === "url" && settings.motion === "hover" && <p className="wf-play-note">The hosted URL uses automatic motion because the API does not support hover; use React or the web component for hover-only motion.</p>}
        {photoMode && <p className="wf-play-note">JavaScript and URL output only generate avatars. Use React, server component or HTML code to show your photo.</p>}
        {settings.mode === "group" && <p className="wf-play-note">Groups are exported as React or server component code.</p>}
      </Card>
    </div>
  </aside>;
}
