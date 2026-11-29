// The fullscreen photo viewer (PhotoSwipe), shared by posts and series pages: arrows, Esc, swipe, click to zoom.
// Each gallery child is a photo on the page, or a link around one, carrying the attributes from `viewerData` in
// media.ts. The photo's tooltip is its fullscreen caption.
import PhotoSwipeLightbox from 'photoswipe/lightbox';
import 'photoswipe/style.css';

export function openOnClick(gallery: string, children: string) {
  const lightbox = new PhotoSwipeLightbox({ gallery, children, pswpModule: () => import('photoswipe'), zoom: false, // hides the zoom button only; clicking the photo still zooms
    preload: [1, 1], // load just one neighbour each way, so they take less from the photo on screen
    // Leave a strip under the photo for its caption (only when it has one), so the caption never covers the image.
    paddingFn: (_viewport, item) => ({ top: 0, bottom: item.title ? 56 : 0, left: 0, right: 0 }) });
  lightbox.addFilter('itemData', (item) => {
    const element = item.element!;
    const img = (element.matches('img') ? element : element.querySelector('img')) as HTMLImageElement;
    // msrc is the preview: the copy the page already downloaded, or the smallest one if it hasn't loaded this photo yet.
    const msrc = img.currentSrc || img.srcset.split(' ')[0] || img.src;
    // PhotoSwipe reads the data attributes from links only, so read them here for a bare photo.
    const { pswpSrc: src, pswpSrcset: srcset, pswpWidth, pswpHeight } = element.dataset;
    const width = Number(pswpWidth), height = Number(pswpHeight);
    return { ...item, src, srcset, width, height, w: width, h: height, msrc, alt: img.alt, title: img.title };
  });
  // Until the full photo arrives, show the preview enlarged. PhotoSwipe does this only for the photo clicked; this
  // covers the ones reached with the arrows too.
  lightbox.addFilter('placeholderSrc', (src, content) => content.data.msrc ?? src);
  // Ask the browser to download the photo on screen ahead of its neighbours (set as each one starts loading).
  lightbox.on('contentLoadImage', ({ content }) => {
    const onScreen = content.index === (lightbox.pswp?.currIndex ?? content.index); // no viewer yet: the clicked photo
    (content.element as HTMLImageElement).fetchPriority = onScreen ? 'high' : 'low';
  });
  lightbox.on('uiRegister', () => {
    lightbox.pswp!.ui!.registerElement({
      name: 'caption', order: 9, isButton: false, appendTo: 'root', html: '',
      onInit: (el, pswp) => pswp.on('change', () => { el.textContent = pswp.currSlide?.data.title ?? ''; }),
    });
  });
  lightbox.init();
  return lightbox;
}
