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
import unicodedata
import uuid
from collections import Counter
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import requests
from flask import Flask, abort, jsonify, request, send_from_directory

from languages import add_languages

DATA_DIR = os.environ.get("DATA_DIR", "/data")
DOWNLOAD_ROOT = os.path.realpath(os.environ.get("DOWNLOAD_ROOT", "/downloads"))
CONFIG_FILE = os.path.join(DATA_DIR, "config.json")
QUEUE_FILE = os.path.join(DATA_DIR, "queue.json")
LIBRARY_FILE = os.path.join(DATA_DIR, "library.json")
USER_AGENT = "VLC/3.0.20 LibVLC/3.0.20"
CHUNK = 1024 * 1024
RETRIES = 5
# The lists that make up the playlist, and where their categories come from
CATALOGUES = {"get_series": "get_series_categories", "get_vod_streams": "get_vod_categories"}
REFRESH_RETRY = 15 * 60  # the schedule waits this long after a failed refresh

app = Flask(__name__, static_folder="static", static_url_path="/static")
lock = threading.RLock()
wake = threading.Event()


# ---------------------------------------------------------------- config

DEFAULT_CONFIG = {"server": "", "username": "", "password": "",
                  "series_dir": "", "movies_dir": "", "delay": 2, "series_folders": True,
                  # Refresh the playlist every this many hours (0: never), counted from refresh_at
                  "refresh_every": 24, "refresh_at": "04:00", "timezone": ""}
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
_cache = {}  # (server, username, action) -> (time, list)
cache_lock = threading.RLock()
fetch_lock = threading.Lock()  # one catalogue download at a time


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


def saved_catalogue(key):
    """Our own copy as (time, list), from memory or disk, or None."""
    with cache_lock:
        if key not in _cache:
            try:
                with open(cache_file(key)) as f:
                    saved_at, data = json.load(f)
                _cache[key] = (saved_at, data)
            except (OSError, ValueError):
                return None
        return _cache[key]


def fetch_catalogue(cfg, key):
    """Download a catalogue and keep it in memory and on disk. None if it isn't a list."""
    data = xtream(cfg, action=key[2])
    if not isinstance(data, list):
        return None
    try:
        categories = xtream(cfg, action=CATALOGUES[key[2]])
    except Exception as e:  # only the language filter needs them
        print(f"Could not load the categories: {type(e).__name__}", flush=True)
        categories = []
    categories = categories if isinstance(categories, list) else []
    add_languages(data, categories)
    add_categories(data, categories)
    entry, path = (time.time(), data), cache_file(key)
    try:
        os.makedirs(DATA_DIR, exist_ok=True)
        with open(path + ".tmp", "w") as f:
            json.dump(entry, f)
    except OSError as e:
        print(f"Could not save the catalogue: {e}", flush=True)
    with cache_lock:
        now = load_config()
        current = (now["server"], now["username"]) == key[:2]
        try:
            if current:
                _cache[key] = entry
                os.replace(path + ".tmp", path)
            else:  # the account changed meanwhile: don't keep the old one's list
                os.remove(path + ".tmp")
        except OSError as e:
            print(f"Could not save the catalogue: {e}", flush=True)
    return data


def cached(cfg, action):
    """Our copy of the catalogue, however old: refreshing is up to the schedule.

    Fetching it can take a minute, so only the very first load waits for that.
    """
    key = (cfg["server"], cfg["username"], action)
    hit = saved_catalogue(key)
    if not hit:
        with fetch_lock:
            hit = saved_catalogue(key)  # it may have arrived while we waited
            if not hit:
                return fetch_catalogue(cfg, key) or []
    return hit[1]


def clear_catalogues():
    with cache_lock:
        _cache.clear()
        for name in os.listdir(DATA_DIR):
            if name.startswith("catalogue-"):
                os.remove(os.path.join(DATA_DIR, name))
        refresh_state.update(error=None, retry_at=0)


# ---------------------------------------------------------------- refresh

refresh_state = {"running": False, "error": None, "retry_at": 0}


def timezone(cfg):
    try:
        return ZoneInfo(cfg["timezone"] or "UTC")
    except (KeyError, ValueError, OSError):
        return ZoneInfo("UTC")


