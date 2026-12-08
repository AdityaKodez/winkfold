"use client";

import { memo, useEffect, useRef } from "react";
import type MatterNS from "matter-js";
import "./physics-field.css";

type Piece = { id: string; name: string; src: string; still: string };
export type LaunchFace = (piece: Piece, source: HTMLButtonElement) => void;

type Prop = {
  piece: Piece;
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
  impactAnimation?: Animation;
  spawned?: boolean;
  mobileFill?: boolean;
  exiting?: boolean;
  fadeTimer?: number;
  removeTimer?: number;
};

type DragBrush = {
  id: number;
  lastX: number;
  lastY: number;
  lastTime: number;
  vx: number;
  vy: number;
  lastSpawnX: number;
  lastSpawnY: number;
  lastSpawnTime: number;
  hasSpawned: boolean;
};

const STEP = 1000 / 60;
const MAX_SUBSTEPS = 2;
const FIRST_SPAWN_DISTANCE = 6;
const TRAIL_SPAWN_DISTANCE = 58;
const TRAIL_SPAWN_COOLDOWN_MS = 65;
const SPAWN_LIFETIME_MIN_MS = 3300;
const SPAWN_LIFETIME_SPREAD_MS = 1100;
const SPAWN_EXIT_MS = 380;
const MAX_SPAWNED_DESKTOP = 28;
const MAX_SPAWNED_MOBILE = 16;
const IMPACT_THROTTLE_MS = 95;
const MOBILE_BREAKPOINT = 680;
const MAX_MOBILE_FILL = 36;
const MOBILE_ANIMATED_BUDGET = 14;
const UPGRADE_BATCH = 2;
const UPGRADE_INTERVAL_MS = 75;
const CIRCLE_SIDES = 12;
const BLOCK_CHAMFER_QUALITY = 3;
const COLLIDER_CHAMFER_QUALITY = 6;
const MOBILE_FILL_VARIATIONS = [0.92, 1.08, 0.98, 0.88, 1.04, 0.96, 1.1, 0.94, 1.02, 0.9, 1.06, 0.97];
const MOBILE_FILL_TILTS = [-13, 11, -9, 14, -7, 10, -12, 8, -14, 9, -10, 13];

const decodedAnimatedUrls = new Set<string>();

function preloadAndDecode(url: string): Promise<void> {
  if (decodedAnimatedUrls.has(url)) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new window.Image();
    img.decoding = "async";
    const finish = () => {
      decodedAnimatedUrls.add(url);
      resolve();
    };
    img.onload = () => (typeof img.decode === "function" ? img.decode().then(finish, finish) : finish());
    img.onerror = () => resolve();
    img.src = url;
  });
}

// Edges-in rhythmic cascade with 3-tier vertical staggering so 20 stickers rain down cleanly.
const ENTRANCES = [
  { offset: 12, drift: 0.08, spin: 0.007, blockTiltScale: 0.5 }, { offset: 138, drift: 0.05, spin: -0.008 },
  { offset: 264, drift: 0.03, spin: 0.006 }, { offset: 48, drift: 0.06, spin: -0.006 },
  { offset: 176, drift: 0.02, spin: 0.007 }, { offset: 302, drift: -0.03, spin: -0.005 },
  { offset: 86, drift: 0.04, spin: 0.006 }, { offset: 214, drift: -0.02, spin: -0.007 },
  { offset: 340, drift: -0.05, spin: 0.005 }, { offset: 118, drift: -0.04, spin: -0.006 },
  { offset: 112, drift: 0.04, spin: 0.006 }, { offset: 334, drift: 0.05, spin: -0.005 },
  { offset: 208, drift: 0.02, spin: 0.007 }, { offset: 80, drift: -0.04, spin: -0.006 },
  { offset: 296, drift: 0.03, spin: 0.005 }, { offset: 170, drift: -0.02, spin: -0.007, blockTiltScale: 0.75 },
  { offset: 42, drift: -0.06, spin: 0.006 }, { offset: 258, drift: -0.03, spin: -0.006 },
  { offset: 132, drift: -0.05, spin: 0.008 }, { offset: 16, drift: -0.08, spin: -0.007 },
];
const BASE_MAX_ENTRANCE_OFFSET = 340;

