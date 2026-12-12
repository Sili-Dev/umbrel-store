"""
Xtream Downloader - web UI for downloading series and movies from an
Xtream Codes server to a folder of your choice.

Only use this with a service and content you have the rights to download.
"""

import hashlib
import json
import os
import re
import threading
import time
import uuid

import requests
from flask import Flask, abort, jsonify, request, send_from_directory

DATA_DIR = os.environ.get("DATA_DIR", "/data")
DOWNLOAD_ROOT = os.path.realpath(os.environ.get("DOWNLOAD_ROOT", "/downloads"))
CONFIG_FILE = os.path.join(DATA_DIR, "config.json")
QUEUE_FILE = os.path.join(DATA_DIR, "queue.json")
USER_AGENT = "VLC/3.0.20 LibVLC/3.0.20"
CHUNK = 1024 * 1024
RETRIES = 5
CACHE_TTL = 15 * 60     # refresh the catalogue when it is older than this
REFRESH_RETRY = 60      # wait this long after a failed refresh

app = Flask(__name__, static_folder="static", static_url_path="/static")
lock = threading.RLock()
wake = threading.Event()


# ---------------------------------------------------------------- config

DEFAULT_CONFIG = {"server": "", "username": "", "password": "",
                  "series_dir": "", "movies_dir": "", "delay": 2, "series_folders": True}
DIR_KEYS = ("series_dir", "movies_dir")
ACCOUNT_KEYS = ("server", "username", "password")


def load_config():
    try:
        with open(CONFIG_FILE) as f:
            saved = json.load(f)
    except (OSError, ValueError):
        saved = {}
    # Older versions had one "default_dir" for everything: use it for both.
    old = saved.pop("default_dir", None)
    for k in DIR_KEYS:
        if old and k not in saved:
            saved[k] = old
    return {**DEFAULT_CONFIG, **saved}


def save_config(cfg):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = CONFIG_FILE + ".tmp"
    with open(tmp, "w") as f:
        json.dump(cfg, f, indent=2)
    os.chmod(tmp, 0o600)
    os.replace(tmp, CONFIG_FILE)


def normalize_server(url):
    url = (url or "").strip().rstrip("/")
    if url and not url.startswith(("http://", "https://")):
        url = "http://" + url
    return url


# ---------------------------------------------------------------- xtream api

session = requests.Session()
session.headers["User-Agent"] = USER_AGENT
_cache = {}         # (server, username, action) -> (time, list)
_next_refresh = {}  # same key -> earliest time to refresh again
cache_lock = threading.RLock()


def xtream(cfg, **params):
    if not cfg["server"] or not cfg["username"]:
        raise RuntimeError("Set your server, username and password in Settings first.")
    r = session.get(f"{cfg['server']}/player_api.php",
                    params={"username": cfg["username"], "password": cfg["password"], **params},
                    timeout=60)
    r.raise_for_status()
    return r.json()


def cache_file(key):
    name = hashlib.sha256("\n".join(key).encode()).hexdigest()[:16]
    return os.path.join(DATA_DIR, f"catalogue-{name}.json")


def fetch_catalogue(cfg, key):
    """Download a catalogue and keep it in memory and on disk. None if it isn't a list."""
    data = xtream(cfg, action=key[2])
    if not isinstance(data, list):
        return None
    with cache_lock:
        now = load_config()
        if (now["server"], now["username"]) != key[:2]:
            return data  # the account changed meanwhile: don't keep the old one's list
        _cache[key] = (time.time(), data)
        path = cache_file(key)
        try:
            os.makedirs(DATA_DIR, exist_ok=True)
            with open(path + ".tmp", "w") as f:
                json.dump(_cache[key], f)
            os.replace(path + ".tmp", path)
        except OSError as e:
            print(f"Could not save the catalogue: {e}", flush=True)
    return data


def refresh_catalogue(cfg, key):
    try:
        if fetch_catalogue(cfg, key) is None:
            print(f"Refreshing {key[2]} failed: the server did not send a list", flush=True)
    except requests.RequestException as e:
        # Only the type: the full message has the URL, with the password in it.
        print(f"Refreshing {key[2]} failed: {type(e).__name__}", flush=True)
    finally:
        with cache_lock:
            _next_refresh[key] = time.time() + REFRESH_RETRY


