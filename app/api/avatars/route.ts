import catalog from "@winkfold/avatars/catalog";
import { PUBLIC_CORS_HEADERS, corsPreflight } from "@/lib/avatar-api";

export const dynamic = "force-static";

export function GET() {
  return Response.json({ count: catalog.length, avatars: catalog }, { headers: PUBLIC_CORS_HEADERS });
}

export const OPTIONS = corsPreflight;
