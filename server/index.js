const express = require('express');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const fs = require('fs');

// Load environment variables from parent directory or server directory
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3002;

// Configuration
const GITHUB_OWNER = process.env.GITHUB_OWNER || 'FaazTechSolutions';
const GITHUB_REPO = process.env.GITHUB_REPO || 'Platform4x';
const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID || 'Iv23liDGTX0tmeZDLMt6';
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET || 'crm_docs_secret_token_default';
const GITHUB_APP_ID = process.env.GITHUB_APP_ID;
const GITHUB_APP_PRIVATE_KEY = process.env.GITHUB_APP_PRIVATE_KEY;

const JWT_SECRET = GITHUB_CLIENT_SECRET || 'fts_docs_jwt_secret_key';

// CORS
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,https://faaztechsolutions.github.io')
  .split(',')
  .map(o => o.trim());

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:')) {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  credentials: true
}));

app.use(cookieParser());
app.use(express.json());

// Session token generation and validation
function createSessionToken(user) {
  return jwt.sign(
    {
      username: user.username,
      name: user.name,
      avatarUrl: user.avatarUrl,
      authorized: true
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function verifySessionToken(token) {
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

// Helper: Generate GitHub App JWT (RS256)
function generateAppJwt() {
  if (!GITHUB_APP_ID || !GITHUB_APP_PRIVATE_KEY) return null;
  try {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iat: now - 60,
      exp: now + (10 * 60),
      iss: GITHUB_APP_ID.replace(/"/g, '')
    };
    const cleanKey = GITHUB_APP_PRIVATE_KEY.replace(/"/g, '').replace(/\\n/g, '\n');
    return jwt.sign(payload, cleanKey, { algorithm: 'RS256' });
  } catch (err) {
    console.error('Error generating GitHub App JWT:', err.message);
    return null;
  }
}

// Helper: Check if user is an authorized collaborator or owner
async function checkRepoCollaborator(username, userAccessToken) {
  const cleanUsername = String(username).toLowerCase().trim();

  // Rule 1: Repository Owner account
  if (cleanUsername === GITHUB_OWNER.toLowerCase()) {
    return { authorized: true, reason: 'Repository Owner' };
  }

  // Rule 2: Check via user's GitHub OAuth Access Token
  if (userAccessToken) {
    try {
      // 3a. Check direct repository collaborator endpoint
      const collabRes = await fetch(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/collaborators/${encodeURIComponent(username)}`,
        {
          headers: {
            'Authorization': `Bearer ${userAccessToken}`,
            'Accept': 'application/vnd.github+json',
            'User-Agent': 'Platform4x-Backend'
          }
        }
      );

      // Status 204 = Collaborator, 200 = OK
      if (collabRes.status === 204 || collabRes.status === 200) {
        return { authorized: true, reason: 'Verified GitHub Repository Collaborator' };
      }

      // 3b. Check if user has read/push/pull permissions on the repo
      const repoRes = await fetch(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`,
        {
          headers: {
            'Authorization': `Bearer ${userAccessToken}`,
            'Accept': 'application/vnd.github+json',
            'User-Agent': 'Platform4x-Backend'
          }
        }
      );

      if (repoRes.ok) {
        const repoData = await repoRes.json();
        if (repoData.permissions && (repoData.permissions.admin || repoData.permissions.push || repoData.permissions.pull)) {
          return { authorized: true, reason: 'Verified Repository Access Permissions' };
        }
      }

      // 3c. Check if user is a member of the organization
      const orgMemberRes = await fetch(
        `https://api.github.com/orgs/${GITHUB_OWNER}/members/${encodeURIComponent(username)}`,
        {
          headers: {
            'Authorization': `Bearer ${userAccessToken}`,
            'Accept': 'application/vnd.github+json',
            'User-Agent': 'Platform4x-Backend'
          }
        }
      );

      if (orgMemberRes.status === 204 || orgMemberRes.status === 200) {
        return { authorized: true, reason: 'Verified Organization Member' };
      }
    } catch (apiErr) {
      console.error('GitHub API check error:', apiErr.message);
    }
  }

  // Rule 4: Check via GitHub App installation token if available
  const appJwt = generateAppJwt();
  if (appJwt) {
    try {
      const installsRes = await fetch('https://api.github.com/app/installations', {
        headers: {
          'Authorization': `Bearer ${appJwt}`,
          'Accept': 'application/vnd.github+json',
          'User-Agent': 'Platform4x-Backend'
        }
      });

      if (installsRes.ok) {
        const installations = await installsRes.json();
        const targetInstall = installations.find(i =>
          i.account && i.account.login.toLowerCase() === GITHUB_OWNER.toLowerCase()
        ) || installations[0];

        if (targetInstall) {
          const tokenRes = await fetch(`https://api.github.com/app/installations/${targetInstall.id}/access_tokens`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${appJwt}`,
              'Accept': 'application/vnd.github+json',
              'User-Agent': 'Platform4x-Backend'
            }
          });

          if (tokenRes.ok) {
            const tokenData = await tokenRes.json();
            const instToken = tokenData.token;

            // 4a. Check direct repository collaborator status
            const appCollabRes = await fetch(
              `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/collaborators/${encodeURIComponent(username)}`,
              {
                headers: {
                  'Authorization': `Bearer ${instToken}`,
                  'Accept': 'application/vnd.github+json',
                  'User-Agent': 'Platform4x-Backend'
                }
              }
            );

            if (appCollabRes.status === 204 || appCollabRes.status === 200) {
              return { authorized: true, reason: 'Verified via GitHub App as Repository Collaborator' };
            }

            // 4b. Check if user has a pending invitation to this repository
            try {
              const invRes = await fetch(
                `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/invitations`,
                {
                  headers: {
                    'Authorization': `Bearer ${instToken}`,
                    'Accept': 'application/vnd.github+json',
                    'User-Agent': 'Platform4x-Backend'
                  }
                }
              );

              if (invRes.ok) {
                const invs = await invRes.json();
                const pending = Array.isArray(invs) && invs.find(inv =>
                  inv.invitee && inv.invitee.login.toLowerCase() === cleanUsername
                );
                if (pending) {
                  return {
                    authorized: false,
                    pendingInvite: true,
                    reason: `User @${username} has a pending repository invitation. Please accept the invitation at https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/invitations to gain access.`
                  };
                }
              }
            } catch (invErr) {
              console.warn('Could not check pending invitations:', invErr.message);
            }

            // 4c. Check if user is a member of the organization
            try {
              const orgMemberRes = await fetch(
                `https://api.github.com/orgs/${GITHUB_OWNER}/members/${encodeURIComponent(username)}`,
                {
                  headers: {
                    'Authorization': `Bearer ${instToken}`,
                    'Accept': 'application/vnd.github+json',
                    'User-Agent': 'Platform4x-Backend'
                  }
                }
              );

              if (orgMemberRes.status === 204 || orgMemberRes.status === 200) {
                return { authorized: true, reason: 'Verified via GitHub Organization Membership' };
              }
            } catch (orgErr) {
              console.warn('Could not check organization membership:', orgErr.message);
            }
          }
        }
      }
    } catch (appErr) {
      console.error('GitHub App API check error:', appErr.message);
    }
  }

  return {
    authorized: false,
    reason: `You are not allowed to access. Account @${username} does not have collaborator permissions for repository ${GITHUB_OWNER}/${GITHUB_REPO}.`
  };
}

// --------------------------------------------------------------------------
// Authentication Verification Helper for Incoming Requests
// --------------------------------------------------------------------------
function getAuthenticatedUser(req) {
  // 1. Check signed session cookie
  const sessionCookie = (req.cookies?.fts_docs_session || req.cookies?.crm_docs_session);
  if (sessionCookie) {
    const verified = verifySessionToken(sessionCookie);
    if (verified) return verified;
  }

  // 2. Check crm_docs_user cookie (JSON)
  const userCookie = (req.cookies?.fts_docs_user || req.cookies?.crm_docs_user);
  if (userCookie) {
    try {
      const parsed = JSON.parse(decodeURIComponent(userCookie));
      if (parsed && parsed.username && parsed.isAuthorized) {
        return parsed;
      }
    } catch (e) { }
  }

  // 3. Check Authorization header (Bearer token)
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const verified = verifySessionToken(token);
    if (verified) return verified;
  }

  // 4. Query parameter token (for direct links or test calls)
  if (req.query.token) {
    const verified = verifySessionToken(req.query.token);
    if (verified) return verified;
  }

  return null;
}

// Strict File & Documentation Access Guard
function protectDocsMiddleware(req, res, next) {
  const user = getAuthenticatedUser(req);

  if (user) {
    req.user = user;
    return next();
  }

  // Unauthenticated: Determine response based on request type
  const isBrowserPage = req.accepts('html') && !req.path.match(/\.(js|css|json|png|jpg|jpeg|gif|svg|pdf|ico|woff|woff2|ttf)$/i);

  if (isBrowserPage) {
    const returnUrl = encodeURIComponent(req.originalUrl || '/');
    return res.redirect(`/login?returnUrl=${returnUrl}`);
  }

  // Static files / API assets: Block access with 401 Unauthorized
  return res.status(401).json({
    error: 'Access Denied: Authentication required to access documentation files.',
    message: 'Please sign in with an authorized repository account to view this file.',
    loginUrl: `/login?returnUrl=${encodeURIComponent(req.originalUrl || '/')}`
  });
}

// --------------------------------------------------------------------------
// API Routes
// --------------------------------------------------------------------------

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Recruitment CRM Docs Backend',
    repository: `${GITHUB_OWNER}/${GITHUB_REPO}`,
    clientId: GITHUB_CLIENT_ID,
    hasAppKey: Boolean(GITHUB_APP_PRIVATE_KEY),
    timestamp: new Date().toISOString()
  });
});

