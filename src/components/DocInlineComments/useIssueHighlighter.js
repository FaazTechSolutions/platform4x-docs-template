/**
 * DOM Issue Highlighter Engine
 * Scans <article> content and highlights words, phrases, and images that have open GitHub issues.
 */

// Helper to remove all highlights previously injected into the DOM
export function clearAllHighlights() {
  if (typeof document === 'undefined') return;

  // 1. Remove text highlight marks and restore text nodes
  const marks = document.querySelectorAll('mark.issue-highlight');
  marks.forEach(mark => {
    const parent = mark.parentNode;
    if (parent) {
      while (mark.firstChild) {
        parent.insertBefore(mark.firstChild, mark);
      }
      parent.removeChild(mark);
      parent.normalize();
    }
  });

  // 2. Remove image highlights
  const images = document.querySelectorAll('.issue-highlight-image');
  images.forEach(img => {
    img.classList.remove('issue-highlight-image', 'issue-highlight-closed');
    img.removeAttribute('data-issue-id');
    img.removeAttribute('data-issue-number');
  });
}

// Find text node matching text and wrap it with a highlight mark
function highlightTextInNode(node, searchText, issue) {
  if (!node || node.nodeType !== Node.TEXT_NODE) return false;
  const content = node.nodeValue;
  if (!content) return false;

  const index = content.toLowerCase().indexOf(searchText.toLowerCase());
  if (index === -1) return false;

  const beforeText = content.substring(0, index);
  const matchText = content.substring(index, index + searchText.length);
  const afterText = content.substring(index + searchText.length);

  const parent = node.parentNode;
  if (!parent || parent.nodeName === 'MARK' || parent.closest('.issue-highlight')) {
    return false;
  }

  // Create mark element
  const mark = document.createElement('mark');
  mark.className = `issue-highlight ${issue.state === 'closed' ? 'issue-highlight-closed' : ''}`;
  mark.setAttribute('data-issue-id', String(issue.id || issue.number));
  mark.setAttribute('data-issue-number', String(issue.number || ''));
  mark.setAttribute('title', `Issue #${issue.number || ''}: ${issue.title || ''}`);
  mark.textContent = matchText;

  // Reconstruct DOM tree
  const fragment = document.createDocumentFragment();
  if (beforeText) fragment.appendChild(document.createTextNode(beforeText));
  fragment.appendChild(mark);
  if (afterText) fragment.appendChild(document.createTextNode(afterText));

  parent.replaceChild(fragment, node);
  return true;
}

// Walk element tree searching for text
function walkAndHighlight(root, searchText, issue) {
  if (!root) return false;

  // Don't highlight inside buttons, code blocks, navigation, or existing highlights
  const ignoredTags = ['SCRIPT', 'STYLE', 'BUTTON', 'A', 'MARK', 'CODE', 'PRE'];
  if (ignoredTags.includes(root.nodeName)) return false;

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentNode;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (ignoredTags.includes(parent.nodeName)) return NodeFilter.FILTER_REJECT;
        if (parent.closest('.issue-highlight') || parent.closest('.doc-selection-tooltip') || parent.closest('.doc-issues-drawer')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  let textNode;
  const nodesToProcess = [];
  while ((textNode = walker.nextNode())) {
    nodesToProcess.push(textNode);
  }

  for (const node of nodesToProcess) {
    if (highlightTextInNode(node, searchText, issue)) {
      return true; // Match first occurrence on the page
    }
  }

  return false;
}

// Apply highlight to a specific image
function highlightImage(imgElement, issue) {
  if (!imgElement) return;
  imgElement.classList.add('issue-highlight-image');
  if (issue.state === 'closed') {
    imgElement.classList.add('issue-highlight-closed');
  }
  imgElement.setAttribute('data-issue-id', String(issue.id || issue.number));
  imgElement.setAttribute('data-issue-number', String(issue.number || ''));
  imgElement.setAttribute('title', `Issue #${issue.number || ''}: ${issue.title || ''}`);
}

// Re-apply highlights for all issues on the current page
export function reapplyHighlights(issues = []) {
  if (typeof document === 'undefined') return;

  const article = document.querySelector('article') || document.querySelector('.theme-doc-markdown');
  if (!article) return;

  clearAllHighlights();

  const currentUrl = window.location.href;

  issues.forEach(issue => {
    // Only highlight open issues by default, or all matching page
    const issueText = (issue.selectedText || issue.text || '').trim();
    const issueImage = issue.selectedImage || issue.image || '';

    // Match image issues
    if (issueImage || (issueText.startsWith('![') && issueText.includes(']('))) {
      const srcMatch = (issueImage || issueText).match(/\((.*?)\)/);
      const targetSrc = srcMatch ? srcMatch[1] : issueImage;

      const imgs = article.querySelectorAll('img');
      for (const img of imgs) {
        if (targetSrc && (img.src.includes(targetSrc) || targetSrc.includes(img.getAttribute('src') || ''))) {
          highlightImage(img, issue);
          break;
        }
      }
      return;
    }

    // Match text issues
    if (issueText && issueText.length >= 2) {
      walkAndHighlight(article, issueText, issue);
    }
  });
}

// Calculate position for floating popup cards
export function calcPopupPosition(targetRect, popupWidth = 360, popupHeight = 220) {
  if (typeof window === 'undefined' || !targetRect) {
    return { top: 100, left: 100 };
  }

  const scrollX = window.scrollX || window.pageXOffset;
  const scrollY = window.scrollY || window.pageYOffset;

  let left = targetRect.left + scrollX + targetRect.width / 2 - popupWidth / 2;
  let top = targetRect.top + scrollY - popupHeight - 12;

  // Flip below if not enough room on top
  if (top < scrollY + 20) {
    top = targetRect.bottom + scrollY + 12;
  }

  // Prevent horizontal viewport overflow
  const margin = 16;
  const maxLeft = window.innerWidth - popupWidth - margin;
  if (left < margin) left = margin;
  if (left > maxLeft) left = maxLeft;

  return { top, left };
}
