---
type: Playbook
id: https://w3id.org/ktl/registrar/knowledge/playbooks/scheduled-librarian
title: Scheduled Librarian
description: "The knowledge-librarian.yaml workflow: six jobs split by privilege, so the agent proposes bundle changes as a patch under a read-only token, a separate read-only job applies and validates that patch on a runner the agent never shared, a job that runs no agent pushes the branch and opens the review pull request, and two more read-only and single-purpose jobs write and commit a run record to its own branch; how it is switched on, when a scheduled week runs no agent, and the checks apply and publish make."
resource: .github/workflows/knowledge-librarian.yaml
dependsOn:
  - https://w3id.org/ktl/registrar/knowledge/references/lokf-toolkit
relatedTo:
  - https://w3id.org/ktl/registrar/knowledge/playbooks/knowledge-registrar-gate
generated:
  by: process:ktl-librarian
  at: "2026-12-29T13:44:21Z"
status: draft
verified:
  - by: process:ktl-librarian
    at: "2026-11-09T13:38:39Z"
sources:
  - resource: .github/workflows/knowledge-librarian.yaml
  - resource: .lokf/scripts/knowledge-librarian.sh
  - resource: SECURITY.md
  - resource: AI_COVENANT.md
---

# Overview

`.github/workflows/knowledge-librarian.yaml` runs the `ktl-librarian` skill on a schedule (Mondays 05:00 UTC) and on demand, to keep `.lokf/knowledge/` in step with the repository. It opens a review pull request with whatever changed. It never pushes to the default branch and never auto-merges, opens no pull request when nothing changed, and is inert until the `KNOWLEDGE_LIBRARIAN_ENABLED` repository variable is `true`. It is a copy of the `ktl-sidecar` template. The skill itself is installed fresh on every run, with `ktl skills install --dest .agents/skills --skill ktl-librarian`, from the `ktl` package that `.lokf/pyproject.toml` pins and `.lokf/uv.lock` holds by hash; the install step fails the run when the pin is missing or the lock holds no `ktl` command.

# Six jobs, split by privilege

- `earlier` reads the pull requests this workflow opened before, under a token that can read pull requests and nothing else, and runs no agent. A scheduled run opens no second pull request while one is still open, and does not propose again what a person declined by closing one without merging, until the source moves or a reader asks again. A run a person starts does neither.

- `refresh` runs the agent, which is third-party code, under `contents: read` with `persist-credentials: false`, so no git credential is on disk while it runs. The agent writes one file, `.lokf/patch.yaml`, and the job hands on that file as the agent wrote it, and nothing made from it, as the `librarian-patch-file` artifact.

- `apply`, on a runner the agent never shared, applies that file fresh with the default branch's own pen and toolkit, runs `lokf validate --check-refs` and `knowledge-conventions.sh --strict`, and packages the resulting bundle diff as the `librarian-bundle-patch` artifact for `publish`.

- `publish` runs no agent code and is the only job that opens the pull request, holding `pull-requests: write`. It applies that patch to a clean checkout of its own, pushes the branch and opens the pull request.

- `record` reads the other four jobs' own outputs (whether the agent ran, what it found, what each check decided, the pull request `publish` opened) and writes one run record for this run under `.lokf/runs/`, with a read-only token and no agent.

- `keep` holds `contents: write`, scoped to committing that one run record, under the name `knowledge-runs.py` gives it, to the `knowledge-run-records` branch alone; it checks out nothing, runs no repository code, and never touches the default branch or `.lokf/knowledge/`.

# When the agent runs

The workflow reads `AGENT_CLI` from a repository variable or, as a fallback, a secret. `AGENT_PROMPT_FLAG`, `AGENT_API_KEY_ENV`, `AGENT_USE_JOB_TOKEN` and the `AGENT_API_KEY` secret say how the prompt and the agent's credential reach it, and `KNOWLEDGE_RETRIEVAL` turns on an optional retrieval score. A scheduled week skips the agent when `knowledge-report.sh` finds nothing waiting: no moved source, no note a person left since the librarian last looked, no concept without a stamp and no reader feedback. A scheduled run in a month's first seven days, and a run a person starts, always go ahead.

# Checks on the agent's write scope

`.lokf/scripts/knowledge-librarian.sh` is the fixed wrapper the `refresh` job runs, never a variable's content as a shell command. It splits `AGENT_CLI` into an argument array with `read -r -a`, so shell metacharacters in it are inert. Before the agent runs, it copies the pen and the provenance gate (`knowledge-apply.sh`, `knowledge-apply.py`, `knowledge-provenance.sh`) out of `HEAD` and keeps their digests in memory, so a script the agent rewrote cannot check its own work; it also records `HEAD` and every file's skip-worktree or assume-unchanged flag, and refuses a run that moved either. The agent call and the post-run check that it wrote nothing but `.lokf/patch.yaml` live inside `main()`, which the script calls only from its last line. The wrapper snapshots `.git/config`, `.git/hooks` and `.git/info` before the agent runs and restores all three from an EXIT trap, so a changed `core.fsmonitor` or `core.hooksPath`, or a rule added to `.git/info/exclude` to hide a write, cannot defeat a later check.

While the agent runs, the wrapper exports `KNOWLEDGE_PEN_DRY_RUN_ONLY=1`. The pen then refuses any call but `--dry-run` and leaves `.lokf/patch.yaml` in place for the wrapper to apply. This guards against an agent that calls the pen itself: without the flag, the pen would apply the patch and delete the file, leaving the checks below nothing to re-derive the allow-list from.

The `refresh` job's "Enforce the agent's write scope" step repeats the boundary check in YAML, and `apply` runs the pen for real, validates the result and hands `publish` the bundle diff. The check that matters is `publish`'s, on a checkout that never shared a workspace with the agent. It re-derives the allow-list (`.lokf/knowledge/`, `knowledge_bundle/`, `.lokf/feedback.md` and `.lokf/questions.md`) from the patch's own `git apply --numstat` output, refuses a patch that adds a `by: human:` line, and after applying runs `knowledge-provenance.sh --unattended` to refuse a change to any person's event or note.

# The registrar gate does not run on this pull request

GitHub starts no `pull_request` workflow for a pull request opened with the default `GITHUB_TOKEN`, so `knowledge-registrar.yaml`'s jobs do not run on the librarian's pull request, and `publish`'s checks are its backstop. What the gate checks on a person's own pull request is in [Knowledge registrar gate](knowledge-registrar-gate.md).

# Governance

`SECURITY.md` lists this workflow and its wrapper as one row of its `Surface | What holds it` table, and links the guard design in the skills repository's [threat model](https://w3id.org/ktl/docs/threat-model/#prompt-injection-guards). The "Repository-Owned Agent Automation" section of [AI_COVENANT.md](../../../AI_COVENANT.md) sets the rules the workflow runs under: a bot identity, review always, least privilege enforced, and verdicts that only a person can record.
