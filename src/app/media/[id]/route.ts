import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const [m] = await db.select({ bytes: schema.media.bytes }).from(schema.media).where(eq(schema.media.id, id));
  if (!m) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(m.bytes), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}
