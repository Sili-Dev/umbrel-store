# Xtream Downloader

A small web app for downloading series and movies from an Xtream Codes
service. You browse your service's catalogue, pick episodes or whole
seasons, choose a folder, and it downloads them one at a time.

- Browse series and movies as a poster grid with rating, year and genre. Search by title, genre or
  actor (accents don't matter), filter by your provider's categories, by language (read from category
  names and titles) or by what you haven't downloaded yet, and sort by title, recently added, newest
  or top rated. Your filters are remembered
- Details for every series and movie: plot, cast, director, release date, runtime, rating, backdrop
  and trailer link; for movies also the video and audio quality, and for episodes their own plot,
  picture, length and air date
- Select single episodes, whole seasons, or everything
- Folder picker with "New folder", plus separate default folders for series and movies
- Optional `Series Name/Season 01/S01E01 - Title.mp4` layout
- Opens quickly: the playlist is saved, and refreshed on a schedule you set (every day at 04:00 by default) or with **Refresh now** in Settings
- Queue with progress, speed, cancel, retry and reordering
- See what you already downloaded: a check mark on series, episodes and movies, and a **Library** tab
  listing every file with its size, where you can delete an episode, a whole series or a movie from disk
- Interrupted downloads resume, and the queue survives restarts
- Downloads run one at a time to stay within your account's connection limit

Only use this with a service and content you have the rights to download.

---

## Option A: install as an Umbrel app (recommended)

This app is published in the **Sile Store** community app store (the
repository this folder lives in). An Umbrel install puts the app behind your
Umbrel login, gives it an icon on the home screen, and saves files to the
**Downloads** folder in the Files app.

1. In umbrelOS, open **App Store** → **⋯** → **Community App Stores**, add
   `https://github.com/Sili-Dev/umbrel-store` and install **Xtream Downloader**.
2. Open the app, go to **Settings**, and enter your server URL, username and password.

The image is built by `.github/workflows/xtream-downloader.yml` at the root of
the repository whenever this folder changes, and published as
`ghcr.io/sili-dev/xtream-downloader`. To ship an update, push your change, then
bump `version` in `sile-store-xtream-downloader/umbrel-app.yml`.

---

## Option B: plain Docker Compose (any server, or Umbrel over SSH)

```bash
# copy this folder to the server, then:
docker compose up -d --build
```

Open `http://<server-ip>:8765`.

Before you start it, edit the downloads volume in `docker-compose.yml` to
point at the folder you want to use. The default is Umbrel's Downloads folder
(`/home/umbrel/umbrel/data/storage/downloads`).

> This mode has **no login**. Anyone on your network can open it, so don't
> expose port 8765 to the internet.

---

## Saving outside the Downloads folder

The app can only see the folder that is mounted at `/downloads`. To save
straight into, say, a media library that Jellyfin or Plex watches, change
the left side of that volume line to the folder you want, or add another
mount underneath `/downloads`:

```yaml
- /path/to/Movies:/downloads/Movies
```

## Configuration

| Variable        | Default      | Meaning                                 |
|-----------------|--------------|-----------------------------------------|
| `DOWNLOAD_ROOT` | `/downloads` | Top folder the folder picker can browse |
| `DATA_DIR`      | `/data`      | Where settings and the queue are kept   |
| `PORT`          | `8080`       | Port inside the container               |

Your Xtream password is stored in `data/config.json` (readable only by the
app's user). It is never sent back to the browser.

## Troubleshooting

- **HTTP 401/403 while downloading:** another device is probably using your
  account's connection. Close your IPTV player and click **Retry failed**.
- **Folder not writable:** the container runs as user `1000`. Make sure the
  mounted downloads folder is owned by that user
  (`sudo chown -R 1000:1000 <folder>`).
- **Umbrel says the image can't be pulled:** check that the GitHub package
  is public and that the image name in `docker-compose.yml` is lowercase.
