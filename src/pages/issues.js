import React, { useState, useEffect } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import { AUTH_CONFIG } from '../utils/authConfig';
import AssigneePicker from '../components/AssigneePicker';
import { FTS_PRODUCTS_LIST, getProductCodeFromPath, getProductCodeFromIssue } from '../utils/productUtils';

export default function IssuesPage() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'open' | 'closed'
  const [productFilter, setProductFilter] = useState('all'); // 'all' | 'CRM' | 'HRM' | 'ERP' | ...
  const [selectedDocFilter, setSelectedDocFilter] = useState('all');

  // Expanded issue threads & comments
  const [expandedComments, setExpandedComments] = useState({});
  const [issueComments, setIssueComments] = useState({});
  const [loadingComments, setLoadingComments] = useState({});
  const [newComments, setNewComments] = useState({});
  const [postingComment, setPostingComment] = useState({});

  // Inline edit state
  const [editingIssue, setEditingIssue] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [closingIssue, setClosingIssue] = useState({});

  // Current logged in user
  const [currentUser, setCurrentUser] = useState(() => AUTH_CONFIG.getStoredUser());

  useEffect(() => {
    const handleAuthChange = () => {
      setCurrentUser(AUTH_CONFIG.getStoredUser());
    };
    window.addEventListener('crm_auth_change', handleAuthChange);
    return () => window.removeEventListener('crm_auth_change', handleAuthChange);
  }, []);

  // Status message
  const [toastMessage, setToastMessage] = useState('');

  // Create New Issue modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newProduct, setNewProduct] = useState('HRM');
  const [newDescription, setNewDescription] = useState('');
  const [newSelectedDoc, setNewSelectedDoc] = useState('/docs/hrm');
  const [newAssignee, setNewAssignee] = useState('');
  const [assigneesList, setAssigneesList] = useState([]);
  const [loadingAssignees, setLoadingAssignees] = useState(false);
  const [submittingNewIssue, setSubmittingNewIssue] = useState(false);
  const [createError, setCreateError] = useState('');

  // Fetch assignees / repository collaborators with access
  const fetchAssignees = async () => {
    if (assigneesList.length > 0) return;
    setLoadingAssignees(true);
    try {
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/assignees`, {
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        setAssigneesList(data.assignees || data.users || []);
      }
    } catch (e) {
      console.warn('Could not fetch assignees:', e);
    } finally {
      setLoadingAssignees(false);
    }
  };

  useEffect(() => {
    if (isCreateModalOpen) {
      fetchAssignees();
    }
  }, [isCreateModalOpen]);

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setCreateError('Please provide an issue title.');
      return;
    }
    setSubmittingNewIssue(true);
    setCreateError('');
    try {
      const author = currentUser?.username || currentUser?.login || 'FaazTechSolutions';
      let userToken = AUTH_CONFIG.getStoredToken();
      if (!userToken) {
        const entered = window.prompt(
          `To create this issue directly on GitHub as @${author} instead of the bot, please enter your GitHub Personal Access Token (repo scope):\n\n(Click Cancel to proceed without token)`,
          ''
        );
        if (entered && entered.trim()) {
          AUTH_CONFIG.setPersonalToken(entered.trim());
          userToken = entered.trim();
        }
      }
      const pageUrl = typeof window !== 'undefined' ? `${window.location.origin}${newSelectedDoc}` : newSelectedDoc;
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/create`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDescription.trim(),
          pageUrl,
          author,
          product: newProduct,
          labels: ['documentation', newProduct],
          token: userToken || undefined,
          actionBy: author,
          assignee: newAssignee || undefined,
          assignees: newAssignee ? [newAssignee] : []
        })
      });
      if (res.ok) {
        const data = await res.json();
        setIsCreateModalOpen(false);
        setNewTitle('');
        setNewDescription('');
        setNewAssignee('');
        setNewProduct('HRM');
        setNewSelectedDoc('/docs/hrm');
        await fetchAllIssues();
        showToast(`Issue #${data.issueNumber || ''} created successfully.`);
      } else {
        const errData = await res.json().catch(() => ({}));
        setCreateError(errData.error || 'Failed to create issue.');
      }
    } catch (e) {
      setCreateError('Network error while connecting to backend.');
    } finally {
      setSubmittingNewIssue(false);
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // Fetch all issues from GitHub API via Backend
  const fetchAllIssues = async () => {
    try {
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/list`, {
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        setIssues(data.issues || []);
      }
    } catch (err) {
      console.warn('Could not fetch issues list:', err);
    } finally {
      setLoading(false);
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    fetchAllIssues();
  }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    await fetchAllIssues();
    showToast('Issues synchronized with GitHub repository.');
  };

  // Toggle comments
  const toggleComments = async (issueNumber) => {
    if (expandedComments[issueNumber]) {
      setExpandedComments(prev => ({ ...prev, [issueNumber]: false }));
      return;
    }

    setExpandedComments(prev => ({ ...prev, [issueNumber]: true }));

    if (!issueComments[issueNumber]) {
      setLoadingComments(prev => ({ ...prev, [issueNumber]: true }));
      try {
        const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/comment?number=${issueNumber}`, {
          headers: AUTH_CONFIG.getAuthHeaders(),
          credentials: 'include'
        });
        if (res.ok) {
          const data = await res.json();
          setIssueComments(prev => ({ ...prev, [issueNumber]: data.comments || [] }));
        }
      } catch (e) {
        console.warn('Error fetching comments:', e);
      } finally {
        setLoadingComments(prev => ({ ...prev, [issueNumber]: false }));
      }
    }
  };

  // Post comment
  const handlePostComment = async (issueNumber) => {
    const commentText = (newComments[issueNumber] || '').trim();
    if (!commentText) return;

    setPostingComment(prev => ({ ...prev, [issueNumber]: true }));
    const author = currentUser?.username || currentUser?.login || 'FaazTechSolutions';
    let userToken = AUTH_CONFIG.getStoredToken();
    if (!userToken) {
      const entered = window.prompt(
        `To author this comment directly on GitHub as @${author} instead of the bot, please enter your GitHub Personal Access Token (repo scope):\n\n(Click Cancel to proceed without token)`,
        ''
      );
      if (entered && entered.trim()) {
        AUTH_CONFIG.setPersonalToken(entered.trim());
        userToken = entered.trim();
      }
    }
    const nowIso = new Date().toISOString();

    // Optimistically add comment immediately
    const optimisticComment = {
      id: 'optimistic-' + Date.now(),
      body: commentText,
      author,
      actionBy: author,
      user: {
        login: author,
        avatarUrl: currentUser?.avatarUrl || `https://github.com/${author}.png`
      },
      created_at: nowIso,
      createdAt: nowIso
    };

    setIssueComments(prev => ({
      ...prev,
      [issueNumber]: [...(prev[issueNumber] || []), optimisticComment]
    }));

    setNewComments(prev => ({ ...prev, [issueNumber]: '' }));

    try {
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/comment`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ number: issueNumber, author, token: userToken || AUTH_CONFIG.getStoredToken() || undefined, actionBy: author, comment: commentText })
      });

      if (res.ok) {
        // Refresh comments for this issue
        const refreshRes = await fetch(`${AUTH_CONFIG.backendUrl}/issues/comment?number=${issueNumber}`, {
          headers: AUTH_CONFIG.getAuthHeaders(),
          credentials: 'include'
        });
        if (refreshRes.ok) {
          const data = await refreshRes.json();
          setIssueComments(prev => ({ ...prev, [issueNumber]: data.comments || [] }));
        }
        showToast(`Comment added to Issue #${issueNumber}`);
      } else {
        showToast('Failed to post comment.');
      }
    } catch (e) {
      showToast('Error posting comment.');
    } finally {
      setPostingComment(prev => ({ ...prev, [issueNumber]: false }));
    }
  };

  // Edit issue
  const handleStartEdit = (issue) => {
    setEditingIssue(issue.number);
    setEditTitle(issue.title || '');
    setEditBody(issue.body || issue.description || '');
  };

  const handleSaveEdit = async (issueNumber) => {
    if (!editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const author = currentUser?.username || currentUser?.login || 'FaazTechSolutions';
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/update`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ number: issueNumber, author, token: AUTH_CONFIG.getStoredToken() || undefined, actionBy: author, title: editTitle, body: editBody })
      });
      if (res.ok) {
        setIssues(prev => prev.map(i => i.number === issueNumber ? { ...i, title: editTitle, body: editBody } : i));
        setEditingIssue(null);
        await fetchAllIssues();
        showToast(`Issue #${issueNumber} updated.`);
      } else {
        showToast('Failed to update issue.');
      }
    } catch (e) {
      showToast('Error updating issue.');
    } finally {
      setSavingEdit(false);
    }
  };

  // Close issue
  const handleCloseIssue = async (issueNumber) => {
    setClosingIssue(prev => ({ ...prev, [issueNumber]: true }));
    try {
      const author = currentUser?.username || currentUser?.login || 'FaazTechSolutions';
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/close`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ number: issueNumber, token: AUTH_CONFIG.getStoredToken() || undefined, closedBy: author, author, actionBy: author })
      });
      if (res.ok) {
        setIssues(prev => prev.map(i => i.number === issueNumber ? { ...i, state: 'closed' } : i));
        await fetchAllIssues();
        showToast(`Issue #${issueNumber} closed successfully.`);
      } else {
        showToast('Failed to close issue.');
      }
    } catch (e) {
      showToast('Error closing issue.');
    } finally {
      setClosingIssue(prev => ({ ...prev, [issueNumber]: false }));
    }
  };

  // Extract unique document URLs for filtering
  const docPages = Array.from(
    new Set(
      issues
        .map(i => i.pageUrl)
        .filter(Boolean)
        .map(url => {
          try {
            const u = new URL(url);
            return u.pathname;
          } catch (e) {
            return url;
          }
        })
    )
  );

  // Filter issues
  const filteredIssues = issues.filter(issue => {
    // Status filter
    if (statusFilter === 'open' && issue.state !== 'open') return false;
    if (statusFilter === 'closed' && issue.state !== 'closed') return false;

    // Product filter
    if (productFilter !== 'all') {
      const prod = issue.product || getProductCodeFromIssue(issue);
      if (prod !== productFilter) return false;
    }

    // Doc filter
    if (selectedDocFilter !== 'all') {
      const pagePath = issue.pageUrl || '';
      if (!pagePath.includes(selectedDocFilter)) return false;
    }

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (issue.title || '').toLowerCase().includes(q);
      const matchBody = (issue.body || '').toLowerCase().includes(q);
      const matchText = (issue.selectedText || '').toLowerCase().includes(q);
      const matchUser = (issue.user?.login || '').toLowerCase().includes(q);
      const matchNum = String(issue.number).includes(q);
      return matchTitle || matchBody || matchText || matchUser || matchNum;
    }

    return true;
  });

  const totalCount = issues.length;
  const openCount = issues.filter(i => i.state === 'open').length;
  const closedCount = issues.filter(i => i.state === 'closed').length;

  return (
    <Layout
      title="All Issues | Recruitment CRM Docs"
      description="Repository issues, typos, and suggested edits across all documentation chapters"
    >
      <div className="issues-page-container">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="issues-toast-bar">
            <span>✓</span> {toastMessage}
          </div>
        )}

        {/* Page Header */}
        <div className="issues-page-header">
          <div className="issues-page-title-block">
            <div className="issues-breadcrumb">
              <Link to="/docs/executive-summary">Documentation</Link>
              <span>/</span>
              <span>All Issues</span>
            </div>
            <h1 className="issues-main-heading">Documentation Issues </h1>
            <p className="issues-sub-heading">
              Track, review, and collaborate on doc typos, clarifications, and suggested edits across{' '}
              <strong>{AUTH_CONFIG.repoName}</strong>.
            </p>
          </div>

          <div className="issues-header-cta">
            <button
              type="button"
              className="issues-create-modal-btn"
              onClick={() => {
                setIsCreateModalOpen(true);
                setCreateError('');
              }}
              title="Create a new documentation issue"
            >
              <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
                <path d="M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0zm.75 4.75a.75.75 0 0 0-1.5 0v2.5h-2.5a.75.75 0 0 0 0 1.5h2.5v2.5a.75.75 0 0 0 1.5 0v-2.5h2.5a.75.75 0 0 0 0-1.5h-2.5v-2.5z" />
              </svg>
              <span>+ Create New Issue</span>
            </button>

            <button
              type="button"
              className="issues-sync-btn"
              onClick={handleSync}
              disabled={isSyncing}
              title="Sync issues from GitHub"
            >
              <svg className={isSyncing ? 'issues-spin' : ''} viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
                <path fillRule="evenodd" d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2v1z" />
                <path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466z" />
              </svg>
              <span>{isSyncing ? 'Syncing...' : 'Sync GitHub Issues'}</span>
            </button>

            <a
              href={`https://github.com/${AUTH_CONFIG.repoName}/issues`}
              target="_blank"
              rel="noopener noreferrer"
              className="issues-github-btn"
            >
              <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
              </svg>
              <span>View on GitHub</span>
            </a>
          </div>
        </div>

        {/* Metrics Overview Grid */}
        <div className="issues-metrics-grid">
          <div
            className={`issues-metric-card ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            <div className="issues-metric-num">{totalCount}</div>
            <div className="issues-metric-label">Total Document Issues</div>
          </div>
          <div
            className={`issues-metric-card issues-metric-open ${statusFilter === 'open' ? 'active' : ''}`}
            onClick={() => setStatusFilter('open')}
          >
            <div className="issues-metric-num">{openCount}</div>
            <div className="issues-metric-label">Open Issues &amp; Edits</div>
          </div>
          <div
            className={`issues-metric-card issues-metric-closed ${statusFilter === 'closed' ? 'active' : ''}`}
            onClick={() => setStatusFilter('closed')}
          >
            <div className="issues-metric-num">{closedCount}</div>
            <div className="issues-metric-label">Resolved / Closed</div>
          </div>
        </div>

        {/* Controls: Search, Status Tabs & Doc Filter */}
        <div className="issues-controls-bar">
          {/* Search */}
          <div className="issues-search-box">
            <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
              <path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search issues by title, body, author, or #number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button type="button" className="issues-search-clear" onClick={() => setSearchQuery('')}>
                ✕
              </button>
            )}
          </div>

          {/* Status Tabs */}
          <div className="issues-status-pills">
            <button
              type="button"
              className={`issues-status-pill ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All ({totalCount})
            </button>
            <button
              type="button"
              className={`issues-status-pill ${statusFilter === 'open' ? 'active' : ''}`}
              onClick={() => setStatusFilter('open')}
            >
              Open ({openCount})
            </button>
            <button
              type="button"
              className={`issues-status-pill ${statusFilter === 'closed' ? 'active' : ''}`}
              onClick={() => setStatusFilter('closed')}
            >
              Closed ({closedCount})
            </button>
          </div>

          {/* Product Filter */}
          <div className="issues-doc-dropdown-box" style={{ marginRight: '8px' }}>
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="issues-doc-select"
            >
              <option value="all">All Products</option>
              {FTS_PRODUCTS_LIST.map((prod) => {
                const count = issues.filter(i => (i.product || getProductCodeFromIssue(i)) === prod.code).length;
                return (
                  <option key={prod.code} value={prod.code}>
                    {prod.code} — {prod.name} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Doc Page Filter */}
          {docPages.length > 0 && (
            <div className="issues-doc-dropdown-box">
              <select
                value={selectedDocFilter}
                onChange={(e) => setSelectedDocFilter(e.target.value)}
                className="issues-doc-select"
              >
                <option value="all">All Document Pages ({docPages.length})</option>
                {docPages.map((path) => (
                  <option key={path} value={path}>
                    {path.replace('/docs/', '').replace(/-/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Issues List Feed */}
        <div className="issues-list-section">
          {loading ? (
            <div className="issues-empty-state">
              <div className="issues-spinner" />
              <p>Fetching issues from repository...</p>
            </div>
          ) : filteredIssues.length === 0 ? (
            <div className="issues-empty-state">
              <div className="issues-empty-icon">📂</div>
              <h3>No matching issues found</h3>
              <p>
                {searchQuery || statusFilter !== 'all' || selectedDocFilter !== 'all'
                  ? 'Try adjusting your search terms or filter selection.'
                  : 'There are currently no issues reported in this repository.'}
              </p>
              <Link to="/docs/executive-summary" className="issues-browse-docs-btn">
                Browse Documentation &rarr;
              </Link>
            </div>
          ) : (
            <div className="issues-cards-stack">
              {filteredIssues.map((issue) => {
                const isOpen = issue.state === 'open';
                const comments = issueComments[issue.number] || [];
                const isExpanded = expandedComments[issue.number];
                const isEditing = editingIssue === issue.number;

                // Extract friendly document link
                let docPath = '';
                if (issue.pageUrl) {
                  try {
                    const parsed = new URL(issue.pageUrl);
                    docPath = parsed.pathname;
                  } catch (e) {
                    docPath = issue.pageUrl;
                  }
                }

                return (
                  <div key={issue.number || issue.id} className={`issue-row-card ${isOpen ? 'card-open' : 'card-closed'}`}>
                    {/* Top Row: Badge, Number, Date, Author, GitHub link */}
                    <div className="issue-row-header">
                      <div className="issue-row-meta-left">
                        <span className="issue-row-number">#{issue.number}</span>
                        <span className={`issue-state-badge ${isOpen ? 'badge-open' : 'badge-closed'}`}>
                          {isOpen ? '● Open' : '✓ Closed'}
                        </span>
                        {(() => {
                          const prodCode = issue.product || getProductCodeFromIssue(issue);
                          return prodCode ? (
                            <span className={`doc-product-badge doc-product-badge--${prodCode.toLowerCase()}`}>
                              {prodCode}
                            </span>
                          ) : null;
                        })()}
                        {docPath && (
                          <Link to={docPath} className="issue-doc-chip" title="Go to document page">
                            📄 {docPath.replace('/docs/', '').replace(/-/g, ' ')}
                          </Link>
                        )}
                        {issue.assignee && (
                          <span className="doc-issue-assignee-chip" title={`Assigned to @${issue.assignee.login || issue.assignee}`}>
                            <img
                              src={`https://github.com/${issue.assignee.login || issue.assignee}.png`}
                              alt={issue.assignee.login || issue.assignee}
                              style={{ width: '14px', height: '14px', borderRadius: '50%' }}
                              onError={(e) => { e.currentTarget.src = 'https://github.com/FaazTechSolutions.png'; }}
                            />
                            <span>Assignee: <strong>@{issue.assignee.login || issue.assignee}</strong></span>
                          </span>
                        )}
                      </div>

                      <div className="issue-row-meta-right">
                        <span className="issue-author">
                          <strong>@{issue.author || issue.actionBy || (issue.user?.login && !issue.user.login.includes('[bot]') ? issue.user.login : (currentUser?.username || 'FaazTechSolutions'))}</strong>
                        </span>
                        <span className="issue-date">
                          {(issue.created_at || issue.createdAt) ? new Date(issue.created_at || issue.createdAt).toLocaleDateString() : ''}
                        </span>
                        <a
                          href={issue.issueUrl || issue.url || `https://github.com/${AUTH_CONFIG.repoName}/issues/${issue.number}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="issue-row-gh-link"
                          title="Open on GitHub"
                        >
                          GitHub &rarr;
                        </a>
                      </div>
                    </div>

                    {/* Title */}
                    {!isEditing ? (
                      <h3 className="issue-row-title">{issue.title}</h3>
                    ) : (
                      <div className="issue-edit-title-input">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Issue Title"
                        />
                      </div>
                    )}

                    {/* Referenced Context */}
                    {issue.selectedText && (
                      <div className="issue-row-context">
                        <span className="issue-row-context-tag">Referenced Document Text:</span>
                        <blockquote className="issue-row-quote">"{issue.selectedText}"</blockquote>
                      </div>
                    )}

                    {/* Body / Description */}
                    {!isEditing ? (
                      issue.body && <div className="issue-row-body">{issue.body}</div>
                    ) : (
                      <div className="issue-edit-body-input">
                        <textarea
                          rows={4}
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                          placeholder="Issue Description"
                        />
                        <div className="issue-edit-actions">
                          <button
                            type="button"
                            className="issue-save-btn"
                            onClick={() => handleSaveEdit(issue.number)}
                            disabled={savingEdit || !editTitle.trim()}
                          >
                            {savingEdit ? (
                              <>
                                <span className="doc-btn-spinner" /> Saving...
                              </>
                            ) : (
                              'Save Changes'
                            )}
                          </button>
                          <button
                            type="button"
                            className="issue-cancel-btn"
                            onClick={() => setEditingIssue(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Action Toolbar */}
                    {!isEditing && (
                      <div className="issue-row-actions">
                        <button
                          type="button"
                          className={`issue-action-btn ${isExpanded ? 'active' : ''}`}
                          onClick={() => toggleComments(issue.number)}
                        >
                          💬 Comments ({comments.length > 0 ? comments.length : (issue.comments || 0)})
                        </button>

                        <button
                          type="button"
                          className="issue-action-btn"
                          onClick={() => handleStartEdit(issue)}
                        >
                          ✏️ Edit Issue
                        </button>

                        {isOpen && (
                          <button
                            type="button"
                            className="issue-action-btn issue-action-close"
                            onClick={() => handleCloseIssue(issue.number)}
                            disabled={closingIssue[issue.number]}
                          >
                            {closingIssue[issue.number] ? (
                              <>
                                <span className="doc-btn-spinner doc-btn-spinner--dark" /> Closing...
                              </>
                            ) : (
                              '✕ Close Issue'
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Expanded Comments Thread */}
                    {isExpanded && (
                      <div className="issue-comments-thread">
                        <h4 className="issue-comments-heading">Discussion &amp; Comments</h4>

                        {loadingComments[issue.number] ? (
                          <div className="issue-comments-loading">Loading comments...</div>
                        ) : comments.length === 0 ? (
                          <div className="issue-comments-none">No comments posted yet.</div>
                        ) : (
                          <div className="issue-comments-feed">
                            {comments.map((comment) => {
                              const authorName = comment.author || (comment.user?.login && !comment.user.login.includes('[bot]') ? comment.user.login : (currentUser?.username || currentUser?.login || 'FaazTechSolutions'));
                              const avatarUrl = comment.user?.avatarUrl || comment.user?.avatar_url || `https://github.com/${authorName}.png`;
                              const commentDate = comment.created_at || comment.createdAt || Date.now();
                              const dateStr = new Date(commentDate).toLocaleString();

                              return (
                                <div key={comment.id} className="issue-comment-bubble">
                                  <div className="issue-comment-bubble-header">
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
                                  <div className="issue-comment-bubble-text">{comment.body}</div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Inline Comment Input Box */}
                        <div className="issue-comment-compose">
                          <textarea
                            rows={3}
                            placeholder="Write a comment or response to this issue..."
                            value={newComments[issue.number] || ''}
                            onChange={(e) =>
                              setNewComments(prev => ({ ...prev, [issue.number]: e.target.value }))
                            }
                          />
                          <div className="issue-comment-compose-actions">
                            <button
                              type="button"
                              className="issue-comment-submit-btn"
                              onClick={() => handlePostComment(issue.number)}
                              disabled={postingComment[issue.number] || !(newComments[issue.number] || '').trim()}
                            >
                              {postingComment[issue.number] ? (
                                <>
                                  <span className="doc-btn-spinner" /> Posting...
                                </>
                              ) : (
                                'Post Comment'
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Create New Issue Modal Dialog */}
        {isCreateModalOpen && (
          <div className="doc-issue-modal-overlay" onClick={() => setIsCreateModalOpen(false)}>
            <div
              className="doc-issue-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="doc-issue-modal-header">
                <div className="doc-issue-modal-header-text">
                  <h4>Create New Documentation Issue</h4>
                  <div className="doc-issue-modal-sub">
                    Repository: <code>{AUTH_CONFIG.repoName}</code>
                  </div>
                </div>
                <button
                  type="button"
                  className="doc-issue-modal-close"
                  onClick={() => setIsCreateModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleCreateIssue} className="doc-issue-form">
                <div className="doc-issue-field">
                  <label>Issue Title *</label>
                  <input
                    type="text"
                    placeholder="e.g. Missing refund penalty rate in table, or typo in Chapter 3..."
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="doc-issue-input"
                    required
                  />
                </div>

                <div className="doc-issue-field">
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span>Assignee (Repository Collaborator)</span>
                    {loadingAssignees && (
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 'normal' }}>
                        <span className="doc-btn-spinner doc-btn-spinner--dark" style={{ width: '10px', height: '10px', marginRight: '4px' }} />
                        Loading collaborators...
                      </span>
                    )}
                  </label>
                  <AssigneePicker
                    value={newAssignee}
                    onChange={(login) => setNewAssignee(login)}
                    assignees={assigneesList}
                    loading={loadingAssignees}
                    placeholder="Type or choose a user..."
                  />
                </div>

                <div className="doc-issue-field">
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span>Product Label (Short Code) *</span>
                    <span className={`doc-product-badge doc-product-badge--${newProduct.toLowerCase()}`}>
                      {newProduct}
                    </span>
                  </label>
                  <select
                    value={newProduct}
                    onChange={(e) => {
                      const code = e.target.value;
                      setNewProduct(code);
                      const prod = FTS_PRODUCTS_LIST.find(p => p.code === code);
                      if (prod && prod.defaultDoc) {
                        setNewSelectedDoc(prod.defaultDoc);
                      }
                    }}
                    className="doc-issue-select"
                    required
                  >
                    {FTS_PRODUCTS_LIST.map((prod) => (
                      <option key={prod.code} value={prod.code}>
                        {prod.code} — {prod.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="doc-issue-field">
                  <label>Document Page</label>
                  <select
                    value={newSelectedDoc}
                    onChange={(e) => {
                      const path = e.target.value;
                      setNewSelectedDoc(path);
                      const inferred = getProductCodeFromPath(path);
                      if (inferred) setNewProduct(inferred);
                    }}
                    className="doc-issue-select"
                  >
                    <option value="/docs/hrm">HRM — Suite Overview &amp; Master Catalog</option>
                    <option value="/docs/hrm/employee-records">HRM — Employee Core Records</option>
                    <option value="/docs/hrm/time-attendance">HRM — Time &amp; Attendance</option>
                    <option value="/docs/hrm/leave-absence">HRM — Leave &amp; Absence Management</option>
                    <option value="/docs/hrm/loan-management">HRM — Employee Loan Management</option>
                    <option value="/docs/hrm/saudi-statutory-rules">HRM — Saudi Statutory Rules</option>
                    <option value="/docs/crm/executive-summary">CRM — Executive Summary</option>
                    <option value="/docs/crm/business-models-and-core-architecture">CRM — Core Architecture</option>
                    <option value="/docs/crm/individual-package">CRM — Individual Package (B2C)</option>
                    <option value="/docs/crm/business-manpower-requirement">CRM — Business Manpower (B2B)</option>
                    <option value="/docs/crm/finance-architecture">CRM — Finance Architecture</option>
                    <option value="/docs/maintenance">Maintenance Management Platform</option>
                    <option value="/docs/customer-experience">Experience Management (Helpdesk &amp; Tickets)</option>
                    <option value="/docs/erp">ERP Platform</option>
                    <option value="/docs/e-invoice">E-Invoice / ZATCA</option>
                    <option value="/docs/platform4x">Platform4x Core</option>
                  </select>
                </div>

                <div className="doc-issue-field">
                  <label>Description &amp; Suggested Changes</label>
                  <textarea
                    rows="3"
                    placeholder="Describe the issue, bug, typo, or clarification needed..."
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    className="doc-issue-textarea"
                  />
                </div>

                {createError && (
                  <div className="doc-issue-error">{createError}</div>
                )}

                <div className="doc-issue-modal-footer">
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="doc-issue-cancel-btn"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingNewIssue || !newTitle.trim()}
                    className="doc-issue-submit-btn"
                  >
                    {submittingNewIssue ? (
                      <>
                        <span className="doc-btn-spinner" /> Creating Issue...
                      </>
                    ) : (
                      'Create Issue'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
