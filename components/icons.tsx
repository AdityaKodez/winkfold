export function CopyIcon({ sheetsClass, checkClass }: { sheetsClass: string; checkClass: string }) {
  return (
    <>
      <svg className={sheetsClass} viewBox="0 0 18 18" fill="none">
        <rect x="6" y="6" width="9" height="9" rx="1.75" />
        <path d="M11.5 3.75A1.75 1.75 0 0 0 9.75 2H4a2 2 0 0 0-2 2v5.75a1.75 1.75 0 0 0 1.75 1.75" />
      </svg>
      <svg className={checkClass} viewBox="0 0 18 18" fill="none">
        <path d="m4 9.25 3.25 3.25L14 5.75" />
      </svg>
    </>
  );
}

export function ExternalArrow({ className, strokeWidth = 1.45 }: { className: string; strokeWidth?: number }) {
  return (
    <svg className={className} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M3.5 8.5 8.5 3.5M4.25 3.5h4.25v4.25" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DownloadIcon({ size }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 2.5v7.25M5 7.25 8 10.25l3-3M2.75 11.75v1a1 1 0 0 0 1 1h8.5a1 1 0 0 0 1-1v-1" stroke={size ? "currentColor" : undefined} strokeWidth={size ? "1.5" : undefined} strokeLinecap={size ? "round" : undefined} strokeLinejoin={size ? "round" : undefined} />
    </svg>
  );
}

export function SimpleCopyIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.75" stroke="currentColor" strokeWidth="1.4" />
      <path d="M3.75 10.5h-.5A1.25 1.25 0 0 1 2 9.25v-6A1.25 1.25 0 0 1 3.25 2h6A1.25 1.25 0 0 1 10.5 3.25v.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function CheckIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.25 8.5 6.4 11.65 12.75 4.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
