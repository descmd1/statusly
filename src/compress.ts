/** Client-side image compression before upload (NFR: data usage). Videos pass through. */
const MAX_EDGE = 1920;
const QUALITY = 0.82;

export const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'];
export const MAX_BYTES = 20 * 1024 * 1024;

export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 300 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    // PNGs may have transparency; keep them as WebP (supports alpha), photos as JPEG.
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, QUALITY));
    if (!blob || blob.size >= file.size) return file;
    const ext = type === 'image/jpeg' ? '.jpg' : '.webp';
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + ext, { type });
  } catch {
    return file;
  }
}
