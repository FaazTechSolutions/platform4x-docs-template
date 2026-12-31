// Cloudflare Pages Function: /api/issues/close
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
    const { number, issue_number, issueNumber } = body;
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
        error: 'GitHub authentication required to close issues. Please sign in with GitHub using the top navigation bar, or configure GITHUB_TOKEN in Cloudflare Pages environment variables.'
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

    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${issueNum}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ state: 'closed' })
    });

    const data = await res.json();

    if (!res.ok) {
      let errorMsg = data.message || 'Failed to close issue';
      if (res.status === 403 || (data.message && data.message.toLowerCase().includes('rate limit'))) {
        errorMsg = 'GitHub API rate limit exceeded on Cloudflare IP (172.68.146.184). Please sign in with GitHub in the top bar to close issues.';
      }
      return new Response(JSON.stringify({ error: errorMsg }), {
        status: res.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const closedBy = body.closedBy || body.actionBy || body.author || body.username || 'FaazTechSolutions';


    return new Response(JSON.stringify({ success: true, message: `Issue #${issueNum} closed successfully.`, closedBy, actionBy: closedBy }), {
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
