import React, { useState, useEffect, useRef } from 'react';
import Link from '@docusaurus/Link';
import { useLocation } from '@docusaurus/router';
import { AUTH_CONFIG } from '../../utils/authConfig';

export default function GithubLoginNavbarItem() {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const syncUser = () => {
    if (typeof window !== 'undefined') {
      try {
        const saved = AUTH_CONFIG.getStoredUser();
        if (saved) {
          setUser(saved);
        } else {
          setUser(null);
        }
      } catch (e) {
        console.error('Error reading GitHub user from localStorage', e);
      }
    }
  };

  // Sync user on mount & listen to auth change events
  useEffect(() => {
    syncUser();

    function handleAuthEvent() {
      syncUser();
    }

    window.addEventListener('crm_auth_change', handleAuthEvent);
    window.addEventListener('storage', handleAuthEvent);

    return () => {
      window.removeEventListener('crm_auth_change', handleAuthEvent);
      window.removeEventListener('storage', handleAuthEvent);
    };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    setUser(null);
    setIsDropdownOpen(false);
    AUTH_CONFIG.clearStoredUser();
  };

  const currentPath = location.pathname || '/';
  const loginUrl = `/login?returnUrl=${encodeURIComponent(currentPath)}`;

  return (
    <div className="github-navbar-wrapper" ref={dropdownRef}>
      {!user ? (
        <Link
          to={loginUrl}
          className="github-login-btn"
          title="Sign in with GitHub"
          aria-label="Sign in with GitHub"
        >
          <svg className="github-icon" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
          <span className="github-login-text">Sign in</span>
        </Link>
      ) : (
        <div className="github-user-badge-container">
          <button
            type="button"
            className="github-user-badge"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            aria-expanded={isDropdownOpen}
          >
            <img
              src={user.avatarUrl}
              alt={user.username}
              className="github-user-avatar"
              onError={(e) => {
                e.target.src = 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png';
              }}
            />
            <span className="github-user-name">{user.name || user.username}</span>
            <span className="github-online-dot" title="Authenticated" />
            <svg className="github-chevron-icon" viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
              <path fillRule="evenodd" d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z" />
            </svg>
          </button>

          {isDropdownOpen && (
            <div className="github-dropdown-menu">
              <div className="github-dropdown-header">
                <img src={user.avatarUrl} alt={user.username} className="github-dropdown-avatar" />
                <div className="github-dropdown-info">
                  <strong>{user.name || user.username}</strong>
                  <span className="github-dropdown-handle">@{user.username}</span>
                </div>
              </div>

              <div className="github-dropdown-divider" />

              <Link
                to={loginUrl}
                className="github-dropdown-item"
                onClick={() => setIsDropdownOpen(false)}
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" style={{ marginRight: 8 }}>
                  <path d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
                  <path fillRule="evenodd" d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8zm8-7a7 7 0 0 0-5.468 11.37C3.242 11.226 4.805 10 8 10s4.757 1.225 5.468 2.37A7 7 0 0 0 8 1z" />
                </svg>
                Account &amp; Session Details
              </Link>

              <a
                href={user.profileUrl || `https://github.com/${user.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="github-dropdown-item"
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" style={{ marginRight: 8 }}>
                  <path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm2-3a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm4 8c0 1-1 1-1 1H3s-1 0-1-1 1-4 6-4 6 3 6 4zm-1-.004c-.001-.246-.154-.986-.832-1.664C11.516 10.68 10.289 10 8 10c-2.29 0-3.516.68-4.168 1.332-.678.678-.83 1.418-.832 1.664h10z" />
                </svg>
                Your GitHub Profile
              </a>

              <a
                href={AUTH_CONFIG.repoUrl || 'https://github.com/FaazTechSolutions/Platform4x'}
                target="_blank"
                rel="noopener noreferrer"
                className="github-dropdown-item"
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" style={{ marginRight: 8 }}>
                  <path fillRule="evenodd" d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 1 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 0 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5v-9zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8V1.5z" />
                </svg>
                Platform4x Repository
              </a>

              <button
                type="button"
                className="github-dropdown-item"
                onClick={() => {
                  const currentToken = AUTH_CONFIG.getStoredToken() || '';
                  const entered = window.prompt(
                    `Enter your GitHub Personal Access Token (PAT with "repo" scope) so issues & comments on GitHub are directly created by your account (@${user.username}):\n\nLeave empty to remove personal token.`,
                    currentToken && !currentToken.startsWith('eyJ') ? currentToken : ''
                  );
                  if (entered !== null) {
                    AUTH_CONFIG.setPersonalToken(entered);
                    alert(entered.trim() ? `Personal token saved! GitHub actions will now be directly authored by @${user.username}.` : 'Personal token removed.');
                  }
                  setIsDropdownOpen(false);
                }}
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" style={{ marginRight: 8 }}>
                  <path d="M3.5 11.5a3.5 3.5 0 1 1 3.163-5H14L15.5 8 14 9.5l-1-1-1 1-1-1-1 1-1.337-1.337A3.5 3.5 0 0 1 3.5 11.5zM3 8a2 2 0 1 0 4 0 2 2 0 0 0-4 0z" />
                </svg>
                {AUTH_CONFIG.getStoredToken() && !AUTH_CONFIG.getStoredToken().startsWith('eyJ')
                  ? '🔑 Update Personal Token (Direct Author)'
                  : '🔑 Set GitHub Token (Direct Author)'}
              </button>

              <div className="github-dropdown-divider" />

              <button
                type="button"
                className="github-dropdown-item github-dropdown-logout"
                onClick={handleLogout}
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" style={{ marginRight: 8 }}>
                  <path fillRule="evenodd" d="M10 12.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5h8a.5.5 0 0 1 .5.5v2a.5.5 0 0 0 1 0v-2A1.5 1.5 0 0 0 9.5 2h-8A1.5 1.5 0 0 0 0 3.5v9A1.5 1.5 0 0 0 1.5 14h8a1.5 1.5 0 0 0 1.5-1.5v-2a.5.5 0 0 0-1 0v2z" />
                  <path fillRule="evenodd" d="M15.854 8.354a.5.5 0 0 0 0-.708l-3-3a.5.5 0 0 0-.708.708L14.293 7.5H5.5a.5.5 0 0 0 0 1h8.793l-2.147 2.146a.5.5 0 0 0 .708.708l3-3z" />
                </svg>
                Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