// Current active session check
app.get('/api/auth/session', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (user) {
    return res.json({ authenticated: true, user });
  }
  return res.json({ authenticated: false, user: null });
});

// Generate GitHub OAuth authorize URL
app.get('/api/auth/github/url', (req, res) => {
  const redirectUri = req.query.redirect_uri || 'http://localhost:3000/auth/callback';
  const returnUrl = req.query.returnUrl || '/docs/executive-summary';
  const state = Buffer.from(JSON.stringify({ returnUrl })).toString('base64');

  const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(GITHUB_CLIENT_ID)}&scope=repo,read:user&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}`;

  res.json({
    url: githubAuthUrl,
    clientId: GITHUB_CLIENT_ID,
    redirectUri
  });
});

// OAuth Callback: Exchange code for access_token, fetch user, and verify repo permissions
app.post('/api/auth/github/callback', async (req, res) => {
  const { code, redirect_uri } = req.body;

  if (!code) {
    return res.status(400).json({ success: false, message: 'Missing OAuth authorization code.' });
  }

  try {
    // 1. Exchange authorization code with GitHub for access_token
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'Platform4x-Backend'
      },
      body: JSON.stringify({
        client_id: GITHUB_CLIENT_ID,
        client_secret: GITHUB_CLIENT_SECRET,
        code,
        redirect_uri
      })
    });

    const tokenData = await tokenResponse.json();

    if (tokenData.error) {
      return res.status(400).json({
        success: false,
        error: tokenData.error,
        error_description: tokenData.error_description
      });
    }

    const accessToken = tokenData.access_token;

    // 2. Fetch authenticated user profile
    const userResponse = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'Platform4x-Backend'
      }
    });

    if (!userResponse.ok) {
      return res.status(userResponse.status).json({
        success: false,
        message: 'Failed to retrieve GitHub user profile.'
      });
    }

    const githubUser = await userResponse.json();

    // 3. Verify repository collaborator access
    const authResult = await checkRepoCollaborator(githubUser.login, accessToken);

    const userProfile = {
      username: githubUser.login,
      name: githubUser.name || githubUser.login,
      avatarUrl: githubUser.avatar_url,
      bio: githubUser.bio || 'CRM Contributor',
      profileUrl: githubUser.html_url,
      isAuthorized: authResult.authorized,
      authReason: authResult.reason,
      signedInAt: new Date().toISOString()
    };

    if (authResult.authorized) {
      // Create session token and set cookies
      const sessionToken = createSessionToken(userProfile);

      res.cookie('crm_docs_session', sessionToken, {
        maxAge: 7 * 24 * 60 * 60 * 1000,
        httpOnly: false,
        sameSite: 'lax',
        path: '/'
      });
      res.cookie('fts_docs_session', sessionToken, {
        maxAge: 7 * 24 * 60 * 60 * 1000,
        httpOnly: false,
        sameSite: 'lax',
        path: '/'
      });

      res.cookie('crm_docs_user', encodeURIComponent(JSON.stringify(userProfile)), {
        maxAge: 7 * 24 * 60 * 60 * 1000,
        httpOnly: false,
        sameSite: 'lax',
        path: '/'
      });
      res.cookie('fts_docs_user', encodeURIComponent(JSON.stringify(userProfile)), {
        maxAge: 7 * 24 * 60 * 60 * 1000,
        httpOnly: false,
        sameSite: 'lax',
        path: '/'
      });

      if (accessToken) {
        res.cookie('crm_docs_token', accessToken, {
          maxAge: 7 * 24 * 60 * 60 * 1000,
          httpOnly: false,
          sameSite: 'lax',
          path: '/'
        });
        res.cookie('fts_docs_token', accessToken, {
          maxAge: 7 * 24 * 60 * 60 * 1000,
          httpOnly: false,
          sameSite: 'lax',
          path: '/'
        });
      }

      return res.json({
        success: true,
        authorized: true,
        reason: authResult.reason,
        user: { ...userProfile, token: accessToken },
        token: accessToken,
        sessionToken
      });
    }

    return res.json({
      success: true,
      authorized: false,
      reason: authResult.reason,
      user: userProfile
    });
  } catch (error) {
    console.error('OAuth Callback processing error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during GitHub authorization.',
      error: error.message
    });
  }
});

// Verify token / user status endpoint and establish session if authorized
app.post('/api/auth/verify', async (req, res) => {
  const { token, username } = req.body;

  if (!username) {
    return res.status(400).json({ authorized: false, message: 'Username is required.' });
  }

  const cleanUsername = String(username).trim().replace(/^@/, '');
  const authResult = await checkRepoCollaborator(cleanUsername, token);

  if (authResult.authorized) {
    let userProfile = {
      username: cleanUsername,
      name: cleanUsername.toLowerCase() === GITHUB_OWNER.toLowerCase() ? 'Faaz Tech Solutions' : cleanUsername,
      avatarUrl: `https://github.com/${cleanUsername}.png`,
      bio: 'CRM Contributor',
      profileUrl: `https://github.com/${cleanUsername}`,
      isAuthorized: true,
      authReason: authResult.reason,
      signedInAt: new Date().toISOString()
    };

    // Try fetching richer profile from GitHub
    try {
      const uRes = await fetch(`https://api.github.com/users/${encodeURIComponent(cleanUsername)}`, {
        headers: {
          'User-Agent': 'Platform4x-Backend',
          'Accept': 'application/vnd.github+json'
        }
      });
      if (uRes.ok) {
        const uData = await uRes.json();
        userProfile = {
          username: uData.login,
          name: uData.name || uData.login,
          avatarUrl: uData.avatar_url,
          bio: uData.bio || 'CRM Contributor',
          profileUrl: uData.html_url,
          isAuthorized: true,
          authReason: authResult.reason,
          signedInAt: new Date().toISOString()
        };
      }
    } catch (e) {}

    const sessionToken = createSessionToken(userProfile);

    res.cookie('crm_docs_session', sessionToken, {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: false,
      sameSite: 'lax',
      path: '/'
    });

    res.cookie('crm_docs_user', encodeURIComponent(JSON.stringify(userProfile)), {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: false,
      sameSite: 'lax',
      path: '/'
    });

    return res.json({
      success: true,
      authorized: true,
      pendingInvite: false,
      reason: authResult.reason,
      username: cleanUsername,
      user: userProfile,
      sessionToken
    });
  }

  return res.json({
    success: true,
    authorized: false,
    pendingInvite: Boolean(authResult.pendingInvite),
    reason: authResult.reason,
    username: cleanUsername
  });
});

