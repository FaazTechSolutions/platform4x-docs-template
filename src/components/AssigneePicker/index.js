import React, { useState, useEffect, useRef } from 'react';
import { AUTH_CONFIG } from '../../utils/authConfig';

/**
 * Searchable Assignee Picker Dropdown with Profile Picture & Real Display Name
 * Matches GitHub's native Issue Assignees dropdown UI
 * 
 * Props:
 * - value: string (selected username e.g. "hyderfts")
 * - onChange: function(newUsername, userObject)
 * - assignees: array (optional list of pre-fetched users)
 * - loading: boolean (optional loading indicator)
 * - placeholder: string
 * - label: string
 */
export default function AssigneePicker({
  value,
  onChange,
  assignees: externalAssignees,
  loading: externalLoading,
  placeholder = 'Select an assignee...',
  label = 'Assignee'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [internalAssignees, setInternalAssignees] = useState([]);
  const [internalLoading, setInternalLoading] = useState(false);
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  // If assignees are not passed externally, fetch them automatically
  useEffect(() => {
    if (externalAssignees && externalAssignees.length > 0) return;
    
    let isMounted = true;
    const loadAssignees = async () => {
      setInternalLoading(true);
      try {
        const res = await fetch(`${AUTH_CONFIG.backendUrl}/issues/assignees`, {
          headers: AUTH_CONFIG.getAuthHeaders(),
          credentials: 'include'
        });
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setInternalAssignees(data.assignees || data.users || []);
          }
        }
      } catch (err) {
        console.warn('AssigneePicker: could not load assignees:', err);
      } finally {
        if (isMounted) setInternalLoading(false);
      }
    };

    loadAssignees();
    return () => { isMounted = false; };
  }, [externalAssignees]);

  const assignees = (externalAssignees && externalAssignees.length > 0)
    ? externalAssignees
    : internalAssignees;

  const isLoading = externalLoading ?? internalLoading;

  // Close dropdown on outside click or Esc
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('keydown', handleKeyDown);
      // Auto-focus search input when opened
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Selected user object
  const selectedUser = assignees.find(
    (u) => (u.login || u.username)?.toLowerCase() === (value || '')?.toLowerCase()
  );

  // Filter assignees by username or name
  const filteredUsers = assignees.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const loginMatch = (u.login || u.username || '').toLowerCase().includes(q);
    const nameMatch = (u.name || '').toLowerCase().includes(q);
    return loginMatch || nameMatch;
  });

  const handleSelect = (user) => {
    const login = user?.login || user?.username;
    if (value && value.toLowerCase() === login?.toLowerCase()) {
      // Toggle off / unassign
      onChange('', null);
    } else {
      onChange(login, user);
    }
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange('', null);
  };

  return (
    <div className="gh-assignee-picker-container" ref={containerRef}>
      {/* Trigger Button / Box */}
      <div
        className={`gh-assignee-trigger ${isOpen ? 'active' : ''} ${selectedUser ? 'has-value' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        role="button"
        tabIndex={0}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="gh-assignee-trigger-left">
          {selectedUser ? (
            <div className="gh-assignee-selected-pill">
              <img
                src={selectedUser.avatarUrl || selectedUser.avatar_url || `https://github.com/${selectedUser.login}.png`}
                alt={selectedUser.login}
                className="gh-assignee-avatar-sm"
                onError={(e) => { e.currentTarget.src = 'https://github.com/FaazTechSolutions.png'; }}
              />
              <span className="gh-assignee-name-bold">{selectedUser.login}</span>
              {selectedUser.name && selectedUser.name !== selectedUser.login && (
                <span className="gh-assignee-fullname">({selectedUser.name})</span>
              )}
            </div>
          ) : (
            <div className="gh-assignee-placeholder">
              <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" style={{ opacity: 0.6 }}>
                <path d="M10.561 8.073a6.005 6.005 0 0 1 3.432 5.142.75.75 0 1 1-1.498.07 4.5 4.5 0 0 0-8.99 0 .75.75 0 0 1-1.498-.07 6.004 6.004 0 0 1 3.431-5.142 3.999 3.999 0 1 1 5.123 0ZM10.5 5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z" />
              </svg>
              <span>{placeholder}</span>
            </div>
          )}
        </div>

        <div className="gh-assignee-trigger-right">
          {selectedUser && (
            <button
              type="button"
              className="gh-assignee-clear-btn"
              onClick={handleClear}
              title="Clear assignee"
              aria-label="Clear assignee"
            >
              &times;
            </button>
          )}
          <span className="gh-assignee-chevron">
            <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
              <path fillRule="evenodd" d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L8.53 10.53a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06Z" />
            </svg>
          </span>
        </div>
      </div>

      {/* Popover / Searchable Dropdown */}
      {isOpen && (
        <div className="gh-assignee-popover" role="listbox">
          {/* Header */}
          <div className="gh-assignee-popover-header">
            <span>Select assignees</span>
            <button
              type="button"
              className="gh-assignee-popover-close"
              onClick={() => {
                setIsOpen(false);
                setSearchQuery('');
              }}
              aria-label="Close"
            >
              &times;
            </button>
          </div>

          {/* Search Box */}
          <div className="gh-assignee-search-row">
            <div className="gh-assignee-search-input-wrap">
              <svg className="gh-assignee-search-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
                <path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                className="gh-assignee-search-input"
                placeholder="Type or choose a user"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="gh-assignee-search-clear"
                  onClick={() => setSearchQuery('')}
                >
                  &times;
                </button>
              )}
            </div>
          </div>

          {/* Users List */}
          <div className="gh-assignee-list">
            {isLoading ? (
              <div className="gh-assignee-empty">
                <span className="doc-btn-spinner doc-btn-spinner--dark" style={{ width: '12px', height: '12px' }} />
                Loading repository collaborators...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="gh-assignee-empty">
                No collaborators match "<strong>{searchQuery}</strong>"
              </div>
            ) : (
              filteredUsers.map((user) => {
                const login = user.login || user.username;
                const isSelected = value && value.toLowerCase() === login.toLowerCase();
                const displayName = user.name && user.name !== login ? user.name : null;
                const avatar = user.avatarUrl || user.avatar_url || `https://github.com/${login}.png`;

                return (
                  <div
                    key={login}
                    className={`gh-assignee-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelect(user)}
                    role="option"
                    aria-selected={isSelected}
                  >
                    {/* Active blue left accent bar indicator */}
                    <div className="gh-assignee-indicator" />

                    {/* Checkbox */}
                    <div className={`gh-assignee-checkbox ${isSelected ? 'checked' : ''}`}>
                      {isSelected && (
                        <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
                          <path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z" />
                        </svg>
                      )}
                    </div>

                    {/* Profile Picture */}
                    <img
                      src={avatar}
                      alt={login}
                      className="gh-assignee-avatar"
                      onError={(e) => { e.currentTarget.src = 'https://github.com/FaazTechSolutions.png'; }}
                    />

                    {/* User info: bold username + display name */}
                    <div className="gh-assignee-info">
                      <span className="gh-assignee-login">{login}</span>
                      {displayName && <span className="gh-assignee-realname">{displayName}</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