def cached(cfg, action):
    """The catalogue, without waiting for the server if we have any copy of it.

    Fetching it can take a minute, so an outdated copy is returned as it is
    and replaced in the background. Only the very first load has to wait.
    """
    key = (cfg["server"], cfg["username"], action)
    with cache_lock:
        hit = _cache.get(key)
        if not hit:
            try:
                with open(cache_file(key)) as f:
                    saved_at, data = json.load(f)
                hit = _cache[key] = (saved_at, data)
            except (OSError, ValueError):
                pass
        if hit:
            now = time.time()
            if now - hit[0] >= CACHE_TTL and now >= _next_refresh.get(key, 0):
                _next_refresh[key] = float("inf")  # until this refresh ends
                threading.Thread(target=refresh_catalogue, args=(cfg, key), daemon=True).start()
            return hit[1]
    return fetch_catalogue(cfg, key) or []


def clear_catalogues():
    with cache_lock:
        _cache.clear()
        for name in os.listdir(DATA_DIR):
            if name.startswith("catalogue-"):
                os.remove(os.path.join(DATA_DIR, name))


def search(items, q, name_key="name", limit=150):
    q = (q or "").strip().lower()
    if not q:
        return items[:limit]
    exact = [i for i in items if str(i.get(name_key, "")).lower() == q]
    rest = [i for i in items if q in str(i.get(name_key, "")).lower() and i not in exact]
    return (exact + rest)[:limit]


# ---------------------------------------------------------------- paths

def safe_name(text):
    text = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", str(text)).strip().rstrip(".")
    return text[:180] or "untitled"


def resolve(rel):
    """Map a path relative to DOWNLOAD_ROOT to an absolute path, refusing escapes."""
    rel = (rel or "").replace("\\", "/").strip("/")
    path = os.path.realpath(os.path.join(DOWNLOAD_ROOT, rel))
    if path != DOWNLOAD_ROOT and not path.startswith(DOWNLOAD_ROOT + os.sep):
        abort(400, "Path is outside the downloads folder")
    return path


def relpath(path):
    r = os.path.relpath(path, DOWNLOAD_ROOT)
    return "" if r == "." else r


# ---------------------------------------------------------------- queue

jobs = []          # list of dicts, in queue order
_last_save = 0


def save_queue(force=False):
    global _last_save
    if not force and time.time() - _last_save < 5:
        return
    _last_save = time.time()
    with lock:
        data = [{k: v for k, v in j.items() if not k.startswith("_")} for j in jobs]
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = QUEUE_FILE + ".tmp"
    with open(tmp, "w") as f:
        json.dump(data, f)
    os.replace(tmp, QUEUE_FILE)


def load_queue():
    try:
        with open(QUEUE_FILE) as f:
            data = json.load(f)
    except (OSError, ValueError):
        return
    for j in data:
        if j.get("status") == "downloading":
            j["status"] = "queued"
        j["speed"] = 0
        jobs.append(j)


def set_status(job, status, error=None):
    with lock:
        job["status"] = status
        job["error"] = error
        job["speed"] = 0
    save_queue(force=True)


def stream_url(cfg, job):
    kind = "series" if job["kind"] == "episode" else "movie"
    return f"{cfg['server']}/{kind}/{cfg['username']}/{cfg['password']}/{job['stream_id']}.{job['ext']}"


def download(job):
    cfg = load_config()
    url = stream_url(cfg, job)
    dest = job["path"]
    part = dest + ".part"
    os.makedirs(os.path.dirname(dest), exist_ok=True)

    for attempt in range(1, RETRIES + 1):
        if job.get("_cancel"):
            return "cancelled", None
        have = os.path.getsize(part) if os.path.exists(part) else 0
        headers = {"Range": f"bytes={have}-"} if have else {}
        try:
            with session.get(url, headers=headers, stream=True, timeout=(15, 60)) as r:
                if r.status_code == 416 and have:
                    os.replace(part, dest)
                    return "done", None
                if r.status_code in (401, 403):
                    return "failed", (f"Server refused access (HTTP {r.status_code}). Check your "
                                      "account, or whether another device is using your connection.")
                if r.status_code == 404:
                    return "failed", "Not found on the server (HTTP 404)."
                r.raise_for_status()

                if have and r.status_code == 206:
                    mode = "ab"
                    total = have + int(r.headers.get("Content-Length") or 0)
                else:
                    mode, have = "wb", 0
                    total = int(r.headers.get("Content-Length") or 0)

                with lock:
                    job["total"], job["done"] = total, have
                done, start, mark = have, time.time(), have
                with open(part, mode) as f:
                    for chunk in r.iter_content(CHUNK):
                        if job.get("_cancel"):
                            return "cancelled", None
                        f.write(chunk)
                        done += len(chunk)
                        now = time.time()
                        with lock:
                            job["done"] = done
                            if now - start >= 1:
                                job["speed"] = int((done - mark) / (now - start))
                                start, mark = now, done
                        save_queue()

            if total and os.path.getsize(part) < total:
                raise IOError("connection closed before the file was complete")
            os.replace(part, dest)
            with lock:
                job["done"] = job["total"] = os.path.getsize(dest)
            return "done", None

        except Exception as e:
            err = str(e)
            with lock:
                job["error"] = f"{err} (retry {attempt}/{RETRIES})"
                job["speed"] = 0
        for _ in range(min(5 * attempt, 30)):
            if job.get("_cancel"):
                return "cancelled", None
            time.sleep(1)

    return "failed", err


