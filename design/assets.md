# Images

12 files in `assets/`. They are the exact files the prototype loads, only renamed. All were cut and colour-graded from 6 of the 9 photos supplied for this project.

The same pictures also appear in `src/assets/venue/` (copies of the six venue files), `src/assets/event/` (resized and cropped WebP versions of the six event files) and `design/screens/` (screenshots).

## On the event page

| File | Size | What it is | Where | Photo | Edits |
|---|---|---|---|---|---|
| `event-hero.jpg` | 2200×1466 | Night, blue-white stage, seated crowd from behind | First screen, background | Photo 1 | Cropped, recoloured |
| `event-hero-foreground.webp` | 2200×1466, transparent | Only the front heads and shoulders of the same photo | First screen, above the event name. Same size and crop as the hero, so they line up | Photo 1 | Cropped, recoloured, cut out |
| `timeline-1900-doors.jpg` | 1800×1048 | Empty stone amphitheatre in evening light | Timeline 19.00 | Photo 2 | Cropped, recoloured |
| `timeline-2000-support-act.jpg` | 1800×1145 | Guitarist from behind, facing the terraces | Timeline 20.00 | Photo 3 | Cropped, recoloured |
| `timeline-2115-nova-echo.jpg` | 1800×1200 | Band as silhouettes in fog, standing crowd | Timeline 21.15 | Photo 4 | Cropped, recoloured |
| `timeline-2300-end.jpg` | 1800×1198 | Crowd with raised arms, stage in the distance | Timeline ~23.00 | Photo 5 | Cropped, recoloured |

`object-position`: hero `50% 78%` (mobile `50% 50%`), 19.00 `60% 40%`, the others as the hero.

## Used by the engine

Pass these to `loadImages()`. They appear in the seat preview, suggestions, Compare, summary, ticket and the scroll scene. The map uses `stage-textures.jpg` and `stage-haze.jpg` too.

| File | Key | Size | What it is | Photo | Edits |
|---|---|---|---|---|---|
| `crowd-heads.webp` | `heads` | 1024×1556, transparent | 9 people cut out from behind. Cell positions are in `CROWD_SPRITES` in `engine.js` | 7 from photo 1, 2 from photo 5 (one with raised arms) | Cut out, recoloured |
| `crowd-heads-near.webp` | `near` | 512×778, transparent | The same sheet at half size, blurred: people closer than 2.8 m | from `crowd-heads.webp` | Cut out, recoloured, halved, blurred |
| `stage-textures.jpg` | `stage` | 1200×1300 | Four stage surfaces in one file, see below | Photo 1 | Cropped, recoloured, combined |
| `stage-haze.jpg` | `haze` | 560×600 | Smoke on black, drawn with `screen` blending | Photo 1 | Cropped, recoloured |
| `sound-desk-screens.jpg` | `desk` | 900×269 | Screens and faders of a sound desk | Photo 6 | Cropped, recoloured |
| `night-hills.webp` | `hill` | 1600×397, transparent sky | Hills on the horizon, darkened to night | Photo 2 | Cut out, darkened |

**Regions in `stage-textures.jpg`** (x, y, width, height):

| Region | Use |
|---|---|
| 2, 2, 1196, 457 | LED wall behind the band |
| 2, 472, 1196, 296 | Stage ceiling |
| 2, 782, 1196, 66 | Roof beam with lights, front and sides |
| 2, 862, 1196, 96 | Row of hanging lights, `screen` blending |
| below y = 970 | Not used |

**Drawn by code, so there is no file:** the band, the singer on the side screens, light beams, towers, stage floor, terraces, the outline drawing, the plan inset, the map and all icons.

## Photos

| | What it shows | Used in |
|---|---|---|
| Photo 1 | Blue-white stage at night, seated crowd from behind | hero, foreground, heads, stage textures, haze |
| Photo 2 | Stone amphitheatre with hills behind it | 19.00, hills |
| Photo 3 | Guitarist playing to an amphitheatre in daylight | 20.00 |
| Photo 4 | Band in fog, large standing crowd | 21.15 |
| Photo 5 | Crowd with raised arms, lit stage far away | ~23.00, two crowd figures |
| Photo 6 | Sound engineer at a desk, blue and purple stage | sound desk screens |

Three supplied photos are not used: a red-lit stage, an aerial view of a green amphitheatre, and two camera operators in front of a stage.

## Font

Archivo comes from Google Fonts and is not in this folder:
`https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap`
