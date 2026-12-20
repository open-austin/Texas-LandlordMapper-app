import cors from 'cors';
import express from 'express';

function formatPaginatedResponse(result) {
  if (Array.isArray(result)) {
    return {
      data: result,
      pagination: {
        limit: result.length || 25,
        offset: 0,
        hasMore: false,
      },
    };
  }

  return {
    data: result?.items || [],
    pagination: result?.pagination || {
      limit: 25,
      offset: 0,
      hasMore: false,
    },
  };
}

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

const VALID_SEARCH_FIELDS = new Set(['all', 'address', 'propertyId', 'groupId', 'owner']);

  app.get('/v1/properties/search', async (request, response) => {
    const query = typeof request.query.q === 'string' ? request.query.q.trim() : '';
    const requestedField = typeof request.query.field === 'string' ? request.query.field.trim() : 'all';
    const field = VALID_SEARCH_FIELDS.has(requestedField) ? requestedField : 'all';
    const minLength = field === 'groupId' ? 1 : 3;

    if (query.length < minLength || query.length > 200) {
      return response.status(400).json({
        error: `Query must be between ${minLength} and 200 characters.`,
      });
    }

    const limit = request.query.limit;
    const offset = request.query.offset;

    try {
      const options = field === 'all' ? { limit, offset } : { field, limit, offset };
      const result = await repository.search(query, options);
      return response.json(formatPaginatedResponse(result));
    } catch (error) {
      console.error('Property search failed:', error);
      return response.status(500).json({ error: 'Internal server error.' });
    }
  });

  app.get('/v1/properties/group/:groupId', async (request, response) => {
    const groupId = typeof request.params.groupId === 'string' ? request.params.groupId.trim() : '';

    if (!groupId || groupId.length > 100) {
      return response.status(400).json({
        error: 'Group ID must be between 1 and 100 characters.',
      });
    }

    const limit = request.query.limit;
    const offset = request.query.offset;

    try {
      const result = await repository.findByGroup(groupId, { limit, offset });
      return response.json(formatPaginatedResponse(result));
    } catch (error) {
      console.error('Group property lookup failed:', error);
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
