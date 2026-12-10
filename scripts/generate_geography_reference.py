#!/usr/bin/env python3
"""Generate the TypeScript geography reference tables offline from vendored releases.

The code tables mirror the backend's geographic reference (backend `src/geo/scripts/generate_reference.py`):
current ISO 3166-1 alpha-2 countries and complete ISO 3166-2 subdivision codes of one immutable
iso-codes release.

Subdivision names, which `Intl` lacks, are generated per app language from the vendored CLDR
subdivision names. A code CLDR does not name in that language falls back to the CLDR English name,
then to the iso-codes official local name, so every table names every code of the release. A
separate table keeps the official local names, which region search also matches.

Country names are generated per app language from the vendored CLDR territory names, so pages that
put places in their URLs render the same names everywhere instead of the runtime's `Intl` data.
From those names and the subdivision names, the place slug tables give every country and
subdivision a URL slug per language, unique among the countries and among the subdivisions of one
country; names that slug alike all take their lowercase code as a suffix.

The parents table names, for each subdivision that ISO 3166-2 places inside another (`FR-75C`, Paris,
in `FR-IDF`, Île-de-France), that subdivision, so pages can nest places as deep as the release does.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import unicodedata
import xml.etree.ElementTree as ElementTree

ROOT = Path(__file__).resolve().parents[1]
RELEASE = "iso-codes-4.20.1"
SOURCE = ROOT / "reference" / RELEASE
OUTPUT_DIR = ROOT / "src/data/internal/geography/reference"
OUTPUT = OUTPUT_DIR / "isoCodes.gen.ts"
HASHES = {
    "1": "f01b812b57fba9f31ff621bf33e7c7570a01964dbeb5be2167e94decf538c89f",
    "2": "78c90ef7fc25b5c2631aac5f089bc9ff6ec22c025c05b6ddbc087a1f1be2e46a",
}

# Place pages take a country and at most three nested subdivisions in their URL
# (`MAX_PLACE_SEGMENTS` in src/features/provider-directory/lib/placeDirectory.ts).
MAX_SUBDIVISION_DEPTH = 3

CLDR_RELEASE = "cldr-46"
CLDR_SOURCE = ROOT / "reference" / CLDR_RELEASE / "subdivisions"
# The app languages (`src/i18n/languages.ts`); English is also the fallback of the others.
LANGUAGES = ("de", "en", "es", "fr", "it")
FALLBACK_LANGUAGE = "en"
CLDR_HASHES = {
    "de": "33ddcad3cd05288f746c98db9ab90f050fdf6cd8b1320ddd5ec091ebb0964803",
    "en": "3435a9b0d49160ae532d5e391a7edf06c40e3360e6891aa6cab413dff1bf405d",
    "es": "8fbae973d1288332d78d03a2648b9cdf71678c89b1a28fd0cf27bb68b66c00b2",
    "fr": "deda06f1a7418d48bcef10782ad446a167fde162a83bca8e1fad37d90e5305c2",
    "it": "22963434e71309bcfc351421bb2fe5941cdb3f7f4df877e552e229b8dbf642bf",
}
CLDR_TERRITORY_SOURCE = ROOT / "reference" / CLDR_RELEASE / "territories"
CLDR_TERRITORY_HASHES = {
    "de": "5f97bea572bbd6811c40ace8f1a6da54dcb678d54d1698b1649eba65f46fd292",
    "en": "1680061bdad3a8a6591550e70f66d5bb375a1d10473236ceeeee5243cb51b028",
    "es": "d46862b87ccf650441fb061cdfb27eec0b7c04a1d52551fedb1543e267b57a79",
    "fr": "b60e746d813d147570816b8d8cdeb3d0a71c8add955ab4adb460bf4343a68ea2",
    "it": "dde9f2d093c2b25da18a161304492ab4b40b71a86bd941d214ba8a1685852737",
}
# CLDR's default names of these carry an administrative prefix ("Sonderverwaltungsregion Hongkong");
# their short form is the place name.
SHORT_COUNTRY_NAMES = ("HK", "MO")
# German spells umlauts out in ASCII (`baden-wuerttemberg`); other languages drop the accent.
SLUG_UMLAUTS = {"de": str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue"})}
# Letters that Unicode decomposition does not reduce to ASCII, written as their usual ASCII spelling.
SLUG_LETTERS = str.maketrans(
    {"ß": "ss", "æ": "ae", "œ": "oe", "ø": "o", "đ": "d", "ð": "d", "þ": "th", "ł": "l", "ı": "i",
     "ħ": "h", "ŧ": "t", "ə": "e", "ǝ": "e", "ŋ": "ng"}
)
# CLDR marks names that repeat another name (`Savanes²`) or of defunct units (`Centar †`).
CLDR_MARKERS = re.compile(r"[\s\"]*[¹²³⁰-⁹†\"]+[\s\"]*$")


def load_records(source: Path = SOURCE) -> dict:
    records = {}
    for part, digest in HASHES.items():
        raw = (source / f"iso_3166-{part}.json").read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(f"Reference part {part} changed; add a new release instead")
        records[part] = json.loads(raw)[f"3166-{part}"]
    return records


def clean_cldr_name(name: str) -> str:
    """Drops CLDR's markers and capitalizes names CLDR writes for mid-sentence use."""
    name = CLDR_MARKERS.sub("", " ".join(name.split()))
    return name[:1].upper() + name[1:] if name[:1].islower() else name


