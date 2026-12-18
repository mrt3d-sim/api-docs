# SETUP — api-docs

MacBook from zero, for this repo alone. Full machine bootstrap (Homebrew, Docker, etc.):
[../platform/docs/SETUP-MACBOOK.md](../platform/docs/SETUP-MACBOOK.md). Concept/demo — not an official MRT Jakarta product; data simulated.

## Needs

- Node 26 (`.nvmrc`; `nvm use` picks it) and pnpm 11.9.0 (matches `packageManager`): `brew install node pnpm`. Corepack is not
  bundled with Node 26 from Homebrew. Verify with `node -v` and `pnpm -v`.
- GitHub CLI logged in: `brew install gh && gh auth login`.
- REQUIRED: sibling clone of the private companion repo `platform` (members only; contracts are
  read from `../platform/contracts`):
  `gh repo clone mrt3d-sim/platform` next to this repo.
  Recommended root `~/code/mrt3d-sim/`; any sibling folder works, keep repos side by side.
- Optional: sibling clone of `assets`, only to re-copy the project mark (`pnpm sync:upstream`).
- No global npm installs; tools come from project devDependencies.
- Optional: contracts elsewhere than `../platform/contracts` → `export CONTRACTS_DIR=<path>` in the
  shell (see `.env.example`; no `.env` file is loaded). The dev server port 4322 is fixed in `package.json`.

## Steps

```bash
mkdir -p ~/code/mrt3d-sim && cd ~/code/mrt3d-sim   # or any sibling folder
gh repo clone mrt3d-sim/platform
gh repo clone mrt3d-sim/api-docs && cd api-docs
git config user.name "Your Name" && git config user.email you@example.com
pnpm install
pnpm exec playwright install chromium   # once, for pnpm e2e
pnpm dev                 # http://localhost:4322
```

## Checks

```bash
pnpm build        # lint contracts, then static build into dist/
pnpm typecheck
pnpm test         # unit
pnpm test:dist    # build + checks on rendered pages
pnpm e2e          # build + Playwright on :4332 (PW_PORT=<port> to change)
pnpm sync:upstream --check   # design tokens and project mark match the siblings
bash ../platform/scripts/check-secrets.sh .   # before each commit, with dist/ absent
```

## Docker (optional)

Needs Docker running. From the sibling clone of the private companion repo `platform`:

```bash
cd ../platform
docker compose --profile api-docs up -d --build --wait api-docs
curl -fsS http://127.0.0.1:4322/healthz
docker compose --profile api-docs rm -sf api-docs
```

The image build runs `pnpm build`, so an invalid contract fails it.

Standalone mode: static build, no backend required.

Public repo; no deploy, no hosting.
