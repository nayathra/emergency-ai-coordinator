"""Evaluate Whisper transcripts against reference text using Word Error Rate.

Input JSONL format (one object per line):
{"reference": "the reference transcript", "hypothesis": "the model transcript"}

Example:
python scripts/evaluate_wer.py --input speech_eval.jsonl
"""
import argparse
import json
import re
from pathlib import Path


def normalize(text: str) -> list[str]:
    text = text.lower().strip()
    text = re.sub(r"[^஀-௿\w\s']", " ", text)
    return text.split()


def edit_counts(reference: list[str], hypothesis: list[str]) -> tuple[int, int, int]:
    """Return substitutions, deletions, insertions using token-level Levenshtein distance."""
    rows, cols = len(reference), len(hypothesis)
    dp = [[0] * (cols + 1) for _ in range(rows + 1)]
    back = [[None] * (cols + 1) for _ in range(rows + 1)]
    for i in range(rows + 1):
        dp[i][0] = i
        if i:
            back[i][0] = "D"
    for j in range(cols + 1):
        dp[0][j] = j
        if j:
            back[0][j] = "I"
    for i in range(1, rows + 1):
        for j in range(1, cols + 1):
            if reference[i - 1] == hypothesis[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
                back[i][j] = "M"
            else:
                choices = (
                    (dp[i - 1][j - 1] + 1, "S"),
                    (dp[i - 1][j] + 1, "D"),
                    (dp[i][j - 1] + 1, "I"),
                )
                dp[i][j], back[i][j] = min(choices, key=lambda item: item[0])
    substitutions = deletions = insertions = 0
    i, j = rows, cols
    while i or j:
        op = back[i][j]
        if op == "S":
            substitutions += 1
            i -= 1
            j -= 1
        elif op == "D":
            deletions += 1
            i -= 1
        elif op == "I":
            insertions += 1
            j -= 1
        else:
            i -= 1
            j -= 1
    return substitutions, deletions, insertions


def calculate_wer(reference: str, hypothesis: str) -> dict[str, float | int]:
    ref_tokens, hyp_tokens = normalize(reference), normalize(hypothesis)
    if not ref_tokens:
        raise ValueError("Reference transcript must contain at least one token.")
    substitutions, deletions, insertions = edit_counts(ref_tokens, hyp_tokens)
    errors = substitutions + deletions + insertions
    return {
        "wer": errors / len(ref_tokens),
        "substitutions": substitutions,
        "deletions": deletions,
        "insertions": insertions,
        "reference_words": len(ref_tokens),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Calculate Word Error Rate from JSONL transcripts.")
    parser.add_argument("--input", required=True, help="JSONL file with reference and hypothesis fields.")
    args = parser.parse_args()
    rows = [json.loads(line) for line in Path(args.input).read_text(encoding="utf-8").splitlines() if line.strip()]
    totals = {"substitutions": 0, "deletions": 0, "insertions": 0, "reference_words": 0}
    for row in rows:
        metrics = calculate_wer(row["reference"], row["hypothesis"])
        for key in totals:
            totals[key] += metrics[key]
    if not totals["reference_words"]:
        raise SystemExit("No reference words found.")
    errors = totals["substitutions"] + totals["deletions"] + totals["insertions"]
    print(json.dumps({
        "samples": len(rows),
        "wer": errors / totals["reference_words"],
        **totals,
    }, indent=2))


if __name__ == "__main__":
    main()
