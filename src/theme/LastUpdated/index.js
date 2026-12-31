import React, { useState, useEffect } from 'react';
import { useDoc } from '@docusaurus/plugin-content-docs/client';
import { ThemeClassNames } from '@docusaurus/theme-common';
import { AUTH_CONFIG } from '@site/src/utils/authConfig';

export default function LastUpdated(props) {
  const { lastUpdatedAt: initialTimestamp, lastUpdatedBy: initialAuthor } = props;
  const { metadata } = useDoc();

  const docSource = metadata?.source ? metadata.source.replace(/^@site\//, '') : '';

  // Get currently logged-in user dynamically (no static names)
  const getLoggedInUser = () => {
    try {
      const u = AUTH_CONFIG.getStoredUser();
      if (u) return u.name || u.username || u.login || null;
    } catch (e) {}
    return null;
  };

  const [currentUser, setCurrentUser] = useState(getLoggedInUser);

  useEffect(() => {
    const handleAuthChange = () => {
      setCurrentUser(getLoggedInUser());
    };
    window.addEventListener('crm_auth_change', handleAuthChange);
    window.addEventListener('storage', handleAuthChange);
    return () => {
      window.removeEventListener('crm_auth_change', handleAuthChange);
      window.removeEventListener('storage', handleAuthChange);
    };
  }, []);

  // Initial date/time from Docusaurus git metadata or current session
  const getInitialInfo = () => {
    if (initialTimestamp) {
      const ts =
        typeof initialTimestamp === 'number' && initialTimestamp < 1e12
          ? initialTimestamp * 1000
          : initialTimestamp;
      const d = new Date(ts);
      return {
        dateStr: d.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        }),
        timeStr: d.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        }),
        isoDate: d.toISOString(),
        author: currentUser || initialAuthor || ''
      };
    }
    return null;
  };

  const [dateInfo, setDateInfo] = useState(getInitialInfo);

  // Sync author whenever currently logged-in user changes
  useEffect(() => {
    if (currentUser) {
      setDateInfo(prev => (prev ? { ...prev, author: currentUser } : prev));
    }
  }, [currentUser]);

  // Fetch real Git commit history directly from backend API
  useEffect(() => {
    if (!docSource) return;

    let isMounted = true;

    async function fetchDirectFromGit() {
      try {
        const res = await fetch(
          `${AUTH_CONFIG.backendUrl}/git/history?file=${encodeURIComponent(docSource)}`,
          {
            headers: AUTH_CONFIG.getAuthHeaders(),
            credentials: 'include'
          }
        );

        if (res.ok) {
          const data = await res.json();
          if (data && data.lastUpdated && data.lastUpdated.dateStr) {
            if (isMounted) {
              const activeAuthor = currentUser || data.lastUpdated.author || initialAuthor || '';
              setDateInfo({
                dateStr: data.lastUpdated.dateStr,
                timeStr: data.lastUpdated.timeStr,
                isoDate: data.lastUpdated.dateTime || new Date().toISOString(),
                author: activeAuthor
              });
            }
          }
        }
      } catch (err) {
        // Fall back gracefully to build metadata
      }
    }

    fetchDirectFromGit();

    return () => {
      isMounted = false;
    };
  }, [docSource, initialAuthor, currentUser]);

  if (!dateInfo) {
    return null;
  }

  return (
    <span className={ThemeClassNames.common.lastUpdated}>
      Last updated on{' '}
      <b>
        <time dateTime={dateInfo.isoDate} itemProp="dateModified">
          {dateInfo.dateStr}, {dateInfo.timeStr}
        </time>
      </b>
      {dateInfo.author ? (
        <>
          {' '}by <b>{dateInfo.author}</b>
        </>
      ) : null}
    </span>
  );
}
