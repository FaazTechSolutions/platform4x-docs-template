const { execSync } = require('child_process');
const path = require('path');

const GITHUB_OWNER = process.env.GITHUB_OWNER || 'FaazTechSolutions';
const GITHUB_REPO = process.env.GITHUB_REPO || 'Platform4x';

function getCurrentGitUser(req) {
  // 1. Check logged-in user from request session
  if (req && req.user && (req.user.name || req.user.username)) {
    return req.user.name || req.user.username;
  }
  // 2. Check local git user.name currently active on the machine
  try {
    const gitUser = execSync('git config user.name', {
      encoding: 'utf8',
      cwd: path.join(__dirname, '../../'),
      stdio: ['pipe', 'pipe', 'ignore']
    }).trim();
    if (gitUser) return gitUser;
  } catch (e) {}
  return null;
}

module.exports = async function gitHistoryHandler(req, res) {
  const filePath = req.query.file || req.query.path || '';
  const currentUserName = getCurrentGitUser(req);
  
  if (!filePath) {
    return res.status(400).json({
      success: false,
      message: 'Missing file path parameter (e.g. ?file=docs/crm/cancel-request.md)'
    });
  }

  // Clean relative path
  const cleanPath = filePath.replace(/^@site\//, '').replace(/^\/+/, '');

  // 1. Try reading directly from Git repository
  try {
    const gitLogOutput = execSync(`git log -10 --format="%aI|%an|%h|%s" "${cleanPath}"`, {
      encoding: 'utf8',
      cwd: path.join(__dirname, '../../'),
      stdio: ['pipe', 'pipe', 'ignore']
    }).trim();

    if (gitLogOutput) {
      const lines = gitLogOutput.split('\n').filter(Boolean);
      const commits = lines.map(line => {
        const [isoDate, author, sha, message] = line.split('|');
        const d = new Date(isoDate);
        return {
          sha: sha || '',
          shortSha: sha || '',
          message: message || 'Update document',
          authorName: author || currentUserName,
          authorLogin: (author || currentUserName).toLowerCase().replace(/[^a-z0-9]/g, ''),
          authorAvatar: `https://github.com/${(author || currentUserName).toLowerCase().replace(/[^a-z0-9]/g, '')}.png`,
          date: isoDate,
          formattedDate: d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          }),
          formattedTime: d.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          }),
          commitUrl: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/commit/${sha}`
        };
      });

      const latest = commits[0];

      return res.json({
        success: true,
        source: 'git',
        file: cleanPath,
        repo: `${GITHUB_OWNER}/${GITHUB_REPO}`,
        commits,
        lastUpdated: latest ? {
          dateTime: latest.date,
          dateStr: latest.formattedDate,
          timeStr: latest.formattedTime,
          author: latest.authorName,
          sha: latest.shortSha,
          commitUrl: latest.commitUrl
        } : null
      });
    }
  } catch (gitErr) {
    // Fall back to GitHub API or default
  }

  // 2. Fallback response
  const now = new Date();
  return res.json({
    success: true,
    source: 'fallback',
    file: cleanPath,
    repo: `${GITHUB_OWNER}/${GITHUB_REPO}`,
    commits: [],
    lastUpdated: {
      dateTime: now.toISOString(),
      dateStr: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      timeStr: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
      author: currentUserName
    }
  });
};
