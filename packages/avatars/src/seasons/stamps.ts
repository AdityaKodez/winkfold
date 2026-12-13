import { STAMPS_AVATARS as originals } from "../generated/stamps.js";
import { withSeasons } from "./art.js";

// Five times of day. The lower edge is the horizon, leaving the face free to move.
const snow = {
  "beaming": `<circle cx="64" cy="58" r="44" fill="#FFBB71"/>
    <circle cx="64" cy="58" r="31" fill="#FFE79A"/>
    <path fill="#B84C59" d="M0 77L34 103L44 96L64 106L84 92L92 98L111 85L128 72V128H0Z"/>
    <path fill="#FFD7D7" d="M0 100L28 90L73 119L116 89L128 93V128H0Z"/>
    <path fill="#FFF6DF" d="M0 100Q22 95 55 107T128 100V128H0Z"/>
    <path transform="translate(19 24) scale(0.65)" d="M0-10L2-2L10 0L2 2L0 10L-2 2L-10 0L-2-2Z" fill="#FFF8DC"/>
    <path transform="translate(107 25) scale(0.85)" d="M0-10L2-2L10 0L2 2L0 10L-2 2L-10 0L-2-2Z" fill="#FFF8DC"/>`,
  "shades": `<circle cx="93" cy="28" r="13" fill="#FFEB91"/>
    <path fill="#359BA9" d="M0 72L28 92L59 88L80 102L103 86L128 80V128H0Z"/>
    <path transform="translate(30 63) scale(1)" fill="#126366" d="M0 0L-10 18H-5L-15 33H-8L-19 49H19L8 33H15L5 18H10Z"/>
    <path transform="translate(12 76) scale(0.65)" fill="#208583" d="M0 0L-10 18H-5L-15 33H-8L-19 49H19L8 33H15L5 18H10Z"/>
    <path transform="translate(112 65) scale(0.8)" fill="#15666E" d="M0 0L-10 18H-5L-15 33H-8L-19 49H19L8 33H15L5 18H10Z"/>
    <path fill="#CEFAFF" d="M0 106Q25 116 63 103T128 97V128H0Z"/>
    <path fill="#F9FFFA" d="M0 96Q20 94 56 105T128 106V128H0Z"/>
    <circle cx="34" cy="22" r="3" fill="#FFFDF3"/>
    <circle cx="17" cy="62" r="2.5" fill="#FFFDF3"/>
    <circle cx="51" cy="74" r="2" fill="#FFFDF3"/>
    <circle cx="75" cy="20" r="2" fill="#FFFDF3"/>
    <circle cx="113" cy="60" r="2" fill="#FFFDF3"/>`,
  "side-eye": `<path fill="#F28060" d="M0 86Q38 66 74 94T128 76V128H0Z"/>
    <path fill="#681E37" d="M0 102L34 96L64 102L110 98L128 91V128H0Z"/>
    <path d="M21 110V91L39 76L58 92V110Z" fill="#4B2338"/>
    <path d="M16 95L39 76L62 95" stroke-width="6" stroke="#FFF7E7"/>
    <path fill="#FFDD6B" d="M29 96H37V104H29ZM43 96H51V104H43Z"/>
    <path fill="#FFD4C4" d="M0 106Q34 101 72 112T128 103V128H0Z"/>
    <path fill="#FFF6EA" d="M0 114Q40 120 73 110T128 110V128H0Z"/>
    <circle cx="34" cy="16" r="2.5" fill="#FFFDF3"/>
    <circle cx="61" cy="29" r="2" fill="#FFFDF3"/>
    <circle cx="20" cy="78" r="2" fill="#FFFDF3"/>
    <circle cx="95" cy="20" r="2" fill="#FFFDF3"/>
    <circle cx="65" cy="74" r="3" fill="#FFFDF3"/>
    <circle cx="112" cy="69" r="2" fill="#FFFDF3"/>
    <circle cx="81" cy="27" r="2" fill="#FFFDF3"/>`,
  "wink": `<path d="M0 103L27 79L45 99L64 96L76 99L105 74L128 92V128H0Z" fill="#809CF6"/>
    <path d="M0 118L38 95L70 109L90 96L130 110V128H0Z" fill="#B2ECFF"/>
    <path d="M0 109Q21 101 53 109T126 103V128H0Z" fill="#E2F1FF"/>
    <circle cx="23" cy="21" r="3" fill="#FFF"/>
    <circle cx="68" cy="26" r="2.5" fill="#FFF"/>
    <circle cx="51" cy="43" r="2" fill="#FFF"/>
    <circle cx="112" cy="64" r="2.5" fill="#FFF"/>
    <circle cx="24" cy="70" r="3" fill="#FFF"/>
    <circle cx="57" cy="94" r="1.8" fill="#FFF"/>
    <circle cx="82" cy="89" r="2" fill="#FFF"/>
    <path d="M93 12L96 22L106 25L96 28L93 38L90 28L80 25L90 22Z" fill="#FFF4BB"/>`,
  "drowsy": `<path fill="#6F57B3" d="M0 68Q27 75 44 103L89 113Q97 85 128 80V128H0Z"/>
    <path fill="#B2A5FB" d="M0 88Q24 91 46 108T128 91V128H0Z"/>
    <path fill="#D9DCFF" d="M0 102Q30 102 51 112T128 105V128H0Z"/>
    <path d="M72 16A15 15 0 1 0 86 34A15 15 0 0 1 72 16" fill="#FFE38F"/>
    <path transform="translate(34 27) scale(0.8)" d="M0-10L2-2L10 0L2 2L0 10L-2 2L-10 0L-2-2Z" fill="#FFF8DC"/>
    <path transform="translate(100 24) scale(0.65)" d="M0-10L2-2L10 0L2 2L0 10L-2 2L-10 0L-2-2Z" fill="#FFF8DC"/>
    <path transform="translate(92 85) scale(0.7)" d="M0-10L2-2L10 0L2 2L0 10L-2 2L-10 0L-2-2Z" fill="#FFF8DC"/>
    <circle cx="19" cy="24" r="2" fill="#FFFDF3"/>
    <circle cx="52" cy="19" r="2" fill="#FFFDF3"/>
    <circle cx="28" cy="76" r="3" fill="#FFFDF3"/>
    <circle cx="50" cy="72" r="2" fill="#FFFDF3"/>
    <circle cx="106" cy="36" r="2" fill="#FFFDF3"/>
    <circle cx="113" cy="80" r="2" fill="#FFFDF3"/>`,
};

