import importlib.util
from pathlib import Path
import re
import shutil
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
module_spec = importlib.util.spec_from_file_location(
    "geography_reference", ROOT / "scripts/generate_geography_reference.py"
)
generator = importlib.util.module_from_spec(module_spec)
module_spec.loader.exec_module(generator)


class GenerateGeographyReferenceTests(unittest.TestCase):
    def test_generated_tables_are_current(self):
        files = generator.render_all(
            generator.load_records(), generator.load_cldr_names(), generator.load_cldr_country_names()
        )
        for path, expected in files.items():
            self.assertEqual(expected, path.read_text(encoding="utf-8"), path.name)

    def test_names_every_subdivision_in_every_language(self):
        records = generator.load_records()
        cldr = generator.load_cldr_names()
        codes = {row["code"] for row in records["2"]}
        for language in generator.LANGUAGES:
            names = generator.subdivision_names(records, cldr, language)
            self.assertEqual(codes, set(names), language)
            self.assertTrue(all(name.strip() for name in names.values()), language)

    def test_names_subdivisions_in_the_language_then_english_then_locally(self):
        records = generator.load_records()
        cldr = {"de": {"deby": "Bayern"}, "en": {"deby": "Bavaria", "it52": "Tuscany"}}
        names = generator.subdivision_names(records, cldr, "de")
        self.assertEqual("Bayern", names["DE-BY"])
        self.assertEqual("Tuscany", names["IT-52"])
        self.assertEqual("Noord-Holland", names["NL-NH"])

    def test_names_every_country_in_every_language(self):
        records = generator.load_records()
        cldr_countries = generator.load_cldr_country_names()
        codes = {row["alpha_2"] for row in records["1"]}
        for language in generator.LANGUAGES:
            names = generator.country_names(records, cldr_countries, language)
            self.assertEqual(codes, set(names), language)
            self.assertTrue(all(name.strip() for name in names.values()), language)
        self.assertEqual("Deutschland", generator.country_names(records, cldr_countries, "de")["DE"])
        self.assertEqual("Hongkong", generator.country_names(records, cldr_countries, "de")["HK"])

    def test_names_countries_in_the_language_then_english_then_by_the_release(self):
        records = generator.load_records()
        names = generator.country_names(records, {"de": {"DE": "Deutschland"}, "en": {"FR": "France"}}, "de")
        self.assertEqual("Deutschland", names["DE"])
        self.assertEqual("France", names["FR"])
        self.assertEqual("Italy", names["IT"])

    def test_slugifies_names_to_lowercase_ascii_words(self):
        self.assertEqual("bayern", generator.slugify("Bayern", "de"))
        self.assertEqual("baden-wuerttemberg", generator.slugify("Baden-Württemberg", "de"))
        self.assertEqual("baden-wurttemberg", generator.slugify("Baden-Württemberg", "en"))
        self.assertEqual("cote-d-ivoire", generator.slugify("Côte d’Ivoire", "fr"))
        self.assertEqual("st-kitts-nevis", generator.slugify("St. Kitts & Nevis", "en"))
        self.assertEqual("grossbritannien", generator.slugify("Großbritannien", "de"))
        self.assertEqual("lodzkie", generator.slugify("Łódzkie", "en"))
        self.assertEqual("", generator.slugify("東京都", "en"))
        self.assertEqual("us-virgin-islands", generator.slugify("U.S. Virgin Islands", "en"))
        self.assertEqual("washington-dc", generator.slugify("Washington, D.C.", "de"))
        self.assertEqual("st-pauls-bay", generator.slugify("St. Paul’s Bay", "en"))
        self.assertEqual("hawkes-bay", generator.slugify("Hawke's Bay", "en"))
        self.assertEqual("ras-al-chaima", generator.slugify("Ra’s al-Chaima", "de"))
        self.assertEqual("valle-d-aosta", generator.slugify("Valle d’Aosta", "it"))

    def test_suffixes_every_colliding_slug_with_its_own_code(self):
        slugs = generator.unique_slugs(
            {"ES-M": "Madrid", "ES-MD": "Madrid", "ES-B": "Barcelona", "ES-X": "東京"},
            "en",
            lambda code: code[3:].lower(),
        )
        self.assertEqual(
            {"ES-M": "madrid-m", "ES-MD": "madrid-md", "ES-B": "barcelona", "ES-X": "x"}, slugs
        )

    def test_rejects_slugs_that_stay_ambiguous(self):
        with self.assertRaises(ValueError):
            generator.unique_slugs({"AA": "Ab", "AB": "Ab", "AC": "Ab-ab"}, "en", lambda code: code.lower())

    def test_place_slugs_are_unique_url_segments_in_every_language(self):
        records = generator.load_records()
        cldr = generator.load_cldr_names()
        cldr_countries = generator.load_cldr_country_names()
        segment = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")
        for language in generator.LANGUAGES:
            countries, subdivisions = generator.place_slugs(
                generator.country_names(records, cldr_countries, language),
                generator.subdivision_names(records, cldr, language),
                language,
            )
            self.assertEqual({row["alpha_2"] for row in records["1"]}, set(countries), language)
            self.assertEqual({row["code"] for row in records["2"]}, set(subdivisions), language)
            self.assertEqual(len(countries), len(set(countries.values())), language)
            by_country = {}
            for code, slug in subdivisions.items():
                by_country.setdefault(code[:2], []).append(slug)
            for country, slugs in by_country.items():
                self.assertEqual(len(slugs), len(set(slugs)), f"{language} {country}")
            for slug in [*countries.values(), *subdivisions.values()]:
                self.assertTrue(segment.fullmatch(slug), f"{language} {slug}")

    def test_rejects_a_changed_cldr_territory_release(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory)
            for language in generator.CLDR_TERRITORY_HASHES:
                shutil.copy(generator.CLDR_TERRITORY_SOURCE / f"{language}.json", source)
            with (source / "de.json").open("a", encoding="utf-8") as file:
                file.write("\n")
            with self.assertRaises(ValueError):
                generator.load_cldr_country_names(source)

    def test_cleans_cldr_markers_and_sentence_case(self):
        self.assertEqual("Savanes", generator.clean_cldr_name("Savanes²"))
        self.assertEqual("Centar", generator.clean_cldr_name("Centar †"))
        self.assertEqual("Provincia de Vestland", generator.clean_cldr_name('Provincia de Vestland"'))
        self.assertEqual("Isole Baleari", generator.clean_cldr_name("isole Baleari"))
        self.assertEqual("Praga 1", generator.clean_cldr_name("Praga 1"))

    def test_rejects_a_changed_cldr_release(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory)
            for language in generator.CLDR_HASHES:
                shutil.copy(generator.CLDR_SOURCE / f"{language}.xml", source)
            with (source / "de.xml").open("a", encoding="utf-8") as file:
                file.write("\n")
            with self.assertRaises(ValueError):
                generator.load_cldr_names(source)

    def test_generated_tables_retain_the_source_license_notice(self):
        output = generator.OUTPUT.read_text(encoding="utf-8")
        self.assertIn("SPDX-License-Identifier: LGPL-2.1-or-later", output)
        self.assertTrue((generator.SOURCE / "LGPL-2.1-or-later.txt").is_file())
        names = (generator.OUTPUT_DIR / "subdivisionNames.en.gen.ts").read_text(encoding="utf-8")
        self.assertIn("SPDX-License-Identifier: Unicode-3.0 AND LGPL-2.1-or-later", names)
        for table in ("countryNames.en.gen.ts", "placeSlugs.en.gen.ts"):
            content = (generator.OUTPUT_DIR / table).read_text(encoding="utf-8")
            self.assertIn("SPDX-License-Identifier: Unicode-3.0 AND LGPL-2.1-or-later", content)
        self.assertTrue((generator.CLDR_SOURCE.parent / "Unicode-3.0.txt").is_file())

    def test_rejects_a_changed_source_release(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory)
            for part in generator.HASHES:
                shutil.copy(generator.SOURCE / f"iso_3166-{part}.json", source)
            with (source / "iso_3166-1.json").open("a", encoding="utf-8") as file:
                file.write("\n")
            with self.assertRaises(ValueError):
                generator.load_records(source)

    def test_names_the_parent_of_every_nested_subdivision(self):
        parents = generator.subdivision_parents(generator.load_records())
        self.assertEqual("FR-IDF", parents["FR-75C"])
        self.assertEqual("GB-ENG", parents["GB-LND"])
        self.assertNotIn("DE-BY", parents)
        self.assertNotIn("FR-IDF", parents)

    def test_rejects_parents_of_another_country_or_unknown_codes(self):
        for parent in ("DE-BY", "FR-XXX"):
            records = generator.load_records()
            records["2"] = [
                {**row, "parent": parent} if row["code"] == "FR-75C" else row for row in records["2"]
            ]
            with self.assertRaises(ValueError):
                generator.subdivision_parents(records)

    def test_rejects_nesting_deeper_than_place_urls_allow(self):
        records = generator.load_records()
        # FR-67 lies in FR-6AE, which lies in FR-GES: a fourth level is one too many.
        records["2"] = [
            {**row, "parent": "FR-67"} if row["code"] == "FR-68" else row for row in records["2"]
        ]
        with self.assertRaises(ValueError):
            generator.subdivision_parents(records)

    def test_rejects_cyclic_parents(self):
        records = generator.load_records()
        records["2"] = [
            {**row, "parent": "FR-75C"} if row["code"] == "FR-IDF" else row for row in records["2"]
        ]
        with self.assertRaises(ValueError):
            generator.subdivision_parents(records)

    def test_rejects_subdivisions_of_unknown_countries(self):
        records = generator.load_records()
        records["2"] = [*records["2"], {"code": "QQ-01"}]
        with self.assertRaises(ValueError):
            generator.render(records)


if __name__ == "__main__":
    unittest.main()
