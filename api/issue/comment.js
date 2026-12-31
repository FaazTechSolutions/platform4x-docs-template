const { getOctokit, resolveOctokit, setCorsHeaders } = require('./octokit');

// POST or GET /api/issues/comment
module.exports = async function commentIssueHandler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const owner = process.env.GITHUB_OWNER || 'FaazTechSolutions';
    const repo = process.env.GITHUB_REPO || 'Platform4x';

    const octokit = await resolveOctokit(req, owner);

    // GET: List comments for an issue
    if (req.method === 'GET') {
      const issueNumber = parseInt(req.query.number || req.query.issue_number || req.query.issueNumber, 10);
      if (!issueNumber) {
        return res.status(400).json({ error: 'Missing issue number' });
      }

      const comments = await octokit.rest.issues.listComments({
        owner,
        repo,
        issue_number: issueNumber,
      });

      return res.status(200).json({
        success: true,
        comments: comments.data.map(c => {
          let authorLogin = c.user?.login || 'contributor';
          let authorAvatar = c.user?.avatar_url || `https://github.com/${authorLogin}.png`;
          let cleanBody = c.body || '';

          // Parse author attribution if posted on behalf of a logged-in user
          const authorMatch = cleanBody.match(/^\*\*(?:Action by\s+)?@([a-zA-Z0-9_\-]+):\*\*\s*([\s\S]*)$/i);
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
            actionBy: authorLogin,
            user: {
              login: authorLogin,
              avatarUrl: authorAvatar
            },
            created_at: c.created_at,
            createdAt: c.created_at,
            updated_at: c.updated_at,
            updatedAt: c.updated_at
          };
        })
      });
    }

    // POST: Create comment on issue
    let payload = req.body || {};
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch (e) {}
    }
    const issueNum = parseInt(
      payload.number || payload.issue_number || payload.issueNumber ||
      req.query?.number || req.query?.issue_number || req.query?.issueNumber,
      10
    );
    const rawComment = (payload.comment || payload.body || '').trim();

    if (!issueNum || !rawComment) {
      return res.status(400).json({ error: 'Issue number and comment body are required' });
    }

    // Resolve logged-in author / actionBy
    let author = payload.author || payload.actionBy || payload.authorName || payload.username || null;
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

    const commentBody = rawComment;

    let response;
    try {
      response = await octokit.rest.issues.createComment({
        owner,
        repo,
        issue_number: issueNum,
        body: commentBody
      });
    } catch (tokenErr) {
      console.warn('Comment via primary token failed, falling back to App token:', tokenErr.message);
      const appOctokit = await getOctokit(owner);
      response = await appOctokit.rest.issues.createComment({
        owner,
        repo,
        issue_number: issueNum,
        body: commentBody
      });
    }

    res.status(200).json({
      success: true,
      data: response.data,
      id: response.data.id,
      author: author || response.data.user?.login,
      actionBy: author || response.data.user?.login,
      created_at: response.data.created_at,
      createdAt: response.data.created_at
    });
  } catch (error) {
    console.error('Comment Error:', error);
    res.status(500).json({ error: error.message || 'Failed to process comment' });
  }
};
