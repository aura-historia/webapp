import importlib.util
from pathlib import Path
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
        files = generator.render_all(generator.load_records(), generator.load_cldr_names())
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

    def test_rejects_subdivisions_of_unknown_countries(self):
        records = generator.load_records()
        records["2"] = [*records["2"], {"code": "QQ-01"}]
        with self.assertRaises(ValueError):
            generator.render(records)


if __name__ == "__main__":
    unittest.main()