def refresh_slots(cfg, now):
    """The scheduled times just before and just after now, or None if it's off."""
    every = cfg["refresh_every"]
    if not every:
        return None
    hour, minute = map(int, cfg["refresh_at"].split(":"))
    today = datetime.fromtimestamp(now, timezone(cfg)).replace(
        hour=hour, minute=minute, second=0, microsecond=0)
    slots = [(today + timedelta(days=d, hours=h)).timestamp()
             for d in (-1, 0, 1) for h in range(0, 24, every)]
    return max(s for s in slots if s <= now), min(s for s in slots if s > now)


def refresh(cfg, keys):
    error = None
    try:
        for key in keys:
            try:
                with fetch_lock:
                    if fetch_catalogue(cfg, key) is None:
                        error = "the server did not send a list. Check your account."
            except requests.HTTPError as e:
                error = f"the server answered HTTP {e.response.status_code}."
            except Exception as e:
                # Only the type: the full message has the URL, with the password in it.
                error = f"could not reach the server ({type(e).__name__})."
    finally:
        if error:
            print(f"Playlist refresh failed: {error}", flush=True)
        with cache_lock:
            refresh_state.update(running=False, error=error,
                                 retry_at=time.time() + REFRESH_RETRY if error else 0)


def start_refresh(only_due=False):
    """Refresh in the background: everything, or only what the schedule says is due."""
    cfg = load_config()
    if not cfg["server"] or not cfg["username"]:
        return
    keys = [(cfg["server"], cfg["username"], a) for a in CATALOGUES]
    now = time.time()
    if only_due:
        slots = refresh_slots(cfg, now)
        if not slots or now < refresh_state["retry_at"]:
            return
        # Comparing with the last slot also catches up on one missed while switched off.
        keys = [k for k in keys if (saved_catalogue(k) or (0,))[0] < slots[0]]
    with cache_lock:
        if refresh_state["running"] or not keys:
            return
        refresh_state["running"] = True
    threading.Thread(target=refresh, args=(cfg, keys), daemon=True).start()


def scheduler():
    while True:
        try:
            start_refresh(only_due=True)
        except Exception as e:  # never let the scheduler die
            print(f"Playlist schedule: {type(e).__name__}: {e}", flush=True)
        time.sleep(30)


def add_categories(items, categories):
    """Set "_cat" on every item: the name of its provider category, or "" if it has none."""
    names = {str(c.get("category_id")): str(c.get("category_name") or "").strip() for c in categories}
    for item in items:
        item["_cat"] = names.get(str(item.get("category_id")), "")


def fold(text):
    """Lower case, without accents or punctuation, for searching: "Amélie!" -> "amelie"."""
    text = unicodedata.normalize("NFKD", str(text or "")).lower()
    text = "".join(c for c in text if not unicodedata.combining(c))
    return " ".join(re.sub(r"[^\w]+", " ", text).split())


def number(value):
    try:
        n = float(value)
    except (TypeError, ValueError):
        return None
    return n if n == n else None  # not NaN


def rating(item):
    """A rating out of 10, or None. Providers send "7.8", "0" or a 5-based one."""
    r = number(item.get("rating"))
    if not r:
        r = number(item.get("rating_5based"))
        r = r * 2 if r else None
    return round(r, 1) if r and 0 < r <= 10 else None


def year(item):
    for k in ("year", "releaseDate", "release_date", "releasedate"):
        m = re.match(r"\s*((?:19|20)\d\d)", str(item.get(k) or ""))
        if m:
            return m[1]
    m = re.search(r"[(\[\s-]((?:19|20)\d\d)[)\]]?\s*$", str(item.get("name") or ""))
    return m[1] if m else ""


def added(item):
    """When the provider added it (unix time), for "Recently added"."""
    for k in ("added", "last_modified"):
        n = number(item.get(k))
        if n:
            return int(n)
    return 0


SORTS = {
    "name": lambda i: fold(i.get("name")),
    "added": lambda i: -added(i),
    "year": lambda i: -int(year(i) or 0),
    "rating": lambda i: -(rating(i) or 0),
}


