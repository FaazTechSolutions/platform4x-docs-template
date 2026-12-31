// Cloudflare Pages Function: /api/issues/create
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

export async function onRequestPost(context) {
  const { request, env } = context;
  const corsHeaders = getCorsHeaders(request);

  const owner = env?.GITHUB_OWNER || 'FaazTechSolutions';
  const repo = env?.GITHUB_REPO || 'Platform4x';

  try {
    const body = await request.json().catch(() => ({}));
    const { title, body: issueBody, selectedText, pageUrl, labels, assignee, assignees } = body;

    if (!title) {
      return new Response(JSON.stringify({ error: 'Title required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    let issueAssignees = [];
    if (Array.isArray(assignees) && assignees.length > 0) {
      issueAssignees = assignees.filter(Boolean);
    } else if (assignee && typeof assignee === 'string' && assignee.trim()) {
      issueAssignees = [assignee.trim()];
    }

    let formattedBody = issueBody || '';
    const author = body.author || body.actionBy || body.username || 'FaazTechSolutions';
    if (selectedText && !formattedBody.includes('**Selected Text:**')) {
      formattedBody = `**Description:**\n${formattedBody}\n\n**Selected Text:**\n> ${selectedText}\n\n**URL:** ${pageUrl || ''}`;
    }
    if (issueAssignees.length > 0 && !formattedBody.includes('**Assignee:**')) {
      formattedBody = `${formattedBody}\n\n**Assignee:** @${issueAssignees.join(', @')}`;
    }

    const VALID_PRODUCT_CODES = ['CRM', 'HRM', 'ERP', 'CX', 'E-INVOICE', 'PLATFORM4X'];
    function resolveProductCode(data = {}) {
      const direct = (data.product || data.productCode || '').toString().trim().toUpperCase();
      if (VALID_PRODUCT_CODES.includes(direct)) return direct;
      if (Array.isArray(data.labels)) {
        for (const l of data.labels) {
          const name = typeof l === 'string' ? l : l?.name;
          if (name && VALID_PRODUCT_CODES.includes(name.trim().toUpperCase())) {
            return name.trim().toUpperCase();
          }
        }
      }
      const path = (data.pageUrl || data.documentPath || '').toLowerCase();
      if (path.includes('/crm')) return 'CRM';
      if (path.includes('/hrm')) return 'HRM';
      if (path.includes('/customer-experience') || path.includes('/cx')) return 'CX';
      if (path.includes('/erp')) return 'ERP';
      if (path.includes('/e-invoice') || path.includes('/einvoice')) return 'E-INVOICE';
      if (path.includes('/platform4x')) return 'PLATFORM4X';

      const titleStr = (data.title || '').toString();
      for (const code of VALID_PRODUCT_CODES) {
        if (new RegExp(`\\[${code}\\]|\\b${code}\\b`, 'i').test(titleStr)) {
          return code;
        }
      }
      return 'CRM';
    }

    const productShortCode = resolveProductCode(body);
    let issueLabels = Array.isArray(labels) && labels.length > 0 ? [...labels] : ['documentation'];
    if (!issueLabels.some(l => (typeof l === 'string' ? l : l.name || '').toUpperCase() === productShortCode)) {
      issueLabels.push(productShortCode);
    }

    // 1. Resolve token from Authorization header, body, Cookies, or Cloudflare Environment Variables
    let token = null;
    const authHeader = request.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1].trim();
    }
    if (!token && body?.token) {
      token = String(body.token).trim();
    }

    if (!token) {
      const cookieHeader = request.headers.get('Cookie') || '';
      const match = cookieHeader.match(/(?:^|;\s*)(?:fts_docs_token|crm_docs_token)=([^;]+)/);
      if (match) {
        token = decodeURIComponent(match[1].trim());
      }
    }

    if (!token) {
      return new Response(JSON.stringify({
        error: 'GitHub authentication required to submit issues. Please sign in with GitHub using the top navigation bar, or configure GITHUB_TOKEN in your Cloudflare Pages dashboard environment variables.',
        rateLimited: true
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

    const postPayload = {
      title,
      body: formattedBody,
      labels: issueLabels
    };
    if (issueAssignees.length > 0) {
      postPayload.assignees = issueAssignees;
    }

    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues`, {
      method: 'POST',
      headers,
      body: JSON.stringify(postPayload)
    });

    const data = await res.json();

    if (!res.ok) {
      let errorMessage = data.message || 'Failed to create issue on GitHub';
      if (res.status === 403 || (data.message && data.message.toLowerCase().includes('rate limit'))) {
        errorMessage = 'GitHub API rate limit exceeded on Cloudflare IP (172.68.146.184). Please sign in with GitHub in the top bar to submit issues, or add GITHUB_TOKEN in your Cloudflare Pages environment variables.';
      }
      return new Response(JSON.stringify({
        error: errorMessage,
        details: data
      }), {
        status: res.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    return new Response(JSON.stringify({
      success: true,
      url: data.html_url,
      number: data.number,
      id: data.id,
      product: productShortCode,
      labels: issueLabels
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || 'Failed to create issue' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
}
