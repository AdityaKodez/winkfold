import catalog from "@winkfold/avatars/catalog";

export const dynamic = "force-static";

export function GET() {
  return Response.json({ count: catalog.length, avatars: catalog });
}
