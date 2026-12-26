import "server-only";
import { count, eq } from "drizzle-orm";
import sharp from "sharp";
import { db, schema } from "@/db";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * Decodes the upload and writes a new WebP from its pixels. That removes location data and anything hidden in the
 * file, and refuses files that only pretend to be images.
 */
export async function storeImage(ownerId: string, file: File): Promise<{ id?: string; error?: string }> {
  if (file.size > MAX_UPLOAD_BYTES) return { error: "That image is over 5 MB. Choose a smaller one." };
  const [n] = await db.select({ n: count() }).from(schema.media).where(eq(schema.media.ownerId, ownerId));
  if (n!.n >= 40) return { error: "You have reached the image limit. Remove some portfolio items first." };
  try {
    const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 });
    const { format } = await input.metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) return { error: "Use a JPG, PNG or WebP image." };
    const bytes = await input.rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const [m] = await db.insert(schema.media).values({ ownerId, bytes }).returning({ id: schema.media.id });
    return { id: m!.id };
  } catch {
    return { error: "We could not read that file as an image. Use a JPG, PNG or WebP image." };
  }
}
