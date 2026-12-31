// Cloudflare Pages Function: /api/git/history
function getCorsHeaders(request) {
  const origin = request?.headers?.get('Origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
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

  const url = new URL(request.url);
  const filePath = url.searchParams.get('file') || url.searchParams.get('path') || '';

  if (!filePath) {
    return new Response(JSON.stringify({
      success: false,
      message: 'Missing file parameter'
    }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  const cleanPath = filePath.replace(/^@site\//, '').replace(/^\/+/, '');
  const owner = env?.GITHUB_OWNER || 'FaazTechSolutions';
  const repo = env?.GITHUB_REPO || 'Platform4x';

  // Resolve token from Auth header, cookies, or Cloudflare env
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
    token = env?.GITHUB_TOKEN || env?.GITHUB_PAT || env?.GITHUB_ACCESS_TOKEN || env?.GITHUB_CLIENT_SECRET || null;
  }

  const headers = {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'Platform4x-Document-Cloudflare'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const ghRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/commits?path=${encodeURIComponent(cleanPath)}&per_page=10`,
      { headers }
    );

    if (ghRes.ok) {
      const commitsData = await ghRes.json();
      const commits = (Array.isArray(commitsData) ? commitsData : []).map(item => {
        const commitDate = item.commit?.author?.date || item.commit?.committer?.date;
        const d = commitDate ? new Date(commitDate) : new Date();

        return {
          sha: item.sha || '',
          shortSha: item.sha ? item.sha.substring(0, 7) : '',
          message: item.commit?.message?.split('\n')[0] || 'Update document',
          authorName: item.commit?.author?.name || item.author?.login || '',
          authorLogin: item.author?.login || '',
          authorAvatar: item.author?.avatar_url || 'https://github.com/ghost.png',
          date: commitDate,
          formattedDate: d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          }),
          formattedTime: d.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          }),
          commitUrl: item.html_url || `https://github.com/${owner}/${repo}/commit/${item.sha}`
        };
      });

      const latest = commits[0];

      return new Response(JSON.stringify({
        success: true,
        source: 'github-api',
        file: cleanPath,
        repo: `${owner}/${repo}`,
        commits,
        lastUpdated: latest ? {
          dateTime: latest.date,
          dateStr: latest.formattedDate,
          timeStr: latest.formattedTime,
          author: latest.authorName,
          sha: latest.shortSha,
          commitUrl: latest.commitUrl
        } : null
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
  } catch (err) {
    console.error('Cloudflare git history fetch error:', err);
  }

  // Fallback
  const now = new Date();
  return new Response(JSON.stringify({
    success: true,
    source: 'fallback',
    file: cleanPath,
    repo: `${owner}/${repo}`,
    commits: [],
    lastUpdated: {
      dateTime: now.toISOString(),
      dateStr: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      timeStr: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
      author: ''
    }
  }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}
