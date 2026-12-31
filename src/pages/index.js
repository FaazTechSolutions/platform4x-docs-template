import React, { useState } from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { useHistory } from '@docusaurus/router';
import Layout from '@theme/Layout';

function HeroSection() {
  const history = useHistory();
  const [query, setQuery] = useState('');

  const handlePromptSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      history.push('/docs');
      return;
    }
    history.push(`/docs?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <section className="crm-hero strapi-hero">
      <div className="strapi-hero-grid-bg" aria-hidden="true" />
      <div className="strapi-hero-glow" aria-hidden="true" />
      <div className="container strapi-hero-inner">
        <div className="strapi-hero-eyebrow">
          PLATFORM4X &bull; OFFICIAL DOCUMENTATION
        </div>
        <h1 className="crm-hero-title strapi-hero-title">
          Build <span className="strapi-gradient-text">anything</span>
          <br />
          <span className="strapi-muted-heading">with Platform4x.</span>
        </h1>
        <p className="crm-hero-subtitle strapi-hero-subtitle">
          Metadata-driven ontology, functional specifications, and technical
          architecture powering FaazTech Solutions enterprise platforms.
        </p>

        <form className="strapi-prompt-bar" onSubmit={handlePromptSubmit}>
          <span className="strapi-prompt-icon" aria-hidden="true">✦</span>
          <input
            type="text"
            className="strapi-prompt-input"
            placeholder="Ask anything about Platform4x or jump to docs..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search Platform4x documentation"
          />
          <button type="submit" className="strapi-prompt-submit">
            Explore &rarr;
          </button>
        </form>

        <div className="crm-hero-cta-group">
          <Link
            className="button button--primary"
            to="/docs">
            Explore Docs &rarr;
          </Link>
          <a
            className="button button--secondary"
            href="#products">
            Browse Modules
          </a>
          <Link
            className="button button--secondary"
            to="/publish">
            Publish Package
          </Link>
          <Link
            className="button button--secondary"
            to="/issues">
            Issues Tracker
          </Link>
        </div>

        <div className="crm-stat-grid">
          <div className="crm-stat-card">
            <div className="crm-stat-number">6</div>
            <div className="crm-stat-label">Ontology Layers</div>
            <div className="crm-stat-desc">MetaTable, Entity Model, MetaRef, Schema Registry, Party Model, and Blueprints &amp; Design Layer.</div>
          </div>
          <div className="crm-stat-card">
            <div className="crm-stat-number">60+</div>
            <div className="crm-stat-label">MetaTableType Kinds</div>
            <div className="crm-stat-desc">Unified metadata registry across entities, views, forms, flows, agents, connectors, and designs.</div>
          </div>
          <div className="crm-stat-card">
            <div className="crm-stat-number">18</div>
            <div className="crm-stat-label">Entity Field Data Types</div>
            <div className="crm-stat-desc">Supports Lookup, Relation, Enum, Formula, File, RecordTypes, hierarchies, and TableRules.</div>
          </div>
          <div className="crm-stat-card">
            <div className="crm-stat-number">Live</div>
            <div className="crm-stat-label">Doc Issue Feedback</div>
            <div className="crm-stat-desc">Highlight any text or diagram on any doc page to submit feedback and track issues.</div>
          </div>
        </div>
      </div>
    </section>
  );
}

const PRODUCTS = [
  {
    icon: '⚡',
    title: 'Platform4x Model',
    badge: 'Available • 7 Docs',
    badgeClass: 'b2b',
    desc: 'Metadata-driven ontology backbone covering MetaTable & MetaCatalog, Entity & Field Model, MetaRef dependency graph, Schema Registry, Party Model & Multi-Tenancy, and Blueprints & Design Layer.',
    link: '/docs/platform/core',
    isAvailable: true,
  },
];

function ProductsSection() {
  return (
    <section id="products" className="crm-features-section">
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '2.2rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
          FaazTech Solutions Product Suite
        </h2>
        <p style={{ color: 'var(--ifm-color-emphasis-600)', fontSize: '1.1rem', maxWidth: '720px', margin: '0 auto' }}>
          Explore functional requirements and technical documentation across all FTS enterprise products.
        </p>
      </div>

      <div className="crm-feature-grid">
        {PRODUCTS.map((item, idx) => (
          <Link key={idx} to={item.link} className="crm-feature-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span className="crm-feature-icon" style={{ fontSize: '1.75rem' }}>{item.icon}</span>
              <span className={`status-pill ${item.badgeClass}`}>{item.badge}</span>
            </div>
            <h3 className="crm-feature-title">{item.title}</h3>
            <p className="crm-feature-desc">{item.desc}</p>
            <div className="crm-feature-link">
              {item.isAvailable ? 'View specifications' : 'View preview & scope'} <span>&rarr;</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const { siteConfig } = useDocusaurusContext();
  return (
    <Layout
      title={`${siteConfig.title}`}
      description="Functional Requirements Document (FRD) and Specifications Portal for FaazTech Solutions (FTS) Enterprise Products">
      <HeroSection />
      <main>
        <ProductsSection />
      </main>
    </Layout>
  );
}