const ARROW_VELOCITY: Record<string, [number, number]> = {
  ArrowLeft: [-12, -9],
  ArrowRight: [12, -9],
  ArrowUp: [0, -18],
  ArrowDown: [0, 10],
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const PhysicsField = memo(function PhysicsField({
  pieces,
  pool,
  launchRef,
  colliderRef,
  onColliderImpact,
  entranceDelayMs = 380,
}: {
  pieces: Piece[];
  pool?: Piece[];
  launchRef?: { current: LaunchFace | null };
  colliderRef?: { current: HTMLElement | null };
  onColliderImpact?: (intensity: number) => void;
  entranceDelayMs?: number;
}) {
  const field = useRef<HTMLDivElement>(null);
  const impactCallbackRef = useRef(onColliderImpact);
  const nextLaunchDirRef = useRef<-1 | 1>(-1);

  useEffect(() => {
    impactCallbackRef.current = onColliderImpact;
  }, [onColliderImpact]);

  useEffect(() => {
    const stageEl = field.current;
    if (!stageEl) return;
    const stage = stageEl;
    let disposed = false;
    let teardown: (() => void) | undefined;
    const mountTime = performance.now();

    // Load matter-js asynchronously so it stays off the hero's initial critical JS bundle.
    import("matter-js").then(({ default: Matter }) => {
      if (disposed) return;
      const { Bodies, Body, Composite, Constraint, Engine, Events, Sleeping, Vector } = Matter;

      const avatarPool = pool && pool.length > 0 ? pool : pieces;
      const basePieceIds = new Set(pieces.map((p) => p.id));
      const extraMobilePool = avatarPool.filter((item) => !basePieceIds.has(item.id));
      const mobileFillSource = extraMobilePool.length > 0 ? extraMobilePool : avatarPool;
      const baseElements = Array.from(
        stage.querySelectorAll<HTMLButtonElement>(".field-piece:not(.is-spawned):not(.is-mobile-fill)")
      );
      const baseImgs = baseElements.map((el) => el.querySelector("img") as HTMLImageElement);
      const baseTilts = baseElements.map(
        (el) => ((Number.parseFloat(getComputedStyle(el).getPropertyValue("--tilt")) || 0) * Math.PI) / 180
      );
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const deviceMemory =
        "deviceMemory" in navigator ? Number((navigator as { deviceMemory?: number }).deviceMemory) : 8;
      const isLowPower =
        (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) ||
        (Number.isFinite(deviceMemory) && deviceMemory <= 4);

      const engine = Engine.create({
        enableSleeping: true,
        gravity: { x: 0, y: 1.12 },
        positionIterations: isLowPower ? 3 : 4,
        velocityIterations: isLowPower ? 2 : 3,
        constraintIterations: 2,
      });

      let props: Prop[] = [];
      const bodyToProp = new Map<number, Prop>();
      const elementToProp = new WeakMap<Element, Prop>();
      let heroColliders: MatterNS.Body[] = [];
      let drag: {
        joint: MatterNS.Constraint;
        id: number;
        prop: Prop;
        captureTarget: Element;
      } | null = null;
      let brush: DragBrush | null = null;
      const recentIds: string[] = [];

      let width = 0;
      let height = 0;
      let floor = 0;
      let sideGap = 0;
      let isMobile = false;
      let isInView = true;
      let stageRect = stage.getBoundingClientRect();
      let frame = 0;
      let last = 0;
      let remainder = 0;
      let lastImpactAt = 0;
      let activeSquashes = 0;
      let generation = 0;
      let animatedCount = 0;
      let mobileBatchScheduled = false;
      let arranged = false;

      const upgradeQueue: Prop[] = [];
      const queuedUpgrades = new Set<Prop>();
      let upgradeTimer: number | undefined;
      let settleFallbackTimer: number | undefined;
      let entranceTimer: number | undefined;
      let resizeDebounceTimer: number | undefined;

      function clearTimers() {
        window.clearTimeout(upgradeTimer);
        window.clearTimeout(settleFallbackTimer);
        upgradeTimer = settleFallbackTimer = undefined;
      }

      function upgradePropToAnimated(prop: Prop) {
        if (prop.animated || prop.exiting || motion.matches || prop.piece.src === prop.piece.still) return;
        prop.animated = true;
        animatedCount++;
        const gen = generation;
        preloadAndDecode(prop.piece.src).then(() => {
          if (gen !== generation || motion.matches || prop.exiting) return;
          if (prop.img.getAttribute("src") !== prop.piece.src) prop.img.src = prop.piece.src;
        });
      }

      function flushUpgradeQueue() {
        upgradeTimer = undefined;
        if (document.hidden || !isInView || motion.matches) return;
        let upgraded = 0;
        while (upgradeQueue.length > 0 && upgraded < UPGRADE_BATCH) {
          const next = upgradeQueue.shift()!;
          queuedUpgrades.delete(next);
          if (!next.exiting && !next.animated) {
            upgradePropToAnimated(next);
            upgraded++;
          }
        }
        if (upgradeQueue.length > 0) {
          upgradeTimer = window.setTimeout(flushUpgradeQueue, UPGRADE_INTERVAL_MS);
        }
      }

      function enqueueAnimate(prop: Prop) {
        if (
          motion.matches ||
          prop.animated ||
          prop.exiting ||
          queuedUpgrades.has(prop) ||
          prop.piece.src === prop.piece.still
        ) {
          return;
        }
        queuedUpgrades.add(prop);
        upgradeQueue.push(prop);
        if (upgradeTimer === undefined && !document.hidden && isInView) {
          upgradeTimer = window.setTimeout(flushUpgradeQueue, UPGRADE_INTERVAL_MS);
        }
      }

      function scheduleMobileAnimationSelection() {
        if (mobileBatchScheduled || motion.matches) return;
        mobileBatchScheduled = true;
        const candidates = props
          .filter((p) => !p.exiting && !p.animated && p.piece.src !== p.piece.still)
          .sort((a, b) => a.body.position.y - b.body.position.y);
        const limit = Math.min(Math.max(0, MOBILE_ANIMATED_BUDGET - animatedCount), candidates.length);
        for (let i = 0; i < limit; i++) enqueueAnimate(candidates[i]);
      }

      function createStickerBody(
        isBlock: boolean,
        x: number,
        y: number,
        size: number,
        angle: number,
        opts: { restitution: number; friction: number; blockScale: number; blockInertia: number; roundInertia: number }
      ) {
        const bodyOpts = { restitution: opts.restitution, friction: opts.friction, frictionAir: 0.011, sleepThreshold: 22 };
        const body = isBlock
          ? Bodies.rectangle(x, y, size * opts.blockScale, size * opts.blockScale, {
              ...bodyOpts,
              chamfer: { radius: size * 0.14, quality: BLOCK_CHAMFER_QUALITY },
            })
          : Bodies.circle(x, y, size * 0.45, bodyOpts, CIRCLE_SIDES);
        Body.setInertia(body, body.inertia * (isBlock ? opts.blockInertia : opts.roundInertia));
        Body.setAngle(body, angle);
        return body;
      }

      function registerProp(init: Omit<Prop, "lastX" | "lastY" | "lastAngle">): Prop {
        const prop: Prop = { ...init, lastX: Number.NaN, lastY: Number.NaN, lastAngle: Number.NaN };
        bodyToProp.set(prop.body.id, prop);
        elementToProp.set(prop.element, prop);
        return prop;
      }

      function syncPropTransform(prop: Prop, force = false) {
        const { body, element } = prop;
        const isOffscreen = body.position.y + prop.radius < -24;
        if (isOffscreen && prop.offscreen && !force) return;
        prop.offscreen = isOffscreen;

        const tx = Math.round((body.position.x - prop.offsetX) * 10) / 10;
        const ty = Math.round((body.position.y - prop.offsetY) * 10) / 10;
        const angle = Math.round(body.angle * 1000) / 1000;
        if (!force && tx === prop.lastX && ty === prop.lastY && angle === prop.lastAngle) return;

        prop.lastX = tx;
        prop.lastY = ty;
        prop.lastAngle = angle;
        element.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${angle}rad)`;
      }

      function draw(force = false): boolean {
        let anyAwake = false;
        for (let i = 0; i < props.length; i++) {
          const prop = props[i];
          const sleeping = prop.body.isSleeping;
          if (!sleeping) anyAwake = true;

          const wasMoving = prop.moving;
          const shouldMove = !sleeping || drag?.prop === prop;
          if (shouldMove !== wasMoving) {
            prop.moving = shouldMove;
            if (shouldMove) {
              prop.element.dataset.moving = "";
            } else {
              prop.element.removeAttribute("data-moving");
              if (!isMobile && !prop.animated && !prop.exiting) enqueueAnimate(prop);
            }
          }
          if (sleeping && !wasMoving && !force) continue;
          syncPropTransform(prop, force);
        }
        if (!anyAwake && isMobile && !mobileBatchScheduled && !motion.matches) {
          scheduleMobileAnimationSelection();
        }
        return anyAwake;
      }

      function tick(now: number) {
        frame = 0;
        const dt = Math.min(Math.max(0, now - last), 40);
        last = now;
        remainder += dt;

        let substeps = 0;
        while (remainder + 0.6 >= STEP && substeps < MAX_SUBSTEPS) {
          Engine.update(engine, STEP);
          remainder = Math.max(0, remainder - STEP);
          substeps++;
        }
        if (substeps === MAX_SUBSTEPS && remainder > STEP) remainder = 0;

        const anyAwake = substeps > 0 ? draw(false) : props.some((p) => !p.body.isSleeping);
        if ((drag || anyAwake) && !document.hidden && isInView) {
          frame = requestAnimationFrame(tick);
        }
      }

      function wake() {
        if (frame || document.hidden || !isInView) return;
        if (!drag && !props.some((p) => !p.body.isSleeping)) return;
        last = performance.now();
        remainder = 0;
        frame = requestAnimationFrame(tick);
      }

      function clearPropTimers(prop: Prop) {
        window.clearTimeout(prop.fadeTimer);
        window.clearTimeout(prop.removeTimer);
        prop.fadeTimer = prop.removeTimer = undefined;
      }

      function removeSpawnedProp(prop: Prop) {
        clearPropTimers(prop);
        if (prop.animated) animatedCount = Math.max(0, animatedCount - 1);
        bodyToProp.delete(prop.body.id);
        Composite.remove(engine.world, prop.body);
        const idx = props.indexOf(prop);
        if (idx !== -1) props.splice(idx, 1);
        prop.element.remove();

        const { x: px, y: py } = prop.body.position;
        const pr = prop.radius;
        for (let i = 0; i < props.length; i++) {
          const other = props[i];
          if (
            Math.abs(other.body.position.x - px) < (other.radius + pr) * 2.5 &&
            other.body.position.y <= py + pr * 1.5
          ) {
            Sleeping.set(other.body, false);
          }
        }
        wake();
      }

      function beginExit(prop: Prop) {
        if (!prop.spawned || prop.exiting) return;
        prop.impactAnimation?.cancel();
        window.clearTimeout(prop.fadeTimer);
        prop.fadeTimer = undefined;
        prop.exiting = true;
        prop.element.dataset.exiting = "";
        prop.element.style.pointerEvents = "none";
        prop.removeTimer = window.setTimeout(() => removeSpawnedProp(prop), SPAWN_EXIT_MS);
      }

      function scheduleExit(prop: Prop, customDelay?: number) {
        if (!prop.spawned || prop.exiting) return;
        clearPropTimers(prop);
        const delay = customDelay ?? (SPAWN_LIFETIME_MIN_MS + Math.random() * SPAWN_LIFETIME_SPREAD_MS);
        prop.fadeTimer = window.setTimeout(() => beginExit(prop), delay);
      }

      function clearDynamicProps() {
        for (const prop of props) {
          prop.impactAnimation?.cancel();
          if (!prop.spawned && !prop.mobileFill) continue;
          clearPropTimers(prop);
          prop.element.remove();
        }
      }

      function stopBrush() {
        if (!brush) return;
        const { id } = brush;
        brush = null;
        stage.removeAttribute("data-painting");
        if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
      }

      function releasePointer() {
        if (!drag) return;
        const { joint, prop, id, captureTarget } = drag;
        drag = null;
        Composite.remove(engine.world, joint);
        Sleeping.set(prop.body, false);
        if (prop.body.speed > 42) {
          Body.setVelocity(prop.body, Vector.mult(Vector.normalise(prop.body.velocity), 42));
        }
        prop.element.removeAttribute("data-grabbed");
        if (captureTarget.hasPointerCapture(id)) captureTarget.releasePointerCapture(id);
        if (prop.spawned && !prop.exiting) scheduleExit(prop);
      }

      function pickRandomAvatar(): Piece {
        const historySize = Math.min(6, Math.max(1, avatarPool.length - 1));
        const candidates = avatarPool.length > historySize
          ? avatarPool.filter((item) => !recentIds.includes(item.id))
          : avatarPool;
        const list = candidates.length > 0 ? candidates : avatarPool;
        const chosen = list[Math.floor(Math.random() * list.length)] ?? avatarPool[0];
        recentIds.push(chosen.id);
        if (recentIds.length > historySize) recentIds.shift();
        return chosen;
      }

      function createDynamicElement(
        piece: Piece,
        size: number,
        kind: "spawned" | "mobile-fill",
        useAnimated = false
      ) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `field-piece is-${kind}`;
        button.dataset.shape = piece.id.startsWith("blocks/") ? "block" : "round";
        button.style.width = `${size}px`;
        button.setAttribute("aria-label", `Toss ${piece.name}`);

        const picture = document.createElement("picture");
        const source = document.createElement("source");
        source.media = "(prefers-reduced-motion: reduce)";
        source.srcset = piece.still;
        const img = document.createElement("img");
        img.decoding = "async";
        img.src = !motion.matches && useAnimated ? piece.src : piece.still;
        img.alt = "";
        img.draggable = false;

        picture.append(source, img);
        button.append(picture);
        return { button, img };
      }

      function spawnPiece(
        piece: Piece,
        size: number,
        position: MatterNS.Vector,
        angle: number,
        velocity: MatterNS.Vector,
        spin: number,
        fromInline = false
      ) {
        const maxSpawned = isMobile ? MAX_SPAWNED_MOBILE : MAX_SPAWNED_DESKTOP;
        let activeCount = 0;
        let oldest: Prop | undefined;
        for (const p of props) {
          if (p.spawned && !p.exiting) {
            activeCount++;
            if (!oldest && drag?.prop !== p) oldest = p;
          }
        }
        if (activeCount >= maxSpawned && oldest) beginExit(oldest);

        const startAnimated = fromInline && !motion.matches;
        const { button: element, img } = createDynamicElement(piece, size, "spawned", startAnimated);
        if (fromInline) element.classList.add("is-inline-launch");
        element.dataset.moving = "";
        stage.append(element);

        const isBlock = piece.id.startsWith("blocks/");
        const body = createStickerBody(isBlock, position.x, position.y, size, angle, {
          restitution: 0.58,
          friction: 0.42,
          blockScale: 0.96,
          blockInertia: 6.5,
          roundInertia: 2.6,
        });
        Body.setVelocity(body, velocity);
        Body.setAngularVelocity(body, spin * (isBlock ? 0.35 : 0.85));

        const radius = size / 2;
        const prop = registerProp({
          piece, element, img, body, offsetX: radius, offsetY: radius, radius,
          offscreen: false, moving: true, animated: startAnimated, spawned: true,
        });
        if (startAnimated) animatedCount++;
        props.push(prop);
        Composite.add(engine.world, body);
        scheduleExit(prop, fromInline ? 16000 : undefined);
        syncPropTransform(prop, true);
        wake();
      }

      const launchFace: LaunchFace = (piece, source) => {
        if (motion.matches) return;
        if (!arranged) {
          window.clearTimeout(entranceTimer);
          entranceTimer = undefined;
          arrange(true);
        }
        if (!width || !height) return;
        const bounds = source.getBoundingClientRect();
        stageRect = stage.getBoundingClientRect();
        const style = getComputedStyle(source);
        const matrix = new DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform);
        const size = Number.parseFloat(style.width) * Math.hypot(matrix.a, matrix.b);
        if (!Number.isFinite(size) || size <= 0) return;

        const x = bounds.left + bounds.width / 2 - stageRect.left;
        const y = bounds.top + bounds.height / 2 - stageRect.top;
        const direction = nextLaunchDirRef.current;
        nextLaunchDirRef.current = direction === 1 ? -1 : 1;
        const centerOffset = width / 2 - x;
        const crossBoost = direction * centerOffset > 0 ? Math.min(1.6, Math.abs(centerOffset) * 0.014) : 0;
        spawnPiece(
          piece,
          size,
          { x, y },
          Math.atan2(matrix.b, matrix.a),
          {
            x: direction * (4.1 + crossBoost + (Math.random() - 0.5) * 0.45),
            y: -4.35 - (crossBoost > 0 ? 0.35 : 0) + (Math.random() - 0.5) * 0.35,
          },
          direction * 0.067,
          true
        );
      };

      function buildHeroColliders(bounds: DOMRect): MatterNS.Body[] {
        const target = colliderRef?.current;
        if (!target || !width || !height || width <= MOBILE_BREAKPOINT) return [];
        const targets =
          getComputedStyle(target).flexDirection === "column"
            ? Array.from(target.querySelectorAll<HTMLElement>("[data-collider-pill]"))
            : [target];

        const bodies: MatterNS.Body[] = [];
        for (const el of targets) {
          const rect = el.getBoundingClientRect();
          if (rect.width < 12 || rect.height < 12) continue;
          const radius = Math.max(4, Math.min(rect.height / 2, rect.width / 2) - 1);
          bodies.push(
            Bodies.rectangle(
              rect.left + rect.width / 2 - bounds.left,
              rect.top + rect.height / 2 - bounds.top,
              rect.width,
              rect.height,
              {
                isStatic: true,
                restitution: 0.62,
                friction: 0.06,
                frictionStatic: 0.05,
                chamfer: { radius, quality: COLLIDER_CHAMFER_QUALITY },
                label: "hero-collider",
              }
            )
          );
        }
        return bodies;
      }

      function syncHeroColliders() {
        if (!arranged) return;
        if (heroColliders.length > 0) Composite.remove(engine.world, heroColliders);
        stageRect = stage.getBoundingClientRect();
        heroColliders = buildHeroColliders(stageRect);
        if (heroColliders.length > 0) Composite.add(engine.world, heroColliders);
      }

      function squashSticker(body: MatterNS.Body, normal: MatterNS.Vector, closingSpeed: number) {
        if (body.isStatic || drag?.prop.body === body) return;
        if (activeSquashes >= (isMobile || isLowPower ? 4 : 8)) return;
        const prop = bodyToProp.get(body.id);
        if (!prop || prop.exiting || prop.offscreen || prop.impactAnimation?.playState === "running") return;

        const angle = Math.atan2(normal.y, normal.x) - body.angle - Math.PI / 2;
        const squash = Math.min(0.075, closingSpeed * 0.004);
        const deform = (x: number, y: number) => `rotate(${angle}rad) scale(${x}, ${y}) rotate(${-angle}rad)`;
        const rest = deform(1, 1);

        activeSquashes++;
        const anim = prop.img.animate(
          [
            { transform: rest },
            { transform: deform(1 + squash * 0.55, 1 - squash), offset: 0.14 },
            { transform: deform(1 - squash * 0.2, 1 + squash * 0.35), offset: 0.5 },
            { transform: rest },
          ],
          { duration: 180, easing: "ease-out" }
        );
        const release = () => {
          activeSquashes = Math.max(0, activeSquashes - 1);
        };
        anim.onfinish = release;
        anim.oncancel = release;
        prop.impactAnimation = anim;
      }

      function nudgeOffCollider(pair: MatterNS.Pair, active: boolean): number {
        const isA = pair.bodyA.label === "hero-collider";
        const isB = pair.bodyB.label === "hero-collider";
        if (!isA && !isB) return 0;

        const collider = isA ? pair.bodyA : pair.bodyB;
        const dynamic = isA ? pair.bodyB : pair.bodyA;
        if (dynamic.isStatic || (active && drag?.prop.body === dynamic)) return 0;

        const lowVx = Math.abs(dynamic.velocity.x) < (active ? 0.65 : 0.85);
        const lowVy = !active || Math.abs(dynamic.velocity.y) < 0.65;
        if (dynamic.position.y < collider.position.y && lowVx && lowVy) {
          const side = dynamic.position.x <= collider.position.x ? -1 : 1;
          Body.setVelocity(dynamic, {
            x: side * (active ? 1.4 : 1.35 + Math.random() * 0.7),
            y: Math.min(dynamic.velocity.y, active ? -0.5 : -1.1),
          });
          Body.setAngularVelocity(dynamic, side * (active ? 0.04 : 0.045));
        }
        return !active && dynamic.speed > 1.35 ? Math.min(1, dynamic.speed / 14) : 0;
      }

      function handleCollision(event: MatterNS.IEventCollision<MatterNS.Engine>) {
        if (motion.matches) return;
        const hasColliders = heroColliders.length > 0;
        let strongest = 0;

        for (let i = 0; i < event.pairs.length; i++) {
          const pair = event.pairs[i];
          const { bodyA, bodyB, normal } = pair.collision;
          const closingSpeed =
            (bodyB.velocity.x - bodyA.velocity.x) * normal.x +
            (bodyB.velocity.y - bodyA.velocity.y) * normal.y;
          if (closingSpeed >= 7) {
            squashSticker(bodyA, normal, closingSpeed);
            squashSticker(bodyB, normal, closingSpeed);
          }
          if (hasColliders) strongest = Math.max(strongest, nudgeOffCollider(pair, false));
        }

        const now = performance.now();
        if (strongest > 0 && now - lastImpactAt >= IMPACT_THROTTLE_MS) {
          lastImpactAt = now;
          impactCallbackRef.current?.(strongest);
        }
      }

      function handleActiveCollision(event: MatterNS.IEventCollision<MatterNS.Engine>) {
        if (heroColliders.length === 0 || motion.matches) return;
        for (let i = 0; i < event.pairs.length; i++) nudgeOffCollider(event.pairs[i], true);
      }

      function spawnTrailPiece(pos: MatterNS.Vector, vx: number, vy: number) {
        if (avatarPool.length === 0) return;
        const baseSize = width <= MOBILE_BREAKPOINT
          ? clamp(width * 0.108, 38, 56)
          : clamp(width * 0.06, 46, 88);
        const size = Math.round(baseSize * (0.84 + Math.random() * 0.3));
        const radius = size / 2;
        const cx = clamp(pos.x + (Math.random() - 0.5) * 14, sideGap + radius, width - sideGap - radius);
        let cy = clamp(pos.y + (Math.random() - 0.5) * 14, radius, floor - radius);

        for (const collider of heroColliders) {
          if (
            cx + radius * 0.7 > collider.bounds.min.x &&
            cx - radius * 0.7 < collider.bounds.max.x &&
            cy + radius * 0.7 > collider.bounds.min.y &&
            cy - radius * 0.7 < collider.bounds.max.y
          ) {
            cy = Math.max(radius, collider.bounds.min.y - radius - 4);
          }
        }

        const launch = {
          x: vx * 0.34 + (Math.random() - 0.5) * 2.8,
          y: Math.min(6, vy * 0.28 - 2.6 - Math.random() * 2.2),
        };
        const speed = Math.hypot(launch.x, launch.y);
        if (speed > 18) {
          launch.x *= 18 / speed;
          launch.y *= 18 / speed;
        }
        const spinBias = Math.abs(vx) > 0.5 ? Math.sign(vx) * 0.045 : 0;
        spawnPiece(
          pickRandomAvatar(),
          size,
          { x: cx, y: cy },
          ((Math.random() - 0.5) * 28 * Math.PI) / 180,
          launch,
          spinBias + (Math.random() - 0.5) * 0.09
        );
      }

      function placeSettledMobileRows(items: Prop[], avgSize: number) {
        const usableWidth = Math.max(120, width - sideGap * 2);
        const stepX = Math.max(32, avgSize * 0.96);
        const perRow = Math.max(4, Math.floor(usableWidth / stepX));
        const rowStepY = Math.max(28, avgSize * 0.86);

        items.forEach((prop, index) => {
          const row = Math.floor(index / perRow);
          const col = index % perRow;
          const rowCount = Math.min(perRow, items.length - row * perRow);
          const rowOffset = row % 2 === 1 ? (rowCount < perRow ? 0 : stepX * 0.22) : -stepX * 0.12;
          const rawX = width / 2 - ((rowCount - 1) * stepX) / 2 + col * stepX + rowOffset;
          const halfHeight = prop.body.bounds.max.y - prop.body.position.y;
          Body.setPosition(prop.body, {
            x: clamp(rawX, sideGap + prop.radius, width - sideGap - prop.radius),
            y: floor - row * rowStepY - halfHeight,
          });
          Sleeping.set(prop.body, true);
        });
      }

      function arrange(drop: boolean) {
        arranged = true;
        generation++;
        clearTimers();
        upgradeQueue.length = 0;
        queuedUpgrades.clear();
        animatedCount = 0;
        activeSquashes = 0;
        mobileBatchScheduled = false;

        stopBrush();
        releasePointer();
        clearDynamicProps();
        bodyToProp.clear();
        Composite.clear(engine.world, false);
        Engine.clear(engine);
        heroColliders = [];

        // Pure READ phase before any DOM writes.
        width = stage.clientWidth;
        height = stage.clientHeight;
        floor = height - Number.parseFloat(getComputedStyle(stage).paddingBottom);
        sideGap = Math.min(16, width * 0.015);
        isMobile = width <= MOBILE_BREAKPOINT;
        engine.positionIterations = isMobile || isLowPower ? 3 : 4;
        engine.velocityIterations = isMobile || isLowPower ? 2 : 3;

        stageRect = stage.getBoundingClientRect();
        const baseMetrics = baseElements.map((el) => ({
          left: el.offsetLeft,
          top: el.offsetTop,
          width: el.offsetWidth,
        }));
        const avgBaseSize =
          baseMetrics.length > 0
            ? baseMetrics.reduce((sum, item) => sum + item.width, 0) / baseMetrics.length
            : 44;

        let extraCount = 0;
        if (isMobile && avgBaseSize > 0 && mobileFillSource.length > 0) {
          const target = colliderRef?.current;
          const targetRect = target?.getBoundingClientRect();
          const contentBottom =
            targetRect && targetRect.height > 0 ? targetRect.bottom - stageRect.top : height * 0.56;
          const bottomSpace = Math.max(0, floor - contentBottom);
          const targetDepth = Math.max(0, bottomSpace - clamp(bottomSpace * 0.24, 48, 72));
          const desired = Math.round((Math.max(120, width - sideGap * 2) * targetDepth) / (avgBaseSize * avgBaseSize * 0.98));
          extraCount = clamp(desired - baseElements.length, 0, MAX_MOBILE_FILL);
        }

        heroColliders = buildHeroColliders(stageRect);

        const usableWidth = Math.max(120, width - sideGap * 2);
        const fillCols = clamp(Math.floor((usableWidth - avgBaseSize * 0.6) / (avgBaseSize * 1.24)) + 1, 4, 7);
        const fillRowStep = Math.max(82, avgBaseSize * 1.9);
        const fillStartOffset = BASE_MAX_ENTRANCE_OFFSET + avgBaseSize * 1.85;
        const maxSpawnOffset =
          extraCount > 0
            ? fillStartOffset + Math.floor((extraCount - 1) / fillCols) * fillRowStep + 40
            : BASE_MAX_ENTRANCE_OFFSET;
        const wallTopPad = Math.max(740, maxSpawnOffset + 320);
        const wallCenterY = height / 2 - (wallTopPad - 140) / 2;
        const wallHeight = height + wallTopPad;
        const border = { isStatic: true, friction: 0.5, restitution: 0.55 };
        const walls = [
          Bodies.rectangle(sideGap - 70, wallCenterY, 140, wallHeight, border),
          Bodies.rectangle(width - sideGap + 70, wallCenterY, 140, wallHeight, border),
          Bodies.rectangle(width / 2, floor + 70, width + 280, 140, border),
        ];
        const stickerSpec = { restitution: 0.55, friction: 0.43, blockScale: 0.98, blockInertia: 7, roundInertia: 2.65 };

        // WRITE phase: construct bodies and batch mobile fill nodes into a DocumentFragment.
        const baseProps = baseElements.map((element, i) => {
          const piece = pieces[i];
          const img = baseImgs[i];
          const metric = baseMetrics[i];
          const size = metric.width;
          const radius = size / 2;
          const entrance = ENTRANCES[i % ENTRANCES.length];
          const tilt = baseTilts[i] ?? 0;
          const x = isMobile ? clamp(metric.left, sideGap + radius, width - sideGap - radius) : metric.left;
          const y = drop ? -size * 0.74 - (entrance.offset + (isMobile && i === 10 ? 76 : 0)) : metric.top;
          const isBlock = element.dataset.shape === "block";

          const body = createStickerBody(isBlock, x, y, size, drop && isBlock ? tilt * (entrance.blockTiltScale ?? 0.12) : tilt, stickerSpec);
          if (drop) {
            Body.setVelocity(body, { x: entrance.drift * Math.min(1, width / 720), y: 1.75 });
            Body.setAngularVelocity(body, entrance.spin * (isBlock ? 0.12 : 0.63));
          } else if (!isMobile) {
            Body.setPosition(body, { x, y: floor - (body.bounds.max.y - body.position.y) });
            Sleeping.set(body, true);
          }

          const keepAnimated = !drop && !motion.matches && !isMobile && img.getAttribute("src") === piece.src;
          if (!keepAnimated && img.getAttribute("src") !== piece.still) img.src = piece.still;
          if (keepAnimated) animatedCount++;
          element.removeAttribute("data-moving");

          return registerProp({
            piece, element, img, body,
            offsetX: metric.left + radius,
            offsetY: metric.top + radius,
            radius, offscreen: drop, moving: false, animated: keepAnimated,
          });
        });

        const mobileFillProps: Prop[] = [];
        if (extraCount > 0) {
          const fragment = document.createDocumentFragment();
          for (let k = 0; k < extraCount; k++) {
            const piece = mobileFillSource[k % mobileFillSource.length];
            const size = Math.round(avgBaseSize * MOBILE_FILL_VARIATIONS[k % MOBILE_FILL_VARIATIONS.length]);
            const radius = size / 2;
            const { button: element, img } = createDynamicElement(piece, size, "mobile-fill", false);
            fragment.append(element);

            const isBlock = piece.id.startsWith("blocks/");
            const tilt = (MOBILE_FILL_TILTS[k % MOBILE_FILL_TILTS.length] * Math.PI) / 180;
            const row = Math.floor(k / fillCols);
            const col = k % fillCols;
            const colCount = Math.min(fillCols, extraCount - row * fillCols);
            const span = Math.max(0, usableWidth - size * 1.1);
            const baseT = colCount <= 1 ? 0.5 : col / (colCount - 1);
            const stagger = row % 2 === 1 && colCount === fillCols ? 0.42 / fillCols : 0;
            const t = clamp(baseT * (1 - stagger) + stagger * 0.5, 0.02, 0.98);
            const x = clamp(sideGap + size * 0.55 + t * span, sideGap + radius, width - sideGap - radius);
            const y = drop
              ? -size * 0.74 - (fillStartOffset + row * fillRowStep + ((col * 17 + row * 13) % 28))
              : floor - radius;

            const body = createStickerBody(isBlock, x, y, size, drop && isBlock ? tilt * 0.12 : tilt, stickerSpec);
            if (drop) {
              Body.setVelocity(body, { x: ((width / 2 - x) / width) * 0.14, y: 1.75 });
              Body.setAngularVelocity(body, (k % 2 === 0 ? 1 : -1) * 0.0065 * (isBlock ? 0.12 : 0.63));
            }

            mobileFillProps.push(
              registerProp({
                piece, element, img, body, offsetX: radius, offsetY: radius, radius,
                offscreen: drop, moving: false, animated: false, mobileFill: true,
              })
            );
          }
          stage.append(fragment);
        }

        props = [...baseProps, ...mobileFillProps];
        if (!drop && isMobile) placeSettledMobileRows(props, avgBaseSize);

        Composite.add(engine.world, [...walls, ...heroColliders, ...props.map((p) => p.body)]);
        draw(true);
        stage.dataset.ready = "";
        wake();

        if (!motion.matches) {
          const activateAnimations = () => {
            if (isMobile) scheduleMobileAnimationSelection();
            else for (const p of props) if (!p.animated && !p.exiting) enqueueAnimate(p);
          };
          if (!drop) {
            activateAnimations();
          } else {
            const gen = generation;
            settleFallbackTimer = window.setTimeout(() => {
              settleFallbackTimer = undefined;
              if (gen === generation && !motion.matches) activateAnimations();
            }, isMobile ? 2500 : 2100);
          }
        }
      }

      const pointerPos = (event: PointerEvent) => {
        const rect = stage.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
      };

      const hit = (target: EventTarget | null) =>
        target instanceof Element ? elementToProp.get(target.closest(".field-piece")!) : undefined;

      function grab(event: PointerEvent) {
        if (drag || brush || event.button !== 0) return;
        if (!arranged) {
          window.clearTimeout(entranceTimer);
          entranceTimer = undefined;
          arrange(!motion.matches);
        }
        const prop = hit(event.target);
        const anchor = pointerPos(event);

        if (prop) {
          if (prop.exiting) return;
          prop.impactAnimation?.cancel();
          if (prop.spawned) clearPropTimers(prop);
          upgradePropToAnimated(prop);
          Sleeping.set(prop.body, false);
          const joint = Constraint.create({
            pointA: anchor,
            bodyB: prop.body,
            pointB: Vector.sub(anchor, prop.body.position),
            stiffness: 0.26,
            damping: 0.14,
            length: 0,
          });
          Composite.add(engine.world, joint);
          drag = { joint, id: event.pointerId, prop, captureTarget: prop.element };
          prop.element.setPointerCapture(event.pointerId);
          prop.element.dataset.grabbed = "";
          wake();
          return;
        }

        if (avatarPool.length === 0) return;
        brush = {
          id: event.pointerId,
          lastX: anchor.x, lastY: anchor.y, lastTime: performance.now(),
          vx: 0, vy: 0,
          lastSpawnX: anchor.x, lastSpawnY: anchor.y, lastSpawnTime: 0, hasSpawned: false,
        };
        stage.setPointerCapture(event.pointerId);
      }

      function move(event: PointerEvent) {
        if (brush?.id === event.pointerId) {
          const pos = pointerPos(event);
          const now = performance.now();
          const dt = Math.max(8, now - brush.lastTime);
          brush.vx = brush.vx * 0.55 + (((pos.x - brush.lastX) / dt) * STEP) * 0.45;
          brush.vy = brush.vy * 0.55 + (((pos.y - brush.lastY) / dt) * STEP) * 0.45;
          brush.lastX = pos.x;
          brush.lastY = pos.y;
          brush.lastTime = now;

          const dist = Math.hypot(pos.x - brush.lastSpawnX, pos.y - brush.lastSpawnY);
          const ready = !brush.hasSpawned
            ? dist >= FIRST_SPAWN_DISTANCE
            : dist >= TRAIL_SPAWN_DISTANCE && now - brush.lastSpawnTime >= TRAIL_SPAWN_COOLDOWN_MS;
          if (ready) {
            brush.hasSpawned = true;
            brush.lastSpawnX = pos.x;
            brush.lastSpawnY = pos.y;
            brush.lastSpawnTime = now;
            stage.dataset.painting = "";
            spawnTrailPiece(pos, brush.vx, brush.vy);
          }
          return;
        }

        if (drag?.id !== event.pointerId) return;
        const anchor = pointerPos(event);
        const { radius } = drag.prop;
        drag.joint.pointA = {
          x: clamp(anchor.x, sideGap + radius, width - sideGap - radius),
          y: clamp(anchor.y, radius, floor - radius),
        };
        Sleeping.set(drag.prop.body, false);
        wake();
      }

      function end(event: PointerEvent) {
        if (brush?.id === event.pointerId) stopBrush();
        else if (drag?.id === event.pointerId) releasePointer();
      }

      function toss(prop: Prop, x: number, y: number) {
        if (prop.exiting) return;
        if (prop.spawned) scheduleExit(prop);
        upgradePropToAnimated(prop);
        Sleeping.set(prop.body, false);
        Body.setVelocity(prop.body, { x, y });
        Body.setAngularVelocity(prop.body, Math.sign(x) * 0.09);
        wake();
      }

      function keyboard(event: KeyboardEvent) {
        const prop = hit(event.target);
        const velocity = ARROW_VELOCITY[event.key];
        if (!prop || !velocity) return;
        event.preventDefault();
        toss(prop, ...velocity);
      }

      function activate(event: MouseEvent) {
        const prop = hit(event.target);
        if (!prop || event.detail !== 0) return;
        toss(prop, prop.body.position.x < width / 2 ? 10 : -10, -14);
      }

      function pauseLoop() {
        cancelAnimationFrame(frame);
        frame = 0;
        window.clearTimeout(upgradeTimer);
        upgradeTimer = undefined;
      }

      function resumeLoop() {
        if (document.hidden || !isInView) return;
        wake();
        if (upgradeQueue.length > 0 && upgradeTimer === undefined && !motion.matches) {
          upgradeTimer = window.setTimeout(flushUpgradeQueue, UPGRADE_INTERVAL_MS);
        }
      }

      function visibility() {
        if (document.hidden) {
          stopBrush();
          releasePointer();
          pauseLoop();
        } else {
          resumeLoop();
        }
      }

      const intersection =
        typeof IntersectionObserver !== "undefined"
          ? new IntersectionObserver(
              (entries) => {
                const visible = entries.some((e) => e.isIntersecting);
                if (visible === isInView) return;
                isInView = visible;
                if (visible) resumeLoop();
                else pauseLoop();
              },
              { threshold: 0.01 }
            )
          : null;

      const resize = new ResizeObserver((entries) => {
        if (!arranged) return;
        const newWidth = stage.clientWidth;
        const newHeight = stage.clientHeight;
        const widthChanged = Math.abs(newWidth - width) >= 2;
        const heightChanged = Math.abs(newHeight - height) >= 2;
        const significantHeight = !isMobile || Math.abs(newHeight - height) >= 80;

        if (widthChanged || (heightChanged && significantHeight)) {
          window.clearTimeout(resizeDebounceTimer);
          resizeDebounceTimer = window.setTimeout(() => {
            resizeDebounceTimer = undefined;
            if (stage.clientWidth !== width || stage.clientHeight !== height) arrange(false);
          }, 120);
          return;
        }
        if (entries.some((e) => e.target !== stage)) syncHeroColliders();
      });

      const syncMotion = () => {
        if (!motion.matches) return;
        window.clearTimeout(entranceTimer);
        entranceTimer = undefined;
        arrange(false);
      };

      Events.on(engine, "collisionStart", handleCollision);
      Events.on(engine, "collisionActive", handleActiveCollision);

      const remainingDelay = Math.max(0, entranceDelayMs - (performance.now() - mountTime));
      if (motion.matches || remainingDelay <= 0) {
        arrange(!motion.matches);
      } else {
        entranceTimer = window.setTimeout(() => {
          entranceTimer = undefined;
          arrange(true);
        }, remainingDelay);
      }
      const colliderSettleTimer = window.setTimeout(
        syncHeroColliders,
        Math.max(remainingDelay + 520, 1050)
      );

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

      teardown = () => {
        generation++;
        if (launchRef?.current === launchFace) launchRef.current = null;
        window.clearTimeout(entranceTimer);
        window.clearTimeout(colliderSettleTimer);
        window.clearTimeout(resizeDebounceTimer);
        clearTimers();
        Events.off(engine, "collisionStart", handleCollision);
        Events.off(engine, "collisionActive", handleActiveCollision);
        intersection?.disconnect();
        resize.disconnect();
        motion.removeEventListener("change", syncMotion);
        stage.removeEventListener("pointerdown", grab);
        stage.removeEventListener("pointermove", move);
        stage.removeEventListener("pointerup", end);
        stage.removeEventListener("pointercancel", end);
        stage.removeEventListener("lostpointercapture", end);
        stage.removeEventListener("keydown", keyboard);
        stage.removeEventListener("click", activate);
        document.removeEventListener("visibilitychange", visibility);
        stopBrush();
        releasePointer();
        clearDynamicProps();
        bodyToProp.clear();
        cancelAnimationFrame(frame);
        Composite.clear(engine.world, false);
        Engine.clear(engine);
        delete stage.dataset.ready;
      };
    }).catch(() => {
      if (!disposed) stage.dataset.ready = "";
    });

    return () => {
      disposed = true;
      teardown?.();
    };
  }, [pieces, pool, launchRef, colliderRef, entranceDelayMs]);

  return (
    <div className="physics-field" ref={field} role="group" aria-label="Draggable avatars">
      {pieces.map((piece, index) => (
        <button
          key={piece.id}
          type="button"
          className={`field-piece slot-${index}`}
          data-shape={piece.id.startsWith("blocks/") ? "block" : "round"}
          aria-label={`Toss ${piece.name}`}
        >
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet={piece.still} />
            <img src={piece.still} alt="" draggable={false} decoding="async" />
          </picture>
        </button>
      ))}
    </div>
  );
});

export default PhysicsField;
