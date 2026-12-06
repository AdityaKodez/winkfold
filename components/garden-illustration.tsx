"use client";

import {
  motion, stagger, useMotionTemplate, useMotionValue, useMotionValueEvent,
  useReducedMotion, useSpring, type MotionValue, type Variants,
} from "framer-motion";

type GardenPlant = {
  id: string;
  x: number;
  y: number;
  rootX: number;
};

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

function Plant({
  plant, pointer, lean, source,
}: {
  plant: GardenPlant;
  source: string;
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
        href={`${source}#${plant.id}`}
        style={{ transform, transformOrigin: `${plant.rootX}px 100%` }}
      />
    </motion.g>
  );
}

export default function GardenIllustration({
  source, plants, viewBox, foreground,
}: {
  source: string;
  plants: readonly GardenPlant[];
  viewBox: string;
  foreground?: string;
}) {
  const pointer = useMotionValue<PointerPosition>(null);
  const reducedMotion = useReducedMotion();

  return (
    <motion.svg
      aria-hidden="true"
      focusable="false"
      className="wf-docs-wildflowers"
      viewBox={viewBox}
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
      {plants.map((plant, index) => (
        <Plant
          key={plant.id}
          plant={plant}
          source={source}
          pointer={pointer}
          lean={index % 2 ? 3 : -3}
        />
      ))}
      {foreground && <use href={`${source}#${foreground}`} />}
    </motion.svg>
  );
}
