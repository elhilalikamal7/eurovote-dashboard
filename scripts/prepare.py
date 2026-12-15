"""Turn a HowTheyVote export into the small public dashboard data file."""

import csv
import gzip
import json
from collections import defaultdict
from pathlib import Path
from sys import argv

TOPICS = {"3.60": "Energy", "6.10": "Politics", "5": "Economics"}
POSITIONS = ["FOR", "AGAINST", "ABSTENTION", "DID_NOT_VOTE"]
GROUPS = {"EPP", "SD", "RENEW", "GREEN_EFA", "ECR", "ID", "GUE_NGL", "NI"}


def read(folder, table):
    with gzip.open(folder / f"{table}.csv.gz", "rt", encoding="utf-8") as stream:
        yield from csv.DictReader(stream)


def prepare(folder):
    topics = defaultdict(set)
    for row in read(folder, "oeil_subject_votes"):
        code = row["oeil_subject_code"]
        for prefix, label in TOPICS.items():
            if code == prefix or code.startswith(prefix + "."):
                topics[row["vote_id"]].add(label)

    votes = {}
    expected = {}
    for row in read(folder, "votes"):
        key = row["id"]
        date = row["timestamp"][:10]
        if key not in topics or not "2019-07-02" <= date < "2024-07-16":
            continue
        expected[key] = [int(row["count_" + p.lower()]) for p in POSITIONS]
        votes[key] = {
            "id": int(key), "date": date, "topics": sorted(topics[key]),
            "title": row["display_title"] or row["reference"] or f"Vote {key}",
            "detail": row["description"], "main": row["is_main"] == "True",
            "groups": {},
        }

    # Stream the 18M-row table once; no personal data leaves this step.
    with gzip.open(folder / "member_votes.csv.gz", "rt", encoding="utf-8") as stream:
        rows = csv.reader(stream)
        header = next(rows)
        i, j, k = map(header.index, ["vote_id", "group_code", "position"])
        for row in rows:
            if row[i] not in votes:
                continue
            group = row[j]
            if group == "GUE_NGL_1995_0":
                group = "GUE_NGL"
            if group not in GROUPS:
                raise ValueError(f"Unknown group: {group}")
            counts = votes[row[i]]["groups"].setdefault(group, [0] * 4)
            counts[POSITIONS.index(row[k])] += 1

    for key, vote in votes.items():
        actual = list(map(sum, zip(*vote["groups"].values())))
        if actual != expected[key]:
            raise ValueError(f"Vote {key}: {actual} vs {expected[key]}")
    return sorted(votes.values(), key=lambda v: (v["date"], v["id"]))


if __name__ == "__main__":
    records = prepare(Path(argv[1]))
    output = Path(__file__).resolve().parents[1] / "public" / "votes.json"
    output.write_text(json.dumps(records, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Verified and exported {len(records):,} roll calls")
