# Sile Store — Umbrel Community App Store

A community app store for [umbrelOS](https://umbrel.com). Add this repository's
Git URL in your Umbrel under **App Store → ⋯ → Community App Stores** and its apps
show up alongside the official ones.

## Layout

```
umbrel-app-store.yml          # store id + display name
sile-store-<app>/             # one folder per app, named <store-id>-<app>
  umbrel-app.yml              #   app manifest (name, icon, port, description…)
  docker-compose.yml          #   containers to run
src/<app>/                    # source + Dockerfile for apps built here
.github/workflows/            # GitHub Actions that build those images to ghcr.io
assets/                       # app icons (served via raw.githubusercontent.com)
templates/app/*.tmpl          # template used by scripts/new-app.ps1
scripts/new-app.ps1           # scaffold a new app
scripts/validate.ps1          # sanity-check the store before pushing
```

## Rules Umbrel enforces

- Every app folder name **equals its `id`** and **starts with the store id**
  (`sile-store-…`). This keeps your apps from clashing with official ones.
- `port` in `umbrel-app.yml` is the port the user opens in the browser. It must
  be unique across all apps installed on the device, so pick uncommon ones.
- `docker-compose.yml` needs an `app_proxy` service with
  `APP_HOST: <app-id>_<service>_1` and `APP_PORT: <container port>`. Umbrel
  provides the proxy itself; you only set those two variables.
- Persist data under `${APP_DATA_DIR}` — anything else is lost on update.
  Other useful variables: `${APP_PASSWORD}`, `${APP_SEED}`, `${DEVICE_DOMAIN_NAME}`, `${TZ}`.
- An update copies `docker-compose.yml`, `umbrel-app.yml`, hooks and templates, but
  no new folders. If an app gets its first `data/` in an update, Docker creates it
  for root, and a container with another user cannot write there.
- Pin images by digest (`image:tag@sha256:…`) so every install gets the same build.
  Get one with `docker buildx imagetools inspect image:tag`.

## Add an app

```powershell
./scripts/new-app.ps1 -Slug uptime-kuma -Name "Uptime Kuma" -Port 8788
```

Then fill in the manifest and compose file, and run:

```powershell
./scripts/validate.ps1
```

## Apps

| App | Port | Image |
|-----|------|-------|
| Xtream Downloader | 8765 | `ghcr.io/sili-dev/xtream-downloader` (built from `src/xtream-downloader`) |
| Score Splitter | 3210 | `ghcr.io/sili-dev/umbrel-store/score-splitter` (built from `src/score-splitter`) |
| Couch Console | 4774 | `ghcr.io/sili-dev/umbrel-store/couch-console` (built from `src/couch-console`) |
| Happier | 3055 | `happierdev/relay-server` (official upstream image) |

## Publish (one-time)

1. Create a **public** GitHub repository `Sili-Dev/umbrel-store` and push:
   ```powershell
   git remote add origin git@github.com:Sili-Dev/umbrel-store.git
   ```
   ```powershell
   git push -u origin main
   ```
2. The **Actions** tab builds each app's image (`ghcr.io/sili-dev/<app>`) for x86 and ARM.
3. On GitHub: profile → **Packages** → each package → **Package settings** →
   set visibility to **Public**. Umbrel cannot pull private images.
4. In umbrelOS: **App Store → ⋯ → Community App Stores**, add
   `https://github.com/Sili-Dev/umbrel-store`, then install the apps.

Umbrel pulls store updates periodically; bump `version` in an app's
`umbrel-app.yml` to offer an update to installed apps.

## Test locally first

Build and run an app's container on any Docker machine (no Umbrel login in
front of it, so keep it on your home network):

```powershell
docker compose -f src/xtream-downloader/docker-compose.yml up -d --build
```
