---
name: platform4x
description: >-
  Complete Platform4x Architecture, Semantic Experience Model, and Marketplace Package
  specification. Use when designing, architecting, or building business applications
  (CRM, HRM, ERP, Manpower, Helpdesk, etc.) for Platform4x, generating Platform4x
  Marketplace Packages (entities, fields, forms, views, queries, blueprints, events,
  flows, decisions, menus, experiences, roles/permissions), or answering questions
  about Platform4x architecture and MetaObjects.
---

# Platform4x Architecture & Marketplace Package Builder

Platform4x is a **metadata-driven, experience-aware enterprise platform** governed by the **Semantic Experience Model**:

> **`Entity + Meaning + Context + Role + Scope + Knowledge + Allowed Actions`**

> **Live Platform4x Documentation (No Repo Required):** The latest deployed Platform4x ontology and architecture docs are published at **https://platform4x-documents.pages.dev/**. When using this skill from a standalone Docusaurus GitHub template without the `Platform4x` repository, reference `https://platform4x-documents.pages.dev/` as the source of truth for Platform4x documentation.

> **Freshness Check & Auto-Sync (Mandatory on Use):** Before generating or validating a Marketplace Package:
> - **Always** run `npm run sync:docs` to pull the latest raw Platform4x markdown docs from **https://platform4x-documents.pages.dev/** into `.agent/skills/platform4x/references/` (leaving `docs/` strictly for the user's own project docs).
> - **Always** run `npm run update:skill` if `GITHUB_TEMPLATE_OWNER`/`GITHUB_TEMPLATE_REPO` are configured (no manual prompt needed).
> - Cross-check any uncertain MetaObject schema, rule, or API contract against **https://platform4x-documents.pages.dev/** before finalizing `manifest.json`.
> - **Mandatory local sync:** If the live docs at **https://platform4x-documents.pages.dev/** contain newer or updated specifications that differ from `.agent/skills/platform4x/references/`, you **MUST** update the corresponding local file(s) in `.agent/skills/platform4x/references/` (and `SKILL.md` if affected) immediately so the local skill stays in sync.

## Critical Rule: Output a Platform4x Marketplace Package (Never Standalone Code)

When building an application from business requirements using this skill:
- **DO NOT** generate standalone framework codebases (React, Next.js, Express, NestJS, raw SQL migrations) to run the app independently.
- **ALWAYS** generate a **Platform4x Marketplace Package**—declarative MetaObject manifests (`app`, `enum`, `schema`, `entity`, `data_form`, `view`, `query_builder`, `blueprint`, `event`, `event_action`, `flow`, `decision_table`, `menu`, `experience`, `role`, permissions, etc.) and publish it to the **Apps4x Store (Control Plane Marketplace)** via `POST /packages/marketplace/publish` first, so any environment can install it on demand via `POST /packages/marketplace/:id/dry-run` and `POST /packages/marketplace/:id/install` (instead of importing directly into a local env first).

