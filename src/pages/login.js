import React, { useState, useEffect } from 'react';
import Layout from '@theme/Layout';
import { useLocation } from '@docusaurus/router';
import { AUTH_CONFIG } from '../utils/authConfig';
import DocsLoginGate from '../components/DocsLoginGate';

export default function LoginPage() {
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [returnUrl, setReturnUrl] = useState('/docs/crm/executive-summary');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(location.search);
      const target = params.get('returnUrl') || params.get('redirect') || '/docs/crm/executive-summary';
      setReturnUrl(target);

      const user = AUTH_CONFIG.getStoredUser();
      if (user) {
        setCurrentUser(user);
        const authorized = Boolean(user.isAuthorized === true || AUTH_CONFIG.isUserAuthorized(user));
        setIsUnauthorized(!authorized);
      } else {
        setCurrentUser(null);
        setIsUnauthorized(false);
      }
    }
  }, [location.search]);

  const handleSignOut = () => {
    AUTH_CONFIG.clearStoredUser();
    setCurrentUser(null);
    setIsUnauthorized(false);
  };

  return (
    <Layout
      title="FTS Documentation — Sign In"
      description="Sign in to access the official documentation portal for FTS Products"
      noNavbar={true}
      noFooter={true}
    >
      <DocsLoginGate
        returnUrl={returnUrl}
        currentUser={currentUser}
        isUnauthorized={isUnauthorized}
        unauthorizedUser={currentUser?.username}
        onSignOut={handleSignOut}
      />
    </Layout>
  );
}