def worker():
    while True:
        with lock:
            job = next((j for j in jobs if j["status"] == "queued"), None)
        if not job:
            wake.wait(5)
            wake.clear()
            continue

        if os.path.exists(job["path"]):
            set_status(job, "done", "File already existed, skipped")
            continue

        set_status(job, "downloading")
        try:
            status, error = download(job)
        except Exception as e:  # never let the worker die
            status, error = "failed", str(e)
        if job.get("_remove"):
            part = job["path"] + ".part"
            if os.path.exists(part):
                os.remove(part)
        job.pop("_cancel", None)
        set_status(job, status, error)

        if status == "done":
            time.sleep(float(load_config().get("delay") or 0))


# ---------------------------------------------------------------- routes

@app.errorhandler(400)
@app.errorhandler(404)
def http_error(e):
    return jsonify(error=e.description), e.code


def fail(msg, code=502):
    return jsonify(error=msg), code


@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


@app.get("/api/config")
def get_config():
    cfg = load_config()
    cfg["has_password"] = bool(cfg.pop("password"))
    return jsonify(cfg)


@app.post("/api/config")
def set_config():
    body = request.get_json(force=True)
    cfg = load_config()
    account = [cfg[k] for k in ACCOUNT_KEYS]
    for k in ("server", "username", "series_folders", *DIR_KEYS):
        if k in body:
            cfg[k] = body[k]
    if body.get("password"):
        cfg["password"] = body["password"]
    if "delay" in body:
        cfg["delay"] = max(0, float(body["delay"] or 0))
    cfg["server"] = normalize_server(cfg["server"])
    for k in DIR_KEYS:
        if cfg[k]:
            cfg[k] = relpath(resolve(cfg[k]))
    save_config(cfg)
    if [cfg[k] for k in ACCOUNT_KEYS] != account:
        clear_catalogues()
    return get_config()


@app.post("/api/test")
def test_login():
    try:
        data = xtream(load_config())
        info = data.get("user_info", {})
        if str(info.get("auth")) != "1":
            return fail("Login failed: check server URL, username and password.", 401)
        exp = info.get("exp_date")
        return jsonify(ok=True, status=info.get("status"),
                       max_connections=info.get("max_connections"),
                       expires=int(exp) if str(exp or "").isdigit() else None)
    except Exception as e:
        return fail(f"Could not connect: {e}")


@app.get("/api/series")
def list_series():
    try:
        items = cached(load_config(), "get_series")
    except Exception as e:
        return fail(str(e))
    return jsonify([{"id": s.get("series_id"), "name": s.get("name"), "cover": s.get("cover"),
                     "year": s.get("year") or (s.get("releaseDate") or "")[:4]}
                    for s in search(items, request.args.get("q"))])


@app.get("/api/series/<sid>")
def series_info(sid):
    try:
        info = xtream(load_config(), action="get_series_info", series_id=sid)
    except Exception as e:
        return fail(str(e))
    raw = info.get("episodes") or {}
    groups = raw.values() if isinstance(raw, dict) else raw
    seasons = {}
    for ep in (e for g in groups for e in (g or [])):
        s = int(ep.get("season") or 0)
        seasons.setdefault(s, []).append({
            "id": ep.get("id"), "num": int(ep.get("episode_num") or 0),
            "title": ep.get("title") or "", "ext": ep.get("container_extension") or "mp4",
            "duration": (ep.get("info") or {}).get("duration") if isinstance(ep.get("info"), dict) else None,
        })
    meta = info.get("info") or {}
    return jsonify(name=meta.get("name"), cover=meta.get("cover"), plot=meta.get("plot"),
                   seasons=[{"season": s, "episodes": sorted(eps, key=lambda e: e["num"])}
                            for s, eps in sorted(seasons.items())])


@app.get("/api/movies")
def list_movies():
    try:
        items = cached(load_config(), "get_vod_streams")
    except Exception as e:
        return fail(str(e))
    return jsonify([{"id": m.get("stream_id"), "name": m.get("name"), "cover": m.get("stream_icon"),
                     "ext": m.get("container_extension") or "mp4"}
                    for m in search(items, request.args.get("q"))])


