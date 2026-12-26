# Sightline v2 — Visual Spec

**Visual direction and implementation brief**

**Product:** Sightline — Know before you go  
**Concept:** Independent Biletix-inspired portfolio project  
**Venue:** Open-air amphitheatre at night  
**Primary objective:** Transform the current flat, monochromatic venue experience into a cinematic, photorealistic and spatially convincing environment without compromising seat-selection usability.

## 1. Six biggest visual gaps — ranked

| Rank | Current problem                                         | Required improvement                                                                                                                |
| ---- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Flat, monochromatic blue lighting                       | Introduce layered warm and cool lighting, visible light sources, atmospheric haze and realistic contrast.                           |
| 2    | Venue looks like a diagram rather than a physical place | Give the stage, seating terraces, standing pit and sound desk realistic materials, geometry and depth.                              |
| 3    | Seat-view images feel artificial and repetitive         | Use consistent, photorealistic venue renders with distinct camera positions and believable architectural details.                   |
| 4    | Seats look like glowing UI dots                         | Render physical seats with depth, subtle shadows and restrained category colors.                                                    |
| 5    | Weak spatial hierarchy                                  | Make the stage the visual focal point. Seating, crowd and architectural elements should have progressively lower visual prominence. |
| 6    | UI competes with the venue                              | Keep transactional panels clean and bright. Reduce labels, overlays and unnecessary technical information.                          |

## 2. Art direction — five principles

1. **Cinematic, not monochromatic.** Use deep navy shadows, warm amber highlights, cool blue stage lighting and subtle magenta accents.
2. **Photorealistic architecture.** The venue should resemble a real premium open-air concert amphitheatre, not a flat vector illustration.
3. **Light creates depth.** Visible beams, haze, reflections and layered silhouettes should establish foreground, middle ground and background.
4. **Physical seats, restrained UI.** Seats should look like actual objects. Color should communicate category and selection, not turn the entire venue into a glowing map.
5. **Product clarity remains paramount.** The venue can be visually rich, but the booking interface must remain calm, readable and predictable.

The visual reference hierarchy:

- REF A: stage lighting, crowd density and cinematic atmosphere.
- REF B: architectural depth, seating geometry and realistic venue scale.
- REF C: seat materials, upholstery, warm practical lighting and physical detail.

## 3. Night palette

### Environment

| Element                      | Color              | Hex       |
| ---------------------------- | ------------------ | --------- |
| Deep background              | Midnight navy      | `#080D19` |
| Venue shadows                | Blue-black         | `#101827` |
| Architectural surfaces       | Dark slate         | `#202B3B` |
| Concrete / exposed structure | Cool grey          | `#697386` |
| Stage floor                  | Charcoal           | `#171B24` |
| LED wall                     | Deep electric blue | `#073E9E` |

### Stage and atmospheric lighting

| Element           | Color           | Hex       |
| ----------------- | --------------- | --------- |
| Main stage key    | Warm white      | `#FFF0D6` |
| Beam 1            | Electric blue   | `#287BFF` |
| Beam 2            | Cyan            | `#56D9F5` |
| Beam 3            | Warm amber      | `#FFB224` |
| Secondary accent  | Concert magenta | `#D65B9D` |
| Haze              | Blue-grey       | `#9EACC7` |
| Crowd silhouettes | Near-black navy | `#090D16` |
| Crowd highlights  | Muted warm grey | `#8E8290` |

### Seat categories

Use category colors as subtle physical seat accents and map identifiers. Do not illuminate every seat.

| Category   | Base color    | Hex       |
| ---------- | ------------- | --------- |
| Category 1 | Cool ivory    | `#E9E5DC` |
| Category 2 | Soft cyan     | `#71C8DB` |
| Category 3 | Muted violet  | `#A99ACF` |
| Standing   | Electric blue | `#347BFA` |
| Accessible | Soft teal     | `#83C7B2` |

### Seat states

| State           | Treatment                                                             |
| --------------- | --------------------------------------------------------------------- |
| Available       | Category color, normal brightness                                     |
| Hovered         | Category color with a brighter edge and slight elevation              |
| Selected        | Amber `#FFB224`, clearly larger and visually dominant                 |
| Sold            | Desaturated charcoal `#394354`, reduced brightness                    |
| Restricted view | Category color with a small warning marker; never rely on color alone |
| Accessible      | Teal outline and accessible-seat symbol                               |

