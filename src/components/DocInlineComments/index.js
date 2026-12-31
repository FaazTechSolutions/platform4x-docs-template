import React, { useState, useEffect, useRef } from 'react';
import { useDoc } from '@docusaurus/plugin-content-docs/client';
import { AUTH_CONFIG } from '../../utils/authConfig';
import { reapplyHighlights, calcPopupPosition, clearAllHighlights } from './useIssueHighlighter';
import IssueHoverCard from './IssueHoverCard';
import AssigneePicker from '../AssigneePicker';
import { getProductCodeFromPath, getProductCodeFromIssue } from '../../utils/productUtils';

function formatIssuePreviewText(text) {
  if (!text) return '';
  if (text.includes('**Proposed Change:**')) {
    const changeMatch = text.match(/\*\*Proposed Change:\*\*[\s\S]*?```(?:markdown)?\n?([\s\S]*?)```/);
    const notesMatch = text.match(/\*\*Feedback Notes:\*\*([\s\S]*)/);
    if (changeMatch && changeMatch[1]) {
      const change = changeMatch[1].trim();
      const notes = notesMatch && notesMatch[1].trim() ? ` • ${notesMatch[1].trim()}` : '';
      return `Suggested Edit: "${change.slice(0, 140)}${change.length > 140 ? '...' : ''}"${notes}`;
    }
  }
  const cleaned = text
    .replace(/^###\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/```[a-z]*\n?/g, '')
    .replace(/^>\s*/gm, '')
    .replace(/\n+/g, ' ')
    .trim();
  return cleaned.length > 160 ? `${cleaned.slice(0, 160)}...` : cleaned;
}

export default function DocInlineComments() {
  const { metadata } = useDoc();
  const docTitle = metadata?.title || 'Documentation';
  const docSource = metadata?.source ? metadata.source.replace(/^@site\//, '') : '';

  // Floating selection popover state
  const [selectedText, setSelectedText] = useState('');
  const [selectionType, setSelectionType] = useState('text'); // 'text' | 'image'
  const [selectionPosition, setSelectionPosition] = useState(null);

  // Hover card state for clicked highlights
  const [hoveredIssue, setHoveredIssue] = useState(null);
  const [issueCardPosition, setIssueCardPosition] = useState(null);
  const hoverCardRef = useRef(null);

  // Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'create'
  const [mode, setMode] = useState('comment'); // 'comment' | 'edit'

  // Issues state
  const [issues, setIssues] = useState([]);
  const [loadingIssues, setLoadingIssues] = useState(false);

  // Create form state
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [suggestedReplacement, setSuggestedReplacement] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [assigneesList, setAssigneesList] = useState([]);
  const [loadingAssignees, setLoadingAssignees] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState('');
  const [formError, setFormError] = useState('');
  const [newlyCreatedIssueId, setNewlyCreatedIssueId] = useState(null);

  // Active expanded issue for commenting or editing in drawer
  const [expandedIssue, setExpandedIssue] = useState(null);
  const [issueComments, setIssueComments] = useState({});
  const [newCommentText, setNewCommentText] = useState('');
  const [editingIssue, setEditingIssue] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');

  // Per-action HTTP loading states
  const [loadingCommentsFor, setLoadingCommentsFor] = useState({});
  const [postingCommentFor, setPostingCommentFor] = useState({});
  const [closingIssueFor, setClosingIssueFor] = useState({});
  const [updatingIssueFor, setUpdatingIssueFor] = useState({});

  // Global HTTP indicator
  const isAnyHttpActive = loadingIssues || submitting || loadingAssignees ||
    Object.values(loadingCommentsFor).some(Boolean) ||
    Object.values(postingCommentFor).some(Boolean) ||
    Object.values(closingIssueFor).some(Boolean) ||
    Object.values(updatingIssueFor).some(Boolean);

  // Issue card collapse/expand state (sideview drawer only)
  const [collapsedCards, setCollapsedCards] = useState({});

  const toggleCardCollapse = (issueNum) => {
    setCollapsedCards(prev => ({
      ...prev,
      [issueNum]: prev[issueNum] !== undefined ? !prev[issueNum] : true
    }));
  };

  const isCardExpanded = (issueNum, index) => {
    if (collapsedCards[issueNum] !== undefined) {
      return !collapsedCards[issueNum];
    }
    if (newlyCreatedIssueId === issueNum || expandedIssue === issueNum || editingIssue === issueNum) {
      return true;
    }
    return index === 0;
  };

  const areAllCardsExpanded = issues.length > 0 && issues.every((i, idx) => isCardExpanded(i.number || i.issueNumber, idx));

  const handleToggleAllCards = () => {
    const shouldExpand = !areAllCardsExpanded;
    const nextState = {};
    issues.forEach(i => {
      const num = i.number || i.issueNumber;
      if (num) nextState[num] = !shouldExpand;
    });
    setCollapsedCards(nextState);
  };

  // Current logged in user profile
  const [currentUser, setCurrentUser] = useState(() => AUTH_CONFIG.getStoredUser());

  useEffect(() => {
    const handleAuthChange = () => {
      setCurrentUser(AUTH_CONFIG.getStoredUser());
    };
    window.addEventListener('crm_auth_change', handleAuthChange);
    return () => window.removeEventListener('crm_auth_change', handleAuthChange);
  }, []);

  // 1. Text & Image Selection and Highlight Click Listeners
  useEffect(() => {
    // Handle Text Selection in Document
    const handleMouseUp = () => {
      if (hoveredIssue) return;

      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) {
        return;
      }

      const text = selection.toString().trim();
      if (text.length >= 2) {
        try {
          const range = selection.getRangeAt(0);
          const rect = range.getBoundingClientRect();
          setSelectedText(text);
          setSelectionType('text');
          setSelectionPosition({
            top: rect.top + window.scrollY - 44,
            left: Math.max(16, rect.left + rect.width / 2 - 80)
          });
        } catch (e) {
          setSelectionPosition(null);
        }
      }
    };

    // Handle Image Click in Document
    const handleImageClick = (e) => {
      const target = e.target;
      if (
        target.tagName === 'IMG' &&
        !target.closest('.issue-hover-card') &&
        !target.closest('.doc-issues-drawer') &&
        !target.closest('.navbar') &&
        !target.closest('.crm-logo-emblem-container')
      ) {
        // If image is already an issue highlight, let clickOnHighlight take priority
        if (target.classList.contains('issue-highlight-image')) return;

        const rect = target.getBoundingClientRect();
        const imgMarkdown = `![${target.alt || 'image'}](${target.src})`;
        setSelectedText(imgMarkdown);
        setSelectionType('image');
        setSelectionPosition({
          top: rect.top + window.scrollY - 44,
          left: Math.max(16, rect.left + rect.width / 2 - 80)
        });
        e.stopPropagation();
      }
    };

    // Handle Click on Highlighted Word or Image
    const handleClickOnHighlight = (e) => {
      const target = e.target;
      const highlightEl =
        target.closest?.('.issue-highlight') ||
        target.closest?.('.issue-highlight-image') ||
        (target.classList?.contains('issue-highlight') || target.classList?.contains('issue-highlight-image') ? target : null);

      if (highlightEl) {
        const issueId = highlightEl.getAttribute('data-issue-id');
        const issueNum = highlightEl.getAttribute('data-issue-number');
        const match = issues.find(i => String(i.id) === String(issueId) || String(i.number) === String(issueNum));
        if (match) {
          const rect = highlightEl.getBoundingClientRect();
          const pos = calcPopupPosition(rect, 360, 240);
          setIssueCardPosition(pos);
          setHoveredIssue(match);
          if (match.number) toggleIssueComments(match.number);
          setSelectionPosition(null);
          e.stopPropagation();
        }
      }
    };

    // Click outside to dismiss popups
    const handleMouseDown = (e) => {
      if (
        e.target.closest('.doc-selection-tooltip') ||
        e.target.closest('.doc-issues-drawer') ||
        e.target.closest('.issue-hover-card')
      ) {
        return;
      }
      setSelectionPosition(null);
      setHoveredIssue(null);
    };

    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('click', handleImageClick);
    document.addEventListener('click', handleClickOnHighlight);
    document.addEventListener('mousedown', handleMouseDown);

    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('click', handleImageClick);
      document.removeEventListener('click', handleClickOnHighlight);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [issues, hoveredIssue]);

  // 2. Load Issues for current doc from Backend API
  const fetchIssues = async () => {
    setLoadingIssues(true);
    try {
      const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/list`, {
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        const allIssues = data.issues || [];
        const pageIssues = allIssues.filter(i =>
          (i.pageUrl && currentUrl.includes(i.pageUrl)) ||
          (i.title && i.title.toLowerCase().includes(docTitle.toLowerCase())) ||
          (i.pageUrl && i.pageUrl.includes(metadata?.slug || ''))
        );
        setIssues(pageIssues.length > 0 ? pageIssues : allIssues);
      }
    } catch (err) {
      console.warn('Could not fetch issues from backend:', err);
    } finally {
      setLoadingIssues(false);
    }
  };

  useEffect(() => {
    fetchIssues();
  }, [docTitle, metadata?.slug]);

  // Fetch assignees / collaborators with access to repository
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
    if (isDrawerOpen || activeTab === 'create') {
      fetchAssignees();
    }
  }, [isDrawerOpen, activeTab]);

  // 3. Re-apply highlights whenever issues or doc changes
  useEffect(() => {
    if (issues.length > 0) {
      const timer = setTimeout(() => {
        reapplyHighlights(issues);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [issues, docTitle]);

  // Open drawer pre-filled with selected text / image
  const handleOpenWithSelection = (actionType = 'comment') => {
    setMode(actionType);
    if (selectionType === 'image') {
      const altMatch = selectedText.match(/!\[(.*?)\]/);
      const alt = altMatch ? altMatch[1] : 'Image';
      setIssueTitle(`Issue on Image: ${alt}`);
    } else if (actionType === 'edit') {
      setSuggestedReplacement(selectedText);
      setIssueTitle(`Suggested Edit: "${selectedText.slice(0, 30)}..."`);
    } else {
      setIssueTitle(`Comment on: "${selectedText.slice(0, 30)}..."`);
    }
    setActiveTab('create');
    setIsDrawerOpen(true);
    setSelectionPosition(null);
  };

  // 4. Create Issue
  const handleCreateIssue = async (e) => {
    e.preventDefault();
    if (!issueTitle.trim()) {
      setFormError('Please enter an issue title.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFormSuccess('');

    try {
      const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
      let bodyContent = issueDescription.trim();
      const isImg = selectionType === 'image';

      if (isImg) {
        bodyContent = `### Image Issue\n**Referenced Image:**\n${selectedText}\n\n**Notes:**\n${bodyContent}`;
      } else if (mode === 'edit' && suggestedReplacement) {
        bodyContent = `### Suggested Edit\n**Original Text:**\n> ${selectedText}\n\n**Proposed Change:**\n\`\`\`\n${suggestedReplacement}\n\`\`\`\n\n**Notes:**\n${bodyContent}`;
      }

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

      const productCode = getProductCodeFromPath(currentUrl || (typeof window !== 'undefined' ? window.location.pathname : ''));

      const payload = {
        title: `[${isImg ? 'Doc Image' : mode === 'edit' ? 'Doc Edit' : 'Doc Feedback'}] ${docTitle}: ${issueTitle.trim()}`,
        body: bodyContent,
        author,
        actionBy: author,
        product: productCode,
        token: userToken || undefined,
        assignee: selectedAssignee || undefined,
        assignees: selectedAssignee ? [selectedAssignee] : [],
        selectedText: selectedText || undefined,
        pageUrl: currentUrl,
        labels: ['documentation', isImg ? 'image' : mode === 'edit' ? 'suggested-edit' : 'feedback', productCode]
      };

      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/create`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const newNum = data.number || Date.now();
        // Optimistically create the issue object so it appears instantly in the list
        const newIssueObj = {
          id: data.id || ('new-' + newNum),
          number: newNum,
          issueNumber: newNum,
          title: payload.title,
          body: bodyContent,
          state: 'open',
          product: productCode,
          labels: payload.labels,
          author,
          actionBy: author,
          assignee: selectedAssignee ? { login: selectedAssignee, avatar_url: `https://github.com/${selectedAssignee}.png` } : null,
          assignees: selectedAssignee ? [{ login: selectedAssignee, avatar_url: `https://github.com/${selectedAssignee}.png` }] : [],
          selectedText: selectedText || '',
          pageUrl: currentUrl,
          user: {
            login: author,
            avatar_url: currentUser?.avatarUrl || `https://github.com/${author}.png`
          },
          created_at: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          comments: 0
        };

        // Prepend new issue immediately to the issues list
        setIssues(prev => [newIssueObj, ...prev.filter(i => (i.number || i.issueNumber) !== newNum)]);
        setNewlyCreatedIssueId(newNum);

        // Reset create form
        setIssueTitle('');
        setIssueDescription('');
        setSuggestedReplacement('');
        setSelectedAssignee('');
        setSelectedText('');
        setFormSuccess(`Issue #${newNum} created successfully on GitHub!`);

        // Switch immediately to list tab so user sees their new issue instantly
        setActiveTab('list');

        // Clear pulse animation after 4s
        setTimeout(() => setNewlyCreatedIssueId(null), 4000);

        // Fetch fresh issues in background once GitHub index updates
        setTimeout(() => {
          fetchIssues();
        }, 1500);
      } else {
        const rawErr = data.error || data.message || 'Failed to create issue.';
        if (rawErr.includes('172.68') || rawErr.toLowerCase().includes('rate limit') || rawErr.toLowerCase().includes('authenticated requests')) {
          setFormError('API rate limit exceeded on Cloudflare edge (172.68.146.184). Please sign in with GitHub using the top navigation bar, or configure GITHUB_TOKEN in Cloudflare Pages dashboard environment variables.');
        } else {
          setFormError(rawErr);
        }
      }
    } catch (err) {
      setFormError('Network error connecting to issue service.');
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Fetch Comments for an issue
  const fetchComments = async (issueNumber) => {
    setLoadingCommentsFor(prev => ({ ...prev, [issueNumber]: true }));
    try {
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/comment?number=${issueNumber}`, {
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        const comments = data.comments || [];
        setIssueComments(prev => ({ ...prev, [issueNumber]: comments }));
        return comments;
      }
    } catch (e) {
      console.warn('Could not load comments for issue:', e);
    } finally {
      setLoadingCommentsFor(prev => ({ ...prev, [issueNumber]: false }));
    }
    return [];
  };

  // Toggle comments accordion
  const toggleIssueComments = async (issueNumber) => {
    if (expandedIssue === issueNumber) {
      setExpandedIssue(null);
      return;
    }
    setExpandedIssue(issueNumber);
    await fetchComments(issueNumber);
  };

  // 6. Post a Comment with instant optimistic refresh
  const handlePostComment = async (issueNumber) => {
    const text = newCommentText.trim();
    if (!text) return;

    setPostingCommentFor(prev => ({ ...prev, [issueNumber]: true }));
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

    // Optimistically create comment to show immediately without wait
    const optimisticComment = {
      id: 'optimistic-' + Date.now(),
      body: text,
      author,
      actionBy: author,
      user: {
        login: author,
        avatarUrl: currentUser?.avatarUrl || `https://github.com/${author}.png`
      },
      created_at: nowIso,
      createdAt: nowIso
    };

    // Keep thread open and immediately show the new comment
    setExpandedIssue(issueNumber);
    setIssueComments(prev => ({
      ...prev,
      [issueNumber]: [...(prev[issueNumber] || []), optimisticComment]
    }));

    // Update comments count on the issue in list
    setIssues(prevIssues => prevIssues.map(i => {
      const num = i.number || i.issueNumber;
      if (num === issueNumber) {
        return { ...i, comments: (i.comments || 0) + 1 };
      }
      return i;
    }));

    setNewCommentText('');

    try {
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/comment`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          number: issueNumber,
          issueNumber: issueNumber,
          issue_number: issueNumber,
          author,
          token: userToken || AUTH_CONFIG.getStoredToken() || undefined,
          actionBy: author,
          comment: text
        })
      });

      if (res.ok) {
        // Refresh with real GitHub data immediately
        await fetchComments(issueNumber);
      } else {
        alert('Failed to post comment to GitHub.');
        await fetchComments(issueNumber);
      }
    } catch (e) {
      alert('Network error posting comment.');
      await fetchComments(issueNumber);
    } finally {
      setPostingCommentFor(prev => ({ ...prev, [issueNumber]: false }));
    }
  };

  // 7. Direct Handlers for IssueHoverCard
  const handleUpdateIssueDirect = async (issueNumber, title, body) => {
    try {
      const author = currentUser?.username || currentUser?.login || 'FaazTechSolutions';
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/update`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          number: issueNumber,
          issueNumber: issueNumber,
          issue_number: issueNumber,
          author,
          token: AUTH_CONFIG.getStoredToken() || undefined,
          actionBy: author,
          title,
          body
        })
      });
      if (res.ok) {
        setHoveredIssue(prev => prev ? { ...prev, title, description: body, body, author, actionBy: author } : null);
        setIssues(prev => prev.map(i => {
          const num = i.number || i.issueNumber;
          return num === issueNumber ? { ...i, title, body } : i;
        }));
        fetchIssues();
        return true;
      }
    } catch (e) {
      console.error('Update issue error:', e);
    }
    return false;
  };

  const handlePostCommentDirect = async (issueNumber, comment) => {
    try {
      const author = currentUser?.username || currentUser?.login || 'FaazTechSolutions';
      const nowIso = new Date().toISOString();
      const optimistic = {
        id: 'optimistic-' + Date.now(),
        body: comment,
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
        [issueNumber]: [...(prev[issueNumber] || []), optimistic]
      }));

      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/comment`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          number: issueNumber,
          issueNumber: issueNumber,
          issue_number: issueNumber,
          author,
          token: AUTH_CONFIG.getStoredToken() || undefined,
          actionBy: author,
          comment
        })
      });
      if (res.ok) {
        await fetchComments(issueNumber);
        return true;
      }
    } catch (e) {
      console.error('Post comment error:', e);
    }
    return false;
  };

  const handleCloseIssueDirect = async (issueNumber) => {
    try {
      const author = currentUser?.username || currentUser?.login || 'FaazTechSolutions';
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/close`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          number: issueNumber,
          issueNumber: issueNumber,
          issue_number: issueNumber,
          token: AUTH_CONFIG.getStoredToken() || undefined,
          closedBy: author,
          author,
          actionBy: author
        })
      });
      if (res.ok) {
        setIssues(prev => prev.map(i => {
          const num = i.number || i.issueNumber;
          return num === issueNumber ? { ...i, state: 'closed' } : i;
        }));
        fetchIssues();
        return true;
      }
    } catch (e) {
      console.error('Close issue error:', e);
    }
    return false;
  };

  // 8. Update Issue from Drawer
  const handleUpdateIssue = async (issueNumber) => {
    if (!editTitle.trim()) return;
    setUpdatingIssueFor(prev => ({ ...prev, [issueNumber]: true }));
    try {
      const author = currentUser?.username || currentUser?.login || 'FaazTechSolutions';
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/update`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          number: issueNumber,
          issueNumber: issueNumber,
          issue_number: issueNumber,
          author,
          actionBy: author,
          title: editTitle,
          body: editBody
        })
      });
      if (res.ok) {
        setIssues(prev => prev.map(i => {
          const num = i.number || i.issueNumber;
          return num === issueNumber ? { ...i, title: editTitle, body: editBody } : i;
        }));
        setEditingIssue(null);
        await fetchIssues();
      }
    } catch (e) {
      alert('Failed to update issue.');
    } finally {
      setUpdatingIssueFor(prev => ({ ...prev, [issueNumber]: false }));
    }
  };

  // 9. Close / Delete Issue from Drawer
  const handleCloseIssue = async (issueNumber) => {
    setClosingIssueFor(prev => ({ ...prev, [issueNumber]: true }));
    try {
      const author = currentUser?.username || currentUser?.login || 'FaazTechSolutions';
      const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/close`, {
        method: 'POST',
        headers: AUTH_CONFIG.getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          number: issueNumber,
          issueNumber: issueNumber,
          issue_number: issueNumber,
          closedBy: author,
          author,
          actionBy: author
        })
      });
      if (res.ok) {
        setIssues(prev => prev.map(i => {
          const num = i.number || i.issueNumber;
          return num === issueNumber ? { ...i, state: 'closed' } : i;
        }));
        await fetchIssues();
      }
    } catch (e) {
      alert('Failed to close issue.');
    } finally {
      setClosingIssueFor(prev => ({ ...prev, [issueNumber]: false }));
    }
  };

  const openIssues = issues.filter(i => i.state === 'open');
  const closedIssues = issues.filter(i => i.state === 'closed');

  return (
    <>
      {/* Floating Selection Tooltip */}
      {selectionPosition && (
        <div
          className="doc-selection-tooltip"
          style={{ top: `${selectionPosition.top}px`, left: `${selectionPosition.left}px` }}
        >
          {selectionType === 'image' ? (
            <button
              type="button"
              className="doc-selection-btn"
              onClick={() => handleOpenWithSelection('comment')}
              title="Report an issue or typo on this image"
            >
              <span>📷 Image Feedback</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="doc-selection-btn"
                onClick={() => handleOpenWithSelection('comment')}
                title="Leave a comment on highlighted text"
              >
                <span>💬 Comment</span>
              </button>
              <div className="doc-selection-divider" />
              <button
                type="button"
                className="doc-selection-btn doc-selection-btn-edit"
                onClick={() => handleOpenWithSelection('edit')}
                title="Suggest an edit for highlighted text"
              >
                <span>✏️ Suggest Edit</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Floating Issue Card for Clicked Highlighted Word or Image */}
      {hoveredIssue && issueCardPosition && (
        <IssueHoverCard
          issue={hoveredIssue}
          position={issueCardPosition}
          cardRef={hoverCardRef}
          onClose={() => setHoveredIssue(null)}
          onUpdateIssue={handleUpdateIssueDirect}
          onCommentIssue={handlePostCommentDirect}
          onCloseIssue={handleCloseIssueDirect}
          comments={issueComments[hoveredIssue.number || hoveredIssue.issueNumber] || []}
          onLoadComments={(num) => toggleIssueComments(num)}
          currentUser={currentUser}
        />
      )}

      {/* Floating Drawer Trigger Button (Bottom Right) */}
      <button
        type="button"
        className="doc-issues-float-trigger"
        onClick={() => {
          setIsDrawerOpen(!isDrawerOpen);
          if (!isDrawerOpen) fetchIssues();
        }}
        title="Document Comments & Issues"
      >
        <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor">
          <path d="M14 1a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4.414A2 2 0 0 0 3 11.586l-2 2V2a1 1 0 0 1 1-1h12zM2 0a2 2 0 0 0-2 2v12.793a.5.5 0 0 0 .854.353l2.853-2.853A1 1 0 0 1 4.414 12H14a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2H2z" />
        </svg>
        <span>Issues &amp; Comments ({openIssues.length})</span>
      </button>

      {/* Slide-Over Comments & Issues Drawer */}
      {isDrawerOpen && (
        <div className="doc-issues-drawer-backdrop" onClick={() => setIsDrawerOpen(false)}>
          <div className="doc-issues-drawer" onClick={(e) => e.stopPropagation()}>
            {/* Drawer Header */}
            <div className="doc-issues-drawer-header">
              {isAnyHttpActive && <div className="doc-drawer-loader-bar" />}
              <div className="doc-issues-drawer-title-box">
                <h3>Document Feedback &amp; Issues</h3>
                <span className="doc-issues-doc-name">{docTitle}</span>
              </div>
              <button
                type="button"
                className="doc-issues-drawer-close"
                onClick={() => setIsDrawerOpen(false)}
                title="Close drawer"
                aria-label="Close drawer"
              >
                <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
                  <path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" />
                </svg>
              </button>
            </div>

            {/* Tabs: Issues List vs. Create New */}
            <div className="doc-issues-drawer-tabs">
              <button
                type="button"
                className={`doc-issues-tab ${activeTab === 'list' ? 'active' : ''}`}
                onClick={() => setActiveTab('list')}
              >
                Issues ({openIssues.length})
              </button>
              <button
                type="button"
                className={`doc-issues-tab ${activeTab === 'create' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('create');
                  setFormSuccess('');
                  setFormError('');
                }}
              >
                + New Issue / Edit
              </button>
            </div>

            {/* Drawer Body */}
            <div className="doc-issues-drawer-body">
              {/* TAB 1: Issues List */}
              {activeTab === 'list' && (
                <div className="doc-issues-list-container">
                  {loadingIssues ? (
                    <div className="doc-issues-loading">Loading issues from repository...</div>
                  ) : issues.length === 0 ? (
                    <div className="doc-issues-empty">
                      <div className="doc-issues-empty-icon">📝</div>
                      <h4>No open issues for this document</h4>
                      <p>Select any text or image in this doc to suggest an edit or leave a comment.</p>
                      <button
                        type="button"
                        className="doc-issues-create-btn-sm"
                        onClick={() => setActiveTab('create')}
                      >
                        + Create First Issue
                      </button>
                    </div>
                  ) : (
                    <div className="doc-issues-items">
                      {/* Sideview Drawer Issues Toolbar with Expand/Collapse All */}
                      <div className="doc-issues-toolbar-row">
                        <span className="doc-issues-toolbar-count">
                          {issues.length} {issues.length === 1 ? 'Issue' : 'Issues'} for this Document
                        </span>
                        {issues.length > 1 && (
                          <button
                            type="button"
                            className="doc-issues-toolbar-toggle-all"
                            onClick={handleToggleAllCards}
                            title={areAllCardsExpanded ? 'Collapse all issue cards' : 'Expand all issue cards'}
                          >
                            <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
                              <path fillRule="evenodd" d={areAllCardsExpanded
                                ? "M1.5 8a.75.75 0 0 1 .75-.75h11.5a.75.75 0 0 1 0 1.5H2.25A.75.75 0 0 1 1.5 8z"
                                : "M8 1.75a.75.75 0 0 1 .75.75v5.5h5.5a.75.75 0 0 1 0 1.5h-5.5v5.5a.75.75 0 0 1-1.5 0v-5.5h-5.5a.75.75 0 0 1 0-1.5h5.5v-5.5A.75.75 0 0 1 8 1.75z"
                              } />
                            </svg>
                            <span>{areAllCardsExpanded ? 'Collapse All' : 'Expand All'}</span>
                          </button>
                        )}
                      </div>

                      {issues.map((issue, issueIndex) => {
                        const issueNum = issue.number || issue.issueNumber;
                        const issueAuthor = issue.author || issue.actionBy || (issue.user?.login && !issue.user.login.includes('[bot]') ? issue.user.login : (currentUser?.username || currentUser?.login || 'FaazTechSolutions'));
                        const isNewlyCreated = newlyCreatedIssueId === issueNum;
                        const isExpanded = isCardExpanded(issueNum, issueIndex);
                        const commentsList = issueComments[issueNum] || [];
                        const commentsCount = commentsList.length > 0 ? commentsList.length : (issue.comments || 0);

                        return (
                          <div
                            key={issue.id || issueNum}
                            className={`doc-issue-card ${isNewlyCreated ? 'doc-issue-card--new' : ''} ${isExpanded ? 'doc-issue-card--expanded' : 'doc-issue-card--collapsed'}`}
                          >
                            {/* Card Header (clickable to toggle collapse/expand) */}
                            <div
                              className="doc-issue-card-header clickable"
                              onClick={() => toggleCardCollapse(issueNum)}
                              title={isExpanded ? 'Click to collapse issue card' : 'Click to expand issue card'}
                            >
                              {issueNum ? <span className="doc-issue-number">#{issueNum}</span> : null}
                              <span className={`doc-issue-badge ${issue.state === 'open' ? 'badge-open' : 'badge-closed'}`}>
                                {issue.state === 'open' ? '● Open' : '✓ Closed'}
                              </span>
                              {(() => {
                                const prodCode = issue.product || getProductCodeFromIssue(issue);
                                return prodCode ? (
                                  <span className={`doc-product-badge doc-product-badge--${prodCode.toLowerCase()}`}>
                                    {prodCode}
                                  </span>
                                ) : null;
                              })()}
                              {/* Assignee Badge if assigned */}
                              {issue.assignee && (
                                <span className="doc-issue-assignee-chip" style={{ marginRight: 'auto' }}>
                                  <img
                                    src={`https://github.com/${issue.assignee.login || issue.assignee}.png`}
                                    alt={issue.assignee.login || issue.assignee}
                                    style={{ width: '14px', height: '14px', borderRadius: '50%' }}
                                    onError={(e) => { e.currentTarget.src = 'https://github.com/FaazTechSolutions.png'; }}
                                  />
                                  <span> <strong>@{issue.assignee.login || issue.assignee}</strong></span>
                                </span>
                              )}
                              <a
                                href={issue.issueUrl || issue.url || `${AUTH_CONFIG.repoUrl}/issues/${issueNum}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="doc-issue-gh-link"
                                title="Open on GitHub"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                                  <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
                                </svg>
                                <span>GitHub &rarr;</span>
                              </a>

                              {/* Collapse / Expand Toggle Button */}
                              <button
                                type="button"
                                className="doc-issue-collapse-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCardCollapse(issueNum);
                                }}
                                title={isExpanded ? 'Collapse issue details' : 'Expand issue details'}
                                aria-label={isExpanded ? 'Collapse issue details' : 'Expand issue details'}
                              >
                                <svg
                                  viewBox="0 0 16 16"
                                  width="12"
                                  height="12"
                                  fill="currentColor"
                                  className={`doc-collapse-chevron ${isExpanded ? 'rotated' : ''}`}
                                >
                                  <path fillRule="evenodd" d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L8.53 10.53a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06Z" />
                                </svg>

                              </button>
                            </div>

                            {/* Card Title Row (clickable to toggle) */}
                            <div
                              className="doc-issue-title-row clickable"
                              onClick={() => toggleCardCollapse(issueNum)}
                            >
                              <h4 className="doc-issue-title">{issue.title}</h4>
                              {!isExpanded && (
                                <div className="doc-issue-collapsed-meta">
                                  {commentsCount > 0 && (
                                    <span className="doc-collapsed-badge">💬 {commentsCount}</span>
                                  )}
                                  {issue.selectedText && (
                                    <span className="doc-collapsed-badge">📝 Quote</span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Collapsible Card Details */}
                            {isExpanded && (
                              <div className="doc-issue-card-details">
                                {issue.body && (
                                  <div className="doc-issue-body-preview">
                                    {formatIssuePreviewText(issue.body)}
                                  </div>
                                )}

                                {issue.selectedText && (
                                  <div className="doc-issue-context-preview">
                                    <span className="doc-issue-context-label">Referenced Context:</span>
                                    <blockquote className="doc-issue-quote">
                                      "{issue.selectedText.slice(0, 120)}"
                                    </blockquote>
                                  </div>
                                )}

                                {/* Action Buttons */}
                                <div className="doc-issue-actions">
                                  <button
                                    type="button"
                                    className="doc-issue-action-btn"
                                    onClick={() => toggleIssueComments(issueNum)}
                                    disabled={loadingCommentsFor[issueNum]}
                                  >
                                    {loadingCommentsFor[issueNum] ? (
                                      <>
                                        <span className="doc-btn-spinner doc-btn-spinner--dark" /> Loading...
                                      </>
                                    ) : (
                                      `💬 Comments (${commentsCount})`
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    className="doc-issue-action-btn"
                                    onClick={() => {
                                      setEditingIssue(issueNum);
                                      setEditTitle(issue.title);
                                      setEditBody(issue.body || '');
                                    }}
                                  >
                                    ✏️ Edit
                                  </button>

                                  {issue.state === 'open' && (
                                    <button
                                      type="button"
                                      className="doc-issue-action-btn doc-issue-action-close"
                                      onClick={() => handleCloseIssue(issueNum)}
                                      disabled={closingIssueFor[issueNum]}
                                    >
                                      {closingIssueFor[issueNum] ? (
                                        <>
                                          <span className="doc-btn-spinner doc-btn-spinner--dark" /> Closing...
                                        </>
                                      ) : (
                                        '✕ Close Issue'
                                      )}
                                    </button>
                                  )}
                                </div>

                                {/* Expanded Comments Thread */}
                                {expandedIssue === issueNum && (
                                  <div className="doc-issue-comments-thread">
                                    <div className="doc-comments-list">
                                      {(issueComments[issueNum] || []).length === 0 ? (
                                        <div className="doc-comments-empty">
                                          {loadingCommentsFor[issueNum] ? 'Loading comments...' : 'No comments yet.'}
                                        </div>
                                      ) : (
                                        (issueComments[issueNum] || []).map((comment) => {
                                          const authorName = comment.author || (comment.user?.login && !comment.user.login.includes('[bot]') ? comment.user.login : (currentUser?.username || currentUser?.login || 'FaazTechSolutions'));
                                          const avatarUrl = comment.user?.avatarUrl || comment.user?.avatar_url || `https://github.com/${authorName}.png`;
                                          const commentDate = comment.created_at || comment.createdAt || Date.now();
                                          const dateStr = new Date(commentDate).toLocaleDateString();

                                          return (
                                            <div key={comment.id} className="doc-comment-bubble">
                                              <div className="doc-comment-meta">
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
                                              <div className="doc-comment-text">{comment.body}</div>
                                            </div>
                                          );
                                        })
                                      )}
                                    </div>

                                    <div className="doc-comment-input-box">
                                      <textarea
                                        placeholder="Write a comment..."
                                        value={newCommentText}
                                        onChange={(e) => setNewCommentText(e.target.value)}
                                        rows={2}
                                      />
                                      <button
                                        type="button"
                                        className="doc-comment-send-btn"
                                        onClick={() => handlePostComment(issueNum)}
                                        disabled={postingCommentFor[issueNum] || !newCommentText.trim()}
                                      >
                                        {postingCommentFor[issueNum] ? (
                                          <>
                                            <span className="doc-btn-spinner" /> Posting...
                                          </>
                                        ) : (
                                          'Post Comment'
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Expanded Edit Form */}
                                {editingIssue === issueNum && (
                                  <div className="doc-issue-edit-box">
                                    <input
                                      type="text"
                                      value={editTitle}
                                      onChange={(e) => setEditTitle(e.target.value)}
                                      placeholder="Issue title"
                                    />
                                    <textarea
                                      value={editBody}
                                      onChange={(e) => setEditBody(e.target.value)}
                                      rows={3}
                                      placeholder="Issue description"
                                    />
                                    <div className="doc-edit-btn-row">
                                      <button
                                        type="button"
                                        className="doc-edit-save-btn"
                                        onClick={() => handleUpdateIssue(issueNum)}
                                        disabled={updatingIssueFor[issueNum] || !editTitle.trim()}
                                      >
                                        {updatingIssueFor[issueNum] ? (
                                          <>
                                            <span className="doc-btn-spinner" /> Saving...
                                          </>
                                        ) : (
                                          'Save Updates'
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        className="doc-edit-cancel-btn"
                                        onClick={() => setEditingIssue(null)}
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Create New Issue / Suggested Edit */}
              {activeTab === 'create' && (
                <form onSubmit={handleCreateIssue} className="doc-issues-create-form">
                  {/* Selected Context Preview */}
                  {selectedText && (
                    <div className="doc-create-selected-preview">
                      <div className="doc-create-preview-header">
                        <span>{selectionType === 'image' ? 'Referenced Image:' : 'Selected Document Text:'}</span>
                        <button
                          type="button"
                          className="doc-create-clear-selection"
                          onClick={() => {
                            setSelectedText('');
                            setSuggestedReplacement('');
                          }}
                        >
                          Clear
                        </button>
                      </div>
                      <blockquote className="doc-create-quote">"{selectedText}"</blockquote>
                    </div>
                  )}

                  {/* Mode Selector (Comment vs Edit) */}
                  <div className="doc-create-mode-selector">
                    <button
                      type="button"
                      className={`doc-mode-pill ${mode === 'comment' ? 'active' : ''}`}
                      onClick={() => setMode('comment')}
                    >
                      💬 Comment / Issue
                    </button>
                    <button
                      type="button"
                      className={`doc-mode-pill ${mode === 'edit' ? 'active' : ''}`}
                      onClick={() => {
                        setMode('edit');
                        if (!suggestedReplacement && selectedText) {
                          setSuggestedReplacement(selectedText);
                        }
                      }}
                    >
                      ✏️ Suggest Edit
                    </button>
                  </div>

                  {/* Title Field */}
                  <div className="doc-create-field">
                    <label>Issue Title *</label>
                    <input
                      type="text"
                      placeholder="e.g. Typo in Section 2, or Clarification Needed..."
                      value={issueTitle}
                      onChange={(e) => setIssueTitle(e.target.value)}
                      required
                    />
                  </div>

                  {/* Assignee Dropdown Field */}
                  <div className="doc-create-field">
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

                  {/* Suggested Replacement (in Edit Mode) */}
                  {mode === 'edit' && (
                    <div className="doc-create-field">
                      <label>Proposed Replacement Text</label>
                      <textarea
                        rows={3}
                        placeholder="Type the corrected text..."
                        value={suggestedReplacement}
                        onChange={(e) => setSuggestedReplacement(e.target.value)}
                      />
                    </div>
                  )}

                  {/* Description Field */}
                  <div className="doc-create-field">
                    <label>Description / Feedback Notes</label>
                    <textarea
                      rows={4}
                      placeholder="Explain why this change is suggested or describe the issue..."
                      value={issueDescription}
                      onChange={(e) => setIssueDescription(e.target.value)}
                    />
                  </div>

                  {formSuccess && (
                    <div className="doc-create-alert-success">✓ {formSuccess}</div>
                  )}
                  {formError && (
                    <div className="doc-create-alert-error">
                      <div>⚠ {formError}</div>
                      {(!AUTH_CONFIG.getStoredUser() || formError.includes('172.68') || formError.toLowerCase().includes('sign in')) && (
                        <div style={{ marginTop: '10px' }}>
                          <a
                            href={AUTH_CONFIG.getGitHubAuthUrl(typeof window !== 'undefined' ? window.location.pathname : '/')}
                            className="doc-create-signin-action-btn"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '6px 14px',
                              background: '#238636',
                              color: '#ffffff',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: 600,
                              textDecoration: 'none'
                            }}
                          >
                            Sign in with GitHub &rarr;
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {!AUTH_CONFIG.getStoredUser() && !formError && (
                    <div style={{
                      padding: '8px 12px',
                      background: 'rgba(56, 139, 253, 0.1)',
                      border: '1px solid rgba(56, 139, 253, 0.25)',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: 'var(--ifm-color-content)',
                      marginBottom: '12px'
                    }}>
                      💡 <strong>Collaborator Tip:</strong> If submitting issues to repository, please <a href={AUTH_CONFIG.getGitHubAuthUrl(typeof window !== 'undefined' ? window.location.pathname : '/')} style={{ color: '#58a6ff', fontWeight: 600 }}>sign in with GitHub</a> to authenticate requests.
                    </div>
                  )}

                  <div className="doc-create-submit-row">
                    <button
                      type="submit"
                      className="doc-create-submit-btn"
                      disabled={submitting || !issueTitle.trim()}
                    >
                      {submitting ? (
                        <>
                          <span className="doc-btn-spinner" /> Creating Issue on GitHub...
                        </>
                      ) : (
                        '🚀 Submit to Repository'
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
