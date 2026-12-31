import React, { useState, useEffect, useRef } from 'react';
import Link from '@docusaurus/Link';
import { useLocation } from '@docusaurus/router';
import clsx from 'clsx';

export const FTS_PRODUCTS = [
  {
    id: 'platform4x',
    title: 'Platform4x Model',
    shortTitle: 'Platform4x',
    icon: '⚡',
    badge: '7 Docs',
    badgeClass: 'b2b',
    pathPrefix: '/docs/platform',
    link: '/docs/platform/core',
    desc: 'MetaTable, Entity Model, MetaRef, Schema Registry, Party Model & Blueprints'
  },
];

export default function ProductDropdownNavbarItem({ mobile = false, className }) {
  const location = useLocation();
  const currentPath = location.pathname;

  // Determine which product is currently selected based on URL path
  const activeProduct = FTS_PRODUCTS.find(p => currentPath.startsWith(p.pathPrefix)) || null;

  // If on a doc page, display active product title; otherwise default to "Platform4x Ontology Model" or "Products"
  const currentDisplayTitle = activeProduct
    ? activeProduct.title
    : (currentPath.startsWith('/docs') ? 'Platform4x Model' : 'Products');

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close dropdown on navigation
  useEffect(() => {
    setIsOpen(false);
  }, [currentPath]);

  // Mobile menu presentation
  if (mobile) {
    return (
      <li className="menu__list-item">
        <div className="menu__list-item-collapsible">
          <span className="menu__link menu__link--sublist-caret">
            {activeProduct ? `${activeProduct.icon} ${activeProduct.shortTitle}` : 'Products'}
          </span>
        </div>
        <ul className="menu__list">
          {FTS_PRODUCTS.map((prod) => {
            const isSelected = activeProduct?.id === prod.id;
            return (
              <li key={prod.id} className="menu__list-item">
                <Link
                  to={prod.link}
                  className={clsx('menu__link', { 'menu__link--active': isSelected })}
                  onClick={() => setIsOpen(false)}
                >
                  <span style={{ marginRight: '8px' }}>{prod.icon}</span>
                  <span>{prod.title}</span>
                  <span className={clsx('status-pill', prod.badgeClass)} style={{ marginLeft: 'auto', fontSize: '0.72rem', padding: '0.15rem 0.45rem' }}>
                    {prod.badge}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </li>
    );
  }

  // Desktop Navbar Dropdown presentation
  return (
    <div
      ref={dropdownRef}
      className={clsx('navbar__item', 'dropdown', 'fts-product-dropdown', {
        'dropdown--show': isOpen,
      }, className)}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        type="button"
        className="navbar__link fts-product-dropdown-btn"
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {activeProduct && <span className="fts-product-btn-icon">{activeProduct.icon}</span>}
        <span className="fts-product-btn-label">{currentDisplayTitle}</span>
        <svg
          className="fts-product-caret"
          viewBox="0 0 16 16"
          width="12"
          height="12"
          fill="currentColor"
          aria-hidden="true"
        >
          <path fillRule="evenodd" d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z" />
        </svg>
      </button>

      <div className="dropdown__menu fts-product-dropdown-menu">
        <div className="fts-product-menu-header">
          <span>Switch FTS Product</span>
          <span className="fts-product-menu-count">{FTS_PRODUCTS.length} Products</span>
        </div>
        <div className="fts-product-menu-divider" />
        
        {FTS_PRODUCTS.map((prod) => {
          const isSelected = activeProduct?.id === prod.id;
          return (
            <Link
              key={prod.id}
              to={prod.link}
              className={clsx('dropdown__link', 'fts-product-item', {
                'fts-product-item--active': isSelected,
              })}
              onClick={() => setIsOpen(false)}
            >
              <div className="fts-product-item-icon-box">{prod.icon}</div>
              <div className="fts-product-item-content">
                <div className="fts-product-item-header">
                  <span className="fts-product-item-title">{prod.title}</span>
                  <span className={clsx('status-pill', prod.badgeClass, 'fts-product-pill')}>
                    {prod.badge}
                  </span>
                </div>
                <div className="fts-product-item-desc">{prod.desc}</div>
              </div>
              {isSelected && (
                <div className="fts-product-item-check" title="Currently Selected Product">
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z" />
                  </svg>
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