type Scene = keyof typeof snow;
const prints: Record<string, Scene> = {
  beaming: "beaming", delighted: "beaming", "stifled-laugh": "beaming",
  shades: "shades", smirk: "shades", processing: "shades",
  "side-eye": "side-eye", bluffing: "side-eye", fuming: "side-eye",
  drowsy: "drowsy", deadpan: "drowsy", teary: "drowsy",
};
const papers = {
  beaming: { spring: "#FFB8CD", summer: "#FFF2BA", autumn: "#FFBA62", winter: "#FF9476", winterInk: "#701D2F" },
  shades: { spring: "#F5C5E2", summer: "#B1F3F7", autumn: "#FFD28C", winter: "#6BD8E8", winterInk: "#102F49" },
  "side-eye": { spring: "#FFD1AA", summer: "#FFE6B0", autumn: "#FF9962", winter: "#B53548", winterInk: "#FFF1D5" },
  wink: { spring: "#FFABAD", summer: "#FEF0CB", autumn: "#F4A239", winter: "#2242A9", winterInk: "#F3FBFA" },
  drowsy: { spring: "#F3A5C8", summer: "#BEE3FF", autumn: "#F7B381", winter: "#423381", winterInk: "#FFF1DD" },
};

function flower(x: number, y: number, size: number) {
  return `<g transform="translate(${x} ${y}) scale(${size})" fill="#FFF7E4">` +
    [0, 72, 144, 216, 288].map(angle => `<ellipse cy="-7" rx="5.2" ry="6.9" transform="rotate(${angle})"/>`).join("") +
    '<circle r="4.7" fill="#F56044"/></g>';
}

