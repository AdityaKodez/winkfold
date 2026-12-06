"use client";

import { useEffect, useRef } from "react";
import Matter from "matter-js";
import "./physics-field.css";

type Piece = { id: string; name: string; src: string; still: string };
export type LaunchFace = (piece: Piece, source: HTMLButtonElement) => void;

type Prop = {
  element: HTMLButtonElement;
  body: Matter.Body;
  anchor: Matter.Vector;
  radius: number;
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

const { Bodies, Body, Composite, Constraint, Engine, Events, Sleeping, Vector } = Matter;
const step = 1000 / 60;
const FIRST_SPAWN_DISTANCE = 6;
const TRAIL_SPAWN_DISTANCE = 58;
const TRAIL_SPAWN_COOLDOWN_MS = 65;
const SPAWN_LIFETIME_MIN_MS = 3300;
const SPAWN_LIFETIME_SPREAD_MS = 1100;
const SPAWN_EXIT_MS = 380;
const MAX_SPAWNED_PIECES = 28;
const IMPACT_THROTTLE_MS = 95;
const MOBILE_BREAKPOINT = 680;
const MAX_MOBILE_FILL_PIECES = 36;
const MOBILE_FILL_VARIATIONS = [0.92, 1.08, 0.98, 0.88, 1.04, 0.96, 1.1, 0.94, 1.02, 0.9, 1.06, 0.97];
const MOBILE_FILL_TILTS = [-13, 11, -9, 14, -7, 10, -12, 8, -14, 9, -10, 13];

// Edges-in rhythmic cascade with 3-tier vertical staggering so 20 stickers
// rain down smoothly without colliding mid-air on spawn.
const entrances = [
  { offset: 12,  drift: 0.08,  spin: 0.007 },
  { offset: 138, drift: 0.05,  spin: -0.008 },
  { offset: 264, drift: 0.03,  spin: 0.006 },
  { offset: 48,  drift: 0.06,  spin: -0.006 },
  { offset: 176, drift: 0.02,  spin: 0.007 },
  { offset: 302, drift: -0.03, spin: -0.005 },
  { offset: 86,  drift: 0.04,  spin: 0.006 },
  { offset: 214, drift: -0.02, spin: -0.007 },
  { offset: 340, drift: -0.05, spin: 0.005 },
  { offset: 118, drift: -0.04, spin: -0.006 },
  { offset: 112, drift: 0.04,  spin: 0.006 },
  { offset: 334, drift: 0.05,  spin: -0.005 },
  { offset: 208, drift: 0.02,  spin: 0.007 },
  { offset: 80,  drift: -0.04, spin: -0.006 },
  { offset: 296, drift: 0.03,  spin: 0.005 },
  { offset: 170, drift: -0.02, spin: -0.007 },
  { offset: 42,  drift: -0.06, spin: 0.006 },
  { offset: 258, drift: -0.03, spin: -0.006 },
  { offset: 132, drift: -0.05, spin: 0.008 },
  { offset: 16,  drift: -0.08, spin: -0.007 }
];

const BASE_MAX_ENTRANCE_OFFSET = Math.max(...entrances.map((entry) => entry.offset));

const arrowVelocity: Record<string, [number, number]> = {
  ArrowLeft: [-12, -9], ArrowRight: [12, -9], ArrowUp: [0, -18], ArrowDown: [0, 10]
};

export default function PhysicsField({
  pieces,
  pool,
  launchRef,
  colliderRef,
  onColliderImpact,
  onFirstInteraction,
  entranceDelayMs = 380,
}: {
  pieces: Piece[];
  pool?: Piece[];
  launchRef?: { current: LaunchFace | null };
  colliderRef?: { current: HTMLElement | null };
  onColliderImpact?: (intensity: number) => void;
  onFirstInteraction?: () => void;
  entranceDelayMs?: number;
}) {
  const field = useRef<HTMLDivElement>(null);
  const impactCallbackRef = useRef(onColliderImpact);
  const nextLaunchDirRef = useRef<-1 | 1>(-1);

  useEffect(() => {
    impactCallbackRef.current = onColliderImpact;
  }, [onColliderImpact]);

  useEffect(() => {
    const fieldElement = field.current;
    if (!fieldElement) return;
    const stage = fieldElement;
    const avatarPool = pool && pool.length > 0 ? pool : pieces;
    const basePieceIds = new Set(pieces.map((piece) => piece.id));
    const extraMobilePool = avatarPool.filter((item) => !basePieceIds.has(item.id));
    const mobileFillSource = extraMobilePool.length > 0 ? extraMobilePool : avatarPool;
    const baseElements = Array.from(
      stage.querySelectorAll<HTMLButtonElement>(".field-piece:not(.is-spawned):not(.is-mobile-fill)")
    );
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const engine = Engine.create({ enableSleeping: true, gravity: { x: 0, y: 1.12 } });
    let props: Prop[] = [];
    let heroColliders: Matter.Body[] = [];
    let drag: {
      joint: Matter.Constraint;
      id: number;
      prop: Prop;
      captureTarget: Element;
      start: Matter.Vector | null;
    } | null = null;
    let brush: DragBrush | null = null;
    const recentIds: string[] = [];
    let width = 0;
    let height = 0;
    let floor = 0;
    let sideGap = 0;
    let frame = 0;
    let last = 0;
    let remainder = 0;
    let lastImpactAt = 0;
    let entranceTimer: number | undefined;
    let colliderSettleTimer: number | undefined;
    let arranged = false;
    let hasInteracted = false;

    function markInteraction() {
      if (hasInteracted) return;
      hasInteracted = true;
      onFirstInteraction?.();
    }

    function draw() {
      for (const { element, body, anchor } of props) {
        const x = (body.position.x - anchor.x).toFixed(2);
        const y = (body.position.y - anchor.y).toFixed(2);
        element.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${body.angle}rad)`;
      }
    }

    function tick(now: number) {
      frame = 0;
      remainder += Math.min(now - last, 50);
      last = now;
      while (remainder >= step) {
        Engine.update(engine, step);
        remainder -= step;
      }
      draw();
      if (drag || props.some(({ body }) => !body.isSleeping)) frame = requestAnimationFrame(tick);
    }

    function wake() {
      if (frame || document.hidden || !props.some(({ body }) => !body.isSleeping)) return;
      last = performance.now();
      remainder = 0;
      frame = requestAnimationFrame(tick);
    }

    function clearPropTimers(prop: Prop) {
      if (prop.fadeTimer !== undefined) {
        window.clearTimeout(prop.fadeTimer);
        prop.fadeTimer = undefined;
      }
      if (prop.removeTimer !== undefined) {
        window.clearTimeout(prop.removeTimer);
        prop.removeTimer = undefined;
      }
    }

    function removeSpawnedProp(prop: Prop) {
      clearPropTimers(prop);
      Composite.remove(engine.world, prop.body);
      props = props.filter((item) => item !== prop);
      prop.element.remove();
      // Wake remaining bodies so anything resting on top of the removed avatar drops naturally.
      for (const other of props) {
        Sleeping.set(other.body, false);
      }
      wake();
    }

    function beginExit(prop: Prop) {
      if (!prop.spawned || prop.exiting) return;
      prop.impactAnimation?.cancel();
      if (prop.fadeTimer !== undefined) {
        window.clearTimeout(prop.fadeTimer);
        prop.fadeTimer = undefined;
      }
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
      if (prop.body.speed > 42) Body.setVelocity(prop.body, Vector.mult(Vector.normalise(prop.body.velocity), 42));
      prop.element.removeAttribute("data-grabbed");
      if (captureTarget.hasPointerCapture(id)) captureTarget.releasePointerCapture(id);
      if (prop.spawned && !prop.exiting) {
        scheduleExit(prop);
      }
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

    function createDynamicElement(piece: Piece, size: number, kind: "spawned" | "mobile-fill") {
      const button = document.createElement("button");
      button.type = "button";
      button.className = kind === "spawned" ? "field-piece is-spawned" : "field-piece is-mobile-fill";
      button.dataset.shape = piece.id.startsWith("blocks/") ? "block" : "round";
      button.style.width = `${size}px`;
      button.setAttribute("aria-label", `Toss ${piece.name}`);

      const picture = document.createElement("picture");
      const source = document.createElement("source");
      source.media = "(prefers-reduced-motion: reduce)";
      source.srcset = piece.still;
      const img = document.createElement("img");
      img.src = motion.matches ? piece.still : piece.src;
      img.alt = "";
      img.draggable = false;

      picture.append(source, img);
      button.append(picture);
      stage.append(button);
      return button;
    }

    function spawnPiece(
      piece: Piece,
      size: number,
      position: Matter.Vector,
      angle: number,
      velocity: Matter.Vector,
      spin: number,
      fromInline = false
    ) {
      const activeSpawned = props.filter((prop) => prop.spawned && !prop.exiting);
      if (activeSpawned.length >= MAX_SPAWNED_PIECES) {
        const oldest = activeSpawned.find((prop) => drag?.prop !== prop);
        if (oldest) beginExit(oldest);
      }

      const element = createDynamicElement(piece, size, "spawned");
      if (fromInline) element.classList.add("is-inline-launch");
      const isBlock = piece.id.startsWith("blocks/");
      const options = { restitution: 0.58, friction: 0.42, frictionAir: 0.011, sleepThreshold: 26 };
      const { x, y } = position;
      const body = isBlock
        ? Bodies.rectangle(x, y, size * 0.96, size * 0.96, { ...options, chamfer: { radius: size * 0.14 } })
        : Bodies.circle(x, y, size * 0.45, options);

      Body.setInertia(body, body.inertia * (isBlock ? 6.5 : 2.6));
      Body.setAngle(body, angle);
      Body.setVelocity(body, velocity);
      Body.setAngularVelocity(body, spin * (isBlock ? 0.35 : 0.85));

      const prop: Prop = { element, body, anchor: { x: 0, y: 0 }, radius: size / 2, spawned: true };
      props.push(prop);
      Composite.add(engine.world, body);
      scheduleExit(prop, fromInline ? 16000 : undefined);
      draw();
      wake();
    }

    const launchFace: LaunchFace = (piece, source) => {
      if (motion.matches) return;
      if (!arranged) {
        if (entranceTimer !== undefined) {
          window.clearTimeout(entranceTimer);
          entranceTimer = undefined;
        }
        arrange(true);
      }
      if (!width || !height) return;
      const bounds = source.getBoundingClientRect();
      const stageBounds = stage.getBoundingClientRect();
      const style = getComputedStyle(source);
      const transform = new DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform);
      const size = Number.parseFloat(style.width) * Math.hypot(transform.a, transform.b);
      if (!Number.isFinite(size) || size <= 0) return;

      const x = bounds.left + bounds.width / 2 - stageBounds.left;
      const y = bounds.top + bounds.height / 2 - stageBounds.top;
      // Alternate left and right sides on each click, compensating slightly when
      // tossing across the center line so both arcs land symmetrically.
      const direction = nextLaunchDirRef.current;
      nextLaunchDirRef.current = direction === 1 ? -1 : 1;
      const centerOffset = width / 2 - x;
      const crossCenterBoost =
        direction * centerOffset > 0 ? Math.min(1.6, Math.abs(centerOffset) * 0.014) : 0;
      const vx = direction * (4.1 + crossCenterBoost + (Math.random() - 0.5) * 0.45);
      const vy = -4.35 - (crossCenterBoost > 0 ? 0.35 : 0) + (Math.random() - 0.5) * 0.35;
      spawnPiece(piece, size, { x, y }, Math.atan2(transform.b, transform.a),
        { x: vx, y: vy }, direction * 0.067, true);
      markInteraction();
    };

    function measureContentBottom(): number {
      const target = colliderRef?.current;
      if (!target || !height) return height * 0.56;
      const stageBounds = stage.getBoundingClientRect();
      const targetBounds = target.getBoundingClientRect();
      if (targetBounds.height <= 0) return height * 0.56;
      return targetBounds.bottom - stageBounds.top;
    }

    function computeMobileFillCount(avgSize: number): number {
      if (width > MOBILE_BREAKPOINT || avgSize <= 0 || mobileFillSource.length === 0) return 0;
      const contentBottom = measureContentBottom();
      const bottomSpace = Math.max(0, floor - contentBottom);
      const breathingGap = Math.max(48, Math.min(72, bottomSpace * 0.24));
      const targetDepth = Math.max(0, bottomSpace - breathingGap);
      const usableWidth = Math.max(120, width - sideGap * 2);
      const areaPerPiece = avgSize * avgSize * 0.98;
      const desiredTotal = Math.round((usableWidth * targetDepth) / areaPerPiece);
      return Math.max(0, Math.min(MAX_MOBILE_FILL_PIECES, desiredTotal - baseElements.length));
    }

    function buildHeroColliders(): Matter.Body[] {
      const target = colliderRef?.current;
      // On mobile, stacked CTA pills leave narrow side chutes where dense showers can jam;
      // let falling stickers rain cleanly behind the overlay into the bottom bed instead.
      if (!target || !width || !height || width <= MOBILE_BREAKPOINT) return [];
      const stageBounds = stage.getBoundingClientRect();
      const style = getComputedStyle(target);
      const isStacked = style.flexDirection === "column";
      const targets = isStacked
        ? Array.from(target.querySelectorAll<HTMLElement>("[data-collider-pill]"))
        : [target];

      const bodies: Matter.Body[] = [];
      for (const el of targets) {
        const rect = el.getBoundingClientRect();
        if (rect.width < 12 || rect.height < 12) continue;
        const cx = rect.left + rect.width / 2 - stageBounds.left;
        const cy = rect.top + rect.height / 2 - stageBounds.top;
        const radius = Math.max(4, Math.min(rect.height / 2, rect.width / 2) - 1);
        bodies.push(
          Bodies.rectangle(cx, cy, rect.width, rect.height, {
            isStatic: true,
            restitution: 0.62,
            friction: 0.06,
            frictionStatic: 0.05,
            chamfer: { radius },
            label: "hero-collider"
          })
        );
      }
      return bodies;
    }

    function syncHeroColliders() {
      if (!arranged) return;
      if (heroColliders.length > 0) {
        Composite.remove(engine.world, heroColliders);
      }
      heroColliders = buildHeroColliders();
      if (heroColliders.length > 0) {
        Composite.add(engine.world, heroColliders);
      }
    }

    function squashSticker(body: Matter.Body, normal: Matter.Vector, closingSpeed: number) {
      if (body.isStatic || drag?.prop.body === body) return;
      const prop = props.find((item) => item.body === body);
      if (!prop || prop.exiting || prop.impactAnimation?.playState === "running") return;
      const image = prop.element.querySelector("img");
      if (!image) return;

      // The image deforms along the contact normal while its button follows the physics body.
      const angle = Math.atan2(normal.y, normal.x) - body.angle - Math.PI / 2;
      const scaleAlongNormal = (x: number, y: number) =>
        `rotate(${angle}rad) scale(${x}, ${y}) rotate(${-angle}rad)`;
      const squash = Math.min(0.075, closingSpeed * 0.004);
      const rest = scaleAlongNormal(1, 1);
      prop.impactAnimation = image.animate([
        { transform: rest },
        { transform: scaleAlongNormal(1 + squash * 0.55, 1 - squash), offset: 0.14 },
        { transform: scaleAlongNormal(1 - squash * 0.2, 1 + squash * 0.35), offset: 0.5 },
        { transform: rest }
      ], { duration: 180, easing: "ease-out" });
    }

    function handleCollision(event: Matter.IEventCollision<Matter.Engine>) {
      if (motion.matches) return;
      const now = performance.now();
      let strongest = 0;

      for (const pair of event.pairs) {
        const { bodyA, bodyB, normal } = pair.collision;
        const closingSpeed = Vector.dot(Vector.sub(bodyB.velocity, bodyA.velocity), normal);
        if (closingSpeed >= 7) {
          squashSticker(bodyA, normal, closingSpeed);
          squashSticker(bodyB, normal, closingSpeed);
        }

        const isA = pair.bodyA.label === "hero-collider";
        const isB = pair.bodyB.label === "hero-collider";
        if (!isA && !isB) continue;

        const collider = isA ? pair.bodyA : pair.bodyB;
        const dynamic = isA ? pair.bodyB : pair.bodyA;
        if (dynamic.isStatic) continue;

        const speed = dynamic.speed;
        // Keep stickers rolling playfully off the top of the pill instead of balancing flat.
        if (
          dynamic.position.y < collider.position.y &&
          Math.abs(dynamic.velocity.x) < 0.85
        ) {
          const side = dynamic.position.x <= collider.position.x ? -1 : 1;
          Body.setVelocity(dynamic, {
            x: side * (1.35 + Math.random() * 0.7),
            y: Math.min(dynamic.velocity.y, -1.1)
          });
          Body.setAngularVelocity(dynamic, side * 0.045);
        }

        if (speed > 1.35) {
          strongest = Math.max(strongest, Math.min(1, speed / 14));
        }
      }

      if (strongest > 0 && now - lastImpactAt >= IMPACT_THROTTLE_MS) {
        lastImpactAt = now;
        impactCallbackRef.current?.(strongest);
      }
    }

    function handleActiveCollision(event: Matter.IEventCollision<Matter.Engine>) {
      if (motion.matches) return;
      for (const pair of event.pairs) {
        const isA = pair.bodyA.label === "hero-collider";
        const isB = pair.bodyB.label === "hero-collider";
        if (!isA && !isB) continue;

        const collider = isA ? pair.bodyA : pair.bodyB;
        const dynamic = isA ? pair.bodyB : pair.bodyA;
        if (dynamic.isStatic || drag?.prop.body === dynamic) continue;

        if (
          dynamic.position.y < collider.position.y &&
          Math.abs(dynamic.velocity.x) < 0.65 &&
          Math.abs(dynamic.velocity.y) < 0.65
        ) {
          const side = dynamic.position.x <= collider.position.x ? -1 : 1;
          Body.setVelocity(dynamic, {
            x: side * 1.4,
            y: Math.min(dynamic.velocity.y, -0.5)
          });
          Body.setAngularVelocity(dynamic, side * 0.04);
        }
      }
    }

    function spawnTrailPiece(pos: Matter.Vector, vx: number, vy: number) {
      if (avatarPool.length === 0) return;
      const piece = pickRandomAvatar();
      const baseSize = width <= MOBILE_BREAKPOINT
        ? Math.max(38, Math.min(56, width * 0.108))
        : Math.max(46, Math.min(88, width * 0.06));
      const size = Math.round(baseSize * (0.84 + Math.random() * 0.3));
      const radius = size / 2;
      const scatterX = (Math.random() - 0.5) * 14;
      const scatterY = (Math.random() - 0.5) * 14;
      const cx = Math.max(sideGap + radius, Math.min(width - sideGap - radius, pos.x + scatterX));
      let cy = Math.max(radius, Math.min(floor - radius, pos.y + scatterY));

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

      const angle = ((Math.random() - 0.5) * 28 * Math.PI) / 180;

      // Launch with pointer swipe momentum + playful upward pop.
      const launch = {
        x: vx * 0.34 + (Math.random() - 0.5) * 2.8,
        y: Math.min(6, vy * 0.28 - 2.6 - Math.random() * 2.2)
      };
      const launchSpeed = Math.hypot(launch.x, launch.y);
      if (launchSpeed > 18) {
        const scale = 18 / launchSpeed;
        launch.x *= scale;
        launch.y *= scale;
      }
      const spinBias = Math.abs(vx) > 0.5 ? Math.sign(vx) * 0.045 : 0;
      spawnPiece(piece, size, { x: cx, y: cy }, angle, launch, spinBias + (Math.random() - 0.5) * 0.09);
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
        const rowWidth = (rowCount - 1) * stepX;
        const rowOffset = row % 2 === 1
          ? (rowCount < perRow ? 0 : stepX * 0.22)
          : -stepX * 0.12;
        const rawX = width / 2 - rowWidth / 2 + col * stepX + rowOffset;
        const clampedX = Math.max(sideGap + prop.radius, Math.min(width - sideGap - prop.radius, rawX));
        const halfHeight = prop.body.bounds.max.y - prop.body.position.y;
        const y = floor - row * rowStepY - halfHeight;
        Body.setPosition(prop.body, { x: clampedX, y });
        Sleeping.set(prop.body, true);
      });
    }

    function arrange(drop: boolean) {
      arranged = true;
      stopBrush();
      releasePointer();
      clearDynamicProps();
      Composite.clear(engine.world, false);
      Engine.clear(engine);
      heroColliders = [];
      width = stage.clientWidth;
      height = stage.clientHeight;
      floor = height - Number.parseFloat(getComputedStyle(stage).paddingBottom);
      sideGap = Math.min(16, width * 0.015);
      const isMobile = width <= MOBILE_BREAKPOINT;

      const baseSizes = baseElements.map((element) => element.offsetWidth);
      const avgBaseSize = baseSizes.length > 0
        ? baseSizes.reduce((sum, value) => sum + value, 0) / baseSizes.length
        : 44;
      const extraCount = computeMobileFillCount(avgBaseSize);
      const usableWidth = Math.max(120, width - sideGap * 2);
      const fillCols = Math.max(4, Math.min(7, Math.floor((usableWidth - avgBaseSize * 0.6) / (avgBaseSize * 1.24)) + 1));
      const fillRowStep = Math.max(82, avgBaseSize * 1.9);
      const fillStartOffset = BASE_MAX_ENTRANCE_OFFSET + avgBaseSize * 1.85;
      const maxSpawnOffset = extraCount > 0
        ? fillStartOffset + Math.floor((extraCount - 1) / fillCols) * fillRowStep + 40
        : BASE_MAX_ENTRANCE_OFFSET;
      const wallTopPad = Math.max(740, maxSpawnOffset + 320);
      const wallCenterY = height / 2 - (wallTopPad - 140) / 2;
      const wallHeight = height + wallTopPad;

      const border = { isStatic: true, friction: 0.5, restitution: 0.55 };
      const walls = [
        Bodies.rectangle(sideGap - 70, wallCenterY, 140, wallHeight, border),
        Bodies.rectangle(width - sideGap + 70, wallCenterY, 140, wallHeight, border),
        Bodies.rectangle(width / 2, floor + 70, width + 280, 140, border)
      ];
      heroColliders = buildHeroColliders();
      const baseOptions = { restitution: 0.55, friction: 0.43, frictionAir: 0.011, sleepThreshold: 26 };

      const baseProps: Prop[] = baseElements.map((element, i) => {
        const anchor = { x: element.offsetLeft, y: element.offsetTop };
        const size = baseSizes[i] ?? element.offsetWidth;
        const radius = size / 2;
        const entrance = entrances[i % entrances.length];
        const tilt = Number.parseFloat(getComputedStyle(element).getPropertyValue("--tilt")) * Math.PI / 180;
        const x = isMobile
          ? Math.max(sideGap + radius, Math.min(width - sideGap - radius, anchor.x))
          : anchor.x;
        const entranceOffset = entrance.offset + (isMobile && i === 10 ? 76 : 0);
        const y = drop ? -size * 0.74 - entranceOffset : anchor.y;
        const isBlock = element.dataset.shape === "block";
        const body = isBlock
          ? Bodies.rectangle(x, y, size * 0.98, size * 0.98,
            { ...baseOptions, chamfer: { radius: size * 0.14 } })
          : Bodies.circle(x, y, size * 0.45, baseOptions);
        // Higher rotational inertia keeps the faces readable as they rebound.
        Body.setInertia(body, body.inertia * (isBlock ? 7 : 2.65));
        Body.setAngle(body, drop && isBlock ? tilt * 0.12 : tilt);
        if (drop) {
          Body.setVelocity(body, { x: entrance.drift * Math.min(1, width / 720), y: 1.75 });
          Body.setAngularVelocity(body, entrance.spin * (isBlock ? 0.12 : 0.63));
        } else if (!isMobile) {
          Body.setPosition(body, { x, y: floor - (body.bounds.max.y - body.position.y) });
          Sleeping.set(body, true);
        }
        return { element, body, anchor, radius };
      });

      const mobileFillProps: Prop[] = [];
      for (let k = 0; k < extraCount; k++) {
        const piece = mobileFillSource[k % mobileFillSource.length];
        const variation = MOBILE_FILL_VARIATIONS[k % MOBILE_FILL_VARIATIONS.length];
        const size = Math.round(avgBaseSize * variation);
        const radius = size / 2;
        const element = createDynamicElement(piece, size, "mobile-fill");
        const isBlock = piece.id.startsWith("blocks/");
        const tilt = (MOBILE_FILL_TILTS[k % MOBILE_FILL_TILTS.length] * Math.PI) / 180;

        const row = Math.floor(k / fillCols);
        const col = k % fillCols;
        const colCount = Math.min(fillCols, extraCount - row * fillCols);
        const span = Math.max(0, usableWidth - size * 1.1);
        const baseT = colCount <= 1 ? 0.5 : col / (colCount - 1);
        const stagger = row % 2 === 1 && colCount === fillCols ? 0.42 / fillCols : 0;
        const t = Math.min(0.98, Math.max(0.02, baseT * (1 - stagger) + stagger * 0.5));
        const x = Math.max(sideGap + radius, Math.min(width - sideGap - radius, sideGap + size * 0.55 + t * span));
        const verticalJitter = (col * 17 + row * 13) % 28;
        const y = drop ? -size * 0.74 - (fillStartOffset + row * fillRowStep + verticalJitter) : floor - radius;

        const body = isBlock
          ? Bodies.rectangle(x, y, size * 0.98, size * 0.98,
            { ...baseOptions, chamfer: { radius: size * 0.14 } })
          : Bodies.circle(x, y, size * 0.45, baseOptions);
        Body.setInertia(body, body.inertia * (isBlock ? 7 : 2.65));
        Body.setAngle(body, drop && isBlock ? tilt * 0.12 : tilt);
        if (drop) {
          const drift = ((width / 2 - x) / width) * 0.14;
          const spin = (k % 2 === 0 ? 1 : -1) * 0.0065;
          Body.setVelocity(body, { x: drift, y: 1.75 });
          Body.setAngularVelocity(body, spin * (isBlock ? 0.12 : 0.63));
        }
        mobileFillProps.push({ element, body, anchor: { x: 0, y: 0 }, radius, mobileFill: true });
      }

      props = [...baseProps, ...mobileFillProps];
      if (!drop && isMobile) {
        placeSettledMobileRows(props, avgBaseSize);
      }

      Composite.add(engine.world, [...walls, ...heroColliders, ...props.map(({ body }) => body)]);
      draw();
      stage.dataset.ready = "";
      wake();
    }

    function pointerPosition(event: PointerEvent) {
      const rect = stage.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    function hit(target: EventTarget | null) {
      return target instanceof Element ? props.find(({ element }) => element.contains(target)) : undefined;
    }

    function grab(event: PointerEvent) {
      if (drag || brush || event.button !== 0) return;
      if (!arranged) {
        if (entranceTimer !== undefined) {
          window.clearTimeout(entranceTimer);
          entranceTimer = undefined;
        }
        arrange(!motion.matches);
      }
      const prop = hit(event.target);
      const anchor = pointerPosition(event);

      if (prop) {
        if (prop.exiting) return;
        prop.impactAnimation?.cancel();
        if (prop.spawned) clearPropTimers(prop);
        Sleeping.set(prop.body, false);
        const joint = Constraint.create({
          pointA: anchor, bodyB: prop.body, pointB: Vector.sub(anchor, prop.body.position),
          stiffness: 0.26, damping: 0.14, length: 0
        });
        Composite.add(engine.world, joint);
        drag = { joint, id: event.pointerId, prop, captureTarget: prop.element, start: anchor };
        prop.element.setPointerCapture(event.pointerId);
        prop.element.dataset.grabbed = "";
        wake();
        return;
      }

      // Empty-space drag: start continuous sticker trail brush.
      if (avatarPool.length === 0) return;
      const now = performance.now();
      brush = {
        id: event.pointerId,
        lastX: anchor.x,
        lastY: anchor.y,
        lastTime: now,
        vx: 0,
        vy: 0,
        lastSpawnX: anchor.x,
        lastSpawnY: anchor.y,
        lastSpawnTime: 0,
        hasSpawned: false
      };
      stage.setPointerCapture(event.pointerId);
    }

    function move(event: PointerEvent) {
      if (brush?.id === event.pointerId) {
        const pos = pointerPosition(event);
        const now = performance.now();
        const dt = Math.max(8, now - brush.lastTime);
        const instVx = ((pos.x - brush.lastX) / dt) * step;
        const instVy = ((pos.y - brush.lastY) / dt) * step;
        brush.vx = brush.vx * 0.55 + instVx * 0.45;
        brush.vy = brush.vy * 0.55 + instVy * 0.45;
        brush.lastX = pos.x;
        brush.lastY = pos.y;
        brush.lastTime = now;

        const distFromLastSpawn = Math.hypot(pos.x - brush.lastSpawnX, pos.y - brush.lastSpawnY);
        const threshold = brush.hasSpawned ? TRAIL_SPAWN_DISTANCE : FIRST_SPAWN_DISTANCE;
        const cooledDown = !brush.hasSpawned || (now - brush.lastSpawnTime) >= TRAIL_SPAWN_COOLDOWN_MS;

        if (distFromLastSpawn >= threshold && cooledDown) {
          brush.hasSpawned = true;
          brush.lastSpawnX = pos.x;
          brush.lastSpawnY = pos.y;
          brush.lastSpawnTime = now;
          stage.dataset.painting = "";
          spawnTrailPiece(pos, brush.vx, brush.vy);
          markInteraction();
        }
        return;
      }

      if (drag?.id !== event.pointerId) return;
      const anchor = pointerPosition(event);
      if (drag.start && Math.hypot(anchor.x - drag.start.x, anchor.y - drag.start.y) >= FIRST_SPAWN_DISTANCE) {
        drag.start = null;
        markInteraction();
      }
      const { radius } = drag.prop;
      drag.joint.pointA = {
        x: Math.max(sideGap + radius, Math.min(width - sideGap - radius, anchor.x)),
        y: Math.max(radius, Math.min(floor - radius, anchor.y))
      };
      Sleeping.set(drag.prop.body, false);
      wake();
    }

    function end(event: PointerEvent) {
      if (brush?.id === event.pointerId) {
        stopBrush();
        return;
      }
      if (drag?.id === event.pointerId) releasePointer();
    }

    function toss(prop: Prop, x: number, y: number) {
      if (prop.exiting) return;
      if (prop.spawned) scheduleExit(prop);
      Sleeping.set(prop.body, false);
      Body.setVelocity(prop.body, { x, y });
      Body.setAngularVelocity(prop.body, Math.sign(x) * 0.09);
      wake();
      markInteraction();
    }

    function keyboard(event: KeyboardEvent) {
      const prop = hit(event.target);
      const velocity = arrowVelocity[event.key];
      if (!prop || !velocity) return;
      event.preventDefault();
      toss(prop, ...velocity);
    }

    function activate(event: MouseEvent) {
      const prop = hit(event.target);
      if (!prop || event.detail !== 0) return;
      toss(prop, prop.body.position.x < width / 2 ? 10 : -10, -14);
    }

    function visibility() {
      if (document.hidden) {
        stopBrush();
        releasePointer();
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        wake();
      }
    }

    const resize = new ResizeObserver((entries) => {
      const stageChanged = stage.clientWidth !== width || stage.clientHeight !== height;
      if (stageChanged && arranged) {
        arrange(false);
        return;
      }
      if (arranged && entries.some((entry) => entry.target !== stage)) {
        syncHeroColliders();
      }
    });
    const syncMotion = () => {
      if (motion.matches) {
        if (entranceTimer !== undefined) {
          window.clearTimeout(entranceTimer);
          entranceTimer = undefined;
        }
        arrange(false);
      }
    };

    Events.on(engine, "collisionStart", handleCollision);
    Events.on(engine, "collisionActive", handleActiveCollision);
    if (motion.matches || entranceDelayMs <= 0) {
      arrange(!motion.matches);
    } else {
      entranceTimer = window.setTimeout(() => {
        entranceTimer = undefined;
        arrange(true);
      }, entranceDelayMs);
    }
    colliderSettleTimer = window.setTimeout(() => {
      colliderSettleTimer = undefined;
      syncHeroColliders();
    }, Math.max(entranceDelayMs + 520, 1050));

    if (launchRef) launchRef.current = launchFace;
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

    return () => {
      if (launchRef?.current === launchFace) launchRef.current = null;
      if (entranceTimer !== undefined) window.clearTimeout(entranceTimer);
      if (colliderSettleTimer !== undefined) window.clearTimeout(colliderSettleTimer);
      Events.off(engine, "collisionStart", handleCollision);
      Events.off(engine, "collisionActive", handleActiveCollision);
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
      cancelAnimationFrame(frame);
      Composite.clear(engine.world, false);
      Engine.clear(engine);
      delete stage.dataset.ready;
    };
  }, [pieces, pool, launchRef, colliderRef, onFirstInteraction, entranceDelayMs]);

  return (
    <div className="physics-field" ref={field} role="group" aria-label="Draggable avatars">
      {pieces.map((piece, index) => (
        <button key={piece.id} type="button" className={`field-piece slot-${index}`}
          data-shape={piece.id.startsWith("blocks/") ? "block" : "round"}
          aria-label={`Toss ${piece.name}`}>
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet={piece.still} />
            <img src={piece.src} alt="" draggable={false} />
          </picture>
        </button>
      ))}
    </div>
  );
}
