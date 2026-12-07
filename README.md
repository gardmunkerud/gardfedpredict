# FedPredict

What the Federal Reserve says, and what it means for rates. A static Next.js site (deployed on Vercel). It has three parts:

- **Tone tracker.** Every FOMC statement, set of minutes, speech and testimony since 2008 is scored from −1 (dovish) to +1 (hawkish).
- **Statement diffs.** Each statement is compared word by word with the previous one, alongside a plain-English summary.
- **Rate odds.** A transparent model estimates the next FOMC decision from Treasury bills and Fed tone.

## Data pipeline (run locally, then commit `src/data` and `data/analysis`)

| Step | Command | What it does |
|---|---|---|
| 1 | `npm run data:fed` | Downloads new statements, minutes, projections (SEP), speeches and testimony from federalreserve.gov into `data/raw` (git-ignored cache). |
| 2 | `npm run data:market` | Rates from the NY Fed, yields from the U.S. Treasury, CPI and unemployment from BLS → `src/data/market.json`. |
| 3 | `npm run data:analyze -- plan` | Shows which documents lack a Claude analysis and estimates the cost. |
|   | `npm run data:analyze -- sync` | Analyses missing documents now (use after a single new release). |
|   | `npm run data:analyze -- submit` / `collect` | Backfills many documents as one Message Batch (50 % cheaper). |
| 4 | `npm run data:build` | Builds `src/data/*.json` (meetings, diffs, tone, speeches, odds). |

`npm run refresh` runs steps 1, 2 and 4. Claude analysis needs `ANTHROPIC_API_KEY` in `.env.local`. That file is git-ignored and must never be committed.

## After an FOMC meeting

```bash
npm run refresh
npm run data:analyze -- sync
npm run data:build
npm run dev            # check on http://localhost:3400
git add -A && git commit -m "Data: FOMC <date>" && git push   # Vercel redeploys automatically
```

## Development

```bash
npm install
npx next dev -p 3400
```

Sources: Board of Governors of the Federal Reserve System, Federal Reserve Bank of New York, U.S. Department of the Treasury, U.S. Bureau of Labor Statistics. Not investment advice.
