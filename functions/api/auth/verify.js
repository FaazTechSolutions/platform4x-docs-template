// Cloudflare Pages Function: /api/auth/verify
// Verifies repository collaborator permissions on Cloudflare Pages

function getCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '*';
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

export async function onRequestPost(context) {
  const { request, env } = context;
  const corsHeaders = getCorsHeaders(request);

  try {
    const body = await request.json().catch(() => ({}));
    const { username, token } = body;

    if (!username) {
      return new Response(
        JSON.stringify({ authorized: false, message: 'Username is required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const cleanUsername = String(username).toLowerCase().trim().replace(/^@/, '');
    const owner = env?.GITHUB_OWNER || 'FaazTechSolutions';
    const repo = env?.GITHUB_REPO || 'Platform4x';

    // Check 1: Owner match
    if (cleanUsername === owner.toLowerCase()) {
      const userProfile = {
        username: cleanUsername,
        name: 'Faaz Tech Solutions',
        avatarUrl: `https://github.com/${cleanUsername}.png`,
        isAuthorized: true,
        authReason: 'Repository Owner'
      };
      return new Response(
        JSON.stringify({
          authorized: true,
          reason: 'Repository Owner',
          username: cleanUsername,
          user: userProfile
        }),
        { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // Check 2: If user provided token
    if (token) {
      try {
        const collabRes = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/collaborators/${encodeURIComponent(cleanUsername)}`,
          {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Accept': 'application/vnd.github+json',
              'User-Agent': 'Platform4x-Document-Cloudflare'
            }
          }
        );
        if (collabRes.status === 204 || collabRes.status === 200) {
          const userProfile = {
            username: cleanUsername,
            avatarUrl: `https://github.com/${cleanUsername}.png`,
            isAuthorized: true,
            authReason: 'Verified GitHub Repository Collaborator'
          };
          return new Response(
            JSON.stringify({
              authorized: true,
              reason: 'Verified GitHub Repository Collaborator',
              username: cleanUsername,
              user: userProfile
            }),
            { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
          );
        }
      } catch (e) {}
    }

    return new Response(
      JSON.stringify({
        authorized: false,
        reason: `User @${cleanUsername} does not have authorized access to repository ${owner}/${repo}.`,
        username: cleanUsername
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ authorized: false, message: 'Verification error', error: err.message }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }
}
