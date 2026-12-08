/** Upload size limits; the backend's upload routes enforce the same numbers. */

/** Quotation cover and intro photos fill a whole page, so they may be larger. */
export const COVER_IMAGE_MAX_MB = 5;
/** Every other photo. */
export const IMAGE_MAX_MB = 2;

/** An error message naming the files over the limit, or null when every file fits. */
export function oversizeMessage(files: File[], maxMb: number = IMAGE_MAX_MB): string | null {
  const big = files.filter((f) => f.size > maxMb * 1024 * 1024);
  if (!big.length) return null;
  const names = big.map((f) => `${f.name} (${(f.size / 1024 / 1024).toFixed(1)} MB)`).join(', ');
  return `Maximum image size is ${maxMb} MB. Too large: ${names}`;
}
