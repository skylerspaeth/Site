// `pnpm photos`: run after adding photos to a post or series folder. It first renames JPEGs to end in .jpg, and turns
// any TIFF (macOS's format for video frames, which browsers can't show) into a JPEG, moving the TIFF to the Trash. Then
// it records the dimensions of each photo that its folder's index.md uses in src/data/photo-sizes.json (commit that:
// building the site doesn't need the photos) and uploads new or changed originals, untouched, to R2. Unused photos are
// skipped, with a loud warning. A photo that index.md names but that has no file makes the run fail.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { styleText } from 'node:util';
import { createMarkdownProcessor, parseFrontmatter } from '@astrojs/markdown-remark';
import sharp from 'sharp';
import { media } from '../src/data/config.js';

const root = 'src/content';
const collections = ['posts', 'series'];
const manifest = 'src/data/photo-sizes.json';
const types = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const typeOf = (file) => types[extname(file).toLowerCase()];

// Warnings are printed on exit, so they come last and aren't buried under the upload output.
function warn(text) {
  process.on('exit', () => {
    const rule = '!'.repeat(80);
    console.warn(`\n${styleText(['bold', 'yellow'], `${rule}\nWARNING: ${text}\n${rule}`, { stream: process.stderr })}`);
  });
}

// Photo paths are '<collection>/<folder>/<file>' everywhere: under src/content, in R2 and in the manifest.
const list = async () => (await Promise.all(collections.map(async (name) =>
  (await readdir(`${root}/${name}`, { recursive: true })).map((file) => `${name}/${file}`)))).flat().sort();

const jpegName = (file) => file.replace(/\.(jpe?g|tiff?)$/i, '.jpg'); // the one extension JPEGs get here

// .jpeg (or .JPG and so on) to .jpg: the same format, so only the name changes.
const renamed = [];
for (const file of (await list()).filter((f) => /\.jpe?g$/i.test(f) && f !== jpegName(f))) {
  const from = `${root}/${file}`;
  const to = jpegName(from);
  // Never overwrite another photo. (On a Mac, x.JPG and x.jpg are one file, which is fine to rename.)
  if (existsSync(to) && (await stat(to)).ino !== (await stat(from)).ino) {
    warn(`${from} was not renamed, because ${to} already exists.\nRename or delete one of them.`);
    continue;
  }
  await rename(from, to);
  renamed.push(file);
  console.log(`Renamed ${from} to .jpg.`);
}

// TIFF to JPEG with macOS's own converter (sharp reads these video frames wrongly), at the highest quality and in sRGB.
const isTiff = (file) => /\.tiff?$/i.test(file);
for (const file of (await list()).filter(isTiff)) {
  const tiff = `${root}/${file}`;
  const jpeg = jpegName(tiff);
  if (existsSync(jpeg)) {
    warn(`${tiff} was not converted, because ${jpeg} already exists.\nRename or delete one of them.`);
    continue;
  }
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '100',
    '--matchTo', '/System/Library/ColorSync/Profiles/sRGB Profile.icc', tiff, '--out', jpeg], { stdio: 'ignore' });
  await sharp(jpeg).metadata(); // throws if no readable JPEG came out, so the TIFF stays
  execFileSync('trash', [tiff]);
  console.log(`Converted ${tiff} to JPEG and moved the TIFF to the Trash.`);
}
const local = (await list()).filter(typeOf);

