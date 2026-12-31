import React, { useState, useEffect, useRef, useCallback } from 'react';
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';

export default function ImageZoomModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [mediaType, setMediaType] = useState('image'); // 'image' | 'svg'
  const [mediaSrc, setMediaSrc] = useState('');
  const [svgContent, setSvgContent] = useState('');
  const [altText, setAltText] = useState('');
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef(null);

  // Close modal and reset transform
  const closeModal = useCallback(() => {
    setIsOpen(false);
    setScale(1);
    setPosition({ x: 0, y: 0 });
    setIsDragging(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // Zoom helpers
  const zoomIn = () => setScale((s) => Math.min(5, Math.round((s + 0.25) * 100) / 100));
  const zoomOut = () => setScale((s) => Math.max(0.4, Math.round((s - 0.25) * 100) / 100));
  const resetZoom = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Mouse wheel zoom
  const handleWheel = (e) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      setScale((s) => Math.min(5, Math.round((s + 0.15) * 100) / 100));
    } else {
      setScale((s) => Math.max(0.4, Math.round((s - 0.15) * 100) / 100));
    }
  };

  // Drag / pan handlers
  const handleMouseDown = (e) => {
    if (e.button !== 0) return; // Only primary mouse button
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Double click to toggle zoom (1x <-> 2x)
  const handleDoubleClick = () => {
    if (scale > 1.2) {
      resetZoom();
    } else {
      setScale(2);
    }
  };

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeModal();
      } else if (e.key === '+' || e.key === '=') {
        zoomIn();
      } else if (e.key === '-' || e.key === '_') {
        zoomOut();
      } else if (e.key === '0' || e.key === 'r' || e.key === 'R') {
        resetZoom();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'ArrowLeft') {
        setPosition((p) => ({ ...p, x: p.x + 40 }));
      } else if (e.key === 'ArrowRight') {
        setPosition((p) => ({ ...p, x: p.x - 40 }));
      } else if (e.key === 'ArrowUp') {
        setPosition((p) => ({ ...p, y: p.y + 40 }));
      } else if (e.key === 'ArrowDown') {
        setPosition((p) => ({ ...p, y: p.y - 40 }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeModal]);

  // Global click & hover delegation for Images and Mermaid diagrams
  useEffect(() => {
    if (!ExecutionEnvironment.canUseDOM) return;

    // Attach click listener across documentation content
    const handleDocumentClick = (e) => {
      // 1. Check if an image was clicked
      const img = e.target.closest('.markdown img, article img, .theme-doc-markdown img, .fts-zoomable-img');
      if (img && !img.closest('.fts-zoom-modal-backdrop') && !img.closest('.navbar') && img.width > 40 && img.height > 40) {
        e.preventDefault();
        e.stopPropagation();
        setMediaType('image');
        setMediaSrc(img.currentSrc || img.src);
        setAltText(img.alt || 'Document Image');
        setScale(1);
        setPosition({ x: 0, y: 0 });
        setIsOpen(true);
        return;
      }

      // 2. Check if a Mermaid diagram container or SVG was clicked
      const mermaidContainer = e.target.closest('.docusaurus-mermaid-container, div[class*="mermaid"], .mermaid-container');
      const zoomBtn = e.target.closest('.fts-mermaid-zoom-btn');

      if (zoomBtn || mermaidContainer) {
        const container = zoomBtn ? zoomBtn.closest('.docusaurus-mermaid-container, div[class*="mermaid"]') : mermaidContainer;
        if (!container || container.closest('.fts-zoom-modal-backdrop')) return;

        const svg = container.querySelector('svg');
        if (svg) {
          e.preventDefault();
          e.stopPropagation();

          // Clone SVG and sanitize sizing for scalable vector display
          const cloneSvg = svg.cloneNode(true);
          cloneSvg.removeAttribute('width');
          cloneSvg.removeAttribute('height');
          cloneSvg.style.width = '100%';
          cloneSvg.style.height = 'auto';
          cloneSvg.style.maxWidth = '100%';
          cloneSvg.style.maxHeight = '85vh';

          setMediaType('svg');
          setSvgContent(cloneSvg.outerHTML);
          setAltText('Mermaid Architectural Diagram');
          setScale(1);
          setPosition({ x: 0, y: 0 });
          setIsOpen(true);
        }
      }
    };

    // Inject zoom badge/buttons into Mermaid containers dynamically
    const attachMermaidBadges = () => {
      const containers = document.querySelectorAll('.docusaurus-mermaid-container:not([data-zoom-attached]), div[class*="mermaid"]:not([data-zoom-attached])');
      containers.forEach((container) => {
        if (container.querySelector('.fts-mermaid-zoom-btn')) return;
        container.setAttribute('data-zoom-attached', 'true');
        container.classList.add('fts-zoomable-diagram');

        const badge = document.createElement('button');
        badge.className = 'fts-mermaid-zoom-btn';
        badge.setAttribute('type', 'button');
        badge.setAttribute('title', 'Click to zoom in / out');
        badge.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            <line x1="11" y1="8" x2="11" y2="14"></line>
            <line x1="8" y1="11" x2="14" y2="11"></line>
          </svg>
          <span>Zoom</span>
        `;
        container.style.position = 'relative';
        container.appendChild(badge);
      });
    };

    document.addEventListener('click', handleDocumentClick, true);

    // Observer to attach badges when new content mounts or tab switches
    const observer = new MutationObserver(() => {
      attachMermaidBadges();
    });

    observer.observe(document.body, { childList: true, subtree: true });
    attachMermaidBadges();

    return () => {
      document.removeEventListener('click', handleDocumentClick, true);
      observer.disconnect();
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div
      ref={containerRef}
      className="fts-zoom-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget || e.target.classList.contains('fts-zoom-stage')) {
          closeModal();
        }
      }}
    >
      {/* Top Floating Glass Toolbar */}
      <div className="fts-zoom-toolbar" onClick={(e) => e.stopPropagation()}>
        <div className="fts-zoom-title-badge">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <span className="fts-zoom-title-text">{altText}</span>
        </div>

        <div className="fts-zoom-controls">
          <button
            type="button"
            className="fts-zoom-ctrl-btn"
            onClick={zoomOut}
            title="Zoom Out (-)"
            disabled={scale <= 0.4}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
          </button>

          <button
            type="button"
            className="fts-zoom-ctrl-btn fts-zoom-scale-btn"
            onClick={resetZoom}
            title="Reset to 100% (0 / R)"
          >
            {Math.round(scale * 100)}%
          </button>

          <button
            type="button"
            className="fts-zoom-ctrl-btn"
            onClick={zoomIn}
            title="Zoom In (+)"
            disabled={scale >= 5}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
          </button>

          <button
            type="button"
            className="fts-zoom-ctrl-btn"
            onClick={resetZoom}
            title="Fit / Reset (R)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
              <path d="M3 3v5h5"></path>
            </svg>
          </button>

          <button
            type="button"
            className="fts-zoom-ctrl-btn"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen (F)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              {isFullscreen ? (
                <>
                  <polyline points="4 14 10 14 10 20"></polyline>
                  <polyline points="20 10 14 10 14 4"></polyline>
                  <line x1="14" y1="10" x2="21" y2="3"></line>
                  <line x1="3" y1="21" x2="10" y2="14"></line>
                </>
              ) : (
                <>
                  <polyline points="15 3 21 3 21 9"></polyline>
                  <polyline points="9 21 3 21 3 15"></polyline>
                  <line x1="21" y1="3" x2="14" y2="10"></line>
                  <line x1="3" y1="21" x2="10" y2="14"></line>
                </>
              )}
            </svg>
          </button>

          <button
            type="button"
            className="fts-zoom-ctrl-btn fts-zoom-close-btn"
            onClick={closeModal}
            title="Close (Esc)"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      {/* Main Interactive Stage with Drag & Wheel Pan/Zoom */}
      <div
        className={`fts-zoom-stage ${isDragging ? 'is-dragging' : ''}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onDoubleClick={handleDoubleClick}
      >
        <div
          className="fts-zoom-viewport"
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            transition: isDragging ? 'none' : 'transform 0.18s cubic-bezier(0.2, 0, 0, 1)',
          }}
        >
          {mediaType === 'image' ? (
            <img
              src={mediaSrc}
              alt={altText}
              className="fts-zoom-image-render"
              draggable={false}
            />
          ) : (
            <div
              className="fts-zoom-svg-render"
              dangerouslySetInnerHTML={{ __html: svgContent }}
            />
          )}
        </div>
      </div>

      {/* Bottom Hint Pill */}
      <div className="fts-zoom-hint-pill" onClick={(e) => e.stopPropagation()}>
        <span>Scroll to Zoom</span>
        <span className="fts-zoom-hint-dot">•</span>
        <span>Drag to Pan</span>
        <span className="fts-zoom-hint-dot">•</span>
        <span>Double-click to Fit/2x</span>
        <span className="fts-zoom-hint-dot">•</span>
        <span><kbd>Esc</kbd> to Close</span>
      </div>
    </div>
  );
}
