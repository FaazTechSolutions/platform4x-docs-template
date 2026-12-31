---
id: api-runtime-and-packages
title: API Runtime, Live Flow & Packages
sidebar_label: API Runtime & Packages
sidebar_position: 18
description: Code-mirrored guide to Platform4x HTTP headers, error formats, live app bootstrap with navigation & RBAC, and Packages export/import/rollback (/packages).
---

# API Runtime, Live Flow & Packages

This guide documents how clients, apps, and AI agents call `apps/api` at runtime, handle navigation and RBAC in a live application, and package/deploy MetaObjects across environments via `/packages`.

---

## 1. Runtime Headers & Error Format (`apps/api/src/app.ts`)

| Header | Purpose |
| :--- | :--- |
| `Authorization` | `Bearer <accessToken>` JWT issued by `/auth/login` or `/auth/refresh` |
| `x-tenant-id` | Tenant `DataAreaId` (defaults to `DEFAULT_DATA_AREA_ID = "default"`) |
| `x-app-id` | Optional App UUID or slug for app-scoped RBAC checks (`getRequestAppId`) |
| `x-party-id` | Active party ID for party-scoped experiences/portals |
| `X-Internal-Service-Key` | Internal service-to-service key (authenticates as `system-service`) |
| `If-Match` | Optimistic concurrency version header |

### Standard Error Responses

- `401 Unauthorized`: `{ "error": "unauthorized", "message": "Authentication required" }`
- `403 Forbidden`: `{ "error": "permission_denied", "message": "Missing permission: <resource>:<action>" }`
- `400 / 404 / 409`: `{ "error": "<code>", "message": "<details>" }`

---

## 2. Live Application Bootstrap: Navigation, Party & RBAC Flow

When a live Platform4x app, portal, or experience loads, it executes this sequence:

```mermaid
sequenceDiagram
  participant UI as App / Portal UI
  participant API as Platform4x API
  UI->>API: POST /auth/login (or /auth/login/portal)
  API-->>UI: accessToken, refreshToken, user
  UI->>API: GET /apps/:id/init (Authorization, x-tenant-id, x-app-id)
  API-->>UI: app config, theme, layout, nav tree (filtered by requiredPermission)
  UI->>API: POST /apps/:id/resolve-party
  API-->>UI: { party, autoSelected } (x-party-id)
  UI->>API: GET /entities/data/:entityId?page=1&pageSize=20
  API-->>UI: PaginatedEntityResult (tenant + RBAC enforced)
```

---

## 3. Packages & Deployment (`/packages`)

