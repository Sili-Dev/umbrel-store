"""Run from src/xtream-downloader with: python -m unittest discover tests"""

import importlib
import json
import os
import sys
import tempfile
import threading
import time
import unittest
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "app"))

DELAY = 1.0   # how long the fake provider takes to send its catalogue
FAST = 0.5    # a page load that did not wait for the provider


class Provider(BaseHTTPRequestHandler):
    hits = 0
    reply = []
    details = {}  # what get_series_info and get_vod_info answer

    def do_GET(self):
        if "_info" in self.path:
            body = json.dumps(Provider.details).encode()
        elif "_categories" in self.path:
            body = json.dumps([{"category_id": "1", "category_name": "DE | Drama"}]).encode()
        else:
            Provider.hits += 1
            body = json.dumps(Provider.reply).encode()
            time.sleep(DELAY)
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


class CatalogueCacheTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Provider)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        os.environ["DATA_DIR"] = tmp.name
        os.environ["DOWNLOAD_ROOT"] = tmp.name
        self.provide("Old show")
        self.start_app()
        self.mod.save_config({**self.mod.DEFAULT_CONFIG, "username": "u", "password": "p",
                              "server": f"http://127.0.0.1:{self.server.server_port}"})
        self.assertEqual(self.load()[0], ["Old show"])
        Provider.hits = 0

    def start_app(self):
        sys.modules.pop("app", None)
        self.mod = importlib.import_module("app")
        self.client = self.mod.app.test_client()

    def provide(self, *names):
        Provider.reply = [{"series_id": i, "name": n} for i, n in enumerate(names)]

    def load(self):
        start = time.time()
        r = self.client.get("/api/series")
        self.assertEqual(r.status_code, 200, r.get_json())
        return [s["name"] for s in r.get_json()["items"]], time.time() - start

    def idle(self, hours=25):
        """Pretend the page was left alone for this long."""
        real = time.time
        self.addCleanup(setattr, time, "time", real)
        time.time = lambda: real() + hours * 3600

    def wait(self):
        """Wait for a refresh to end and return its final status."""
        while (status := self.client.get("/api/refresh").get_json())["running"]:
            time.sleep(0.05)
        return status

    def test_load_after_idle_is_fast(self):
        self.idle()
        names, took = self.load()
        self.assertLess(took, FAST)
        self.assertEqual(names, ["Old show"])

    def test_schedule_refreshes_once_per_slot(self):
        self.provide("New show")
        self.mod.start_refresh(only_due=True)   # movies were never loaded, so they are due
        self.wait()
        self.assertEqual(Provider.hits, 1)
        self.idle()
        self.mod.start_refresh(only_due=True)
        self.assertLess(self.load()[1], FAST)   # still usable meanwhile
        self.assertIsNone(self.wait()["error"])
        self.mod.start_refresh(only_due=True)
        self.wait()
        self.assertEqual(Provider.hits, 3)
        self.assertEqual(self.load()[0], ["New show"])

    def test_schedule_off(self):
        self.client.post("/api/config", json={"refresh_every": 0})
        self.idle(1000)
        self.mod.start_refresh(only_due=True)
        self.assertIsNone(self.wait()["next"])
        self.assertEqual(Provider.hits, 0)

    def test_manual_refresh(self):
        self.provide("New show")
        self.assertTrue(self.client.post("/api/refresh").get_json()["running"])
        self.client.post("/api/refresh")        # a second click changes nothing
        self.assertIsNone(self.wait()["error"])
        self.assertEqual(Provider.hits, 2)
        self.assertEqual(self.load()[0], ["New show"])

    def test_slots_follow_the_time_zone(self):
        def slots(now, **cfg):
            cfg = {**self.mod.DEFAULT_CONFIG, "timezone": "Europe/Zurich", **cfg}
            return [datetime.fromtimestamp(s, self.mod.timezone(cfg)).strftime("%d %H:%M")
                    for s in self.mod.refresh_slots(cfg, datetime.fromisoformat(now).timestamp())]
        self.assertEqual(slots("2026-12-12T02:59:00+00:00"), ["11 04:00", "12 04:00"])
        self.assertEqual(slots("2026-12-12T03:00:00+00:00"), ["12 04:00", "13 04:00"])
        self.assertEqual(slots("2026-07-12T02:00:00+00:00"), ["12 04:00", "13 04:00"])  # summer
        self.assertEqual(slots("2026-03-28T12:00:00+00:00"), ["28 04:00", "29 04:00"])  # clocks change
        self.assertEqual(slots("2026-12-12T00:00:00+00:00", refresh_every=6, refresh_at="20:30"),
                         ["11 20:30", "12 02:30"])

    def test_rejects_bad_schedules(self):
        for bad in ({"refresh_every": 5}, {"refresh_at": "25:00"}, {"refresh_at": ""},
                    {"timezone": "Mars/Base"}, {"timezone": "../x"}):
            self.assertEqual(self.client.post("/api/config", json=bad).status_code, 400, bad)

    def test_language_filter(self):
        Provider.reply = [{"series_id": 1, "stream_id": 1, "name": "Dark", "category_id": "1"},
                          {"series_id": 2, "stream_id": 2, "name": "EN - Dark"},
                          {"series_id": 3, "stream_id": 3, "name": "Darker"}]
        self.client.post("/api/refresh")
        self.wait()
        self.start_app()                        # languages survive a restart
        for kind in ("series", "movies"):
            def names(query):
                return [i["name"] for i in self.client.get(f"/api/{kind}?{query}").get_json()["items"]]
            langs = self.client.get(f"/api/languages/{kind}").get_json()
            self.assertEqual([(x["id"], x["count"]) for x in langs],
                             [("English", 1), ("German", 1), ("other", 1)])
            self.assertEqual(names("lang=German&q=dark"), ["Dark"])
            self.assertEqual(names("lang=other"), ["Darker"])
            self.assertEqual(len(names("lang=")), 3)

    def test_browse(self):
        Provider.reply = [
            {"series_id": 1, "stream_id": 1, "name": "Amélie (2001)", "category_id": "1",
             "rating": "7.9", "added": "100", "genre": "Comedy"},
            {"series_id": 2, "stream_id": 2, "name": "Zombieland", "rating_5based": 4,
             "releaseDate": "2009-10-02", "added": "300", "genre": "Horror, Comedy"},
            {"series_id": 3, "stream_id": 3, "name": "Brazil", "rating": "0", "added": "200"}]
        self.client.post("/api/refresh")
        self.wait()
        for kind in ("series", "movies"):
            def get(query=""):
                return self.client.get(f"/api/{kind}?{query}").get_json()
            def names(query=""):
                return [i["name"] for i in get(query)["items"]]
            self.assertEqual(names("q=amelie"), ["Amélie (2001)"])          # accents don't matter
            self.assertEqual(set(names("q=comedy")), {"Amélie (2001)", "Zombieland"})  # genre
            self.assertEqual(names("sort=name"), ["Amélie (2001)", "Brazil", "Zombieland"])
            self.assertEqual(names("sort=added"), ["Zombieland", "Brazil", "Amélie (2001)"])
            self.assertEqual(names("sort=rating"), ["Zombieland", "Amélie (2001)", "Brazil"])
            self.assertEqual(names("sort=year"), ["Zombieland", "Amélie (2001)", "Brazil"])
            self.assertEqual(names("cat=1"), ["Amélie (2001)"])
            page = get("sort=name&offset=1&limit=1")
            self.assertEqual((page["total"], [i["name"] for i in page["items"]]), (3, ["Brazil"]))
            first = get("sort=name")["items"][0]
            self.assertEqual((first["year"], first["rating"], first["category"]), ("2001", 7.9, "DE | Drama"))
            self.assertEqual(get("sort=name")["items"][2]["rating"], 8.0)   # 5-based, out of 10
            cats = self.client.get(f"/api/categories/{kind}").get_json()
            self.assertEqual(cats, [{"id": "1", "name": "DE | Drama", "count": 1}])

    def test_hide_downloaded(self):
        Provider.reply = [{"series_id": 1, "stream_id": 1, "name": "Got it"},
                          {"series_id": 2, "stream_id": 2, "name": "New"}]
        self.client.post("/api/refresh")
        self.wait()
        self.mod.library["/x"] = {"path": "/x", "kind": "movie", "stream_id": "1"}
        self.mod.library["/y"] = {"path": "/y", "kind": "episode", "series_id": "1"}
        for kind in ("series", "movies"):
            for show, expect in (("new", ["New"]), ("got", ["Got it"]), ("", ["Got it", "New"])):
                got = self.client.get(f"/api/{kind}?sort=name&show={show}").get_json()["items"]
                self.assertEqual([i["name"] for i in got], expect, (kind, show))

    def test_details(self):
        Provider.details = {
            "info": {"name": "Dark", "plot": "Time travel.", "cast": "Louis Hofmann", "genre": "Drama",
                     "releaseDate": "2017-12-01", "rating": "8.7", "backdrop_path": ["", "https://x/b.jpg"],
                     "youtube_trailer": "ESEUoa-mz2c", "episode_run_time": "60",
                     "duration_secs": 5400, "video": {"height": 1080, "codec_name": "h264"},
                     "audio": {"codec_name": "aac", "channels": 2}},
            "seasons": [{"season_number": 1, "name": "Season 1", "overview": "It begins."}],
            "episodes": {"1": [{"id": "9", "episode_num": "2", "title": "Lies", "season": "1",
                                "info": {"plot": "A boy is gone.", "duration_secs": 3000,
                                         "releasedate": "2017-12-01", "movie_image": "https://x/e.jpg"}}]},
            "movie_data": {"stream_id": 5, "name": "Dark the movie", "container_extension": "mkv"}}
        s = self.client.get("/api/series/1").get_json()
        self.assertEqual((s["year"], s["rating"], s["backdrop"], s["runtime"]),
                         ("2017", 8.7, "https://x/b.jpg", "1 h 00 min"))
        self.assertEqual(s["trailer"], "https://www.youtube.com/watch?v=ESEUoa-mz2c")
        self.assertEqual(s["seasons"][0]["overview"], "It begins.")
        ep = s["seasons"][0]["episodes"][0]
        self.assertEqual((ep["num"], ep["plot"], ep["duration"], ep["image"]),
                         (2, "A boy is gone.", "50 min", "https://x/e.jpg"))
        m = self.client.get("/api/movies/5").get_json()
        self.assertEqual((m["name"], m["ext"], m["duration"], m["quality"], m["cast"]),
                         ("Dark the movie", "mkv", "1 h 30 min", "1080p · H264 · AAC · 2 ch", "Louis Hofmann"))

    def test_load_after_restart_is_fast(self):
        self.start_app()
        names, took = self.load()
        self.assertLess(took, FAST)
        self.assertEqual(names, ["Old show"])

    def test_changing_a_folder_keeps_the_catalogue(self):
        self.client.post("/api/config", json={"series_dir": "TV"})
        self.assertLess(self.load()[1], FAST)

    def test_changing_the_account_drops_the_catalogue(self):
        self.provide("Other account")
        self.client.post("/api/config", json={"username": "someone-else"})
        self.assertEqual(self.load()[0], ["Other account"])

    def test_failed_refresh_keeps_the_old_catalogue(self):
        Provider.reply = {"user_info": {"auth": 0}}
        self.idle()
        self.mod.start_refresh(only_due=True)
        self.assertIn("did not send a list", self.wait()["error"])
        hits = Provider.hits
        self.mod.start_refresh(only_due=True)   # waits before trying again
        self.wait()
        self.assertEqual(Provider.hits, hits)
        self.assertEqual(self.load()[0], ["Old show"])


if __name__ == "__main__":
    unittest.main()
