const express = require('express');
const cors = require('cors');
const Amadeus = require('amadeus');

const app = express();
app.use(cors());
app.use(express.json());

const amadeus = new Amadeus({
  clientId: process.env.AMADEUS_CLIENT_ID,
  clientSecret: process.env.AMADEUS_CLIENT_SECRET,
});

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'Flight checker API is running' });
});

// Search flights: GET /flights?date=2027-07-15&returnDate=2027-07-29&adults=1&cabin=ECONOMY
app.get('/flights', async (req, res) => {
  const { date, returnDate, adults = '1', cabin = 'ECONOMY' } = req.query;

  if (!date) {
    return res.status(400).json({ error: 'Missing required param: date (YYYY-MM-DD)' });
  }

  try {
    const params = {
      originLocationCode: 'LHR',
      destinationLocationCode: 'YVR',
      departureDate: date,
      adults,
      travelClass: cabin,
      currencyCode: 'GBP',
      max: '10',
    };

    if (returnDate) params.returnDate = returnDate;

    const response = await amadeus.shopping.flightOffersSearch.get(params);

    const flights = response.data.map((offer) => {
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
        cabin: offer.travelerPricings?.[0]?.fareDetailsBySegment?.[0]?.cabin || cabin,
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
    });

    res.json({ success: true, count: flights.length, flights });
  } catch (err) {
    const fullError = err.response?.result || err.response?.data || err.message || 'Unknown error';
    console.error('Amadeus error:', JSON.stringify(fullError, null, 2));
    const msg = err.response?.result?.errors?.[0]?.detail
      || err.response?.result?.errors?.[0]?.title
      || err.message
      || 'Unknown error';
    res.status(500).json({ success: false, error: msg, debug: fullError });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
