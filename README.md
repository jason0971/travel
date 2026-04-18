# LHR → YVR Flight Agent

Node/Express agent that searches London Heathrow → Vancouver flights via the
Amadeus APIs, enriched with historical fare quartiles (Flight Price Analysis)
and a choice-probability score (Flight Choice Prediction). Ships with a
single-page browser UI.

---

## Local setup

```bash
npm install
cp .env.example .env   # fill in your Amadeus keys
node server.js
```

Then open http://localhost:3000 to use the agent. Date picker is restricted to
July 2026 onwards.

---

## HTTP API

### Search flights (with choice-prediction insight when available)
```
GET /flights?date=2026-07-15
GET /flights?date=2026-07-15&returnDate=2026-07-29&adults=2&cabin=BUSINESS
```
Each offer includes `choiceProbability` (0–1) when Amadeus returns one.

### Historical fare price analysis
```
GET /insights?date=2026-07-15
```
Returns fare quartiles (`MINIMUM`, `FIRST`, `MEDIUM`, `THIRD`, `MAXIMUM`) in GBP
for the LHR→YVR route on the given date, based on Amadeus' historical data.

### Parameters
| Param | Required | Example | Notes |
|-------|----------|---------|-------|
| date | Yes | 2026-07-15 | Departure date (YYYY-MM-DD) |
| returnDate | No | 2026-07-29 | Return date |
| adults | No | 2 | Default: 1 |
| cabin | No | BUSINESS | ECONOMY, PREMIUM_ECONOMY, BUSINESS, FIRST |

---

## Deploy to Railway

1. Sign in at https://railway.app with GitHub.
2. **New Project → Deploy from GitHub repo** and pick this repo.
3. Under **Variables** add `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET`.
4. Railway gives you a public URL, e.g. `https://flight-agent-production.up.railway.app`.

## Deploy to Render

1. https://render.com → **New → Web Service → Connect GitHub repo**.
2. Build: `npm install`, Start: `node server.js`.
3. Add the same two environment variables.

---

## Notes

- The Amadeus **test** environment has thin data and may not cover every date.
  Flight Price Analysis in particular often returns empty for dates far out;
  switch to Amadeus production for full coverage (free up to 10k calls/month).
- Summer 2026 Vancouver schedules typically open ~mid 2025; going further out
  may return no offers until carriers publish.
