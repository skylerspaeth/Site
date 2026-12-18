// Wraps everything between a `[[mosaic]]` line and a `[[/mosaic]]` line in <div class="mosaic">, so the photo rows
// inside sit close together (styled in src/styles/global.css). A marker must be on a line of its own; it may touch the
// photos (no blank line needed), and blank lines inside the group still split it into rows. A missing, stray or
// mid-line marker fails the build rather than silently misrendering.
const MARKER = /(?:^|\n)\[\[(\/?)mosaic\]\](?=\n|$)/i; // split() keeps the capture: [text, slash, text, slash, ...]
const ANY = /\[\[\/?mosaic\]\]/i;
const blank = (n) => n.type === 'text' && !n.value.trim();

// A paragraph becomes a list of paragraphs and marker tokens, with each marker line cut out of its text.
function expand(node) {
  if (node.type !== 'paragraph') return [node];
  const out = [];
  let cur = [];
  const flush = () => { if (cur.some((c) => !blank(c))) out.push({ ...node, children: cur }); cur = []; };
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

export default function remarkMosaicMarker() {
  return (tree, file) => {
    const fail = (msg) => { throw new Error(`${file.path ?? 'post'}: ${msg}`); };
    const out = [];
    let group = null;
    for (const node of tree.children.flatMap(expand)) {
      if (node.marker === 'open') {
        if (group) fail('[[mosaic]] inside another [[mosaic]]');
        group = { type: 'mosaic', data: { hName: 'div', hProperties: { className: ['mosaic'] } }, children: [] };
      } else if (node.marker === 'close') {
        if (!group) fail('[[/mosaic]] without a [[mosaic]] before it');
        out.push(group);
        group = null;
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
