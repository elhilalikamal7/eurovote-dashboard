# EuroVote

Interactive dashboard for a MIAGE 2IS project comparing European Parliament roll calls before and after Russia’s full-scale invasion of Ukraine. This example uses actual records, with no notebook server, database, or API credentials.

## Run

With Node.js 22.18+:

```sh
npm ci
npm run dev -- -H 127.0.0.1 -p 43127
```

Open http://127.0.0.1:43127. Use `npm run build` for production, `npm run lint` for linting and `node --experimental-strip-types --test tests/*.mjs` to check the included dataset and calculations.

## Notebook analysis (2019–2026)

**Analysis** opens the completed `Term_Project (1).ipynb` by Silla and Dyland. **Both terms** uses the full time range. **9th term only** excludes votes on or after 16 July 2024; this is not a fixed panel of MEPs. Export CSV includes all three sections for the selected time range.

- **Voting patterns**: compare topic counts and shares, Russia/Ukraine tags, group and country alignment, individual votes and correlations.
- **Groups & countries**: group unity averages each roll call’s match percentage equally. Select a country on the [Natural Earth](https://www.naturalearthdata.com/) map or from the menu. Group alignment excludes non-attached members; national agreement includes them. Only countries with observations in both periods are compared. Changes subtract the notebook’s one-decimal percentages.
- **Russia / Ukraine**: compare agreement after the invasion on related and other roll calls within the three topics. The largest position (including abstentions) determines the category: ≥80% consensus, 60–<80% clear majority, <60% divided. The second chart uses only related final votes, comparing whole texts, not amendments. Voting for a text does not necessarily mean supporting Ukraine.

The agenda and Russia / Ukraine rings use all 25,962 roll calls from the [12 December 2026 HowTheyVote.eu release](https://github.com/HowTheyVote/data/releases/tag/2026-12-12). The flag includes Belarus and uses geography, title, subject and EuroVoc tags. Alignment, position shares and correlations use 11,009,788 cast votes in the union of the three topics. They include abstentions and non-attached members. “Aligned” means matching the most frequent choice, not necessarily an absolute majority. The notebook resolves ties by taking the first top-ranked position. Topics overlap: Energy supplements OEIL 3.60 with EuroVoc, Economy covers 5, 2.50, 2.60, 2.70, 3.40 (except 3.40.09), 3.45, 6.20 and 8.70; Politics covers 1, 6.10, 6.40, 6.50 and 8.10–8.50.

### Refresh the analysis

The checked-in aggregates and country outlines are sufficient for deployment. To update, run the notebook through step 12, then from this project's root in a Python environment with pandas and pyarrow:

```sh
python scripts/export_analysis.py /path/to/ep_votes/clean
python scripts/prepare.py /path/to/howtheyvote /path/to/ep_votes/clean
```

The first script reads all four Parquet tables. Prefer the original notebook outputs: `sort_values` on tied counts depends on the NumPy runtime. The supplied notebook saves a Part A correlation of 0.267 (reproduced with pandas 3.1.2 / NumPy 2.5.5 here) and a Part B country table with Poland at 97.8% before (reproduced with pandas 2.2.2 / NumPy 2.0.2 with `NPY_DISABLE_CPU_FEATURES=AVX512F,AVX2` on x86). The same ballots in a single run can yield 0.268 or 97.9% instead. To reproduce this snapshot, pass the second cleaning run’s directory as an optional second argument to `export_analysis.py` for the country map. The exporter verifies that all loaded non-alignment columns agree.

The second script reads the cleaned `votes.csv` plus `votes.csv.gz` and `member_votes.csv.gz` from the same HowTheyVote release. It verifies every roll-call total. Keep all source files outside the site. Commit `lib/analysis.json` and `public/votes.json` and rebuild. Update dates and snapshot tests when changing releases.

## Overview, political groups and vote explorer

These views use all 17,070 topic roll calls across both terms. The “after” period starts on 24 February 2022. The trend lines use up to 50 preceding roll calls per topic; windows can cross the cutoff. Bars use disjoint periods. Cohesion weights affiliated votes equally rather than averaging roll calls. ID and PfE share a label following the notebook. ESN has no pre-2024 values. CSV exports contain filtered totals, never individual MEP records.

For Vercel, update the files in the GitHub repository already connected to your project. Use Next.js with the default build settings; no secrets or external services are needed.
