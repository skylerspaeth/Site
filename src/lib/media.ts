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

// A resized copy, made by Cloudflare Images on first request (the original if that fails, or in local dev).
// Each new photo + size counts toward the free 5,000 a month, so keep the number of sizes small.
export const resizedUrl = (path: string, options: string) => media.baseUrl
  ? `${media.baseUrl}/cdn-cgi/image/${options},format=auto,onerror=redirect/${encodeURI(`series/${path}`)}`
  : originalUrl(path);

// A srcset of resized copies at these widths (those smaller than the photo), optionally ending in the original.
export function srcset(path: string, widths: number[], withOriginal = false) {
  const { width } = photoSize(path);
  const list = media.baseUrl ? widths.filter((w) => w < width).map((w) => `${resizedUrl(path, `width=${w}`)} ${w}w`) : [];
  if (withOriginal || !list.length) list.push(`${originalUrl(path)} ${width}w`);
  return list.join(', ');
}
