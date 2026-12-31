<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:auto-skills -->

## Default Auto-Skills

- **Ponytail (`full`, default):** Automatically load and follow `C:\Users\singgih naufal\.agents\skills\ponytail\SKILL.md` on every coding, fixing, refactoring, reviewing, or dependency task unless the user says `stop ponytail`, `normal mode`, or switches level (`/ponytail lite|full|ultra`).
- **Antislop (`during`, global preference):** Automatically load and follow `C:\Users\singgih naufal\.agents\skills\antislop\SKILL.md` and matching sub-skills (`antislop-ui`, `antislop-copywriting`, `antislop-human`, `antislop-layoutmobile`, `antislop-code`, `antislop-pixel`) whenever a task generates, edits, or reviews UI, web pages, user-facing copy, or code comments. Skip `antislop` for pure backend, data, infrastructure, or test-only tasks without UI/copy/comment surfaces.

<!-- END:auto-skills -->