**Important:** Selected amber must override category color. The user should immediately recognize their seats.

## 4. Lighting specification

Use physically motivated lighting with separate sources rather than one uniform blue ambient light.

| Light                  | Intensity (0–1) | Temperature | Purpose                                            |
| ---------------------- | --------------: | ----------: | -------------------------------------------------- |
| Stage key              |            0.95 |     5,600 K | Main performer and stage visibility                |
| Stage fill             |            0.38 |     7,000 K | Preserve detail in stage shadows                   |
| Warm stage rim         |            0.65 |     3,200 K | Separate performers and structures from background |
| Blue side beams        |            0.75 |     8,000 K | Create depth and spatial direction                 |
| Cyan overhead beams    |            0.55 |     7,500 K | Add atmospheric separation                         |
| Amber accent beams     |            0.45 |     3,000 K | Introduce warmth and contrast                      |
| Venue ambient          |            0.22 |     4,500 K | Keep architectural details readable                |
| Audience fill          |            0.12 |     3,800 K | Reveal subtle crowd silhouettes                    |
| Practical aisle lights |            0.35 |     3,000 K | Establish seating rows and circulation             |

Intensity values are relative source strengths, not guaranteed final pixel brightness.

Avoid evenly illuminating the entire venue. The stage should be the brightest region; the audience should remain atmospheric but recognizable.

## 5. Post-processing

Use restrained cinematic post-processing. The goal is photographic depth, not a video-game aesthetic.

| Effect               | Setting               |
| -------------------- | --------------------- |
| Tone mapping         | ACES Filmic           |
| Exposure             | +0.15 EV baseline     |
| Bloom threshold      | 0.85                  |
| Bloom strength       | 0.22                  |
| Bloom radius         | 0.35                  |
| Vignette             | 0.22                  |
| Vignette smoothness  | 0.65                  |
| Film grain           | 0.025                 |
| Chromatic aberration | 0.0 by default        |
| Color saturation     | 1.05                  |
| Contrast             | 1.08                  |
| Ambient occlusion    | Subtle, strength 0.45 |

### Depth of field

- During camera transitions: focal length equivalent 45–55 mm, subtle background blur.
- Maximum blur radius: 2–3 px at 1080p.
- Transition duration: only while the camera is moving.
- On settled seat views: disable depth of field or keep it almost imperceptible.
- Never blur seat information, stage details or UI.

Bloom must affect stage lights and LED highlights, not the entire image. Avoid glowing seat dots and overexposed white surfaces.

## 6. Venue map

The venue map must feel like a simplified but believable architectural model.

### Geometry and materials

- Use dark concrete and charcoal surfaces for terraces.
- Give each seating block a subtle physical elevation.
- Render individual seats as small 3D or shaded objects, not flat circles.
- Show aisle gaps and stairs clearly.
- Keep the standing pit visibly distinct from seated sections.
- Represent the sound desk as a physical structure behind the standing area.
- Preserve the stage, LED wall and two side screens.

### Visual hierarchy

1. Stage and LED wall.
2. Seating blocks.
3. Standing area and sound desk.
4. Section labels.
5. Seat availability and category details.

### Seat rendering

- Available seats: restrained category color, slight material highlight.
- Sold seats: dark, low-contrast, non-interactive.
- Hovered seat: subtle elevation and brighter outline.
- Selected seats: amber with a clear selection ring.
- Restricted-view seats: small warning indicator.

Avoid illuminating all seats equally. The map should remain visually calm.

### Labels and selection

- Section labels should sit above or inside their corresponding block, never overlap seats.
- Show category and price only when a section is hovered or selected.
- Use a compact legend.
- Keep selected seats visible even when the map is zoomed.
- Maintain a persistent "Tüm mekana dön" action.
- Show the current navigation context: Mekan → Blok → Koltuk.
- Never leave the user trapped in a zoomed section.

The full venue must remain recognizable when navigating between blocks.

## 7. Seat view

The seat-view renderer must use the same venue geometry and lighting system for every seat. Do not create unrelated images for different positions.

Each view must have a distinct and believable perspective.

### Front seats

- Stage occupies a large portion of the frame.
- Performers and stage details are recognizable.
- Audience silhouettes are visible in the lower foreground.
- Strong stage lighting and moderate depth.

### Far seats

- Stage appears physically smaller.
- More of the venue architecture and crowd is visible.
- LED wall remains readable.
- Avoid artificially zooming in to make distant seats look closer.

