const { getOctokit, resolveOctokit, setCorsHeaders } = require('./octokit');

// POST /api/issues/create
module.exports = async function createIssueHandler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const { title, body, selectedText, pageUrl, labels, assignee, assignees } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Title required' });
    }

    const owner = process.env.GITHUB_OWNER || 'FaazTechSolutions';
    const repo = process.env.GITHUB_REPO || 'Platform4x';

    if (!owner || !repo) {
      return res.status(500).json({ error: 'GITHUB_OWNER or GITHUB_REPO not set' });
    }

    const octokit = await resolveOctokit(req, owner);

    // Resolve author / actionBy
    let author = req.body?.author || req.body?.actionBy || req.body?.username || null;
    if (!author && req.cookies?.fts_docs_user) {
      try {
        const u = JSON.parse(decodeURIComponent(req.cookies.fts_docs_user));
        if (u?.username) author = u.username;
      } catch (e) {}
    }
    if (!author && req.cookies?.crm_docs_user) {
      try {
        const u = JSON.parse(decodeURIComponent(req.cookies.crm_docs_user));
        if (u?.username) author = u.username;
      } catch (e) {}
    }
    if (!author) {
      author = 'FaazTechSolutions';
    }

    // Resolve assignees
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

  const title = (data.title || '').toString();
  for (const code of VALID_PRODUCT_CODES) {
    if (new RegExp(`\\[${code}\\]|\\b${code}\\b`, 'i').test(title)) {
      return code;
    }
  }

  return 'CRM';
}

    let issueAssignees = [];
    if (Array.isArray(assignees) && assignees.length > 0) {
      issueAssignees = assignees.filter(Boolean);
    } else if (assignee && typeof assignee === 'string' && assignee.trim()) {
      issueAssignees = [assignee.trim()];
    }

    // Format body with Selected Text, Assignee and URL if provided
    let formattedBody = body || '';
    if (selectedText && !formattedBody.includes('**Selected Text:**')) {
      formattedBody = `**Description:**\n${formattedBody}\n\n**Selected Text:**\n> ${selectedText}\n\n**URL:** ${pageUrl || ''}`;
    }
    if (issueAssignees.length > 0 && !formattedBody.includes('**Assignee:**')) {
      formattedBody = `${formattedBody}\n\n**Assignee:** @${issueAssignees.join(', @')}`;
    }

    // Resolve Product short code label (CRM, HRM, ERP, CX, E-INVOICE, PLATFORM4X)
    const productShortCode = resolveProductCode(req.body);
    let issueLabels = Array.isArray(labels) && labels.length > 0 ? [...labels] : ['documentation'];
    if (!issueLabels.some(l => (typeof l === 'string' ? l : l.name || '').toUpperCase() === productShortCode)) {
      issueLabels.push(productShortCode);
    }

    const issueParams = {
      owner,
      repo,
      title,
      body: formattedBody,
      labels: issueLabels
    };
    if (issueAssignees.length > 0) {
      issueParams.assignees = issueAssignees;
    }

    let response;
    try {
      response = await octokit.rest.issues.create(issueParams);
    } catch (tokenErr) {
      console.warn('Create issue via primary token failed, falling back to App token:', tokenErr.message);
      const appOctokit = await getOctokit(owner);
      response = await appOctokit.rest.issues.create(issueParams);
    }

    res.status(200).json({
      success: true,
      url: response.data.html_url,
      number: response.data.number,
      id: response.data.id,
      author,
      actionBy: author,
      product: productShortCode,
      labels: issueLabels,
      assignees: response.data.assignees || issueAssignees,
      assignee: (response.data.assignee && response.data.assignee.login) || (issueAssignees[0] || null)
    });
  } catch (error) {
    console.error('Create Error:', error);
    res.status(500).json({ error: error.message || 'Failed to create issue' });
  }
};
