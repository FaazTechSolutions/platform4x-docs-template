import React, { useState } from 'react';
import Link from '@docusaurus/Link';
import { useHistory } from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { AUTH_CONFIG } from '../../utils/authConfig';

export default function DocsLoginGate({
  returnUrl = '/docs/crm/executive-summary',
  currentUser = null,
  isUnauthorized = false,
  unauthorizedUser = '',
  onSignOut = null,
}) {
  const history = useHistory();
  const ftsLogoUrl = useBaseUrl('/img/fts-logo.png');

  // Primary action: Launch GitHub OAuth login
  const handleSignIn = () => {
    if (typeof window !== 'undefined') {
      const authUrl = AUTH_CONFIG.getGitHubAuthUrl(returnUrl);
      window.location.href = authUrl;
    }
  };

  return (
    <div className="crm-auth-backdrop">
      <div className="crm-auth-card">
        {/* FTS Official Logo */}
        <div className="crm-logo-emblem-container">
          <img
            src={ftsLogoUrl}
            alt="Faaz Tech Solutions — Redefining Innovation"
            className="crm-logo-fts-img"
          />
        </div>

        {/* Title & Subtitle */}
        <h1 className="crm-auth-title">FTS Documentation Portal</h1>
        <p className="crm-auth-subtitle">
          Sign in with GitHub to verify repository access
        </p>

        {/* Divider */}
        <div className="crm-auth-divider" />

        {/* State 1: Active Authorized User */}
        {currentUser && !isUnauthorized && (
          <div className="crm-auth-session-box">
            <div className="crm-auth-session-badge">
              <img
                src={currentUser.avatarUrl || `https://github.com/${currentUser.username}.png`}
                alt={currentUser.username}
                className="crm-auth-session-avatar"
              />
              <div className="crm-auth-session-info">
                <div className="crm-auth-session-name">{currentUser.name || currentUser.username}</div>
                <div className="crm-auth-session-handle">@{currentUser.username} &bull; Authorized Collaborator</div>
              </div>
            </div>
            {!AUTH_CONFIG.getStoredToken() && (
              <div style={{ marginTop: '14px', padding: '12px 14px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', color: '#d97706', fontSize: '13px', lineHeight: 1.45, textAlign: 'left' }}>
                <div style={{ fontWeight: 600, marginBottom: '4px' }}>🔑 GitHub Token Not Linked</div>
                To create issues and comments directly authored by <strong>@{currentUser.username}</strong> on GitHub (instead of the bot), please sign in with GitHub to link your token.
                <button
                  type="button"
                  onClick={handleSignIn}
                  style={{ display: 'block', marginTop: '10px', width: '100%', padding: '8px 14px', borderRadius: '6px', background: '#24292f', color: '#fff', border: 'none', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
                >
                  Sign in with GitHub (Link @{currentUser.username})
                </button>
              </div>
            )}
            <div className="crm-auth-session-actions" style={{ marginTop: '14px' }}>
              <Link to={returnUrl} className="crm-auth-continue-btn">
                Continue to Documentation &rarr;
              </Link>
              <button
                type="button"
                onClick={onSignOut || (() => AUTH_CONFIG.clearStoredUser())}
                className="crm-auth-switch-btn"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* State 2: Unauthorized Account Alert */}
        {isUnauthorized && (
          <div className="crm-auth-error-banner">
            <div className="crm-auth-error-title">
              <svg viewBox="0 0 16 16" width="18" height="18" fill="#d13438">
                <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zM5.354 4.646a.5.5 0 1 0-.708.708L7.293 8l-2.647 2.646a.5.5 0 0 0 .708.708L8 8.707l2.646 2.647a.5.5 0 0 0 .708-.708L8.707 8l2.647-2.646a.5.5 0 0 0-.708-.708L8 7.293 5.354 4.646z" />
              </svg>
              <span>Access Denied</span>
            </div>
            <div className="crm-auth-error-text">
              You are not allowed to access. Account <strong>@{unauthorizedUser || currentUser?.username}</strong> does not have collaborator permissions for <code>{AUTH_CONFIG.repoName}</code>.
            </div>
            <button
              type="button"
              onClick={onSignOut || (() => AUTH_CONFIG.clearStoredUser())}
              className="crm-auth-error-switch-btn"
            >
              Sign in with another GitHub account
            </button>
          </div>
        )}

        {/* State 3: Sign in with GitHub */}
        {(!currentUser || isUnauthorized) && (
          <div className="crm-auth-actions">
            <button
              type="button"
              onClick={handleSignIn}
              className="crm-auth-github-btn"
            >
              <svg
                viewBox="0 0 16 16"
                width="20"
                height="20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
              </svg>
              <span>Sign in with GitHub</span>
            </button>
          </div>
        )}

        {/* Footer */}
        <p className="crm-auth-footer">
          Access is restricted to authorized repository collaborators only.
        </p>
      </div>
    </div>
  );
}
