const { getOctokit, resolveOctokit, setCorsHeaders } = require('./octokit');

// In-memory cache for GitHub user display names
const userProfileCache = new Map();

// GET /api/issues/assignees
module.exports = async function assigneesHandler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const owner = process.env.GITHUB_OWNER || 'FaazTechSolutions';
    const repo = process.env.GITHUB_REPO || 'Platform4x';

    let users = [];

    // Method 1: Try resolveOctokit with user token or App token
    try {
      const octokit = await resolveOctokit(req, owner);
      const assigneesRes = await octokit.rest.issues.listAssignees({
        owner,
        repo,
        per_page: 100
      });
      if (Array.isArray(assigneesRes.data) && assigneesRes.data.length > 0) {
        users = assigneesRes.data;
      }
    } catch (err) {
      console.warn('Could not fetch assignees with primary octokit:', err.message);
    }

    // Method 2: Try via GitHub App Octokit if empty
    if (users.length === 0) {
      try {
        const appOctokit = await getOctokit(owner);
        const assigneesRes = await appOctokit.rest.issues.listAssignees({
          owner,
          repo,
          per_page: 100
        });
        if (Array.isArray(assigneesRes.data) && assigneesRes.data.length > 0) {
          users = assigneesRes.data;
        }
      } catch (appErr) {
        console.warn('Could not fetch assignees via App octokit:', appErr.message);
      }
    }

    // Method 3: Try listCollaborators via App Octokit if still empty
    if (users.length === 0) {
      try {
        const appOctokit = await getOctokit(owner);
        const collabRes = await appOctokit.rest.repos.listCollaborators({
          owner,
          repo,
          per_page: 100
        });
        if (Array.isArray(collabRes.data) && collabRes.data.length > 0) {
          users = collabRes.data;
        }
      } catch (collabErr) {
        console.warn('Could not fetch collaborators via App octokit:', collabErr.message);
      }
    }

    // Format users for the dropdown
    let formatted = users
      .filter(u => u && u.login && !u.login.includes('[bot]'))
      .map(u => ({
        username: u.login,
        login: u.login,
        name: u.name || u.login,
        avatarUrl: u.avatar_url,
        avatar_url: u.avatar_url,
        profileUrl: u.html_url
      }));

    // Ensure repo owner and current user are in the list if not already present
    const knownLogins = new Set(formatted.map(u => u.login.toLowerCase()));
    
    // Check if logged-in user is known
    let loggedInUser = null;
    if (req.cookies?.fts_docs_user || req.cookies?.crm_docs_user) {
      try {
        const cookieStr = req.cookies.fts_docs_user || req.cookies.crm_docs_user;
        const parsed = JSON.parse(decodeURIComponent(cookieStr));
        if (parsed?.username) loggedInUser = parsed.username;
      } catch (e) {}
    }

    if (loggedInUser && !knownLogins.has(loggedInUser.toLowerCase())) {
      formatted.unshift({
        username: loggedInUser,
        login: loggedInUser,
        name: loggedInUser,
        avatarUrl: `https://github.com/${loggedInUser}.png`,
        avatar_url: `https://github.com/${loggedInUser}.png`,
        profileUrl: `https://github.com/${loggedInUser}`
      });
      knownLogins.add(loggedInUser.toLowerCase());
    }

    if (!knownLogins.has(owner.toLowerCase())) {
      formatted.push({
        username: owner,
        login: owner,
        name: owner,
        avatarUrl: `https://github.com/${owner}.png`,
        avatar_url: `https://github.com/${owner}.png`,
        profileUrl: `https://github.com/${owner}`
      });
      knownLogins.add(owner.toLowerCase());
    }

    // Enrich with full display names (e.g. "hyderfts" -> "Hyder Ali") using cache
    let activeOctokit = null;
    try {
      activeOctokit = await resolveOctokit(req, owner);
    } catch (e) {}

    if (activeOctokit) {
      formatted = await Promise.all(
        formatted.map(async (u) => {
          if (!u.login) return u;
          if (userProfileCache.has(u.login)) {
            return { ...u, name: userProfileCache.get(u.login) };
          }
          try {
            const userRes = await activeOctokit.rest.users.getByUsername({ username: u.login });
            const realName = userRes.data?.name || u.login;
            userProfileCache.set(u.login, realName);
            return { ...u, name: realName };
          } catch (e) {
            return u;
          }
        })
      );
    }

    return res.status(200).json({
      success: true,
      users: formatted,
      assignees: formatted
    });
  } catch (error) {
    console.error('Assignees Handler Error:', error);
    res.status(500).json({ error: error.message || 'Failed to list repository assignees' });
  }
};
