# How it works: image brief

Four images, one per step tab. Drop each PNG into `public/assets/how/` with the exact filename below and it replaces
the placeholder automatically (no code change). Until a file exists, the tab shows a labelled placeholder.

**Shared specs**
- Size 1200 x 900 px (4:3). PNG, under about 400 KB each if possible.
- Style: pixel art, matching the hero's science-lab scene (soft rounded pixels, warm cream background, greens, orange accents).
- Palette: cream #FFF3E0, orange #E8702A / #FF9A3D, navy #1E2238 for text, sage greens. No blue gradients, no purple, no glass, no stock photos, no sky or clouds, no generic AI sparkles.
- The orange rounded frame and drop shadow are added by the site, so leave about 6% empty margin on every side and do not draw your own border.
- Keep any in-image text to a few big, readable words (the site is read on laptops and phones).
- The little orange book mascot (see public/assets/mascot-logo.png) can appear once per image, small, as a guide.

| # | File | What it shows |
|---|------|---------------|
| 1 | `step-1-interview.png` | One interview question card ("What grade are you in?") with 3 or 4 tappable answer chips, a 5-dot progress bar across the top, the mascot waving beside it. |
| 2 | `step-2-match.png` | Left: a messy pile of browser tabs and links. Middle: a magnifying glass. Right: three neat program cards with a "High match" tag. Shows many results narrowing to a few. |
| 3 | `step-3-browse.png` | The opportunities screen: a map with orange pins on the left, a list of 2 or 3 cards on the right, one card with a filled bookmark and a deadline tag. |
| 4 | `step-4-apply.png` | A roadmap/checklist with three steps, calendar dates, a link icon, one step ticked, and a small flag at the end. Step 4 is labelled "Coming soon" on the site. |

Alt text lives in `src/components/HowItWorks.jsx` (the `imageAlt` of each step).
