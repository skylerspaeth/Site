import { media } from '../data/config';
import sizes from '../data/photo-sizes.json';

// Series photos are named '<series>/<file>'. Without an R2 URL, only the dev server can show them (from the series
// folders), so a built site uses placeholders.
export const photosAvailable = Boolean(media.baseUrl) || import.meta.env.DEV;

// Dimensions recorded by `pnpm photos`; also catches a misspelled file name.
export function photoSize(path: string) {
  const size = (sizes as Record<string, { width: number; height: number }>)[path];
  if (!size) throw new Error(`No recorded size for series photo "${path}". Check the name, then run \`pnpm photos\`.`);
  return size;
}

// The untouched original.
export const originalUrl = (path: string) => encodeURI(`${media.baseUrl || '/src/content'}/series/${path}`);

// A resized copy. Hosted, Cloudflare Images makes it on first request (and serves the original if that fails); each
// new photo + size counts toward the free 5,000 a month, so keep the number of sizes small. In local dev without R2,
// Astro's own image endpoint makes it from the file in the series folder.
type Size = { width: number; height?: number; fit?: 'cover' };
export function resizedUrl(path: string, size: Size) {
  if (media.baseUrl) {
    const options = Object.entries(size).map(([key, value]) => `${key}=${value}`).join(',');
    return `${media.baseUrl}/cdn-cgi/image/${options},format=auto,onerror=redirect/${encodeURI(`series/${path}`)}`;
  }
  const { width, height, fit } = size;
  const query = { href: `/src/content/series/${path}`, w: `${width}`, ...(height && { h: `${height}` }), ...(fit && { fit }), f: 'webp' };
  return `/_image?${new URLSearchParams(query)}`;
}

// A srcset of resized copies at these widths (those smaller than the photo), optionally ending in the original.
export function srcset(path: string, widths: number[], withOriginal = false) {
  const { width } = photoSize(path);
  const list = widths.filter((w) => w < width).map((w) => `${resizedUrl(path, { width: w })} ${w}w`);
  if (withOriginal || !list.length) list.push(`${originalUrl(path)} ${width}w`);
  return list.join(', ');
}
