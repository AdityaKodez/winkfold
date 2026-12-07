"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export function BlurText({
  text,
  delay = 0,
  stagger = 0.055,
  className,
}: {
  text: string;
  delay?: number;
  stagger?: number;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const words = text.split(" ");

  return (
    <span className={className} aria-label={text}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`} aria-hidden="true">
          <motion.span
            style={{ display: "inline-block", willChange: "transform, opacity, filter" }}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 12, filter: "blur(10px)" }
            }
            animate={
              reducedMotion
                ? { opacity: 1 }
                : {
                    opacity: 1,
                    y: 0,
                    filter: "blur(0px)",
                    transitionEnd: { filter: "none", willChange: "auto" },
                  }
            }
            transition={{
              duration: reducedMotion ? 0.2 : 0.44,
              delay: delay + index * stagger,
              ease: EASE_OUT,
            }}
          >
            {word}
          </motion.span>
          {index < words.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}

export function BlurReveal({
  children,
  delay = 0,
  y = 10,
  blur = 8,
  duration = 0.44,
  className,
  inline = false,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  blur?: number;
  duration?: number;
  className?: string;
  inline?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const Component = inline ? motion.span : motion.div;

  return (
    <Component
      className={className}
      style={inline ? { display: "inline-block" } : undefined}
      initial={
        reducedMotion
          ? { opacity: 0 }
          : { opacity: 0, y, filter: `blur(${blur}px)` }
      }
      animate={
        reducedMotion
          ? { opacity: 1 }
          : {
              opacity: 1,
              y: 0,
              filter: "blur(0px)",
              transitionEnd: { filter: "none", willChange: "auto" },
            }
      }
      transition={{
        duration: reducedMotion ? 0.2 : duration,
        delay,
        ease: EASE_OUT,
      }}
    >
      {children}
    </Component>
  );
}