// Logout endpoint: clears auth session cookies
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('crm_docs_session', { path: '/' });
  res.clearCookie('crm_docs_user', { path: '/' });
  res.json({ success: true, message: 'Session terminated. Logged out successfully.' });
});

// Modular api/issue handlers
const listIssuesHandler = require('../api/issue/list');
const createIssueHandler = require('../api/issue/create');
const commentIssueHandler = require('../api/issue/comment');
const updateIssueHandler = require('../api/issue/update');
const closeIssueHandler = require('../api/issue/close');
const deleteIssueHandler = require('../api/issue/delete');
const assigneesHandler = require('../api/issue/assignees');

// Mount routes for both /api/issues/* and /api/issue/*
app.all(['/api/issues/list', '/api/issue/list'], listIssuesHandler);
app.all(['/api/issues/create', '/api/issue/create', '/api/github/issues'], createIssueHandler);
app.all(['/api/issues/comment', '/api/issue/comment'], commentIssueHandler);
app.all(['/api/issues/update', '/api/issue/update'], updateIssueHandler);
app.all(['/api/issues/close', '/api/issue/close'], closeIssueHandler);
app.all(['/api/issues/delete', '/api/issue/delete'], deleteIssueHandler);
app.all(['/api/issues/assignees', '/api/issue/assignees'], assigneesHandler);