### Side seats

- Stage is visibly off-axis.
- Side screens and stage depth become more prominent.
- Perspective lines should communicate the viewing direction.
- Avoid presenting side views as centered front views.

### Restricted / obstructed seats

- Show the actual obstruction in the correct position.
- Preserve the real perspective and stage scale.
- Use a small, clear "Kısıtlı görüş" warning.
- Do not exaggerate obstruction to make the seat appear unusable.

### Interface overlay

Only show the information needed to make a booking decision:

- Block.
- Row.
- Seat.
- Ticket category.
- Price.
- Availability.
- Restricted-view warning, if applicable.

Do not display distance in meters, viewing angles, eye height or visibility percentages in the primary interface.

The view image is the main visual content. Keep its information panel compact.

## 8. Motion specification

Motion should feel cinematic but never slow down the booking process.

Use smooth, controlled camera movement. Avoid exaggerated spins, elastic bouncing or unnecessary zoom effects.

| Interaction           | Duration | Easing         |
| --------------------- | -------: | -------------- |
| Section fly-in        |   850 ms | `power3.inOut` |
| Camera settle         |   450 ms | `power2.out`   |
| Seat-to-seat move     |   480 ms | `power2.inOut` |
| Return to full venue  |   650 ms | `power3.inOut` |
| Compare reveal        |   550 ms | `power2.out`   |
| Compare card entrance |   350 ms | `power2.out`   |
| Seat selection        |   180 ms | `power2.out`   |
| Booking confirmation  |   700 ms | `power3.out`   |

### Section fly-in

Move the camera toward the selected seating block along a smooth spatial path. Preserve orientation and avoid disorienting rotation.

### Seat-to-seat move

Interpolate the camera position and target between seats. Keep the stage visible throughout the transition.

### Compare reveal

Reveal comparison views with a synchronized, subtle horizontal transition. All compared views should retain their own authentic perspective.

### Confirmation

Use a short, refined amber highlight on the selected ticket and a smooth transition into the confirmation state. Avoid excessive confetti or celebratory effects.

Respect reduced-motion preferences. When reduced motion is enabled, use short fades or direct state changes.

## 9. Contrast and accessibility

All transactional UI must meet WCAG 2.2 AA contrast requirements.

- Normal text: minimum 4.5:1.
- Large text: minimum 3:1.
- Essential UI boundaries and graphical controls: minimum 3:1 against adjacent colors.
- Primary blue buttons: use white text and verify contrast at actual rendered states.
- Amber selection: use dark text or a dark outline; never rely on amber alone.
- Sold and unavailable seats: communicate state through shape, icon or interaction behavior, not only color.
- Keep labels readable over images using opaque or sufficiently dark supporting surfaces.
- Do not place small white text directly over bright stage lights.
- Maintain visible keyboard focus indicators.
- Ensure all interactive seat targets are keyboard accessible.

## Final acceptance criteria

The v2 result is successful when:

1. The venue looks like a real open-air amphitheatre at night, not a flat blue diagram.
2. Stage lighting has visible warmth, contrast, haze and depth.
3. Seat materials and architectural surfaces feel physically believable.
4. Front, far, side and obstructed views are immediately distinguishable.
5. The map remains readable without excessive labels.
6. Users can always return to the full venue.
7. Amber clearly identifies the user's selected seats and sightline.
8. White transactional panels remain clean, legible and consistent.
9. The visual richness never compromises booking usability.

**North star:** A cinematic concert atmosphere built around a simple, trustworthy ticket-selection experience.

## Overrides — v1 decisions that win over this spec

1. Prices stay visible on the venue overview: section labels keep the category price and
   "Kısıtlı … ₺'den" (no hover-only pricing). Reason: "no surprises" principle.
2. The seat panel keeps the rating (Mükemmel / İyi / Kısıtlı) and up to 3 human-language chips.
   Metres, degrees and percentages stay behind "Detaylar".
3. Prices include the service fee in the panel; the split appears only on the summary.
4. Header stays as in v1: plain-text "biletix" wordmark + "Konsept" tag, the demo ribbon on every
   screen. No official logo, no real Biletix navigation.
5. All Turkish copy stays as in src/copy.ts (e.g. "Tüm mekân").
6. The reference frame (design/refs/v2/) defines light, colour and depth only — not layout or copy.
7. Backlog idea: breadcrumb segments (Blok / Sıra / Koltuk) as dropdown selectors.
