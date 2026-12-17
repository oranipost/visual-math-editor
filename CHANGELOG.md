# Changelog

This file records version changes. Builds before 0.6.2 were local MVP releases; 0.6.2 prepares the first public desktop beta. Publication status is shown on GitHub Releases. Neither a local package nor a public GitHub release implies Obsidian community-directory approval.

## 1.1.4 — 2026-12-17 · Desktop hotfix release

### What's Fixed in 1.1.4
- **Fix editor initialization failure in `1.1.3` (Issue #3)**: Guarded `MathfieldElement.inlineShortcuts`, `menuItems`, and `keybindings` access in `configureMathField` and all editor/graph/matrix/system/science `<math-field>` mounts so unmounted fields never throw MathLive's `"Mathfield not mounted"` error before DOM attachment. Fixes the `1.1.3` regression where opening the editor could abort mid-mount, leaving UI labels stuck in Simplified Chinese, `Visual only` mode chrome visible, the Save button unlabeled, and the subject tabs unmounted.
- **Strict unmounted-field regression tests**: Added tests enforcing real MathLive 0.111.1 mount-time throws on `inlineShortcuts`, `keybindings`, and `menuItems` across English `Visual only` editor startup, graph formula mounting, and deferred `'mount'` attachment.

## 1.1.3 — 2026-12-15 · Desktop release

### What's New in 1.1.3
- **Unified visual math typing & Matrix/System grid navigation**: Enabled `smartSuperscript` and shared offline `inlineShortcuts` uniformly across Matrix cells and Equation System rows (as well as safe `pi`, `theta`, `cdot`, and `abs` shortcuts in the 2D/Polar/3D graph formula bar). Expanded `EDITOR_INLINE_SHORTCUTS` with boundary-guarded math/physics shortcuts (`inf` → `\infty`, `vec`, `hat`, `bar`, `abs`, `partial`, `equiv`, `cdot`, `pm`, `approx`), and added `Shift+Enter` backward stepping plus boundary `move-out` arrow-key navigation across Matrix cells and Equation System rows.
- **Smart LaTeX / Hybrid source delimiter pairing**: Typing `{`, `(`, or `[` in the LaTeX / Hybrid source box now auto-closes matching delimiters (skipping escaped `\{` and word-adjacent edits), wraps active text selections, steps over matching closing delimiters, and deletes empty pairs cleanly on `Backspace` so Hybrid visual preview stays live without transient brace-mismatch flashes.
- **Desmos / GeoGebra-style graph keyboard, double-click, and hover coordinate feel**: Interactive 2D and 3D graph viewports are now keyboard-focusable with Obsidian-native `:focus-visible` rings, localized 6-language viewport labels, and reset shortcut tooltips (`Arrow` keys pan 2D charts by 10% or orbit 3D cameras by 15°, with `Shift` for 25%/5° steps; `+`/`=` and `-`/`_` zoom; `0`/`R` and double-clicking inside the plot frame reset the view), and 2D function, polar, and complex graphs display a crisp `tabular-nums` hover coordinate pill (`(x, y)` or `Re / Im`) beneath the preview.

## 1.1.2 — 2026-11-21 · Desktop release

### What's New in 1.1.2
- **Full Greek letters drawer (`αβ Greek letters`) & clean single-row symbol bar**: Added a collapsible **Greek letters** drawer right beside `Advanced math` in `.vme-secondary-tools` (integrated with single-drawer accordion toggling and `Escape` dismissal), organized into **Lowercase (`α–ω`, all 24 letters)**, **Common variants (`\varepsilon`, `\varphi`, `\vartheta`, `\varrho`, `\varsigma`, `\varkappa`)**, and **Uppercase (`\Gamma`–`\Omega`, all 11 standard TeX capitals)**, while trimming the persistent top symbol bar back to 12 core symbols so it stays cleanly on one line.
- **Periodic table chemical equation bar & cleaner workspace**: Selecting `Periodic table` (`elements`) now swaps the equation header toolbar from math `+ − =` to a dedicated **Chemical Equation Bar** (`+`, `→`, `⇌`, `Δ Heat`, `↑`, `↓`, `Subscript ₂`, `Charge ⁺`, `Charge ⁻`, `Valence n±`, `(s)`, `(l)`, `(g)`, `(aq)`). `Graph this equation` is automatically hidden on `Chemistry`, `Periodic table`, and `Units` tabs (and restored on `Math` and `Physics`), and redundant black host hover tooltips on element cells are suppressed so only the `.vme-element-details` card appears while retaining `aria-label` accessibility.
- **Smoother main visual math typing**: Enabled `smartSuperscript` and explicit local Greek, arrow, and inequality `inlineShortcuts` in the main `<math-field>` editor (100% offline and self-contained).
- **Apple Liquid Glass top chrome & Group 18 periodic table fit**: Upgraded the editor header bar (`.vme-heading` and capsule controls) and subject segmented track (`.vme-subject-tabs` / `.vme-subject-tab`) to translucent light/dark optical glass styling while keeping the equation canvas and graph views crisp; tightened the 18-column periodic table grid (`min-width: 646px`) so Group 18 fits cleanly inside the standard `760px` modal without right-edge clipping; and completed 6-language translations across `en`, `zh`, `es`, `ja`, `de`, and `fr`.

## 1.1.1 — 2026-11-20 · Desktop release

### What's New in 1.1.1
- **Composite 3D solids & new geometric primitives**: Added `hemisphere` and circular/polygonal `frustum` (`3–12` sides or circular) alongside a 100% offline **Composite 3D Solid** builder (`2–6` parts with per-part dimensions, XYZ offsets, `-180°–180°` rotations, `solid` / `translucent` / `wireframe` styles, 5-color palette, global faces/wireframe toggle, editable camera azimuth/elevation inputs, and 6 exam problem templates such as *Cube in sphere*, *Sphere in cone*, and *Cylinder + Cone*).
- **Desmos-style 2D visual graph formula bar**: Function (`y =`), polar (`r =`), and 3D surface (`z =`) plots now use an interactive 2D `<math-field>` with `smartSuperscript` enabled (typing `x^2+1` returns to the baseline automatically), compact example selector, and support for `\log_{b}(x)` change-of-base, odd/nth roots `\sqrt[n]{x}`, MathLive `\operatorname{arsinh|arcosh|artanh}` / `\exponentialE`, and unparenthesized unary trig/log forms (`\sin x`, `\sin^2 x`, `\ln x`).
- **One-click Copy Image (PNG) & cleaner graph layout**: Copy any editor preview or saved `vme-plot` block directly to the clipboard as a crisp 2× offline PNG image. Reordered the graph panel so the live preview and view toolbar sit directly below parameter inputs, and grouped saved-plot controls cleanly with `Save view` hidden until the view changes.
- **Editor mode display customization & persistent preferences**: Choose whether to show all modes (`Visual / LaTeX / Hybrid`, remembering the last active mode) or lock the editor to `Visual only`, `Hybrid only`, or `LaTeX only`, synchronized between the editor header and Obsidian's plugin settings tab, with a non-destructive session fallback for source-only formulas.
- **Matrix multi-cell TSV paste & 6 delimiter styles**: Paste multi-row/column cells copied from Excel, Numbers, Google Sheets, or Markdown tables into any matrix cell, and switch among parentheses, square brackets, braces, determinant bars, double bars, or bare `matrix`.
- **Expanded Greek symbols, 24 physics templates, `eV` energy units & 10-family periodic table**: Added `\gamma`, `\varepsilon`, `\lambda`, `\mu`, `\rho`, `\sigma`, `\varphi`, `\omega` and an inline Greek typing tip to Visual mode; expanded physics templates to 24 across mechanics, electromagnetism, thermodynamics, relativity, and quantum notation; added exact 2019 SI `eV`, `keV`, and `MeV` conversions (66 preset units across 11 categories); and refined all 118 elements into 10 standard chemical families with pinned clickable detail cards.
- **6-language interface & Obsidian host compatibility**: Added **Japanese (`ja`), German (`de`), and French (`fr`)** translations and READMEs alongside English, Simplified Chinese, and Spanish (including 6-language `EquationPicker` 3D geometry summaries and search). Fixed Reading View double-click equation editing on Obsidian's MathJax 4.1.3 renderer (which omits `<annotation encoding="application/x-tex">` by default) and hardened `<math-field>` custom-element coexistence when another plugin loads a compatible MathLive build.

## 1.1.0 — 2026-11-10 · Desktop release

### What's New in 1.1.0
- **Multi-line equations in one box (`↵ New line` / `Shift+Enter`)**: You can now add line breaks directly inside the visual equation box without leaving the current formula. Multi-line equations use `\displaylines{...}` (and preserve existing `aligned` / `gathered` / `cases` environments) so step-by-step derivations stay in a single block.
- **Cleaner layout & compact secondary bar**: Secondary math tools (`Trig & geometry`, `Sets & sequences`, `Matrix`, `System`, `Advanced math`, `Import`) now sit in a single-row pill bar that opens one drawer at a time instead of stacking multiple open panels.
- **Live preview as you type**: The Matrix builder (`1×1`–`6×6`), Equation System builder (`2–6` rows), and Single-Formula Import panel now update their math preview automatically while you type, without requiring a separate Preview click first.
- **Simpler trilingual copy & updated screenshots**: Trimmed repetitive helper text across English, Simplified Chinese, and Spanish. Updated the documentation with fresh `1.1.0` screenshots, the official website ([oranipost.github.io/visual-math](https://oranipost.github.io/visual-math/)), and the official YouTube channel ([@VisualMathForObsidian](https://www.youtube.com/@VisualMathForObsidian)).
- **Code & CSS cleanup**: Resolved the 15 non-blocking TypeScript and CSS lint warnings from the 1.0.0 community directory scan.

## 1.0.0 — 2026-10-31 · Desktop release

- Add a single-equation import review with exact original-input retention, conservative recognition of one complete outer math wrapper, separate candidate/preview, explicit apply/cancel and draft Undo/Redo. Invalid or unsupported input is not silently shortened or repaired; unknown-source preservation remains distinct from visual support.
- Separate the 8,192 UTF-16 code unit original-input limit from a 4,096 UTF-16 code unit visual-rendering budget. Longer valid formulas retain exact source and syntax validation, skip visual preview and require explicit source-only Apply/Save. Shortening to within the visual budget restores supported visual editing; no source is truncated and budget compliance does not guarantee responsiveness.
- Add a 1–6 row/column visual matrix editor and a 2–6 row single-column equation-system editor with automatic left brace, row/cell structure buttons, preview, whole insert/replace, cancellation and temporary drafts. Preserve note-write guards and structure/import/save locks.
- Add nine editable advanced-math templates and 19 set/sequence tools, plus trigonometric, similarity, congruence, angle, triangle and editable 90° notation. These format notation without solving, evaluating or inferring conditions.
- Add seven adjustable geometry models: sphere, cylinder, cone, regular pyramid, regular prism, cuboid and plane. Add three bounded spatial scenes: two planes, line–plane and sphere–plane, with supported intersection lines/circles or tangent points.
- Store geometry dimensions, face visibility, rotation and zoom in compatible `vme-plot` blocks; retain existing graph formats. New geometry blocks require this version to render. Views change only when explicitly saved.
- Extend English, Simplified Chinese and Spanish controls, validation and accessibility names. Retain temporary structure drafts through in-note viewport remounts and focus the editable row/cell when resuming a structure draft.
- Remove custom formula keyword creation/expansion to simplify note taking. Keep already inserted formulas and existing settings; old keyword data is unused and is not actively deleted. Draft Undo/Redo and temporary recovery remain, without a persistent formula library/history.

Requires Obsidian 1.14.4 or later in the desktop main window. Import budgets are not a guarantee of responsiveness for every complex expression. No general solver, matrix/set evaluation, arbitrary solid intersections, file/OCR/batch import or runtime network service is included. See [TEST-REPORT.md](TEST-REPORT.md) for exact checks, performance limits, untested platforms and separate release/review status.

## 0.8.2 — 2026-10-18 · Display metadata

- Use **Visual Math / Oliver** consistently for the installed plugin and public developer bylines. The About dialog reads the display name and author from the manifest.
- Preserve the stable `visual-math-editor` ID, saved notes, settings, legal copyright attribution and third-party notices.
- Community search uses a separately synchronized official index. A corrected manifest or community page does not prove that every app search cache has refreshed.

## 0.8.1 — 2026-10-18 · Desktop public beta

- Remove the unnecessary numeric type assertion in saved graph validation reported by the 0.8.0 community scan. Existing numeric and mode validation stays in place.
- Remove an unused equation-conversion import.
- Validate stored graph modes and calculus choices as strings before membership checks; reject malformed arrays/objects explicitly. Keep the manifest description within the official punctuation rules.
- Add a complete Spanish README and English / 简体中文 / Español documentation navigation. Include the Spanish document in both installation and source packages; correct the isolated packaging fixture and verify complete archived contents.
- Retain the 0.8 graph formats and offline polar/XYZ/calculus features. Exact automated, browser, native and hosted-release observations are in [TEST-REPORT.md](TEST-REPORT.md).

## 0.8.0 — 2026-10-18 · Desktop public beta

Adds polar plots, numerical calculus, XYZ wireframes and faster graph input. Local checks passed: **194 automated tests and 368 browser component checks**. Native 0.8.0 insertion/save/reopen remains unverified; GitHub publication and community review are separate. Actual checks are recorded in [TEST-REPORT.md](TEST-REPORT.md).

- Add polar `r=f(theta)` graphs with a polar grid, equal X/Y units, signed radii and a bounded θ range. Example: `r=2*sin(3*theta)` over 0–2π; the maximum parameter span is 100π radians.
- Add first/second numerical derivative curves and signed definite-integral estimates with interval shading to the function graph's calculus selector. Example: `y=x^2`, integral bounds 0–1. Finite continuous intervals with increasing bounds only; improper integrals and reversed bounds are unsupported. This is numerical differentiation/quadrature, not symbolic algebra.
- Add explicit XYZ wireframes `z=f(x,y)`, such as `z=(x^2-y^2)/10`, with drag rotation, zoom, editable X/Y/Z ranges and persisted camera angles. Use at most a 28 × 28 base mesh with bounded refinement; costly formulas can use a coarser mesh. Each axis is scaled independently to the viewing box.
- Add caret/selection-aware common-symbol insertion, separate full-expression examples, and inverse/hyperbolic/reciprocal trigonometric functions. Keep radians and safe bounded parsing without JavaScript evaluation.
- Recognize supported `y=`, `r=` and `z=` formulas directly beneath the equation editor. Persist mode-specific graph settings for reopening; saved equations and graphs remain independent blocks after insertion.
- Preserve continuous 3D drag/pinch gestures across preview refreshes and cancel queued gestures on explicit reset.
- Extend English, Simplified Chinese and Spanish controls, errors and scoped graph captions for these additions; supported language selection and offline behavior are unchanged.

General implicit/parametric plotting, a general solver, multiple function overlays and symbolic calculus remain outside scope. Numerical sampling may miss fine features, and a numerical error estimate is not a convergence proof. Background: NIST DLMF [§3.4 Differentiation](https://dlmf.nist.gov/3.4) and [§3.5 Quadrature](https://dlmf.nist.gov/3.5).

## 0.7.0 — 2026-10-18

- Rename the display name to **Visual Math**, retaining `visual-math-editor` as the plugin ID, installation folder and repository so existing settings and saved content remain compatible.
- Add **Graph this equation** below the math editor. Supported single-variable formulas feed the preview directly, changes invalidate stale curves, and **Insert equation and graph** validates and saves both together. Advanced function and complex-plane tools remain available.
- Add a bundled Spanish interface, Spanish element-name search and scoped graph accessibility translations alongside English and Simplified Chinese.
- Add local formula keywords: save a completed equation, insert it from a list or type its keyword in the Visual/Hybrid math field. Protect built-in shortcuts, invalid templates and concurrent settings changes.
- Clarify math, chemistry, physics and quick note-taking capabilities in the descriptions and add real 0.7 Obsidian screenshots.
- Apply **GPL version 3 only with the narrow Obsidian linking exception** to new original code and this release as a whole. Commercial use is allowed under GPL; covered derivative code cannot be distributed closed-source. Earlier MIT grants and unchanged third-party licenses remain valid. The source ZIP includes exact upstream preferred-source archives, checksums and build instructions.
- Include an **About and license** command and retain complete required notices in the three-file community distribution as well as the manual ZIP.

The live connection between a formula and its graph operates inside the current editor. Saved formula and graph blocks remain separate; regenerate or edit the graph after later formula changes. Native checks cover macOS and Obsidian 1.14.4, not every desktop platform. Exact automated, browser, native and hosted-release observations are in [TEST-REPORT.md](TEST-REPORT.md).

## 0.6.5 — 2026-10-18

- Localize the inline-editor accessibility label and equation hover-to-edit hint instead of displaying fixed Chinese text in the English interface.
- Refresh the inline label and dialog title when the editor's supported interface language changes, while retaining the current formula draft.
- Keep English/Simplified Chinese scope, offline operation and existing equation storage unchanged.

Local validation passed: 159 automated tests, type checking, the production build, packaging, 295 browser checks and the focused native label-switching check. Hosted release/provenance verification and the independent community-directory review remain separate; see [TEST-REPORT.md](TEST-REPORT.md) for actual status.

## 0.6.4 — 2026-10-18

- Use Obsidian's DOM creation helpers where available, with a fallback for the standalone browser preview and the registered MathLive custom element.
- Scope MathLive preview styling through plugin classes and preserve hidden controls and reduced-motion behavior without CSS `!important` overrides.
- Localize command names and the interface-language accessibility label to the selected supported language.
- Provide signed GitHub build provenance for the three runtime files and manual-download assets, with a pinned official action and an exact-tag workflow guard. The hosted release workflow succeeded and all six downloaded assets' provenance was verified against the exact source commit, tag and signing workflow; see [TEST-REPORT.md](TEST-REPORT.md).
- Stop duplicating standalone license attachments in new releases; complete notices remain embedded in the runtime files and included in both ZIPs. Keep manual installation/source downloads and checksums available.
- Preserve user-initiated equation cut/copy/paste and the documented absence of background clipboard monitoring; no clipboard feature is removed and no new MathLive compatibility patch is added.

Version 0.6.4 was published as the latest ordinary GitHub Release at its recorded check. Its own community-directory review is **Completed** and the public scorecard shows **Review Passed**, with no Error or Warning entries; only recommendations for clipboard access and optional manual-download assets remain. The completed 0.6.3 review remains historical evidence for that earlier version. Directory review does not establish native catalog availability or coverage on untested platforms. Actual tests and remaining limits are recorded separately in [TEST-REPORT.md](TEST-REPORT.md).

## 0.6.3 — 2026-10-18

- Included complete project/dependency notices in the JavaScript runtime and the font license in the stylesheet, so community installation of the three plugin files retains required redistribution notices.
- Added developer contact links, the public support email, and bilingual update instructions for community and manual installations.
- Kept the supported interface languages at English and Simplified Chinese, with English fallback for other Obsidian languages.

## 0.6.2 — 2026-10-18

- Clarified that localhost preview instructions are for developers only and refreshed public documentation and download archives.

- Prepared the first public desktop beta with English and Chinese documentation, installation/update/removal instructions, and real Obsidian test-vault screenshots. Release title/notes identify the MVP as Public beta; the manual draft workflow prepares an ordinary release rather than setting the GitHub pre-release flag.
- Imported generated SVG through a parsed document instead of HTML injection.
- Removed the default global hotkey; assign an optional shortcut in Obsidian Settings → Hotkeys. The ∑ entry and editor Ctrl+Enter remain available.
- Set the minimum Obsidian version to the actually tested desktop version, 1.14.4, and added maintainer metadata.
- Applied the official source-lint fixes; the final local scan reports 0 errors and 17 reviewed warnings, with manifest validation at 0 errors and 0 warnings. Type checking, 155 logic tests and the production build pass.

## 0.6.1 — 2026-10-18

- Added debounced graph previews and explicit direct insertion/saving from the latest input, without a mandatory Preview click.
- Fixed modified Enter being intercepted by function/range inputs; graph save shortcuts now reach the editor.
- Replaced graph controls with consistent original SVG icons beside visible text labels.
- Fixed language changes on saved graph controls/status without replacing the SVG or losing the temporary view; Follow Obsidian uses its public locale API when available.
- Added English documentation and a source-backed language support/contribution guide.

- GitHub preparation: read-only pull-request CI, reviewable build archives, a manually triggered draft-release workflow, issue and pull-request templates, contribution guidance, version metadata checks and source-package exclusions.

## 0.6.0 — 2026-10-18

- Added a Re/Im complex plane with one explicit rectangular complex number per line, point labels and a complete coordinate list.
- Added equal units on the real and imaginary axes, fit-all-points, panning, anchored zooming and reset controls.
- Added temporary navigation for saved graphs and explicit **Save view** persistence, with guarded one-step note writes and native Undo.
- Preserved separate function/complex drafts and compatibility with existing function graph blocks.

## 0.5.0 — 2026-10-18

- Added offline function plotting and editable `vme-plot` Markdown blocks.
- Separated larger X/Y axis titles from numeric ticks.
- Added bounded parsing, discontinuity handling and supported LaTeX-to-function conversion.

## Earlier local MVP builds

- Introduced Visual, LaTeX and Hybrid editing, inline insertion/reopening, chemistry and physical notation, nonblocking reaction balancing, unit conversion and the element table.
- Added English, Simplified Chinese and system-language selection, bundled fonts, offline operation and guarded note writes.

Exact tested environments and limitations are recorded in [TEST-REPORT.md](TEST-REPORT.md).