def browse(items, q=None, lang=None, cat=None, sort=None, have=None, show=None,
           id_key="series_id", offset=0, limit=60):
    """Filter, search, sort and page a catalogue. Returns (page, total).

    have: ids that are already downloaded; show is "new" to leave them out, "got" for only them.
    """
    if lang:
        lang = "" if lang == "other" else lang
        items = [i for i in items if i.get("_lang", "") == lang]
    if cat:
        items = [i for i in items if str(i.get("category_id")) == cat]
    if have is not None and show in ("new", "got"):
        items = [i for i in items if (str(i.get(id_key)) in have) == (show == "got")]
    words = fold(q).split()
    if words:
        query = " ".join(words)
        scored = []
        for i in items:
            name = fold(i.get("name"))
            if all(w in name for w in words):
                rank = 0 if name == query else 1 if name.startswith(query) else 2 if query in name else 3
            elif all(w in fold(f"{name} {i.get('genre') or ''} {i.get('cast') or ''}") for w in words):
                rank = 4  # found in the genre or cast, not the title
            else:
                continue
            scored.append((rank, i))
        if sort in SORTS:
            scored.sort(key=lambda r: (r[0] > 3, SORTS[sort](r[1])))
        else:
            scored.sort(key=lambda r: r[0])
        items = [i for _, i in scored]
    elif sort in SORTS:
        items = sorted(items, key=SORTS[sort])
    return items[offset:offset + limit], len(items)


def page_args():
    a = request.args
    try:
        offset, limit = max(0, int(a.get("offset") or 0)), min(200, max(1, int(a.get("limit") or 60)))
    except ValueError:
        abort(400, "offset and limit must be numbers")
    return dict(q=a.get("q"), lang=a.get("lang"), cat=a.get("cat") or None, sort=a.get("sort"),
                show=a.get("show"), offset=offset, limit=limit)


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


# ---------------------------------------------------------------- library
# What has been downloaded. Kept apart from the queue, so "Clear finished"
# doesn't forget it. Keyed by the file's absolute path.

library = {}


def save_library():
    with lock:
        data = list(library.values())
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = LIBRARY_FILE + ".tmp"
    with open(tmp, "w") as f:
        json.dump(data, f)
    os.replace(tmp, LIBRARY_FILE)


def guess_root(job):
    """The folder that was chosen for a job, for jobs from before we stored it."""
    folder = os.path.dirname(job["path"])
    if job["kind"] == "episode" and re.fullmatch(r"Season \d+", os.path.basename(folder)):
        return os.path.dirname(os.path.dirname(folder))
    return folder


def add_to_library(job):
    path = os.path.realpath(job["path"])  # as resolve() gives it, for deleting
    if not os.path.isfile(path):
        return False
    entry = {"path": path, "kind": job["kind"], "stream_id": str(job.get("stream_id")),
             "series_id": job.get("series_id"), "series": job.get("series"),
             "season": job.get("season"), "num": job.get("num"), "label": job.get("label"),
             "file": job.get("file") or os.path.basename(path),
             "root": job.get("root") or guess_root(job),
             "size": os.path.getsize(path), "added": time.time()}
    if job["kind"] == "episode" and entry["series"] is None:  # older jobs: "Series · S01E02"
        name, _, tag = (job.get("label") or "").rpartition(" · ")
        m = re.fullmatch(r"S(\d+)E(\d+)", tag)
        entry.update(series=name or None, season=int(m[1]) if m else None,
                     num=int(m[2]) if m else None)
    with lock:
        library[path] = entry
    return True


def load_library():
    try:
        with open(LIBRARY_FILE) as f:
            library.update((e["path"], e) for e in json.load(f))
    except (OSError, ValueError):
        pass
    # Downloads finished before the library existed are only in the queue.
    added = [add_to_library(j) for j in jobs
             if j.get("status") == "done" and os.path.realpath(j["path"]) not in library]
    if any(added):
        save_library()


def prune_library():
    """Forget files that were deleted outside the app."""
    with lock:
        gone = [p for p in library if not os.path.isfile(p)]
        for p in gone:
            del library[p]
    if gone:
        save_library()