Implemented in `packages/models/src/package-manifest.ts` and `apps/api/src/routes/packages.ts` (`Packages`, `PackageComponents`, `PackageSnapshots` tables):

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /packages/components/candidates` | `packages:read` | List exportable MetaObjects |
| `POST /packages/components/analyze` | `packages:read` | Analyze component dependencies |
| `GET /packages/entities/:entityId/data-count` | `packages:read` | Count entity rows for optional data bundling |
| `GET /packages` / `GET /packages/:id` | `packages:read` | List / inspect packages |
| `POST /packages` | `packages:create` | Create package definition |
| `POST /packages/:id/export` / `POST /packages/:id/publish` | `packages:export` | Export manifest (`formatVersion: "1.0"`) / publish |
| `POST /packages/import/dry-run` | `packages:import` | Preview diff (`add`, `update`, `unchanged`, `conflicts`, `ddlChanges`) |
| `POST /packages/import/apply` | `packages:import` | Apply package (`PackageImportRequestSchema`: `{ manifest, options }`) |
| `POST /packages/:id/rollback` | `packages:rollback` | Roll back using `PackageSnapshots` |
| `GET /packages/marketplace/packages` / `POST /packages/marketplace/:id/install` | `packages:read` / `packages:import` | Browse & install marketplace packages |
| `POST /packages/marketplace/publish` | `packages:export` | Publish a `PackageManifest` JSON directly to the Control Plane **Apps4x Store** without importing into the local environment first |

### Recommended Marketplace Flow (`Publish First → Install on Demand`)

1. **Generate `manifest.json`** matching `PackageManifestSchema`.
2. **Publish to Apps4x Store (Control Plane Marketplace)** via `POST /packages/marketplace/publish` (accepts `{ manifest }` or a raw `PackageManifest`). This uploads the package to the Control Plane without touching your local tenant database.
3. **Install into any environment** on demand via **Apps4x Store** (`POST /packages/marketplace/:id/dry-run` → `POST /packages/marketplace/:id/install`), or import locally via `POST /packages/import/dry-run` → `POST /packages/import/apply`.

### Sample Package Import Request (`POST /packages/import/dry-run` & `POST /packages/import/apply`)

Validated by `PackageImportRequestSchema` (`packages/models/src/package-manifest.ts`):
- `manifest` requires top-level `formatVersion: "1.0"`, `name`, `version`, `createdAt`, `createdBy`, and `components` (replace `my-app-package` / `my-app` / `primary_record` with your target domain such as HRM, Security, CRM, ERP, or Helpdesk).
- **Split-file package layout (default for generation — grouped by app)**: Write each MetaObject to its own file grouped by app first at `components/<app-slug>/<type>/<name>.json` (and `components/shared/<type>/<name>.json` for shared/cross-app objects), and keep `manifest.json` as an index referencing `{ id, type, name, appId, file }` for each object (instead of inlining every MetaObject inside `manifest.json`). When calling `POST /packages/marketplace/publish` or `POST /packages/import/apply`, hydrate each `file` entry into the full inline component payload.
- **Incremental migrations (versioned changes after initial generation)**: After `manifest.json` is generated once, for any subsequent change:
  1. **Validate & detect JSON changes first**: Diff normalized JSON / content hashes of `components/<app-slug>/<type>/<name>.json` against the previous version. If there are no `added`, `updated`, or `removed` changes, do **not** bump the version or generate an empty migration.
  2. Bump `manifest.json`'s semver `version` (e.g., `1.0.0` → `1.0.1`).
  3. Update the changed `components/<app-slug>/<type>/<name>.json` file(s) and `manifest.json` index.
  4. Write a separate delta migration file at `migrations/000N_v<newVersion>.json` (`{ fromVersion, toVersion, createdAt, summary, added, updated, removed }`) and register it in `manifest.json`'s `migrations[]` list so version upgrades can be reviewed and published to the Apps4x Store.
- **Default `status: "draft"`**: Every generated MetaObject component in `components[]` **must** default to `"status": "draft"` (never `"active"`). Package import/install also defaults omitted statuses to `"draft"`.
- **Valid UUID v4 IDs**: Every component `id` (and cross-referenced `source.id`, `parentId`, `entityId`, `menuId`) **must be a valid UUID v4** because schemas such as `ViewSourceSchema` strictly enforce `z.string().uuid()`.
- Each component's `data` **must be a JSON-stringified string**, and `dependencies` must be an array of `{ type, id?, name?, required? }` objects.
- Parent-child relationships (`parentType`, `parentId`) **must be set on the top-level component** (e.g. `menu_item` → `parentType: "menu"`, `parentId: "<menu-uuid>"`; `data_form` / `entity_action` / `view` → `parentType: "entity"`, `parentId: "<entity-uuid>"`; `experience` → `parentType: "app"`, `parentId: "<app-uuid>"`) so `MetaTable.ParentType` / `MetaTable.ParentId` bind properly.
- **`app` & `experience` navigation**: Place `theme`, `layout` (`{ activeMenuId: "<menu-uuid>" }`), and `navigationMenus: [{ id: "nav-main", menuId: "<menu-uuid>" }]` at the top level of `data` (not nested under `data.config`).
- **`view` (`ViewBodyBaseSchema`)**: `data` must include `label`, `source: { kind, id }` (not `sourceKind`/`sourceId`), `layout`, and `isPublic: true`, **and** top-level `additionalData` must be a JSON-stringified `{"sourceKind":"entity","sourceId":"<entity-uuid>","layout":"<table>"}` (so the Entity Detail **Views** tab finds it). Every item in `columns[]` (`ViewColumnSchema`) **must** use `{ key, label?, visible, order }` (not `field` without `order`), and board grouping **must** use `grouping: { key }` (`ViewGroupingSchema`, not `groupByField`); otherwise `ViewBodyBaseSchema.safeParse` falls back to `NIL_UUID` (`00000000-0000-0000-0000-000000000000`) and `layout: "table"`.
- **App navigation binding**: On `app` / `experience` components, place `theme`, `layout` (`{ activeMenuId: "<menu-uuid>" }`), and `navigationMenus: [{ id: "nav-main", menuId: "<menu-uuid>" }]` at the top level of `data`, **and** set `appId: "<app-uuid>"` on the referenced `menu` component so it appears under the app's **Menus** tab.
- **Explicit `view` menu items (default)**: Do **not** set `autoSyncViews: true` on `entity` menu items by default. Configure explicit `type: "view"` menu items with `"viewId": "<view-uuid>"` directly in the menu (and set `"autoSyncViews": false` if using a `type: "entity"` menu item).
- **`page` MetaObjects (no empty shells, use `config` not `props`)**: Generated `page` components (`{ name, mode, canvas, dataSources, rules }`) must **not** leave `canvas: []` or `dataSources: []` empty. Populate `dataSources[]` with real `entity` / `query_builder` sources from the package and `canvas[]` with real widgets bound to them. Every component inside `canvas[].components[]` **must** use **`config: { ... }`** (not `props: { ... }`) — for example, `type: "View"` requires `config: { viewId: "<view-uuid>" }` (otherwise `PagePreview` cannot read `comp.config.viewId`).
- **Required `additionalData` summary fields** (also auto-populated on package import/install when omitted):
  - `entity`: `{"tableName":"<derived_table>","appId":"<app-id>"}`
  - `app` / `experience` / `portal` / `website` / `mobile_app` / `api_app`: `{"displayName":"...","icon":"...","appKind":"<type>"}`
  - `connector_action`: `{"actionKey":"<action-key>"}`
- **`relation` MetaObject sync**: When importing/installing an `entity` component containing `dataType: "Relation"` fields, `PackageService` automatically runs `EntityRelationService.syncEntityRelations(...)` to create/update the corresponding `relation` MetaObjects (`parentType: "entity"`, `parentId: "<entity-uuid>"`, `status: "draft"`).
- **Metadata Reference indexing**: After a package import/install finishes, `PackageService` triggers `MetaRefIndexService.reindex(dataAreaId)` in the background so imported MetaObjects and their dependency graph appear in **Metadata Reference**.
- **`menu_item` (`type: "page"`)**: Must include `pageId` referencing a `page` MetaObject (`{ name, mode, canvas, dataSources, rules }`); otherwise the runtime renders `"Page nav item is missing pageId."`.
- **`query_builder` (`BuilderSavedQueryBodySchema`)**: `data` must include `select` (at least 1 column), `aggFn` (not `fn`) for aggregates, `{ sourceAlias, columnName }` objects in `groupBy`, and `DecisionConditionGroupSchema` (`{ id, operator, left: { kind: "field", ref }, right: { kind: "literal", value, dataType } }`) for `where.rules`.
- Import options sit under `options` (`conflictStrategy`: `"fail" | "overwrite" | "skip"`, `createSnapshot`, `dryRun`).

```json
{
  "manifest": {
    "formatVersion": "1.0",
    "name": "my-app-package",
    "version": "1.0.0",
    "description": "Domain-specific Platform4x Marketplace Package",
    "createdAt": "2026-12-17T12:00:00.000Z",
    "createdBy": "system",
    "components": [
      {
        "id": "app-my-app",
        "type": "app",
        "name": "my-app",
        "appId": "my-app",
        "status": "active",
        "data": "{\"appKind\":\"app\",\"slug\":\"my-app\",\"displayName\":\"My Application\",\"layout\":{\"activeMenuId\":\"menu-my-app-main\"},\"navigationMenus\":[{\"id\":\"nav-main\",\"menuId\":\"menu-my-app-main\"}]}",
        "dependencies": []
      },
      {
        "id": "ent-primary-record",
        "type": "entity",
        "name": "primary_record",
        "appId": "my-app",
        "status": "active",
        "data": "{\"label\":\"Primary Record\",\"fields\":[]}",
        "dependencies": [
          { "type": "app", "id": "app-my-app", "required": true }
        ]
      }
    ]
  },
  "options": {
    "conflictStrategy": "overwrite",
    "createSnapshot": true,
    "dryRun": false
  }
}
```


## MetaObject Versioning & Same-ID Rules

Platform4x keeps a **stable `Id` across all versions** of a MetaObject so forms, entities, menus, views, pages, and relations never break or need manual re-linking when a new version is activated.

- **Database Index**: `MetaTable`'s primary key is `RecId`. The unique index `IX_MetaTable_Type_Id_DataArea` is on **`(Type, Id, Version, DataAreaId)`** across SQLite, PostgreSQL, and MSSQL so multiple versions can share the same `Id`.
- **Lifecycle Constraint (`1 Draft / 1 Active / Multiple Inactive`)**:
  - At most **one `Draft`** version per MetaObject at any time (`createNewVersion()` and `transitionStatus(..., "draft")` reject duplicates).
  - At most **one `Active`** version per MetaObject at any time (activating a version automatically demotes any other `Active` sibling to `inactive` by `RecId`).
  - Multiple **`Inactive`** historical versions are allowed.
- **Exact Row Targeting (`RecId`)**: Updates (`UPDATE MetaTable ... WHERE RecId = ?`) and status transitions (`POST /metatable/:id/status` with `{ status, version }`) target the specific sibling row by `RecId` so editing or toggling `v2 Draft` never overwrites `v1 Active`.
- **Preferred Version Resolution**: Runtime reads (`getByIdOrCode()`, `getResolved()`, `AppService.getNav()`, `GET /entities/schema/:id`, `GET /metatable/:id`) use `resolvePreferredVersion()` in order: **`active` → `draft` → highest `version` → highest `RecId`**.
- **Version-Specific Reads**: Studio editors pass `?version=<num>` on `GET /metatable/:id`, `GET /entities/schema/:id`, and `GET /apps/:id` (with `?exact=1` available when an exact row lookup by `Id` is required).
- **Menus & Shared Children**: When `createNewVersion()` creates a new version with the same `Id`, `menu_item` rows are already shared (`created.id !== existing.id` guards against duplicating items). `listMenus()` / `listMenusPaginated()` deduplicate sibling versions by `Id`.
- **Canonical `lookupConfig` Keys**: Generated `Lookup` entity fields must use `{ table, idField, labelField }` (not legacy `{ target, valueField, displayField }`).
- **Authoritative `version` Field**: The `MetaTable.Version` column is the single source of truth (`entry.version`); do not rely on a nested `version` property inside `Data` JSON.
- **Unified App Lifecycle**: Apps (`app`, `system_app`, `workspace`) use the standard MetaObject status lifecycle (`draft` / `active` / `inactive`) via `<MetaVersionControl />`—do not emit or depend on a separate `published` status.
- **Menus & Blueprints Are Unversioned**: `menu`, `menu_item`, `blueprint`, `blueprint_node`, and `blueprint_rootNode` MetaObjects do **not** use `<MetaVersionControl />` or Draft-only save guards; edits always save directly to the live tree.
- **No Auto-Sync View Checkboxes (Default to `type: "entity"`)**: The `"Automatically sync & display..."` checkboxes were removed from `MenuEditorPage` and `InlineNavItemCreator`. In generated packages, **do not use `autoSyncViews`** and **default to direct `type: "entity"` `menu_item`s** (with `entityId: "<entity-uuid>"`) instead of `type: "view"` menu items (use `type: "view"` only when explicitly requested).
- **Same-`Id` Deduplication & Resolution**: `buildPreferredVersionCondition()`, `appendPreferredVersionCondition()`, `listVersions()`, and `resolvePreferredVersion()` all match siblings by `Id OR (LOWER(Type) = LOWER(Type) AND Name = Name)` and compare rows by `RecId <> RecId` (never `Id <> Id`).
- **Page Builder Read-Only Guard**: `PageBuilderPage` disables **SAVE** when explicitly viewing a non-Draft version (`?version=<num>` with `status !== "draft"`).

## Case-Sensitive `MetaTableType` Values (`packages/models/src/meta-table.ts`)

Always emit the **exact** casing from `MetaTableType` when generating packages:
- `blueprint_rootNode` *(NOT `blueprint_root_node`)*
- `Page` *(capital `P`, NOT `page`)*
- `Relation` *(capital `R`, NOT `relation`)*
- `businessEvent` *(camelCase, NOT `business_event`)*
- `agentType` *(camelCase, NOT `agent_type`)*
- `chat-flow`, `dynamic-agent`, `ai-guardrails`, `ai-agent-template` *(hyphens, NOT underscores)*
- `capabilities` *(plural, NOT `capability`)*
- **Never Increment `Version` on Save/Update**: Saving edits on a `Draft` MetaObject (`app`, `experience`, `decision_table`, `decision_tree`, `query_builder`, `script`, etc.) updates that version row in place—`Version` **only** increases when calling `createNewVersion()` (**New Version**). Never overwrite a `Draft` row's status with an `Active` sibling's status on save.
- **Decision Schema Canonical Fields**: `decision_table` / `decision_tree` `data` must include `name` and normalized `inputs`/`outputs` entries (`{ id, key, name, label, dataType, type }` where `dataType` is `"string" | "number" | "boolean" | "date"`).
- **Full `?version=<num>` Query Support**: Exact version reads are supported across `GET /metatable/:id`, `GET /entities/schema/:id`, `GET /apps/:id`, `GET /decisions/:id`, `GET /query-builders/:id`, and `GET /scripts/:id`.
