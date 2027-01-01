---
type: Playbook
id: https://w3id.org/ktl/registrar/knowledge/playbooks/contributing
title: Contributing
description: "How to set up KTL Registrar for development, how src/ splits into pure and Obsidian-bound modules, and the checklist before a pull request: npm run check, the changelog entry, a releasing pull request title, and the skills pin, which knowledge-sync.yaml and knowledge-sync.sh move with every template the release's knowledge-sync.manifest lists."
resource: CONTRIBUTING.md
generated:
  by: process:ktl-librarian
  at: "2026-12-29T13:44:21Z"
verified:
  - by: process:ktl-librarian
    at: "2026-11-09T13:38:39Z"
sources:
  - resource: CONTRIBUTING.md
  - resource: scripts/smoke-test.ts
  - resource: eslint.config.mts
  - resource: .github/workflows/build.yml
  - resource: .lokf/scripts/knowledge-sync.sh
    title: what a sync reads, copies, adds and moves
  - resource: .github/workflows/knowledge-sync.yaml
    title: the weekly pull request and the workflow changes it holds back
  - resource: package.json
    title: the npm scripts the checklist runs and names
status: draft
references:
  - https://w3id.org/ktl/registrar/knowledge/policies/code-of-conduct
  - https://w3id.org/ktl/registrar/knowledge/policies/ai-covenant
relatedTo:
  - https://w3id.org/ktl/registrar/knowledge/playbooks/quality-gates
  - https://w3id.org/ktl/registrar/knowledge/playbooks/releasing
  - https://w3id.org/ktl/registrar/knowledge/references/obsidian-plugin-guidelines
---

# Overview

`CONTRIBUTING.md` is a checklist, not a design log: each rule is a line or two that links to where its reasoning lives. `npm run check` holds the file to a 1000-word budget, and `SECURITY.md` to a 900-word budget, through a check in `scripts/smoke-test.ts`.

# Development setup

Node 20 or later is required, and CI builds on 20, 22 and 24. A contributor clones the repository, runs `npm install`, and runs `npm run dev` for esbuild watch mode, which rebuilds `src/main.ts` into `main.js`.

`main.js` is generated and git-ignored, so a fresh clone has none, and Obsidian reports "Failed to load plugin" until the plugin is built. To test in a real vault, clone into `<your-vault>/.obsidian/plugins/ktl-registrar/`, or copy `main.js`, `manifest.json` and `styles.css` there, then reload Obsidian.

`overrides` in `package.json` points `@codemirror/state` and `@codemirror/view` at this project's own spec (`$@codemirror/state`), because `obsidian` peer-depends on exact versions of both that no bump can satisfy. Keep that reference form, since a pinned range there drifts from the dependency it overrides.

This repository's own `.lokf/` bundle is maintained with knowledge-trust-ladder, which nothing in the plugin depends on. CI installs the librarian at run time from the `ktl` package that `.lokf/pyproject.toml` pins; to edit the bundle locally, install `ktl-librarian` and `ktl-curator` with `uvx ktl skills install`. Skills are never committed: `.agents/`, `.claude/` and `skills-lock.json` are git-ignored.

# Layout

`src/` splits in two. The pure modules take already-parsed frontmatter and pull in nothing at run time, neither Obsidian nor a YAML library, so `npm run smoke-test` runs them under plain Node: `validator.ts`, `locator.ts`, `vocab.ts`, `graph.ts`, `fixes.ts`, `propose.ts`, `report-filter.ts`, `suggest-context.ts`, `affordances.ts` and `fields.ts`. The suite checks that `CONTRIBUTING.md` names exactly the modules it imports. Everything else (`main.ts`, the report view, the settings tab, the modals) needs a real Obsidian `App`, has no automated test, and is checked by hand in a vault. That boundary is why logic worth testing moves out of `main.ts` rather than being tested through it.

# Before opening a pull request

