# SCENT ATLAS · 气味地形

Luxury fragrance concept site, featuring a GSAP 3.15 / ScrollTrigger scroll narrative: suspended drop → forest → three scent notes → bottle reveal.

The three notes now have distinct forest, moss-valley, and amber-cedar scenes. A single-pass WebGL compositor provides noise-dissolve transitions, moving fog, pointer-driven light/parallax, rain, and floating particles. A keyboard-accessible mist control changes atmospheric density. DOM photographs remain a fallback when WebGL is unavailable. GPU work pauses offscreen and in hidden tabs; render resolution is capped. All images are WebP.

The final product chapter is a full-bleed forest clearing with an independent transparent bottle, wet rock foreground, and larger integrated typography. A capped transparent WebGL pass opens the mist with scroll, clears it near the pointer, and draws perspective-flattened rainwater rings at the bottle base. Work pauses offscreen and in hidden tabs. The tall mobile composition flows without pinning; reduced motion shows the finished composition directly, and unavailable WebGL uses static CSS atmosphere. No rectangular photograph shrinks into the product.

Run `node validate.mjs` for asset/link checks and `node test-clearing.cjs` for the real-browser regression suite (bundled Playwright and local Edge; `PLAYWRIGHT_MODULE` can override the package path). The test suite expects `node serve.mjs` to be running. Browser QA screenshots are written to the ignored `output/` directory. Image masters and platform account configuration are not included in this repository.

Run locally with `node serve.mjs`, then open http://127.0.0.1:4177.

Authored static site is in `dist/`. No build step or runtime dependencies. GSAP distribution files are vendored under `dist/vendor/`; retain their license headers. AI-generated imagery is under `dist/assets/`.

The brand, product and scent archives are creative concepts, not available goods. Product dialogs disclose this; no checkout or personal data collection is implemented.

Reduced-motion preferences switch pinned sequences to readable static chapters. Native dialog supports Escape, focus trapping, and focus restoration. Breakpoint changes reinitialize animation context.

## EdgeOne Pages migration

- Branch: `codex/edgeone-migration`
- Framework: Other; root directory: repository root
- Install: `npm ci --no-audit --no-fund`
- Build: `npm run build:edgeone`; output: `dist`; Node: `22.11.0`
- No environment variables, API service, COS bucket or CORS rules are required.
- `dist/` is the tracked, authored website, not disposable build output. Build validates existing assets without transforming them.
- All 15 published site files match Vercel deployment `dpl_8n671XdJFmdiCgZJvxW7cM4byTys` byte for byte.
- Retain vendored GSAP license headers. Update release-manifest.json intentionally when changing site files.
- Browser tests require locally installed Playwright and Edge. Set PLAYWRIGHT_MODULE to your Playwright package path.