def load_cldr_names(source: Path = CLDR_SOURCE) -> dict[str, dict[str, str]]:
    """CLDR subdivision names per language, keyed by CLDR id (`deby`)."""
    names = {}
    for language, digest in CLDR_HASHES.items():
        raw = (source / f"{language}.xml").read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(f"CLDR subdivisions {language} changed; add a new release instead")
        root = ElementTree.fromstring(raw)
        names[language] = {
            element.get("type"): clean_cldr_name(element.text or "")
            for element in root.iter("subdivision")
            if element.get("type") and element.get("alt") is None and (element.text or "").strip()
        }
    return names


def load_cldr_country_names(source: Path = CLDR_TERRITORY_SOURCE) -> dict[str, dict[str, str]]:
    """CLDR territory names per language, keyed by region code, short forms of `SHORT_COUNTRY_NAMES`."""
    names = {}
    for language, digest in CLDR_TERRITORY_HASHES.items():
        raw = (source / f"{language}.json").read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(f"CLDR territories {language} changed; add a new release instead")
        territories = json.loads(raw)["main"][language]["localeDisplayNames"]["territories"]
        names[language] = {
            code: " ".join(name.split())
            for code, name in territories.items()
            if "-alt-" not in code and name.strip()
        }
        for code in SHORT_COUNTRY_NAMES:
            if territories.get(f"{code}-alt-short", "").strip():
                names[language][code] = " ".join(territories[f"{code}-alt-short"].split())
    return names


def country_names(records: dict, cldr_countries: dict, language: str) -> dict[str, str]:
    """Alpha-2 code → name in `language`, falling back to English, then to the release's name."""
    chain = [cldr_countries[language], cldr_countries[FALLBACK_LANGUAGE]]
    return {
        row["alpha_2"]: next((names[row["alpha_2"]] for names in chain if names.get(row["alpha_2"])), row["name"])
        for row in sorted(records["1"], key=lambda row: row["alpha_2"])
    }


# Abbreviations of single letters (`U.S.`, `D.C.`) and possessive or glottal apostrophes before a
# final `s` (`Hawke’s Bay`, `Ra’s al Khaimah`) stay in their word; elisions keep their hyphen
# (`Côte d’Ivoire` → `cote-d-ivoire`).
SLUG_ABBREVIATION = re.compile(r"\b(?:[^\W\d_]\.){2,}")
SLUG_POSSESSIVE = re.compile(r"(?<=[^\W\d_])['’ʼ](?=s\b)")


def slugify(name: str, language: str) -> str:
    """Lowercase ASCII words joined by hyphens: `Côte d’Ivoire` → `cote-d-ivoire`."""
    name = SLUG_ABBREVIATION.sub(lambda match: match.group(0).replace(".", ""), name)
    name = SLUG_POSSESSIVE.sub("", name)
    lowered = unicodedata.normalize("NFC", name.lower()).translate(SLUG_UMLAUTS.get(language, {}))
    letters = unicodedata.normalize("NFKD", lowered.translate(SLUG_LETTERS))
    ascii_name = "".join(char for char in letters if not unicodedata.combining(char))
    return re.sub(r"[^a-z0-9]+", "-", ascii_name).strip("-")


