"use client";

import type MatterNS from "matter-js";
import { animatedBundle, loadFieldArt } from "./field-art";
import { desktopFillLimit, mobileFillLimit } from "./hero-lineup";
import type { IceShatterDetail } from "./ice-shatter";
import { createSnowBank } from "./snow-bank";

export type PhysicsPiece = { id: string; name: string; src: string; still: string };
export type LaunchFace = (piece: PhysicsPiece, source: HTMLButtonElement) => void;

type Prop = {
  piece: PhysicsPiece;
  element: HTMLButtonElement;
  img: HTMLImageElement;
  body: MatterNS.Body;
  offsetX: number;
  offsetY: number;
  radius: number;
  lastX: number;
  lastY: number;
  lastAngle: number;
  offscreen: boolean;
  moving: boolean;
  animated: boolean;
  pendingReveal?: boolean;
  drift?: number;
  impactAnimation?: Animation;
  spawned?: boolean;
  fill?: boolean;
  exiting?: boolean;
  fadeTimer?: number;
  removeTimer?: number;
};

type DragBrush = {
  id: number; lastX: number; lastY: number; lastTime: number; vx: number; vy: number;
  lastSpawnX: number; lastSpawnY: number; lastSpawnTime: number; hasSpawned: boolean;
};

type IceShard = {
  element: HTMLDivElement;
  body: MatterNS.Body;
  offsetX: number;
  offsetY: number;
  radius: number;
  lastX: number;
  lastY: number;
  lastAngle: number;
  moving: boolean;
  exiting: boolean;
  fadeTimer?: number;
  removeTimer?: number;
};

const STEP = 1000 / 60;
const MOBILE_BP = 680;
const FILL_VARIATIONS = [0.92, 1.08, 0.98, 0.88, 1.04, 0.96, 1.1, 0.94, 1.02, 0.9, 1.06, 0.97];
const FILL_TILTS = [-13, 11, -9, 14, -7, 10, -12, 8, -14, 9, -10, 13];
// Stagger the two sides independently. Positions run from the outer edge
// to the headline, with heights measured in avatar diameters.
const SIDE_DROPS = [
  [0.64, 0], [0.05, 0.91], [0.92, 1.7], [0.38, 2.65], [0.78, 3.7],
  [0.08, 4.08], [0.55, 5.3], [0.96, 6.42], [0.23, 7.05], [0.7, 8.5],
  [0.16, 0.42], [0.94, 1.02], [0.55, 2.17], [0.02, 3.12], [0.85, 3.65],
  [0.37, 4.73], [0.9, 5.88], [0.05, 6.34], [0.62, 7.68], [0.28, 9.05],
];
const ENTRANCES: readonly [number, number, number, number?][] = [
  [12, 0.08, 0.007, 0.5], [138, 0.05, -0.008], [264, 0.03, 0.006], [48, 0.06, -0.006],
  [176, 0.02, 0.007], [302, -0.03, -0.005], [86, 0.04, 0.006], [214, -0.02, -0.007],
  [340, -0.05, 0.005], [118, -0.04, -0.006], [112, 0.04, 0.006], [334, 0.05, -0.005],
  [208, 0.02, 0.007], [80, -0.04, -0.006], [296, 0.03, 0.005], [170, -0.02, -0.007, 0.75],
  [42, -0.06, 0.006], [258, -0.03, -0.006], [132, -0.05, 0.008], [16, -0.08, -0.007],
];
const ARROW_VELOCITY: Record<string, [number, number]> = {
  ArrowLeft: [-12, -9], ArrowRight: [12, -9], ArrowUp: [0, -18], ArrowDown: [0, 10],
};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function isIceShatterDetail(value: unknown): value is IceShatterDetail {
  if (typeof value !== "object" || value === null) return false;
  const x = Reflect.get(value, "x");
  const y = Reflect.get(value, "y");
  const size = Reflect.get(value, "size");
  return (
    typeof x === "number" && Number.isFinite(x) &&
    typeof y === "number" && Number.isFinite(y) &&
    typeof size === "number" && Number.isFinite(size) && size > 0
  );
}

function preloadAndDecode(url: string, decodedUrls: Set<string>): Promise<void> {
  if (decodedUrls.has(url)) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new window.Image();
    img.decoding = "async";
    const done = () => { decodedUrls.add(url); resolve(); };
    img.onload = () => (typeof img.decode === "function" ? img.decode().then(done, done) : done());
    img.onerror = () => resolve();
    img.src = url;
  });
}

export interface PhysicsSimulationOptions {
  stage: HTMLDivElement;
  pieces: PhysicsPiece[];
  pool?: PhysicsPiece[];
  launchRef?: { current: LaunchFace | null };
  colliderRef?: { current: HTMLElement | null };
  onEntranceComplete: () => void;
  impactCallbackRef: { current: ((intensity: number) => void) | undefined };
  nextLaunchDirRef: { current: -1 | 1 };
  entranceDelayMs: number;
  mountTime: number;
  initialStills: Record<string, string> | null;
  pendingStills: ReturnType<typeof loadFieldArt> | null;
  signal: AbortSignal;
}

