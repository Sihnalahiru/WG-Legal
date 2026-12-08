import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express, {type NextFunction, type Request, type Response} from 'express';
import {createServer as createViteServer} from 'vite';

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const LOCAL_REGISTER_FILE = path.resolve(DATA_DIR, 'register-backup.json');

function requireCsrfGuard(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'LexRegister') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to 403
    }
  }
  res.status(403).json({error: 'Invalid request origin or missing CSRF header'});
}

function ensureLocalDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  if (!LOCAL_REGISTER_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid local storage path');
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json({limit: '15mb'}));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  // Local server backup endpoints (persists across browser clears in preview/self-hosted)
  app.get('/api/register', (_req, res) => {
    try {
      ensureLocalDataDir();
      if (!fs.existsSync(LOCAL_REGISTER_FILE)) {
        res.json({exists: false, data: null});
        return;
      }
      const raw = fs.readFileSync(LOCAL_REGISTER_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      res.json({exists: true, data: parsed});
    } catch {
      res.json({exists: false, data: null});
    }
  });

  app.put('/api/register', requireCsrfGuard, (req, res) => {
    try {
      const payload = req.body;
      if (!payload || typeof payload !== 'object' || !Array.isArray(payload.cases)) {
        res.status(400).json({error: 'Invalid register payload'});
        return;
      }
      ensureLocalDataDir();
      const tmpFile = `${LOCAL_REGISTER_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tmpFile, LOCAL_REGISTER_FILE);
      res.json({saved: true, updatedAt: new Date().toISOString()});
    } catch {
      res.status(500).json({error: 'Failed to save local register backup'});
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`LexRegister server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
