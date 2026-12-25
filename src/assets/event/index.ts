// WebP versions of the event photos in design/assets. The "portrait" files are crops for phones, cut
// at each photo's own object-position, so they show the same part of the picture as the full file. The 20.00 crop is the exception: it is cut
// further right, to keep the support act on stage (ADR-11).
import doorsPortrait from './timeline-1900-doors-portrait.webp'
import doors from './timeline-1900-doors.webp'
import supportPortrait from './timeline-2000-support-act-portrait.webp'
import support from './timeline-2000-support-act.webp'
import showPortrait from './timeline-2115-nova-echo-portrait.webp'
import show from './timeline-2115-nova-echo.webp'
import endPortrait from './timeline-2300-end-portrait.webp'
import end from './timeline-2300-end.webp'
import hero1440 from './hero-1440.webp'
import heroPortrait from './hero-portrait.webp'
import hero from './hero.webp'
import foreground1440 from './hero-foreground-1440.webp'
import foregroundPortrait from './hero-foreground-portrait.webp'
import foreground from './hero-foreground.webp'

export interface Photo {
  portrait: string
  src: string
  srcset?: string
}

export const heroPhoto: Photo = {
  portrait: heroPortrait,
  src: hero,
  srcset: `${hero1440} 1440w, ${hero} 2200w`,
}
/** The front heads of the same photo, with the same crop. */
export const heroForeground: Photo = {
  portrait: foregroundPortrait,
  src: foreground,
  srcset: `${foreground1440} 1440w, ${foreground} 2200w`,
}

/** In the order of the timeline steps. */
export const timelinePhotos: Photo[] = [
  { portrait: doorsPortrait, src: doors },
  { portrait: supportPortrait, src: support },
  { portrait: showPortrait, src: show },
  { portrait: endPortrait, src: end },
]
