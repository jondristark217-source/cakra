# Design QA — Cakra AI Living Campus

final result: blocked

## Selected visual target
Concept 3 selected in this conversation: a wide isometric Cakra campus with a central headquarters tower and holographic plaza, six primary agent stations, four studio districts, neon-blue/purple lighting, a compact campus mini-map, and camera controls.

## Implementation under review
- Pull request: https://github.com/jondristark217-source/cakra/pull/8
- Branch: `feat/cakra-living-campus`
- Main implementation: `index.html`
- Regression tests: `tests/office-campus.test.mjs`

## Source-level checks
The implementation adds the campus core, six named agent hubs, four studio districts, improved agent models, HUD, mini-map, orbit/zoom/focus/fullscreen controls, day/night lighting, and adaptive rendering budgets. Existing WebGL fallback and context recovery remain in place.

GitHub Actions validates the new 3D requirements, existing worker tests, credential checks, inline JavaScript syntax, generated OpenAI Worker source, and the existing regression suite.

## Visual verification blocker
The branch has not been deployed to a preview environment and no rendered screenshot of this branch is available. Therefore, the following cannot yet be confirmed visually:
- desktop overview composition and visibility of all six primary agents
- whether the four studio districts are recognizable from the overview camera
- HUD, mini-map, and camera dock spacing at 390×844
- visual feedback for orbit, zoom, focus, fullscreen, and day/night mode
- final fidelity against the selected concept image

## Required before visual sign-off
1. Produce a preview build from this pull request without replacing the current production site.
2. Capture the implementation at desktop 1440×900 and mobile 390×844.
3. Compare both screenshots against the selected concept 3 reference.
4. Exercise all mini-map pins and camera controls, then check for overlap, clipping, and frame-rate regressions.

Do not mark visual QA as passed until those rendered checks are complete.
