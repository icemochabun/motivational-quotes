/**
 * Daily Wisdom — API Placeholder
 * ================================
 * Serves one motivational quote per day per language.
 *
 * Usage:
 *   npm install express
 *   node server.js
 *
 *   curl "http://localhost:3000/api/quote?lang=en"
 *   curl "http://localhost:3000/api/quote?lang=zh"
 *   curl "http://localhost:3000/api/quote?lang=ms"
 *   curl "http://localhost:3000/api/quote?lang=ta"
 *
 * To use your own approved quotes instead of sample data:
 *   1. Export from admin.html ("Export Liked JSON")
 *   2. Save the file as quotes.json in this directory
 *   3. Restart the server
 */

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------------------------
// CORS — update origins to match your production app domain(s)
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  // TODO: Replace '*' with your app's origin(s), e.g.:
  //   res.setHeader('Access-Control-Allow-Origin', 'https://your-app.example.com');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// ---------------------------------------------------------------------------
// Load quotes — prefers quotes.json (admin export), falls back to sample data
// ---------------------------------------------------------------------------
const QUOTES_PATH = path.join(__dirname, 'quotes.json');
const SAMPLE_PATH = path.join(__dirname, 'sample-quotes.json');

let quotesData = null;

function loadQuotes() {
  const filePath = fs.existsSync(QUOTES_PATH) ? QUOTES_PATH : SAMPLE_PATH;
  const raw = fs.readFileSync(filePath, 'utf8');
  quotesData = JSON.parse(raw);
  const source = filePath === QUOTES_PATH ? 'quotes.json (approved)' : 'sample-quotes.json';
  console.log(`Loaded quotes from ${source}`);
  Object.keys(quotesData.counts).forEach(lang => {
    console.log(`  ${lang.toUpperCase()}: ${quotesData.quotes[lang].length} quotes`);
  });
}

loadQuotes();

// ---------------------------------------------------------------------------
// Daily-quote algorithm — deterministic & stateless
//
// Same date + lang always returns the same quote index.
// Cycles every N days, where N = number of quotes in that language.
//
// Algorithm: Knuth multiplicative hash
//   seed  = parseInt('YYYYMMDD', 10)
//   index = (seed × 2654435769) >>> 0) % arrayLength
//   (2654435769 ≈ 2^32 / φ, the golden ratio, gives good distribution)
// ---------------------------------------------------------------------------
function getDailyQuoteIndex(dateStr, quotesArray) {
  // dateStr: 'YYYY-MM-DD'
  const seedNum = parseInt(dateStr.replace(/-/g, ''), 10);
  const KNUTH = 2654435769; // 2^32 / φ (golden ratio multiplicative constant)
  return ((seedNum * KNUTH) >>> 0) % quotesArray.length;
}

function getTodayDate() {
  // Returns local server date as 'YYYY-MM-DD'
  // TODO: If your users are in Singapore (SGT = UTC+8), consider always using
  //       Singapore date rather than server local date:
  //   const sgDate = new Date(Date.now() + 8 * 60 * 60 * 1000);
  //   return sgDate.toISOString().slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// GET /api/quote
// ---------------------------------------------------------------------------
app.get('/api/quote', (req, res) => {
  const { lang, date } = req.query;

  // Validate lang
  const VALID_LANGS = ['en', 'zh', 'ms', 'ta'];
  if (!lang || !VALID_LANGS.includes(lang)) {
    return res.status(400).json({
      error: 'Missing or invalid lang parameter. Use: en, zh, ms, or ta',
    });
  }

  // Use provided date (for testing) or today's date
  const dateStr = date || getTodayDate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return res.status(400).json({
      error: 'Invalid date format. Use YYYY-MM-DD',
    });
  }

  const quotes = quotesData.quotes[lang];
  if (!quotes || quotes.length === 0) {
    return res.status(404).json({ error: `No quotes available for lang: ${lang}` });
  }

  const quoteIndex = getDailyQuoteIndex(dateStr, quotes);
  const quote = quotes[quoteIndex];

  res.json({
    date: dateStr,
    lang,
    quoteIndex,
    totalQuotes: quotes.length,
    quote: {
      text: quote.text,
      author: quote.author,
      translation: quote.translation || null,
      authorEn: quote.authorEn || null,
    },
  });
});

// ---------------------------------------------------------------------------
// GET /api/quotes/all  (optional — returns all quotes for a language)
// ---------------------------------------------------------------------------
app.get('/api/quotes/all', (req, res) => {
  const { lang } = req.query;
  const VALID_LANGS = ['en', 'zh', 'ms', 'ta'];

  if (!lang || !VALID_LANGS.includes(lang)) {
    return res.status(400).json({
      error: 'Missing or invalid lang parameter. Use: en, zh, ms, or ta',
    });
  }

  res.json({
    lang,
    count: quotesData.quotes[lang].length,
    quotes: quotesData.quotes[lang],
  });
});

// ---------------------------------------------------------------------------
// Health check
// ---------------------------------------------------------------------------
app.get('/health', (req, res) => {
  res.json({ status: 'ok', quoteCounts: quotesData.counts });
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`Daily Wisdom API running on http://localhost:${PORT}`);
  console.log(`Try: curl "http://localhost:${PORT}/api/quote?lang=en"`);
});
