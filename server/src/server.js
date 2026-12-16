import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { pathToFileURL } from 'node:url';
import { connectDatabase } from './config/db.js';
import { assertJwtSecret } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import matchRoutes from './routes/matches.js';
import seasonRoutes from './routes/seasons.js';
import standingsRoutes from './routes/standings.js';
import teamRoutes from './routes/teams.js';

const app = express();
const port = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/seasons', seasonRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/standings', standingsRoutes);

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'Sports League Fixtures and Results' });
});

app.use((error, _request, response, _next) => {
  const status = error.status || (error.name === 'ValidationError' || error.name === 'CastError' ? 400 : error.code === 11000 ? 409 : 500);
  const message = error.name === 'ValidationError'
    ? Object.values(error.errors).map((item) => item.message).join('; ')
    : error.code === 11000
      ? 'A record with the same unique value already exists'
      : error.name === 'CastError'
        ? `Invalid value for ${error.path}`
        : status === 500
          ? 'Internal server error'
          : error.message;
  response.status(status).json({
    error: message
  });
});

async function start() {
  assertJwtSecret();
  await connectDatabase();
  app.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch((error) => {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  });
}

export default app;
