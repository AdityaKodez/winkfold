import { renderAvatarSvg } from "@winkfold/avatars/core";
import { SHARED_PACKS } from "@/lib/avatar-packs";
import { withNoIndex } from "@/lib/seo";

export const dynamic = "force-static";
export const revalidate = 300;

export function GET() {
  return withNoIndex(Response.json(Object.fromEntries(SHARED_PACKS.map(({ id }) => [
    id,
    renderAvatarSvg({
      name: "Alex", variant: id, size: 32, motion: "hover", embedStyles: false,
      idPrefix: `wf-docs-migration-${id}`,
    }).replace(/^<svg /, '<svg style="display:inline-block;flex-shrink:0;vertical-align:middle" role="presentation" '),
  ]))));
}
