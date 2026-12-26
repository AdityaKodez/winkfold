import { useId } from "react";

export default function NavLogoArtwork() {
  const iceId = useId();
  return (
    <>
      <defs>
        <linearGradient id={iceId} x1="0.35" y1="0" x2="0.65" y2="1">
          <stop stopColor="#f3feff" />
          <stop offset=".46" stopColor="#92e6ff" />
          <stop offset="1" stopColor="#559bfa" />
        </linearGradient>
      </defs>
      <g className="wf-nav-jolt">
        <g className="wf-nav-mark">
          <g transform="rotate(-6 20 20)" strokeWidth="3.1" strokeLinejoin="round" strokeLinecap="round">
            <path className="wf-nav-gold" d="M2 14C-.2 4.4 9.8 .9 13.1 9.1L14.1 13.1 15.3 8.3C17.1 1.4 24.5 1.9 25.5 8.8L26.1 12.8 27.9 7.5C30.1 1 39.8 3 38.1 12.6L34.8 28C32.8 37.5 23.3 38.3 19.7 30.5 15.5 38.7 6.8 37.3 5.2 28.7Z" fill="#ffcf42" stroke="#ffcf42" />
            <g className="wf-nav-ice">
              <path d="M.5 10 5 4 11 4.5 14 11 17 4 22 2.5 26 6 27 11 30 4 36 3 40 9 35.5 30 29 37 23 36 19.7 31 15 36.5 9 36 4 30Z" fill={`url(#${iceId})`} stroke="#3895dc" strokeWidth="1.3" />
              <path fill="#fff" d="M.5 10 5 4 11 4.5 5 8 4 15ZM14 11 17 4 22 2.5 19 8ZM27 11 30 4 36 3 32 8Z" />
              <path fill="#54bcf7" d="M5 8 11 4.5 14 11ZM19 8 22 2.5 26 6 27 11ZM32 8 36 3 40 9 31 13Z" />
              <path fill="#397ede" d="M.5 10 8 26 4 30ZM4 30 15 36.5 9 36ZM19.7 31 29 37 23 36ZM40 9 35.5 30 31 27Z" />
              <path fill="#c2f6ff" d="M4 30 8 26 15 36.5ZM8 26 19.7 31 15 36.5ZM19.7 31 31 27 29 37ZM31 27 40 9 34 20Z" />
              <path fill="#fff" d="M2 14 9 19 6.5 21 12 26 4 21 6.5 19ZM35.5 30 30 25 34 23 33 16 36 24 32.5 25ZM27 11 21 14 23 16 17 20 21 16 19 14Z" />
            </g>
            <g className="wf-nav-face" transform="translate(13 18.6)">
              <ellipse className="wf-nav-left-eye" rx="2.08" ry="3.5" fill="#252324" />
              <path className="wf-nav-left-squint" d="M-2.7 -2.6 2.5 .35 -2.5 2.45" fill="none" stroke="#252324" />
              <ellipse className="wf-nav-open-eye" cx="14" rx="2.08" ry="3.5" fill="#252324" />
              <path className="wf-nav-blush" d="M-5 4h2m20 0h2" stroke="#ff836c" />
              <path className="wf-nav-mark-wink" d="M16.8 -2.9 11.2 .35 16.5 2.35" fill="none" stroke="#252324" />
              <path className="wf-nav-mouth" d="M3.2 5.1C4.8 7.8 8.8 7.8 10.8 4.9" fill="none" stroke="#252324" />
              <path className="wf-nav-brace-mouth" d="M4.2 6.6C5.7 4.7 8.3 4.7 9.8 6.6" fill="none" stroke="#252324" />
            </g>
            <g className="wf-nav-cracks" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <g className="wf-nav-cracks-1">
                <path className="wf-nav-crack-shade" d="M8 5 12 11.5 7.5 17.5 10 23M33 5.5 29.5 12.5 34.5 18.5M20 4.5 19 12 22.5 15.5" pathLength={1} />
                <path className="wf-nav-crack-line" d="M8 5 12 11.5 7.5 17.5 10 23M33 5.5 29.5 12.5 34.5 18.5M20 4.5 19 12 22.5 15.5" pathLength={1} />
              </g>
              <g className="wf-nav-cracks-2">
                <path className="wf-nav-crack-shade" d="M19 12 12 11.5M22.5 15.5 29.5 12.5M19 12 20 20.5 16 28.5 11 35.5M20 20.5 25.5 28.5 29.5 36M7.5 17.5 2.5 20.5M10 23 4.5 29.5M34.5 18.5 38 22M29.5 12.5 37.5 11M25.5 28.5 34.5 29.5" pathLength={1} />
                <path className="wf-nav-crack-line" d="M19 12 12 11.5M22.5 15.5 29.5 12.5M19 12 20 20.5 16 28.5 11 35.5M20 20.5 25.5 28.5 29.5 36M7.5 17.5 2.5 20.5M10 23 4.5 29.5M34.5 18.5 38 22M29.5 12.5 37.5 11M25.5 28.5 34.5 29.5" pathLength={1} />
              </g>
            </g>
          </g>
          <path className="wf-nav-ice-glint" fill="#fff" stroke="#67caff" strokeWidth=".8" d="M32 -7Q33 1 40 2 33 3 32 11 31 3 24 2 31 1 32 -7Z" />
        </g>
      </g>
    </>
  );
}
