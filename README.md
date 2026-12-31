# FaazTech Solutions (FTS) — Products Functional Documentation Portal

> Centralized Functional Requirements Document (FRD) and Technical Specifications repository for all FaazTech Solutions enterprise platforms.
>
> **Live Deployed Docs:** https://platform4x-documents.pages.dev/

[![Docusaurus v3](https://img.shields.io/badge/Docusaurus-v3.10.2-blue.svg)](https://docusaurus.io/)
[![Cloudflare Pages](https://img.shields.io/badge/Deploy-Cloudflare%20Pages-orange.svg)](https://pages.cloudflare.com/)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-green.svg)](https://nodejs.org/)
[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red.svg)]()

---

## 🧩 Using as a GitHub Template with `/platform4x`

Anyone can use this Docusaurus repository as a **GitHub template** to author product requirements and generate **Platform4x Marketplace Packages** using the `/platform4x` skill — **without cloning the `Platform4x` repository**.

- **Platform4x docs source of truth:** Always reference the live deployed documentation at **https://platform4x-documents.pages.dev/**.
- **No Platform4x repo needed:** Write your business/FRD docs in `docs/`, invoke `/platform4x` to generate declarative MetaObject manifests (`manifest.json` + `components/`), and validate locally with:
  ```bash
  npm run validate:package -- <path-to-manifest.json>
  ```
- **Keep `/platform4x` up to date:** Pull the latest `.agent/skills/platform4x/` from the template repo anytime:
  ```bash
  GITHUB_TEMPLATE_OWNER=<owner> GITHUB_TEMPLATE_REPO=<repo> npm run update:skill
  ```
- **Publish to Marketplace (`POST /packages/marketplace/publish`):** Set `PLATFORM4X_API_URL` and the scoped publish-only `PLATFORM4X_MARKETPLACE_PUBLISH_TOKEN` in `.env` (see `.env.example`).

---

## 🌟 Overview

**Platform4x** is the single source of truth for business functionality, architecture workflows, and integration specifications across all software products engineered by **FaazTech Solutions (FTS)**. 

### 📦 Products Included

| Product | Status | Chapters / Scope | Route |
| :--- | :---: | :--- | :--- |
| **Human Resource Management (HRM)** | 🟢 **Active** | 19 Base HCM Modules + 13 Saudi Localization Areas covering core profiles, contracts, biometric attendance, leave lifecycle, loan recovery, international recruitment (IRM), and WPS payroll. | [`/docs/hrm`](/docs/hrm) |
| **Recruitment & Manpower CRM** | 🟢 **Active** | 46 comprehensive chapters covering B2C packages, B2B requirements, contracts, labour operations, and financial settlement. | [`/docs/crm/executive-summary`](/docs/crm/executive-summary) |
| **Maintenance Management Platform** | 🟢 **Active** | 31 chapters covering scheduled work orders, routine checks, ticket auto-dispatch, and multi-tier SLA escalation. | [`/docs/maintenance`](/docs/maintenance) |
| **Experience Management (Helpdesk & Tickets)** | 🟡 **Coming Soon** | Omnichannel ticketing across WhatsApp, email & webchat, dynamic SLA routing matrices, and CSAT metrics. | [`/docs/customer-experience`](/docs/customer-experience) |
| **Enterprise Resource Planning (ERP)** | 🟡 **Coming Soon** | Multi-branch General Ledger, dynamic Chart of Accounts, AP/AR aging analysis, 3-way matching, and asset depreciation. | [`/docs/erp`](/docs/erp) |
| **E-Invoice (ZATCA & Compliance)** | 🟡 **Coming Soon** | ZATCA Phase 2 Fatoora integration, XML UBL 2.1 schemas, cryptographic ECDSA signatures, and QR code TLV generation. | [`/docs/e-invoice`](/docs/e-invoice) |
| **Platform4x Cloud Backbone** | 🟡 **Coming Soon** | Decoupled event streaming, centralized IAM/SSO, API gateway rate limiting, and multi-tenant isolation infrastructure. | [`/docs/platform4x`](/docs/platform4x) |

---

## 🚀 Key Functional Features

1. **Repository Collaborator Authentication (RBAC Gate)**:
   - Built-in OAuth gate restricts sensitive internal specifications to verified repository collaborators of `FaazTechSolutions/Platform4x`.
   - Generates and signs JWT session tokens (`fts_docs_session`, `fts_docs_user`).

2. **Inline Highlight-to-Issue**:
   - Highlight any sentence or paragraph on any documentation page to summon an in-context action popover.
   - File pre-populated GitHub issues directly to `FaazTechSolutions/Platform4x` with quote blocks and URL provenance.

3. **Page Feedback Box**:
   - Every specification page features an interactive issue drawer and modal for quick feedback or bug reporting.

4. **Dedicated Issues Tracker (`/issues`)**:
   - Filter, inspect, comment on, and resolve documentation issues and suggested edits directly inside the portal.

---

## 💻 Local Development

### 1. Prerequisites
- **Node.js** >= 20.0
- **npm** >= 10.0

### 2. Environment Setup
Create a `.env` file in the root directory (and in `server/.env`):
```env
GITHUB_OWNER=<your-github-owner>
GITHUB_REPO=<your-github-repo>
GITHUB_APP_ID="<your-github-app-id>"
GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
...
-----END RSA PRIVATE KEY-----"
GITHUB_APP_CLIENT_ID="<your-github-app-client-id>"
GITHUB_CLIENT_ID=<your-github-client-id>
GITHUB_CLIENT_SECRET=<your-github-client-secret>
PORT=3002
ALLOWED_ORIGINS=http://localhost:3000,https://<your-site-domain>
```

### 3. Installation
```bash
# Install root frontend dependencies
npm install

# Install backend server dependencies
cd server
npm install
cd ..
```

### 4. Running Locally
Run the frontend documentation server (Docusaurus) and backend API concurrently:

```bash
# Terminal 1: Run Docusaurus Frontend (runs on http://localhost:3000)
npm start

# Terminal 2: Run Node.js Backend Server (runs on http://localhost:3002)
npm run server
```

---

## ☁️ Cloudflare Pages Deployment

This repository is optimized for deployment on **Cloudflare Pages** with zero-configuration serverless functions.

### Cloudflare Pages Build Settings:
- **Framework Preset**: None (or Docusaurus)
- **Build Command**: `npm run build:cloudflare`
- **Build Output Directory**: `build`
- **Root Directory**: `/`
- **Node.js Version**: `20` (configured via `.nvmrc`)

### Cloudflare Environment Variables:
In your Cloudflare Pages Dashboard under **Settings > Environment variables**, add:
- `DEPLOY_TARGET`: `cloudflare`
- `GITHUB_OWNER`: `<your-github-owner>`
- `GITHUB_REPO`: `<your-github-repo>`
- `GITHUB_CLIENT_ID`: `<your-github-client-id>`
- `GITHUB_CLIENT_SECRET`: `<your-github-client-secret>`

The `functions/` directory will automatically execute as Cloudflare Pages Functions to handle:
- `/api/health`
- `/api/auth/verify`
- `/api/auth/github/callback`
- `/api/issues/list`
- `/api/issues/create`
- `/api/issues/comment`
- `/api/issues/close`

---

## 📁 Repository Directory Structure

```text
Platform4x/
├── api/                    # Modular Node.js API handlers (issues, Octokit)
├── docs/                   # Functional Requirements Documents
│   ├── crm/                # 46 specs: Recruitment & Manpower CRM
│   ├── hrm/                # Human Resource Management (19 Modules & 11 KSA Areas)
│   ├── customer-experience/# Helpdesk & Tickets (Coming Soon)
│   ├── erp/                # Enterprise Resource Planning (Coming Soon)
│   ├── e-invoice/          # ZATCA / Electronic Invoicing (Coming Soon)
│   ├── platform4x/         # Platform4x Cloud Backbone (Coming Soon)
│   └── index.md            # Documentation Portal Guide (/docs)
├── functions/              # Cloudflare Pages Functions (/api/*)
├── server/                 # Node.js Express backend server (port 3002)
│   ├── index.js            # Express server entry point
│   ├── package.json        # Backend dependencies
│   └── .env                # Backend environment config
├── src/                    # Frontend React components & themes
│   ├── components/         # LoginGate, InlineComments, FeedbackIssues
│   ├── css/custom.css      # Dark theme & styling tokens
│   ├── pages/              # Homepage, /login, /issues, /auth/callback
│   ├── theme/              # Docusaurus theme overrides (Root, DocItem)
│   └── utils/authConfig.js # GitHub OAuth & session helper
├── static/                 # Static assets, logos, _headers, _redirects
├── docusaurus.config.js    # Docusaurus configuration
├── sidebars.js             # Categorized multi-product navigation
├── package.json            # Frontend project configuration
└── .env                    # Root environment configuration
```

---

## 🔒 Security & Privacy Notice

This repository and all associated functional specifications contain proprietary business logic of **FaazTech Solutions**. All pages are protected by collaborator authentication.