def remove_empty_dirs(path, root):
    """Remove the folders above path that are now empty, up to (not including) root."""
    root = os.path.realpath(root)
    d = os.path.dirname(path)
    while d != root and d != DOWNLOAD_ROOT and d.startswith(root + os.sep):
        try:
            os.rmdir(d)  # fails if anything is left in it
        except OSError:
            return
        d = os.path.dirname(d)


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
            if add_to_library(job):
                save_library()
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
            if add_to_library(job):
                save_library()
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
    if "refresh_every" in body:
        if body["refresh_every"] not in (0, 6, 12, 24):
            abort(400, "Unknown refresh schedule")
        cfg["refresh_every"] = body["refresh_every"]
    if "refresh_at" in body:
        if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", str(body["refresh_at"])):
            abort(400, "Enter the refresh time as HH:MM")
        cfg["refresh_at"] = body["refresh_at"]
    if "timezone" in body:
        cfg["timezone"] = str(body["timezone"])
        if timezone(cfg).key != cfg["timezone"]:
            abort(400, "Unknown time zone")
    cfg["server"] = normalize_server(cfg["server"])
    for k in DIR_KEYS:
        if cfg[k]:
            cfg[k] = relpath(resolve(cfg[k]))
    save_config(cfg)
    if [cfg[k] for k in ACCOUNT_KEYS] != account:
        clear_catalogues()
    return get_config()


@app.get("/api/refresh")
def refresh_status():
    cfg = load_config()
    saved = [saved_catalogue((cfg["server"], cfg["username"], a)) for a in CATALOGUES]
    slots = refresh_slots(cfg, time.time())
    return jsonify(running=refresh_state["running"], error=refresh_state["error"],
                   updated=min(s[0] for s in saved) if all(saved) else None,
                   next=slots[1] if slots else None)


@app.post("/api/refresh")
def refresh_now():
    cfg = load_config()
    if not cfg["server"] or not cfg["username"]:
        return fail("Set your server, username and password in Settings first.", 400)
    start_refresh()
    return refresh_status()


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


def downloaded_ids(kind):
    """Ids of series with downloaded episodes, or of downloaded movies."""
    with lock:
        if kind == "movie":
            return {str(e.get("stream_id")) for e in library.values() if e["kind"] == "movie"}
        return {str(e.get("series_id")) for e in library.values()
                if e["kind"] == "episode" and e.get("series_id")}


def text(value):
    """Providers send lists, None or "" for missing fields: always a plain string."""
    if isinstance(value, list):
        value = ", ".join(str(v) for v in value if v)
    return str(value or "").strip()


def trailer(value):
    """A YouTube link from the id (or full link) providers send."""
    value = text(value)
    if re.fullmatch(r"[\w-]{6,20}", value):
        return f"https://www.youtube.com/watch?v={value}"
    return value if value.startswith("https://") else ""


def first(value):
    """The first picture, when the provider sends a list of them."""
    if isinstance(value, list):
        value = next((v for v in value if v), "")
    return text(value)


def duration(secs, fallback=""):
    secs = number(secs)
    if not secs:
        return text(fallback)
    h, m = divmod(round(secs / 60), 60)
    return f"{h} h {m:02} min" if h else f"{m} min"


def summary(item, kind):
    """What a tile shows."""
    if kind == "series":
        out = {"id": item.get("series_id"), "cover": item.get("cover")}
    else:
        out = {"id": item.get("stream_id"), "cover": item.get("stream_icon"),
               "ext": item.get("container_extension") or "mp4"}
    return {**out, "name": item.get("name"), "year": year(item), "rating": rating(item),
            "genre": text(item.get("genre")), "category": item.get("_cat") or "",
            "added": added(item) or None}


@app.get("/api/series")
def list_series():
    try:
        items = cached(load_config(), "get_series")
    except Exception as e:
        return fail(str(e))
    page, total = browse(items, have=downloaded_ids("episode"), id_key="series_id", **page_args())
    return jsonify(total=total, items=[summary(s, "series") for s in page])


