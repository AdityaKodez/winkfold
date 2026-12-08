const paths = {
  "up-right": "M3.5 8.5 8.5 3.5M4.25 3.5h4.25v4.25",
  left: "M9.5 6h-7m3-3-3 3 3 3",
  right: "M2.5 6h7m-3-3 3 3-3 3",
};

export default function LinkArrow({
  direction = "up-right",
  className,
}: {
  direction?: keyof typeof paths;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width="1.25em"
      height="1.25em"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[direction]} />
    </svg>
  );
}