const flowers = `<path fill="#ED6494" d="M0 96Q27 88 48 104T94 103T136 94V137H0Z"/>
  <path fill="#9A3359" d="M0 120Q18 104 55 111T130 102V136H0Z"/>
  ${flower(24, 103, 1.15)}${flower(50, 112, .68)}${flower(102, 107, 1.2)}`;

const airmail = `<defs><pattern id="__ART_ID__-mail" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
  <path fill="#F04431" d="M0 0h9v28H0Z"/><path fill="#2554AD" d="M14 0h9v28h-9Z"/></pattern></defs>
  <path fill="url(#__ART_ID__-mail)" fill-rule="evenodd" d="M0 0H128V128H0Z M14 15H114V114H14Z"/>
  <path d="M14 99Q26 93 39 99T64 99T89 99T114 99V114H14Z" fill="#55BCE0"/>
  <path d="M14 106Q26 100 39 106T64 106T89 106T114 106V114H14Z" fill="#2451AA"/>`;

const postmark = `<g transform="translate(102 105) rotate(-22) scale(.8)">
  <circle r="27" fill="#F7B549" stroke="#A83817" stroke-width="4"/>
  <circle r="20" fill="#FFDC8E" stroke="#A83817" stroke-width="2"/>
  <path fill="#BA4019" d="M0 -16L5 -7L9 -10L8 -2L15 -4L12 2L15 4L3 9L2 15H-2L-2 9L-15 4L-12 2L-15 -4L-8 -2L-9 -10L-5 -7Z"/></g>
  <path d="M0 100q10 -6 22 0t24 0t24 0l11 -4M0 107q10 -6 22 0t24 0t24 0l11 -4M0 114q10 -6 22 0t24 0t24 0l11 -4" stroke="#A83817" stroke-width="3"/>`;

const inks = { spring: "#78143B", summer: "#123C89", autumn: "#5B221C" };

export const STAMPS_AVATARS = withSeasons(originals, ({ body, slug }, season, custom) => {
  const scene = prints[slug] ?? "wink";
  const defaultBg = papers[scene][season];
  const defaultInk = season === "winter" ? papers[scene].winterInk : inks[season];
  let print: string;
  if (season === "winter") {
    print = snow[scene];
    // Keep the snow below low mouths and preserve contrast on custom paper.
    if (custom || ["teary", "bluffing", "fuming", "dissociate", "processing", "deadpan", "under-review"].includes(slug)) {
      const hills = '<path fill="#7EA4F4" d="M0 99L17 94L46 110L92 106L128 94V128H0Z"/>' +
        '<path fill="#E5F5FF" d="M0 105Q24 100 58 111T128 101V128H0Z"/>';
      print = hills + (slug === "dissociate" || slug === "under-review" ? "" :
        '<circle cx="21" cy="19" r="3" fill="#FAFCFF"/><circle cx="65" cy="24" r="2.5" fill="#FAFCFF"/><circle cx="106" cy="16" r="2" fill="#FAFCFF"/>');
    }
  } else if (season === "spring") {
    print = slug === "bluffing" || slug === "teary" ? `<g transform="translate(0 9)">${flowers}</g>`
      : flowers + (slug === "wink" ? flower(101, 23, .66) : "");
  } else if (season === "summer") {
    print = airmail + (slug === "wink" ? '<circle cx="91" cy="29" r="7" fill="#FF7332"/>' : "");
  } else {
    print = ["teary", "side-eye", "bluffing", "processing"].includes(slug)
      ? `<g transform="translate(128 8) scale(-1 1)">${postmark}</g>` : postmark;
  }
  return { defaultBg, defaultInk, body: body.replace("__HALFTONE__", print) };
});
