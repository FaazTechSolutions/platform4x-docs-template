import React, { useState } from 'react';
import { AUTH_CONFIG } from '../../utils/authConfig';

export default function IssueHoverCard({
  issue,
  position,
  cardRef,
  onClose,
  onUpdateIssue,
  onCommentIssue,
  onCloseIssue,
  comments = [],
  loadingComments = false,
  onLoadComments = null,
  currentUser = null
}) {
  const [activeTab, setActiveTab] = useState('details'); // 'details' | 'comment' | 'edit'
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [editTitle, setEditTitle] = useState(issue?.title || '');
  const [editBody, setEditBody] = useState(issue?.description || issue?.body || '');
  const [submittingEdit, setSubmittingEdit] = useState(false);
  const [closing, setClosing] = useState(false);

  if (!issue) return null;

  const issueNum = issue.number || issue.issueNumber;
  const isOpen = issue.state === 'open';
  const issueAuthor = issue.author || issue.actionBy || (issue.user?.login && !issue.user.login.includes('[bot]') ? issue.user.login : (currentUser?.username || currentUser?.login || 'FaazTechSolutions'));
  const issueDate = issue.created_at || issue.createdAt;
  const issueDateStr = issueDate ? new Date(issueDate).toLocaleDateString() : '';

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !onCommentIssue) return;
    setSubmittingComment(true);
    const success = await onCommentIssue(issueNum, commentText.trim());
    setSubmittingComment(false);
    if (success) {
      setCommentText('');
      if (onLoadComments) onLoadComments(issueNum);
      setActiveTab('comment');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTitle.trim() || !onUpdateIssue) return;
    setSubmittingEdit(true);
    const success = await onUpdateIssue(issueNum, editTitle.trim(), editBody.trim());
    setSubmittingEdit(false);
    if (success) {
      setActiveTab('details');
    }
  };

  const handleToggleClose = async () => {
    if (!onCloseIssue) return;
    setClosing(true);
    await onCloseIssue(issueNum);
    setClosing(false);
    onClose();
  };

  return (
    <div
      ref={cardRef}
      className="issue-hover-card"
      style={{
        position: 'absolute',
        top: `${position.top}px`,
        left: `${position.left}px`,
        zIndex: 9999
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Card Header */}
      <div className="issue-hover-card-header">
        <div className="issue-hover-card-title-row">
          <span className="issue-hover-number">#{issueNum}</span>
          <span className={`issue-hover-badge ${isOpen ? 'badge-open' : 'badge-closed'}`}>
            {isOpen ? '● Open' : '✓ Closed'}
          </span>
          <div className="issue-hover-header-actions">
            <a
              href={issue.issueUrl || issue.url || `${AUTH_CONFIG.repoUrl}/issues/${issueNum}`}
              target="_blank"
              rel="noopener noreferrer"
              className="issue-hover-gh-link"
              title="View on GitHub"
            >
              GitHub &rarr;
            </a>
            <button type="button" className="issue-hover-close-btn" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>
        <h4 className="issue-hover-title">{issue.title}</h4>
      </div>

      {/* Tabs */}
      <div className="issue-hover-tabs">
        <button
          type="button"
          className={`issue-hover-tab ${activeTab === 'details' ? 'active' : ''}`}
          onClick={() => setActiveTab('details')}
        >
          Details
        </button>
        <button
          type="button"
          className={`issue-hover-tab ${activeTab === 'comment' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('comment');
            if (onLoadComments) onLoadComments(issueNum);
          }}
        >
          Comments ({comments.length})
        </button>
        <button
          type="button"
          className={`issue-hover-tab ${activeTab === 'edit' ? 'active' : ''}`}
          onClick={() => setActiveTab('edit')}
        >
          Edit
        </button>
      </div>

      {/* Card Body */}
      <div className="issue-hover-card-body">
        {activeTab === 'details' && (
          <div className="issue-hover-details-view">
            <div className="issue-hover-meta-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '8px 0', fontSize: '12px', color: '#6b7280' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <img
                  src={`https://github.com/${issueAuthor}.png`}
                  alt={issueAuthor}
                  style={{ width: '16px', height: '16px', borderRadius: '50%' }}
                  onError={(e) => { e.currentTarget.src = 'https://github.com/FaazTechSolutions.png'; }}
                />
                <strong style={{ color: '#111827' }}>@{issueAuthor}</strong>
              </span>
              {issueDateStr && <span>{issueDateStr}</span>}
            </div>

            {issue.selectedText && (
              <div className="issue-hover-context-box">
                <span className="issue-hover-context-label">Referenced Context:</span>
                <blockquote className="issue-hover-quote">"{issue.selectedText}"</blockquote>
              </div>
            )}
            <div className="issue-hover-desc">
              {issue.description || issue.body || 'No description provided.'}
            </div>

            <div className="issue-hover-footer-actions">
              <button
                type="button"
                className="issue-hover-action-btn issue-hover-action-comment"
                onClick={() => setActiveTab('comment')}
              >
                💬 Add Comment
              </button>
              {isOpen && (
                <button
                  type="button"
                  className="issue-hover-action-btn issue-hover-action-close"
                  onClick={handleToggleClose}
                  disabled={closing}
                >
                  {closing ? (
                    <>
                      <span className="doc-btn-spinner doc-btn-spinner--dark" /> Closing...
                    </>
                  ) : (
                    '✕ Close Issue'
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {activeTab === 'comment' && (
          <div className="issue-hover-comment-view">
            {loadingComments ? (
              <div className="issue-hover-loading">Loading comments...</div>
            ) : comments.length > 0 ? (
              <div className="issue-hover-comments-list">
                {comments.map((c) => {
                  const authorName = c.author || (c.user?.login && !c.user.login.includes('[bot]') ? c.user.login : (currentUser?.username || currentUser?.login || 'FaazTechSolutions'));
                  const avatarUrl = c.user?.avatarUrl || c.user?.avatar_url || `https://github.com/${authorName}.png`;
                  const commentDate = c.created_at || c.createdAt || Date.now();
                  const dateStr = new Date(commentDate).toLocaleDateString();

                  return (
                    <div key={c.id} className="issue-hover-comment-item">
                      <div className="issue-hover-comment-meta">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <img
                            src={avatarUrl}
                            alt={authorName}
                            style={{ width: '18px', height: '18px', borderRadius: '50%', objectFit: 'cover' }}
                            onError={(e) => { e.currentTarget.src = 'https://github.com/FaazTechSolutions.png'; }}
                          />
                          <strong>@{authorName}</strong>
                        </div>
                        <span>{dateStr}</span>
                      </div>
                      <div className="issue-hover-comment-body">{c.body}</div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="issue-hover-empty-comments">No comments yet.</div>
            )}

            <form onSubmit={handlePostComment} className="issue-hover-comment-form">
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                rows={3}
                required
              />
              <div className="issue-hover-form-actions">
                <button type="submit" disabled={submittingComment || !commentText.trim()}>
                  {submittingComment ? (
                    <>
                      <span className="doc-btn-spinner" /> Posting...
                    </>
                  ) : (
                    'Post Comment'
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'edit' && (
          <form onSubmit={handleSaveEdit} className="issue-hover-edit-form">
            <label>
              <span>Issue Title</span>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </label>
            <label>
              <span>Description / Notes</span>
              <textarea
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
                rows={4}
                required
              />
            </label>
            <div className="issue-hover-form-actions">
              <button
                type="button"
                className="issue-hover-cancel-btn"
                onClick={() => setActiveTab('details')}
              >
                Cancel
              </button>
              <button type="submit" disabled={submittingEdit || !editTitle.trim()}>
                {submittingEdit ? (
                  <>
                    <span className="doc-btn-spinner" /> Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
