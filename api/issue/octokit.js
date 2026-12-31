const { App, Octokit } = require('octokit');

async function getOctokit(owner) {
  const appId = process.env.GITHUB_APP_ID;
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY;

  if (!appId || !privateKey) {
    throw new Error('Missing GITHUB_APP_ID or GITHUB_APP_PRIVATE_KEY');
  }

  const normalizedKey = privateKey.replace(/"/g, '').replace(/\\n/g, '\n').trim();

  const githubApp = new App({
    appId: parseInt(appId.replace(/"/g, ''), 10),
    privateKey: normalizedKey,
  });

  const { data: installations } = await githubApp.octokit.rest.apps.listInstallations();

  let targetInstallId;
  if (owner) {
    const match = installations.find(i => i.account?.login.toLowerCase() === owner.toLowerCase());
    if (match) targetInstallId = match.id;
  }
  if (!targetInstallId && installations.length > 0) {
    targetInstallId = installations[0].id;
  }
  if (!targetInstallId) {
    throw new Error('No GitHub App installation found for ' + (owner || 'repository'));
  }

  return await githubApp.getInstallationOctokit(targetInstallId);
}

// Get appropriate Octokit instance based on user token or app
async function resolveOctokit(req, owner) {
  let userToken = null;
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    userToken = authHeader.split(' ')[1];
  }
  if (!userToken) {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) {}
    }
    userToken = body?.token || req.query?.token;
  }
  if (!userToken) {
    userToken = req.cookies?.fts_docs_token || req.cookies?.crm_docs_token;
  }

  if (userToken === 'null' || userToken === 'undefined') userToken = null;

  if (userToken && !userToken.startsWith('eyJ')) {
    try {
      return new Octokit({ auth: userToken });
    } catch (err) {
      console.warn('Failed to init user Octokit:', err.message);
    }
  }

  try {
    return await getOctokit(owner);
  } catch (err) {
    // Graceful fallback to unauthenticated Octokit (allows public read of issues)
    return new Octokit();
  }
}

function setCorsHeaders(req, res) {
  const origin = req.headers?.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
}

module.exports = {
  getOctokit,
  resolveOctokit,
  setCorsHeaders
};
