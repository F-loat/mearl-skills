# AGENTS.md

This file provides guidance to AI coding agents working in this repository.

## Development Commands

Use Node.js >= 20.18.0, as declared in root `package.json`. This repository uses native ESM (`"type": "module"`) and Node's built-in test runner with no build step.

```bash
# Run all unit tests
npm test

# Run a single test file
node --test test/ytdlp.test.mjs

# Register or rebind a local Skill plugin into Mearl
npx @mearl/setup plugin "$PWD/skills/<skill>"
```

### Refreshing Toolbox Plugins

Toolbox assets are bundled into an immutable snapshot when a plugin is registered. Opening the toolbox checks the registered entry metadata; opening or refreshing a tool checks its bundled resources. Refresh or reopen the tool in Mearl after editing `skills/<skill>/assets/toolbox/**` or exported `toolbox` metadata.

Re-run `npx @mearl/setup plugin "$PWD/skills/<skill>"` when adding a new Skill, rebinding its source path, or changing exported metadata inside an imported module.

## Repository Map & Boundaries

| Path | Responsibility |
| --- | --- |
| `skills/<skill>/SKILL.md` | Skill frontmatter, install metadata, and agent usage instructions |
| `skills/<skill>/scripts/` | Node plugin entry (`main.mjs`) and supporting runtime modules |
| `skills/<skill>/assets/toolbox/` | Sandboxed toolbox UI (`index.html`, `app.js`, `style.css`) |
| `scripts/` | Repository release and publishing scripts (`publish-skillhub.mjs`, `publish-clawhub.mjs`) |
| `.github/workflows/` | CI test workflow and SkillHub / ClawHub publishing workflows |
| `test/*.test.mjs` | Unit tests kept outside installable Skill directories |
| `docs/` | Repository documentation assets and screenshots |

- Keep each Skill under `skills/<skill>/` self-contained and suitable for direct GitHub installation (`npx @mearl/setup plugin install F-loat/mearl-skills --skill <skill>`).
- Do not depend on files in sibling checkouts, private endpoints, or committed credentials. Use neutral example URLs and fictional identifiers in docs, tests, and fixtures.
- Fix defects at their source in the code or configuration that owns the behavior. Repair the faulty path and remove superseded logic instead of layering workarounds.
- When removing a feature or setting, delete its implementation, UI controls, docs, and dedicated tests together. Retain compatibility handling only when a supported workflow requires it.
- Keep the common path simple. Add special-case handling only when a concrete supported requirement justifies the complexity.

## Skill Toolbox UI

- Standalone Skill tools use bundled HTML/CSS/JS with `window.mearl.ready()`, `window.mearl.ui` (Preact + `htm`), and the host's `--mearl-*` CSS variables.
- Use semantic surface, text, border, and status tokens so light and dark themes work automatically. Reserve explicit colors for brand or status semantics.
- Inherit the host root font size. Normally use `0.75rem` body text, `0.875rem` section headings, 28–32 px controls, 4–6 px radii, and 8–12 px spacing.
- Prefer monochrome inline SVG icons using `currentColor`. Follow Mearl's `toolbox.icon` contract.
- Keep drafts, selections, previews, and UI-only state in browser memory. Sandbox pages use host-provided capabilities (`window.mearl.invoke`) rather than direct browser storage access. Use Node storage (`~/.mearl/plugins/<name>/`) only for concrete persistence needs (settings, history, managed binaries) with atomic writes and explicit cleanup.
- Design for both Popup and standalone iframe sizes, including the host header: 12 px outer padding, 8–12 px gaps, no repeated host title, flexible scrolling content, and clear loading, error, and success states.
- Actual UI changes require visual verification in both Popup and standalone sizes across light and dark themes; unit tests alone do not validate appearance.

## Platform & Runtime Constraints

- Mearl's `get_cookie` intentionally blocks `HttpOnly` cookies as a security boundary. Do not design plugin workflows that assume access to `HttpOnly` browser cookies.
- On macOS, `yt-dlp --cookies-from-browser` is unreliable due to TCC permissions, Keychain prompts, and non-standard browser profiles (such as Ego Lite). Do not enable `--cookies-from-browser` by default; prefer anonymous extraction first, then active-page extraction fallback when the video is open in the current tab.

## Internationalization & Documentation

- Maintain root documentation in both Simplified Chinese (`README.md`, default) and English (`README.en.md`), with a `简体中文 | English` switch immediately below the title. Keep both versions technically equivalent when changing commands, behavior, or supported Skills.
- Write current contracts and behavior directly; avoid migration diaries or historical comparisons.
- Keep Skill `SKILL.md` concise and aligned with actual CLI commands and payload fields.
- Toolbox UI reads `ctx.locale` from `window.mearl.ready()` (and `window.mearl.onContextChange`) and maintains matching `zh` / `en` copy dictionaries.

## Code Style & Comments

- Use clean modern ESM (`const`, destructuring, `node:` built-in imports, zero unnecessary external runtime dependencies).
- Comments should describe the current implementation and enduring rationale, constraints, or failure modes—never change narration such as "改为…", "不再…", or old/new comparisons.

## Testing

- Place unit tests in `test/*.test.mjs`, outside `skills/<skill>/`.
- Isolate any filesystem state in tests using temporary directories (for example `MEARL_VIDEO_DATA_DIR`) and clean them up in `finally`.
- Cover behavior, branching, input validation, and meaningful regression risks. Remove obsolete tests rather than asserting that removed features no longer exist.
- Run `npm test` (and real-entry smoke verification when applicable) after implementation changes. Documentation-only changes only need path/command verification and `git diff --check`.

## Agent Delivery

- Users install Skills directly from `main` on GitHub without a separate npm release.
- Define concrete acceptance criteria, reproduce reported bugs when possible, verify fixes through their real entry point, and run `npm test`.
- Before committing substantive code or UI changes, review correctness, regressions, boundaries, and (for UI changes) rendered appearance across sizes and themes.
- Commit reviewed work directly on `main` (when permitted) using concise English Conventional Commit messages (for example, `fix(video): ...`, `feat(video): ...`, `docs: ...`). Preserve unrelated edits and never rewrite shared history.
