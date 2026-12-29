// Wraps everything between a `[[mosaic]]` line and a `[[/mosaic]]` line in <div class="mosaic">, so the photo rows
// inside sit close together (styled in src/styles/global.css). A marker must be on a line of its own; it may touch the
// photos (no blank line needed), and blank lines inside the group still split it into rows. A missing, stray or
// mid-line marker fails the build rather than silently misrendering. A line of italics directly under `[[/mosaic]]`
// is the caption of the whole group.
const MARKER = /(?:^|\n)\[\[(\/?)mosaic\]\](?=\n|$)/i; // split() keeps the capture: [text, slash, text, slash, ...]
const ANY = /\[\[\/?mosaic\]\]/i;
const blank = (n) => n.type === 'text' && !n.value.trim();

// Markdown doesn't close italics on `*caption *` (a space before the last `*`). Under a photo or `[[/mosaic]]`, where it
// is clearly meant as a caption, turn it into italics anyway.
const OPENING = /(?:^|\n)\*(?![\s*])(?![\s\S]*\n\*)/; // the `*` starting the last such line

function forgive(node) {
  const kids = node.children;
  if (node.type !== 'paragraph' || kids.at(-1).type !== 'text' || !/[ \t]\*$/.test(kids.at(-1).value)) return node;
  const i = kids.findLastIndex((c) => c.type === 'text' && OPENING.test(c.value));
  if (i < 0) return node;
  const at = kids[i].value.search(OPENING);
  const underPhoto = kids[i - 1]?.type === 'image' || (node.touching && i === 0);
  if (!underPhoto || kids[i].value.slice(0, at).trim()) return node;
  const inner = [{ ...kids[i], value: kids[i].value.slice(at).replace(/^\n?\*/, '') }, ...kids.slice(i + 1)];
  const end = inner.pop();
  inner.push({ ...end, value: end.value.replace(/\s*\*$/, '') });
  return { ...node, children: [...kids.slice(0, i), { type: 'text', value: '\n' }, { type: 'emphasis', children: inner }] };
}

// A paragraph becomes a list of paragraphs and marker tokens, with each marker line cut out of its text.
function expand(node) {
  if (node.type !== 'paragraph') return [node];
  const out = [];
  let cur = [];
  // `touching`: the paragraph starts on the line right after a marker.
  const flush = () => { if (cur.some((c) => !blank(c))) out.push({ ...node, children: cur, touching: out.length > 0 }); cur = []; };
  for (const child of node.children) {
    if (child.type !== 'text') { cur.push(child); continue; }
    child.value.split(MARKER).forEach((part, i) => {
      if (i % 2) { flush(); out.push({ marker: part ? 'close' : 'open' }); }
      else if (part) cur.push({ ...child, value: part });
    });
  }
  flush();
  return out;
}

const isCaption = (n) => {
  const kids = n?.touching ? n.children.filter((c) => !blank(c)) : [];
  return kids.length === 1 && kids[0].type === 'emphasis';
};

export default function remarkMosaicMarker() {
  return (tree, file) => {
    const fail = (msg) => { throw new Error(`${file.path ?? 'post'}: ${msg}`); };
    const out = [];
    let group = null;
    let closed = null; // the group that the previous item closed
    for (const node of tree.children.flatMap(expand).map((n) => (n.marker ? n : forgive(n)))) {
      const last = closed;
      closed = null;
      if (node.marker === 'open') {
        if (group) fail('[[mosaic]] inside another [[mosaic]]');
        group = { type: 'mosaic', data: { hName: 'div', hProperties: { className: ['mosaic'] } }, children: [] };
      } else if (node.marker === 'close') {
        if (!group) fail('[[/mosaic]] without a [[mosaic]] before it');
        out.push(group);
        closed = group;
        group = null;
      } else if (last && isCaption(node)) {
        const [em] = node.children.filter((c) => !blank(c));
        last.data.hName = 'figure';
        last.children.push({ type: 'paragraph', data: { hName: 'figcaption' }, children: em.children });
      } else {
        if (node.type === 'paragraph' && node.children.some((c) => c.type === 'text' && ANY.test(c.value))) {
          fail('a [[mosaic]] or [[/mosaic]] marker must be on a line of its own');
        }
        (group ?? { children: out }).children.push(node);
      }
    }
    if (group) fail('[[mosaic]] is never closed with [[/mosaic]]');
    tree.children = out;
  };
}
