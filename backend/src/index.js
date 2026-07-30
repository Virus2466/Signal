import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';

import searchRouter from './routes/search.js';
import recommendRouter from './routes/recommend.js';
import analyzeRouter from './routes/analyze.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();
const PORT = process.env.PORT || 8080;

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim());

app.use(
  cors({
    origin: allowedOrigins,
  })
);
app.use(compression());
app.use(morgan('tiny'));
app.use(express.json());

// Generous but real rate limit — protects the Last.fm key from abuse.
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'signal-recs-backend' });
});

app.use('/api/search', searchRouter);
app.use('/api/recommendations', recommendRouter);
app.use('/api/analyze', analyzeRouter);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Signal API listening on port ${PORT}`);
  if (!process.env.LASTFM_API_KEY) {
    console.warn(
      'LASTFM_API_KEY is not set'
    );
  }
});
