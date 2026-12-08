import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, {type NextFunction, type Request, type Response} from 'express';
import {createServer as createViteServer} from 'vite';

dotenv.config();

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE_NAME = 'lexreg_sid';
const DATA_DIR = path.resolve(process.cwd(), '.data');
const LOCAL_REGISTER_FILE = path.resolve(DATA_DIR, 'register-backup.json');

interface GitHubSession {
  accessToken: string;
  user: {
    login: string;
    name: string | null;
    avatar_url: string;
    html_url: string;
  };
  createdAt: number;
}

const sessionStore = new Map<string, GitHubSession>();

function signValue(value: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(value).digest('base64url');
  return `${value}.${sig}`;
}

function verifySignedValue(signed: string | undefined): string | null {
  if (!signed || !signed.includes('.')) return null;
  const idx = signed.lastIndexOf('.');
  const value = signed.slice(0, idx);
  const sig = signed.slice(idx + 1);
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(value).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return value;
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function setSessionCookie(res: Response, sessionId: string) {
  const signed = signValue(sessionId);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(signed)}; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function getAppBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function getGitHubCredentials(req: Request): {
  token: string | null;
  mode: 'oauth' | 'env' | 'none';
  user: GitHubSession['user'] | null;
} {
  const cookies = parseCookies(req);
  const sid = verifySignedValue(cookies[SESSION_COOKIE_NAME]);
  if (sid) {
    const session = sessionStore.get(sid);
    if (session) {
      return {token: session.accessToken, mode: 'oauth', user: session.user};
    }
  }
  const envToken = process.env.GITHUB_TOKEN?.trim();
  if (envToken) {
    return {token: envToken, mode: 'env', user: null};
  }
  return {token: null, mode: 'none', user: null};
}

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

function validateRepoIdentifier(value: unknown, label: string): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9._-]{1,100}$/.test(value)) {
    throw new Error(`Invalid ${label}`);
  }
  return value;
}

function validateBranch(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9._/-]{1,100}$/.test(value) || value.includes('..')) {
    throw new Error('Invalid branch name');
  }
  return value;
}

function validateGitHubFilePath(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 240 ||
    value.startsWith('/') ||
    value.includes('..') ||
    !/^[a-zA-Z0-9._/-]+$/.test(value)
  ) {
    throw new Error('Invalid repository file path');
  }
  return value;
}

