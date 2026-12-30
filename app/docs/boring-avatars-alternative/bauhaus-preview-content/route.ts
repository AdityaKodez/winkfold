import { withNoIndex } from "@/lib/seo";
import { renderBauhausPreview } from "../bauhaus-preview-markup";

export const dynamic = "force-static";

export function GET() {
  return withNoIndex(Response.json(renderBauhausPreview()));
}