@app.get("/api/dirs")
def list_dirs():
    path = resolve(request.args.get("path"))
    if not os.path.isdir(path):
        abort(404, "Folder not found")
    dirs = sorted((d for d in os.listdir(path)
                   if os.path.isdir(os.path.join(path, d)) and not d.startswith(".")),
                  key=str.lower)
    return jsonify(path=relpath(path), dirs=dirs)


@app.post("/api/mkdir")
def make_dir():
    body = request.get_json(force=True)
    name = safe_name(body.get("name", ""))
    path = resolve(os.path.join(body.get("path") or "", name))
    os.makedirs(path, exist_ok=True)
    return jsonify(path=relpath(path))


@app.post("/api/queue")
def add_to_queue():
    body = request.get_json(force=True)
    cfg = load_config()
    dest = resolve(body.get("dest"))
    folders = body.get("series_folders", cfg.get("series_folders", True))
    added = 0
    with lock:
        existing = {j["path"] for j in jobs if j["status"] in ("queued", "downloading")}
        for it in body.get("items", []):
            ext = re.sub(r"[^A-Za-z0-9]", "", str(it.get("ext") or "mp4")) or "mp4"
            if it.get("kind") == "episode":
                season, num = int(it.get("season") or 0), int(it.get("num") or 0)
                tag = f"S{season:02}E{num:02}"
                title = safe_name(it.get("title") or f"Episode {num}")
                fname = f"{title}.{ext}" if tag in title.upper() else f"{tag} - {title}.{ext}"
                folder = (os.path.join(dest, safe_name(it.get("series") or "Series"), f"Season {season:02}")
                          if folders else dest)
                label = f"{it.get('series')} · {tag}"
                kind = "episode"
            else:
                fname = f"{safe_name(it.get('title') or 'Movie')}.{ext}"
                folder, label, kind = dest, it.get("title") or "Movie", "movie"
            path = os.path.join(folder, fname)
            if path in existing:
                continue
            jobs.append({"id": uuid.uuid4().hex[:12], "kind": kind, "stream_id": str(it.get("id")),
                         "ext": ext, "label": label, "file": fname, "path": path,
                         "folder": relpath(folder), "status": "queued", "error": None,
                         "done": 0, "total": 0, "speed": 0, "added": time.time()})
            existing.add(path)
            added += 1
    save_queue(force=True)
    wake.set()
    return jsonify(added=added)


@app.get("/api/queue")
def get_queue():
    with lock:
        return jsonify(root=DOWNLOAD_ROOT,
                       jobs=[{k: v for k, v in j.items() if not k.startswith("_") and k != "path"}
                             for j in jobs])


def find_job(jid):
    job = next((j for j in jobs if j["id"] == jid), None)
    if not job:
        abort(404, "No such download")
    return job


@app.post("/api/queue/<jid>/<action>")
def queue_action(jid, action):
    with lock:
        job = find_job(jid)
        if action == "cancel":
            if job["status"] == "downloading":
                job["_cancel"] = True
            elif job["status"] == "queued":
                job["status"] = "cancelled"
        elif action == "retry" and job["status"] in ("failed", "cancelled"):
            job.update(status="queued", error=None, speed=0)
        elif action == "remove":
            if job["status"] == "downloading":
                job["_cancel"] = job["_remove"] = True
                job["_hide"] = True
            else:
                part = job["path"] + ".part"
                if job["status"] != "done" and os.path.exists(part):
                    os.remove(part)
            jobs.remove(job)
        elif action in ("up", "down"):
            i = jobs.index(job)
            k = i - 1 if action == "up" else i + 1
            if 0 <= k < len(jobs):
                jobs[i], jobs[k] = jobs[k], jobs[i]
        else:
            abort(400, "Unknown action")
    save_queue(force=True)
    wake.set()
    return jsonify(ok=True)


@app.post("/api/queue/clear")
def clear_finished():
    with lock:
        jobs[:] = [j for j in jobs if j["status"] not in ("done", "cancelled")]
    save_queue(force=True)
    return jsonify(ok=True)


@app.post("/api/queue/retry-failed")
def retry_failed():
    with lock:
        for j in jobs:
            if j["status"] == "failed":
                j.update(status="queued", error=None)
    save_queue(force=True)
    wake.set()
    return jsonify(ok=True)


# ---------------------------------------------------------------- start

load_queue()
threading.Thread(target=worker, daemon=True).start()

if __name__ == "__main__":
    from waitress import serve
    port = int(os.environ.get("PORT", 8080))
    print(f"Xtream Downloader on port {port}, downloads in {DOWNLOAD_ROOT}", flush=True)
    serve(app, host="0.0.0.0", port=port, threads=8)
