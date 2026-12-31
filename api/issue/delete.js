const { getOctokit, resolveOctokit, setCorsHeaders } = require('./octokit');

// POST /api/issues/delete
module.exports = async function deleteIssueOrCommentHandler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const { number, comment_id } = req.body;
    const owner = process.env.GITHUB_OWNER || 'FaazTechSolutions';
    const repo = process.env.GITHUB_REPO || 'Platform4x';

    const octokit = await resolveOctokit(req, owner);

    // If comment_id is passed, delete the comment
    if (comment_id) {
      await octokit.rest.issues.deleteComment({
        owner,
        repo,
        comment_id: parseInt(comment_id, 10),
      });
      return res.status(200).json({ success: true, message: `Comment #${comment_id} deleted successfully.` });
    }

    // If number is passed, close the issue
    if (number) {
      const issueNum = parseInt(number, 10);
      await octokit.rest.issues.update({
        owner,
        repo,
        issue_number: issueNum,
        state: 'closed',
      });
      return res.status(200).json({ success: true, message: `Issue #${issueNum} closed / removed.` });
    }

    return res.status(400).json({ error: 'Either number or comment_id is required' });
  } catch (error) {
    console.error('Delete Error:', error);
    res.status(500).json({ error: error.message || 'Failed to delete comment or close issue' });
  }
};
