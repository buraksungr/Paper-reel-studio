# Paper Reel Studio v1.6.2

v1.6.2 includes the post-release Ülkeyi Bil template corrections on top of v1.6.1.

## Ülkeyi Bil fixes
- Separate the visual country label from Turkish TTS speech. Turkish speech resolves every catalog entry through its canonical country code/name; unknown English labels do not pass into Turkish TTS.
- Set the pre-answer like/follow card and voice line to exactly: “CluePaperTR hesabını takip edip videoyu beğenmeyi unutma!” The existing CTA placement and timing remain unchanged.
- Render flag images with aspect-preserving containment so they are not cover-cropped or stretched.
- Smooth clue arrivals and the flag wipe/reveal with small motion adjustments while keeping the editorial look and timeline frame boundaries.

## Verification
- `npm run typecheck`, `npm run verify`, `npm run build:all`, and `git diff --check` are the release checks.
- Ülkeyi Bil automated coverage checks Turkish TTS strings across the full country catalog, exact CTA copy, bundled flag image ratios, and preview/render component wiring.
- No live TTS audio was generated/listened to in this build environment. The actual rendered visual appearance should still be checked on a generated sample video.
