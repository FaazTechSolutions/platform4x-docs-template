import React, { useState, useEffect } from 'react';
import { useLocation } from '@docusaurus/router';
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';
import { AUTH_CONFIG } from '../utils/authConfig';
import DocsLoginGate from '../components/DocsLoginGate';
import ImageZoomModal from '../components/ImageZoomModal';

export default function Root({ children }) {
  const location = useLocation();
  const currentPath = location.pathname;

  // Routes that do not require authentication
  const isAuthRoute =
    currentPath.includes('/login') ||
    currentPath.includes('/auth/callback');

  const [authState, setAuthState] = useState({
    isLoaded: false,
    user: null,
    isAuthorized: false,
  });

  const checkAuth = () => {
    if (!ExecutionEnvironment.canUseDOM) return;
    const user = AUTH_CONFIG.getStoredUser();
    if (!user) {
      setAuthState({ isLoaded: true, user: null, isAuthorized: false });
    } else {
      const authorized = Boolean(user.isAuthorized === true || AUTH_CONFIG.isUserAuthorized(user));
      setAuthState({ isLoaded: true, user, isAuthorized: authorized });
    }
  };

  useEffect(() => {
    checkAuth();

    const handleAuthChange = () => checkAuth();
    window.addEventListener('crm_auth_change', handleAuthChange);
    window.addEventListener('storage', handleAuthChange);

    return () => {
      window.removeEventListener('crm_auth_change', handleAuthChange);
      window.removeEventListener('storage', handleAuthChange);
    };
  }, []);

  // Auth routes (/login, /auth/callback) always render directly
  if (isAuthRoute) {
    return (
      <>
        {children}
        <ImageZoomModal />
      </>
    );
  }

  // During SSR or initial client hydration before reading localStorage
  if (!authState.isLoaded) {
    return (
      <div className="crm-auth-backdrop">
        <div className="auth-spinner" />
      </div>
    );
  }

  // Unauthenticated: Block menu and pages, render CRM Login Gate
  if (!authState.user) {
    const returnUrl = `${location.pathname}${location.search}${location.hash}`;
    return (
      <DocsLoginGate
        returnUrl={returnUrl}
        currentUser={null}
        isUnauthorized={false}
      />
    );
  }

  // Authenticated but NOT authorized for this repository
  if (!authState.isAuthorized) {
    const returnUrl = `${location.pathname}${location.search}${location.hash}`;
    return (
      <DocsLoginGate
        returnUrl={returnUrl}
        currentUser={authState.user}
        isUnauthorized={true}
        unauthorizedUser={authState.user.username}
        onSignOut={() => AUTH_CONFIG.clearStoredUser()}
      />
    );
  }

  // Authenticated and authorized: Render documentation & menus
  return (
    <>
      {children}
      <ImageZoomModal />
    </>
  );
}