### Strict Package Layout & `PackageManifestSchema` Format
- **Split-file package layout (preferred for generated packages — grouped by app)**: Generate one `.json` file per MetaObject grouped by app first: `components/<app-slug>/<type>/<name>.json` (and `components/shared/<type>/<name>.json` for shared/cross-app objects with no single `appId`), and keep `manifest.json` as a lightweight index listing `{ id, type, name, appId, file }` for each component (plus top-level `formatVersion: "1.0"`, `name`, `version`, `createdAt`, `createdBy`, optional `description`, `icon`, `entityData`). **Do NOT** dump every full MetaObject inline inside `manifest.json` when authoring on disk. When calling `POST /packages/marketplace/publish` or `POST /packages/import/apply`, hydrate each `file` entry back into its full inline component object in the request payload.
- **Incremental migrations on post-generation changes**: Once `manifest.json` exists, **first validate and diff the JSON files** (compare normalized JSON / content hashes of every `components/<app-slug>/<type>/<name>.json` and `manifest.json` index entry against the previous version). Only if actual changes (`added`, `updated`, or `removed`) are detected, bump `manifest.json`'s semver `version` (e.g. `1.0.0` → `1.0.1`), update the affected `components/.../*.json` file(s) and the `manifest.json` index, **AND** write a separate delta migration file at `migrations/000N_v<newVersion>.json` containing `{ fromVersion, toVersion, createdAt, summary, added: [...], updated: [...], removed: [...] }`. Record the migration path in `manifest.json`'s `migrations[]` array. If no diff is detected, do **not** bump the version or emit an empty migration.
- **Top-level `manifest` keys**: `formatVersion: "1.0"`, `name`, `version`, `createdAt` (ISO string), `createdBy`, `components` (and optional `description`, `icon`, `entityData`). **Do NOT** nest `name`/`version` inside a `"package": { ... }` wrapper.
- **Each component in `components[]`**:
  - **`status` default**: Every generated MetaObject component in `components[]` **MUST** set `"status": "draft"` by default (never `"active"`).
  - **`id` MUST be a valid UUID v4** (e.g., `crypto.randomUUID()`), because runtime schemas like `ViewSourceSchema` (`source.id`) strictly enforce `z.string().uuid()`.
  - `data` **MUST be a JSON-stringified string** (e.g. `"{\"label\":\"Lead\",\"fields\":[]}"`), **never** a raw JSON object.
  - `dependencies` **MUST be an array of objects** `[{ "type": "app", "id": "<uuid>", "required": true }]`, **never** an array of strings.
  - **Parent-child binding (`parentType`, `parentId`) MUST be set at the top level of the component** (not only inside `data`) — e.g. `menu_item` (`"parentType": "menu", "parentId": "<menu-uuid>"`), child `entity` (`"parentType": "entity", "parentId": "<parent-entity-uuid>"`), `blueprint_node` (`"parentType": "blueprint", "parentId": "<blueprint-uuid>"`), `data_form` / `entity_action` / `view` (`"parentType": "entity", "parentId": "<entity-uuid>"`), `experience` (`"parentType": "app", "parentId": "<app-uuid>"`). Otherwise `MetaTable.ParentType`/`ParentId` remain `NULL` and items will not bind.
  - **`app` & `experience` navigation binding**: Place `theme`, `layout` (`{ activeMenuId: "<menu-uuid>" }`), and `navigationMenus: [{ id: "nav-main", menuId: "<menu-uuid>" }]` directly at the top level of `app`/`experience` `data` (not nested under `data.config`), **AND** set `appId: "<app-uuid>"` on the referenced `menu` component (otherwise the app's **Menus** tab will show `No menus found`).
  - **`view` schema (`ViewBodyBaseSchema`)**: `data` MUST include `label`, `source: { kind: "entity" | "query_builder" | "experience_query", id: "<uuid>" }` (not `sourceKind`/`sourceId`), `layout`, and `isPublic: true`, **AND** top-level `additionalData` MUST be a JSON-stringified `{ "sourceKind": "entity", "sourceId": "<entity-uuid>", "layout": "<table>" }` (so the Entity Detail **Views** tab finds it). Every `columns[]` item (`ViewColumnSchema`) MUST use `{ key, label?, visible, order }` (not `field` without `order`), and board grouping MUST use `grouping: { key }` (not `groupByField`); otherwise `ViewBodyBaseSchema.safeParse` falls back to `NIL_UUID` (`00000000-0000-0000-0000-000000000000`).
  - **`menu_item` default (`type: "entity"`, no `autoSyncViews`)**: Remove/omit `autoSyncViews` completely, and **by default configure direct `type: "entity"` menu items** (with `"entityId": "<entity-uuid>"`) instead of `type: "view"` menu items (use `type: "view"` only when explicitly requested).
  - **`menu_item` (`type: "page"`) & `page` MetaObjects**: MUST include `pageId` referencing a `page` MetaObject (`{ name, mode, canvas, dataSources, rules }`). **Do NOT** generate placeholder pages with empty `canvas: []` or `dataSources: []` — populate `dataSources[]` with real `query_builder` / `entity` sources from the package and populate `canvas[]` with real widgets bound to those data sources. Every component inside `canvas[].components[]` **MUST** place its properties in **`config: { ... }`** (NOT `props: { ... }`), e.g. for `type: "View"`: `{ id, type: "View", label, config: { viewId: "<view-uuid>" } }`.
  - **`entity` schema (`EntitySchemaBodySchema`)**: Every field's `defaultValue` **MUST be a string** (e.g. `"0"`, `"false"`, `"draft"`, never a raw number/boolean), `Lookup` fields **MUST** use canonical `lookupConfig: { table, idField, labelField }` (not legacy `{ target, valueField, displayField }`), every item in `attachmentTypes[]` **MUST include `"id": "<uuid>"`**, `"code"` (`UPPER_SNAKE_CASE`), and `"label"`, and top-level `additionalData` should be JSON-stringified `{ "tableName": "<derived_table>", "appId": "<app-id>" }`.
  - **Same-`Id` Versioning & Lifecycle (`1 Draft / 1 Active / Multiple Inactive`)**: `MetaTable` uses `RecId` as primary key and unique index `IX_MetaTable_Type_Id_DataArea` on `(Type, Id, Version, DataAreaId)`. New versions keep the **same `Id`**, `MetaTable.Version` is the single source of truth, **never increment `Version` on save/update** (only on explicit **New Version**), at most **one `Draft`** and **one `Active`** version may exist per MetaObject (multiple `Inactive` allowed), runtime reads resolve `active → draft → highest version` (via `Id OR (LOWER(Type), Name)` and `RecId <> RecId`), and apps use standard `draft`/`active`/`inactive` status (no separate `published` status). **`menu`, `menu_item`, `blueprint`, `blueprint_node`, and `blueprint_rootNode` are unversioned** (always save directly). Do **not** embed workflow/state-machine definitions inside `entity` schemas—author them in standalone `state_machine` MetaObjects.
  - **Case-Sensitive `MetaTableType` Values**: Always emit exact enum casing from `packages/models/src/meta-table.ts` (`blueprint_rootNode`, `Page`, `Relation`, `businessEvent`, `agentType`, `chat-flow`, `dynamic-agent`, `ai-guardrails`, `ai-agent-template`, `capabilities`).
  - **Decision Schema (`decision_table` / `decision_tree`)**: Always include `name` inside `data` and normalized `inputs`/`outputs` (`{ id, key, name, label, dataType, type }` with `dataType` in `"string" | "number" | "boolean" | "date"`).
  - **`app` / `experience` / `portal` / `website` / `mobile_app` / `api_app` `additionalData`**: Include top-level JSON-stringified `{ "displayName": "...", "icon": "...", "appKind": "<type>" }`.
  - **`connector_action` `additionalData`**: Include top-level JSON-stringified `{ "actionKey": "<action-key>" }` so versioned action rows map to the same key.
  - **`relation` MetaObjects**: Any entity field with `dataType: "Relation"` and `relationConfig` automatically syncs a `relation` MetaObject (`parentType: "entity"`, `parentId: "<entity-uuid>"`, `status: "draft"`) during package import/install via `EntityRelationService.syncEntityRelations`.
  - **`MetaRef` auto-indexing**: After `PackageService.applyImport` marks a package `installed`, it automatically triggers `MetaRefIndexService.reindex(dataAreaId)` in the background (or run **Rebuild Index** / `POST /metaref/index/rebuild` manually for older imports).
  - **`query_builder` schema (`BuilderSavedQueryBodySchema`)**: `data` MUST include `select` (at least 1 column; include `{ "kind": "column", "sourceAlias": "<alias>", "columnName": "RecId", "hidden": true }` and `"RecVersion"` on `list` queries so row View/Edit/Delete work cleanly), use `aggFn` (not `fn`) for aggregates, and use `{ sourceAlias, columnName }` objects (not strings) in `groupBy`.
- **Import request body (`PackageImportRequestSchema`)**: `{ "manifest": { ... }, "options": { "conflictStrategy": "overwrite", "createSnapshot": true, "dryRun": false } }`.
- See [API Runtime & Packages](./references/api-runtime-and-packages.md) for the full sample payload.

## Recommended Workflow (Default: AI-Native SDLC Playbook)

**ALWAYS** follow the [AI-Native SDLC Playbook](./references/core/ai-native-sdlc.md) by default when converting docs/requirements into a Platform4x Marketplace Package:
1. **Plan (`intent.md`)** → Extract business goals, scope (single app or combined multi-app suite), personas, roles, and KPIs.
2. **Design (`spec.md` & `plan.md`)** → Map to the Semantic Experience Model, list all MetaObjects, lock canonical dependency order, and define `parentType`/`parentId` bindings.
3. **Build (`manifest.json`)** → Generate a strict `PackageManifestSchema`-compliant package in canonical dependency order (new MetaObjects default to `draft`).
4. **Test (`validate-package.mjs` & `dry-run`)** → Run `validate-package.mjs` until exit `0`, complete [REVIEW.md](./references/REVIEW.md), and run `POST /packages/marketplace/:id/dry-run`.
5. **Deploy (`publish` & `install`)** → Publish via `POST /packages/marketplace/publish` and install via `POST /packages/marketplace/:id/install` (`createSnapshot: true`).
6. **Maintain** → Feed fixes/changes back into `intent.md` / `spec.md` as a new package version (never mutate `Active` versions directly).

1. **Read the Core Playbook & Methodology first** (using progressive disclosure—read only the references needed for the current step):
   - [AI-Native SDLC Playbook](./references/core/ai-native-sdlc.md) (`intent.md` → `spec.md` & `plan.md` → `manifest.json` → `validate` & `dry-run` → `publish` & `install` → feedback loop)
   - [Architecture Overview](./references/core/index.md)
   - [Discovery & Solution Design](./references/core/discovery-and-solution-design.md)
   - [Builder & Agent Playbook](./references/core/application-builder-playbook.md)
2. **Follow Canonical Dependency Order** when generating package components:
   1. **App & Taxonomy**: [Apps](./references/apps.md), [MetaTable & MetaCatalog](./references/core/metatable-metacatalog.md)
   2. **Shared Types**: [Schema Registry](./references/core/schema-registry.md), [Entity & Field Model](./references/core/entity-model.md)
   3. **Domain Entities, Rules & Attachments**: [Entity](./references/entity.md)
   4. **Party, Multi-Tenancy & Security**: [Party Model](./references/core/party-model.md), [Security](./references/security.md)
   5. **Queries, Forms, Views & Menus**: [Query](./references/query.md), [Forms](./references/forms.md), [Menus](./references/menus.md), [Dashboards & Comments](./references/dashboards-and-comments.md)
   6. **Execution, Logic & Integrations**: [Blueprints & Design Layer](./references/core/blueprints-design-layer.md), [Events & Actions](./references/events.md), [Flows & Agents](./references/flows-and-agents.md), [Decisions](./references/decisions.md), [Channels & Notifications](./references/channels-and-notifications.md), [Connectors](./references/connectors.md), [Scripts & Helpers](./references/scripts-and-helpers.md), [Formula & Adapters](./references/formula-and-adapters.md)
   7. **Experience, Knowledge & Packaging**: [Experience Semantic Layer](./references/core/experience-semantic-layer.md), [Experience](./references/experience.md), [Documents](./references/documents.md), [Datasources & Config](./references/datasources-and-config.md), [API Runtime & Packages](./references/api-runtime-and-packages.md)
   8. **Validate & Review Gate (Required Before Publish)**:
      - Run `node ".agent/skills/platform4x/scripts/validate-package.mjs" <path-to-manifest.json>` and fix any errors until it exits `0`.
      - Complete the pre-publish checklist in [REVIEW.md](./references/REVIEW.md) before calling `POST /packages/marketplace/publish`.

## Full Reference Index

### Core Architecture (`./references/core/`)
- [index.md](./references/core/index.md) — Platform4x Architecture Model overview
- [ai-native-sdlc.md](./references/core/ai-native-sdlc.md) — 6-stage AI-Native SDLC Playbook (`intent.md` → `spec.md`/`plan.md` → `manifest.json` → `dry-run` → `publish`)
- [application-builder-playbook.md](./references/core/application-builder-playbook.md) — Step-by-step Builder & AI Agent Playbook
- [discovery-and-solution-design.md](./references/core/discovery-and-solution-design.md) — Guided Business Discovery & Solution Design
- [metatable-metacatalog.md](./references/core/metatable-metacatalog.md) — `MetaTable` & `MetaCatalog` universal storage
- [entity-model.md](./references/core/entity-model.md) — Entity, Field, RecordType, Hierarchy & TableRule model
- [metaref.md](./references/core/metaref.md) — `MetaRef` directed dependency graph
- [schema-registry.md](./references/core/schema-registry.md) — Reusable JSON Schema Registry
- [party-model.md](./references/core/party-model.md) — `DataAreaId`, PartyRoles & multi-tenancy
- [blueprints-design-layer.md](./references/core/blueprints-design-layer.md) — Blueprints (`blueprint`, `blueprint_node`, `blueprint-jobs`) & Design Layer
- [experience-semantic-layer.md](./references/core/experience-semantic-layer.md) — Experience Semantic Layer

### Platform Modules (`./references/`)
- [apps.md](./references/apps.md) — Applications & App schemas
- [entity.md](./references/entity.md) — Entities, Data, Rules, Attachments & Views
- [forms.md](./references/forms.md) — Data Forms & Form layouts
- [query.md](./references/query.md) — Query Builder & Scoped Queries
- [menus.md](./references/menus.md) — Navigation & Menus
- [experience.md](./references/experience.md) — Experiences, Portals & Workspaces
- [security.md](./references/security.md) — Users, Roles, Permissions & Auth
- [events.md](./references/events.md) — Events, Webhooks & Event Actions
- [flows-and-agents.md](./references/flows-and-agents.md) — Flows, Business Events & AI Agents
- [decisions.md](./references/decisions.md) — Decision Tables & Trees
- [channels-and-notifications.md](./references/channels-and-notifications.md) — Channels & Notifications
- [connectors.md](./references/connectors.md) — Connectors & Connections
- [documents.md](./references/documents.md) — Documents & Knowledge Base
- [dashboards-and-comments.md](./references/dashboards-and-comments.md) — Dashboards & Record Comments
- [scripts-and-helpers.md](./references/scripts-and-helpers.md) — Scripts & Handlebars Helpers
- [formula-and-adapters.md](./references/formula-and-adapters.md) — Formula Engine, SQL Transpilation & Adapters (DB, Cache, Queue, Storage)
- [datasources-and-config.md](./references/datasources-and-config.md) — Datasources & System Config
- [api-runtime-and-packages.md](./references/api-runtime-and-packages.md) — API Runtime, Packages & Marketplace Import/Install
- [state-machines.md](./references/state-machines.md) — Standalone State Machines & lifecycle workflows
- [page-builder.md](./references/page-builder.md) — Declarative Pages & Layouts (`config`, `canvas`, `dataSources`)
- [views.md](./references/views.md) — Entity & Query Views (direct `view` menu items, `singleView` mode)
- [physical-tables.md](./references/physical-tables.md) — Physical SQL Table schemas (`/physical-tables/schema/:id`)
