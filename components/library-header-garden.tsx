import "./library-header-garden.css";

/**
 * Compact kitchen-garden sprig for the /library header's right margin.
 * Reuses the exact shapes and palette of the /library footer garden
 * (public/library-kitchen-garden.svg): pea vines, sugar snaps, strawberry fans,
 * berries, cream blossoms and a small carrot, drawn flat with round-capped stems.
 */
export default function LibraryHeaderGarden() {
  return (
    <svg
      className="wf-lib-header-garden"
      viewBox="0 0 200 112"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <g id="wf-lhg-pea-leaves">
          <path fill="#669956" d="M0 1C-16 2-24-7-24-16c10-2 22 4 24 17Z" />
          <path fill="#89AF62" d="M-1 1C0-17 12-25 23-24c2 11-9 24-24 25Z" />
          <path stroke="#4C7852" strokeWidth="1.2" strokeLinecap="round" d="M-17-12-1 0l17-18" />
        </g>
        <g id="wf-lhg-pea-flower">
          <path fill="#BB9ABE" d="M0 4C-9 5-18 0-17-6c1-5 9-3 15 1Z" />
          <path fill="#EDCADF" d="M0 4C-11-2-13-15-7-18c5-2 9 3 12 8 1-6 6-10 10-7 6 5-1 16-9 21Z" />
          <path fill="#F8E7F0" d="M-2 3C-1-3 3-7 8-6 9 0 6 3 2 5Z" />
          <path fill="#578157" d="m-4 2 5 2 5-2-3 6-6-1Z" />
        </g>
        <g id="wf-lhg-sugar-snap">
          <path fill="#73A866" d="M1-3C9 4 12 16 10 28 9 38 4 44 0 47c0-7-4-11-7-21-3-12-1-23 8-29Z" />
          <path fill="#9BC976" d="M1 0C8 5 10 18 8 28 7 34 4 39 2 41 6 28 4 11 1 0Z" />
          <path stroke="#476F45" strokeWidth="1.1" strokeLinecap="round" d="M-2 4c-5 11-2 27 2 35m-3-26c1-2 4-3 6 0m-6 8c1-3 4-3 6-1m-4 8c1-2 3-2 5-1" />
          <path fill="#406E4B" d="m0-7 3 4 5 4-7-1-6 5 1-7Z" />
        </g>
        <g id="wf-lhg-strawberry-leaf">
          <path fill="currentColor" d="m0 1-5-2-3-6-3 1-2-6-3 1-1-6-3 1 1-6-3-1 1-5-2-3 5 1 2-2 4 3 2-2 4 5 2-2 3 6 2-1 1 7 2-1C6-8 3-2 0 1Z" />
          <path stroke="#315F50" strokeOpacity=".67" strokeLinecap="round" strokeWidth="1" d="M0-1c-5-8-10-16-17-24m9 14-6-2m1-6-5-1m14 15v-5" />
        </g>
        <g id="wf-lhg-strawberry-fan">
          <use href="#wf-lhg-strawberry-leaf" color="#537F67" transform="rotate(-34)" />
          <use href="#wf-lhg-strawberry-leaf" color="#78A07A" transform="rotate(76)" />
          <use href="#wf-lhg-strawberry-leaf" color="#63906B" transform="rotate(28) scale(1.1)" />
        </g>
        <g id="wf-lhg-berry">
          <path fill="currentColor" d="M0 0C8-5 16-2 16 7c0 8-5 18-10 24-2 3-5 3-8 0C-10 25-18 15-17 7c1-8 9-11 17-7Z" />
          <path fill="#B84739" opacity=".34" d="M-15 3c0 10 11 22 20 27-2 4-5 4-8 1C-12 23-20 11-15 3Z" />
          <path stroke="#FFE19E" strokeWidth="1.7" strokeLinecap="round" d="m-10 7 1 2m8-4 1 2m9-1-1 2m-12 5 1 2m9-2-1 2m-6 5 1 2m4 3-1 2" />
          <path fill="#447858" d="m-1-4 4-5 1 6 8-1-6 5 3 4-8-3-4 4-1-5-8 1 6-5Z" />
        </g>
        <g id="wf-lhg-blossom">
          <path fill="#FFFAE5" stroke="#C7CDB0" strokeWidth="1.15" d="M0-3c-6-9-14-3-9 3-8 1-7 10 1 9-1 9 9 10 11 2 7 5 14-1 8-7 8-5 3-13-5-9 0-5-4-6-6 2Z" />
          <circle cx="1" cy="3" r="4.4" fill="#E6AC45" />
          <path stroke="#B67E36" strokeLinecap="round" d="m-1 2 1 1m3 0-1 2" />
        </g>
        <g id="wf-lhg-carrot-frond">
          <path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M0 0c4-19 4-39-1-60" />
          <path fill="currentColor" d="M2-12c-9-3-15-10-16-18 6 1 9 6 11 9-1-4-1-8 0-10 5 6 6 13 5 19Zm2-8c0-10 7-19 13-22 0 4-2 8-5 12l7-5c-3 8-8 13-15 15Zm-1-12C-5-36-10-43-10-50c5 2 7 6 9 10-1-4-1-7 0-9 4 5 5 11 4 17Zm0-11c0-8 4-15 9-18l-2 10 4-4c-1 6-6 11-11 12Zm-3-9c-5-6-6-13-4-19 3 2 6 9 4 19Z" />
        </g>
      </defs>

      {/* Soil line, echoing the faint garden baseline in the footer */}
      <path stroke="#83926a" strokeOpacity=".5" strokeWidth="1" strokeLinecap="round" d="M8 108c40-2 140-2 184 0" />

      {/* Strawberry runners along the ground */}
      <g stroke="#71947A" strokeWidth="1.8" strokeLinecap="round">
        <path d="M62 107c-12-6-24-6-36-3" />
        <path d="M128 107c12-6 24-6 34-3" />
      </g>

      {/* Climbing pea vine */}
      <path stroke="#53805B" strokeWidth="3.1" strokeLinecap="round" d="M52 107c-14-14-18-26-10-38 7-11 24-14 23-28 0-10-11-13-9-22 1-6 7-9 12-7" />
      <path stroke="#669561" strokeWidth="1.8" strokeLinecap="round" d="M44 80c-8-3-12-11-9-17m26-6c10 1 17-4 17-9M58 24c-6-2-9-7-7-11" />
      <use href="#wf-lhg-pea-leaves" transform="translate(45 82) rotate(-27) scale(.72)" />
      <use href="#wf-lhg-pea-leaves" transform="translate(62 58) rotate(33) scale(.68)" />
      <use href="#wf-lhg-pea-leaves" transform="translate(50 98) rotate(29) scale(.6)" />
      <use href="#wf-lhg-pea-flower" transform="translate(36 62) rotate(-20) scale(.66)" />
      <use href="#wf-lhg-pea-flower" transform="translate(69 16) rotate(15) scale(.56)" />
      <path fill="#86A674" d="M52 108c-5-4-11-5-14-4 4 3 9 4 14 4Zm1-1c0-5 3-9 7-11 1 5-3 9-7 11Z" />

      {/* Pea pods */}
      <path stroke="#46795A" strokeWidth="2.8" strokeLinecap="round" d="M88 107c9-16 4-28-5-37" />
      <use href="#wf-lhg-pea-leaves" transform="translate(90 92) rotate(33) scale(.6)" />
      <use href="#wf-lhg-sugar-snap" transform="translate(86 62) rotate(-12) scale(.62)" />
      <use href="#wf-lhg-sugar-snap" transform="translate(84 64) rotate(20) scale(.46)" />

      {/* Alpine strawberries */}
      <g stroke="#51806A" strokeLinecap="round">
        <path strokeWidth="2.8" d="M118 107q-3-22-18-36m19 36q5-26-1-46" />
        <path strokeWidth="2" d="M117 98c-10-16-25-25-29-16" />
      </g>
      <use href="#wf-lhg-strawberry-fan" transform="translate(100 72) rotate(-18) scale(.6)" />
      <use href="#wf-lhg-strawberry-fan" transform="translate(119 62) rotate(6) scale(.66)" />
      <use href="#wf-lhg-berry" color="#DF6455" transform="translate(88 84) rotate(22) scale(.56)" />
      <use href="#wf-lhg-blossom" transform="translate(128 52) rotate(-17) scale(.62)" />

      {/* Strawberry runner with berries */}
      <g stroke="#517D65" strokeLinecap="round">
        <path strokeWidth="2.8" d="M150 107c1-16 7-30 16-42" />
        <path strokeWidth="2.1" d="M151 103c4-24 19-40 28-31" />
      </g>
      <use href="#wf-lhg-strawberry-fan" transform="translate(160 84) rotate(16) scale(.6)" />
      <use href="#wf-lhg-berry" color="#E57068" transform="translate(172 72) rotate(-16) scale(.6)" />
      <use href="#wf-lhg-berry" color="#F19A86" transform="translate(160 94) rotate(12) scale(.38)" />

      {/* Small carrot */}
      <g transform="translate(188 80) rotate(6) scale(.5 .56)">
        <g transform="translate(0 -7)">
          <use href="#wf-lhg-carrot-frond" color="#679264" transform="rotate(-39) scale(.84 .82)" />
          <use href="#wf-lhg-carrot-frond" color="#42775F" transform="rotate(22) scale(.88 1.08)" />
          <use href="#wf-lhg-carrot-frond" color="#91AC70" transform="rotate(48) scale(.72 .65)" />
          <use href="#wf-lhg-carrot-frond" color="#83A563" transform="rotate(-9) scale(.79 .96)" />
        </g>
        <path fill="#ED9556" d="M-17 9C-17 1-14-10-3-11 9-15 18-6 18 6c0 13-10 42-17 48-3 3-5-1-7-5C-12 36-17 20-17 9Z" />
        <path fill="#F6AF67" d="M-14 11C-15-1-9-8-2-9l4 1C-8-3-9 13-5 38c-4-7-8-19-9-27Z" />
        <path stroke="#C16E46" strokeLinecap="round" strokeWidth="1.5" d="m4-4 8-1m-24 9 6 1m13 8 7-1m-25 10 8 1m6 9 6-1m-14 9 4 1" />
      </g>

      {/* Little snail, as in the footer garden */}
      <g transform="translate(30 107) scale(.62)">
        <path fill="#95A372" d="M-18 2c3-3 11-2 16-4 4-2 4-7 7-9 3-2 7-1 8 1 2 4-2 7-5 9C3 3-12 4-18 2Z" />
        <g stroke="#758565" strokeWidth="1.25" strokeLinecap="round">
          <path d="m9-9 1-6m2 6 4-5" />
          <circle cx="10" cy="-15" r=".75" />
          <circle cx="16" cy="-14" r=".75" />
        </g>
        <path fill="#D8A66C" d="M-13 0c-5-2-5-10-1-14 4-5 11-4 15 1 3 4 2 10-1 13Z" />
        <path stroke="#AA7950" strokeWidth="1.5" strokeLinecap="round" d="M-12-1c-5-3-4-10 1-12 5-2 10 2 9 7-1 4-7 5-9 1-1-3 3-5 5-3" />
      </g>
    </svg>
  );
}
