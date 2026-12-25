"""Drive the compiled game through its public JSON-lines interface."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BINARY = ROOT / ("CaseClosed.exe" if os.name == "nt" else "bin/caseclosed")
BINARY = Path(os.environ.get("CASE_CLOSED_TEST_BINARY", DEFAULT_BINARY)).resolve()
PERSON = re.compile(r"  (p\d+)  (.+)")


class CaseClosedTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.workspace = Path(directory.name)
        shutil.copytree(ROOT / "data", self.workspace / "data")
        shutil.copytree(ROOT / "scenarios", self.workspace / "scenarios")

    def run_case(self, args, commands="", expected=0):
        process = subprocess.run([BINARY, "--protocol", *args], text=True,
                                 encoding="utf-8", cwd=self.workspace,
                                 input=commands, capture_output=True, timeout=10)
        self.assertEqual(process.returncode, expected, process.stderr)
        return [json.loads(line) for line in process.stdout.splitlines()]

    def by_type(self, events, event_type):
        return [event["message"] for event in events if event["type"] == event_type]

    def suspects(self, events):
        return dict(PERSON.findall(self.by_type(events, "people")[1]))

    def test_win_and_cold_verdict_at_each_level(self):
        for level in "EMH":
            with self.subTest(level=level):
                args = ["--code", f"CC-{level}-000001"]
                initial = self.run_case(args)
                self.assertEqual(initial, self.run_case(args))
                suspects = self.suspects(initial)
                first, second = list(suspects)[:2]
                trial = self.run_case(args, f"accuse {first}\nyes\naccuse {second}\nyes\n")
                culprit_name = self.by_type(trial, "culprit")[0].removeprefix("Culprit: ")
                culprit = next(key for key, name in suspects.items() if name == culprit_name)
                innocent = next(key for key in suspects if key != culprit)
                won = self.run_case(args, f"map\nhint\naccuse {culprit}\nyes\n")
                self.assertEqual(self.by_type(won, "verdict"), ["CASE CLOSED"])
                self.assertEqual(len(self.by_type(won, "proof")), len(suspects))
                self.assertEqual(len(self.by_type(won, "timeline")), len(suspects) + 1)
                lost = self.run_case(args, f"accuse {innocent}\nyes\naccuse {innocent}\nyes\n")
                self.assertEqual(self.by_type(lost, "verdict"), ["CASE COLD"])
                self.assertEqual(len(self.by_type(lost, "wrong")), 2)

    def test_save_restore_through_another_launch(self):
        for restriction in ([], ["--scenario", "leaked_final"]):
            with self.subTest(restriction=restriction):
                args = ["--code", "CC-M-000129", *restriction]
                map_events = self.run_case(args, "map\nquit\n")
                place = self.by_type(map_events, "map")[0].split()[0]
                first = self.run_case(args, f"go {place}\ngo {place}\nhint\nsave\nnotebook\nquit\n")
                self.assertEqual(self.by_type(first, "save"), ["Case saved."])
                second = self.run_case(["--code", "CC-H-000001"], "load\nnotebook\nquit\n")
                self.assertEqual(self.by_type(second, "load"), ["Saved case restored."])
                self.assertEqual(self.by_type(first, "status")[-1], self.by_type(second, "status")[-1])
                self.assertEqual(self.by_type(first, "case")[-1], self.by_type(second, "case")[-1])
                save_index = next(i for i, event in enumerate(first) if event["type"] == "save")
                self.assertEqual(self.by_type(first[save_index:], "clue"), self.by_type(second, "clue"))

    def test_selected_scenario_replays_from_displayed_code(self):
        selected = self.run_case(["--scenario", "the_snitch", "--code", "CC-M-000001"])
        display = self.by_type(selected, "case")[0]
        code, scenario = display.split(" | ")
        self.assertEqual(scenario, "the_snitch")
        self.assertEqual(self.run_case(["--code", code]), selected)

    def test_invalid_input_and_templates(self):
        self.assertTrue(self.by_type(self.run_case(["--code", "invalid"], expected=2), "error"))
        self.assertTrue(self.by_type(self.run_case(
            ["--level", "easy", "--scenario", "the_snitch"], expected=2), "error"))
        templates = self.workspace / "scenarios" / "templates.txt"
        with templates.open("a", encoding="utf-8") as file:
            file.write("\nmalformed_template|Invalid\n")
        check = subprocess.run([BINARY, "--check-scenarios"], cwd=self.workspace,
                               text=True, capture_output=True, timeout=10)
        self.assertEqual(check.returncode, 1)
        self.assertIn("malformed_template: invalid template", check.stderr)
        self.assertIn("leaked_final: OK", check.stdout)


if __name__ == "__main__":
    unittest.main()