@app.get("/api/series/<sid>")
def series_info(sid):
    try:
        info = xtream(load_config(), action="get_series_info", series_id=sid)
    except Exception as e:
        return fail(str(e))
    if not isinstance(info, dict):
        return fail("The server did not send this series.")
    about = {}  # what the provider says about each season
    for s in info.get("seasons") or []:
        if isinstance(s, dict) and number(s.get("season_number")) is not None:
            about[int(number(s["season_number"]))] = s
    raw = info.get("episodes") or {}
    groups = raw.values() if isinstance(raw, dict) else raw
    seasons = {}
    for ep in (e for g in groups for e in (g or []) if isinstance(e, dict)):
        s = int(number(ep.get("season")) or 0)
        details = ep.get("info") if isinstance(ep.get("info"), dict) else {}
        seasons.setdefault(s, []).append({
            "id": ep.get("id"), "num": int(number(ep.get("episode_num")) or 0),
            "title": ep.get("title") or "", "ext": ep.get("container_extension") or "mp4",
            "duration": duration(details.get("duration_secs"), details.get("duration")),
            "plot": text(details.get("plot") or details.get("overview")),
            "image": first(details.get("movie_image") or details.get("cover_big")),
            "aired": text(details.get("releasedate") or details.get("air_date"))[:10],
            "rating": rating(details),
        })
    meta = info.get("info") if isinstance(info.get("info"), dict) else {}
    # The playlist knows the category, the details often don't.
    cfg = load_config()
    listed = next((i for i in (saved_catalogue((cfg["server"], cfg["username"], "get_series")) or (0, []))[1]
                   if str(i.get("series_id")) == str(sid)), {})
    out = []
    for s, eps in sorted(seasons.items()):
        a = about.get(s, {})
        out.append({"season": s, "name": text(a.get("name")), "overview": text(a.get("overview")),
                    "aired": text(a.get("air_date"))[:10],
                    "cover": first(a.get("cover_big") or a.get("cover")),
                    "episodes": sorted(eps, key=lambda e: e["num"])})
    return jsonify(name=meta.get("name") or listed.get("name"), cover=meta.get("cover") or listed.get("cover"),
                   plot=text(meta.get("plot")), genre=text(meta.get("genre")),
                   cast=text(meta.get("cast")), director=text(meta.get("director")),
                   year=year(meta) or year(listed), released=text(meta.get("releaseDate"))[:10],
                   rating=rating(meta) or rating(listed),
                   runtime=duration(number(meta.get("episode_run_time")) and number(meta["episode_run_time"]) * 60),
                   backdrop=first(meta.get("backdrop_path")), trailer=trailer(meta.get("youtube_trailer")),
                   category=listed.get("_cat") or "", seasons=out)


@app.get("/api/movies")
def list_movies():
    try:
        items = cached(load_config(), "get_vod_streams")
    except Exception as e:
        return fail(str(e))
    page, total = browse(items, have=downloaded_ids("movie"), id_key="stream_id", **page_args())
    return jsonify(total=total, items=[summary(m, "movies") for m in page])


@app.get("/api/movies/<mid>")
def movie_info(mid):
    cfg = load_config()
    listed = next((i for i in (saved_catalogue((cfg["server"], cfg["username"], "get_vod_streams")) or (0, []))[1]
                   if str(i.get("stream_id")) == str(mid)), {})
    try:
        info = xtream(cfg, action="get_vod_info", vod_id=mid)
    except Exception as e:
        return fail(str(e))
    if not isinstance(info, dict):
        info = {}
    meta = info.get("info") if isinstance(info.get("info"), dict) else {}
    data = info.get("movie_data") if isinstance(info.get("movie_data"), dict) else {}
    video = meta.get("video") if isinstance(meta.get("video"), dict) else {}
    audio = meta.get("audio") if isinstance(meta.get("audio"), dict) else {}
    height = number(video.get("height"))
    quality = ([f"{int(height)}p" if height else "", text(video.get("codec_name")).upper(),
                text(audio.get("codec_name")).upper(),
                f"{int(number(audio['channels']))} ch" if number(audio.get("channels")) else ""])
    return jsonify(
        id=mid, name=data.get("name") or listed.get("name") or meta.get("name"),
        cover=meta.get("movie_image") or meta.get("cover_big") or listed.get("stream_icon"),
        ext=data.get("container_extension") or listed.get("container_extension") or "mp4",
        plot=text(meta.get("plot") or meta.get("description")), genre=text(meta.get("genre")),
        cast=text(meta.get("cast") or meta.get("actors")), director=text(meta.get("director")),
        country=text(meta.get("country")), year=year(meta) or year(listed),
        released=text(meta.get("releasedate") or meta.get("release_date"))[:10],
        rating=rating(meta) or rating(listed), duration=duration(meta.get("duration_secs"), meta.get("duration")),
        backdrop=first(meta.get("backdrop_path")), trailer=trailer(meta.get("youtube_trailer")),
        quality=" · ".join(q for q in quality if q), category=listed.get("_cat") or "",
        added=added(data) or added(listed) or None)


