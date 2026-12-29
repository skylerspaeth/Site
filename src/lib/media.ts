import { media } from '../data/config';
import sizes from '../data/photo-sizes.json';

// Post and series photos work the same way. A photo's path is '<collection>/<folder>/<file>', such as
// 'posts/night-trains/x.jpg': its place under src/content, its R2 key and its name in photo-sizes.json. Without an R2
// URL, only the dev server can show photos (from those folders), so a built site uses placeholders.
export const photosAvailable = Boolean(media.baseUrl) || import.meta.env.DEV;

// The path of a photo that a post or series names by file name.
export const photoPath = (entry: { filePath?: string }, file: string) =>
  entry.filePath!.replace(/^src\/content\//, '').replace(/[^/]+$/, '') + file;

// Whether `pnpm photos` has recorded this photo (builds don't have the files to look for).
export const isRecorded = (path: string) => path in sizes;

// Dimensions recorded by `pnpm photos`; also catches a misspelled file name.
export function photoSize(path: string) {
  const size = (sizes as Record<string, { width: number; height: number }>)[path];
  if (!size) throw new Error(`No recorded size for photo "${path}". Check the name, then run \`pnpm photos\`.`);
  return { width: size.width, height: size.height };
}

// The untouched original.
export const originalUrl = (path: string) => encodeURI(`${media.baseUrl || '/src/content'}/${path}`);

// A resized copy. Hosted, Cloudflare Images makes it on first request (and serves the original if that fails); each
// new photo + size counts toward the free 5,000 a month, so keep the number of sizes small. In local dev without R2,
// Astro's own image endpoint makes it from the file in the content folder.
type Size = { width: number; height?: number; fit?: 'cover' };
export function resizedUrl(path: string, size: Size) {
  if (media.baseUrl) {
    const options = Object.entries(size).map(([key, value]) => `${key}=${value}`).join(',');
    return `${media.baseUrl}/cdn-cgi/image/${options},format=auto,onerror=redirect/${encodeURI(path)}`;
  }
  const { width, height, fit } = size;
  const query = { href: `/src/content/${path}`, w: `${width}`, ...(height && { h: `${height}` }), ...(fit && { fit }), f: 'webp' };
  return `/_image?${new URLSearchParams(query)}`;
}

// A srcset of resized copies at these widths. The original stands in for any width the photo is too small for, and
// `withOriginal` always offers it.
function srcset(path: string, widths: number[], withOriginal = false) {
  const { width } = photoSize(path);
  const list = widths.filter((w) => w < width).map((w) => `${resizedUrl(path, { width: w })} ${w}w`);
  if (withOriginal || list.length < widths.length) list.push(`${originalUrl(path)} ${width}w`);
  return list.join(', ');
}

// The <img> attributes of a photo shown on a page (add `sizes` for how wide it displays).
export const pageImage = (path: string) =>
  ({ src: resizedUrl(path, { width: 800 }), srcset: srcset(path, [800, 1600]), ...photoSize(path) });

// What the fullscreen viewer (lightbox.ts) shows for a photo; goes on the clickable element. It picks from this
// srcset: a smaller copy on phones, the original on big screens and when zoomed.
export const viewerData = (path: string) => ({
  'data-pswp-src': originalUrl(path),
  'data-pswp-srcset': srcset(path, [1600, 2560], true),
  'data-pswp-width': photoSize(path).width,
  'data-pswp-height': photoSize(path).height
});
