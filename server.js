const express = require('express');
const cors = require('cors');
const path = require('path');
const Amadeus = require('amadeus');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const amadeus = new Amadeus({
  clientId: process.env.AMADEUS_CLIENT_ID,
  clientSecret: process.env.AMADEUS_CLIENT_SECRET,
});

const ORIGIN = 'LHR';
const DESTINATION = 'YVR';

function extractError(err) {
  const fullError = err.response?.result || err.response?.data || err.message || 'Unknown error';
  const msg = err.response?.result?.errors?.[0]?.detail
    || err.response?.result?.errors?.[0]?.title
    || err.message
    || 'Unknown error';
  return { msg, fullError };
}

function mapOffer(offer, fallbackCabin) {
  const outbound = offer.itineraries[0];
  const segs = outbound.segments;
  const first = segs[0];
  const last = segs[segs.length - 1];

  const result = {
    id: offer.id,
    price: parseFloat(offer.price.grandTotal).toFixed(2),
    currency: offer.price.currency,
    airline: first.carrierCode,
    flightNumber: `${first.carrierCode}${first.number}`,
    departure: first.departure.at,
    arrival: last.arrival.at,
    duration: outbound.duration,
    stops: segs.length - 1,
    cabin: offer.travelerPricings?.[0]?.fareDetailsBySegment?.[0]?.cabin || fallbackCabin,
    carriers: [...new Set(segs.map((s) => s.carrierCode))],
  };

  if (offer.itineraries[1]) {
    const ret = offer.itineraries[1];
    const rsegs = ret.segments;
    result.returnDeparture = rsegs[0].departure.at;
    result.returnArrival = rsegs[rsegs.length - 1].arrival.at;
    result.returnDuration = ret.duration;
    result.returnStops = rsegs.length - 1;
  }

  return result;
}

// Attempt to enrich offers with Flight Choice Prediction (likelihood of being chosen).
// Silently returns the offers unchanged if the prediction call fails.
async function attachChoiceProbability(rawOffers) {
  if (!rawOffers.length) return {};
  try {
    const payload = { data: rawOffers };
    const prediction = await amadeus.shopping.flightOffers.prediction.post(JSON.stringify(payload));
    const byId = {};
    for (const p of prediction.data || []) {
      if (p.id && p.choiceProbability != null) {
        byId[p.id] = parseFloat(p.choiceProbability);
      }
    }
    return byId;
  } catch (err) {
    console.warn('Flight Choice Prediction unavailable:', extractError(err).msg);
    return {};
  }
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/health', (req, res) => {
  res.json({ status: 'Flight checker API is running' });
});

// Flight search with insights (choice probability) attached when available.
// GET /flights?date=2026-07-15&returnDate=2026-07-29&adults=1&cabin=ECONOMY
app.get('/flights', async (req, res) => {
  const { date, returnDate, adults = '1', cabin = 'ECONOMY' } = req.query;

  if (!date) {
    return res.status(400).json({ error: 'Missing required param: date (YYYY-MM-DD)' });
  }

  try {
    const params = {
      originLocationCode: ORIGIN,
      destinationLocationCode: DESTINATION,
      departureDate: date,
      adults,
      travelClass: cabin,
      currencyCode: 'GBP',
      max: '10',
    };
    if (returnDate) params.returnDate = returnDate;

    const response = await amadeus.shopping.flightOffersSearch.get(params);
    const rawOffers = response.data || [];
    const probabilityById = await attachChoiceProbability(rawOffers);

    const flights = rawOffers.map((offer) => {
      const mapped = mapOffer(offer, cabin);
      if (probabilityById[offer.id] != null) {
        mapped.choiceProbability = probabilityById[offer.id];
      }
      return mapped;
    });

    res.json({
      success: true,
      origin: ORIGIN,
      destination: DESTINATION,
      count: flights.length,
      flights,
    });
  } catch (err) {
    const { msg, fullError } = extractError(err);
    console.error('Amadeus flight search error:', JSON.stringify(fullError, null, 2));
    res.status(500).json({ success: false, error: msg, debug: fullError });
  }
});

// Historical fare price quartiles for a given departure date.
// GET /insights?date=2026-07-15
app.get('/insights', async (req, res) => {
  const { date } = req.query;
  if (!date) {
    return res.status(400).json({ error: 'Missing required param: date (YYYY-MM-DD)' });
  }

  try {
    const response = await amadeus.analytics.itineraryPriceMetrics.get({
      originIataCode: ORIGIN,
      destinationIataCode: DESTINATION,
      departureDate: date,
      currencyCode: 'GBP',
    });

    const entry = response.data?.[0];
    const quartiles = {};
    for (const m of entry?.priceMetrics || []) {
      quartiles[m.quartileRanking] = parseFloat(m.amount);
    }

    res.json({
      success: true,
      origin: ORIGIN,
      destination: DESTINATION,
      departureDate: date,
      currency: entry?.currencyCode || 'GBP',
      quartiles,
      raw: entry || null,
    });
  } catch (err) {
    const { msg, fullError } = extractError(err);
    console.error('Amadeus price analysis error:', JSON.stringify(fullError, null, 2));
    res.status(500).json({ success: false, error: msg, debug: fullError });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
