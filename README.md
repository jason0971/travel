# LHR → YVR Flight Checker — Backend

A simple Node.js server that searches London Heathrow to Vancouver flights using the Amadeus API.

---

## Local setup

```bash
npm install
cp .env.example .env
node server.js
```

Then open: http://localhost:3000/flights?date=2026-07-15

---

## API usage

### Search one-way flights
```
GET /flights?date=2026-07-15
```

### Search return flights
```
GET /flights?date=2026-07-15&returnDate=2026-07-29
```

### All parameters
| Param | Required | Example | Notes |
|-------|----------|---------|-------|
| date | Yes | 2026-07-15 | Departure date |
| returnDate | No | 2026-07-29 | Return date |
| adults | No | 2 | Default: 1 |
| cabin | No | BUSINESS | ECONOMY, PREMIUM_ECONOMY, BUSINESS |

---

## Deploy to Railway (free, recommended)

1. Go to https://railway.app and sign up with GitHub
2. Click **New Project → Deploy from GitHub repo**
3. Push this folder to a GitHub repo first, then connect it
4. In Railway, go to **Variables** and add:
   - `AMADEUS_CLIENT_ID` = your key
   - `AMADEUS_CLIENT_SECRET` = your secret
5. Railway auto-deploys and gives you a public URL like:
   `https://flight-checker-production.up.railway.app`

Use that URL in the flight checker widget instead of localhost.

---

## Deploy to Render (free alternative)

1. Go to https://render.com and sign up
2. Click **New → Web Service → Connect GitHub repo**
3. Set:
   - Build command: `npm install`
   - Start command: `node server.js`
4. Add environment variables (same as above)
5. Deploy — you'll get a public URL

---

## Notes

- The Amadeus **test** environment has limited flight data
- For real live data, move to Amadeus production (free up to 10,000 calls/month)
- July 2027 flights may not appear until schedules open (~mid 2026)
