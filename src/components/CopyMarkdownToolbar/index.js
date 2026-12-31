import React, { useState, useRef, useEffect } from 'react';
import { useDoc } from '@docusaurus/plugin-content-docs/client';

function getPageMarkdown() {
  if (typeof document === 'undefined') return '';
  const article = document.querySelector('article .theme-doc-markdown');
  if (!article) return '';
  return article.innerText || '';
}

function getPageCodeBlocks() {
  if (typeof document === 'undefined') return '';
  const blocks = document.querySelectorAll('article .theme-doc-markdown pre');
  if (!blocks.length) return '# No code examples found on this page.\n';
  return Array.from(blocks)
    .map((pre, i) => `## Example ${i + 1}\n\`\`\`\n${pre.innerText.trim()}\n\`\`\``)
    .join('\n\n');
}

function getPageUrl() {
  if (typeof window === 'undefined') return '';
  return window.location.href;
}

function openAsPlainText(text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
}

const IconSparkles = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.4l-1.9-5.8L4 10.7l6.1-1.9L12 3z" />
  </svg>
);

const IconCode = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16 18 22 12 16 6" />
    <polyline points="8 6 2 12 8 18" />
  </svg>
);

const IconBot = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="8" width="16" height="12" rx="2" />
    <path d="M12 4v4" />
    <circle cx="9" cy="14" r="1" fill="currentColor" />
    <circle cx="15" cy="14" r="1" fill="currentColor" />
  </svg>
);

const IconNarrow = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 4v16" />
    <path d="M4 12h5m0 0-2-2m2 2-2 2" />
    <path d="M20 12h-5m0 0 2-2m-2 2 2 2" />
  </svg>
);

const IconWide = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 4v16" />
    <path d="M9 12H4m0 0 2-2m-2 2 2 2" />
    <path d="M15 12h5m0 0-2-2m2 2-2 2" />
  </svg>
);

const IconExpand = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="15 3 21 3 21 9" />
    <polyline points="9 21 3 21 3 15" />
    <line x1="21" y1="3" x2="14" y2="10" />
    <line x1="3" y1="21" x2="10" y2="14" />
  </svg>
);

const IconCopy = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const IconMarkdown = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <path d="M6 15V9l2.5 3L11 9v6" />
    <path d="M16 9v6m0 0-2-2m2 2 2-2" />
  </svg>
);

const IconChatGPT = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M8 12h8M12 8v8" />
  </svg>
);

const IconClaude = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    <path d="M8 9h8M8 13h5" />
  </svg>
);

const IconFileText = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="8" y1="13" x2="16" y2="13" />
    <line x1="8" y1="17" x2="13" y2="17" />
  </svg>
);

const IconFileCode = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <polyline points="10 13 8 15 10 17" />
    <polyline points="14 13 16 15 14 17" />
  </svg>
);

