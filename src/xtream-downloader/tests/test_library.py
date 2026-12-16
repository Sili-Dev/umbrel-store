"""Run from src/xtream-downloader with: python -m unittest discover tests"""

import importlib
import json
import os
import sys
import tempfile
import time
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "app"))


class LibraryTest(unittest.TestCase):
    def setUp(self):
        data, downloads = tempfile.TemporaryDirectory(), tempfile.TemporaryDirectory()
        self.addCleanup(data.cleanup)
        self.addCleanup(downloads.cleanup)
        os.environ["DATA_DIR"] = self.data = data.name
        os.environ["DOWNLOAD_ROOT"] = downloads.name
        self.root = os.path.realpath(downloads.name)
        os.makedirs(os.path.join(self.root, "TV"))

    def start_app(self):
        sys.modules.pop("app", None)
        self.mod = importlib.import_module("app")
        self.client = self.mod.app.test_client()

    def touch(self, rel, size=10):
        path = os.path.join(self.root, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(b"x" * size)
        return path

    def library(self):
        return self.client.get("/api/library").get_json()

    def wait_for_library(self, n):
        for _ in range(100):
            if len(items := self.library()) == n:
                return items
            time.sleep(0.05)
        self.fail(f"library never had {n} item(s): {self.library()}")

    def delete(self, *ids):
        return self.client.post("/api/library/delete", json={"ids": list(ids)})

    def test_episode_is_listed_and_deleted_with_its_empty_folders(self):
        self.start_app()
        # A file already at the target path is recorded without downloading.
        path = self.touch("TV/Show/Season 01/S01E02 - Pilot.mp4", 42)
        self.client.post("/api/queue", json={"dest": "TV", "items": [
            {"kind": "episode", "id": 7, "ext": "mp4", "title": "Pilot", "num": 2, "season": 1,
             "series": "Show", "series_id": 99}]})
        [item] = self.wait_for_library(1)
        self.assertEqual((item["series_id"], item["series"], item["season"], item["num"], item["size"]),
                         ("99", "Show", 1, 2, 42))
        self.assertEqual(item["stream_id"], "7")

        r = self.delete(item["id"]).get_json()
        self.assertEqual(r, {"deleted": 1, "errors": []})
        self.assertFalse(os.path.exists(path))
        self.assertFalse(os.path.exists(os.path.join(self.root, "TV", "Show")))
        self.assertTrue(os.path.isdir(os.path.join(self.root, "TV")))  # the chosen folder stays
        self.assertEqual(self.library(), [])
        self.assertEqual(self.client.get("/api/queue").get_json()["jobs"], [])
        with open(os.path.join(self.data, "library.json")) as f:
            self.assertEqual(json.load(f), [])

    def test_folder_with_other_files_is_kept(self):
        self.start_app()
        self.touch("TV/Show/Season 01/S01E01.mp4")
        other = self.touch("TV/Show/Season 01/S01E01.srt")
        self.client.post("/api/queue", json={"dest": "TV", "items": [
            {"kind": "episode", "id": 1, "title": "S01E01", "num": 1, "season": 1, "series": "Show"}]})
        [item] = self.wait_for_library(1)
        self.delete(item["id"])
        self.assertTrue(os.path.exists(other))

    def test_downloads_from_older_versions_are_found_in_the_queue(self):
        path = self.touch("TV/Show/Season 01/S01E02 - Pilot.mp4")
        movie = self.touch("Movies/Film.mkv")
        os.makedirs(self.data, exist_ok=True)
        with open(os.path.join(self.data, "queue.json"), "w") as f:
            json.dump([{"id": "a", "kind": "episode", "stream_id": "7", "label": "Show · S01E02",
                        "file": "S01E02 - Pilot.mp4", "path": path, "status": "done"},
                       {"id": "b", "kind": "movie", "stream_id": "8", "label": "Film",
                        "file": "Film.mkv", "path": movie, "status": "done"}], f)
        self.start_app()
        items = {i["kind"]: i for i in self.library()}
        ep = items["episode"]
        self.assertEqual((ep["series"], ep["season"], ep["num"], ep["series_id"]), ("Show", 1, 2, None))
        self.assertEqual(items["movie"]["label"], "Film")
        # "Clear finished" no longer forgets them
        self.client.post("/api/queue/clear")
        self.start_app()
        self.assertEqual(len(self.library()), 2)
        self.delete(ep["id"])
        self.assertFalse(os.path.exists(os.path.join(self.root, "TV", "Show")))
        self.assertTrue(os.path.isdir(os.path.join(self.root, "TV")))

    def test_only_deletes_files_it_downloaded(self):
        self.start_app()
        other = self.touch("TV/mine.mkv")
        self.assertEqual(self.delete("TV/mine.mkv").get_json()["deleted"], 0)
        self.assertTrue(os.path.exists(other))
        self.assertEqual(self.delete("../etc/passwd").status_code, 400)

    def test_files_deleted_elsewhere_drop_out(self):
        self.start_app()
        path = self.touch("Film.mkv")
        self.client.post("/api/queue", json={"dest": "", "items": [{"kind": "movie", "id": 3, "title": "Film", "ext": "mkv"}]})
        self.wait_for_library(1)
        os.remove(path)
        self.assertEqual(self.library(), [])


if __name__ == "__main__":
    unittest.main()
