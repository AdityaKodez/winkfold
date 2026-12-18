import { useEffect, useRef, type RefObject } from "react";

const SCALE = 0.64;
const INK = "#231f23";
const PAPER = "#fffdf5";
const GOLD = "#ffcf42";
const WOOL = "#ee394b";
type Point = [number, number];
type Expression = "smile" | "blink" | "gasp" | "wince" | "wink";
type Pose = {
  at: number;
  action: "climb" | "cross" | "fall" | "sit";
  hip: Point;
  tilt: number;
  hands: [Point, Point];
  feet: [Point, Point];
  face: Expression;
};
type Choreography = {
  stacked: boolean;
  start: number;
  edge: number;
  gap: number;
  floor: number;
  finish: number;
  keys: Pose[];
};

// The stage follows the two pill edges in CSS pixels. Limb coordinates are
// local to the hips, so a hand can stay on the rim through the pull-up.
function choreography(docs: DOMRect, command: DOMRect, previous?: Choreography): Choreography {
  const stacked = command.top > docs.bottom;
  const origin = stacked ? docs.left + docs.width / 2 : (docs.left + command.right) / 2;
  const start = docs.left - origin + 32;
  const edge = docs.right - origin - 16;
  const gap = stacked ? docs.right - origin + 25 : (docs.right + command.left) / 2 - origin;
  const floor = command.top - docs.top;
  const drop = stacked ? floor : 11;
  const finish = command.right - origin - 22;
  // Re-entering the viewport reattaches the resize observer, even after a pure scroll.
  if (previous && previous.stacked === stacked && previous.start === start && previous.edge === edge
    && previous.gap === gap && previous.floor === floor && previous.finish === finish) return previous;

  const keys: Pose[] = [];
  let action: Pose["action"] = "climb";
  const key = (at: number, x: number, y: number, tilt: number, left: Point, right: Point,
    back: Point, front: Point, face: Expression = "smile") =>
    keys.push({ at, action, hip: [x, y], tilt, hands: [left, right], feet: [back, front], face });

  function stand(at: number, x: number, y: number) {
    key(at, x, y - 17 * SCALE, 0, [-13, -1], [13, -1], [-6, 17], [6, 17]);
  }

  function walk(at: number, from: number, to: number, y: number) {
    const steps = Math.max(2, Math.round((to - from) / 16));
    const stepMs = 190;
    const stride = (to - from) / steps;
    for (let i = 1; i < steps * 6; i++) {
      const phase = i / 6;
      const swing = Math.sin(phase * Math.PI);
      const lift = Math.abs(Math.cos(phase * Math.PI));
      const height = 15 + 2.5 * lift;
      // One shoe stays planted for the whole step as the other passes it.
      const shoe = (offset: number): Point => {
        const p = (phase + 0.5 + offset) % 2;
        const u = p <= 1 ? 0.5 - p : -Math.cos((p - 1) * Math.PI) / 2;
        return [u * stride / SCALE + (offset ? 1 : -2), height - (p > 1 ? 7 * lift : 0)];
      };
      key(at + phase * stepMs, from + phase * stride, y - height * SCALE, 5 + 3 * swing,
        [-8 - 11 * swing, -1 - 5 * swing ** 2], [11 + 7 * swing, -2 - 6 * swing ** 2], shoe(0), shoe(1));
    }
    const end = at + steps * stepMs;
    stand(end, to, y);
    return end;
  }

  // Peek, blink, duck for leverage, then hook one knee over the edge.
  key(0, start, 33, -9, [-13, -27], [13, -27], [-5, 16], [5, 16]);
  key(180, start, 17, -9, [-13, -26], [13, -26], [-5, 16], [5, 16]);
  key(330, start, 11, -5, [-13, -17], [13, -17], [-5, 16], [5, 16]);
  key(510, start, 11, -5, [-13, -17], [13, -17], [-5, 16], [5, 16], "blink");
  key(600, start, 14, 2, [-13, -22], [13, -22], [-5, 16], [5, 16]);
  key(740, start, 18, 5, [-13, -28], [13, -28], [-5, 16], [5, 16], "wince");
  key(930, start, 1, 15, [-13, -1], [13, -1], [-5, 15], [18, -2], "wince");
  key(1060, start, -6, 10, [-13, 9], [14, 5], [-8, 8], [13, 9]);
  action = "cross";
  key(1180, start, -4, 9, [-14, 5], [15, 1], [-8, 6], [10, 6]);
  stand(1360, start, 0);

  // Miss a step, land on the seat, then push off with both hands.
  const trip = walk(1490, start, edge, 0);
  key(trip + 115, edge + 6, -10, 15, [-18, -12], [17, -9], [-8, 16], [14, 14], "gasp");
  key(trip + 250, edge + 10, -11, 10, [-18, -17], [19, -16], [-12, 16], [16, 7], "gasp");
  // Clear the rounded Docs rim before dropping onto the lower mobile pill.
  const takeoff = trip + (stacked ? 420 : 330);
  const ledge = stacked ? gap - 13 : edge + 13;
  const fallMs = stacked ? 335 : 205;
  const impact = takeoff + fallMs;
  for (let i = 0; i < 5; i++) {
    const t = i / 5;
    key(takeoff + fallMs * t, ledge + (gap - ledge) * t, -11 + (drop + 10) * t * t, -8 - 10 * t,
      [-20, -21 + 15 * t ** 3], [20, -22 + 14 * t ** 3], [-11, 13 - 9 * t], [16 - 8 * t, 6 - 3 * t], "gasp");
  }
  action = "fall";
  key(impact, gap, drop - 1, -10, [-18, -4], [18, -6], [-7, 4], [8, 3], "wince");
  key(impact + 85, gap, drop - 4, -8, [-17, -6], [17, -9], [-7, 5], [7, 2], "wince");
  key(impact + 190, gap, drop - 2, -6, [-16, -1], [16, -1], [-7, 5], [7, 5], "wince");
  key(impact + 430, gap, drop - 2, -6, [-16, -1], [16, -1], [-7, 5], [7, 5], "blink");
  key(impact + 555, gap, drop - 3, 10, [-15, 2], [15, 1], [-6, 6], [7, 6]);
  action = "cross";
  stand(impact + 770, gap, drop);

  let resume = impact + 920;
  let landing = gap;
  if (!stacked) {
    landing = gap + 29;
    key(resume, gap, drop - 6, 14, [-17, -6], [16, -6], [-6, 8], [6, 8]);
    key(resume + 145, gap + 12, -14, 7, [-19, -13], [19, -19], [-11, 10], [12, 13]);
    key(resume + 225, gap + 21, -15, 4, [-17, -8], [17, -13], [-10, 12], [11, 15]);
    key(resume + 340, landing, -7, 10, [-15, -4], [15, -4], [-7, 11], [7, 11]);
    resume += 445;
    stand(resume, landing, floor);
  }

  const sit = walk(resume, landing, finish, floor);
  action = "sit";
  key(sit + 160, finish, floor - 11, -6, [-13, -1], [13, -1], [-6, 17], [6, 17]);
  key(sit + 330, finish, floor - 5, 9, [-13, 6], [13, 6], [-8, 14], [9, 14], "blink");
  key(sit + 435, finish, floor - 1, -7, [-13, 0], [13, 0], [-10, 9], [10, 9]);
  key(sit + 620, finish, floor - 2, -4, [-13, 1], [13, 1], [-6, 17], [7, 15]);
  key(sit + 830, finish, floor - 2, -7, [-14, 1], [14, 1], [-9, 9], [5, 19], "wink");
  return { stacked, start, edge, gap, floor, finish, keys };
}

