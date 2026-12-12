"""
Work out the language of a series or movie.

Xtream servers have no language field. Providers write it into the category
("DE | Action", "Movies [FR]", "Filme Deutsch") or the title ("EN - Foo").
"""

import re

# language: codes (also of countries), then names as providers write them
LANGUAGES = {
    "Albanian": ("AL ALB SQ", "albanian shqip"),
    "Arabic": ("AR ARA ARB", "arabic arabisch arabe عربي"),
    "Bosnian": ("BA BIH BS", "bosnian bosanski"),
    "Bulgarian": ("BG BUL", "bulgarian"),
    "Chinese": ("CN CHI ZH", "chinese"),
    "Croatian": ("HR CRO HRV", "croatian hrvatski"),
    "Czech": ("CZ CZE CS", "czech"),
    "Danish": ("DK DAN DA", "danish dansk"),
    "Dutch": ("NL NLD DUT", "dutch nederlands"),
    "English": ("EN ENG UK US USA GB", "english englisch anglais"),
    "Finnish": ("FI FIN", "finnish suomi"),
    "French": ("FR FRA FRE VF VFF", "french français francais französisch"),
    "German": ("DE GER DEU", "german deutsch allemand"),
    "Greek": ("GR GRE EL", "greek"),
    "Hebrew": ("IL HEB HE", "hebrew"),
    "Hindi": ("IN HIN HI", "hindi"),
    "Hungarian": ("HU HUN", "hungarian magyar"),
    "Italian": ("IT ITA", "italian italiano italienisch"),
    "Japanese": ("JP JPN JA", "japanese"),
    "Korean": ("KR KOR KO", "korean"),
    "Kurdish": ("KU KUR", "kurdish"),
    "Macedonian": ("MK MKD", "macedonian"),
    "Norwegian": ("NO NOR", "norwegian norsk"),
    "Persian": ("IR FA PER", "persian farsi"),
    "Polish": ("PL POL", "polish polski polnisch"),
    "Portuguese": ("PT POR BR", "portuguese português portugues"),
    "Romanian": ("RO ROU RUM", "romanian"),
    "Russian": ("RU RUS", "russian русский russisch"),
    "Serbian": ("RS SRB SR", "serbian srpski"),
    "Slovak": ("SK SVK", "slovak"),
    "Slovenian": ("SI SLO SVN", "slovenian"),
    "Spanish": ("ES ESP SPA LAT", "spanish español espanol castellano latino spanisch"),
    "Swedish": ("SE SWE SV", "swedish svenska"),
    "Turkish": ("TR TUR", "turkish türkçe turkce türkisch"),
    "Ukrainian": ("UA UKR", "ukrainian"),
}
CODES = {c: lang for lang, (codes, _) in LANGUAGES.items() for c in codes.split()}
NAMES = {n: lang for lang, (_, names) in LANGUAGES.items() for n in names.split()}
# Also ordinary words ("IN CINEMAS", "NO LIMITS"), so a space after them is not enough.
WORDS = {"IN", "NO", "IT", "HE", "HI", "US", "DA", "EL", "ES", "SE", "SI", "PER", "FIN", "DAN"}

_code = "|".join(sorted(CODES, key=len, reverse=True))
_marks = r"|┃│❘ǀ:\]\[(){}•★▎–—-"
START = re.compile(rf"^[\W_]*({_code})(?=\s*[{_marks}])")           # DE | x, [DE] x, DE - x
BRACKETS = re.compile(rf"[\[(|┃│]\s*({_code})\s*[\])|┃│]")             # x [DE], x (DE)
END = re.compile(rf"[\s|┃│:]({_code})\W*$")                            # x DE
FIRST_WORD = re.compile(rf"^[\W_]*({_code})\s")                        # DE x
NAME = re.compile(rf"(?<!\w)({'|'.join(map(re.escape, NAMES))})(?!\w)", re.IGNORECASE)
SCI_FI = re.compile(r"\bsci\W*fi\b", re.IGNORECASE)


def from_title(title):
    """Only clear marks count: a title can be 'English Teacher' or 'Made in USA'."""
    title = str(title or "")
    m = START.search(title) or BRACKETS.search(title)
    return CODES[m[1]] if m else ""


def from_category(name):
    name = SCI_FI.sub("", str(name or ""))
    found = from_title(name)
    if found:
        return found
    m = NAME.search(name)
    if m:
        return NAMES[m[1].lower()]
    for pattern in (FIRST_WORD, END):
        m = pattern.search(name)
        if m and m[1] not in WORDS:
            return CODES[m[1]]
    return ""


def add_languages(items, categories):
    """Set "_lang" on every item: a key of LANGUAGES, or "" if we can't tell.

    The category goes first: a title like "IT: Chapter Two" looks Italian.
    """
    by_id = {str(c.get("category_id")): from_category(c.get("category_name")) for c in categories}
    for item in items:
        ids = [item.get("category_id"), *(item.get("category_ids") or [])]
        item["_lang"] = (next((by_id[str(i)] for i in ids if by_id.get(str(i))), "")
                         or from_title(item.get("name")))
