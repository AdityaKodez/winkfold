"use client";

import {
  motion, stagger, useMotionTemplate, useMotionValue, useMotionValueEvent,
  useReducedMotion, useSpring, type MotionValue, type Variants,
} from "framer-motion";

// Bloom centers and stem roots are in the illustration's viewBox coordinates.
const sprigs = [
  { id: "blush-spray", x: 33, y: 17, rootX: 13 },
  { id: "blue-star", x: 101, y: 54, rootX: 53 },
  { id: "golden-spray", x: 45, y: 104, rootX: 53 },
  { id: "coral-poppy", x: 145, y: 97, rootX: 139 },
  { id: "periwinkle-daisy", x: 211, y: 77, rootX: 214 },
  { id: "tall-buttercup", x: 337, y: 53, rootX: 346 },
  { id: "little-buttercup", x: 268, y: 104, rootX: 306 },
  { id: "field-buttercup", x: 368, y: 104, rootX: 346 },
  { id: "cornflower", x: 461, y: 70, rootX: 445 },
  { id: "lavender-buds", x: 407, y: 116, rootX: 441 },
  { id: "orange-cup", x: 554, y: 102, rootX: 545 },
] as const;

type PointerPosition = { x: number; y: number } | null;
const stemSpring = { stiffness: 270, damping: 17, mass: 0.65 };

const meadow: Variants = {
  resting: {},
  blooming: { transition: { delayChildren: stagger(0.045) } },
};

const sprig: Variants = {
  resting: (lean: number) => ({
    opacity: 0,
    transform: `translateY(5px) rotate(${lean}deg) scaleY(0.85)`,
  }),
  blooming: {
    opacity: 1,
    transform: "translateY(0px) rotate(0deg) scaleY(1)",
    transition: {
      duration: 0.78,
      ease: [0.22, 1, 0.36, 1],
      opacity: { duration: 0.35 },
    },
  },
};

function Flower({
  plant, pointer, lean,
}: {
  plant: (typeof sprigs)[number];
  pointer: MotionValue<PointerPosition>;
  lean: number;
}) {
  const angle = useSpring(0, stemSpring);
  const scale = useSpring(1, stemSpring);
  const transform = useMotionTemplate`rotate(${angle}deg) scale(${scale})`;

  useMotionValueEvent(pointer, "change", (point) => {
    const dx = point ? plant.x - point.x : 0;
    const distance = point ? Math.hypot(dx, plant.y - point.y) : Infinity;
    const influence = Math.max(0, 1 - distance / 84);
    angle.set(15 * influence * Math.max(-1, Math.min(1, dx / 28)));
    scale.set(1 + 0.075 * influence);
  });

  return (
    <motion.g custom={lean} variants={sprig}>
      <motion.use
        href={`/react-wildflowers.svg#${plant.id}`}
        style={{ transform, transformOrigin: `${plant.rootX}px 100%` }}
      />
    </motion.g>
  );
}

export default function DocsWildflowers() {
  const pointer = useMotionValue<PointerPosition>(null);
  const reducedMotion = useReducedMotion();

  return (
    <motion.svg
      aria-hidden="true"
      focusable="false"
      className="wf-docs-wildflowers"
      viewBox="0 -10 600 161"
      fill="none"
      onPointerMove={(event) => {
        if (reducedMotion || event.pointerType !== "mouse") return;
        const svg = event.currentTarget;
        const rect = svg.getBoundingClientRect();
        const box = svg.viewBox.baseVal;
        pointer.set({
          x: box.x + ((event.clientX - rect.left) / rect.width) * box.width,
          y: box.y + ((event.clientY - rect.top) / rect.height) * box.height,
        });
      }}
      onPointerLeave={() => pointer.set(null)}
      onPointerCancel={() => pointer.set(null)}
      initial="resting"
      whileInView="blooming"
      viewport={{ once: true, amount: 0.08 }}
      variants={meadow}
    >
      {sprigs.map((plant, index) => (
        <Flower key={plant.id} plant={plant} pointer={pointer} lean={index % 2 ? 3 : -3} />
      ))}
    </motion.svg>
  );
}
