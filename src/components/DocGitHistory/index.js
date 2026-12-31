import React, { useState, useEffect } from 'react';
import { useDoc } from '@docusaurus/plugin-content-docs/client';
import { AUTH_CONFIG } from '../../utils/authConfig';
import './styles.css';

export default function DocGitHistory() {
  const { metadata } = useDoc();
  const [commits, setCommits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const docSource = metadata?.source ? metadata.source.replace(/^@site\//, 'apps/documents/') : '';
  const docTitle = metadata?.title || 'Documentation Page';
  const repoUrl = AUTH_CONFIG.repoUrl || 'https://github.com/FaazTechSolutions/Platform4x';

  // Format Docusaurus built-in last updated metadata if available
  const initialDate = metadata?.lastUpdatedAt
    ? new Date(metadata.lastUpdatedAt * 1000)
    : null;
  const initialAuthor = metadata?.lastUpdatedBy || 'FaazTech Solutions Team';

  const [lastUpdated, setLastUpdated] = useState({
    dateTime: initialDate ? initialDate.toISOString() : new Date().toISOString(),
    formatted: initialDate
      ? initialDate.toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      : new Date().toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
    author: initialAuthor,
    authorLogin: initialAuthor.toLowerCase().replace(/[^a-z0-9]/g, ''),
    avatarUrl: `https://github.com/${AUTH_CONFIG.orgName}.png`,
    sha: '',
    commitUrl: ''
  });

  // Fetch file commit history from backend or GitHub API
  useEffect(() => {
    if (!docSource) return;

    let isMounted = true;
    setLoading(true);

    const fetchGitHistory = async () => {
      try {
        // Attempt 1: Call local Node backend API
        let data = null;
        try {
          const res = await fetch(
            `${AUTH_CONFIG.backendUrl}/git/history?file=${encodeURIComponent(docSource)}`,
            {
              headers: AUTH_CONFIG.getAuthHeaders(),
              credentials: 'include'
            }
          );
          if (res.ok) {
            data = await res.json();
          }
        } catch (backendErr) {
          // Backend offline or running in static hosting
        }

        // Attempt 2: Direct GitHub API fallback
        if (!data || !data.commits || data.commits.length === 0) {
          const ghRes = await fetch(
            `https://api.github.com/repos/${AUTH_CONFIG.repoName || 'FaazTechSolutions/Platform4x'}/commits?path=${encodeURIComponent(
              docSource
            )}&per_page=10`,
            {
              headers: {
                Accept: 'application/vnd.github+json'
              }
            }
          );
          if (ghRes.ok) {
            const ghData = await ghRes.json();
            if (Array.isArray(ghData)) {
              data = {
                commits: ghData.map((c) => {
                  const d = c.commit?.author?.date || c.commit?.committer?.date;
                  return {
                    sha: c.sha,
                    shortSha: c.sha ? c.sha.substring(0, 7) : '',
                    message: c.commit?.message?.split('\n')[0] || 'Update documentation file',
                    authorName: c.commit?.author?.name || c.author?.login || 'Contributor',
                    authorLogin: c.author?.login || 'FaazTechSolutions',
                    authorAvatar: c.author?.avatar_url || 'https://github.com/ghost.png',
                    authorUrl: c.author?.html_url || repoUrl,
                    date: d,
                    formattedDate: d
                      ? new Date(d).toLocaleString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                      : 'Recent',
                    commitUrl: c.html_url || `${repoUrl}/commit/${c.sha}`
                  };
                })
              };
            }
          }
        }

        if (isMounted && data && data.commits && data.commits.length > 0) {
          setCommits(data.commits);
          const latest = data.commits[0];
          setLastUpdated({
            dateTime: latest.date,
            formatted: latest.formattedDate,
            author: latest.authorName,
            authorLogin: latest.authorLogin,
            avatarUrl: latest.authorAvatar,
            sha: latest.shortSha,
            commitUrl: latest.commitUrl
          });
        }
      } catch (e) {
        console.warn('Could not fetch git history:', e);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchGitHistory();

    return () => {
      isMounted = false;
    };
  }, [docSource]);

  const handleCopyPath = () => {
    if (!docSource) return;
    navigator.clipboard.writeText(docSource);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fileGithubUrl = `${repoUrl}/blob/main/${docSource}`;
  const fileCommitsUrl = `${repoUrl}/commits/main/${docSource}`;
  const fileBlameUrl = `${repoUrl}/blame/main/${docSource}`;
  const fileEditUrl = metadata?.editUrl || `${repoUrl}/edit/main/${docSource}`;

  return (
    <div className="doc-git-history-card">
      <div className="doc-git-history-header">
        <div className="doc-git-meta-left">
          <div className="doc-git-icon-wrapper">
            <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor">
              <path d="M11.93 8.5a4.002 4.002 0 0 1-7.86 0H.75a.75.75 0 0 1 0-1.5h3.32a4.002 4.002 0 0 1 7.86 0h3.32a.75.75 0 0 1 0 1.5h-3.32zm-3.93 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />
            </svg>
          </div>
          <div className="doc-git-meta-text">
            <div className="doc-git-primary-info">
              <span className="doc-git-label">Last Updated:</span>{' '}
              <strong className="doc-git-time" title={lastUpdated.dateTime}>
                {lastUpdated.formatted}
              </strong>
              <span className="doc-git-divider">•</span>
              <span className="doc-git-label">Changed by:</span>{' '}
              <span className="doc-git-author-badge">
                <img
                  src={lastUpdated.avatarUrl}
                  alt={lastUpdated.author}
                  className="doc-git-avatar"
                  onError={(e) => {
                    e.target.src = 'https://github.com/ghost.png';
                  }}
                />
                <span className="doc-git-author-name">{lastUpdated.author}</span>
              </span>
            </div>

            <div className="doc-git-secondary-info">
              <span className="doc-git-file-info" title="File Source in Repository">
                <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
                  <path d="M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 9 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688Z" />
                </svg>
                <code>{docSource}</code>
              </span>

              {lastUpdated.sha && (
                <span className="doc-git-commit-badge">
                  <span className="doc-git-commit-tag">Commit:</span>
                  <a
                    href={lastUpdated.commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="doc-git-commit-link"
                  >
                    <code>{lastUpdated.sha}</code>
                  </a>
                </span>
              )}

              <span className="doc-git-branch-badge">
                <svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor">
                  <path d="M11.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm-2.25.75a2.25 2.25 0 1 1 3 2.122V6A2.5 2.5 0 0 1 10 8.5H6a1 1 0 0 0-1 1v1.378a2.25 2.25 0 1 1-1.5 0V4.372a2.25 2.25 0 1 1 1.5 0v3.136A2.492 2.492 0 0 1 6 7h4a1 1 0 0 0 1-1v-.628A2.25 2.25 0 0 1 9.5 3.25ZM4.25 12a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5ZM3.5 3.25a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z" />
                </svg>
                main
              </span>
            </div>
          </div>
        </div>

        <div className="doc-git-meta-actions">
          <button
            type="button"
            className={`doc-git-btn doc-git-btn-toggle ${isExpanded ? 'active' : ''}`}
            onClick={() => setIsExpanded(!isExpanded)}
            title="Toggle Git Commit History Timeline"
          >
            <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
              <path d="M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0ZM8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0Zm.75 4.75a.75.75 0 0 0-1.5 0v3.5a.75.75 0 0 0 .375.65l2.5 1.5a.75.75 0 0 0 .75-1.3L8.75 7.82V4.75Z" />
            </svg>
            <span>
              {isExpanded ? 'Hide History' : `Change History (${commits.length > 0 ? commits.length : 'Git'})`}
            </span>
            <span className="doc-git-chevron">{isExpanded ? '▲' : '▼'}</span>
          </button>

          <a
            href={fileEditUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="doc-git-btn doc-git-btn-edit"
            title="Edit this document on GitHub"
          >
            <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
              <path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 0 1-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.61Zm1.414 1.06a.25.25 0 0 0-.354 0L10.811 3.75l1.439 1.44 1.263-1.263a.25.25 0 0 0 0-.354l-1.086-1.086ZM11.189 6.25 9.75 4.81 3.707 10.854l-.558 1.954 1.954-.558L11.189 6.25Z" />
            </svg>
            <span>Edit</span>
          </a>

          <button
            type="button"
            className="doc-git-btn doc-git-btn-icon"
            onClick={handleCopyPath}
            title={copied ? 'Copied File Path!' : 'Copy Relative File Path'}
          >
            {copied ? (
              <span className="doc-git-copied-badge">✓ Copied</span>
            ) : (
              <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                <path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z" />
                <path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Expanded Commit Change History Drawer */}
      {isExpanded && (
        <div className="doc-git-drawer">
          <div className="doc-git-drawer-header">
            <div className="doc-git-drawer-title">
              <span>Git Change History &amp; Revisions</span>
              <span className="doc-git-drawer-sub">
                Tracking all commits for <code>{docSource}</code>
              </span>
            </div>
            <div className="doc-git-drawer-links">
              <a
                href={fileCommitsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="doc-git-drawer-link"
              >
                View Full Log on GitHub &rarr;
              </a>
              <a
                href={fileBlameUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="doc-git-drawer-link"
              >
                View Blame &rarr;
              </a>
            </div>
          </div>

          {loading ? (
            <div className="doc-git-loading">
              <div className="doc-git-spinner" />
              <span>Fetching git commit revisions...</span>
            </div>
          ) : commits && commits.length > 0 ? (
            <div className="doc-git-timeline">
              {commits.map((commit, idx) => (
                <div key={commit.sha || idx} className="doc-git-timeline-item">
                  <div className="doc-git-timeline-marker" />
                  <div className="doc-git-timeline-content">
                    <div className="doc-git-commit-row">
                      <a
                        href={commit.commitUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="doc-git-commit-sha"
                      >
                        <code>{commit.shortSha}</code>
                      </a>
                      <span className="doc-git-commit-msg">{commit.message}</span>
                    </div>

                    <div className="doc-git-commit-meta">
                      <span className="doc-git-commit-author">
                        <img
                          src={commit.authorAvatar}
                          alt={commit.authorName}
                          className="doc-git-commit-avatar"
                          onError={(e) => {
                            e.target.src = 'https://github.com/ghost.png';
                          }}
                        />
                        <a
                          href={commit.authorUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="doc-git-author-link"
                        >
                          {commit.authorName}
                        </a>
                      </span>
                      <span className="doc-git-commit-dot">•</span>
                      <span className="doc-git-commit-time" title={commit.date}>
                        {commit.formattedDate}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="doc-git-empty-box">
              <p>
                Latest revision recorded on <strong>{lastUpdated.formatted}</strong> by{' '}
                <strong>{lastUpdated.author}</strong>.
              </p>
              <a
                href={fileCommitsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="doc-git-btn doc-git-btn-primary"
              >
                View Commits on GitHub
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
