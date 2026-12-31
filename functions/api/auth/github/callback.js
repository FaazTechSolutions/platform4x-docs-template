// Cloudflare Pages Function: /api/auth/github/callback
// Handles GitHub OAuth code exchange and repository collaborator verification on Cloudflare Pages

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
    const { code, redirect_uri } = body;

    if (!code) {
      return new Response(
        JSON.stringify({ success: false, message: 'Missing OAuth authorization code.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const clientId = env?.GITHUB_CLIENT_ID || 'Iv23liDGTX0tmeZDLMt6';
    const clientSecret = env?.GITHUB_CLIENT_SECRET || '5f54de9c432bc7d739d579608d60cdbe3d9c23c3';
    const owner = env?.GITHUB_OWNER || 'FaazTechSolutions';
    const repo = env?.GITHUB_REPO || 'Platform4x';

    // 1. Exchange authorization code with GitHub for access_token
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'Platform4x-Document-Cloudflare'
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri
      })
    });

    const tokenData = await tokenRes.json();

    if (tokenData.error) {
      return new Response(
        JSON.stringify({
          success: false,
          error: tokenData.error,
          error_description: tokenData.error_description
        }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const accessToken = tokenData.access_token;

    // 2. Fetch authenticated GitHub user profile
    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'Platform4x-Document-Cloudflare'
      }
    });

    if (!userRes.ok) {
      return new Response(
        JSON.stringify({ success: false, message: 'Failed to retrieve GitHub user profile.' }),
        { status: userRes.status, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const githubUser = await userRes.json();
    const cleanUsername = String(githubUser.login).toLowerCase().trim();

    // 3. Verify repository collaborator permissions
    let isAuthorized = false;
    let authReason = '';

    // Check 1: Owner match
    if (cleanUsername === owner.toLowerCase()) {
      isAuthorized = true;
      authReason = 'Repository Owner';
    }

    // Check 2: Direct collaborator check with user's access token
    if (!isAuthorized && accessToken) {
      try {
        const collabRes = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/collaborators/${encodeURIComponent(githubUser.login)}`,
          {
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Accept': 'application/vnd.github+json',
              'User-Agent': 'Platform4x-Document-Cloudflare'
            }
          }
        );
        if (collabRes.status === 204 || collabRes.status === 200) {
          isAuthorized = true;
          authReason = 'Verified GitHub Repository Collaborator';
        }
      } catch (e) {}
    }

    // Check 3: Check repository permissions from user's perspective
    if (!isAuthorized && accessToken) {
      try {
        const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Accept': 'application/vnd.github+json',
            'User-Agent': 'Platform4x-Document-Cloudflare'
          }
        });
        if (repoRes.ok) {
          const repoData = await repoRes.json();
          if (repoData.permissions && (repoData.permissions.admin || repoData.permissions.push || repoData.permissions.pull)) {
            isAuthorized = true;
            authReason = 'Verified Repository Access Permissions';
          }
        }
      } catch (e) {}
    }

    // Check 4: Check organization membership
    if (!isAuthorized && accessToken) {
      try {
        const orgRes = await fetch(`https://api.github.com/orgs/${owner}/members/${encodeURIComponent(githubUser.login)}`, {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Accept': 'application/vnd.github+json',
            'User-Agent': 'Platform4x-Document-Cloudflare'
          }
        });
        if (orgRes.status === 204 || orgRes.status === 200) {
          isAuthorized = true;
          authReason = 'Verified Organization Member';
        }
      } catch (e) {}
    }

    const userProfile = {
      username: githubUser.login,
      name: githubUser.name || githubUser.login,
      avatarUrl: githubUser.avatar_url,
      bio: githubUser.bio || 'CRM Contributor',
      profileUrl: githubUser.html_url,
      isAuthorized,
      authReason: authReason || `User @${githubUser.login} is not an authorized collaborator for repository ${owner}/${repo}.`,
      signedInAt: new Date().toISOString()
    };

    if (isAuthorized) {
      const responseHeaders = new Headers({
        'Content-Type': 'application/json',
        ...corsHeaders
      });

      // Set cookies for session persistence across pages
      responseHeaders.append(
        'Set-Cookie',
        `crm_docs_user=${encodeURIComponent(JSON.stringify(userProfile))}; Path=/; Max-Age=604800; SameSite=Lax; Secure`
      );
      responseHeaders.append(
        'Set-Cookie',
        `fts_docs_user=${encodeURIComponent(JSON.stringify(userProfile))}; Path=/; Max-Age=604800; SameSite=Lax; Secure`
      );
      if (accessToken) {
        responseHeaders.append(
          'Set-Cookie',
          `fts_docs_token=${encodeURIComponent(accessToken)}; Path=/; Max-Age=604800; SameSite=Lax; Secure`
        );
        responseHeaders.append(
          'Set-Cookie',
          `crm_docs_token=${encodeURIComponent(accessToken)}; Path=/; Max-Age=604800; SameSite=Lax; Secure`
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          authorized: true,
          reason: authReason,
          user: userProfile,
          token: accessToken
        }),
        { status: 200, headers: responseHeaders }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        authorized: false,
        reason: `You are not allowed to access. Account @${githubUser.login} does not have collaborator permissions for repository ${owner}/${repo}.`,
        user: userProfile
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Cloudflare Pages authentication error.',
        error: err.message
      }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }
}
