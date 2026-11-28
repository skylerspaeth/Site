// `pnpm photos`: run after adding photos to a series folder. It records each photo's dimensions in
// src/data/photo-sizes.json (commit that: building the site doesn't need the photos) and uploads new or changed
// originals, untouched, to R2.
import { execFileSync } from 'node:child_process';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import sharp from 'sharp';
import { media } from '../src/data/config.js';

const dir = 'src/content/series';
const manifest = 'src/data/photo-sizes.json';
const types = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const typeOf = (file) => types[extname(file).toLowerCase()];

// Entries for photos no longer on this computer are kept; delete them by hand if you delete the photo from R2.
const sizes = JSON.parse(await readFile(manifest, 'utf8').catch(() => '{}'));
const files = (await readdir(dir, { recursive: true })).filter(typeOf).sort();
for (const file of files) {
  const { autoOrient } = await sharp(`${dir}/${file}`).metadata(); // as displayed (camera rotation applied)
  sizes[file] = { width: autoOrient.width, height: autoOrient.height, bytes: (await stat(`${dir}/${file}`)).size };
}

// R2 is free up to 10 GB and billed beyond it, so stop short.
const total = Object.values(sizes).reduce((sum, { bytes }) => sum + bytes, 0) / 1e9;
if (total > 9.5) throw new Error(`These photos total ${total.toFixed(2)} GB, too close to R2's free 10 GB. Nothing was uploaded.`);
await writeFile(manifest, JSON.stringify(sizes, null, 2) + '\n');
console.log(`Recorded ${files.length} photos. ${total.toFixed(2)} GB of the free 10 GB in use.`);

if (!media.baseUrl || !media.bucket) {
  console.log('Not uploading: media.baseUrl and media.bucket in src/data/config.js are not both set.');
  process.exit();
}
for (const file of files) {
  // The query string skips any cached "not found" from before an upload.
  const res = await fetch(`${media.baseUrl}/series/${encodeURI(file)}?check=${Date.now()}`, { method: 'HEAD' });
  if (res.ok && Number(res.headers.get('content-length')) === sizes[file].bytes) continue;
  console.log(`Uploading ${file}`);
  execFileSync('pnpm', ['exec', 'wrangler', 'r2', 'object', 'put', `${media.bucket}/series/${file}`,
    '--remote', '--file', `${dir}/${file}`, '--content-type', typeOf(file)], { stdio: 'inherit' });
}
console.log('R2 is up to date.');
