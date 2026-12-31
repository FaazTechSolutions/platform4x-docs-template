import React, { useState, useEffect } from 'react';
import { useDoc } from '@docusaurus/plugin-content-docs/client';
import { AUTH_CONFIG } from '../../utils/authConfig';
import AssigneePicker from '../AssigneePicker';
import { getProductCodeFromPath } from '../../utils/productUtils';

export default function DocFeedbackIssues() {
  const { metadata } = useDoc();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [issueType, setIssueType] = useState('Documentation Bug / Typo');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueBody, setIssueBody] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [assigneesList, setAssigneesList] = useState([]);
  const [loadingAssignees, setLoadingAssignees] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Fetch assignees / authorized repository collaborators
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
    if (isModalOpen) {
      fetchAssignees();
    }
  }, [isModalOpen]);

  const docTitle = metadata?.title || 'Documentation Page';
  const docSource = metadata?.source ? metadata.source.replace(/^@site\//, '') : '';
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const repoUrl = AUTH_CONFIG.repoUrl || 'https://github.com/FaazTechSolutions/Platform4x';

  // Generate GitHub pre-filled issue URL
  const issueTemplate = `### Document Details
- **Page Title**: ${docTitle}
- **Document Source**: [${docSource}](${repoUrl}/blob/main/${docSource})
- **URL**: ${currentUrl}

### Feedback / Issue Description
<!-- Please describe the documentation issue, typo, missing detail, or suggestion -->


### Suggested Change (Optional)
<!-- What should this document say or include? -->
`;

  const newIssueUrl = `${repoUrl}/issues/new?title=${encodeURIComponent(
    `[Doc Feedback]: ${docTitle}`
  )}&body=${encodeURIComponent(issueTemplate)}&labels=documentation`;

  const viewIssuesUrl = `${repoUrl}/issues?q=is%3Aissue+${encodeURIComponent(
    docTitle
  )}`;

  // Quick In-App Issue Submission via Node.js Backend API
  const handleSubmitIssue = async (e) => {
    e.preventDefault();
    if (!issueTitle.trim()) {
      setErrorMessage('Please provide an issue title.');
      return;
    }

    setSubmitting(true);
    setErrorMessage('');

    try {
      const storedUser = AUTH_CONFIG.getStoredUser();
      const productCode = getProductCodeFromPath(currentUrl || docSource || (typeof window !== 'undefined' ? window.location.pathname : ''));
      const payload = {
        title: `[Doc Feedback] ${docTitle}: ${issueTitle.trim()}`,
        body: `### Issue Type: ${issueType}\n\n**Document**: [${docTitle}](${currentUrl}) (${docSource})\n**Reported By**: @${
          storedUser?.username || 'anonymous'
        }\n\n### Details\n${issueBody.trim() || 'No additional details provided.'}`,
        labels: ['documentation', issueType.toLowerCase().replace(/[^a-z0-9]/g, '-'), productCode],
        product: productCode,
        documentPath: docSource,
        username: storedUser?.username || 'FaazTechSolutions',
        token: AUTH_CONFIG.getStoredToken() || undefined,
        assignee: selectedAssignee || undefined,
        assignees: selectedAssignee ? [selectedAssignee] : []
      };

      const response = await fetch(`${AUTH_CONFIG.backendUrl}/issues/create`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setSubmitResult(data);
        setIssueTitle('');
        setIssueBody('');
        setSelectedAssignee('');
      } else {
        setErrorMessage(data.error || data.message || 'Failed to submit issue to GitHub repository.');
      }
    } catch (err) {
      setErrorMessage('Network error while connecting to backend service.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="doc-feedback-section">
      <div className="doc-feedback-card">
        <div className="doc-feedback-header">
          <div className="doc-feedback-icon">
            <svg viewBox="0 0 16 16" width="22" height="22" fill="currentColor">
              <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
            </svg>
          </div>
          <div className="doc-feedback-title-block">
            <h3 className="doc-feedback-title">Feedback &amp; GitHub Issues</h3>
            <p className="doc-feedback-desc">
              Have feedback, spotted a typo, or want to suggest updates for <strong>{docTitle}</strong>? Submit an issue directly to the repository.
            </p>
          </div>
        </div>

        <div className="doc-feedback-actions">
          {/* Action 1: Open Pre-filled Issue on GitHub */}
          <a
            href={newIssueUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="doc-feedback-btn doc-feedback-btn-primary"
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
              <path d="M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
              <path d="M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0zM1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0z" />
            </svg>
            <span>New Git Issue for this page</span>
          </a>

          {/* Action 2: Quick In-App Report Modal */}
          <button
            type="button"
            onClick={() => {
              setIsModalOpen(true);
              setSubmitResult(null);
              setErrorMessage('');
            }}
            className="doc-feedback-btn doc-feedback-btn-secondary"
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
              <path d="M14 1a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4.414A2 2 0 0 0 3 11.586l-2 2V2a1 1 0 0 1 1-1h12zM2 0a2 2 0 0 0-2 2v12.793a.5.5 0 0 0 .854.353l2.853-2.853A1 1 0 0 1 4.414 12H14a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2H2z" />
              <path d="M5 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm4 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm4 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z" />
            </svg>
            <span>Quick Report Issue</span>
          </button>

          {/* Action 3: View Open Issues */}
          <a
            href={viewIssuesUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="doc-feedback-btn doc-feedback-btn-link"
          >
            <span>View open issues on GitHub &rarr;</span>
          </a>
        </div>
      </div>

      {/* In-App Quick Issue Modal Dialog */}
      {isModalOpen && (
        <div className="doc-issue-modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div
            className="doc-issue-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="doc-issue-modal-header">
              <div className="doc-issue-modal-header-text">
                <h4>Report Issue: {docTitle}</h4>
                <div className="doc-issue-modal-sub">
                  Repository: <code>{AUTH_CONFIG.repoName}</code>
                </div>
              </div>
              <button
                type="button"
                className="doc-issue-modal-close"
                onClick={() => setIsModalOpen(false)}
              >
                &times;
              </button>
            </div>

            {submitResult ? (
              <div className="doc-issue-success-box">
                <svg viewBox="0 0 16 16" width="36" height="36" fill="#107c10">
                  <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zm-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z" />
                </svg>
                <h5>Issue Filed Successfully!</h5>
                <p>Issue <strong>#{submitResult.issueNumber}</strong> has been created on GitHub.</p>
                <a
                  href={submitResult.issueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="doc-issue-view-link"
                >
                  View Issue #{submitResult.issueNumber} on GitHub &rarr;
                </a>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="doc-issue-modal-done-btn"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitIssue} className="doc-issue-form">
                <div className="doc-issue-field">
                  <label>Issue Type</label>
                  <select
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value)}
                    className="doc-issue-select"
                  >
                    <option value="Documentation Bug / Typo">Documentation Bug / Typo</option>
                    <option value="Content Clarification">Content Clarification Needed</option>
                    <option value="Missing Specification">Missing Specification or Field</option>
                    <option value="Feature / Improvement Request">Feature / Improvement Request</option>
                  </select>
                </div>

                <div className="doc-issue-field">
                  <label>Issue Summary *</label>
                  <input
                    type="text"
                    placeholder="e.g. Missing refund penalty rate in table"
                    value={issueTitle}
                    onChange={(e) => setIssueTitle(e.target.value)}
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
                    value={selectedAssignee}
                    onChange={(login) => setSelectedAssignee(login)}
                    assignees={assigneesList}
                    loading={loadingAssignees}
                    placeholder="Type or choose a user..."
                  />
                </div>

                <div className="doc-issue-field">
                  <label>Description &amp; Context</label>
                  <textarea
                    rows="4"
                    placeholder="Explain what needs to be changed or clarified on this page..."
                    value={issueBody}
                    onChange={(e) => setIssueBody(e.target.value)}
                    className="doc-issue-textarea"
                  />
                </div>

                {errorMessage && (
                  <div className="doc-issue-error">{errorMessage}</div>
                )}

                <div className="doc-issue-modal-footer">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="doc-issue-cancel-btn"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="doc-issue-submit-btn"
                  >
                    {submitting ? 'Submitting to GitHub...' : 'Submit Issue'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