- Run `npm run check`: build, lint and smoke test, the same three steps `build.yml` runs. Lint is `eslint-plugin-obsidianmd`, so fix the code rather than widening the exceptions in `eslint.config.mts`.

- Check anything that needs the Obsidian `App` by hand in a real vault.

- Keep `validator.ts` to shape only: the OKF base layer (`okf/*`, behind `checkOkfBaseLayer`) and the LOKF semantic layer (`lokf/*`), never the credibility of a §5 field, a trust-tier verdict or runtime attestation.
- Register an event with `registerEvent` so it unloads; lint holds the rest of the house style, such as `createEl` over `innerHTML`, styling in `styles.css`, and a declarative settings tab.

- Make a link into a sibling repository resolve on that repository's `main` first, since the link check follows it.

- `lychee.toml`'s exclusions are only for a link permanently outside the project's control, never a substitute for landing the upstream content first.

- Add a line or two under `## [Unreleased]` in `CHANGELOG.md` when the change alters plugin behaviour. The release pipeline refuses an empty section.

- Regenerate `src/lokf-vocab.json` with `npm run build-vocab` only when bumping the sidecar's pinned `lokf`. It is built from the schema that `lokf` includes (`.lokf/uv.lock`, which needs `uv`) and kept identical to KTL Curator's.

- The ktl pin and the sidecar copies move together: each day `knowledge-sync.yaml` opens one pull request that moves the `ktl==` pin in `.lokf/pyproject.toml` to the newest release and copies every template that release lists over the copy here. To move sooner, run `.lokf/scripts/knowledge-sync.sh --pr <tag>`. Never move the pin alone: the install step installs nothing when the two disagree.

- Give the pull request title a releasing type (`feat:`, `fix:`, `security:`) when the commits would release, because a squash merge takes its subject from the title and the `plan` job refuses a mismatch.

- Keep each pull request focused, and say what changed and why; the pull request template's checklist is the short form of this list.

Dependabot bumps the pinned action SHAs and the npm devDependencies, and skips major bumps of `typescript`, `eslint` and `@eslint/js` until `eslint-plugin-obsidianmd` supports them.

# What a pin move copies

`.lokf/scripts/knowledge-sync.sh` makes the copies, whether `knowledge-sync.yaml` or a person runs it:

- It reads `knowledge-sync.manifest` out of the release tag, never from a working tree, so the release itself lists the templates.
- It copies each listed template that this repository already carries over its copy. It adds a missing one only when ktl-sidecar installs that template on every host, or when a file here needs it.
- Because `website/site.toml` is here, it also copies the ktl-website templates over `website/` and `.github/workflows/knowledge-website.yaml`, and adds a site template that is missing. It leaves out `site.toml`, `README.md` and `assets/css/custom.css`, which this repository owns.
- It moves the `ktl==` pin in `.lokf/pyproject.toml` to the tag's version, and writes the changelog entry under `## [Unreleased]` and `### Changed`.

The daily pull request changes no workflow but the pin. The workflow holds any other workflow change back, attached to the run for a person to apply by hand; there is no automatic second-commit path.

# Releasing

`CONTRIBUTING.md` summarises the release flow and links to knowledge-trust-ladder's [docs/releasing.md](https://w3id.org/ktl/docs/releasing/) for the whole pipeline. [Releasing](releasing.md) describes it from this repository's workflows.

## Open questions

- 2026-12-07, process:ktl-librarian: CONTRIBUTING.md's own pin-move bullet still says the sync pull request is weekly, but `.github/workflows/knowledge-sync.yaml`'s cron now runs each day (`10 4 * * *`, changed so a release reaches this host within a day); CONTRIBUTING.md wants fixing to match.
- 2026-12-07, process:ktl-librarian: SECURITY.md's `knowledge-sync.yaml` surface-table row still names a `push-workflows` job holding `KNOWLEDGE_SYNC_TOKEN` and a `knowledge-sync-review` reviewer gate; the workflow has neither any more, now that held workflow changes are just an artifact attached to the run for a person to apply by hand. SECURITY.md wants updating to match.
