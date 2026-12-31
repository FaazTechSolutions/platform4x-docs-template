// Cloudflare Pages Function: /api/issues/assignees
// Lists users with permission to access and be assigned to issues in the repository

function getCorsHeaders(request) {
  const origin = request?.headers?.get('Origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  };
}

export async function onRequestOptions(context) {
  return new Response(null, {
    status: 204,
    headers: {
      ...getCorsHeaders(context.request),
      'Access-Control-Max-Age': '86400',
    }
  });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const corsHeaders = getCorsHeaders(request);

  const owner = env?.GITHUB_OWNER || 'FaazTechSolutions';
  const repo = env?.GITHUB_REPO || 'Platform4x';

  try {
    let token = null;
    const authHeader = request.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1].trim();
    }

    if (!token) {
      const cookieHeader = request.headers.get('Cookie') || '';
      const match = cookieHeader.match(/(?:^|;\s*)(?:fts_docs_token|crm_docs_token)=([^;]+)/);
      if (match) {
        token = decodeURIComponent(match[1].trim());
      }
    }

    if (!token) {
      token = env?.GITHUB_TOKEN || env?.GITHUB_PAT || null;
    }

    const headers = {
      'Accept': 'application/vnd.github+json',
      'User-Agent': 'Platform4x-Document-Cloudflare'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let users = [];

    // Attempt 1: Fetch assignees
    try {
      const assigneesRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/assignees?per_page=100`, { headers });
      if (assigneesRes.ok) {
        const data = await assigneesRes.json();
        if (Array.isArray(data)) {
          users = data;
        }
      }
    } catch (e) {}

    // Attempt 2: If empty, try collaborators
    if (users.length === 0 && token) {
      try {
        const collabRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/collaborators?per_page=100`, { headers });
        if (collabRes.ok) {
          const data = await collabRes.json();
          if (Array.isArray(data)) {
            users = data;
          }
        }
      } catch (e) {}
    }

    const formatted = users
      .filter(u => u && u.login && !u.login.includes('[bot]'))
      .map(u => ({
        username: u.login,
        login: u.login,
        name: u.name || u.login,
        avatarUrl: u.avatar_url,
        avatar_url: u.avatar_url,
        profileUrl: u.html_url
      }));

    const knownLogins = new Set(formatted.map(u => u.login.toLowerCase()));
    if (!knownLogins.has(owner.toLowerCase())) {
      formatted.push({
        username: owner,
        login: owner,
        name: owner,
        avatarUrl: `https://github.com/${owner}.png`,
        avatar_url: `https://github.com/${owner}.png`,
        profileUrl: `https://github.com/${owner}`
      });
    }

    let enriched = formatted;
    if (token) {
      try {
        enriched = await Promise.all(
          formatted.map(async (u) => {
            try {
              const uRes = await fetch(`https://api.github.com/users/${u.login}`, { headers });
              if (uRes.ok) {
                const ud = await uRes.json();
                if (ud?.name) return { ...u, name: ud.name };
              }
            } catch (e) {}
            return u;
          })
        );
      } catch (e) {}
    }

    return new Response(JSON.stringify({
      success: true,
      users: enriched,
      assignees: enriched
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  } catch (err) {
    return new Response(JSON.stringify({
      success: false,
      error: err.message,
      users: []
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
}
