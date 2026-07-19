import fs from "fs/promises";
import path from "path";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function getUploadDir() {
  return process.env.UPLOAD_DIR ?? "./uploads";
}

export function getImagePublicUrl(conversationId: string, filename: string) {
  return `/api/uploads/${conversationId}/${filename}`;
}

export async function saveUploadedImage(
  conversationId: string,
  file: File,
): Promise<{ filename: string; absolutePath: string; imageUrl: string }> {
  const uploadRoot = path.resolve(getUploadDir(), conversationId);
  await fs.mkdir(uploadRoot, { recursive: true });

  const extension = path.extname(file.name) || ".jpg";
  const filename = `${Date.now()}${extension}`;
  const absolutePath = path.join(uploadRoot, filename);
  const buffer = Buffer.from(await file.arrayBuffer());

  await fs.writeFile(absolutePath, buffer);

  return {
    filename,
    absolutePath,
    imageUrl: getImagePublicUrl(conversationId, filename),
  };
}