const CHEER_MS = 1100;

// Only literal artwork is shared. Moving limbs use frame-local paths.
const artwork = new Map<string, Path2D>();
function fixedPath(data: string) {
  let path = artwork.get(data);
  if (!path) {
    path = new Path2D(data);
    artwork.set(data, path);
  }
  return path;
}

function draw(ctx: CanvasRenderingContext2D, keys: Pose[], lastPosition: Point, time: number, gaze = 0, sinceCopy = Infinity, still = false) {
  const last = keys[keys.length - 1];
  const index = time >= last.at ? -1 : keys.findIndex((pose) => pose.at > time);
  const a = index < 0 ? last : keys[index - 1];
  const b = index < 0 ? a : keys[index];
  const t = a === b ? 0 : (time - a.at) / (b.at - a.at);
  const mix = (x: number, y: number) => x + (y - x) * t;
  const point = (p: Point, q: Point): Point => [mix(p[0], q[0]), mix(p[1], q[1])];
  const [x, y] = point(a.hip, b.hip);
  const happy = sinceCopy < CHEER_MS;
  const cheering = happy && !still && index < 0;
  const lift = cheering ? Math.sin(Math.PI * Math.min(1, sinceCopy / 450)) : 0;
  const reach = cheering ? Math.min(1, sinceCopy / 140, (CHEER_MS - sinceCopy) / 240) : 0;
  const tilt = mix(a.tilt, b.tilt) - 5 * gaze + 9 * reach;
  const sitting = a.action === "sit";
  const looking = a.action === "cross";
  const { face } = a;
  const canvas = ctx.canvas;
  const top = y - 8 * lift;
  if (lastPosition[0] !== x || lastPosition[1] !== top) {
    canvas.style.transform = `translate3d(${x}px, ${top}px, 0)`;
    lastPosition[0] = x;
    lastPosition[1] = top;
  }
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(3, 3);
  ctx.translate(32, 64);
  ctx.scale(SCALE, SCALE);
  ctx.lineJoin = ctx.lineCap = "round";

  function ink(path: string | Path2D, color: string, weight = 2.3) {
    const shape = typeof path === "string" ? fixedPath(path) : path;
    ctx.strokeStyle = INK;
    ctx.lineWidth = weight;
    if (color) {
      ctx.fillStyle = color;
      ctx.fill(shape);
    }
    ctx.stroke(shape);
  }

  function limb(path: string) {
    const shape = new Path2D(path);
    ink(shape, "", 7.5);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3.5;
    ctx.stroke(shape);
  }

  function oval(x: number, y: number, w: number, h: number, color = INK) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  const hands = a.hands.map((p, i): Point => {
    const [hx, hy] = point(p, b.hands[i]);
    return [hx + (i ? 9 : -9) * reach, hy - 23 * reach];
  });
  // Keep the seat planted. Each shoe swings up as the other hangs down.
  const dangling = index < 0;
  const swing = dangling ? Math.cos((time - a.at) * 2 * Math.PI / 1600) : 0;
  const feet = a.feet.map((p, i): Point => {
    if (!dangling) return point(p, b.feet[i]);
    const side = i ? 1 : -1;
    return [side * (7 + 4 * lift) - 2 * swing, 14 + side * 5 * swing - 5 * lift];
  });
  ctx.save();
  if (time < 1060) {
    ctx.beginPath();
    ctx.rect(-50, -100, 100, 100 - y / SCALE);
    ctx.clip();
  }

  function leg([fx, fy]: Point, i: number) {
    const hip = i ? 5 : -5;
    const knee = (hip + fx) / 2 + (sitting ? 0 : Math.max(0, 16 - fy) * 0.65);
    limb(`M${hip} -2 Q${knee} ${fy / 2} ${fx} ${fy - 5}`);
    ctx.save();
    ctx.translate(fx, fy);
    if (!looking && !i) ctx.scale(-1, 1);
    ctx.rotate(sitting ? (fy - 15) * 0.09 : Math.min(0, (fy - 13) * 0.055));
    ink("M-5 -1Q-6 -9 -2 -9L2 -9Q4 -9 4 -6C10 -6 10 0 7 0H-3Z", PAPER);
    ink("M-4 -2H8", "", 1.5);
    ctx.restore();
  }
  const fallen = a.action === "fall" && feet.every(([, fy]) => fy < 8);
  if (!fallen) feet.forEach(leg);

  // The fringed end trails behind the arm and settles when the walker sits.
  const settle = sitting ? 1 : b.action === "sit" ? t : 0;
  const flutter = still ? 0 : Math.sin(time / 125) * (0.12 - 0.095 * settle);
  ctx.save();
  ctx.translate(-9, -15);
  ctx.rotate(-0.28 * settle + flutter + 0.32 * lift);
  ink("M0 0C-10 4 -14 -5 -26 0L-24 9C-14 4 -8 14 1 8Z", WOOL, 2);
  ink("M-25 1L-29 2M-24.5 4.5L-28 6M-24 8L-27 9.5", "", 2.2);
  ctx.fillStyle = PAPER;
  ctx.fill(fixedPath("M-22 -.2L-20 6.5L-17 6.6L-19 -.6ZM-15 -.2L-13 7.2L-11 7.8L-13 .4Z"));
  ctx.restore();

  hands.forEach(([hx, hy], i) => {
    const side = i ? 1 : -1;
    limb(`M${side * 8} -13 Q${side * (14 + 5 * reach)} -10 ${hx} ${hy}`);
  });

  ink("M-11 -16Q-2 -23 11 -15L10 -5H-10Z", PAPER);
  ink("M-10 -16H-5L-4 -11H4L5 -16H10L11 -2Q11 4 0 2Q-12 4 -11 -3Z", "#5286ff");
  oval(-5, -8, 1.5, 1.5, PAPER);
  oval(5, -8, 1.5, 1.5, PAPER);
  if (fallen) {
    // On impact the soles face the viewer, in front of the bib.
    feet.forEach(([fx, fy]) => {
      ctx.save();
      ctx.translate(fx, fy - 5);
      ctx.rotate(fx * 0.05);
      ink("M-5 0C-6 -8 6 -8 5 0Q5 5 0 5Q-5 5 -5 0Z", PAPER);
      ink("M-3 1H3", "", 1.5);
      ctx.restore();
    });
  }

  // Winkfold's three lobes, with a forward glance for the crossing.
  ctx.save();
  ctx.rotate(tilt * Math.PI / 180);
  ctx.translate(-20, -49 + 2 * gaze);
  ink("M1 14C-1 3 9 0 13 9L14 13L15 8C17 0 25 1 26 9L27 12L29 7C32 0 42 2 39 13L36 28C34 38 24 39 20 32C15 40 5 37 4 28Z", GOLD, 2.6);
  ctx.translate((looking ? 23 : 20) - 1.5 * gaze, 20 + 3 * gaze);
  oval(-11, 4, 3.2, 1.9, "#ff9360");
  oval(10, 4, 2.8, 1.9, "#ff9360");
  if (happy) {
    ink("M-11 0Q-8 -6 -5 0M5 0Q8 -6 11 0", "", 2.6);
    ink("M-5 4Q0 5 5 4C4 11 -4 11 -5 4Z", INK, 1.7);
    oval(0, 8, 2.6, 1.2, "#ff8372");
  } else if (gaze > 0.2) {
    oval(-7, gaze, 2.2, 3);
    oval(7, gaze, 2.2, 3);
    ink("M-3 5Q0 7 3 5", "", 2.2);
  } else if (face === "wince") {
    ink("M-10 -3L-5 0L-10 1M9 -3L4 0L9 1M-3 7Q0 4 3 7", "", 2.5);
  } else {
    if (face === "blink") ink("M-9 0L-5 0M5 0L9 0", "");
    else {
      oval(-7, -1, 2.15, 3.6);
      if (face === "wink") ink("M9 -4L4 -1L9 1", "", 3);
      else oval(7, -1, 2.15, 3.6);
    }
    if (face === "gasp") oval(1, 6, 2.6, 3.3);
    else ink("M-4 4C-2 8 2 8 4 4", "", 2.5);
  }
  ctx.restore();

  // Wrap the ribbed collar over the chin, below the mouth even when looking down.
  ctx.save();
  ctx.translate(0, gaze);
  ctx.rotate(tilt * Math.PI / 540);
  ink("M-14 -16Q-13 -19 -9 -17Q1 -14 11 -17Q15 -18 14 -12Q14 -9 9 -9Q0 -7 -12 -10Q-16 -11 -14 -16Z", WOOL, 2);
  ctx.strokeStyle = "#aa203d";
  ctx.lineWidth = 1.8;
  ctx.stroke(fixedPath("M-12 -12Q0 -8 12 -12"));
  ctx.strokeStyle = "#ff8b83";
  ctx.lineWidth = 1.3;
  ctx.stroke(fixedPath("M-11 -15L-10 -13M-7 -14L-6 -12M-3 -13L-2 -11M1 -13L2 -11M5 -13L6 -11M9 -14L10 -12"));
  ctx.restore();
  ctx.restore();

  // The mitts stay in front of the lip while the body climbs out from behind it.
  if (time > 100) hands.forEach(([hx, hy], i) => {
    if (i && hx < 9) return;
    ctx.save();
    ctx.translate(hx, hy);
    if (time < 180) ctx.scale(1, (time - 100) / 80);
    if (i) ctx.scale(-1, 1);
    ink("M-5 1C-6 -5 0 -6 3 -3C6 -4 7 1 4 2C3 6 -4 6 -5 1Z", PAPER);
    ctx.restore();
  });
  ctx.restore();
}

