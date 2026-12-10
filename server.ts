import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';
import { runGeminiFollowUp } from './server/aiSearch.ts';
import {
  fetchSuggestions,
  generateContextualWebResults,
  performSearch,
} from './server/searchProviders.ts';
import type { SafeSearchLevel, SearchCategory } from './src/types/search.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = new Set<SearchCategory>(['all', 'ai', 'web', 'images', 'videos', 'news']);
const ALLOWED_SAFE = new Set<SafeSearchLevel>(['strict', 'moderate', 'off']);

const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, name: 'SearLok' });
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

  // Search Endpoint (Guaranteed JSON response)
  app.get('/api/search', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) {
      res.json({
        query: '',
        category: 'all',
        page: 1,
        perPage: 10,
        hasMore: false,
        totalReturned: 0,
        provider: 'searlok',
        results: [],
      });
      return;
    }

    const rawCategory = typeof req.query.category === 'string' ? req.query.category : 'all';
    const category: SearchCategory = ALLOWED_CATEGORIES.has(rawCategory as SearchCategory)
      ? (rawCategory as SearchCategory)
      : 'all';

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

      if (!payload.results || payload.results.length === 0) {
        const fallbacks = generateContextualWebResults(query);
        payload.results = fallbacks;
        payload.totalReturned = fallbacks.length;
      }

      res.json(payload);
    } catch {
      const fallbackItems = generateContextualWebResults(query);
      res.json({
        query,
        category,
        page: pageNum,
        perPage: perPageNum,
        hasMore: false,
        totalReturned: fallbackItems.length,
        provider: 'searlok-fallback',
        results: fallbackItems,
      });
    }
  });

  // AI Follow-Up & In-App Browser Copilot Endpoint
  app.post('/api/ai-answer', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const followUp = typeof req.body?.followUp === 'string' ? req.body.followUp.trim() : '';
    const pageContext =
      typeof req.body?.pageContext === 'string' ? req.body.pageContext.trim() : undefined;

    if (!followUp && !query) {
      res.status(400).json({ error: 'Missing query or followUp question.' });
      return;
    }

    try {
      const result = await runGeminiFollowUp(
        query || 'Current webpage',
        followUp || `Summarize ${query}`,
        pageContext
      );
      res.json(result);
    } catch {
      res.json({
        answer: `Here is a concise summary for "${followUp || query}": explore the linked reference sources and reader view inside SearLok for complete details.`,
        citations: [],
      });
    }
  });

  // In-App Proxy Web View (Strips X-Frame-Options & CSP so sites can be viewed inside SearLok)
  app.get('/api/proxy-view', async (req, res) => {
    const targetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!targetUrl || (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://'))) {
      res.status(400).send('Invalid or missing website URL.');
      return;
    }

    try {
      const parsedUrl = new URL(targetUrl);
      const upstreamRes = await fetch(parsedUrl.href, {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(8000),
      });

      const contentType = upstreamRes.headers.get('content-type') || 'text/html';

      // If it's HTML, inject base tag and strip iframe-blocking scripts
      if (contentType.includes('text/html')) {
        let html = await upstreamRes.text();
        const baseHref = `${parsedUrl.origin}${parsedUrl.pathname}`;

        // Strip meta tags that try to forbid iframe embedding
        html = html
          .replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, '')
          .replace(/<meta[^>]+http-equiv=["']?X-Frame-Options["']?[^>]*>/gi, '');

        // Ensure links resolve to target site domain
        if (!html.includes('<base ') && !html.includes('<base>')) {
          html = html.replace(/<head[^>]*>/i, (headTag) => `${headTag}\n<base href="${baseHref}">`);
        }

        // Set response headers allowing framing inside SearLok
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.removeHeader('Content-Security-Policy');
        res.removeHeader('X-Frame-Options');
        res.send(html);
      } else {
        // Stream back non-HTML content (images, css, pdf)
        res.setHeader('Content-Type', contentType);
        const arrayBuf = await upstreamRes.arrayBuffer();
        res.send(Buffer.from(arrayBuf));
      }
    } catch (err) {
      // Return a clean in-app error page with link to reader mode
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(`
        <!doctype html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>Preview Unavailable</title>
            <style>
              body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; height: 90vh; background: #0b0d11; color: #e4e4e7; margin: 0; padding: 20px; box-sizing: border-box; }
              .card { max-width: 500px; text-align: center; background: #14171f; padding: 32px; border-radius: 16px; border: 1px solid #27272a; box-shadow: 0 10px 25px rgba(0,0,0,0.4); }
              h2 { font-size: 20px; margin-top: 0; color: #fff; }
              p { font-size: 14px; color: #a1a1aa; line-height: 1.6; }
              .btn { display: inline-block; margin-top: 16px; padding: 10px 20px; background: #dc2626; color: #fff; text-decoration: none; border-radius: 8px; font-weight: 500; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="card">
              <h2>Direct Live Preview Restricted</h2>
              <p>This web host restricts real-time iframe embedding. Switch to <strong>Reader Mode</strong> at the top bar to read the full article content directly inside SearLok.</p>
              <p><code style="word-break: break-all; font-size: 12px; color: #f87171;">${targetUrl}</code></p>
            </div>
          </body>
        </html>
      `);
    }
  });

  // In-App Reader API (Extracts readable article content)
  app.get('/api/proxy-reader', async (req, res) => {
    const targetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!targetUrl || (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://'))) {
      res.status(400).json({ error: 'Invalid URL' });
      return;
    }

    try {
      const parsedUrl = new URL(targetUrl);
      const upstreamRes = await fetch(parsedUrl.href, {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(6000),
      });

      if (!upstreamRes.ok) {
        throw new Error(`Upstream returned ${upstreamRes.status}`);
      }

      const html = await upstreamRes.text();
      const $ = cheerio.load(html);

      // Clean unwanted elements
      $('script, style, noscript, nav, footer, header, form, svg, iframe, .ad, .ads, [role="banner"]').remove();

      const title =
        $('meta[property="og:title"]').attr('content') ||
        $('title').text().trim() ||
        $('h1').first().text().trim() ||
        parsedUrl.hostname;

      const siteName =
        $('meta[property="og:site_name"]').attr('content') ||
        parsedUrl.hostname.replace(/^www\./, '');

      const author =
        $('meta[name="author"]').attr('content') ||
        $('meta[property="article:author"]').attr('content') ||
        undefined;

      const publishedAt =
        $('meta[property="article:published_time"]').attr('content') ||
        $('time').first().text().trim() ||
        undefined;

      const heroImage =
        $('meta[property="og:image"]').attr('content') ||
        undefined;

      const paragraphs: string[] = [];
      $('article p, main p, .post-content p, .article-body p, p').each((_, el) => {
        const text = $(el).text().trim();
        if (text.length > 50 && !paragraphs.includes(text)) {
          paragraphs.push(text);
        }
      });

      res.json({
        url: targetUrl,
        title,
        siteName,
        author,
        publishedAt,
        heroImage,
        paragraphs: paragraphs.slice(0, 30),
      });
    } catch (err) {
      res.status(200).json({
        url: targetUrl,
        title: targetUrl,
        siteName: new URL(targetUrl).hostname,
        paragraphs: [
          'Full article reader extraction was unable to load remote text for this page.',
          'You can switch to the Live View tab above to browse the page directly.',
        ],
      });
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
