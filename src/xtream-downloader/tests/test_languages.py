import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "app"))

from languages import add_languages, from_category, from_title


class LanguagesTest(unittest.TestCase):
    def test_categories(self):
        for name, lang in {
            "DE | Action": "German", "|DE| ACTION": "German", "[FR] Comédie": "French",
            "┃EN┃ NETFLIX": "English", "UK: Drama": "English", "DE - Sci-Fi": "German",
            "Movies (IT)": "Italian", "NETFLIX DE": "German", "DE ACTION": "German",
            "Filme Deutsch": "German", "SERIES TÜRKÇE": "Turkish", "IN | Bollywood": "Hindi",
            "Action": "", "SCI-FI": "", "SCI FI": "", "IN CINEMAS": "", "NO LIMITS": "",
            "MULTI | 4K": "", "TELL US": "", "Desert": "", "": "", None: "",
        }.items():
            self.assertEqual(from_category(name), lang, name)

    def test_titles(self):
        for name, lang in {
            "EN - Dark": "English", "[DE] Dark": "German", "Dark (2017) (DE)": "German",
            "Dark": "", "English Teacher": "", "No Time to Die": "", "Made in USA": "",
            "Us": "", "WALL-E": "", "X-Men": "",
        }.items():
            self.assertEqual(from_title(name), lang, name)

    def test_category_beats_title(self):
        items = [{"name": "IT: Chapter Two", "category_id": 1}, {"name": "DE - Dark", "category_id": "2"},
                 {"name": "Dark", "category_ids": [2, 1]}, {"name": "Dark"}]
        add_languages(items, [{"category_id": "1", "category_name": "EN | Horror"},
                              {"category_id": "2", "category_name": "Netflix"}])
        self.assertEqual([i["_lang"] for i in items], ["English", "German", "English", ""])


if __name__ == "__main__":
    unittest.main()