async function githubFetch(urlPath: string, token: string, init?: RequestInit) {
  const response = await fetch(`https://api.github.com${urlPath}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'WG-Legal-Register-PWA',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.headers || {}),
    },
  });
  return response;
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
      res.status(500).json({error: 'Failed to read local register backup'});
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

  // GitHub OAuth & status
  app.get('/api/github/status', async (req, res) => {
    const creds = getGitHubCredentials(req);
    const oauthConfigured = Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
    const envConfigured = Boolean(process.env.GITHUB_TOKEN);
    const callbackUrl = `${getAppBaseUrl(req)}/auth/callback`;

    let user = creds.user;
    if (creds.mode === 'env' && creds.token && !user) {
      try {
        const userRes = await githubFetch('/user', creds.token);
        if (userRes.ok) {
          const data = (await userRes.json()) as GitHubSession['user'];
          user = {
            login: data.login,
            name: data.name,
            avatar_url: data.avatar_url,
            html_url: data.html_url,
          };
        }
      } catch {
        // ignore transient lookup failure
      }
    }

    res.json({
      connected: Boolean(creds.token),
      mode: creds.mode,
      user,
      oauthConfigured,
      envConfigured,
      callbackUrl,
      defaultRepo: {
        owner: process.env.GITHUB_OWNER || user?.login || '',
        repo: process.env.GITHUB_REPO || 'wg-legal-register-data',
        branch: process.env.GITHUB_BRANCH || 'main',
        path: 'data/legal-register.json',
      },
    });
  });

  app.get('/api/auth/github/url', (req, res) => {
    const clientId = process.env.GITHUB_CLIENT_ID?.trim();
    const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
    const callbackUrl = `${getAppBaseUrl(req)}/auth/callback`;

    if (!clientId || !clientSecret) {
      res.status(400).json({
        error: 'GitHub OAuth is not configured on the server.',
        callbackUrl,
      });
      return;
    }

    const nonce = crypto.randomBytes(16).toString('hex');
    const state = signValue(nonce);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      scope: 'repo read:user',
      state,
    });

    res.json({
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
      callbackUrl,
    });
  });

  const handleOAuthCallback = async (req: Request, res: Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const clientId = process.env.GITHUB_CLIENT_ID?.trim();
    const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();

    if (!code || !verifySignedValue(state) || !clientId || !clientSecret) {
      res.status(400).send(`
        <html><body style="font-family:sans-serif;padding:24px;">
          <h3>GitHub Authorization Failed</h3>
          <p>Invalid OAuth state or missing server credentials.</p>
          <script>setTimeout(() => window.close(), 2500);</script>
        </body></html>
      `);
      return;
    }

    try {
      const callbackUrl = `${getAppBaseUrl(req)}/auth/callback`;
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: callbackUrl,
        }),
      });

      const tokenJson = (await tokenRes.json()) as {access_token?: string; error?: string};
      if (!tokenJson.access_token) {
        throw new Error(tokenJson.error || 'Token exchange failed');
      }

      const userRes = await githubFetch('/user', tokenJson.access_token);
      if (!userRes.ok) {
        throw new Error('Failed to load GitHub profile');
      }
      const userData = (await userRes.json()) as GitHubSession['user'];

      const sid = crypto.randomBytes(24).toString('hex');
      sessionStore.set(sid, {
        accessToken: tokenJson.access_token,
        user: {
          login: userData.login,
          name: userData.name,
          avatar_url: userData.avatar_url,
          html_url: userData.html_url,
        },
        createdAt: Date.now(),
      });
      setSessionCookie(res, sid);

      const safeUserPayload = JSON.stringify({
        login: userData.login,
        name: userData.name,
        avatar_url: userData.avatar_url,
      }).replace(/</g, '\\u003c');

      res.send(`
        <!doctype html>
        <html>
          <body style="font-family:system-ui,sans-serif;padding:32px;text-align:center;color:#0f172a;">
            <h3>GitHub Connected</h3>
            <p>Authentication successful. Returning to WG Legal Register...</p>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', user: ${safeUserPayload} }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
          </body>
        </html>
      `);
    } catch {
      res.status(500).send(`
        <html><body style="font-family:sans-serif;padding:24px;">
          <h3>GitHub Connection Error</h3>
          <p>Could not complete GitHub sign-in. Please close this window and try again.</p>
        </body></html>
      `);
    }
  };

  app.get(['/auth/callback', '/auth/callback/'], handleOAuthCallback);

  app.post('/api/auth/github/logout', requireCsrfGuard, (req, res) => {
    const cookies = parseCookies(req);
    const sid = verifySignedValue(cookies[SESSION_COOKIE_NAME]);
    if (sid) {
      sessionStore.delete(sid);
    }
    clearSessionCookie(res);
    res.json({ok: true});
  });

  // List repositories for authenticated user
  app.get('/api/github/repos', async (req, res) => {
    const creds = getGitHubCredentials(req);
    if (!creds.token) {
      res.status(401).json({error: 'Not connected to GitHub'});
      return;
    }
    try {
      const ghRes = await githubFetch('/user/repos?sort=updated&per_page=50&affiliation=owner,collaborator,organization_member', creds.token);
      if (!ghRes.ok) {
        res.status(ghRes.status).json({error: 'Failed to list GitHub repositories'});
        return;
      }
      const repos = (await ghRes.json()) as Array<{
        id: number;
        name: string;
        full_name: string;
        private: boolean;
        default_branch: string;
        html_url: string;
        owner: {login: string};
      }>;
      res.json({
        repos: repos.map((r) => ({
          id: r.id,
          name: r.name,
          fullName: r.full_name,
          owner: r.owner.login,
          private: r.private,
          defaultBranch: r.default_branch,
          htmlUrl: r.html_url,
        })),
      });
    } catch {
      res.status(500).json({error: 'Unable to fetch repositories from GitHub'});
    }
  });

  // Create a dedicated private repository for Legal Register
  app.post('/api/github/create-repo', requireCsrfGuard, async (req, res) => {
    const creds = getGitHubCredentials(req);
    if (!creds.token) {
      res.status(401).json({error: 'Not connected to GitHub'});
      return;
    }
    try {
      const name = validateRepoIdentifier(req.body?.name, 'repository name');
      const isPrivate = req.body?.private !== false;
      const ghRes = await githubFetch('/user/repos', creds.token, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name,
          description: 'LexRegister Legal & Litigation Case Register — Versioned JSON & Document Store',
          private: isPrivate,
          auto_init: true,
        }),
      });
      const data = await ghRes.json();
      if (!ghRes.ok) {
        res.status(ghRes.status).json({error: data?.message || 'Failed to create repository'});
        return;
      }
      res.json({
        repo: {
          id: data.id,
          name: data.name,
          fullName: data.full_name,
          owner: data.owner?.login,
          private: data.private,
          defaultBranch: data.default_branch || 'main',
          htmlUrl: data.html_url,
        },
      });
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Invalid repository settings'});
    }
  });

  // Pull register JSON from GitHub repository
  app.get('/api/github/pull', async (req, res) => {
    const creds = getGitHubCredentials(req);
    if (!creds.token) {
      res.status(401).json({error: 'Not connected to GitHub'});
      return;
    }
    try {
      const owner = validateRepoIdentifier(req.query.owner, 'owner');
      const repo = validateRepoIdentifier(req.query.repo, 'repo');
      const branch = validateBranch(req.query.branch || 'main');
      const filePath = validateGitHubFilePath(req.query.path || 'data/legal-register.json');

      const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
      const ghRes = await githubFetch(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
        creds.token
      );
      if (ghRes.status === 404) {
        res.json({exists: false, data: null, sha: null});
        return;
      }
      if (!ghRes.ok) {
        const errBody = await ghRes.json().catch(() => ({}));
        res.status(ghRes.status).json({error: errBody?.message || 'Failed to pull from GitHub'});
        return;
      }
      const fileJson = (await ghRes.json()) as {content?: string; sha: string; html_url: string};
      const decoded = Buffer.from((fileJson.content || '').replace(/\n/g, ''), 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      res.json({
        exists: true,
        data: parsed,
        sha: fileJson.sha,
        htmlUrl: fileJson.html_url,
      });
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Failed to pull data'});
    }
  });

  // Commit & sync register JSON (and optional attachment blobs) to GitHub
  app.post('/api/github/sync', requireCsrfGuard, async (req, res) => {
    const creds = getGitHubCredentials(req);
    if (!creds.token) {
      res.status(401).json({error: 'Not connected to GitHub'});
      return;
    }
    try {
      const owner = validateRepoIdentifier(req.body?.owner, 'owner');
      const repo = validateRepoIdentifier(req.body?.repo, 'repo');
      const branch = validateBranch(req.body?.branch || 'main');
      const filePath = validateGitHubFilePath(req.body?.path || 'data/legal-register.json');
      const commitMessage =
        typeof req.body?.message === 'string' && req.body.message.trim()
          ? req.body.message.trim().slice(0, 180)
          : `Sync legal register (${new Date().toISOString()})`;
      const payload = req.body?.payload;
      if (!payload || typeof payload !== 'object' || !Array.isArray(payload.cases)) {
        res.status(400).json({error: 'Invalid register payload'});
        return;
      }

      const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
      // Check current remote SHA so update succeeds cleanly
      let currentSha: string | undefined = typeof req.body?.knownSha === 'string' ? req.body.knownSha : undefined;
      if (!currentSha) {
        const headCheck = await githubFetch(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
          creds.token
        );
        if (headCheck.ok) {
          const existing = (await headCheck.json()) as {sha?: string};
          currentSha = existing.sha;
        }
      }

      // Compute integrity checksum
      const canonicalJson = JSON.stringify(payload, null, 2);
      const sha256 = crypto.createHash('sha256').update(canonicalJson).digest('hex');
      const envelope = {
        ...payload,
        integrity: {
          algorithm: 'SHA-256',
          checksum: sha256,
          syncedAt: new Date().toISOString(),
        },
      };

      const contentBase64 = Buffer.from(JSON.stringify(envelope, null, 2), 'utf8').toString('base64');
      const putRes = await githubFetch(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`,
        creds.token,
        {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            message: commitMessage,
            content: contentBase64,
            branch,
            ...(currentSha ? {sha: currentSha} : {}),
          }),
        }
      );

      const putData = await putRes.json();
      if (!putRes.ok) {
        res.status(putRes.status).json({
          error: putData?.message || 'GitHub commit failed',
          conflict: putRes.status === 409,
        });
        return;
      }

      // Sync any pending document files if provided
      const uploadedDocs: Array<{id: string; githubPath: string; sha: string}> = [];
      if (Array.isArray(req.body?.documentsToUpload)) {
        for (const doc of req.body.documentsToUpload.slice(0, 10)) {
          if (
            !doc ||
            typeof doc.id !== 'string' ||
            typeof doc.caseNo !== 'string' ||
            typeof doc.fileName !== 'string' ||
            typeof doc.base64Data !== 'string'
          ) {
            continue;
          }
          const safeCase = doc.caseNo.replace(/[^a-zA-Z0-9._-]/g, '_');
          const safeFile = doc.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
          const docPath = validateGitHubFilePath(`documents/${safeCase}/${doc.id}_${safeFile}`);
          const encDocPath = docPath.split('/').map(encodeURIComponent).join('/');
          const rawB64 = doc.base64Data.includes(',') ? doc.base64Data.split(',')[1] : doc.base64Data;

          let docSha: string | undefined;
          const checkDoc = await githubFetch(
            `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encDocPath}?ref=${encodeURIComponent(branch)}`,
            creds.token
          );
          if (checkDoc.ok) {
            const existingDoc = (await checkDoc.json()) as {sha?: string};
            docSha = existingDoc.sha;
          }

          const docPut = await githubFetch(
            `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encDocPath}`,
            creds.token,
            {
              method: 'PUT',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                message: `Upload case document ${safeFile} for ${doc.caseNo}`,
                content: rawB64,
                branch,
                ...(docSha ? {sha: docSha} : {}),
              }),
            }
          );
          if (docPut.ok) {
            const docPutJson = (await docPut.json()) as {content?: {sha?: string}};
            uploadedDocs.push({
              id: doc.id,
              githubPath: docPath,
              sha: docPutJson.content?.sha || '',
            });
          }
        }
      }

      res.json({
        ok: true,
        commitSha: putData.commit?.sha,
        htmlUrl: putData.commit?.html_url,
        contentSha: putData.content?.sha,
        checksum: sha256,
        committedAt: new Date().toISOString(),
        uploadedDocs,
      });
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'GitHub sync failed'});
    }
  });

  // Fetch GitHub commit version history
  app.get('/api/github/history', async (req, res) => {
    const creds = getGitHubCredentials(req);
    if (!creds.token) {
      res.status(401).json({error: 'Not connected to GitHub'});
      return;
    }
    try {
      const owner = validateRepoIdentifier(req.query.owner, 'owner');
      const repo = validateRepoIdentifier(req.query.repo, 'repo');
      const branch = validateBranch(req.query.branch || 'main');
      const filePath = validateGitHubFilePath(req.query.path || 'data/legal-register.json');

      const ghRes = await githubFetch(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?sha=${encodeURIComponent(branch)}&path=${encodeURIComponent(filePath)}&per_page=20`,
        creds.token
      );
      if (!ghRes.ok) {
        res.status(ghRes.status).json({error: 'Failed to load commit history'});
        return;
      }
      const commits = (await ghRes.json()) as Array<{
        sha: string;
        html_url: string;
        commit: {
          message: string;
          author: {name: string; date: string};
        };
      }>;
      res.json({
        commits: commits.map((c) => ({
          sha: c.sha,
          message: c.commit.message,
          author: c.commit.author.name,
          date: c.commit.author.date,
          htmlUrl: c.html_url,
        })),
      });
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Invalid history query'});
    }
  });

  // Restore snapshot from specific commit SHA
  app.get('/api/github/snapshot', async (req, res) => {
    const creds = getGitHubCredentials(req);
    if (!creds.token) {
      res.status(401).json({error: 'Not connected to GitHub'});
      return;
    }
    try {
      const owner = validateRepoIdentifier(req.query.owner, 'owner');
      const repo = validateRepoIdentifier(req.query.repo, 'repo');
      const sha = validateRepoIdentifier(req.query.sha, 'commit sha');
      const filePath = validateGitHubFilePath(req.query.path || 'data/legal-register.json');
      const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');

      const ghRes = await githubFetch(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(sha)}`,
        creds.token
      );
      if (!ghRes.ok) {
        res.status(ghRes.status).json({error: 'Snapshot not found at this commit'});
        return;
      }
      const fileJson = (await ghRes.json()) as {content?: string};
      const decoded = Buffer.from((fileJson.content || '').replace(/\n/g, ''), 'base64').toString('utf8');
      res.json({data: JSON.parse(decoded)});
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Failed to load snapshot'});
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/auth/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LexRegister server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
