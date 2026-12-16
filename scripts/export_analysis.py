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


def group_results(cast, group_votes, order):
    # The notebook gives each roll call equal weight, not each MEP.
    unity = group_votes.groupby("political_group", observed=True)["group_unity"].agg(["mean", "size"])
    final = cast[cast["is_about_russia_ukraine"] & cast["is_final_vote"]]
    counts = pd.crosstab(final["political_group"], final["vote_choice"])
    groups = []
    for name in order:
        if name not in unity.index:
            continue
        row = counts.loc[name] if name in counts.index else {}
        groups.append({
            "name": name,
            "unity": None if name == "Non-attached" else float(unity["mean"].round(1)[name]),
            "calls": int(unity.loc[name, "size"]),
            "yes": int(row.get("FOR", 0)),
            "abstain": int(row.get("ABSTENTION", 0)),
            "no": int(row.get("AGAINST", 0)),
        })
    return {"groups": groups, "finalCalls": int(final["vote_id"].nunique())}


def countries(cast):
    # The two country comparisons deliberately use different populations.
    def rates(frame, column):
        result = frame.groupby(["country", "war_period"], observed=True)[column].mean()
        return (result.unstack() * 100).round(1).dropna()

    group = rates(cast[cast["political_group"] != "Non-attached"], "voted_with_group")
    national = rates(cast, "voted_with_country")
    return [
        {"name": name, **{
            metric: {p: float(table.loc[name, p + "_war"]) for p in ("before", "after")}
            for metric, table in [("group", group), ("country", national)]
        }}
        for name in sorted(group.index.intersection(national.index))
    ]


def consensus(votes):
    after = votes[(votes["war_period"] == "after_war") & votes[TOPICS].any(axis=1)]
    result = []
    for related, label in [(True, "Russia / Ukraine"), (False, "Other")]:
        subset = after[after["is_about_russia_ukraine"] == related]
        counts = subset["consensus_level"].value_counts()
        result.append({"name": label, "calls": len(subset), **{
            k: int(counts.get(k, 0)) for k in ("consensus", "clear_majority", "divided")
        }})
    return result


def analyze(votes, mep_votes, group_votes, order):
    cast = mep_votes.dropna(subset=ALIGNMENT)
    if not cast["vote_choice"].isin(["FOR", "AGAINST", "ABSTENTION"]).all():
        raise ValueError("Unexpected position among cast votes")
    def period(key):
        return {
            **summarize(votes, cast, key),
            **group_results(cast[cast["war_period"] == key],
                            group_votes[group_votes["war_period"] == key], order),
        }

    return {
        "before": period("before_war"),
        "after": period("after_war"),
        "countries": countries(cast),
        "consensus": consensus(votes),
        "correlations": cast[FLAGS].astype(float).corr().round(6).values.tolist(),
    }


def export(folder, map_folder=None):
    columns = ["war_period", "legislative_term"]
    votes = pd.read_parquet(folder / "votes.parquet", columns=columns + FLAGS[:-2] + ["consensus_level"])
    members = pd.read_parquet(folder / "mep_votes.parquet",
                              columns=columns + FLAGS + ["vote_choice", "vote_id", "political_group", "country"])
    groups = pd.read_parquet(folder / "group_votes.parquet", columns=columns + ["political_group", "group_unity"])
    order = pd.read_parquet(folder / "political_groups.parquet").sort_values("left_right_order")["political_group"]
    scopes = {
        "full": analyze(votes, members, groups, order),
        "ninth": analyze(*(table[table["legislative_term"] == 9] for table in (votes, members, groups)), order),
    }
    # Part B reloads its own cleaned tables. Different NumPy sorts may select
    # different winners on ties, affecting country breakdowns but not totals.
    if map_folder is not None:
        alternate = pd.read_parquet(map_folder / "mep_votes.parquet", columns=list(members.columns))
        keys = [k for k in members.columns if k not in ALIGNMENT]
        if not alternate[keys].equals(members[keys]):
            raise ValueError("Country breakdown must use the same member records")
        cast = alternate.dropna(subset=ALIGNMENT)
        scopes["full"]["countries"] = countries(cast)
        scopes["ninth"]["countries"] = countries(cast[cast["legislative_term"] == 9])
    return scopes


if __name__ == "__main__":
    analysis = export(*map(Path, argv[1:]))
    output = Path(__file__).resolve().parents[1] / "lib" / "analysis.json"
    output.write_text(json.dumps(analysis, indent=2, allow_nan=False) + "\n", encoding="utf-8")
