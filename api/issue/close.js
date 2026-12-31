const { getOctokit, resolveOctokit, setCorsHeaders } = require('./octokit');

// POST /api/issues/close
module.exports = async function closeIssueHandler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    let payload = req.body || {};
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch (e) {}
    }
    const issueNum = parseInt(
      payload.number || payload.issue_number || payload.issueNumber ||
      req.query?.number || req.query?.issue_number || req.query?.issueNumber,
      10
    );

    if (!issueNum) {
      return res.status(400).json({ error: 'Missing issue number' });
    }

    let closedBy = payload.closedBy || payload.actionBy || payload.author || payload.username || null;
    if (!closedBy && req.cookies?.fts_docs_user) {
      try {
        const u = JSON.parse(decodeURIComponent(req.cookies.fts_docs_user));
        if (u?.username) closedBy = u.username;
      } catch (e) {}
    }
    if (!closedBy) {
      closedBy = 'FaazTechSolutions';
    }

    const owner = process.env.GITHUB_OWNER || 'FaazTechSolutions';
    const repo = process.env.GITHUB_REPO || 'Platform4x';

    const octokit = await resolveOctokit(req, owner);


    try {
      await octokit.rest.issues.update({
        owner,
        repo,
        issue_number: issueNum,
        state: 'closed',
      });
    } catch (closeErr) {
      console.warn('Close via primary token failed, falling back to App token:', closeErr.message);
      const appOctokit = await getOctokit(owner);
      await appOctokit.rest.issues.update({
        owner,
        repo,
        issue_number: issueNum,
        state: 'closed',
      });
    }

    res.status(200).json({ success: true, message: `Issue #${issueNum} closed successfully.`, closedBy, actionBy: closedBy });
  } catch (error) {
    console.error('Close Error:', error);
    res.status(500).json({ error: error.message || 'Failed to close issue' });
  }
};
