// Photo handling for post Markdown, done at build time so the HTML is right from the first byte:
// 1. A photo alone in its paragraph with alt text (![caption](src)) becomes a figure with the alt text as a
//    visible caption underneath. Photos without alt text, and photos in a row, get no visible caption. The photo
//    must be separated from surrounding text by blank lines, or it isn't alone in its paragraph. (The Markdown
//    title, ![alt](src "text"), is separate: the fullscreen viewer's caption and the hover tooltip.)
// 2. Alt text ending in `|fit` (an Obsidian-style option, e.g. ![Caption|fit](./x.jpg)) gets a `fit` class and the
//    suffix is removed from the alt. The post styles then size that photo to the usable screen height (for tall
//    portraits); other photos use the default, shorter cap.
//    A line of italics directly under a photo or a row (no blank line) is instead the visible caption of the whole row.
// 3. A photo in the post's folder has its `src` swapped for `data-photo`, so Astro doesn't import the file (it isn't in
//    git). The post page fills in the URLs and sizes (src/pages/travel/[id].astro).

const isBlank = (n) => n.type === 'text' && !n.value.trim();
const FIT = /\s*\|\s*fit\s*$/;

function captionFigure(p) {
  p.children.forEach((n) => { if (n.tagName === 'img') tagFit(n); }); // so a `|fit` marker never ends up in the caption
  const kids = p.children.filter((n) => !isBlank(n));
  const under = rowCaption(p, kids);
  if (under) return under;
  const img = kids[0];
  if (kids.length !== 1 || img.tagName !== 'img' || !img.properties?.alt) return p;
  const caption = img.properties.alt;
  return { ...p, tagName: 'figure', children: [img, { type: 'element', tagName: 'figcaption', properties: {}, children: [{ type: 'text', value: caption }] }] };
}

// Photos followed by an italic line of its own: a figure around the row (or the single photo), the italics as caption.
function rowCaption(p, kids) {
  const em = kids.at(-1);
  const imgs = kids.slice(0, -1);
  const before = p.children[p.children.indexOf(em) - 1];
  if (em?.tagName !== 'em' || !imgs.length || !imgs.every((n) => n.tagName === 'img') || !before?.value?.includes('\n')) return null;
  const figcaption = { type: 'element', tagName: 'figcaption', properties: {}, children: em.children };
  const photos = imgs.length > 1 ? [{ ...p, children: imgs }] : imgs;
  return { type: 'element', tagName: 'figure', properties: { className: ['row'] }, children: [...photos, figcaption] };
}

function tagFit(img) {
  const alt = img.properties?.alt;
  if (typeof alt !== 'string' || !FIT.test(alt)) return;
  img.properties.alt = alt.replace(FIT, '');
  img.properties.className = [...(img.properties.className ?? []), 'fit'];
}

function markLocalPhoto(img) {
  const src = img.properties?.src;
  if (typeof src !== 'string' || /^([a-z][a-z0-9+.-]*:|\/)/i.test(src)) return; // local, relative photos only
  img.properties.dataPhoto = encodeURIComponent(decodeURI(src).replace(/^\.\//, ''));
  delete img.properties.src;
}

export default function rehypePostPhotos() {
  return (tree, file) => {
    const walk = (node) => {
      if (!node.children) return;
      node.children = node.children.map((child) => (child.tagName === 'p' ? captionFigure(child) : child));
      node.children.forEach((child) => { if (child.tagName === 'img') { tagFit(child); markLocalPhoto(child); } });
      node.children.forEach(walk);
    };
    walk(tree);
    // Astro's list of images to import. Every one was marked above, so there are none left.
    if (file.data.astro) file.data.astro.localImagePaths = [];
  };
}
