# Publishing the shared packages

The four shared packages are MIT-licensed. The first coordinated release is `0.1.0-alpha.0`, published under the npm `next` tag. Stable versions use `latest`. All four packages share a version; internal dependencies pin that exact version. Source workspaces stay private. Only an explicit release build produces publishable compiled distributions.

## Stable runtime 1.3.1

Published on 24 December 2026 (Swiss time) from `d1996ab` through [trusted run 51456226419](https://github.com/emmettl/motionstudies/actions/runs/51456226419). All four `latest` tags resolve to 1.3.1. The patch updates `fast-xml-parser` in `@motionstudies/data` from 5.12.0 to 5.12.1, which fixes a denial-of-service flaw in its XML validator ([GHSA-7cfw-w2rf-f3jc](https://github.com/advisories/GHSA-7cfw-w2rf-f3jc)). Core, three and web change only their version. The dependency was updated on `main` after 1.3.0 was published, so the data package's bytes no longer matched the registry's 1.3.0 and the release check failed until this bump. Tooling 1.2.1 pins the 1.3.1 runtime.

## Stable runtime 1.3.0

Published on 10 December 2026 from `6b77a54` through [trusted run 48460126803](https://github.com/emmettl/motionstudies/actions/runs/48460126803), after a green [dry run](https://github.com/emmettl/motionstudies/actions/runs/48454463948) of the same commit. All four `latest` tags resolve to 1.3.0. The minor release gives `bidirectional()` and `multisource()` in `@motionstudies/core/routing` an optional `{ shouldStop }` control (`SearchControl`), asked once every `SHOULD_STOP_EVERY` (256) settled nodes; a stopped search returns `stopped: true` with its partial trace and no route ([PR 74](https://github.com/emmettl/motionstudies/pull/74)). Rowdies' Pfad uses it to drop searches a newer journey has overtaken. Tooling keeps its 1.2.0 runtime pins.

## Stable runtime 1.1.0

Published on 14 November 2026 from `77ba4d2` through [trusted run 43641162005](https://github.com/emmettl/motionstudies/actions/runs/43641162005), which verified the published registry artifacts. The minor release extends the dot-matrix alphabet with German and French accented letters (ä ö ü Ä Ö Ü é è ê à â ç ô î É), the comma and a step-free access pictogram, and exports the bitmaps as `@motionstudies/web/dot-matrix-font` (`matrixGlyph`, `matrixPath`) for renderers that draw their own dots. Tooling 1.1.1 pins the 1.1.0 runtime.

## Stable runtime 1.0.1

Published on 10 November 2026 from `7560d8c` through [trusted run 42904432565](https://github.com/emmettl/motionstudies/actions/runs/42904432565). All four runtime `latest` tags and downloaded registry archives are verified against the retained tested CI tarballs. See [the patch evidence](evidence/packages-1.0.1.json).

The patch prevents unrelated pointer exits from cancelling pending or visible keyboard help. The deterministic regression fails on 1.0.0; the patch passes in Chromium and desktop WebKit. Pointer exits from controls and the tooltip keep their existing dismissal behaviour. CI passed 563 unit tests, 298 packed browser checks (three intended skips) and 42 loader checks. Node 26/npm 12.2.2 are unchanged; tooling is independently versioned.

npm 12 dry runs now compare registry integrity and skip only byte-identical existing releases. Conflicting bytes still fail and require a version bump, so post-release validation does not attempt to republish an immutable version.

## Current release procedure

The initial stable **1.0.0** release for all five packages was published on 10 November 2026 from `a6e46beea79251d6848ca7a52023d4d96a4cb2d4`. The [runtime workflow](https://github.com/emmettl/motionstudies/actions/runs/42888908491) and [tooling workflow, attempt 2](https://github.com/emmettl/motionstudies/actions/runs/42893932965/attempts/2) passed. All five `latest` tags resolve to 1.0.0, and downloaded registry archives match the retained tested CI tarballs byte-for-byte. A fresh registry install through all five `latest` tags installed 1.0.0 without workspace links. See [release evidence](evidence/packages-1.0.0.json).

Development and CI target Node 26 and npm 12.2.2. Runtime distributions ship package-specific READMEs. CI passed 563 unit tests, 296 packed browser checks (two deliberate skips), 42 loader checks and the tooling tests/packed consumer. Tooling's first attempt encountered Core's registry propagation delay; the successful second attempt used the published dependencies. `next` retains the previous prereleases. Edition adoption remains explicit.

The last verified coordinated prerelease before 1.0 is `0.1.0-alpha.52` under `next`, published
from `d8aee8c666b51fd52face6ab6222b6de1bfedfc6` through
[trusted run 42627012927](https://github.com/emmettl/motionstudies/actions/runs/42627012927).
All four downloaded registry archives match the retained, tested CI tarballs
byte-for-byte; all four `next` tags and six clean edition installs are verified.
The local candidates have identical uncompressed tar streams; their compressed
archive bytes differ. The release adds `@motionstudies/web/use-media-query`.
See the [release and adoption evidence](evidence/media-query-alpha52.json).

For a new version, update all four package versions and internal pins, root/lab pins, the lockfile and the workflow input default. Run the workspace checks, `npm run check:release`, loader checks and `npm run release:dry-run`; commit the checked source. Dispatch `release.yml` on `main` with that exact version and mode **trusted** only when publication is authorized. The workflow verifies and publishes its retained tarballs, then verifies registry integrity. A normal push never publishes npm packages.


## Completed bootstrap

`0.1.0-alpha.0` bootstrapped the package names. `0.1.0-alpha.1` verified OIDC for all four packages without a token fallback. The GitHub bootstrap secret has been removed. The historical bootstrap procedure follows.

## Historical first-release bootstrap

1. Merge the prepared workspace and release workflow into `main` after CI passes.
2. Confirm that the npm account owning `NPM_TOKEN` can create packages in the `@motionstudies` scope. This requires access to that npm scope; the similarly named GitHub repository does not grant it.
3. In GitHub Actions, select **Release npm packages** (`release.yml`), branch `main`, version `0.1.0-alpha.0`, mode **dry-run**. Inspect the `npm-release` artifact and workflow results.
4. Run the same workflow with mode **bootstrap** to publish with the existing `NPM_TOKEN` repository secret. This is the explicit publication action. Merely pushing or merging changes never publishes npm packages.

Validation has no npm write credentials. It builds and packs each package, typechecks a clean consumer, exercises the packed lab and loader lifecycle, and runs `npm publish --dry-run`. The publish job downloads those same tested tarballs, checks their hashes and source commit, then publishes core before its dependants with public access and provenance. It uses the `npm` GitHub environment.

If a release stops after one package, rerun the same committed version. The publisher checks all registry versions first and skips only byte-identical existing artifacts. A conflicting existing version is an error: fix the source and bump all four packages rather than overwriting a release. The four registry writes are sequential, not atomic.

## Trusted publisher configuration

After all four package names exist, configure a GitHub Actions trusted publisher in each package's npm settings:

| Field | Value |
| --- | --- |
| Organization or user | `emmettl` |
| Repository | `motionstudies` |
| Workflow filename | `release.yml` |
| Environment | `npm` |
| Allowed action | Direct `npm publish` |

The package names are `@motionstudies/core`, `@motionstudies/data`, `@motionstudies/three` and `@motionstudies/web`. The workflow uses GitHub-hosted Ubuntu, Node 24, npm 11.21.1 and `id-token: write` in the publish job. Trusted mode passes no npm token, so success proves OIDC rather than a token fallback. Run trusted mode for the next new version; a rerun that skips already-published packages does not test authentication.

After a successful OIDC publication, revoke the bootstrap token in npm and delete the GitHub `NPM_TOKEN` secret. npm's “Require two-factor authentication and disallow tokens” setting is compatible with trusted publishers.

## Release history

`0.1.0-alpha.52` adds a live `useMediaQuery` hook backed by React's
`useSyncExternalStore`, with query replacement, listener cleanup and an explicit
server/hydration fallback. London, Underfall, Gleislicht, NORIKAE's synthetic
player branch, Umlauf and ZENIT adopt exact registry pins, retaining edition-owned
pause, restart and settings-dismissal behaviour. One-time defaults and imperative
renderer subscriptions retain their previous ownership. All source adoptions are
merged after applicable local/hosted checks; existing local work remains intact.

Shared hosted validation passes 563 unit tests, 16 hosting checks, 296 packed
browser cases with two existing skips, and 42 loader/controller cases. Registry
bytes and installed files match the retained CI artifacts. Gleislicht's hosted
code/build gate passes, while its normal live publication remains held by the
regional `zurich-city: insufficient rail geometry` check, also seen before this
change on 8 November. Source adoption and live served builds are distinct; see
[the dated evidence](evidence/media-query-alpha52.json).

`0.1.0-alpha.51` moves shared module analysis and workspace parser tooling to
exact Oxc 0.156.0. Published from `71a2e3b84095576e0129d6b4540c13e32572bcdf`
through [trusted run 42197273783](https://github.com/emmettl/motionstudies/actions/runs/42197273783);
see the [release and adoption record](OXC-PARSER-ALPHA-51.md).

`0.1.0-alpha.49` adds the optional `three/motion-lerp`, `three/motion-lerp-nodes`
and `three/debug-nodes` entry points. Verification passes 538 unit tests,
276 packed browser checks (2 skipped) and 40 loader checks. Native browser
verification additionally matches 12 point/line motion cases on each of legacy
WebGL, node WebGL 2 and native WebGPU. Schwall replaces its local node-debug
runtime with the published shared adapter. See [the contract](WEBGPU-SUPPORT.md).

`0.1.0-alpha.48` publishes optional edition GPU-debug entry points, lazy Spector capture and Fiber profiling. Natural rendering is preserved by default; continuous profiling is explicit. Gleislicht and KRAFT adopt the release, including the current raw atmosphere/weather renderers. The release passes 272 packed browser tests (2 skipped) and 40 loader tests. Registry archives and both pilots' lockfile hashes are verified against the CI artifacts; clean registry installs pass 32 pilot browser checks. See the [release record](EDITION-GPU-DEBUG.md).

`0.1.0-alpha.47` publishes the European area/border power evidence reader, coverage-aware integration and explicit offline column compiler. The lab adds integrated power/weather playback. See [KRAFT foundations](KRAFT-INFRASTRUCTURE.md) for the real dated release and validation; publication and archive equality are [registry-verified](evidence/kraft-alpha47.json).

`0.1.0-alpha.46` publishes the opt-in weather evidence contract, offline grid adapters, verified asset decoder and two-frame GPU playback. See [weather infrastructure](WEATHER-FIELDS.md) for semantics, consumer migrations and validation.

`0.1.0-alpha.45` adds optional source-hash and exact-import-count verification for audited local generated modules in the edition boundary checker. Static dependencies remain checked, computed imports remain rejected by default, and unused or stale approvals fail. Schwall uses this for its independently verified CPU-reference generator.

`0.1.0-alpha.44` publishes terrain grids, path sampling and visibility masks in core, bounded raster/grid and polygon preparation in data, and CPU/GPU terrain surfaces in three. Gleislicht adopts the extracted helpers; Schwall adopts GPU terrain displacement directly from its solver texture. The existing Gleislicht transfer-budget overage reproduces on alpha.43; the migration changes opening code by only 9 gzip bytes. See the [release evidence](evidence/terrain-alpha44.json).

`0.1.0-alpha.43` replaces Switzerland's renderer source rewrites with supported policies and extracts private label/selection layers. All four registry artifacts and eight clean edition installs are verified; see the [release record](RENDERER-POLICIES-ALPHA-43.md). The bounded transform-caching prototype is excluded.

`0.1.0-alpha.42` publishes the private rail/context extraction with unchanged public renderer API and behaviour. Seven network editions adopt it, with the NORIKAE main and player branches checked independently. See the [release and adoption record](RENDERER-ALPHA-42.md).

`0.1.0-alpha.41` publishes topology-preserving spatial morphs so Paris can remove its final renderer source transforms. See the [geometry policy record](PARIS-GEOMETRY-POLICY-ALPHA-41.md); all four registry artifacts and the Paris adoption passed verification.

`0.1.0-alpha.40` publishes supported border-opacity and weighted traffic-emphasis policies for Paris. See the [material policy record](PARIS-MATERIAL-POLICY-ALPHA-40.md); all four registry artifacts and the Paris adoption passed verification.

`0.1.0-alpha.39` publishes optional camera command, gesture and standard-frame hooks for Paris. See the [journey policy contract](CAMERA-JOURNEY-POLICY.md); all four registry artifacts and the Paris adoption passed verification.

`0.1.0-alpha.38` publishes the viewport adoption with the mutable camera target retained as a ref.

`0.1.0-alpha.37` publishes supported viewport inset and zoom policy for Paris; alpha.38 removes the new hook dependency warnings before Paris adoption. See the [policy contract](CAMERA-VIEWPORT-POLICY.md).

`0.1.0-alpha.36` publishes supported train-label density and sizing options for Paris. See the [policy contract](TRAIN-LABEL-POLICY.md) and [delivery record](PARIS-TRAIN-POLICY-ALPHA-36.md).

`0.1.0-alpha.35` publishes supported station-label and tap policies so Paris can remove its corresponding private-renderer transforms. See the [policy contract](STATION-LABEL-POLICY.md).

`0.1.0-alpha.34` publishes the private station-picking extraction, with unchanged public renderer API. See the [release and adoption record](RENDERER-ALPHA-34.md).

`0.1.0-alpha.33` adds the shared Node edition-boundary checker/import parser and the browser layout observer. Seven edition adoptions preserve their scan roots and additional-package rules; London and Switzerland use the observer while keeping local geometry policy. Publication uses the standard trusted workflow.

`0.1.0-alpha.32` recovers initial hover or keyboard focus when deferred button help mounts after the first interaction. Local / Express adopts it with delayed-module regressions.

`0.1.0-alpha.31` updates the rendering and development dependencies to the stable versions recorded in [the dependency refresh](DEPENDENCIES-ALPHA-31.md), with a coordinated edition rollout. It also publishes the already-merged feed-observer fix that uses manual redirect handling on Cloudflare Workers and rejects redirects without forwarding credentials.

`0.1.0-alpha.30` tightens `@motionstudies/data/release-files`: `readReleaseFile` now refuses any symbolic link below the release root, including one pointing to another file inside the release, so a described path always names the file written there. No other change.

`0.1.0-alpha.29` adds `@motionstudies/data/release` and `@motionstudies/data/release-files`, the shared verifier for recorder release handoffs, and an optional `sha256` on published-day list entries (see [the release contract](RELEASE-CONTRACT.md)). `@motionstudies/data/recorder-evidence` now verifies journals up to 256 MiB, so a national bus day's archive can pass, and reads files into buffers sized from the file rather than the limit. It also includes the feed observer change from #35. No renderer or opening-bundle change.

The source store includes compression at rest (`compression: 'gzip'`, `readObject`, `compactObjects`, `storedBytes` and `encoding` on records). These APIs are included in the current published release; the earlier note describing them as awaiting publication is obsolete.

`0.1.0-alpha.23` gives the shared timeline England’s broad visible rail and round handle, with a standalone `TimelineScrubber` export for plain playback bars. Both chart and plain controls share keyboard/touch behavior and completion of pointer drags outside the control. England adopts it for bus and power clocks.

`0.1.0-alpha.22` adds the opt-in shared activity timeline: framework-free geometry and missing-data semantics in `@motionstudies/core/timeline`, and `StudyTimeline` plus its stylesheet in `@motionstudies/web`. Bars and line views share the seek axis, keyboard/touch controls, explicit scales and overnight service times. LUFT is the first edition adopting it; GLEISLICHT provides the layout reference and remains on its existing pinned release. See [the timeline contract](STUDY-TIMELINE.md). It also exposes the renderer-independent `PausedVehicleFrame` through `@motionstudies/core/render-frame`, preserving the existing Three.js re-export for compatibility.

`0.1.0-alpha.21` adds the opt-in `@motionstudies/core/domain/power-day` contract, validated reader, interval lookup, declared-plan lookup and explicit-membership sums. It preserves energy versus power units, missingness, signed quantities, settlement runs and source linkage. The recorder writer and England reader are its first consumers; other editions need no adoption for this feature.

`0.1.0-alpha.20` makes two changes.

- **Boundary tube cap.** `NationalNetworkScene`'s cap rises from 920 to 8,192 segments, with the curve's arc-length sampling matched to the segment count, so a national coastline is drawn through every vertex instead of being smoothed. Gleislicht's outline moves from 920 to 926 segments. The built scene grows by 50 bytes raw and 19 bytes gzipped. This is on Gleislicht's opening path, which had about 0.2 KiB of CI headroom after alpha.18, so check its **Check mobile bundle budget** step on CI when adopting.
- **Self-hosted fonts.** A new opt-in `@motionstudies/web/fonts.css` export provides Inter and DM Mono, byte-identical to the files Google Fonts serves for the query editions use today, with their SIL Open Font License texts. It adds about 262 KB of WOFF2 files to the web package. Nothing reaches an edition's bundle until it replaces its Google Fonts `@import`. See [self-hosted typefaces](SELF-HOSTED-FONTS.md).

`0.1.0-alpha.19` adds `checkDayManifest` and `reconcileSlice` to `@motionstudies/core/domain/published-day`: the consistency gate a consumer applies before building a composition on a compiled national day. It also removes a literal NUL byte that the first version of `reconcileSlice` carried in its source. No renderer or opening-bundle change; the module is imported only by the lab.

`0.1.0-alpha.18` loads desktop button help lazily from `mountMotionStudy`, removing it from every edition's opening bundle. See [the deferred button help record](TOOLTIPS-ALPHA-18.md).

`0.1.0-alpha.17` gives every vehicle its own interpolation window and refreshes due journeys within an adaptive per-frame budget, caps trail history sampling under load and skips culling when the whole network is in view. See [the budgeted motion release record](MOTION-ALPHA-17.md).

`0.1.0-alpha.16` moves vehicle interpolation onto the GPU, rebuilds trails from sampled history, skips offscreen journeys and removes the trail backend extension. Edition pickers adopt `scenePickVertex`. See [the vehicle motion release record](MOTION-ALPHA-16.md).

`0.1.0-alpha.14` adds opt-in panel layout, control styling and compact airport cards. See [the shared styling contract](PANEL-LAYOUT.md) and [release and adoption record](PANEL-LAYOUT-ALPHA-14.md).

`0.1.0-alpha.13` published the [All Change foundations](ALLCHANGE-FOUNDATIONS.md): typed railway data tools, repeated timetable patterns and verified progressive loading, independent station-call sources, public renderer interfaces and observation-window compilation. Publication and edition adoption are recorded in [the alpha.13 release record](FOUNDATIONS-ALPHA-13.md).

`0.1.0-alpha.8` adds responsive bus and rail hero cards, dot-matrix and SBB layouts, and snapshot-based station departures. See [the release and adoption record](TRANSPORT-CARDS-ALPHA-8.md).

`0.1.0-alpha.7` adds optional live airport boards, the shared offline ADS-B compiler and airport-card refinements. It also updates compatible build and test dependencies. See [the release and adoption record](AIRPORTS-ALPHA-7.md).

`0.1.0-alpha.6` adds the shared Now clock, opt-in browser location and geographic location marker, with a synthetic Now specimen in the public widget lab. Eligibility belongs to each study: suitable representative data can convey the present without exact live positions. This release does not upgrade or enable Now in any edition.

Update all four `packages/*/package.json` versions and their internal dependency pins, plus the root and lab workspace dependency pins. Run `npm install --package-lock-only --ignore-scripts` to update the lockfile, commit, and let CI validate the release build. `npm run check:release` and `npm run release:dry-run` rehearse it locally without publishing. Dispatch `release.yml` on main with the committed version and mode **trusted**.

`0.1.0-alpha.2` adds shared desktop button help and was published through OIDC. All Change, Correspondances, Gleislicht and the private Local / Express proof consume its exact registry versions. Edition changes update their own manifests and lockfiles and run their own regression gates. No vendored candidates or shared workspaces remain in the edition repositories.

References: [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) and [npm provenance](https://docs.npmjs.com/generating-provenance-statements/).

`0.1.0-alpha.4` establishes selected-station and route-terminal label priority as shared renderer behaviour. Trusted publication and adoption in all six network-scene editions completed on 7 September 2026; see the [release record](RENDERER-ALPHA-4.md).

`0.1.0-alpha.9` upstreams shared renderer performance, indexed train positions and movement counters, and adds optional JSON asset loading, scalar transitions and the network chunk CLI. It follows the alpha.8 transport board release. Edition adoption must remove overlapping renderer transforms before upgrading; see [refactoring and adoption](REFACTORING-ALPHA-9.md).

`0.1.0-alpha.10` adds typed scene children, train and road resolvers, trail backend and camera lifecycles, Canvas scheduling, and hub flow policy. See [renderer extensions and edition migration](RENDERER-EXTENSIONS-ALPHA-10.md).

`0.1.0-alpha.12` adds vehicle hero cards and snapshot calling points alongside the shared ground-transport modules. See [release and edition adoption](VEHICLE-CARDS-ALPHA-12.md).

## Stable 1.0 migration

The 1.0 release is based on the complete alpha.52 source, preserving existing public subpaths. Upgrade runtime packages together and retain exact registry pins. Tooling has a separate release workflow and follows the runtime publication because its dependency is `@motionstudies/data@1.0.0`. Existing editions keep their current pins until explicitly adopted and verified.

The development target is Node 26 (`.nvmrc`) and npm 12.2.2. Node-only data and tooling require Node >=26. Browser consumers use React 19.3.1/Fiber 9.8.2 and Three.js 0.187.0; three's peer range follows that new minor. The source packages stay private. Stable tarballs publish to `latest`; `next` retains the prerelease channel.

Registry audit on 10 November 2026 selected Playwright 1.65.0, Node types 26.6.6, Three.js/types 0.187.0, Vite 8.3.7, React plugin 6.3.0, Vitest 5.1.0, Oxc parser 0.158.0, Oxlint 1.93.0 and fast-xml-parser 5.12.0. React, Fiber, TypeScript and Oxfmt were already current. Oxc Transform stays at 0.156.0 because React plugin 6.3.0 requires >=0.152.0 <0.157.0. npm 12 pack output is keyed by package name; pack readers accept both the old array and the new object shape.

On 25 December 2026 the workspace moved to React plugin 6.4.0, which accepts Oxc Transform below 0.165.0, and so to Oxc Transform 0.163.0, TypeScript 7.1.2, Vite 8.4.4, Vitest 5.1.2, Oxlint 1.98.0 and Playwright 1.66.1. The built packages are byte-identical, so no release was needed. The published dependencies (`oxc-parser`, `fflate`), Oxfmt and the adoption baseline in `packages/tooling/src/stack.mjs` stay unchanged until the next release.

Each runtime tarball now carries its own README rather than a copy of the combined contracts. Packed verification checks that identity and includes imports, declarations, source isolation and browser behaviour. Before publishing tooling, it can be checked against the tested runtime candidates with `npm run check:packed --workspace @motionstudies/tooling -- --runtime-tarballs /absolute/path/to/.package-dist/tarballs`.