def unique_slugs(names: dict[str, str], language: str, suffix_of) -> dict[str, str]:
    """Code → slug of one level; codes whose names slug alike all append `-<suffix_of(code)>`.

    A name without any ASCII letter or digit slugs to the code suffix alone. The suffix is the
    code's own, so a slug never depends on which other codes share its name.
    """
    slugs = {code: slugify(name, language) or suffix_of(code) for code, name in names.items()}
    counts: dict[str, int] = {}
    for slug in slugs.values():
        counts[slug] = counts.get(slug, 0) + 1
    resolved = {
        code: f"{slug}-{suffix_of(code)}" if counts[slug] > 1 else slug for code, slug in slugs.items()
    }
    if len(set(resolved.values())) != len(resolved):
        raise ValueError("Place slugs are not unique after suffixing colliding names")
    return resolved


def place_slugs(
    country_names_: dict[str, str], subdivision_names_: dict[str, str], language: str
) -> tuple[dict, dict]:
    """Country slugs unique among countries; subdivision slugs unique within their country."""
    countries = unique_slugs(country_names_, language, lambda code: code.lower())
    subdivisions: dict[str, str] = {}
    by_country: dict[str, dict[str, str]] = {}
    for code, name in subdivision_names_.items():
        by_country.setdefault(code[:2], {})[code] = name
    for names in by_country.values():
        subdivisions.update(unique_slugs(names, language, lambda code: code[3:].lower()))
    return countries, dict(sorted(subdivisions.items()))


def cldr_id(code: str) -> str:
    return code.replace("-", "").lower()


def render(records: dict) -> str:
    countries = sorted(row["alpha_2"] for row in records["1"])
    subdivisions = sorted(row["code"] for row in records["2"])
    if len(countries) != 249 or len(countries) != len(set(countries)):
        raise ValueError("Country release is incomplete or contains duplicate codes")
    if len(subdivisions) != len(set(subdivisions)):
        raise ValueError("Subdivision release contains duplicate codes")
    if not all(re.fullmatch(r"[A-Z]{2}-[A-Z0-9]{1,3}", code) for code in subdivisions):
        raise ValueError("Subdivision release contains malformed codes")
    if not all(code[:2] in countries for code in subdivisions):
        raise ValueError("Subdivision release contains an unrecognized country")

    by_country: dict[str, list[str]] = {}
    for code in subdivisions:
        by_country.setdefault(code[:2], []).append(code[3:])

    lines = [
        f"// Generated by scripts/generate_geography_reference.py from reference/{RELEASE}; do not edit.",
        "// SPDX-FileCopyrightText: 2016 Dr. Tobias Quathamer <toddy@debian.org>",
        "// SPDX-License-Identifier: LGPL-2.1-or-later",
        "",
        f'export const ISO_CODES_RELEASE = "{RELEASE}";',
        "",
        "/** Current ISO 3166-1 alpha-2 country codes, sorted. */",
        "export const ISO_COUNTRY_CODES: readonly string[] = [",
    ]
    lines.extend(f'    "{code}",' for code in countries)
    lines.append("];")
    lines.append("")
    lines.append("/** ISO 3166-2 subdivision suffixes by country, space separated and sorted. */")
    lines.append("export const ISO_SUBDIVISION_SUFFIXES: Readonly<Record<string, string>> = {")
    lines.extend(f'    {country}: "{" ".join(codes)}",' for country, codes in by_country.items())
    lines.append("};")
    return "\n".join(lines) + "\n"


def subdivision_parents(records: dict) -> dict[str, str]:
    """Code → the code of the subdivision ISO 3166-2 places it in, for nested subdivisions only."""
    codes = {row["code"] for row in records["2"]}
    parents = {row["code"]: row["parent"] for row in records["2"] if row.get("parent")}
    for code, parent in parents.items():
        if parent not in codes or parent[:2] != code[:2] or parent == code:
            raise ValueError(f"Subdivision {code} has an unknown parent {parent}")
    for code in parents:
        seen = {code}
        while code in parents:
            code = parents[code]
            if code in seen:
                raise ValueError(f"Subdivision parents form a cycle at {code}")
            seen.add(code)
        if len(seen) > MAX_SUBDIVISION_DEPTH:
            raise ValueError(f"Subdivision {code} nests deeper than place URLs allow")
    return dict(sorted(parents.items()))


def local_subdivision_names(records: dict) -> dict[str, str]:
    """Code → official local name of the iso-codes release (`Bayern`)."""
    names = {row["code"]: " ".join(row["name"].split()) for row in records["2"]}
    if not all(names.values()):
        raise ValueError("Subdivision release contains a code without a name")
    return dict(sorted(names.items()))


def subdivision_names(records: dict, cldr: dict, language: str) -> dict[str, str]:
    """Code → name in `language`, falling back to English, then to the official local name."""
    local = local_subdivision_names(records)
    chain = [cldr[language], cldr[FALLBACK_LANGUAGE]]
    return {
        code: next((names[cldr_id(code)] for names in chain if names.get(cldr_id(code))), name)
        for code, name in local.items()
    }


