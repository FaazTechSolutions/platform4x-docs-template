---
id: ai-native-sdlc
title: AI-Native SDLC Playbook
sidebar_label: AI-Native SDLC Playbook
sidebar_position: 2
description: Default 6-stage AI-Native SDLC feedback loop for building Platform4x Marketplace Packages from docs and requirements.
---

# AI-Native SDLC Playbook for Platform4x

Platform4x adapts the **AI-Native SDLC Playbook** into a **continuous, artifact-driven feedback loop** tailored for metadata-driven enterprise applications. Because Platform4x builds applications as declarative **Marketplace Packages (`manifest.json`)** rather than standalone codebases, humans define **intent, architecture, and governance policies**, while AI agents generate, validate, and iterate on MetaObjects safely.

## Core Principle

> **Code is no longer the bottleneck — governance, intent, and feedback loops are.**

Every stage produces a version-controlled Markdown or JSON artifact that deterministically triggers the next stage. Active MetaObjects and published packages are never mutated directly; changes flow through `Draft` versions, dry-run diffs, and approval gates.

---

## The 6-Stage Platform4x AI-Native SDLC

```mermaid
flowchart LR
  P[1. Plan<br/>intent.md] --> D[2. Design<br/>spec.md & plan.md]
  D --> B[3. Build<br/>manifest.json]
  B --> T[4. Test<br/>validate & dry-run]
  T --> Dep[5. Deploy<br/>publish & install]
  Dep --> M[6. Maintain<br/>feedback & versions]
  M --> P
```

### 1. Plan — `intent.md`
Capture business goals before defining any schema or MetaObject:
- **Scope**: Single app or multi-app suite (combined package vs. separate packages with shared dependencies).
- **Personas & Roles**: Who uses each app/portal, their access boundaries, and approval responsibilities.
- **Outcomes & KPIs**: Core workflows, SLAs, compliance requirements, and reporting expectations.
- **Cross-Reference**: Use [Discovery & Solution Design](./discovery-and-solution-design.md) for guided questioning.

### 2. Design — `spec.md` & `plan.md`
Translate `intent.md` into the **Semantic Experience Model**:

> **`Entity + Meaning + Context + Role + Scope + Knowledge + Allowed Actions`**

- **`spec.md`**: Inventory of MetaObjects (`app`, `enum`, `schema`, `entity`, `state_machine`, `data_form`, `view`, `query_builder`, `page`, `blueprint`, `event`, `event_action`, `flow`, `decision_table`, `menu`, `menu_item`, `experience`, `role`).
- **`plan.md`**: Canonical dependency build order, UUID allocation plan, parent-child bindings (`parentType` / `parentId`), and multi-app suite boundaries (`appId`).

### 3. Build — `manifest.json`
Use the `/platform4x` skill to generate a strict `PackageManifestSchema`-compliant **Marketplace Package (`manifest.json`)**:
- Follow canonical dependency order: App & Taxonomy → Shared Types → Entities & Rules → Party & Security → Queries, Forms, Views & Menus → Blueprints, Events, Flows, Decisions & State Machines → Experience & Knowledge.
- Keep newly created MetaObjects in **`draft`** status by default so changes are reviewable before activation.
- For 3–4+ apps described together in one document, default to **One Multi-App Package (Combined Suite)** unless independent customer installation is required.

### 4. Test — Deterministic Validation & Dry-Run
Replace manual line-by-line review with deterministic automated gates:
1. **Schema & Structural Gate**: Run `validate-package.mjs <path-to-manifest.json>` until it exits `0`.
2. **Pre-Publish Review Gate**: Complete the `/platform4x` `REVIEW.md` checklist (UUID v4 IDs, stringified `data`, object `dependencies[]`, top-level `parentType`/`parentId`, `defaultValue` strings, `ViewColumnSchema`, `query_builder` `select`/`RecId`/`RecVersion`).
3. **Environment Diff Gate**: Call `POST /packages/marketplace/:id/dry-run` to inspect creates, upgrades, and conflicts against target environment MetaObjects.

### 5. Deploy — Publish, Install & Version Governance
- Publish to the **Apps4x Store (Control Plane Marketplace)** via `POST /packages/marketplace/publish`.
- Install into target environments via `POST /packages/marketplace/:id/install` with snapshot creation enabled (`createSnapshot: true`).
- Promote MetaObjects strictly through the **Version Lifecycle**:
  - `Draft` → editable → **Activate** → `Active` (or **Deactivate** → `Inactive`).
  - `Active` → read-only → **Create New Version** → new `Draft` (carrying forward data from **Active → Draft → latest older version**).
  - `Inactive` → read-only → **To Draft** or **Activate**.

### 6. Maintain — Feedback Loop Back to Plan
- Runtime issues, user feedback, workflow bottlenecks, and package conflict diffs are fed back into `intent.md` and `spec.md`.
- Ship fixes and enhancements as a **new package version** (with automatic version upgrade detection and snapshot rollback), keeping previous versions intact and auditable.

---

## Artifact Checklist

| Stage | Artifact | Format | Gate / Verification |
|---|---|---|---|
| Plan | `intent.md` | Markdown | Stakeholder alignment on scope & roles |
| Design | `spec.md`, `plan.md` | Markdown | Semantic Experience Model & dependency order |
| Build | `manifest.json` | JSON (`PackageManifestSchema`) | Generated via `/platform4x` skill |
| Test | Validation & diff report | CLI / JSON | `validate-package.mjs` exits `0` + `dry-run` clean |
| Deploy | Published package + snapshot | Marketplace API | `publish` → `install` + `Active` MetaObjects |
| Maintain | Next-version `intent.md` / `spec.md` | Markdown | New `Draft` version; never mutate `Active` |
