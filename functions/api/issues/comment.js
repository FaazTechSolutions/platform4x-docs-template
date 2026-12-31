// Cloudflare Pages Function: /api/issues/comment
function getCorsHeaders(request) {
  const origin = request?.headers?.get('Origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  };
}

function resolveToken(request, env) {
  const authHeader = request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1].trim();
  }
  const cookieHeader = request.headers.get('Cookie') || '';
  const match = cookieHeader.match(/(?:^|;\s*)(?:fts_docs_token|crm_docs_token)=([^;]+)/);
  if (match) {
    return decodeURIComponent(match[1].trim());
  }
  return env?.GITHUB_TOKEN || env?.GITHUB_PAT || env?.GITHUB_ACCESS_TOKEN || null;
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

// GET: list comments
export async function onRequestGet(context) {
  const { request, env } = context;
  const corsHeaders = getCorsHeaders(request);
  const owner = env?.GITHUB_OWNER || 'FaazTechSolutions';
  const repo = env?.GITHUB_REPO || 'Platform4x';

  const url = new URL(request.url);
  const issueNumber = url.searchParams.get('number') || url.searchParams.get('issue_number') || url.searchParams.get('issueNumber');

  if (!issueNumber) {
    return new Response(JSON.stringify({ error: 'Missing issue number' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  const token = resolveToken(request, env);
  const headers = {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'Platform4x-Document-Cloudflare'
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${issueNumber}/comments`, {
      headers
    });
    const data = await res.json();

    if (!res.ok) {
      return new Response(JSON.stringify({ error: data.message || 'Failed to list comments', comments: [] }), {
        status: res.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const comments = (Array.isArray(data) ? data : []).map(c => {
      let authorLogin = c.user?.login || 'contributor';
      let authorAvatar = c.user?.avatar_url || `https://github.com/${authorLogin}.png`;
      let cleanBody = c.body || '';

      const authorMatch = cleanBody.match(/^\*\*@([a-zA-Z0-9_\-]+):\*\*\s*([\s\S]*)$/);
      if (authorMatch) {
        authorLogin = authorMatch[1];
        authorAvatar = `https://github.com/${authorMatch[1]}.png`;
        cleanBody = authorMatch[2].trim();
      } else if (authorLogin.includes('[bot]')) {
        authorLogin = 'FaazTechSolutions';
        authorAvatar = 'https://github.com/FaazTechSolutions.png';
      }

      return {
        id: c.id,
        body: cleanBody,
        rawBody: c.body,
        author: authorLogin,
        user: {
          login: authorLogin,
          avatarUrl: authorAvatar
        },
        created_at: c.created_at,
        createdAt: c.created_at,
        updated_at: c.updated_at,
        updatedAt: c.updated_at
      };
    });

    return new Response(JSON.stringify({ success: true, comments }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message, comments: [] }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
}

// POST: create comment
export async function onRequestPost(context) {
  const { request, env } = context;
  const corsHeaders = getCorsHeaders(request);
  const owner = env?.GITHUB_OWNER || 'FaazTechSolutions';
  const repo = env?.GITHUB_REPO || 'Platform4x';

  try {
    const body = await request.json().catch(() => ({}));
    const { number, issue_number, issueNumber, comment, body: commentBody, author: customAuthor, username } = body;
    const issueNum = parseInt(number || issue_number || issueNumber, 10);
    const content = (comment || commentBody || '').trim();

    if (!issueNum || !content) {
      return new Response(JSON.stringify({ error: 'Issue number and comment body are required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const commentPayload = content;

    const token = resolveToken(request, env) || body?.token;
    if (!token) {
      return new Response(JSON.stringify({
        error: 'GitHub authentication required to post comments. Please sign in with GitHub using the top navigation bar, or configure GITHUB_TOKEN in Cloudflare Pages environment variables.'
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/vnd.github+json',
      'User-Agent': 'Platform4x-Document-Cloudflare',
      'Authorization': `Bearer ${token}`
    };

    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${issueNum}/comments`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ body: commentPayload })
    });

    const data = await res.json();

    if (!res.ok) {
      let errorMsg = data.message || 'Failed to post comment';
      if (res.status === 403 || (data.message && data.message.toLowerCase().includes('rate limit'))) {
        errorMsg = 'GitHub API rate limit exceeded on Cloudflare IP (172.68.146.184). Please sign in with GitHub in the top bar to post comments.';
      }
      return new Response(JSON.stringify({ error: errorMsg }), {
        status: res.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    return new Response(JSON.stringify({ success: true, data, id: data.id }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
}