// The photos an index.md uses: those named in its frontmatter, plus the images in its text.
const markdown = await createMarkdownProcessor({ syntaxHighlight: false });
async function usedPhotos(folder) {
  const index = `${root}/${folder}/index.md`;
  const text = await readFile(index, 'utf8').catch(() => '');
  const { frontmatter, content } = parseFrontmatter(text);
  const { photo, cover, hoverCover, photos = [] } = frontmatter;
  const { metadata } = await markdown.render(content, { fileURL: pathToFileURL(index) });
  // A post with no `photo` uses its folder's thumb.jpg, if there is one, as its thumbnail.
  const thumb = folder.startsWith('posts/') && !photo && local.includes(`${folder}/thumb.jpg`) ? 'thumb.jpg' : undefined;
  return [photo, thumb, cover, hoverCover, ...photos.map((p) => p.src), ...metadata.localImagePaths]
    .filter(Boolean).map((name) => `${folder}/${name.replace(/^\.\//, '')}`);
}
// Only the photos on this computer are checked, not what's already in R2.
const folders = [...new Set(local.map((file) => file.split('/').slice(0, 2).join('/')))];
const used = new Set((await Promise.all(folders.map(usedPhotos))).flat());

// An index.md that still uses a renamed or converted photo's old name is left for you to edit; say which lines. The .jpg
// counts as used, so it is recorded and uploaded now, and nothing needs rerunning after the edit.
// The places in a folder's index.md that name a file, as 'path:line'.
async function linesNaming(name) {
  const [collection, slug, ...rest] = name.split('/');
  const index = `${root}/${collection}/${slug}/index.md`;
  const file = rest.join('/');
  // The whole file name, as typed or URL-encoded, and not the tail of a longer one (view.tiff isn't hotel-view.tiff).
  const spellings = [file, encodeURI(file)].map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const exact = new RegExp(`(?<![\\w-])(?:${spellings})(?!\\w)`);
  return (await readFile(index, 'utf8')).split('\n').flatMap((line, i) => (exact.test(line) ? [`${index}:${i + 1}`] : []));
}

const edits = [];
for (const name of [...used].filter((file) => !local.includes(file) && file !== jpegName(file) && local.includes(jpegName(file)))) {
  used.add(jpegName(name));
  const file = name.split('/').slice(2).join('/');
  for (const line of await linesNaming(name)) edits.push(`  ${line}  ${file} -> ${jpegName(file)}`);
}
if (edits.length) warn(`these lines still use old file names. The site won't build until you change them:\n${[...new Set(edits)].join('\n')}`);

// A photo that an index.md names but that has no file fails the run (after the other photos are recorded and uploaded).
const present = new Set(await list());
const missing = [];
for (const name of [...used].filter((file) => !present.has(file) && !present.has(jpegName(file)) && !/:/.test(file))) {
  const file = name.split('/').slice(2).join('/');
  const lines = await linesNaming(name);
  missing.push(...(lines.length ? lines : [name]).map((line) => `  ${line}  ${file}`));
}
if (missing.length) warn(`these lines name photos that don't exist. Fix the name or add the file:\n${missing.join('\n')}`);
if (missing.length || edits.length) process.exitCode = 1;

const files = local.filter((file) => used.has(file));
const unused = local.filter((file) => !used.has(file));
if (unused.length) {
  // Grouped by folder, as lines to paste into its index.md: an image in a post, an entry under `photos:` in a series.
  const groups = Object.entries(Object.groupBy(unused, (file) => file.split('/').slice(0, 2).join('/'))).map(([folder, list]) => {
    // Markdown needs spaces and the like encoded; YAML doesn't.
    const names = list.map((file) => file.slice(folder.length + 1));
    const lines = names.map((name) => (folder.startsWith('series/') ? `  - src: ./${name}` : `![](./${encodeURI(name)})`));
    return `${root}/${folder}/index.md\n\n${lines.join('\n')}`;
  });
  warn(`${unused.length} photo(s) aren't used in their folder's index.md, so they were skipped\n(not recorded or uploaded). To use them, add the lines below to the index.md named above them,\nthen run \`pnpm photos\` again. If you don't want a photo, delete it instead.\n\n${groups.join('\n\n')}`);
}

// Entries for photos no longer on this computer are kept; delete them by hand if you delete the photo from R2.
const sizes = JSON.parse(await readFile(manifest, 'utf8').catch(() => '{}'));
for (const file of renamed) delete sizes[file]; // the old name is gone for good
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
