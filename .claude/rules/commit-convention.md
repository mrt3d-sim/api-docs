# Commit convention

- Conventional Commits (`feat(scope):`, `fix(scope):`, `chore:`, `docs:`, `refactor(scope):`), subject under 72 chars.
- One logical change per commit; no co-author lines.
- Run `bash ../platform/scripts/check-secrets.sh .` before every commit; changes reach `main` by a pull request (`CLAUDE.md`).
- rtk is optional, from the owner's global config.