export default function CopyMarkdownToolbar() {
  const { metadata } = useDoc();
  const [mode, setMode] = useState('elegant'); // 'elegant' | 'markdown' | 'ai'
  const [widthMode, setWidthMode] = useState('narrow'); // 'narrow' | 'wide' | 'full'
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [previewText, setPreviewText] = useState('');
  const menuRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    html.classList.toggle('strapi-wide-doc', widthMode === 'wide');
    html.classList.toggle('strapi-full-doc', widthMode === 'full');
    return () => {
      html.classList.remove('strapi-wide-doc', 'strapi-full-doc');
    };
  }, [widthMode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('strapi-alt-mode', mode !== 'elegant');
    return () => {
      document.documentElement.classList.remove('strapi-alt-mode');
    };
  }, [mode]);

  const getFullMarkdown = () => {
    const title = metadata?.title ? `# ${metadata.title}\n\n` : '';
    return title + getPageMarkdown();
  };

  const switchMode = (nextMode) => {
    if (nextMode === 'markdown') {
      setPreviewText(getFullMarkdown());
    } else if (nextMode === 'ai') {
      const title = metadata?.title || 'Platform4x Documentation';
      const url = getPageUrl();
      setPreviewText(
        `You are an expert on Platform4x.\nRead and explain the following documentation page:\n\nTitle: ${title}\nURL: ${url}\n\n---\n\n${getPageMarkdown()}`
      );
    }
    setMode(nextMode);
  };

  const handleCopy = async (overrideText) => {
    const text = typeof overrideText === 'string' ? overrideText : getFullMarkdown();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenAI = (provider) => {
    const pageUrl = getPageUrl();
    const prompt = encodeURIComponent(
      `Read this Platform4x documentation page and help me with it: ${pageUrl}`
    );
    const target =
      provider === 'chatgpt'
        ? `https://chatgpt.com/?q=${prompt}`
        : `https://claude.ai/new?q=${prompt}`;
    window.open(target, '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  return (
    <div className="strapi-toolbar-wrap">
      {/* Top Strapi-style Mode Switcher + Width Controls */}
      <div className="strapi-mode-bar">
        <div className="strapi-mode-tabs" role="tablist" aria-label="Reading mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'elegant'}
            className={`strapi-mode-tab${mode === 'elegant' ? ' is-active' : ''}`}
            onClick={() => switchMode('elegant')}
          >
            <IconSparkles />
            <span>ELEGANT MODE</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'markdown'}
            className={`strapi-mode-tab${mode === 'markdown' ? ' is-active' : ''}`}
            onClick={() => switchMode('markdown')}
          >
            <IconCode />
            <span>MARKDOWN MODE</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'ai'}
            className={`strapi-mode-tab${mode === 'ai' ? ' is-active' : ''}`}
            onClick={() => switchMode('ai')}
          >
            <IconBot />
            <span>AI MODE</span>
          </button>
        </div>

        <div className="strapi-width-group" aria-label="Page width">
          <button
            type="button"
            className={`strapi-width-btn${widthMode === 'narrow' ? ' is-active' : ''}`}
            onClick={() => setWidthMode('narrow')}
            title="Centered reading width"
            aria-label="Centered reading width"
          >
            <IconNarrow />
          </button>
          <button
            type="button"
            className={`strapi-width-btn${widthMode === 'wide' ? ' is-active' : ''}`}
            onClick={() => setWidthMode('wide')}
            title="Wide reading width (hide TOC)"
            aria-label="Wide reading width"
          >
            <IconWide />
          </button>
          <button
            type="button"
            className={`strapi-width-btn${widthMode === 'full' ? ' is-active' : ''}`}
            onClick={() => setWidthMode('full')}
            title="Full focus mode (hide sidebar & TOC)"
            aria-label="Full focus mode"
          >
            <IconExpand />
          </button>
        </div>
      </div>

      {/* Copy Markdown Split Button */}
      <div className="strapi-doc-toolbar">
        <div className="strapi-split-btn" ref={menuRef}>
          <button
            type="button"
            className="strapi-split-main"
            onClick={() => handleCopy()}
            title="Copy page content as Markdown"
          >
            <span className="strapi-split-icon" aria-hidden="true">
              {copied ? '✓' : <IconCopy />}
            </span>
            <span>{copied ? 'Copied!' : 'Copy Markdown'}</span>
          </button>
          <button
            type="button"
            className="strapi-split-toggle"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="More markdown actions"
          >
            <span aria-hidden="true">{open ? '▴' : '▾'}</span>
          </button>

          {open && (
            <div className="strapi-split-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  openAsPlainText(getFullMarkdown());
                  setOpen(false);
                }}
              >
                <span className="strapi-menu-icon"><IconMarkdown /></span>
                <span className="strapi-menu-copy">
                  <span className="strapi-menu-title">View as Markdown</span>
                  <span className="strapi-menu-desc">
                    Open this page as clean Markdown (for agents and tools)
                  </span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleOpenAI('chatgpt')}
              >
                <span className="strapi-menu-icon"><IconChatGPT /></span>
                <span className="strapi-menu-copy">
                  <span className="strapi-menu-title">Open with ChatGPT</span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleOpenAI('claude')}
              >
                <span className="strapi-menu-icon"><IconClaude /></span>
                <span className="strapi-menu-copy">
                  <span className="strapi-menu-title">Open with Claude</span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const title = metadata?.title || 'Platform4x Documentation';
                  const desc = metadata?.description || '';
                  const url = getPageUrl();
                  openAsPlainText(
                    `# ${title}\n\n${desc ? `${desc}\n\n` : ''}URL: ${url}\n\n---\n\n${getPageMarkdown().slice(0, 4000)}`
                  );
                  setOpen(false);
                }}
              >
                <span className="strapi-menu-icon"><IconFileText /></span>
                <span className="strapi-menu-copy">
                  <span className="strapi-menu-title">View LLMs.txt</span>
                  <span className="strapi-menu-desc">
                    Lightweight version for AI models
                  </span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const title = metadata?.title || 'Platform4x Documentation';
                  openAsPlainText(`# ${title} — Code Examples\n\n${getPageCodeBlocks()}`);
                  setOpen(false);
                }}
              >
                <span className="strapi-menu-icon"><IconFileCode /></span>
                <span className="strapi-menu-copy">
                  <span className="strapi-menu-title">View LLMs-code.txt</span>
                  <span className="strapi-menu-desc">
                    Code examples extracted for AI models
                  </span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  openAsPlainText(getFullMarkdown());
                  setOpen(false);
                }}
              >
                <span className="strapi-menu-icon"><IconFileText /></span>
                <span className="strapi-menu-copy">
                  <span className="strapi-menu-title">View LLMs-full.txt</span>
                  <span className="strapi-menu-desc">
                    Complete documentation for AI models
                  </span>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Inline Markdown / AI Mode Preview Panel */}
      {mode !== 'elegant' && (
        <div className="strapi-alt-panel">
          <div className="strapi-alt-header">
            <span>{mode === 'markdown' ? 'Markdown Preview' : 'AI Prompt Context'}</span>
            <button
              type="button"
              className="strapi-alt-copy"
              onClick={() => handleCopy(previewText)}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <pre className="strapi-alt-pre">{previewText}</pre>
        </div>
      )}
    </div>
  );
}
