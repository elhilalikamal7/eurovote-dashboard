# EuroVote

Interactive dashboard for a MIAGE 2IS project comparing European Parliament roll calls before and after Russia’s full-scale invasion of Ukraine. The research views use real, precomputed records. The separate **Mini Parliament** simulation uses fictional scenarios and private voting rooms.

## Run

With Node.js 22.18+:

```sh
npm ci
npm run dev -- -H 127.0.0.1 -p 43127
```

Open http://127.0.0.1:43127. Use `npm run build` for production, `npm run lint` for linting and `node --experimental-strip-types --test tests/*.mjs` to check the included dataset and calculations.

## Mini Parliament: one laptop and two tablets

**Before the event**, install Node.js 22.18+ on the laptop. Extract the ZIP and run `npm ci` and `npm run build` from the folder containing `package.json` with internet access. You only need to install and build on the laptop.

**At the event**, connect all devices to the same trusted private Wi-Fi or hotspot, then run:

```sh
npm run exhibition
```

Keep that terminal open. On the laptop use http://localhost:43129/simulation. On the tablets open the laptop's Wi-Fi address printed by the command, including `:43129/simulation`. Do not type `localhost` on the tablets. If the laptop asks, allow connections on the private network. Some university networks isolate devices; use a private hotspot that allows devices to reach one another. This mode needs no internet after setup. All devices must use the same server.

1. **Create room** on the laptop. Choose **Host & vote** for three voters or **Present only** for two voters. On the tablets, enter the six-character code. Leave the devices in the lobby before the audience arrives.
2. **Start voting**. Say: “You’re an MEP. Your political group and your country disagree. Cast three votes, then decide again when the context changes.” Give each round about 20 seconds. There is no countdown that silently casts missing votes.
3. Each voter selects For, Against or Abstain for the three proposals and submits once per round. All screens advance automatically after all ballots are in. The same role, proposals and fictional cues are used in both rounds.
4. Spend about 15 seconds on the result: “How many of us changed a decision? In the real Parliament, group alignment went from 90.9% to 90.0%. Our exercise illustrates a choice; it doesn’t establish a cause.” The visitor totals are not directly comparable to the real rates, which also include votes where group and country agree.
5. **Next session** keeps devices, roles, room code and completed totals. Use **All sessions → CSV** before **Close room**, which deletes the room. A repeat voter counts once per completed session, not as a deduplicated person.

**Recovery:** refresh the same browser tab to resume a submitted ballot or role. Unsubmitted selections are local to that page. If a device leaves, the host can remove the missing seat while waiting as long as at least two voters remain, or restart in the lobby and adjust seats. Restart discards the unfinished round pair only. If a presenter also votes, submit first to see the waiting list.

**Privacy and storage:** no names, login or personal phones. Browsers check for updates roughly once per second. Other devices see submission status, not individual choices. Individual ballots are discarded once a session ends; group counts can still reveal choices in very small groups, so use this only for voluntary demonstrations. Rooms expire after 12 hours; expired records are cleared when another room is created. On a single laptop the server uses `.eurovote.sqlite`, outside the public folder. Do not share this file.

### Hosting live rooms on Vercel

Upload the **extracted project files** to the existing GitHub repository connected to Vercel. Use Node.js 22.18+ and Next.js defaults. For synchronized online voting, connect a PostgreSQL database (e.g. Neon or Supabase) and set **DATABASE_URL** or **POSTGRES_URL** in Vercel → Project → Settings → Environment Variables for Production. Use the provider’s pooled PostgreSQL connection string with TLS, not an API key. Do not commit it or prefix it with `NEXT_PUBLIC_`. Redeploy. The server creates the `eurovote_rooms` table on first use; the database user needs permission to create that table. Without this connection the research dashboard still works on Vercel, but online rooms do not. The local Wi-Fi mode above is independent of Vercel.

To test the API against a running local instance, set `EUROVOTE_TEST_URL` to its origin and run `npm run test:room`. This creates, exercises and closes a temporary five-device room.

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
