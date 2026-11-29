// `pnpm photos`: run after adding photos to a post or series folder. It checks that each folder's index.md uses every
// photo in it, records each photo's dimensions in src/data/photo-sizes.json (commit that: building the site doesn't
// need the photos) and uploads new or changed originals, untouched, to R2.
import { execFileSync } from 'node:child_process';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createMarkdownProcessor, parseFrontmatter } from '@astrojs/markdown-remark';
import sharp from 'sharp';
import { media } from '../src/data/config.js';

const root = 'src/content';
const collections = ['posts', 'series'];
const manifest = 'src/data/photo-sizes.json';
const types = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const typeOf = (file) => types[extname(file).toLowerCase()];

// Photo paths are '<collection>/<folder>/<file>' everywhere: under src/content, in R2 and in the manifest.
const files = (await Promise.all(collections.map(async (name) =>
  (await readdir(`${root}/${name}`, { recursive: true })).filter(typeOf).map((file) => `${name}/${file}`)))).flat().sort();

// The photos an index.md uses: those named in its frontmatter, plus the images in its text.
const markdown = await createMarkdownProcessor({ syntaxHighlight: false });
async function usedPhotos(folder) {
  const index = `${root}/${folder}/index.md`;
  const text = await readFile(index, 'utf8').catch(() => '');
  const { frontmatter, content } = parseFrontmatter(text);
  const { photo, cover, hoverCover, photos = [] } = frontmatter;
  const { metadata } = await markdown.render(content, { fileURL: pathToFileURL(index) });
  return [photo, cover, hoverCover, ...photos.map((p) => p.src), ...metadata.localImagePaths]
    .filter(Boolean).map((name) => `${folder}/${name.replace(/^\.\//, '')}`);
}
// Only the photos on this computer are checked, not what's already in R2.
const folders = [...new Set(files.map((file) => file.split('/').slice(0, 2).join('/')))];
const used = new Set((await Promise.all(folders.map(usedPhotos))).flat());
const unused = files.filter((file) => !used.has(file));
if (unused.length) {
  console.error(`These photos aren't used in their folder's index.md (add or delete them). Nothing was uploaded.\n${unused.map((file) => `  ${root}/${file}`).join('\n')}`);
  process.exit(1);
}

// Entries for photos no longer on this computer are kept; delete them by hand if you delete the photo from R2.
const sizes = JSON.parse(await readFile(manifest, 'utf8').catch(() => '{}'));
for (const file of files) {
  const { autoOrient } = await sharp(`${root}/${file}`).metadata(); // as displayed (camera rotation applied)
  sizes[file] = { width: autoOrient.width, height: autoOrient.height, bytes: (await stat(`${root}/${file}`)).size };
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
  const res = await fetch(`${media.baseUrl}/${encodeURI(file)}?check=${Date.now()}`, { method: 'HEAD' });
  if (res.ok && Number(res.headers.get('content-length')) === sizes[file].bytes) continue;
  console.log(`Uploading ${file}`);
  execFileSync('pnpm', ['exec', 'wrangler', 'r2', 'object', 'put', `${media.bucket}/${file}`,
    '--remote', '--file', `${root}/${file}`, '--content-type', typeOf(file)], { stdio: 'inherit' });
}
console.log('R2 is up to date.');