export function createPhysicsSimulation(
  Matter: typeof MatterNS,
  { stage, pieces, pool, launchRef, colliderRef, onEntranceComplete, impactCallbackRef,
    nextLaunchDirRef, entranceDelayMs, mountTime, initialStills, pendingStills, signal }: PhysicsSimulationOptions
): () => void {
  const { Bodies, Body, Composite, Constraint, Engine, Events, Sleeping, Vector, Vertices } = Matter;
  const avatarPool = pool?.length ? pool : pieces;
  const baseIds = new Set(pieces.map((p) => p.id));
  const extraPool = avatarPool.filter((i) => !baseIds.has(i.id));
  const fillSource = extraPool.length ? extraPool : avatarPool;
  const baseElements = Array.from(stage.querySelectorAll<HTMLButtonElement>(".field-piece:not(.is-spawned):not(.is-fill)"));
  const baseImgs = baseElements.map((el) => el.querySelector("img") as HTMLImageElement);
  const baseTilts = baseElements.map((el) => ((Number.parseFloat(getComputedStyle(el).getPropertyValue("--tilt")) || 0) * Math.PI) / 180);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const devMem = "deviceMemory" in navigator ? Number((navigator as { deviceMemory?: number }).deviceMemory) : 8;
  const isLowPower = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) || (Number.isFinite(devMem) && devMem <= 4);

  const engine = Engine.create({
    enableSleeping: true,
    gravity: { x: 0, y: 1.12 },
    positionIterations: isLowPower ? 3 : 4,
    velocityIterations: isLowPower ? 2 : 3,
    constraintIterations: 2,
  });

  let props: Prop[] = [];
  const shards: IceShard[] = [];
  const bodyToProp = new Map<number, Prop>();
  const elementToProp = new WeakMap<Element, Prop>();
  let heroColliders: MatterNS.Body[] = [];
  let snowBanks: ReturnType<typeof createSnowBank>[] = [];
  let drag: { joint: MatterNS.Constraint; id: number; prop: Prop; captureTarget: Element } | null = null;
  let brush: DragBrush | null = null;
  const recentQueue: string[] = [];
  const recentSet = new Set<string>();

  let width = 0, height = 0, floor = 0, sideGap = 0, isMobile = false, isInView = true;
  let stageRect = stage.getBoundingClientRect();
  let frame = 0, last = 0, remainder = 0, lastImpactAt = 0, activeSquashes = 0, generation = 0, animatedCount = 0;
  let mobileBatchScheduled = false, arranged = false;
  const decodedUrls = new Set<string>();
  const stills = new Map<string, string>();
  const animations = new Map<string, string>();
  let stillRaw = initialStills;
  let animatedRaw: Record<string, string> | null = null;
  const getBlobUrl = (id: string, fallback: string, cache: Map<string, string>, raw: Record<string, string> | null) => {
    const cached = cache.get(id);
    if (cached) return cached;
    const svg = raw?.[id];
    if (!svg) return fallback;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    cache.set(id, url);
    return url;
  };
  const stillUrl = (piece: PhysicsPiece) => getBlobUrl(piece.id, piece.still, stills, stillRaw);
  const animatedUrl = (piece: PhysicsPiece) => getBlobUrl(piece.id, piece.src, animations, animatedRaw);

  if (!motion.matches) {
    void pendingStills?.then((bundle) => {
      if (!bundle || signal.aborted) return;
      stillRaw = bundle;
      if (stage.clientWidth > MOBILE_BP) {
        if (!arranged) baseImgs.forEach((img, index) => { img.src = stillUrl(pieces[index]); });
        void loadFieldArt(animatedBundle, signal).then((animBundle) => {
          if (animBundle && !signal.aborted) animatedRaw = animBundle;
        });
      }
    });
  }
  let entering = true, actionsBottom = 0, headlineBottom = 0;
  const floorAt = (x: number) => {
    let y = floor;
    for (const bank of snowBanks) y -= bank.elevation(x);
    return y;
  };

  const upgradeQueue: Prop[] = [];
  let upgradeHead = 0;
  const queuedUpgrades = new Set<Prop>();
  let upgradeTimer: number | undefined, settleFallbackTimer: number | undefined;
  let entranceTimer: number | undefined, resizeDebounceTimer: number | undefined;

  const hasMotion = () => {
    for (let i = 0; i < props.length; i++) {
      if (!props[i].body.isSleeping) return true;
    }
    for (let i = 0; i < shards.length; i++) {
      if (!shards[i].body.isSleeping) return true;
    }
    return snowBanks.some(bank => bank.active);
  };

  const resetUpgradeQueue = () => {
    upgradeQueue.length = 0;
    upgradeHead = 0;
    queuedUpgrades.clear();
  };

  const clearTimers = () => {
    window.clearTimeout(upgradeTimer);
    window.clearTimeout(settleFallbackTimer);
    upgradeTimer = settleFallbackTimer = undefined;
  };

  const upgradeProp = (prop: Prop) => {
    if (prop.animated || prop.exiting || motion.matches || prop.piece.src === prop.piece.still) return;
    prop.animated = true;
    animatedCount++;
    const gen = generation;
    const url = animatedUrl(prop.piece);
    preloadAndDecode(url, decodedUrls).then(() => {
      if (gen === generation && !motion.matches && !prop.exiting && prop.img.getAttribute("src") !== url) {
        prop.img.src = url;
      }
    });
  };

  const flushUpgradeQueue = () => {
    upgradeTimer = undefined;
    if (document.hidden || !isInView || motion.matches) return;
    let n = 0;
    while (upgradeHead < upgradeQueue.length && n < 2) {
      const next = upgradeQueue[upgradeHead++];
      queuedUpgrades.delete(next);
      if (!next.exiting && !next.animated) { upgradeProp(next); n++; }
    }
    if (upgradeHead >= upgradeQueue.length) {
      upgradeQueue.length = 0;
      upgradeHead = 0;
    } else {
      upgradeTimer = window.setTimeout(flushUpgradeQueue, 75);
    }
  };

  const enqueueAnimate = (prop: Prop) => {
    if (motion.matches || prop.animated || prop.exiting || queuedUpgrades.has(prop) || prop.piece.src === prop.piece.still) return;
    queuedUpgrades.add(prop);
    upgradeQueue.push(prop);
    if (upgradeTimer === undefined && !document.hidden && isInView) {
      upgradeTimer = window.setTimeout(flushUpgradeQueue, 75);
    }
  };

  const scheduleMobileAnimations = () => {
    if (mobileBatchScheduled || motion.matches) return;
    mobileBatchScheduled = true;
    const candidates = props.filter((p) => !p.exiting && !p.animated && p.piece.src !== p.piece.still).sort((a, b) => a.body.position.y - b.body.position.y);
    const limit = Math.min(Math.max(0, 14 - animatedCount), candidates.length);
    for (let i = 0; i < limit; i++) enqueueAnimate(candidates[i]);
  };

  const createBody = (isBlock: boolean, x: number, y: number, size: number, angle: number, rest: number, fric: number, bScale: number, bIn: number, rIn: number) => {
    const opts = { restitution: rest, friction: fric, frictionAir: 0.011, sleepThreshold: 22 };
    const body = isBlock
      ? Bodies.rectangle(x, y, size * bScale, size * bScale, { ...opts, chamfer: { radius: size * 0.14, quality: 3 } })
      : Bodies.circle(x, y, size * 0.45, opts, 12);
    Body.setInertia(body, body.inertia * (isBlock ? bIn : rIn));
    Body.setAngle(body, angle);
    return body;
  };

  const registerProp = (init: Omit<Prop, "lastX" | "lastY" | "lastAngle">): Prop => {
    const prop: Prop = { ...init, lastX: NaN, lastY: NaN, lastAngle: NaN };
    bodyToProp.set(prop.body.id, prop);
    elementToProp.set(prop.element, prop);
    return prop;
  };

  const syncTransform = (prop: Prop, force = false) => {
    const { body, element } = prop;
    const off = body.position.y + prop.radius < -24;
    if (off && prop.offscreen && !force) return;
    prop.offscreen = off;
    const tx = Math.round((body.position.x - prop.offsetX) * 10) / 10;
    const ty = Math.round((body.position.y - prop.offsetY) * 10) / 10;
    const ang = Math.round(body.angle * 1000) / 1000;
    if (!force && tx === prop.lastX && ty === prop.lastY && ang === prop.lastAngle) return;
    prop.lastX = tx; prop.lastY = ty; prop.lastAngle = ang;
    element.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${ang}rad)`;
  };

  const syncShardTransform = (shard: IceShard, force = false) => {
    const { body, element } = shard;
    const tx = Math.round((body.position.x - shard.offsetX) * 10) / 10;
    const ty = Math.round((body.position.y - shard.offsetY) * 10) / 10;
    const ang = Math.round(body.angle * 1000) / 1000;
    if (!force && tx === shard.lastX && ty === shard.lastY && ang === shard.lastAngle) return;
    shard.lastX = tx; shard.lastY = ty; shard.lastAngle = ang;
    element.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${ang}rad)`;
  };

  const draw = (force = false) => {
    let anyAwake = false;
    let entranceClear = entering;
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      const sleeping = prop.body.isSleeping;
      if (!sleeping) anyAwake = true;
      if (entranceClear && !sleeping && !prop.spawned && drag?.prop !== prop && prop.body.bounds.min.y < actionsBottom) {
        entranceClear = false;
      }
      if (prop.pendingReveal) {
        if (!sleeping && prop.body.position.y < actionsBottom + prop.radius * 1.4) continue;
        prop.pendingReveal = false;
        const current = prop.img.getAttribute("src");
        if (!prop.animated || (current !== prop.piece.src && current !== animations.get(prop.piece.id))) {
          const still = stillUrl(prop.piece);
          if (current !== still) prop.img.src = still;
        }
        prop.element.style.visibility = "";
        if (!motion.matches) prop.img.animate([{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], { duration: 140, easing: "ease-out" });
      }
      const shouldMove = !sleeping || drag?.prop === prop;
      if (shouldMove !== prop.moving) {
        prop.moving = shouldMove;
        if (shouldMove) prop.element.dataset.moving = "";
        else {
          prop.element.removeAttribute("data-moving");
          if (!isMobile && !prop.animated && !prop.exiting) enqueueAnimate(prop);
        }
      } else if (!shouldMove && !force) continue;
      syncTransform(prop, force);
    }
    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i];
      const sleeping = shard.body.isSleeping;
      if (!sleeping) anyAwake = true;
      const shouldMove = !sleeping;
      if (shouldMove !== shard.moving) {
        shard.moving = shouldMove;
        if (shouldMove) shard.element.dataset.moving = "";
        else shard.element.removeAttribute("data-moving");
      } else if (!shouldMove && !force) continue;
      syncShardTransform(shard, force);
    }
    if (entranceClear) {
      entering = false;
      onEntranceComplete();
    }
    if (!anyAwake && isMobile && !mobileBatchScheduled && !motion.matches) scheduleMobileAnimations();
    for (const bank of snowBanks) bank.draw();
    return anyAwake || snowBanks.some(bank => bank.active);
  };

  const guideOpeningDrop = () => {
    const travel = Math.max(1, actionsBottom - headlineBottom);
    for (const prop of props) {
      if (prop.drift === undefined) continue;
      const { body } = prop;
      if (drag?.prop === prop || body.velocity.y < 0 || body.bounds.max.y >= floor) {
        prop.drift = undefined;
        continue;
      }
      const progress = (body.position.y - headlineBottom) / travel;
      if (progress > 0 || body.velocity.y > 18) {
        // Limit the speed of the later drops and curve past the headline.
        const t = clamp(progress, 0, 1);
        const x = t ? prop.drift * t * t * (3 - 2 * t) : body.velocity.x;
        Body.setVelocity(body, { x, y: Math.min(18, body.velocity.y) });
        if (t === 1) prop.drift = undefined;
      }
    }
  };

  const tick = (now: number) => {
    frame = 0;
    remainder += Math.min(Math.max(0, now - last), 40);
    last = now;
    let substeps = 0;
    while (remainder + 0.6 >= STEP && substeps < 2) {
      if (entering && !isMobile) guideOpeningDrop();
      for (const bank of snowBanks) bank.step();
      const animateSnow = !motion.matches;
      for (const prop of props) {
        if (prop.body.isSleeping) continue;
        for (const bank of snowBanks) bank.press(prop.body, prop.radius, animateSnow && drag?.prop !== prop);
      }
      for (const shard of shards) {
        if (shard.body.isSleeping) continue;
        for (const bank of snowBanks) bank.press(shard.body, shard.radius, animateSnow);
      }
      Engine.update(engine, STEP);
      remainder = Math.max(0, remainder - STEP);
      substeps++;
    }
    if (substeps === 2 && remainder > STEP) remainder = 0;
    const anyAwake = substeps > 0 ? draw(false) : hasMotion();
    if ((drag || anyAwake) && !document.hidden && isInView) frame = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame || document.hidden || !isInView || (!drag && !hasMotion())) return;
    last = performance.now();
    remainder = 0;
    frame = requestAnimationFrame(tick);
  };

  const clearPropTimers = (p: Prop) => {
    window.clearTimeout(p.fadeTimer);
    window.clearTimeout(p.removeTimer);
    p.fadeTimer = p.removeTimer = undefined;
  };

  const removeSpawned = (prop: Prop) => {
    clearPropTimers(prop);
    if (prop.animated) animatedCount = Math.max(0, animatedCount - 1);
    bodyToProp.delete(prop.body.id);
    Composite.remove(engine.world, prop.body);
    const idx = props.indexOf(prop);
    if (idx !== -1) props.splice(idx, 1);
    prop.element.remove();
    const { x: px, y: py } = prop.body.position;
    for (let i = 0; i < props.length; i++) {
      const o = props[i];
      if (Math.abs(o.body.position.x - px) < (o.radius + prop.radius) * 2.5 && o.body.position.y <= py + prop.radius * 1.5) {
        Sleeping.set(o.body, false);
      }
    }
    wake();
  };

  const beginExit = (prop: Prop) => {
    if (!prop.spawned || prop.exiting) return;
    prop.impactAnimation?.cancel();
    window.clearTimeout(prop.fadeTimer);
    prop.fadeTimer = undefined;
    prop.exiting = true;
    prop.element.dataset.exiting = "";
    prop.element.style.pointerEvents = "none";
    prop.removeTimer = window.setTimeout(() => removeSpawned(prop), 260);
  };

  const scheduleExit = (prop: Prop, delay?: number) => {
    if (!prop.spawned || prop.exiting) return;
    clearPropTimers(prop);
    prop.fadeTimer = window.setTimeout(() => beginExit(prop), delay ?? 3300 + Math.random() * 1100);
  };

  const clearShardTimers = (s: IceShard) => {
    window.clearTimeout(s.fadeTimer);
    window.clearTimeout(s.removeTimer);
    s.fadeTimer = s.removeTimer = undefined;
  };

  const removeShard = (shard: IceShard) => {
    clearShardTimers(shard);
    Composite.remove(engine.world, shard.body);
    const idx = shards.indexOf(shard);
    if (idx !== -1) shards.splice(idx, 1);
    shard.element.remove();
  };

  const beginShardExit = (shard: IceShard) => {
    if (shard.exiting) return;
    window.clearTimeout(shard.fadeTimer);
    shard.fadeTimer = undefined;
    shard.exiting = true;
    shard.element.dataset.exiting = "";
    shard.removeTimer = window.setTimeout(() => removeShard(shard), 420);
  };

  const clearShards = () => {
    for (let i = 0; i < shards.length; i++) {
      clearShardTimers(shards[i]);
      shards[i].element.remove();
    }
    shards.length = 0;
  };

  const clearDynamicProps = () => {
    clearShards();
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      p.impactAnimation?.cancel();
      if (p.spawned || p.fill) { clearPropTimers(p); p.element.remove(); }
    }
  };

  const stopBrush = () => {
    if (!brush) return;
    const { id } = brush;
    brush = null;
    stage.removeAttribute("data-painting");
    if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
  };

  const releasePointer = () => {
    if (!drag) return;
    const { joint, prop, id, captureTarget } = drag;
    drag = null;
    Composite.remove(engine.world, joint);
    Sleeping.set(prop.body, false);
    if (prop.body.speed > 42) Body.setVelocity(prop.body, Vector.mult(Vector.normalise(prop.body.velocity), 42));
    prop.element.removeAttribute("data-grabbed");
    if (captureTarget.hasPointerCapture(id)) captureTarget.releasePointerCapture(id);
    if (prop.spawned && !prop.exiting) scheduleExit(prop);
  };

  const pickRandomAvatar = (): PhysicsPiece => {
    const len = avatarPool.length;
    const limit = Math.min(6, Math.max(1, len - 1));
    const start = Math.floor(Math.random() * len);
    let chosen = avatarPool[start] ?? avatarPool[0];
    if (len > limit) {
      for (let offset = 0; offset < len; offset++) {
        const candidate = avatarPool[(start + offset) % len];
        if (!recentSet.has(candidate.id)) { chosen = candidate; break; }
      }
    }
    recentQueue.push(chosen.id);
    recentSet.add(chosen.id);
    if (recentQueue.length > limit) {
      const dropped = recentQueue.shift()!;
      if (!recentQueue.includes(dropped)) recentSet.delete(dropped);
    }
    return chosen;
  };

  const createDynamicEl = (piece: PhysicsPiece, size: number, kind: "spawned" | "fill", animated = false, deferSrc = false) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `field-piece is-${kind}`;
    button.dataset.shape = piece.id.startsWith("blocks/") || piece.id.startsWith("stamps/") ? "block" : "round";
    button.style.width = `${size}px`;
    button.setAttribute("aria-label", `Toss ${piece.name}`);
    const picture = document.createElement("picture");
    const source = document.createElement("source");
    source.media = "(prefers-reduced-motion: reduce)";
    source.srcset = piece.still;
    const img = document.createElement("img");
    img.decoding = "async";
    if (!deferSrc) img.src = !motion.matches && animated ? piece.src : stillUrl(piece);
    img.alt = "";
    img.draggable = false;
    picture.append(source, img);
    button.append(picture);
    return { button, img };
  };

  const spawnPiece = (piece: PhysicsPiece, size: number, pos: MatterNS.Vector, angle: number, vel: MatterNS.Vector, spin: number, fromInline = false) => {
    const maxSpawned = isMobile ? 16 : 28;
    let activeCount = 0;
    let oldest: Prop | undefined;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.spawned && !p.exiting) {
        activeCount++;
        if (!oldest && drag?.prop !== p) oldest = p;
      }
    }
    if (activeCount >= maxSpawned && oldest) beginExit(oldest);

    const startAnimated = fromInline && !motion.matches;
    const { button: element, img } = createDynamicEl(piece, size, "spawned", startAnimated);
    if (fromInline) element.classList.add("is-inline-launch");
    element.dataset.moving = "";
    stage.append(element);

    const isBlock = piece.id.startsWith("blocks/") || piece.id.startsWith("stamps/");
    const body = createBody(isBlock, pos.x, pos.y, size, angle, 0.58, 0.42, 0.96, 6.5, 2.6);
    Body.setVelocity(body, vel);
    Body.setAngularVelocity(body, spin * (isBlock ? 0.35 : 0.85));

    const radius = size / 2;
    const prop = registerProp({ piece, element, img, body, offsetX: radius, offsetY: radius, radius, offscreen: false, moving: true, animated: startAnimated, spawned: true });
    if (startAnimated) animatedCount++;
    props.push(prop);
    Composite.add(engine.world, body);
    scheduleExit(prop, fromInline ? 16000 : undefined);
    syncTransform(prop, true);
    wake();
  };

  const spawnIceShatter = (detail: IceShatterDetail, { ICE_SHARD_SHAPES, createIceShardSvg }: typeof import("./ice-shatter")) => {
    stageRect = stage.getBoundingClientRect();
    if (!width || !height || stageRect.width <= 0 || stageRect.height <= 0) return;

    const originX = clamp(detail.x - stageRect.left, sideGap + 14, width - sideGap - 14);
    const originY = clamp(detail.y - stageRect.top, 14, Math.max(24, height - 40));
    const baseSize = clamp(detail.size * 0.62, 13, 21);
    const count = isMobile || isLowPower ? 8 : 10;
    const frag = document.createDocumentFragment();
    const newBodies: MatterNS.Body[] = [];

    for (let i = 0; i < count; i++) {
      const shape = ICE_SHARD_SHAPES[i % ICE_SHARD_SHAPES.length];
      const size = Math.round(baseSize * (0.66 + (i % 4) * 0.14 + Math.random() * 0.16));
      const scale = size / 24;
      const verts = shape.points.map(([px, py]) => ({ x: px * scale, y: py * scale }));
      const centre = Vertices.centre(verts);

      // Fan shards outward from the top-left logo across the hero colliders, avatars, and snowbanks.
      const t = count > 1 ? i / (count - 1) : 0.5;
      const spreadAngle = -0.82 + t * 2.45 + (Math.random() - 0.5) * 0.24;
      const speed = (isMobile ? 4.8 : 6.2) + Math.random() * (isMobile ? 4.8 : 6.8);
      const sx = clamp(originX + Math.cos(spreadAngle) * (detail.size * 0.24), sideGap + size * 0.5, width - sideGap - size * 0.5);
      const sy = Math.max(size * 0.5, originY + Math.sin(spreadAngle) * (detail.size * 0.2));

      const body = Bodies.fromVertices(sx, sy, [verts], {
        restitution: 0.64,
        friction: 0.22,
        frictionAir: 0.007,
        density: 0.0018,
        sleepThreshold: 26,
        label: "ice-shard",
      });

      const initAngle = Math.random() * Math.PI * 2;
      Body.setAngle(body, initAngle);
      const vx = Math.cos(spreadAngle) * speed + (t > 0.22 ? 2.4 : -0.6);
      const vy = Math.sin(spreadAngle) * speed * 0.72 - 2.3 + (Math.random() - 0.5) * 1.4;
      Body.setVelocity(body, { x: vx, y: vy });
      Body.setAngularVelocity(body, (i % 2 === 0 ? 1 : -1) * (0.14 + Math.random() * 0.22));

      const element = document.createElement("div");
      element.className = "field-ice-shard";
      element.setAttribute("aria-hidden", "true");
      element.dataset.moving = "";
      element.style.width = `${size}px`;
      element.style.height = `${size}px`;
      element.style.transformOrigin = `${centre.x.toFixed(1)}px ${centre.y.toFixed(1)}px`;
      element.append(createIceShardSvg(i));
      frag.append(element);

      const shard: IceShard = {
        element,
        body,
        offsetX: centre.x,
        offsetY: centre.y,
        radius: size * 0.45,
        lastX: NaN,
        lastY: NaN,
        lastAngle: NaN,
        moving: true,
        exiting: false,
      };
      shard.fadeTimer = window.setTimeout(() => beginShardExit(shard), 4500 + Math.random() * 1400);
      shards.push(shard);
      newBodies.push(body);
      syncShardTransform(shard, true);
    }

    stage.append(frag);
    Composite.add(engine.world, newBodies);
    wake();
  };

  const handleIceShatter = (event: Event) => {
    if (motion.matches || document.hidden || !isInView || !(event instanceof CustomEvent)) return;
    const detail: unknown = event.detail;
    if (!isIceShatterDetail(detail)) return;
    if (!arranged) { window.clearTimeout(entranceTimer); entranceTimer = undefined; arrange(true); }
    const rect = stage.getBoundingClientRect();
    if (!width || !height || rect.width <= 0 || rect.height <= 0) return;
    event.preventDefault();
    void import("./ice-shatter").then((ice) => {
      if (!signal.aborted && !motion.matches && !document.hidden && isInView) spawnIceShatter(detail, ice);
    }, (error) => console.error("Unable to load ice shatter", error));
  };

  const launchFace: LaunchFace = (piece, source) => {
    if (motion.matches) return;
    if (!arranged) { window.clearTimeout(entranceTimer); entranceTimer = undefined; arrange(true); }
    if (!width || !height) return;
    const bounds = source.getBoundingClientRect();
    stageRect = stage.getBoundingClientRect();
    const style = getComputedStyle(source);
    const matrix = new DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform);
    const size = Number.parseFloat(style.width) * Math.hypot(matrix.a, matrix.b);
    if (!Number.isFinite(size) || size <= 0) return;
    const x = bounds.left + bounds.width / 2 - stageRect.left;
    const y = bounds.top + bounds.height / 2 - stageRect.top;
    const dir = nextLaunchDirRef.current;
    nextLaunchDirRef.current = dir === 1 ? -1 : 1;
    const boost = dir * (width / 2 - x) > 0 ? Math.min(1.6, Math.abs(width / 2 - x) * 0.014) : 0;
    spawnPiece(
      piece, size, { x, y }, Math.atan2(matrix.b, matrix.a),
      { x: dir * (4.1 + boost + (Math.random() - 0.5) * 0.45), y: -4.35 - (boost > 0 ? 0.35 : 0) + (Math.random() - 0.5) * 0.35 },
      dir * 0.067, true
    );
  };

  const buildHeroColliders = (bounds: DOMRect): MatterNS.Body[] => {
    const target = colliderRef?.current;
    actionsBottom = target ? target.getBoundingClientRect().bottom - bounds.top : height / 2;
    if (!target || !width || !height || width <= MOBILE_BP) return [];
    const els = getComputedStyle(target).flexDirection === "column"
      ? Array.from(target.querySelectorAll<HTMLElement>("[data-collider-pill]"))
      : [target];
    const bodies: MatterNS.Body[] = [];
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width < 12 || r.height < 12) continue;
      bodies.push(Bodies.rectangle(
        r.left + r.width / 2 - bounds.left, r.top + r.height / 2 - bounds.top, r.width, r.height,
        { isStatic: true, restitution: 0.62, friction: 0.06, frictionStatic: 0.05, chamfer: { radius: Math.max(4, Math.min(r.height, r.width) / 2 - 1), quality: 6 }, label: "hero-collider" }
      ));
    }
    return bodies;
  };

  const syncHeroColliders = () => {
    if (!arranged) return;
    if (heroColliders.length) Composite.remove(engine.world, heroColliders);
    stageRect = stage.getBoundingClientRect();
    heroColliders = buildHeroColliders(stageRect);
    if (heroColliders.length) Composite.add(engine.world, heroColliders);
  };

  const squashSticker = (body: MatterNS.Body, normal: MatterNS.Vector, speed: number) => {
    if (body.isStatic || drag?.prop.body === body || activeSquashes >= (isMobile || isLowPower ? 4 : 8)) return;
    const prop = bodyToProp.get(body.id);
    if (!prop || prop.exiting || prop.offscreen || prop.impactAnimation?.playState === "running") return;
    const angle = Math.atan2(normal.y, normal.x) - body.angle - Math.PI / 2;
    const sq = Math.min(0.075, speed * 0.004);
    const def = (x: number, y: number) => `rotate(${angle}rad) scale(${x}, ${y}) rotate(${-angle}rad)`;
    activeSquashes++;
    const anim = prop.img.animate(
      [{ transform: def(1, 1) }, { transform: def(1 + sq * 0.55, 1 - sq), offset: 0.14 }, { transform: def(1 - sq * 0.2, 1 + sq * 0.35), offset: 0.5 }, { transform: def(1, 1) }],
      { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
    anim.onfinish = anim.oncancel = () => { activeSquashes = Math.max(0, activeSquashes - 1); };
    prop.impactAnimation = anim;
  };

  const nudgeOffCollider = (pair: MatterNS.Pair, active: boolean) => {
    const isA = pair.bodyA.label === "hero-collider";
    if (!isA && pair.bodyB.label !== "hero-collider") return 0;
    const collider = isA ? pair.bodyA : pair.bodyB;
    const dyn = isA ? pair.bodyB : pair.bodyA;
    if (dyn.isStatic || (active && drag?.prop.body === dyn)) return 0;
    if (dyn.position.y < collider.position.y && Math.abs(dyn.velocity.x) < (active ? 0.65 : 0.85) && (!active || Math.abs(dyn.velocity.y) < 0.65)) {
      const side = dyn.position.x <= collider.position.x ? -1 : 1;
      Body.setVelocity(dyn, { x: side * (active ? 1.4 : 1.35 + Math.random() * 0.7), y: Math.min(dyn.velocity.y, active ? -0.5 : -1.1) });
      Body.setAngularVelocity(dyn, side * (active ? 0.04 : 0.045));
    }
    return !active && dyn.speed > 1.35 ? Math.min(1, dyn.speed / 14) : 0;
  };

  const handleCollision = (event: MatterNS.IEventCollision<MatterNS.Engine>) => {
    let strongest = 0;
    for (let i = 0; i < event.pairs.length; i++) {
      const pair = event.pairs[i];
      const { bodyA, bodyB, normal } = pair.collision;
      if (bodyA.label === "snow" || bodyB.label === "snow") {
        // Matter normally takes the higher restitution, which would keep the hard floor bounce.
        pair.restitution = 0.04;
        continue;
      }
      if (motion.matches) continue;
      const closing = (bodyB.velocity.x - bodyA.velocity.x) * normal.x + (bodyB.velocity.y - bodyA.velocity.y) * normal.y;
      if (closing >= 7) { squashSticker(bodyA, normal, closing); squashSticker(bodyB, normal, closing); }
      if (heroColliders.length) strongest = Math.max(strongest, nudgeOffCollider(pair, false));
    }
    if (strongest > 0) {
      const now = performance.now();
      if (now - lastImpactAt >= 95) { lastImpactAt = now; impactCallbackRef.current?.(strongest); }
    }
  };

  const handleActiveCollision = (event: MatterNS.IEventCollision<MatterNS.Engine>) => {
    if (!heroColliders.length || motion.matches) return;
    for (let i = 0; i < event.pairs.length; i++) nudgeOffCollider(event.pairs[i], true);
  };

  const spawnTrailPiece = (pos: MatterNS.Vector, vx: number, vy: number) => {
    if (!avatarPool.length) return;
    const baseSize = width <= MOBILE_BP ? clamp(width * 0.108, 38, 56) : clamp(width * 0.06, 46, 88);
    const size = Math.round(baseSize * (0.84 + Math.random() * 0.3));
    const r = size / 2;
    const cx = clamp(pos.x + (Math.random() - 0.5) * 14, sideGap + r, width - sideGap - r);
    let cy = clamp(pos.y + (Math.random() - 0.5) * 14, r, floorAt(cx) - r);
    for (const c of heroColliders) {
      if (cx + r * 0.7 > c.bounds.min.x && cx - r * 0.7 < c.bounds.max.x && cy + r * 0.7 > c.bounds.min.y && cy - r * 0.7 < c.bounds.max.y) {
        cy = Math.max(r, c.bounds.min.y - r - 4);
      }
    }
    const launch = { x: vx * 0.34 + (Math.random() - 0.5) * 2.8, y: Math.min(6, vy * 0.28 - 2.6 - Math.random() * 2.2) };
    const spd = Math.hypot(launch.x, launch.y);
    if (spd > 18) { launch.x *= 18 / spd; launch.y *= 18 / spd; }
    spawnPiece(pickRandomAvatar(), size, { x: cx, y: cy }, ((Math.random() - 0.5) * 28 * Math.PI) / 180, launch, (Math.abs(vx) > 0.5 ? Math.sign(vx) * 0.045 : 0) + (Math.random() - 0.5) * 0.09);
  };

  function arrange(drop: boolean) {
    arranged = true; generation++; clearTimers();
    resetUpgradeQueue();
    animatedCount = activeSquashes = 0; mobileBatchScheduled = false;
    stopBrush(); releasePointer(); clearDynamicProps(); bodyToProp.clear();
    Composite.clear(engine.world, false); Engine.clear(engine); heroColliders = [];

    width = stage.clientWidth;
    height = stage.clientHeight;
    floor = height - Number.parseFloat(getComputedStyle(stage).paddingBottom);
    sideGap = Math.min(16, width * 0.015);
    isMobile = width <= MOBILE_BP;
    engine.positionIterations = isMobile || isLowPower ? 3 : 4;
    engine.velocityIterations = isMobile || isLowPower ? 2 : 3;
    stageRect = stage.getBoundingClientRect();

    // Batch all layout reads before mutating snowbank canvases to avoid forced synchronous reflows.
    const metrics = baseElements.map((el) => ({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth }));
    const avgSize = metrics.length ? metrics.reduce((s, m) => s + m.width, 0) / metrics.length : 44;
    const colliderRect = colliderRef?.current?.getBoundingClientRect();
    const colliderWidth = colliderRef?.current?.offsetWidth ?? 0;
    const headline = stage.parentElement?.querySelector(".wf-headline")?.getBoundingClientRect();
    heroColliders = buildHeroColliders(stageRect);

    const banks = Array.from(stage.parentElement?.querySelectorAll<HTMLElement>(".wf-snow") ?? []).filter(el => el.offsetHeight > 0);
    for (const bank of snowBanks) bank.reset();
    snowBanks = banks.map(el => createSnowBank(Matter, el, width, floor, isMobile || isLowPower));

    let extraCount = 0;
    if (avgSize > 0 && fillSource.length) {
      const bottomSpace = Math.max(0, floor - (colliderRect && colliderRect.height > 0 ? colliderRect.bottom - stageRect.top : height * 0.56));
      const targetDepth = Math.max(0, bottomSpace - clamp(bottomSpace * 0.24, 48, 72));
      extraCount = clamp(Math.round((Math.max(120, width - sideGap * 2) * targetDepth) / (avgSize * avgSize * 0.98)) - baseElements.length, 0, isMobile ? mobileFillLimit : desktopFillLimit);
    }

    const usableW = Math.max(120, width - sideGap * 2);
    // Keep whole faces in the gutters, including their rotated corners.
    headlineBottom = headline ? headline.bottom - stageRect.top : actionsBottom;
    const gutter = (usableW - Math.max(headline?.width ?? width, colliderWidth)) / 2 - 20;
    const spacing = Math.max(avgSize, ...metrics.map(m => m.width)) * 1.1;
    const dropAtSides = !isMobile && gutter >= spacing;
    const deferReveal = drop && !dropAtSides;
    const fillCols = clamp(Math.floor((usableW - avgSize * 0.6) / (avgSize * 1.24)) + 1, 4, 7);
    const fillRowStep = Math.max(82, avgSize * 1.9);
    const fillStart = 340 + avgSize * 1.85;
    const wallPad = Math.max(740, spacing * 21, (extraCount ? fillStart + Math.floor((extraCount - 1) / fillCols) * fillRowStep + 40 : 340) + 320);
    const wallY = height / 2 - (wallPad - 140) / 2;
    const border = { isStatic: true, friction: 0.5, restitution: 0.55 };
    const walls = [
      Bodies.rectangle(sideGap - 70, wallY, 140, height + wallPad, border),
      Bodies.rectangle(width - sideGap + 70, wallY, 140, height + wallPad, border),
      Bodies.rectangle(width / 2, floor + 70, width + 280, 140, border),
      ...snowBanks.map(bank => bank.body),
    ];

    const baseProps = baseElements.map((element, i) => {
      const piece = pieces[i], img = baseImgs[i], m = metrics[i], size = m.width, r = size / 2;
      const [offset, drift, spin, tiltScale] = ENTRANCES[i % ENTRANCES.length];
      const tilt = baseTilts[i] ?? 0;
      const x = isMobile ? clamp(m.left, sideGap + r, width - sideGap - r) : m.left;
      const y = drop ? -size * 0.74 - (offset + (isMobile && i === 10 ? 76 : 0)) : m.top;
      const isBlock = element.dataset.shape === "block";
      const body = createBody(isBlock, x, y, size, drop && isBlock ? tilt * (tiltScale ?? 0.12) : tilt, 0.55, 0.43, 0.98, 7, 2.65);
      if (drop) {
        Body.setVelocity(body, { x: drift * (dropAtSides ? 6 : Math.min(1, width / 720)), y: 1.75 });
        Body.setAngularVelocity(body, spin * (isBlock ? 0.12 : 0.63));
      } else if (!isMobile) {
        Body.setPosition(body, { x, y: floorAt(x) - (body.bounds.max.y - body.position.y) });
        Sleeping.set(body, true);
      }
      const current = img.getAttribute("src");
      const keepAnim = !drop && !motion.matches && !isMobile && (current === piece.src || current === animatedUrl(piece));
      if (!deferReveal) {
        const still = stillUrl(piece);
        if (!keepAnim && current !== still) img.src = still;
      }
      if (keepAnim) animatedCount++;
      element.removeAttribute("data-moving");
      return registerProp({ piece, element, img, body, offsetX: m.left + r, offsetY: m.top + r, radius: r, offscreen: drop, moving: false, animated: keepAnim });
    });

    const fillProps: Prop[] = [];
    if (extraCount > 0) {
      const frag = document.createDocumentFragment();
      for (let k = 0; k < extraCount; k++) {
        const piece = fillSource[k % fillSource.length];
        const size = Math.round(avgSize * FILL_VARIATIONS[k % FILL_VARIATIONS.length]);
        const r = size / 2;
        const { button: element, img } = createDynamicEl(piece, size, "fill", false, deferReveal);
        frag.append(element);
        const isBlock = piece.id.startsWith("blocks/") || piece.id.startsWith("stamps/");
        const tilt = (FILL_TILTS[k % FILL_TILTS.length] * Math.PI) / 180;
        const row = Math.floor(k / fillCols), col = k % fillCols;
        const colCount = Math.min(fillCols, extraCount - row * fillCols);
        const baseT = colCount <= 1 ? 0.5 : col / (colCount - 1);
        const stagger = row % 2 === 1 && colCount === fillCols ? 0.42 / fillCols : 0;
        const t = clamp(baseT * (1 - stagger) + stagger * 0.5, 0.02, 0.98);
        const x = clamp(sideGap + size * 0.55 + t * Math.max(0, usableW - size * 1.1), sideGap + r, width - sideGap - r);
        const y = drop ? -size * 0.74 - (fillStart + row * fillRowStep + ((col * 17 + row * 13) % 28)) : floor - r;
        const body = createBody(isBlock, x, y, size, drop && isBlock ? tilt * 0.12 : tilt, 0.55, 0.43, 0.98, 7, 2.65);
        if (drop) {
          Body.setVelocity(body, { x: ((width / 2 - x) / width) * 0.14, y: 1.75 });
          Body.setAngularVelocity(body, (k % 2 ? -1 : 1) * 0.0065 * (isBlock ? 0.12 : 0.63));
        }
        fillProps.push(registerProp({ piece, element, img, body, offsetX: r, offsetY: r, radius: r, offscreen: drop, moving: false, animated: false, fill: true }));
      }
      stage.append(frag);
    }

    props = [...baseProps, ...fillProps];
    if (drop && dropAtSides) {
      // Alternate the sides of the second wave so it doesn't mirror the first.
      props.forEach((prop, i) => {
        const extra = i - baseProps.length;
        const index = extra < 0 ? i : Math.floor(extra / 2) + (extra % 2) * 10;
        const [position, delay] = SIDE_DROPS[index];
        const fromLeft = extra < 0 ? index < 10 : extra % 2 === 1;
        const distance = sideGap + spacing / 2 + position * (gutter - spacing);
        Body.setPosition(prop.body, {
          x: fromLeft ? distance : width - distance,
          y: -spacing * (0.7 + delay + (extra < 0 ? 0 : 9.8)),
        });
        prop.drift = (fromLeft ? 1 : -1) * position * clamp(width / 150, 5, 13);
      });
    }
    for (const prop of props) {
      prop.pendingReveal = deferReveal;
      prop.element.style.visibility = prop.pendingReveal ? "hidden" : "";
      // Warm the network still while hidden. Do not call stillUrl() here — that
      // would eagerly create blob URLs from the SVG bundle. Reveal still assigns
      // the source (and keeps the animated-source check) without waiting on load.
      if (prop.pendingReveal && !stills.has(prop.piece.id) && !stillRaw?.[prop.piece.id]) {
        void preloadAndDecode(prop.piece.still, decodedUrls);
      }
    }

    if (!drop && (isMobile || extraCount > 0)) {
      const stepX = Math.max(32, avgSize * 0.96);
      const perRow = Math.max(4, Math.floor(usableW / stepX));
      const stepY = Math.max(28, avgSize * 0.86);
      props.forEach((p, idx) => {
        const row = Math.floor(idx / perRow), col = idx % perRow;
        const rc = Math.min(perRow, props.length - row * perRow);
        const rawX = width / 2 - ((rc - 1) * stepX) / 2 + col * stepX + (row % 2 ? (rc < perRow ? 0 : stepX * 0.22) : -stepX * 0.12);
        const x = clamp(rawX, sideGap + p.radius, width - sideGap - p.radius);
        Body.setPosition(p.body, { x, y: floorAt(x) - row * stepY - (p.body.bounds.max.y - p.body.position.y) });
        Sleeping.set(p.body, true);
      });
    }

    Composite.add(engine.world, [...walls, ...heroColliders, ...props.map((p) => p.body)]);
    if (!drop) {
      for (const bank of snowBanks) {
        for (const prop of props) bank.press(prop.body, prop.radius, false);
      }
    }
    draw(true);
    stage.dataset.ready = "";
    wake();

    if (!motion.matches) {
      const activate = () => {
        if (isMobile) scheduleMobileAnimations();
        else for (let i = 0; i < props.length; i++) if (!props[i].animated && !props[i].exiting) enqueueAnimate(props[i]);
      };
      if (!drop) activate();
      else {
        const gen = generation;
        settleFallbackTimer = window.setTimeout(() => { settleFallbackTimer = undefined; if (gen === generation && !motion.matches) activate(); }, isMobile ? 2500 : 2100);
      }
    }
  }

  const pointerPos = (e: PointerEvent) => ({ x: e.clientX - stageRect.left, y: e.clientY - stageRect.top });
  const hit = (t: EventTarget | null) => {
    if (!(t instanceof Element)) return undefined;
    const el = t.closest(".field-piece");
    return el ? elementToProp.get(el) : undefined;
  };

  const grab = (e: PointerEvent) => {
    if (drag || brush || e.button !== 0) return;
    if (!arranged) { window.clearTimeout(entranceTimer); entranceTimer = undefined; arrange(!motion.matches); }
    stageRect = stage.getBoundingClientRect();
    const prop = hit(e.target);
    const anchor = pointerPos(e);
    if (prop) {
      if (prop.exiting) return;
      prop.impactAnimation?.cancel();
      if (prop.spawned) clearPropTimers(prop);
      upgradeProp(prop);
      Sleeping.set(prop.body, false);
      const joint = Constraint.create({ pointA: anchor, bodyB: prop.body, pointB: Vector.sub(anchor, prop.body.position), stiffness: 0.26, damping: 0.14, length: 0 });
      Composite.add(engine.world, joint);
      drag = { joint, id: e.pointerId, prop, captureTarget: prop.element };
      prop.element.setPointerCapture(e.pointerId);
      prop.element.dataset.grabbed = "";
      wake();
      return;
    }
    if (!avatarPool.length) return;
    brush = { id: e.pointerId, lastX: anchor.x, lastY: anchor.y, lastTime: performance.now(), vx: 0, vy: 0, lastSpawnX: anchor.x, lastSpawnY: anchor.y, lastSpawnTime: 0, hasSpawned: false };
    stage.setPointerCapture(e.pointerId);
  };

  const move = (e: PointerEvent) => {
    if (brush?.id === e.pointerId) {
      const pos = pointerPos(e), now = performance.now(), dt = Math.max(8, now - brush.lastTime);
      brush.vx = brush.vx * 0.55 + (((pos.x - brush.lastX) / dt) * STEP) * 0.45;
      brush.vy = brush.vy * 0.55 + (((pos.y - brush.lastY) / dt) * STEP) * 0.45;
      brush.lastX = pos.x; brush.lastY = pos.y; brush.lastTime = now;
      const dist = Math.hypot(pos.x - brush.lastSpawnX, pos.y - brush.lastSpawnY);
      if (!brush.hasSpawned ? dist >= 6 : dist >= 58 && now - brush.lastSpawnTime >= 65) {
        brush.hasSpawned = true; brush.lastSpawnX = pos.x; brush.lastSpawnY = pos.y; brush.lastSpawnTime = now;
        stage.dataset.painting = "";
        spawnTrailPiece(pos, brush.vx, brush.vy);
      }
      return;
    }
    if (drag?.id !== e.pointerId) return;
    const anchor = pointerPos(e), { radius } = drag.prop;
    const x = clamp(anchor.x, sideGap + radius, width - sideGap - radius);
    drag.joint.pointA = { x, y: clamp(anchor.y, radius, floorAt(x) - radius) };
    Sleeping.set(drag.prop.body, false);
    wake();
  };

  const end = (e: PointerEvent) => {
    if (brush?.id === e.pointerId) stopBrush();
    else if (drag?.id === e.pointerId) releasePointer();
  };

  const toss = (prop: Prop, x: number, y: number) => {
    if (prop.exiting) return;
    if (prop.spawned) scheduleExit(prop);
    upgradeProp(prop);
    Sleeping.set(prop.body, false);
    Body.setVelocity(prop.body, { x, y });
    Body.setAngularVelocity(prop.body, Math.sign(x) * 0.09);
    wake();
  };

  const keyboard = (e: KeyboardEvent) => {
    const prop = hit(e.target), vel = ARROW_VELOCITY[e.key];
    if (prop && vel) { e.preventDefault(); toss(prop, ...vel); }
  };
  const activate = (e: MouseEvent) => {
    const prop = hit(e.target);
    if (prop && e.detail === 0) toss(prop, prop.body.position.x < width / 2 ? 10 : -10, -14);
  };
  const pauseLoop = () => { cancelAnimationFrame(frame); frame = 0; window.clearTimeout(upgradeTimer); upgradeTimer = undefined; };
  const resumeLoop = () => {
    if (document.hidden || !isInView) return;
    wake();
    if (upgradeHead < upgradeQueue.length && upgradeTimer === undefined && !motion.matches) upgradeTimer = window.setTimeout(flushUpgradeQueue, 75);
  };
  const visibility = () => { if (document.hidden) { stopBrush(); releasePointer(); pauseLoop(); } else resumeLoop(); };
  const refreshStageRect = () => { if (drag || brush) stageRect = stage.getBoundingClientRect(); };

  const intersection = typeof IntersectionObserver !== "undefined"
    ? new IntersectionObserver((entries) => {
        const vis = entries.some((e) => e.isIntersecting);
        if (vis !== isInView) { isInView = vis; if (vis) resumeLoop(); else pauseLoop(); }
      }, { threshold: 0.01 })
    : null;

  const resize = new ResizeObserver((entries) => {
    if (!arranged) return;
    const nw = stage.clientWidth, nh = stage.clientHeight;
    if (Math.abs(nw - width) >= 2 || Math.abs(nh - height) >= 2) {
      window.clearTimeout(resizeDebounceTimer);
      resizeDebounceTimer = window.setTimeout(() => { resizeDebounceTimer = undefined; if (stage.clientWidth !== width || stage.clientHeight !== height) arrange(false); }, 120);
    } else if (entries.some((e) => e.target !== stage)) syncHeroColliders();
  });

  const syncMotion = () => {
    if (!motion.matches) return;
    window.clearTimeout(entranceTimer); entranceTimer = undefined;
    arrange(false);
  };

  Events.on(engine, "collisionStart", handleCollision);
  Events.on(engine, "collisionActive", handleActiveCollision);

  const remainingDelay = Math.max(0, entranceDelayMs - (performance.now() - mountTime));
  if (motion.matches || remainingDelay <= 0) arrange(!motion.matches);
  else entranceTimer = window.setTimeout(() => { entranceTimer = undefined; arrange(true); }, remainingDelay);
  const colliderSettleTimer = window.setTimeout(syncHeroColliders, Math.max(remainingDelay + 520, 1050));

  if (launchRef) launchRef.current = launchFace;
  intersection?.observe(stage);
  resize.observe(stage);
  if (colliderRef?.current) resize.observe(colliderRef.current);
  motion.addEventListener("change", syncMotion);
  stage.addEventListener("pointerdown", grab);
  stage.addEventListener("pointermove", move);
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
  stage.addEventListener("lostpointercapture", end);
  stage.addEventListener("keydown", keyboard);
  stage.addEventListener("click", activate);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("scroll", refreshStageRect, { capture: true, passive: true });
  window.addEventListener("winkfold:ice-shatter", handleIceShatter);

  return () => {
    generation++;
    for (const url of stills.values()) URL.revokeObjectURL(url);
    for (const url of animations.values()) URL.revokeObjectURL(url);
    if (launchRef?.current === launchFace) launchRef.current = null;
    window.clearTimeout(entranceTimer); window.clearTimeout(colliderSettleTimer); window.clearTimeout(resizeDebounceTimer);
    clearTimers();
    Events.off(engine, "collisionStart", handleCollision);
    Events.off(engine, "collisionActive", handleActiveCollision);
    intersection?.disconnect(); resize.disconnect();
    motion.removeEventListener("change", syncMotion);
    stage.removeEventListener("pointerdown", grab); stage.removeEventListener("pointermove", move);
    stage.removeEventListener("pointerup", end); stage.removeEventListener("pointercancel", end);
    stage.removeEventListener("lostpointercapture", end); stage.removeEventListener("keydown", keyboard);
    stage.removeEventListener("click", activate); document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("scroll", refreshStageRect, { capture: true });
    window.removeEventListener("winkfold:ice-shatter", handleIceShatter);
    stopBrush(); releasePointer(); clearDynamicProps(); bodyToProp.clear();
    for (const bank of snowBanks) bank.reset();
    cancelAnimationFrame(frame); Composite.clear(engine.world, false); Engine.clear(engine);
    delete stage.dataset.ready;
  };
}
