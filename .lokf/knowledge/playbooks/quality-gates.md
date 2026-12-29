---
type: Playbook
id: https://w3id.org/ktl/registrar/knowledge/playbooks/quality-gates
title: Quality Gates
description: "The lint-and-docs.yaml workflow: ShellCheck, actionlint with a check that every action is pinned to a commit, markdownlint, a link check and codespell, on pushes to main, every pull request and a weekly schedule; plus the markdownlint rule overrides and the Dependabot updates that keep the pins current."
resource: .github/workflows/lint-and-docs.yaml
dependsOn:
  - https://w3id.org/ktl/registrar/knowledge/references/obsidian-plugin-guidelines
generated:
  by: process:ktl-librarian
  at: "2026-12-29T13:44:21Z"
verified:
  - by: process:ktl-librarian
    at: "2026-11-09T13:38:39Z"
status: draft
sources:
  - resource: .github/workflows/lint-and-docs.yaml
  - resource: .markdownlint-cli2.jsonc
  - resource: .github/dependabot.yml
---

# Overview

`.github/workflows/lint-and-docs.yaml` ("Lint & docs") runs static checks on the shell, the workflows and the prose this repository publishes. It never touches the Node build (`build.yml`) or the LOKF bundle's own semantics (`knowledge-registrar.yaml`). Its header describes it as the CI hardening of knowledge-trust-ladder's `validate.yml`, carried over to this repository.

It runs on a push to `main`, on every pull request against any branch, on a Monday 06:00 UTC schedule to catch link rot without a pull request, and on demand. `push` is scoped to `main` so that a push and a pull request do not run the workflow twice for the same commit. The workflow sets `permissions: {}`, each job asks for `contents: read`, and a `concurrency` group cancels a superseded run on the same ref. Each job starts with `step-security/harden-runner` in audit mode and `actions/checkout` with `persist-credentials: false`.

# The three jobs

- `lint-scripts` runs the runner image's own `shellcheck` (no third-party action) over every tracked `.sh`, `.bash`, `.ksh` or `.shlib` file, and over any extension-less tracked executable whose first line names a shell.

- `lint-workflows` runs `actionlint` over the workflows, with `-ignore copilot-requests` because actionlint 1.7.12 predates the `copilot-requests` scope that `knowledge-librarian.yaml` requests. A second step fails the job when any `uses:` line is not pinned to a 40-character commit SHA or an image digest, since actionlint checks syntax and not pinning.

- `validate-markdown` runs `markdownlint-cli2` with `.markdownlint-cli2.jsonc`, then `lychee` link checking twice, a minute apart, so one timeout or `429` does not fail the job; a link that still fails both passes only fails the job when it is not a `raw.githubusercontent.com` `503`, which becomes a warning instead. Last it runs `codespell`, over every `**/*.md` file.

# Markdown rules

`.markdownlint-cli2.jsonc` disables six rules for reasons specific to this repository's content:

- `MD013`: prose is kept unwrapped.
- `MD025`: a concept's frontmatter `title:` reads as an implicit H1.
- `MD028`: adjacent `>` callouts are meant to be separate blockquotes.
- `MD033`: angle-bracket placeholders are template tokens, not HTML.
- `MD041`: an insertable template fragment starts mid-document.
- `MD060`: the GFM table convention pairs a padded header with a bare separator row.

`MD024` is scoped to `siblings_only`, so `CHANGELOG.md`'s repeated Keep a Changelog headings pass while a real duplicate under the same parent still fails. The config ignores virtualenvs, `node_modules`, the run-time skill folders `.agents/` and `.claude/`, and the `knowledge_bundle` link, whose files are linted at their real path. It also ignores the folders the knowledge website's build writes (`website/dist/`, `website/generated/`, `website/resources/` and `website/.venv/`), because the files they come from are linted where they are.

# Dependabot

`.github/dependabot.yml` opens weekly updates for three ecosystems, plus a fourth, monthly update for the release job's own npm tooling under `.release/`. `github-actions` bumps the pinned SHAs in every workflow, grouped into one pull request so CodeQL's actions move together, since actionlint catches syntax drift and not staleness. `npm` groups the plugin's devDependencies into one pull request, because none of them is bundled into `main.js`, and holds back major bumps of `typescript`, `eslint` and `@eslint/js`. `uv` updates the `.lokf/` sidecar's `lokf` toolkit separately, because a major bump there can need concept frontmatter changes, and this block now ignores the `ktl` pin, which moves only through `knowledge-sync.yaml`'s own pull request. The fourth, `release-tools`, updates `.release/package-lock.json`, kept outside `.github/` so Dependabot's main run touches only workflows.
