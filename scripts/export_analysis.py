"""Export anonymous chart aggregates from step 12 of Term_Project.ipynb."""

import json
from pathlib import Path
from sys import argv

import pandas as pd


TOPICS = ["is_energy", "is_economy", "is_politics"]
ALIGNMENT = ["voted_with_group", "voted_with_country"]
FLAGS = [*TOPICS, "is_about_russia_ukraine", "is_final_vote", *ALIGNMENT]


def summarize(votes, members, period):
    calls = votes[votes["war_period"] == period]
    cast = members[members["war_period"] == period]
    # Overlapping topic flags, not the mutually exclusive main_topic.
    rows = {}
    for topic in [None, *TOPICS]:
        subset = cast if topic is None else cast[cast[topic]]
        choices = subset["vote_choice"].value_counts()
        rows["Overall" if topic is None else topic[3:].title()] = {
            "calls": int(calls[TOPICS].any(axis=1).sum() if topic is None else calls[topic].sum()),
            "cast": len(subset),
            "group": int(subset["voted_with_group"].sum()),
            "country": int(subset["voted_with_country"].sum()),
            "yes": int(choices.get("FOR", 0)),
            "no": int(choices.get("AGAINST", 0)),
            "abstain": int(choices.get("ABSTENTION", 0)),
        }
    return {
        "calls": len(calls),
        "related": int(calls["is_about_russia_ukraine"].sum()),
        "rows": rows,
    }


def analyze(votes, mep_votes):
    cast = mep_votes.dropna(subset=ALIGNMENT)
    if not cast["vote_choice"].isin(["FOR", "AGAINST", "ABSTENTION"]).all():
        raise ValueError("Unexpected position among cast votes")
    return {
        "before": summarize(votes, cast, "before_war"),
        "after": summarize(votes, cast, "after_war"),
        "correlations": cast[FLAGS].astype(float).corr().round(6).values.tolist(),
    }


def export(folder):
    columns = ["war_period", "legislative_term"]
    votes = pd.read_parquet(folder / "votes.parquet", columns=columns + FLAGS[:-2])
    members = pd.read_parquet(folder / "mep_votes.parquet", columns=columns + FLAGS + ["vote_choice"])
    return {
        "full": analyze(votes, members),
        "ninth": analyze(votes[votes["legislative_term"] == 9], members[members["legislative_term"] == 9]),
    }


if __name__ == "__main__":
    analysis = export(Path(argv[1]))
    output = Path(__file__).resolve().parents[1] / "lib" / "analysis.json"
    output.write_text(json.dumps(analysis, indent=2, allow_nan=False) + "\n", encoding="utf-8")
