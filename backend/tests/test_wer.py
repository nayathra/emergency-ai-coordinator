import unittest

from scripts.evaluate_wer import calculate_wer


class WordErrorRateTests(unittest.TestCase):
    def test_identical_transcripts(self):
        result = calculate_wer("send an ambulance", "send an ambulance")
        self.assertEqual(result["wer"], 0.0)

    def test_substitution_deletion_insertion(self):
        result = calculate_wer("send an ambulance", "send ambulance now")
        self.assertEqual(result["substitutions"], 0)
        self.assertEqual(result["deletions"], 1)
        self.assertEqual(result["insertions"], 1)
        self.assertAlmostEqual(result["wer"], 2 / 3)

    def test_case_and_punctuation_normalization(self):
        result = calculate_wer("ROUTE A IS BLOCKED!", "route a is blocked")
        self.assertEqual(result["wer"], 0.0)

    def test_empty_reference_is_rejected(self):
        with self.assertRaises(ValueError):
            calculate_wer(" ", "some words")


if __name__ == "__main__":
    unittest.main()
