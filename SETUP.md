# SETUP — api-docs

Concept/demo — not an official MRT Jakarta product. All operational data is simulated.

No access to `platform`? The README's Run it steps are enough.

MacBook from zero, for this repo alone. Full machine bootstrap (Homebrew, Docker, etc.):
`../platform/docs/SETUP-MACBOOK.md`.

## Needs

- Node 24 or newer; `.nvmrc` pins 26 (`nvm use` picks it).
- pnpm 11.9.0 (matches `packageManager`): `brew install node pnpm`. Homebrew's Node does not bundle corepack. Verify with `node -v` and `pnpm -v`.
- Members only: GitHub CLI logged in, to clone `platform`: `brew install gh && gh auth login`.
- Optional: sibling clone of the private companion repo `platform` (members only), for
  `pnpm sync:upstream`, the secrets check and Docker: `gh repo clone mrt3d-sim/platform` next to this repo.
  Recommended root `~/code/mrt3d-sim/`; any sibling folder works, keep repos side by side.
- Optional: sibling clone of `assets`, only to re-copy the project mark (`pnpm sync:upstream`).
- No global npm installs; tools come from project devDependencies.
- Optional: contracts elsewhere than the committed copies in `contracts/` → `export CONTRACTS_DIR=<path>` in the
  shell (see `.env.example`; no `.env` file is loaded). The port 4322 is set in
  `astro.config.mjs`; `pnpm dev --port <port>` and `pnpm preview --port <port>` change it for one run.

## Steps

```bash
mkdir -p ~/code/mrt3d-sim && cd ~/code/mrt3d-sim   # or any sibling folder
gh repo clone mrt3d-sim/platform   # optional, members only
git clone https://github.com/mrt3d-sim/api-docs && cd api-docs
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
pnpm sync:upstream --check   # contracts, design tokens and project mark match the siblings (needs `../platform`)
bash ../platform/scripts/check-secrets.sh .   # before each commit, with dist/ absent (needs `../platform`)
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

## Hosting

The site can be hosted. After each green run on `main` that changes more than documents, CI publishes the image `ghcr.io/mrt3d-sim/api-docs` (tags `main` and
the commit SHA, `linux/amd64`). It is built for the stand-in domain `base-domain.invalid`; when the container starts,
`start.sh` replaces that by `BASE_DOMAIN`, a domain in lower case such as `sim.example.org`. Without `BASE_DOMAIN` that image
does not start.

The site then has the address `https://docs.BASE_DOMAIN`, its brand links to `https://BASE_DOMAIN`, and the references send
their requests to `api.`, `cms.` and `auth.` on the same domain. For other addresses, build the image yourself with the build
args `PUBLIC_DOCS_URL`, `PUBLIC_WEB_URL`, `PUBLIC_API_URL`, `PUBLIC_CMS_URL` and `PUBLIC_AUTH_URL` (see `.env.example`); such
an image needs no `BASE_DOMAIN`. In a hosted build, the pages with `localhost` addresses say that those are for a copy on
your own machine.
