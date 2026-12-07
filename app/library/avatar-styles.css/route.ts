import {
  ALL_AVATARS,
  PROFILES_BASE_RULES,
  PROFILES_REACTION_CSS,
} from "@winkfold/avatars/core";

export const dynamic = "force-static";

const SHARED_BASE_CSS =
  '[data-wf-pack="doodles"] [data-part],[data-wf-pack="bloom"] [data-part]{transform-box:fill-box}' +
  '[data-wf-pack="blocks"] .m-el{transform-box:fill-box;transform-origin:center}' +
  PROFILES_BASE_RULES.replaceAll("{R}", '[data-wf-pack="profiles"]') +
  '[data-wf-pack="blocks"][data-wf-interactive="true"] .pupil-track{transform:translate(var(--wf-eye-x,0px),var(--wf-eye-y,0px));transition:transform 160ms cubic-bezier(.23,1,.32,1)}' +
  '[data-wf-pack="blocks"][data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track{transition:transform 45ms linear}' +
  '[data-wf-pack="blocks"][data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track>*{animation-play-state:paused!important}' +
  '[data-wf-pack="blocks"][data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop-block 320ms cubic-bezier(.22,1,.36,1)}' +
  '@keyframes wf-avatar-pop-block{0%{transform:scale(1)}35%{transform:scale(1.06,.94)}70%{transform:scale(.98,1.03)}100%{transform:scale(1)}}' +
  ':is([data-wf-pack="doodles"],[data-wf-pack="bloom"])[data-wf-interactive="true"] [data-part="face"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}' +
  ':is([data-wf-pack="doodles"],[data-wf-pack="bloom"])[data-wf-interactive="true"][data-wf-tracking="true"] [data-part="face"]{transition:transform 55ms linear}' +
  ':is([data-wf-pack="doodles"],[data-wf-pack="bloom"])[data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 340ms cubic-bezier(.22,1,.36,1)}' +
  '@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.07,.93)}70%{transform:scale(.97,1.03)}100%{transform:scale(1)}}';

export function GET() {
  const baseParts = [SHARED_BASE_CSS];
  const motionParts: string[] = [];

  for (const item of ALL_AVATARS) {
    const rootSel = `[data-wf-id="${item.id}"]`;
    if (item.baseRules) baseParts.push(item.baseRules.replaceAll("{R}", rootSel));
    const sel = `${rootSel}:is([data-wf-motion="auto"],[data-wf-motion="hover"]:is(:hover,:focus-visible,[data-wf-active="true"]))`;
    motionParts.push(item.animRules.replaceAll("{S}", sel), item.keyframes);
  }
  motionParts.push(PROFILES_REACTION_CSS);

  const css = `${baseParts.join("")}@media (prefers-reduced-motion:no-preference){${motionParts.join("")}}`;
  return new Response(css, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
