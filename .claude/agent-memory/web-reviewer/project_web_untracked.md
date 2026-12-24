---
name: web-untracked-scoping
description: apps/web/projects (shared, tenant_admin_dashboard, most of super_admin) was untracked as of 2026-12-23 (still on 2026-12-24), so git diff shows nothing for them; scope reviews by file mtimes
metadata:
  type: project
---

As of 2026-12-23 the web projects were never committed: `git diff` cannot show what changed, nor prove prettier
left other code alone.

**Why:** the user has not yet asked for a commit of the web work (commits only on request).

**How to apply:** check `git status --short apps/web` first. If the folders are still `??`, list files changed in
the last few hours (`find projects -type f -not -path "*/node_modules/*" -mmin -N -exec ls -lT {} \;`) and compare
them with the files the task names. Say in the report that line-level diffs could not be checked. Once the web is
committed, delete this memory.
