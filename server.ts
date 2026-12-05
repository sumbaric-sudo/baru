import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

// Signing key kept exclusively in server memory (process.env override if configured)
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

// In-memory claimed owner password hash when RESEARCHER_PASSWORD env var is unset
interface PasswordHashRecord {
  salt: string;
  hash: string;
}
let claimedPasswordHash: PasswordHashRecord | null = null;

// Active Bearer sessions stored in server memory
const activeSessions = new Map<string, number>();
const MAX_ACTIVE_SESSIONS = 1000;

// Simple rate limiting per IP to deter brute-force password guessing
interface AttemptTracker {
  failures: number;
  blockedUntil: number;
  lastAttemptAt: number;
}
const loginAttempts = new Map<string, AttemptTracker>();
const MAX_TRACKED_IPS = 2000;
const MAX_FAILED_ATTEMPTS = 5;
const BLOCK_DURATION_MS = 60 * 1000;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

function pruneAuthMaps(now: number): void {
  for (const [sid, exp] of activeSessions.entries()) {
    if (exp <= now) {
      activeSessions.delete(sid);
    }
  }
  if (activeSessions.size > MAX_ACTIVE_SESSIONS) {
    const excess = activeSessions.size - MAX_ACTIVE_SESSIONS;
    let deleted = 0;
    for (const sid of activeSessions.keys()) {
      activeSessions.delete(sid);
      deleted++;
      if (deleted >= excess) break;
    }
  }

  for (const [ip, tracker] of loginAttempts.entries()) {
    if (
      (tracker.blockedUntil > 0 && tracker.blockedUntil <= now) ||
      now - tracker.lastAttemptAt > ATTEMPT_WINDOW_MS
    ) {
      loginAttempts.delete(ip);
    }
  }
  if (loginAttempts.size > MAX_TRACKED_IPS) {
    const excess = loginAttempts.size - MAX_TRACKED_IPS;
    let deleted = 0;
    for (const ip of loginAttempts.keys()) {
      loginAttempts.delete(ip);
      deleted++;
      if (deleted >= excess) break;
    }
  }
}

function getEnvPassword(): string {
  return process.env.RESEARCHER_PASSWORD?.trim() || '';
}

function getAuthMode(): 'env' | 'claimed' | 'unconfigured' {
  if (getEnvPassword()) return 'env';
  if (claimedPasswordHash) return 'claimed';
  return 'unconfigured';
}

function hashPassword(password: string): PasswordHashRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordAgainstRecord(password: string, record: PasswordHashRecord): boolean {
  const candidate = crypto.scryptSync(password, record.salt, 64);
  const stored = Buffer.from(record.hash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

function verifyPasswordAgainstEnv(password: string, envPass: string): boolean {
  const a = crypto.createHash('sha256').update(password, 'utf8').digest();
  const b = crypto.createHash('sha256').update(envPass, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function issueSessionToken(): string {
  pruneAuthMaps(Date.now());
  const sessionId = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
  const token = `${sessionId}.${sig}`;
  activeSessions.set(sessionId, Date.now() + SESSION_TTL_MS);
  return token;
}

function extractSessionIdFromHeader(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  if (!sessionId || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(sessionId)
    .digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  const expiresAt = activeSessions.get(sessionId);
  if (!expiresAt || expiresAt < Date.now()) {
    activeSessions.delete(sessionId);
    return null;
  }
  return sessionId;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const first = forwarded.split(',')[0].trim();
    const cleaned = first.replace(/[^0-9a-fA-F.:]/g, '').slice(0, 64);
    if (cleaned) return cleaned;
  }
  return (req.ip || 'unknown').slice(0, 64);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/researcher-auth/status', (req: Request, res: Response) => {
    const mode = getAuthMode();
    const sessionId = extractSessionIdFromHeader(req);
    res.json({
      mode,
      configured: mode !== 'unconfigured',
      authenticated: sessionId !== null,
    });
  });

  app.post('/api/researcher-auth/setup', (req: Request, res: Response) => {
    if (getAuthMode() !== 'unconfigured') {
      res.status(409).json({
        error: 'Password peneliti sudah dikonfigurasi. Gunakan formulir masuk.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.trim().length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Password peneliti minimal 6 karakter dan maksimal 128 karakter.',
      });
      return;
    }

    claimedPasswordHash = hashPassword(password);
    const token = issueSessionToken();
    res.status(201).json({
      token,
      expiresInMs: SESSION_TTL_MS,
      mode: 'claimed',
    });
  });

  app.post('/api/researcher-auth/login', (req: Request, res: Response) => {
    const now = Date.now();
    pruneAuthMaps(now);
    const clientIp = getClientIp(req);
    const existingTracker = loginAttempts.get(clientIp);
    if (existingTracker && existingTracker.blockedUntil > now) {
      const waitSec = Math.ceil((existingTracker.blockedUntil - now) / 1000);
      res.status(429).json({
        error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${waitSec} detik.`,
      });
      return;
    }

    const tracker =
      existingTracker && existingTracker.blockedUntil > 0 && existingTracker.blockedUntil <= now
        ? undefined
        : existingTracker;

    const mode = getAuthMode();
    if (mode === 'unconfigured') {
      res.status(400).json({
        error: 'Password peneliti belum diatur. Silakan buat password owner terlebih dahulu.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Masukkan password peneliti terlebih dahulu.' });
      return;
    }

    const valid =
      mode === 'env'
        ? verifyPasswordAgainstEnv(password, getEnvPassword())
        : claimedPasswordHash !== null && verifyPasswordAgainstRecord(password, claimedPasswordHash);

    if (!valid) {
      const nextFailures = (tracker?.failures ?? 0) + 1;
      loginAttempts.set(clientIp, {
        failures: nextFailures,
        blockedUntil: nextFailures >= MAX_FAILED_ATTEMPTS ? now + BLOCK_DURATION_MS : 0,
        lastAttemptAt: now,
      });
      res.status(401).json({
        error: 'Password salah. Hanya Peneliti / Owner yang dapat mengakses data semua petani.',
      });
      return;
    }

    loginAttempts.delete(clientIp);
    const token = issueSessionToken();
    res.json({
      token,
      expiresInMs: SESSION_TTL_MS,
      mode,
    });
  });

  app.post('/api/researcher-auth/logout', (req: Request, res: Response) => {
    const sessionId = extractSessionIdFromHeader(req);
    if (sessionId) {
      activeSessions.delete(sessionId);
    }
    res.json({ ok: true });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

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

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
