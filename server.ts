import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express, { type Express, type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

interface WeatherCacheEntry {
  expiresAt: number;
  payload: {
    times: string[];
    precipitation_sum: Array<number | null>;
    precipitation_probability_max: Array<number | null>;
  };
}

const WEATHER_SERVER_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_WEATHER_CACHE_ENTRIES = 500;
const MAX_TRACKED_IPS = 2000;
const WEATHER_RATE_WINDOW_MS = 60 * 1000;
const MAX_WEATHER_REQUESTS_PER_WINDOW = 60;

function getClientIp(req: Request): string {
  const rawIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const cleaned = rawIp.replace(/[^0-9a-fA-F.:]/g, '').slice(0, 64);
  return cleaned || 'unknown';
}

export function createApiApp(): Express {
  const weatherCache = new Map<string, WeatherCacheEntry>();
  const weatherRateTracker = new Map<string, { count: number; windowStart: number }>();

  function pruneWeatherCache(now: number): void {
    for (const [key, entry] of weatherCache.entries()) {
      if (entry.expiresAt <= now) {
        weatherCache.delete(key);
      }
    }
    if (weatherCache.size > MAX_WEATHER_CACHE_ENTRIES) {
      const excess = weatherCache.size - MAX_WEATHER_CACHE_ENTRIES;
      let deleted = 0;
      for (const key of weatherCache.keys()) {
        weatherCache.delete(key);
        deleted++;
        if (deleted >= excess) break;
      }
    }

    for (const [ip, tracker] of weatherRateTracker.entries()) {
      if (now - tracker.windowStart >= WEATHER_RATE_WINDOW_MS) {
        weatherRateTracker.delete(ip);
      }
    }
    if (weatherRateTracker.size > MAX_TRACKED_IPS) {
      const excess = weatherRateTracker.size - MAX_TRACKED_IPS;
      let deleted = 0;
      for (const ip of weatherRateTracker.keys()) {
        weatherRateTracker.delete(ip);
        deleted++;
        if (deleted >= excess) break;
      }
    }
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
    next();
  });

  app.use(express.json({ limit: '32kb' }));
  app.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Format JSON permintaan tidak valid.' });
      return;
    }
    next(err);
  });

  app.get('/api/weather', async (req: Request, res: Response) => {
    const now = Date.now();
    pruneWeatherCache(now);
    const clientIp = getClientIp(req);
    const rateEntry = weatherRateTracker.get(clientIp);
    if (rateEntry && now - rateEntry.windowStart < WEATHER_RATE_WINDOW_MS) {
      if (rateEntry.count >= MAX_WEATHER_REQUESTS_PER_WINDOW) {
        res.status(429).json({
          error: 'Terlalu banyak permintaan prakiraan cuaca. Coba lagi sebentar.',
        });
        return;
      }
      rateEntry.count += 1;
    } else {
      weatherRateTracker.set(clientIp, { count: 1, windowStart: now });
    }

    const latParam = typeof req.query.lat === 'string' ? req.query.lat.trim() : '';
    const lngParam = typeof req.query.lng === 'string' ? req.query.lng.trim() : '';
    const latRaw = latParam.length > 0 ? Number(latParam) : NaN;
    const lngRaw = lngParam.length > 0 ? Number(lngParam) : NaN;

    if (
      !Number.isFinite(latRaw) ||
      !Number.isFinite(lngRaw) ||
      latRaw < -90 ||
      latRaw > 90 ||
      lngRaw < -180 ||
      lngRaw > 180
    ) {
      res.status(400).json({ error: 'Koordinat lat/lng tidak valid.' });
      return;
    }

    const cacheKey = `${latRaw.toFixed(3)},${lngRaw.toFixed(3)}`;
    const cached = weatherCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(cached.payload);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${latRaw.toFixed(5)}&longitude=${lngRaw.toFixed(5)}&daily=precipitation_sum,precipitation_probability_max&past_days=7&forecast_days=7&timezone=auto`;
      const upstream = await fetch(url, { signal: controller.signal });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Layanan prakiraan cuaca sedang tidak tersedia.' });
        return;
      }
      const data = (await upstream.json()) as {
        daily?: {
          time?: string[];
          precipitation_sum?: Array<number | null>;
          precipitation_probability_max?: Array<number | null>;
        };
      };
      const times = Array.isArray(data.daily?.time) ? data.daily.time : [];
      const precipSums = Array.isArray(data.daily?.precipitation_sum)
        ? data.daily.precipitation_sum
        : [];
      const precipProbs = Array.isArray(data.daily?.precipitation_probability_max)
        ? data.daily.precipitation_probability_max
        : [];

      const payload = {
        times,
        precipitation_sum: precipSums,
        precipitation_probability_max: precipProbs,
      };
      weatherCache.set(cacheKey, {
        expiresAt: Date.now() + WEATHER_SERVER_CACHE_TTL_MS,
        payload,
      });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(payload);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        res.status(504).json({ error: 'Waktu tunggu prakiraan cuaca habis.' });
      } else {
        res.status(502).json({ error: 'Respon prakiraan cuaca tidak dapat diproses.' });
      }
    } finally {
      clearTimeout(timer);
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  return app;
}

export async function startServer(): Promise<void> {
  const app = createApiApp();
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');
  const http = await import('node:http');
  const httpServer = http.createServer(app);

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', async (req: Request, res: Response, next) => {
        try {
          const result = await vite.transformRequest(req.originalUrl);
          if (!result) {
            next();
            return;
          }
          const patchedCode = result.code
            .replace(
              /transport\.connect\(createHMRHandler\(handleMessage\)\);?/g,
              '/* HMR WebSocket disabled via DISABLE_HMR=true */'
            )
            .replace(
              /else\s+throw new SendBeforeConnectError\("send was called before connect"\);?/g,
              'else return; /* HMR WebSocket disabled via DISABLE_HMR=true */'
            )
            .replace(
              /else\s+throw new SendBeforeConnectError\("invoke was called before connect"\);?/g,
              'else return undefined; /* HMR WebSocket disabled via DISABLE_HMR=true */'
            );
          res.status(200).type('application/javascript').send(patchedCode);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest' ||
            base === 'index.html'
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.use((_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

const isMainModule =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
