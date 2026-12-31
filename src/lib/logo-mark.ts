// The rookie card: a tilted trading card with the R cut out, so whatever is
// behind it shows through. One shape for the headers, the tab icon and the link
// preview (scripts/brand-images.mjs). Fill it with fill-rule evenodd.
export const LOGO_MARK = {
  viewBox: '0 0 48 64',
  transform: 'rotate(9 24 32)',
  path: [
    'M9 5H39A5 5 0 0 1 44 10V54A5 5 0 0 1 39 59H9A5 5 0 0 1 4 54V10A5 5 0 0 1 9 5Z',
    'M12 13H25.5C33 13 37 17 37 24.5C37 29.8 34.8 33.3 31 35L37.6 51H29L23.4 36.5H20.2V51H12Z',
    'M20.2 20V29.7H24.6C27.3 29.7 28.7 28.1 28.7 24.9C28.7 21.6 27.3 20 24.6 20Z',
  ].join(''),
}