@app.get("/api/categories/<kind>")
def list_categories(kind):
    """The provider's categories that have something in them, with how many."""
    action = {"series": "get_series", "movies": "get_vod_streams"}.get(kind) or abort(404)
    cfg = load_config()
    saved = saved_catalogue((cfg["server"], cfg["username"], action))
    counts, names = Counter(), {}
    for i in (saved[1] if saved else []):
        if i.get("_cat"):
            cid = str(i.get("category_id"))
            counts[cid] += 1
            names[cid] = i["_cat"]
    return jsonify(sorted(({"id": c, "name": names[c], "count": n} for c, n in counts.items()),
                          key=lambda c: fold(c["name"])))


@app.get("/api/languages/<kind>")
def list_languages(kind):
    """Languages in our copy of the playlist; "other" is everything we can't place."""
    action = {"series": "get_series", "movies": "get_vod_streams"}.get(kind) or abort(404)
    cfg = load_config()
    saved = saved_catalogue((cfg["server"], cfg["username"], action))
    counts = Counter(i.get("_lang", "") for i in saved[1]) if saved else {}
    other = counts.pop("", 0)
    langs = [{"id": k, "name": k, "count": n} for k, n in sorted(counts.items())]
    if langs and other:
        langs.append({"id": "other", "name": "Other / unknown", "count": other})
    return jsonify(langs)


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
                extra = {"series_id": str(it.get("series_id") or "") or None,
                         "series": it.get("series") or "Series", "season": season, "num": num}
            else:
                fname = f"{safe_name(it.get('title') or 'Movie')}.{ext}"
                folder, label, kind, extra = dest, it.get("title") or "Movie", "movie", {}
            path = os.path.join(folder, fname)
            if path in existing:
                continue
            jobs.append({"id": uuid.uuid4().hex[:12], "kind": kind, "stream_id": str(it.get("id")),
                         "ext": ext, "label": label, "file": fname, "path": path,
                         "folder": relpath(folder), "root": dest, "status": "queued", "error": None,
                         "done": 0, "total": 0, "speed": 0, "added": time.time(), **extra})
            existing.add(path)
            added += 1
    save_queue(force=True)
    wake.set()
    return jsonify(added=added)


@app.get("/api/queue")
def get_queue():
    with lock:
        return jsonify(root=DOWNLOAD_ROOT,
                       jobs=[{k: v for k, v in j.items()
                              if not k.startswith("_") and k not in ("path", "root")}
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


@app.get("/api/library")
def get_library():
    prune_library()
    with lock:
        items = [{"id": relpath(e["path"]), "folder": relpath(os.path.dirname(e["path"])),
                  **{k: e.get(k) for k in ("kind", "stream_id", "series_id", "series", "season",
                                           "num", "label", "file", "size", "added")}}
                 for e in library.values()]
    return jsonify(items)


@app.post("/api/library/delete")
def delete_downloads():
    """Delete downloaded files from disk. Only files the app downloaded itself."""
    paths = (request.get_json(force=True) or {}).get("ids") or []
    deleted, errors = 0, []
    for rel in paths:
        path = resolve(rel)
        with lock:
            entry = library.get(path)
            if not entry:
                continue
            if any(os.path.realpath(j["path"]) == path and j["status"] in ("queued", "downloading")
                   for j in jobs):
                errors.append(f"{entry['file']} is being downloaded again")
                continue
        try:
            os.remove(path)
        except FileNotFoundError:
            pass
        except OSError as e:
            errors.append(f"{entry['file']}: {e.strerror}")
            continue
        remove_empty_dirs(path, entry["root"])
        with lock:
            library.pop(path, None)
            jobs[:] = [j for j in jobs
                       if not (os.path.realpath(j["path"]) == path and j["status"] == "done")]
        deleted += 1
    save_library()
    save_queue(force=True)
    return jsonify(deleted=deleted, errors=errors)


# ---------------------------------------------------------------- start

load_queue()
load_library()
threading.Thread(target=worker, daemon=True).start()

if __name__ == "__main__":
    from waitress import serve
    port = int(os.environ.get("PORT", 8080))
    threading.Thread(target=scheduler, daemon=True).start()
    print(f"Xtream Downloader on port {port}, downloads in {DOWNLOAD_ROOT}", flush=True)
    serve(app, host="0.0.0.0", port=port, threads=8)
