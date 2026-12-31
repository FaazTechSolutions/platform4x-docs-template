// Cloudflare Pages Function: /api/issues/list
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

  // 1. Resolve token from Authorization header, Cookies, or Cloudflare Environment Variables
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
    token = env?.GITHUB_TOKEN || env?.GITHUB_PAT || env?.GITHUB_ACCESS_TOKEN || null;
  }

  const headers = {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'Platform4x-Document-Cloudflare'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    let res = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues?state=all&per_page=100`, {
      headers
    });

    if (res.status === 401 && token) {
      // Stale token in client cookie/header, retry without bad token
      const fallbackHeaders = {
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'Platform4x-Document-Cloudflare'
      };
      const retryRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues?state=all&per_page=100`, {
        headers: fallbackHeaders
      });
      if (retryRes.ok) {
        res = retryRes;
      }
    }

    if (!res.ok) {
      if (res.status === 404) {
        return new Response(JSON.stringify({
          issues: [],
          privateRepo: true,
          message: 'Repository is private. Sign in with GitHub to access repository issues.'
        }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }
      if (res.status === 401) {
        return new Response(JSON.stringify({
          issues: [],
          badCredentials: true,
          error: 'GitHub session token expired or invalid. Please sign in again with GitHub.'
        }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }
      let errorMsg = `GitHub API error: ${res.statusText}`;
      if (res.status === 403) {
        errorMsg = 'GitHub API rate limit reached. Please sign in with GitHub in the top bar to view issues.';
      }
      return new Response(JSON.stringify({
        error: errorMsg,
        issues: []
      }), {
        status: res.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const data = await res.json();
    const issues = (Array.isArray(data) ? data : [])
      .filter(i => !i.pull_request)
      .map(issue => {
        const body = issue.body || '';
        let extractedText = '';

        const textMatch = body.match(/\*\*Selected (?:Text|text):\*\*\n(>\s*|)(.*)/i);
        const contextMatch = body.match(/\*\*Selected (?:Context|context):\*\*\n(>\s*|)(.*)/i);
        const imageMatch = body.match(/\*\*Selected (?:Image|image):\*\*\n\s*(.*)/i);

        if (textMatch) {
          extractedText = textMatch[2].trim();
        } else if (contextMatch) {
          extractedText = contextMatch[2].trim();
        } else if (imageMatch) {
          extractedText = imageMatch[1].trim();
        }

        const urlMatch = body.match(/(?:Page\s+)?URL[\s\S]*?(https?:\/\/[^\s\r\n\)\>]+)/i);
        const pageUrl = urlMatch ? urlMatch[1].trim() : '';

        let cleanBody = body;
        const descMatch = cleanBody.match(/\*\*Description:\*\*\s*\r?\n([\s\S]*?)(?=\n\n\*\*Selected|$)/i);
        if (descMatch) {
          cleanBody = descMatch[1].trim();
        } else {
          let temp = cleanBody
            .split('**Selected Context:**')[0]
            .split('**Selected Image:**')[0]
            .split('**Selected Text:**')[0]
            .split('**URL:**')[0]
            .split('URL:')[0]
            .trim();
          cleanBody = temp.replace(/\*\*Description:\*\*\s*/i, '').trim();
        }

        let authorLogin = issue.user?.login || 'contributor';
        let authorAvatar = issue.user?.avatar_url || `https://github.com/${authorLogin}.png`;
        const actionMatch = body.match(/\*\*(?:Action by|Submitted by|Created by|Author):\*\*\s*@?([a-zA-Z0-9_\-]+)/i);
        if (actionMatch) {
          authorLogin = actionMatch[1];
          authorAvatar = `https://github.com/${actionMatch[1]}.png`;
        } else if (authorLogin.includes('[bot]')) {
          authorLogin = 'FaazTechSolutions';
          authorAvatar = 'https://github.com/FaazTechSolutions.png';
        }

        let assignee = issue.assignee ? {
          login: issue.assignee.login,
          avatarUrl: issue.assignee.avatar_url
        } : null;

        const assigneeMatch = body.match(/\*\*Assignee:\*\*\s*@?([a-zA-Z0-9_\-]+)/i);
        if (!assignee && assigneeMatch) {
          assignee = {
            login: assigneeMatch[1],
            avatarUrl: `https://github.com/${assigneeMatch[1]}.png`
          };
        }

        const rawLabels = (issue.labels || []).map(l => typeof l === 'string' ? l : l.name);
        let productCode = 'CRM';
        const VALID_PRODUCT_CODES = ['CRM', 'HRM', 'ERP', 'CX', 'E-INVOICE', 'PLATFORM4X'];
        for (const l of rawLabels) {
          const upper = (l || '').toUpperCase();
          if (VALID_PRODUCT_CODES.includes(upper)) {
            productCode = upper;
            break;
          }
        }
        if (productCode === 'CRM' && pageUrl) {
          const p = pageUrl.toLowerCase();
          if (p.includes('/hrm')) productCode = 'HRM';
          else if (p.includes('/erp')) productCode = 'ERP';
          else if (p.includes('/customer-experience') || p.includes('/cx')) productCode = 'CX';
          else if (p.includes('/e-invoice') || p.includes('/einvoice')) productCode = 'E-INVOICE';
          else if (p.includes('/platform4x')) productCode = 'PLATFORM4X';
        }

        return {
          id: `issue-${issue.id}`,
          number: issue.number,
          issueNumber: issue.number,
          title: issue.title,
          body: cleanBody || issue.body,
          rawBody: issue.body,
          author: authorLogin,
          actionBy: authorLogin,
          assignee: assignee,
          assignees: issue.assignees || (assignee ? [assignee] : []),
          product: productCode,
          labels: rawLabels,
          url: issue.html_url,
          pageUrl: pageUrl,
          selectedText: extractedText || 'No direct text reference',
          state: (issue.state || 'open').toLowerCase(),
          commentsCount: issue.comments,
          user: {
            login: authorLogin,
            avatarUrl: authorAvatar
          },
          created_at: issue.created_at,
          createdAt: issue.created_at,
          updated_at: issue.updated_at,
          updatedAt: issue.updated_at
        };
      });

    return new Response(JSON.stringify({ issues }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message, issues: [] }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
}
