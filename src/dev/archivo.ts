// Development only: Archivo from a local package, so the dev pages and the parity harness
// need no network. The app's own font setup comes in session 4.
import latin from '@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2?url'
import latinExt from '@fontsource-variable/archivo/files/archivo-latin-ext-wght-normal.woff2?url'

export async function loadArchivo() {
  const faces = [
    // Latin Extended has the Turkish letters and the lira sign.
    new FontFace('Archivo', `url(${latinExt})`, {
      weight: '100 900',
      unicodeRange: 'U+0100-02BA, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C0',
    }),
    new FontFace('Archivo', `url(${latin})`, {
      weight: '100 900',
      unicodeRange: 'U+0000-00FF, U+0131, U+2000-206F, U+20AC',
    }),
  ]
  for (const face of faces) document.fonts.add(await face.load())
}
