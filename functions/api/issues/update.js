// Cloudflare Pages Function: /api/issues/update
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

export async function onRequestPost(context) {
  const { request, env } = context;
  const corsHeaders = getCorsHeaders(request);
  const owner = env?.GITHUB_OWNER || 'FaazTechSolutions';
  const repo = env?.GITHUB_REPO || 'Platform4x';

  try {
    const body = await request.json().catch(() => ({}));
    const { number, issue_number, issueNumber, title, body: issueBody, state, author: customAuthor, username, actionBy: customActionBy } = body;
    const issueNum = parseInt(number || issue_number || issueNumber, 10);

    if (!issueNum) {
      return new Response(JSON.stringify({ error: 'Missing issue number' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const token = resolveToken(request, env);
    if (!token) {
      return new Response(JSON.stringify({
        error: 'GitHub authentication required to update issues. Please sign in with GitHub using the top navigation bar, or configure GITHUB_TOKEN in Cloudflare Pages environment variables.'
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

    const updatePayload = {};
    if (title !== undefined) updatePayload.title = title;
    if (issueBody !== undefined) updatePayload.body = issueBody;
    if (state !== undefined) updatePayload.state = state;

    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${issueNum}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(updatePayload)
    });

    const data = await res.json();

    if (!res.ok) {
      return new Response(JSON.stringify({ error: data.message || 'Failed to update issue' }), {
        status: res.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const author = customAuthor || customActionBy || username || 'FaazTechSolutions';


    return new Response(JSON.stringify({
      success: true,
      data,
      author,
      actionBy: author
    }), {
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
