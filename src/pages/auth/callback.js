import React, { useEffect, useState } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import { useLocation, useHistory } from '@docusaurus/router';
import { AUTH_CONFIG } from '../../utils/authConfig';

export default function AuthCallback() {
  const location = useLocation();
  const history = useHistory();
  const [status, setStatus] = useState('processing'); // 'processing' | 'success' | 'unauthorized' | 'error'
  const [statusText, setStatusText] = useState('Verifying repository access...');
  const [errorMessage, setErrorMessage] = useState('');
  const [destination, setDestination] = useState('/docs/crm/executive-summary');
  const [authProfile, setAuthProfile] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    const stateParam = params.get('state');
    let targetUrl = params.get('returnUrl') || '/docs/crm/executive-summary';

    // Decode state parameter if returned from OAuth redirect
    if (stateParam) {
      try {
        const decoded = JSON.parse(atob(stateParam));
        if (decoded?.returnUrl) {
          targetUrl = decoded.returnUrl;
        }
      } catch (e) {
        // Fallback to query returnUrl
      }
    }

    const targetUser = params.get('user') || params.get('username');
    setDestination(targetUrl);

    async function authenticate() {
      try {
        // Case 1: Live OAuth Code Returned by GitHub
        if (code) {
          setStatusText('Exchanging OAuth authorization code with backend...');
          const redirectUri = AUTH_CONFIG.getRedirectUri();

          const backendResult = await AUTH_CONFIG.exchangeCodeWithBackend(code, redirectUri);

          if (!backendResult || !backendResult.success) {
            setStatus('error');
            setErrorMessage(
              backendResult?.error_description ||
              backendResult?.message ||
              'GitHub authorization failed. Please try signing in again.'
            );
            return;
          }

          if (!backendResult.authorized) {
            setStatus('unauthorized');
            setErrorMessage(
              backendResult.reason ||
              `Account @${backendResult.user?.username} is not an authorized repository collaborator for ${AUTH_CONFIG.repoName}.`
            );
            setAuthProfile(backendResult.user);
            return;
          }

          // Authorized successfully via backend
          const authorizedUser = {
            ...backendResult.user,
            token: backendResult.token || backendResult.accessToken || null
          };
          setAuthProfile(authorizedUser);
          AUTH_CONFIG.setStoredUser(authorizedUser);

          setStatus('success');
          setStatusText('Repository permissions verified! Redirecting to documentation...');

          const timer = setTimeout(() => {
            history.push(targetUrl);
          }, 750);

          return () => clearTimeout(timer);
        }

        // Case 2: Direct Username Verification via GitHub API
        const targetUsername = targetUser || 'FaazTechSolutions';
        setStatusText(`Verifying repository permissions for @${targetUsername}...`);

        let verifyData = null;
        try {
          const verifyRes = await fetch(`${AUTH_CONFIG.backendUrl}/auth/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: targetUsername })
          });
          verifyData = await verifyRes.json();

          if (!verifyData || !verifyData.authorized) {
            setStatus('unauthorized');
            setErrorMessage(
              verifyData?.reason ||
              `Account @${targetUsername} does not have authorized repository permissions for ${AUTH_CONFIG.repoName}.`
            );
            return;
          }
        } catch (err) {
          setStatus('error');
          setErrorMessage('Could not connect to authentication verification service.');
          return;
        }

        const fallbackUser = targetUsername;

        let profileData = verifyData.user || {
          username: fallbackUser,
          name: fallbackUser.toLowerCase() === 'faaztechsolutions' ? 'Faaz Tech Solutions' : fallbackUser,
          avatarUrl: `https://github.com/${fallbackUser}.png`,
          bio: 'FTS Documentation Contributor',
          profileUrl: `https://github.com/${fallbackUser}`,
          isAuthorized: true,
          signedInAt: new Date().toISOString(),
        };

        // Attempt live public profile fetch
        try {
          const res = await fetch(`https://api.github.com/users/${encodeURIComponent(fallbackUser)}`);
          if (res.ok) {
            const data = await res.json();
            profileData = {
              username: data.login,
              name: data.name || data.login,
              avatarUrl: data.avatar_url,
              bio: data.bio || 'GitHub Contributor',
              publicRepos: data.public_repos,
              profileUrl: data.html_url,
              isAuthorized: true,
              signedInAt: new Date().toISOString(),
            };
          }
        } catch (e) {
          // Fallback gracefully on network error or rate limit
        }

        setAuthProfile(profileData);
        AUTH_CONFIG.setStoredUser(profileData);

        setStatus('success');
        setStatusText('Authorization verified! Redirecting to documentation...');

        const timer = setTimeout(() => {
          history.push(targetUrl);
        }, 800);

        return () => clearTimeout(timer);
      } catch (err) {
        setStatus('error');
        setErrorMessage('Authentication error occurred. Please try again.');
      }
    }

    authenticate();
  }, [location.search, history]);

  return (
    <Layout
      title="Authorizing... | FTS Documentation"
      description="GitHub authorization verification and session establishment"
      noNavbar={true}
      noFooter={true}
    >
      <div className="crm-auth-backdrop">
        <div className="crm-auth-card">
          <div className="auth-callback-icon-box">
            {status === 'processing' && <div className="auth-spinner" />}
            {status === 'success' && (
              <div className="auth-success-icon">
                <svg viewBox="0 0 16 16" width="36" height="36" fill="#107c10">
                  <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zm-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z" />
                </svg>
              </div>
            )}
            {(status === 'unauthorized' || status === 'error') && (
              <div className="auth-error-icon">
                <svg viewBox="0 0 16 16" width="36" height="36" fill="#d13438">
                  <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zM5.354 4.646a.5.5 0 1 0-.708.708L7.293 8l-2.647 2.646a.5.5 0 0 0 .708.708L8 8.707l2.646 2.647a.5.5 0 0 0 .708-.708L8.707 8l2.647-2.646a.5.5 0 0 0-.708-.708L8 7.293 5.354 4.646z" />
                </svg>
              </div>
            )}
          </div>

          <h2 className="crm-auth-title">
            {status === 'unauthorized' ? 'Access Denied' : 'Repository Authorization'}
          </h2>
          <p className="crm-auth-subtitle">{statusText}</p>

          {authProfile && status === 'success' && (
            <div className="auth-callback-profile-preview">
              <img
                src={authProfile.avatarUrl}
                alt={authProfile.username}
                className="auth-callback-avatar"
              />
              <div>
                <strong>{authProfile.name || authProfile.username}</strong>
                <div className="auth-callback-handle">@{authProfile.username} &bull; Authorized</div>
              </div>
            </div>
          )}

          {status === 'unauthorized' && (
            <div className="crm-auth-error-banner" style={{ marginTop: '16px' }}>
              <div className="crm-auth-error-text">{errorMessage}</div>
              <Link to={`/login?returnUrl=${encodeURIComponent(destination)}`} className="crm-auth-error-switch-btn">
                Return to Sign In &rarr;
              </Link>
            </div>
          )}

          {status === 'error' && (
            <div className="crm-auth-error-banner" style={{ marginTop: '16px' }}>
              <div className="crm-auth-error-text">{errorMessage}</div>
              <Link to={`/login?returnUrl=${encodeURIComponent(destination)}`} className="crm-auth-error-switch-btn">
                Try Again &rarr;
              </Link>
            </div>
          )}

          {status === 'success' && (
            <div className="auth-callback-footer">
              <span className="auth-callback-dest">
                Redirecting to: <code>{destination}</code>
              </span>
              <div className="auth-callback-manual-link">
                <Link to={destination} className="auth-manual-redirect-btn">
                  Click here if not redirected automatically &rarr;
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
