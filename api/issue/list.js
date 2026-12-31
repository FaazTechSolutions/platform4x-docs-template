const { getOctokit, resolveOctokit, setCorsHeaders } = require('./octokit');

// GET /api/issues/list
module.exports = async function listIssuesHandler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const owner = process.env.GITHUB_OWNER || 'FaazTechSolutions';
    const repo = process.env.GITHUB_REPO || 'Platform4x';

    if (!owner || !repo) {
      return res.status(500).json({ error: 'GITHUB_OWNER or GITHUB_REPO not set' });
    }

    let octokit = await resolveOctokit(req, owner);

    let data;
    try {
      data = await octokit.paginate(octokit.rest.issues.listForRepo, {
        owner,
        repo,
        state: 'all',
        per_page: 100,
      });
    } catch (err) {
      if (err.status === 401 || (err.message && err.message.includes('Bad credentials'))) {
        try {
          const appOctokit = await getOctokit(owner);
          data = await appOctokit.paginate(appOctokit.rest.issues.listForRepo, {
            owner,
            repo,
            state: 'all',
            per_page: 100,
          });
        } catch (appErr) {
          return res.status(200).json({
            issues: [],
            error: 'Session expired or invalid credentials. Please sign in with GitHub.',
            badCredentials: true
          });
        }
      } else {
        throw err;
      }
    }

    const issues = data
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

        // Extract clean description without markdown metadata blocks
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

    res.status(200).json({ issues });
  } catch (error) {
    console.error('List Error:', error.message);
    if (error.status === 404 || (error.message && error.message.includes('Not Found'))) {
      return res.status(200).json({
        issues: [],
        privateRepo: true,
        message: 'Repository is private. Sign in with GitHub to access repository issues.'
      });
    }
    res.status(500).json({ error: error.message || 'Failed to list issues' });
  }
};
