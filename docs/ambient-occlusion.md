# Ambient occlusion bake-off

Branches:

- `feat/ssao`: reference real-time, half-linear-resolution, 8 directions × 4 steps (32 depth samples), 1.15 m radius.
- `feat/ssao-baked-cubes`: direct fork of the reference; quarter-linear-resolution, 6 × 3 steps (18 depth samples), .85 m radius. Adds a single 2048² linear R8, mipmapped, 30-chart static shell atlas generated from the real TM_Shell geometry. The same geometry, UVs and texture are reused for placed instances and falling/rotating rooms. The moving shutters, relics, adjacent rooms, lighting and players are deliberately excluded from the bake. A mesh signature guards against stale bakes.

The render pipeline uses a depth-only pass of opaque lit rigid meshes, a low-resolution horizon-style SSAO pass, and depth-guided four-tap upsampling inside the lit material's indirect-light term. The hybrid uses a cheaper single depth-check and bilinear mask for baked shell surfaces. This is **SSAO**, not an implementation of the published GTAO algorithm. Emissive and direct illumination are not multiplied. Views drawn after the arena (weapon, UI, heat refraction) are left alone. Alpha/blended meshes, particles, far simplified room skins and the god-view cutaway are excluded from the screen pass. AO requires WebGL2; it is opt-in and disabled dynamically below adaptive detail 0.7. The baked shell can still be shaded when the hybrid screen pass is suppressed. No network or simulation state is changed.

## Comparing

1. Switch to each branch, run `npm --prefix Turmalin install` and `npm --prefix Turmalin start`.
2. Settings → Ambient occlusion; use the same render scale (100% recommended), PBR mode, normal maps, resolution and window mode. Disable adaptive detail to avoid comparing different quality reductions. Start with AO off as a control. On the hybrid branch also compare Baked shell only with Hybrid.
3. Run **Benchmark · 50 players** (3,144 rooms), then **Save frame report**. Repeat three times with AO on, and compare the median of each run's GPU frame time (when EXT_disjoint_timer_query_webgl2 is available), p99 frame interval and worst interval. Use the same hardware/browser/display state. The benchmark's `draw` column includes AO CPU submission; `gpu` is the frame GPU query. `calls` and `triangles` are the main scene counters, not total draw calls of both passes.
4. Compare screenshots at the Crown, Gallery, and Interior stages; specifically look at hatch opening/closing, falling and rotated cubes, changing adjacent rooms, players crossing the floor, near-camera wall edges, and orange/blue emissive details. Compare the same camera pose where possible.
5. The existing benchmark runs 50 players; to qualify 100-player performance, repeat on a 100-player match or extend the benchmark separately.

The hybrid pass shades 1/4 as many AO buffer pixels as the reference and performs 18/32 as many samples per pixel (about **14.1%** of its nominal horizon sample work, before overhead). A second depth draw of the lit scene and the final upsampling are still required; this is **not** a measured whole-frame speedup.

## Visual risks

- A bake of adjacent cubes, shutters, or direct light would become visibly wrong when geometry changes; they are excluded. The immutable shell is the only baked object.
- The baked shell may remain darker than its far simplified representation or its bright decorative panels when changing LOD; check for popping. The atlas has dilated chart gutters to reduce filtering seams.
- Quarter-resolution dynamic AO can miss fine contacts and show halos/shimmer at silhouettes. Depth rejection and conservative blending limit it, but a real hardware bake-off is required. AO can never see off-screen occluders.
- The depth-only pass substitutes an opaque material; alpha-tested surfaces and shader-only geometry are excluded. Custom material depth/vertex effects may still not perfectly match. No shadowing is applied to emissive-only or transparent geometry.
- Hybrid uses the stronger of baked or screen-space attenuation on the same ambient term rather than multiplying both, mitigating double-darkening.

## Tests

`node tests/ao-state.cjs` validates shader hook and renderer state restoration using Three.js types with a mocked renderer.

Open `tests/ao-smoke.html` through a local HTTP server or directly in a browser to exercise the real WebGL2 shaders. It checks contact darkening, disabled-state restoration and GL errors. Browser GPU/full-game timing and visual inspection remain to be done on a real WebGL2 client. A native software shader experiment of the real shell is documented in [the bake-off report](benchmarks/ao-bakeoff-2027-01-02.md).

On the hybrid branch, `node tests/cube-ao.cjs` checks the atlas dimensions and range, all chamber UV charts, texture sharing, and stale mesh rejection. Regenerate with `python tools/bake-cube-ao.py` (requires NumPy and SciPy). The atlas is embedded in JS to keep the standalone bundle self-contained.
