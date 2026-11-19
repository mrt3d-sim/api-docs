# SETUP — api-docs

MacBook from zero, for this repo alone. Full machine bootstrap (Homebrew, Docker, etc.):
[../platform/docs/SETUP-MACBOOK.md](../platform/docs/SETUP-MACBOOK.md). Concept/demo — not an official MRT Jakarta product; data simulated.

## Needs

- Node LTS and pnpm: `brew install node@24 pnpm` (node@24 is keg-only; add `/opt/homebrew/opt/node@24/bin` to PATH).
- GitHub CLI logged in: `brew install gh && gh auth login`.
- REQUIRED: sibling `platform` clone (contracts are read from `../platform/contracts`):
  `gh repo clone mrt3d-sim/platform` next to this repo.
  Recommended root `~/code/mrt3d-sim/`; any sibling folder works, keep repos side by side.
- No global npm installs; tools come from project devDependencies or `pnpm dlx` (planned, versions pinned in Phase 1).

## Steps

```bash
mkdir -p ~/code/mrt3d-sim && cd ~/code/mrt3d-sim   # or any sibling folder
gh repo clone mrt3d-sim/platform
gh repo clone mrt3d-sim/api-docs && cd api-docs
git config user.name didapatria && git config user.email 55367940+didapatria@users.noreply.github.com
cp .env.example .env     # optional; no values required
# planned — Phase 1:
pnpm install
pnpm dev                 # http://localhost:4322
```

Standalone mode: static build, no backend required.
Status: skeleton only; install and dev commands arrive in Phase 1.
