"""Turn a HowTheyVote export into the small public dashboard data file."""

import csv
import gzip
import json
from pathlib import Path
from sys import argv

TOPICS = ["Energy", "Politics", "Economy"]
POSITIONS = ["FOR", "AGAINST", "ABSTENTION", "DID_NOT_VOTE"]
GROUPS = {"EPP", "SD", "RENEW", "GREEN_EFA", "ECR", "ID", "GUE_NGL", "NI", "ESN"}


def read(folder, table):
    with gzip.open(folder / f"{table}.csv.gz", "rt", encoding="utf-8") as stream:
        yield from csv.DictReader(stream)


def prepare(folder, clean):
    # Use the notebook flags rather than a parallel set of subject rules.
    topics = {}
    with (clean / "votes.csv").open(encoding="utf-8") as stream:
        for row in csv.DictReader(stream):
            labels = [name for name in TOPICS if row["is_" + name.lower()] == "True"]
            if labels:
                topics[row["vote_id"]] = labels

    votes = {}
    expected = {}
    for row in read(folder, "votes"):
        key = row["id"]
        date = row["timestamp"][:10]
        if key not in topics:
            continue
        expected[key] = [int(row["count_" + p.lower()]) for p in POSITIONS]
        votes[key] = {
            "id": int(key), "date": date, "topics": sorted(topics[key]),
            "title": row["display_title"] or row["procedure_title"] or row["reference"] or f"Vote {key}",
            "detail": row["description"], "main": row["is_main"] == "True",
            "groups": {},
        }

    if not votes or votes.keys() != topics.keys():
        raise ValueError("Missing roll calls: check the notebook and source release")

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
            if group == "PFE":
                group = "ID"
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
    records = prepare(Path(argv[1]), Path(argv[2]))
    output = Path(__file__).resolve().parents[1] / "public" / "votes.json"
    output.write_text(json.dumps(records, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Verified and exported {len(records):,} roll calls")
