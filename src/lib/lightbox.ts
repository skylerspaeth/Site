// The fullscreen photo viewer (PhotoSwipe), shared by posts and series pages: arrows, Esc, swipe, click to zoom.
// `itemData` completes each slide's data from the page; its `title` is the caption.
import PhotoSwipeLightbox from 'photoswipe/lightbox';
import type { SlideData } from 'photoswipe';
import 'photoswipe/style.css';

export function openOnClick(gallery: string, children: string, itemData: (item: SlideData) => SlideData) {
  const lightbox = new PhotoSwipeLightbox({ gallery, children, pswpModule: () => import('photoswipe'), zoom: false, // hides the zoom button only; clicking the photo still zooms
    // Leave a strip under the photo for its caption (only when it has one), so the caption never covers the image.
    paddingFn: (_viewport, item) => ({ top: 0, bottom: item.title ? 56 : 0, left: 0, right: 0 }) });
  lightbox.addFilter('itemData', itemData);
  lightbox.on('uiRegister', () => {
    lightbox.pswp!.ui!.registerElement({
      name: 'caption', order: 9, isButton: false, appendTo: 'root', html: '',
      onInit: (el, pswp) => pswp.on('change', () => { el.textContent = pswp.currSlide?.data.title ?? ''; }),
    });
  });
  lightbox.init();
}