export default function BridgeWalker({ actionsRef, reducedMotion, hovered, copiedAt }: {
  actionsRef: RefObject<HTMLElement | null>;
  reducedMotion: boolean;
  hovered: boolean;
  copiedAt: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reaction = useRef({ hovered, copiedAt });
  const refresh = useRef<(() => void) | null>(null);

  useEffect(() => {
    reaction.current = { hovered, copiedAt };
    refresh.current?.();
  }, [hovered, copiedAt]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    const actions = actionsRef.current;
    const pills = actions?.querySelectorAll("[data-collider-pill]");
    if (!ctx || !actions || !pills || pills.length !== 2) return;

    let frame = 0;
    let timer = 0;
    let elapsed = -240;
    let seatedFor: number | undefined;
    let gaze = 0;
    let walk: Choreography | undefined;
    const lastPosition: Point = [NaN, NaN];
    const pause = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
    const stop = () => {
      refresh.current = null;
      pause();
    };
    const observer = new ResizeObserver(() => {
      stop();
      walk = choreography(pills[0].getBoundingClientRect(), pills[1].getBoundingClientRect(), walk);
      const { keys } = walk;
      const end = keys[keys.length - 1].at;
      let previous = performance.now();
      let lastDraw = -Infinity;
      const paint = (now: number) => {
        // Keep the trip and landing visible even after a delayed frame.
        const delta = Math.min(50, Math.max(0, now - previous));
        previous = now;
        elapsed += delta;
        const sinceCopy = Math.max(0, now - reaction.current.copiedAt);
        const happy = sinceCopy < CHEER_MS;
        if (seatedFor !== undefined) seatedFor += delta;
        else if (elapsed >= end || reducedMotion || (elapsed < 0 && happy)) seatedFor = 0;
        else if (elapsed < 0) {
          frame = requestAnimationFrame(paint);
          return;
        }
        if (reducedMotion || seatedFor === undefined || happy || now - lastDraw >= 1000 / 30) {
          const time = seatedFor === undefined ? elapsed : end + seatedFor;
          const target = reaction.current.hovered && !happy ? 1 : 0;
          gaze += (target - gaze) * (reducedMotion ? 1 : 1 - Math.exp((lastDraw - now) / 75));
          draw(ctx, keys, lastPosition, reducedMotion ? end : time, gaze, sinceCopy, reducedMotion);
          lastDraw = now;
        }
        if (!reducedMotion) frame = requestAnimationFrame(paint);
        else if (happy) timer = window.setTimeout(() => paint(performance.now()), CHEER_MS - sinceCopy);
      };
      refresh.current = () => {
        if (document.hidden) return;
        pause();
        previous = performance.now();
        paint(previous);
      };
      refresh.current();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.observe(actions);
        observer.observe(pills[0]);
      } else {
        observer.disconnect();
        stop();
      }
    });
    const onVisibility = () => {
      if (document.hidden) pause();
      else refresh.current?.();
    };
    document.addEventListener("visibilitychange", onVisibility);
    visibility.observe(actions);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      visibility.disconnect();
      observer.disconnect();
    };
  }, [actionsRef, reducedMotion]);

  return <canvas ref={canvas} className="wf-bridge-walker" width={192} height={264} aria-hidden="true" />;
}
