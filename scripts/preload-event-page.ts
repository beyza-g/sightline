// A Vite plugin: a visit to "/" starts loading the event page's code, font and hero photo from the HTML,
// instead of after the entry script. Every route is served the same index.html, so a small inline
// script checks the path first.
import type { Plugin } from 'vite'

const VIEW = '/src/views/EventView.vue'
/** As in EventPhoto.vue. */
const PORTRAIT = '(max-width: 760px) and (orientation: portrait)'

export function preloadEventPage(): Plugin {
  return {
    name: 'preload-event-page',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const files = Object.values(bundle!)
        const view = files.find(
          (file) => file.type === 'chunk' && file.facadeModuleId?.endsWith(VIEW),
        )
        if (view?.type !== 'chunk') throw new Error(`${VIEW} is not a chunk of the build.`)
        // The entry chunk is in the HTML already.
        const chunks = [view, ...view.imports.map((name) => bundle![name]!)].filter(
          (file) => file.type === 'chunk' && !file.isEntry,
        ) as (typeof view)[]
        const asset = (name: string) => {
          const file = files.find((f) => f.type === 'asset' && f.names.includes(name))
          if (!file) throw new Error(`${name} is not in the build.`)
          return `/${file.fileName}`
        }
        const photo = { rel: 'preload', as: 'image', fetchPriority: 'high' }
        const links = [
          { ...photo, media: PORTRAIT, href: asset('hero-portrait.webp') },
          {
            ...photo,
            media: `not all and ${PORTRAIT}`,
            imageSrcset: `${asset('hero-1440.webp')} 1440w, ${asset('hero.webp')} 2200w`,
            imageSizes: '100vw',
          },
          {
            rel: 'preload',
            as: 'font',
            type: 'font/woff2',
            crossOrigin: '',
            href: asset('archivo-latin-wdth-normal.woff2'),
          },
          ...chunks.map((chunk) => ({ rel: 'modulepreload', href: `/${chunk.fileName}` })),
          ...chunks
            .flatMap((chunk) => [...(chunk.viteMetadata?.importedCss ?? [])])
            .map((file) => ({ rel: 'preload', as: 'style', crossOrigin: '', href: `/${file}` })),
        ]
        return [
          {
            tag: 'script',
            // After the viewport tag: before it, a phone is 980 px wide and the media queries are wrong.
            injectTo: 'head',
            children: `if(location.pathname==='/')for(const l of ${JSON.stringify(links)})document.head.append(Object.assign(document.createElement('link'),l))`,
          },
        ]
      },
    },
  }
}
