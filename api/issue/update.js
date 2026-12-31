const { getOctokit, resolveOctokit, setCorsHeaders } = require('./octokit');

// POST /api/issues/update
module.exports = async function updateIssueHandler(req, res) {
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
    const { title, body, state } = payload;

    if (!issueNum) {
      return res.status(400).json({ error: 'Missing issue number' });
    }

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

    const owner = process.env.GITHUB_OWNER || 'FaazTechSolutions';
    const repo = process.env.GITHUB_REPO || 'Platform4x';

    const octokit = await resolveOctokit(req, owner);

    const updatePayload = {
      owner,
      repo,
      issue_number: issueNum,
    };

    if (title !== undefined) updatePayload.title = title;
    if (body !== undefined) updatePayload.body = body;
    if (state !== undefined) updatePayload.state = state;

    let response;
    try {
      response = await octokit.rest.issues.update(updatePayload);
    } catch (updateErr) {
      console.warn('Update via primary token failed, falling back to App token:', updateErr.message);
      const appOctokit = await getOctokit(owner);
      response = await appOctokit.rest.issues.update(updatePayload);
    }


    res.status(200).json({
      success: true,
      data: response.data,
      author,
      actionBy: author
    });
  } catch (error) {
    console.error('Update Error:', error);
    res.status(500).json({ error: error.message || 'Failed to update issue' });
  }
};
