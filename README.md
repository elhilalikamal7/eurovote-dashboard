# EuroVote

Interactive dashboard for a MIAGE 2IS project comparing European Parliament roll calls before and after Russia’s full-scale invasion of Ukraine. This example uses actual records, with no notebook server, database, or API credentials.

## Run

With Node.js 22.18+:

```sh
npm ci
npm run dev -- -H 127.0.0.1 -p 43127
```

Open http://127.0.0.1:43127. Use `npm run build` for production, `npm run lint` for linting and `node --experimental-strip-types --test tests/*.mjs` to check the included dataset and calculations.

## Analysis

The [HowTheyVote.eu 12 December 2026 export](https://github.com/HowTheyVote/data/releases/tag/2026-12-12) contains the European Parliament’s roll-call records. Only the 9th term is included: 2 July 2019 through 15 July 2024. The “after” period starts 24 February 2022. The 2024 change of Parliament is outside this comparison. The data include amendments, paragraphs and main votes. A vote in favor is not a measure of support for Ukraine. Period differences do not establish what caused them.

OEIL subject prefixes: `3.60` Energy, `6.10` Politics (common foreign and security policy), `5` Economics (economic and monetary system). A vote can have several subjects: 17 roll calls overlap Energy and Economics. Each appears only once in the combined 4,140. The topic trend lines use up to 50 roll calls preceding each observation date; individual windows can cross the cutoff. Bars and group comparisons use the two disjoint periods. See Methodology inside the app for denominators.

## Connect your notebook

`public/votes.json` is the only data input. To regenerate it, download `member_votes.csv.gz`, `votes.csv.gz` and `oeil_subject_votes.csv.gz` from the linked export into a separate directory. From the project root run `python3 scripts/prepare.py /path/to/directory` with Python 3.10+. It streams member records and verifies totals against the published roll-call counts.

Or run this in a Python notebook at the project root:

```python
from pathlib import Path
import json
from scripts.prepare import prepare

rows = prepare(Path("path/to/howtheyvote"))
# Apply the team's analysis here, keeping one row per roll call.
rows.sort(key=lambda v: (v["date"], v["id"]))
Path("public/votes.json").write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
```

If you have your own data frame in the format below, `df.sort_values(["date","id"]).to_json("public/votes.json", orient="records", force_ascii=False)` works too. Use ISO date strings. Restart the development server or rebuild after replacing the file.

Example schema (abbreviated for illustration):

```json
[{"id":108530,"date":"2019-07-18","topics":["Politics"],"title":"The situation in Venezuela","detail":"§ 2/1","main":false,"groups":{"RENEW":[94,1,0,13]}}]
```

Each `groups` entry contains counts in the order **for, against, abstention, did not vote**. Use the group at the time of the vote. Keep all groups present, using `EPP`, `SD`, `RENEW`, `GREEN_EFA`, `GUE_NGL`, `ECR`, `ID`, `NI`. Only include public aggregates. `lib/votes.ts` computes chart metrics; `components/charts.tsx` renders them. The CSV export contains filtered roll-call totals, not individual MEP data.
