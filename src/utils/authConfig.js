/**
 * Authentication and Repository Access Authorization Configuration
 * Defines authorized accounts and backend endpoints for repository FaazTechSolutions/Platform4x
 */

export const AUTH_CONFIG = {
  repoName: 'FaazTechSolutions/Platform4x',
  repoUrl: 'https://github.com/FaazTechSolutions/Platform4x',
  orgName: 'FaazTechSolutions',
  clientId: 'Iv23liDGTX0tmeZDLMt6',
  get backendUrl() {
    if (typeof window === 'undefined') return 'http://localhost:3002/api';
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return 'http://localhost:3002/api';
    }
    return `${window.location.origin}/api`;
  },
  
  // Check if a given user object has verified repository collaborator permissions
  isUserAuthorized(user) {
    if (!user) return false;
    if (typeof user === 'object') {
      return Boolean(user.isAuthorized === true);
    }
    return false;
  },

  // Get canonical OAuth redirect URI matching registered GitHub App settings
  getRedirectUri() {
    if (typeof window === 'undefined') return 'http://localhost:3000/auth/callback';
    // When running locally on localhost / 127.0.0.1
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return `${window.location.origin}/auth/callback`;
    }
    // When hosted on Cloudflare Pages (*.pages.dev) or custom root domain
    if (window.location.hostname.endsWith('.pages.dev') || !window.location.pathname.startsWith('/Platform4x')) {
      return `${window.location.origin}/auth/callback`;
    }
    // When hosted on GitHub Pages subpath
    const basePath = window.location.pathname.startsWith('/Platform4x') ? '/Platform4x' : '';
    return `${window.location.origin}${basePath}/auth/callback`;
  },

  // Build GitHub OAuth authorization URL
  getGitHubAuthUrl(returnUrl = '/docs') {
    if (typeof window === 'undefined') return '#';
    const redirectUri = this.getRedirectUri();
    const state = btoa(JSON.stringify({ returnUrl }));
    return `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(this.clientId)}&scope=repo,read:user&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}`;
  },

  // Save or update GitHub personal access token
  setPersonalToken(token) {
    if (typeof window === 'undefined') return;
    const clean = (token || '').trim();
    if (clean) {
      localStorage.setItem('fts_docs_github_token', clean);
      localStorage.setItem('crm_docs_github_token', clean);
      document.cookie = `fts_docs_token=${encodeURIComponent(clean)}; path=/; max-age=604800; SameSite=Lax`;
      document.cookie = `crm_docs_token=${encodeURIComponent(clean)}; path=/; max-age=604800; SameSite=Lax`;
      const user = this.getStoredUser();
      if (user) {
        this.setStoredUser({ ...user, token: clean });
      }
    } else {
      localStorage.removeItem('fts_docs_github_token');
      localStorage.removeItem('crm_docs_github_token');
      document.cookie = 'fts_docs_token=; path=/; max-age=0; SameSite=Lax';
      document.cookie = 'crm_docs_token=; path=/; max-age=0; SameSite=Lax';
    }
    window.dispatchEvent(new Event('crm_auth_change'));
  },

  // Exchange OAuth code with backend (Node.js Express or Cloudflare Pages Function)
  async exchangeCodeWithBackend(code, redirectUri) {
    try {
      const response = await fetch(`${this.backendUrl}/auth/github/callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, redirect_uri: redirectUri })
      });
      return await response.json();
    } catch (err) {
      console.warn('Backend unavailable or network error, falling back to local verification:', err);
      return null;
    }
  },

  // Retrieve authenticated user from browser localStorage
  getStoredUser() {
    if (typeof window === 'undefined') return null;
    try {
      const stored = localStorage.getItem('fts_docs_github_user') || localStorage.getItem('crm_docs_github_user');
      if (!stored) return null;
      const user = JSON.parse(stored);
      return user;
    } catch (e) {
      console.error('Error reading stored auth user:', e);
      return null;
    }
  },

  // Retrieve GitHub OAuth access token from stored user, localStorage, or cookie
  getStoredToken() {
    if (typeof window === 'undefined') return null;
    try {
      const isValid = (t) => Boolean(t && typeof t === 'string' && t.trim() !== '' && t !== 'null' && t !== 'undefined' && !t.startsWith('eyJ'));

      const user = this.getStoredUser();
      if (user && isValid(user.token)) return user.token.trim();
      if (user && isValid(user.accessToken)) return user.accessToken.trim();
      
      const localToken = localStorage.getItem('fts_docs_github_token') || localStorage.getItem('crm_docs_github_token');
      if (isValid(localToken)) return localToken.trim();

      const cookieMatch = document.cookie.match(/(?:^|;\s*)(?:fts_docs_token|crm_docs_token)=([^;]+)/);
      if (cookieMatch) {
        const decoded = decodeURIComponent(cookieMatch[1]).trim();
        if (isValid(decoded)) return decoded;
      }
      
      return null;
    } catch (e) {
      return null;
    }
  },

  // Generate headers with Authorization bearer token if available
  getAuthHeaders(customHeaders = {}) {
    const token = this.getStoredToken();
    const headers = {
      'Content-Type': 'application/json',
      ...customHeaders
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  },

  // Save authenticated user & synchronize session cookie
  setStoredUser(userData) {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem('fts_docs_github_user', JSON.stringify(userData));
      document.cookie = `fts_docs_user=${encodeURIComponent(JSON.stringify(userData))}; path=/; max-age=604800; SameSite=Lax`;
      
      if (userData && userData.token) {
        localStorage.setItem('fts_docs_github_token', userData.token);
        localStorage.setItem('crm_docs_github_token', userData.token);
        document.cookie = `fts_docs_token=${encodeURIComponent(userData.token)}; path=/; max-age=604800; SameSite=Lax`;
        document.cookie = `crm_docs_token=${encodeURIComponent(userData.token)}; path=/; max-age=604800; SameSite=Lax`;
      }

      window.dispatchEvent(new Event('crm_auth_change'));
    } catch (e) {
      console.error('Error storing auth user:', e);
    }
  },

  // Clear stored session & clear session cookies
  clearStoredUser() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem('fts_docs_github_user');
      localStorage.removeItem('crm_docs_github_user');
      localStorage.removeItem('fts_docs_github_token');
      localStorage.removeItem('crm_docs_github_token');
      document.cookie = 'fts_docs_session=; path=/; max-age=0; SameSite=Lax';
      document.cookie = 'fts_docs_user=; path=/; max-age=0; SameSite=Lax';
      document.cookie = 'fts_docs_token=; path=/; max-age=0; SameSite=Lax';
      document.cookie = 'crm_docs_token=; path=/; max-age=0; SameSite=Lax';
      window.dispatchEvent(new Event('crm_auth_change'));
      // Notify backend if reachable
      try {
        fetch(`${this.backendUrl}/auth/logout`, { method: 'POST' }).catch(() => {});
      } catch (err) {}
    } catch (e) {
      console.error('Error clearing auth user:', e);
    }
  }
};
