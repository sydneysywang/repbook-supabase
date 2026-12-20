---
description: Security-scan only the files changed on this branch vs main, with the Supabase, Next.js and Vercel scanners in parallel. Report only, no code changes.
argument-hint: "[base branch, default: main]"
allowed-tools: Bash(git:*), Read, Grep, Glob, Agent
---

Run a security scan limited to the files this branch changes. This is **report only**: do not edit, create or delete any file, do not commit, push or change git state, and do not offer fixes as edits. Findings go in the report.

## 1. Find the changed files

The base branch is `$ARGUMENTS` if given, otherwise `main`. Call it `<base>`.

Run these and merge the results into one de-duplicated, sorted list:

- `git diff --name-only --diff-filter=d <base>...HEAD` (committed on this branch since it left `<base>`)
- `git diff --name-only --diff-filter=d HEAD` (uncommitted changes, staged or not)
- `git ls-files --others --exclude-standard` (new untracked files)

Also run `git diff --name-only --diff-filter=D <base>...HEAD` and keep the deleted files as a separate list: the scanners can't read them, but a deletion can still matter (a removed policy, header or auth check).

Stop and tell the user, without dispatching anything, if:

- `<base>` doesn't exist (`git rev-parse --verify <base>` fails), or
- both lists are empty: there is nothing to scan.

Otherwise show the user the changed (and deleted) files before dispatching.

## 2. Dispatch the three scanners in parallel

In **one message**, launch all three agents with the Agent tool so they run concurrently:

- `supabase-security-scanner`
- `nextjs-security-scanner`
- `vercel-security-scanner`

Give each the same scope brief, with the actual lists pasted in:

> Scope: audit **only** these files, which changed on branch `<current branch>` compared to `<base>`. Do not scan the rest of the codebase. You may open other files only to understand a changed file (for example, the helper it calls or the policy it relies on), and report findings only in, or directly caused by, the changed files.
>
> Changed files:
> <list>
>
> Deleted files (can't be read; check with `git show <base>:<path>` whether removing them weakened anything):
> <list, or "none">
>
> Use `git diff <base>...HEAD -- <path>` to see what actually changed in each file, and focus on the changed lines. If none of these files is in your area, say so in one line and stop. Stay read-only, as your instructions require. Return findings grouped by severity, each with file:line, what's wrong, why it matters, and the suggested fix in words.

## 3. Combine the results

Wait until all three have finished. Then confirm each finding against the code yourself (read the cited file and line): drop any that are wrong, and merge duplicates that two scanners reported (keep the higher severity, and credit both).

Write one report:

```
# Security scan: <current branch> vs <base>
Files scanned: <n> changed, <n> deleted

## Critical
## High
## Medium
## Low
```

- Under each heading, one entry per finding: **title** — `file:line` — what's wrong and why it matters — suggested fix — *(scanner name)*.
- An empty severity says "None."
- The Supabase scanner uses only critical, high and medium; keep its levels as given.
- End with a short **Scanners** section: one line each saying what the scanner covered, or that none of the changed files were in its area, plus any check it couldn't run (for example, the Vercel CLI wasn't linked or signed in).
- Finish with any findings you dropped in step 3, one line each with the reason, so the user can see what was filtered.

Do not change any code, even if a fix is one line. Stop after the report.