def render_key(code: str) -> str:
    """Quotes an object key only where TypeScript needs it, as the formatter does (`DE`, `"DE-BY"`)."""
    return code if re.fullmatch(r"[A-Za-z_$][A-Za-z0-9_$]*", code) else json.dumps(code)


def render_entries(constant: str, entries: dict[str, str], doc: str) -> list[str]:
    lines = [f"/** {doc} */", f"{constant}: Readonly<Record<string, string>> = {{"]
    lines.extend(
        f"    {render_key(code)}: {json.dumps(value, ensure_ascii=False)}," for code, value in entries.items()
    )
    lines.append("};")
    return lines


def render_names(names: dict[str, str], header: list[str], doc: str, constant: str = "SUBDIVISION_NAMES") -> str:
    lines = [*header, "", *render_entries(f"const {constant}", names, doc), "", f"export default {constant};"]
    return "\n".join(lines) + "\n"


def render_slugs(countries: dict[str, str], subdivisions: dict[str, str], header: list[str], language: str) -> str:
    lines = [
        *header,
        "",
        *render_entries(
            "export const COUNTRY_SLUGS",
            countries,
            f"ISO 3166-1 alpha-2 code → URL slug in `{language}`, unique among countries.",
        ),
        "",
        *render_entries(
            "export const SUBDIVISION_SLUGS",
            subdivisions,
            f"ISO 3166-2 code → URL slug in `{language}`, unique among the subdivisions of its country.",
        ),
    ]
    return "\n".join(lines) + "\n"


def render_all(records: dict, cldr: dict, cldr_countries: dict) -> dict[Path, str]:
    """Every generated file and its content."""
    iso_header = [
        f"// Generated by scripts/generate_geography_reference.py from reference/{RELEASE}; do not edit.",
        "// SPDX-FileCopyrightText: 2016 Dr. Tobias Quathamer <toddy@debian.org>",
        "// SPDX-License-Identifier: LGPL-2.1-or-later",
    ]
    files = {
        OUTPUT: render(records),
        OUTPUT_DIR / "subdivisionParents.gen.ts": render_names(
            subdivision_parents(records),
            iso_header,
            "ISO 3166-2 code → the code of the subdivision it lies in; top-level subdivisions are absent.",
            "SUBDIVISION_PARENTS",
        ),
        OUTPUT_DIR / "subdivisionNames.local.gen.ts": render_names(
            local_subdivision_names(records),
            iso_header,
            "ISO 3166-2 code → official local name of the release (`Bayern`).",
        ),
    }
    cldr_header = [
        f"// Generated by scripts/generate_geography_reference.py from reference/{CLDR_RELEASE}"
        f" and reference/{RELEASE}; do not edit.",
        "// SPDX-FileCopyrightText: 1991-2024 Unicode, Inc.",
        "// SPDX-FileCopyrightText: 2016 Dr. Tobias Quathamer <toddy@debian.org>",
        "// SPDX-License-Identifier: Unicode-3.0 AND LGPL-2.1-or-later",
    ]
    for language in LANGUAGES:
        subdivisions = subdivision_names(records, cldr, language)
        countries = country_names(records, cldr_countries, language)
        files[OUTPUT_DIR / f"subdivisionNames.{language}.gen.ts"] = render_names(
            subdivisions,
            cldr_header,
            f"ISO 3166-2 code → CLDR name in `{language}`, else English, else the official local name.",
        )
        files[OUTPUT_DIR / f"countryNames.{language}.gen.ts"] = render_names(
            countries,
            cldr_header,
            f"ISO 3166-1 alpha-2 code → CLDR name in `{language}`, else English, else the release's name.",
            "COUNTRY_NAMES",
        )
        files[OUTPUT_DIR / f"placeSlugs.{language}.gen.ts"] = render_slugs(
            *place_slugs(countries, subdivisions, language), cldr_header, language
        )
    return files


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify tables without writing files")
    check = parser.parse_args().check
    files = render_all(load_records(), load_cldr_names(), load_cldr_country_names())
    stale = [path for path, content in files.items() if not path.is_file() or path.read_text(encoding="utf-8") != content]
    if check:
        if stale:
            raise SystemExit("Geography reference tables are stale; run scripts/generate_geography_reference.py")
        return
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for path in stale:
        path.write_bytes(files[path].encode("utf-8"))


if __name__ == "__main__":
    main()
