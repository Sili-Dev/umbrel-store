# Sile Store — Umbrel Community App Store

A community app store for [umbrelOS](https://umbrel.com). Add this repository's
Git URL in your Umbrel under **App Store → ⋯ → Community App Stores** and its apps
show up alongside the official ones.

## Layout

```
umbrel-app-store.yml          # store id + display name
sile-store-whoami/            # one folder per app, named <store-id>-<app>
  umbrel-app.yml              #   app manifest (name, icon, port, description…)
  docker-compose.yml          #   containers to run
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

## Publish

```powershell
git init; git add .; git commit -m "Initial store"
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

The repository must be public (or reachable by your Umbrel). In umbrelOS, add
the repo URL as a community app store. Umbrel pulls updates periodically; bump
`version` in `umbrel-app.yml` to offer an update to installed apps.

## Test locally first

Before pushing, check the containers start on any Docker machine (the
`app_proxy` service only exists on Umbrel, so test the app service alone):

```powershell
docker compose -f sile-store-whoami/docker-compose.yml run --rm -p 8787:80 web
```
