import type { CSSProperties, ReactNode } from "react";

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
  const words = text.split(" ");
  return (
    <span className={className} aria-label={text}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`} aria-hidden="true">
          <span
            className="wf-reveal wf-reveal-inline"
            style={{ animationDelay: `${delay + index * stagger}s` }}
          >
            {word}
          </span>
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
  className = "",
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
  const Tag = inline ? "span" : "div";
  return (
    <Tag
      className={`wf-reveal ${inline ? "wf-reveal-inline" : ""} ${className}`.trim()}
      style={{
        animationDelay: `${delay}s`,
        "--reveal-duration": `${duration}s`,
        "--reveal-y": `${y}px`,
        "--reveal-blur": `${blur}px`,
      } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