// Git Change History handler
const gitHistoryHandler = require('../api/git/history');
app.all(['/api/git/history', '/api/git-history', '/api/git/commits'], gitHistoryHandler);



// --------------------------------------------------------------------------
// Protected Documentation Files & Static Asset Serving
// --------------------------------------------------------------------------
const BUILD_DIR = path.join(__dirname, '../build');

// 1. Documentation files are strictly protected by authentication
app.use('/docs', protectDocsMiddleware, express.static(path.join(BUILD_DIR, 'docs')));

// 2. Protect any raw markdown or data files
app.use('*.md', protectDocsMiddleware);
app.use('*.json', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  return protectDocsMiddleware(req, res, next);
});

// 3. Public Docs Export / Download API & LLMs.txt Endpoints
const DOCS_SOURCE_DIR = path.resolve(__dirname, '../docs');

function walkMarkdownFiles(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMarkdownFiles(fullPath, baseDir));
    } else if (/\.(md|mdx)$/i.test(entry.name)) {
      const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      results.push({ fullPath, relPath });
    }
  }
  return results.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

function extractDocTitle(content, fallback) {
  const fmMatch = content.match(/^title:\s*["']?(.+?)["']?\s*$/m);
  if (fmMatch) return fmMatch[1].trim();
  const h1Match = content.match(/^#\s+(.+)$/m);
  if (h1Match) return h1Match[1].trim();
  return fallback;
}

function extractCodeBlocks(content) {
  const regex = /```[\w-]*\r?\n[\s\S]*?```/g;
  return content.match(regex) || [];
}

app.get('/api/docs/list', (req, res) => {
  const files = walkMarkdownFiles(DOCS_SOURCE_DIR);
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const docs = files.map(({ fullPath, relPath }) => {
    const content = fs.readFileSync(fullPath, 'utf8');
    const title = extractDocTitle(content, relPath);
    return {
      path: relPath,
      title,
      downloadUrl: `${baseUrl}/api/docs/download?path=${encodeURIComponent(relPath)}`,
      rawUrl: `${baseUrl}/api/docs/download?path=${encodeURIComponent(relPath)}&raw=1`,
    };
  });
  res.json({ count: docs.length, docs });
});

app.get('/api/docs/download', (req, res) => {
  const relPath = String(req.query.path || '').replace(/\\/g, '/').trim();
  if (!relPath) {
    return res.status(400).json({ error: 'Missing required query param: path' });
  }
  const resolved = path.resolve(DOCS_SOURCE_DIR, relPath);
  if (!resolved.startsWith(DOCS_SOURCE_DIR + path.sep)) {
    return res.status(403).json({ error: 'Forbidden path' });
  }
  if (!fs.existsSync(resolved) || !/\.(md|mdx)$/i.test(resolved)) {
    return res.status(404).json({ error: 'Document not found' });
  }
  const content = fs.readFileSync(resolved, 'utf8');
  const filename = path.basename(resolved);
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  if (req.query.raw === '1') {
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  } else {
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  }
  res.send(content);
});

app.get('/llms.txt', (req, res) => {
  const files = walkMarkdownFiles(DOCS_SOURCE_DIR);
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const lines = [
    '# Platform4x Documentation',
    '',
    '> Official functional specifications and technical architecture documentation for Platform4x.',
    '',
    '## Documents',
    '',
  ];
  for (const { fullPath, relPath } of files) {
    const content = fs.readFileSync(fullPath, 'utf8');
    const title = extractDocTitle(content, relPath);
    lines.push(`- [${title}](${baseUrl}/api/docs/download?path=${encodeURIComponent(relPath)}&raw=1)`);
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(lines.join('\n'));
});

app.get('/llms-full.txt', (req, res) => {
  const files = walkMarkdownFiles(DOCS_SOURCE_DIR);
  const chunks = ['# Platform4x Documentation (Full)\n'];
  for (const { fullPath, relPath } of files) {
    const content = fs.readFileSync(fullPath, 'utf8');
    chunks.push(`\n\n---\n<!-- source: ${relPath} -->\n\n${content}`);
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(chunks.join('\n'));
});

app.get('/llms-code.txt', (req, res) => {
  const files = walkMarkdownFiles(DOCS_SOURCE_DIR);
  const chunks = ['# Platform4x Documentation (Code Examples)\n'];
  for (const { fullPath, relPath } of files) {
    const content = fs.readFileSync(fullPath, 'utf8');
    const blocks = extractCodeBlocks(content);
    if (blocks.length > 0) {
      chunks.push(`\n## ${relPath}\n\n${blocks.join('\n\n')}`);
    }
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(chunks.join('\n'));
});

// Proxy endpoint: Publish a Platform4x Marketplace Package using the scoped publish-only token
app.post('/api/marketplace/publish', async (req, res) => {
  const apiUrl = (process.env.PLATFORM4X_API_URL || '').replace(/\/$/, '');
  const publishToken = process.env.PLATFORM4X_MARKETPLACE_PUBLISH_TOKEN || '';

  if (!apiUrl || !publishToken) {
    return res.status(500).json({
      error: 'configuration_error',
      message: 'PLATFORM4X_API_URL and PLATFORM4X_MARKETPLACE_PUBLISH_TOKEN must be configured in .env.',
    });
  }

  try {
    const upstream = await fetch(`${apiUrl}/packages/marketplace/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-publish-token': publishToken,
      },
      body: JSON.stringify(req.body ?? {}),
    });

    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
    return res.send(text);
  } catch (err) {
    return res.status(502).json({
      error: 'upstream_error',
      message: err instanceof Error ? err.message : 'Failed to reach Platform4x API.',
    });
  }
});

// 4. Serve public assets (login page, theme css, public images)
if (fs.existsSync(BUILD_DIR)) {
  app.use(express.static(BUILD_DIR));

  // SPA fallback for /docs URLs
  app.get('/docs/*', protectDocsMiddleware, (req, res) => {
    res.sendFile(path.join(BUILD_DIR, 'index.html'));
  });

  // SPA fallback for all other routes
  app.get('*', (req, res) => {
    res.sendFile(path.join(BUILD_DIR, 'index.html'));
  });
}

// Start Server
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(` FaazTech Solutions (FTS) Documentation — Backend Server`);
  console.log(` Running on: http://localhost:${PORT}`);
  console.log(` Repository: ${GITHUB_OWNER}/${GITHUB_REPO}`);
  console.log(` File Protection: ACTIVE (Authentication Required)`);
  console.log(`====================================================`);
});
