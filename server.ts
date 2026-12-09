import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchSuggestions, performSearch } from './server/searchProviders.ts';
import type { SafeSearchLevel, SearchCategory } from './src/types/search.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = new Set<SearchCategory>(['web', 'images', 'videos', 'news']);
const ALLOWED_SAFE = new Set<SafeSearchLevel>(['strict', 'moderate', 'off']);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/suggest', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const lang = typeof req.query.lang === 'string' ? req.query.lang : 'en';
    const region = typeof req.query.region === 'string' ? req.query.region : 'US';

    if (!q || q.length > 200) {
      res.json({ query: q, suggestions: [] });
      return;
    }

    try {
      const suggestions = await fetchSuggestions(q, lang, region);
      res.json({ query: q, suggestions });
    } catch {
      res.json({ query: q, suggestions: [] });
    }
  });

  app.get('/api/search', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) {
      res.status(400).json({ error: 'Please enter a search query.' });
      return;
    }
    if (query.length > 400) {
      res.status(400).json({ error: 'Search query must be 400 characters or fewer.' });
      return;
    }

    const rawCategory = typeof req.query.category === 'string' ? req.query.category : 'web';
    const category: SearchCategory = ALLOWED_CATEGORIES.has(rawCategory as SearchCategory)
      ? (rawCategory as SearchCategory)
      : 'web';

    const rawSafe = typeof req.query.safe === 'string' ? req.query.safe : 'moderate';
    const safeSearch: SafeSearchLevel = ALLOWED_SAFE.has(rawSafe as SafeSearchLevel)
      ? (rawSafe as SafeSearchLevel)
      : 'moderate';

    const pageNum = Math.max(1, Math.min(20, parseInt(String(req.query.page || '1'), 10) || 1));
    const defaultPerPage = category === 'images' ? 20 : category === 'videos' ? 12 : 10;
    const perPageNum = Math.max(
      5,
      Math.min(30, parseInt(String(req.query.perPage || defaultPerPage), 10) || defaultPerPage)
    );
    const language = typeof req.query.lang === 'string' ? req.query.lang : 'en';
    const region = typeof req.query.region === 'string' ? req.query.region : 'US';

    try {
      const payload = await performSearch({
        query,
        category,
        page: pageNum,
        perPage: perPageNum,
        language,
        region,
        safeSearch,
      });
      res.json(payload);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach the search provider right now. Please try again.';
      res.status(502).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`SearLok server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
