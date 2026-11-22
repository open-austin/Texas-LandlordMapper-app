import cors from 'cors';
import express from 'express';

export function createApp({ repository, allowedOrigins }) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error('Origin is not allowed by CORS.'));
      },
    }),
  );

  app.get('/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  app.get('/v1/properties/search', async (request, response) => {
    const query = typeof request.query.q === 'string' ? request.query.q.trim() : '';

    if (query.length < 3 || query.length > 200) {
      return response.status(400).json({
        error: 'Query must be between 3 and 200 characters.',
      });
    }

    try {
      const data = await repository.search(query);
      return response.json({ data });
    } catch (error) {
      console.error('Property search failed:', error);
      return response.status(500).json({ error: 'Internal server error.' });
    }
  });

  app.use((error, _request, response, _next) => {
    if (error?.message === 'Origin is not allowed by CORS.') {
      return response.status(403).json({ error: error.message });
    }
    console.error('Unhandled API error:', error);
    return response.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
