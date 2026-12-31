// @ts-check
import { themes as prismThemes } from 'prism-react-renderer';

const isCloudflare = process.env.DEPLOY_TARGET === 'cloudflare';
const githubOwner = process.env.GITHUB_OWNER || 'FaazTechSolutions';
const githubRepo = process.env.GITHUB_REPO || 'platform4x-docs-template';
const githubBranch = process.env.GITHUB_BRANCH || 'main';
const githubRepoUrl = `https://github.com/${githubOwner}/${githubRepo}`;

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'FTS Products — Functional Documentation',
  tagline: 'Comprehensive Functional Requirements & Specifications for FaazTech Solutions Enterprise Platforms',
  favicon: 'img/fts-logo.png',

  url: isCloudflare
    ? (process.env.CF_PAGES_URL || 'https://platform4x-documents.pages.dev')
    : `https://${githubOwner.toLowerCase()}.github.io`,
  baseUrl: isCloudflare ? '/' : (process.env.BASE_URL || '/'),
  organizationName: githubOwner,
  projectName: githubRepo,
  deploymentBranch: githubBranch,
  trailingSlash: false,

  onBrokenLinks: 'warn',

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  markdown: {
    mermaid: true,
  },

  themes: ['@docusaurus/theme-mermaid'],

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: './sidebars.js',
          routeBasePath: 'docs',
          showLastUpdateTime: false,
          showLastUpdateAuthor: false,
          editUrl: `${githubRepoUrl}/tree/${githubBranch}/`,
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      colorMode: {
        defaultMode: 'dark',
        disableSwitch: false,
        respectPrefersColorScheme: true,
      },
      navbar: {
        title: 'FTS Documentation',
        logo: {
          alt: 'FTS Logo',
          src: 'img/fts-logo.png',
          srcDark: 'img/fts-logo.png',
          height: 32,
        },
        items: [
          {
            type: 'custom-productDropdown',
            position: 'left',
          },
          {
            to: '/publish',
            label: 'Publish',
            position: 'right',
          },
          {
            to: '/issues',
            label: 'Issues',
            position: 'right',
          },
          {
            href: githubRepoUrl,
            label: 'GitHub',
            position: 'right',
            className: 'header-github-link',
            'aria-label': 'GitHub repository',
          },
          {
            type: 'custom-githubLogin',
            position: 'right',
          },
        ],
      },
      footer: {
        style: 'dark',
        links: [
          {
            title: 'Platform4x Architecture',
            items: [
              {
                label: 'Architecture Overview',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core',
              },
              {
                label: 'MetaTable & MetaCatalog',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core/metatable-metacatalog',
              },
              {
                label: 'Entity & Field Model',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core/entity-model',
              },
              {
                label: 'MetaRef Dependency Graph',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core/metaref',
              },
            ],
          },
          {
            title: 'Schemas & Governance',
            items: [
              {
                label: 'Schema Registry',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core/schema-registry',
              },
              {
                label: 'Party Model & Multi-Tenancy',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core/party-model',
              },
              {
                label: 'Blueprints & Design Layer',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core/blueprints-design-layer',
              },
              {
                label: 'Experience Semantic Layer',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core/experience-semantic-layer',
              },
              {
                label: 'Discovery & Solution Design',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core/discovery-and-solution-design',
              },
              {
                label: 'Builder & Agent Playbook',
                href: 'https://platform4x-documents.pages.dev/docs/platform/core/application-builder-playbook',
              },
            ],
          },
          {
            title: 'Company & Governance',
            items: [
              {
                label: 'FaazTech Solutions (Official Website)',
                href: 'https://faaztechsolutions.com/',
              },
              {
                label: 'GitHub Repository',
                href: githubRepoUrl,
              },
              {
                label: 'Documentation Issues Tracker',
                to: '/issues',
              },
            ],
          },
        ],
        copyright: `Copyright © ${new Date().getFullYear()} <a href="https://faaztechsolutions.com/" target="_blank" rel="noopener noreferrer" style="color: var(--ifm-color-primary, #0078d4); text-decoration: underline; font-weight: 600;">FaazTech Solutions (FTS)</a>. Functional Documentation Portal. All Rights Reserved.`,
      },
      prism: {
        theme: prismThemes.github,
        darkTheme: prismThemes.dracula,
      },
      mermaid: {
        theme: {
          light: 'neutral',
          dark: 'dark',
        },
        options: {
          fontFamily: 'Inter, system-ui, sans-serif',
        },
      },
    }),
};

export default config;
