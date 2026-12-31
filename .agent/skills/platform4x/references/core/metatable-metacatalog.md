---
id: metatable-metacatalog
title: MetaTable & MetaCatalog
sidebar_label: MetaTable & MetaCatalog
sidebar_position: 2
description: Universal metadata object storage, MetaTableType taxonomy, organizational primitives, and MetaCatalog file-backed indexing.
---

# MetaTable & MetaCatalog

`MetaTable` is the universal metadata registry of Platform4x. Every declarative artifact in the platform is stored as a row in `MetaTable` and typed by `MetaTableType`. `MetaCatalog` complements `MetaTable` by providing a file-backed, indexed projection of definition metadata when running in `files` store mode.

---

## 1. The `MetaTable` Schema

Each row in `MetaTable` (`apps/api/src/schema.ts`, `packages/models/src/meta-table.ts`) combines universal identity, hierarchy, versioning, tenant isolation, and taxonomy columns:

| Column / Field | Type | Description |
| :--- | :--- | :--- |
| `Id` (`id`) | `string` (max 255) | Unique identifier within `(Type, DataAreaId)` |
| `Type` (`type`) | `MetaTableType \| string` | Discriminator identifying the MetaObject kind |
| `Name` (`name`) | `string` (max 255) | Unique programmatic name within `(Type, DataAreaId)` |
| `Data` (`data`) | `string \| null` | JSON-serialized payload specific to `Type` |
| `AdditionalData` (`additionalData`) | `string \| null` | Lightweight JSON metadata for list/index queries |
| `Version` (`version`) | `number \| null` | Current version number (`DECIMAL(18,3)` in SQL) |
| `PreviousVersion` (`previousVersion`) | `number \| null` | Prior version number for revision tracking |
| `Status` (`status`) | `string \| null` | Lifecycle state (e.g., `active`, `draft`) |
| `ParentType` (`parentType`) | `string \| null` | Parent MetaObject type (e.g., `connector`, `blueprint`) |
| `ParentId` (`parentId`) | `string \| null` | Parent MetaObject `Id` |
| `AppId` (`appId`) | `string \| null` | Owning application identifier (default `"platform"`) |
| `DataAreaId` (`dataAreaId`) | `string` (max 50) | Tenant isolation key (default `PLATFORM_DEFAULT_DATA_AREA_ID`) |
| `GroupId` (`groupId`) | `string \| null` | Optional UUID of a `group` MetaObject (single group per object) |
| `CapabilityIds` (`capabilityIds`) | `string \| null` | JSON array of `capabilities` MetaObject IDs |
| `Tags` (`tags`) | `string \| null` | JSON array of `tag` MetaObject IDs |
| `RecId` / `RecVersion` | `number` | Auto-incrementing record key and optimistic concurrency version |
| `CreatedDatetime` / `CreatedBy` | `string \| null` | Creation audit timestamp and actor |
| `ModifiedDatetime` / `ModifiedBy` | `string \| null` | Last modification audit timestamp and actor |

### Uniqueness & Indexes

`MetaTable` enforces two composite unique constraints per tenant:
- `(Type, Id, DataAreaId)` — unique object identity
- `(Type, Name, DataAreaId)` — unique programmatic name per type and tenant

Additional indexes cover `Id`, `Type`, `(ParentType, ParentId)`, and `DataAreaId`.

---

## 2. `MetaTableType` Taxonomy

`MetaTableType` (`packages/models/src/meta-table.ts`) defines over 60 built-in object types across platform domains:

| Domain | `MetaTableType` Values |
| :--- | :--- |
| **Data & Schema** | `entity`, `enum`, `schema`, `datasource`, `query_builder`, `query_action`, `query_action_assignment` |
| **UI & Experience** | `app`, `portal`, `workspace`, `experience`, `website`, `website_template`, `mobile_app`, `mobile_screen`, `mobile_notification`, `view`, `form`, `data_form`, `form_folder`, `menu`, `menu_item`, `app_nav`, `app_setting`, `document_folder` |
| **Actions & Automation** | `flow`, `chat-flow`, `flow_run`, `event`, `businessEvent`, `event_action_group`, `event_action_condition`, `event_action`, `entity_action`, `entity_action_assignment`, `action_template`, `script`, `handlebars_helper` |
| **Decisions** | `decision_table`, `decision_tree`, `decision_table_data`, `decision_tree_data` |
| **AI & Agents** | `agent`, `agentType`, `dynamic-agent`, `skill`, `ai-guardrails`, `ai-agent-template` |
| **Integrations & APIs** | `connector`, `connector_action`, `connector_action_assignment`, `experience_action_assignment`, `connection`, `channel`, `api_app`, `api_policy`, `api_key` |
| **Design & Blueprints** | `blueprint`, `blueprint_node`, `blueprint_event`, `design`, `design_version`, `design_object` |
| **Taxonomy & Config** | `group`, `tag`, `capabilities`, `system_config`, `other` |

### Parent-Child Hierarchies

Several MetaObjects use `parentType` and `parentId` to form structural trees:

```mermaid
flowchart LR
  C["connector"] -->|"parentType='connector'"| CA["connector_action"]
  BP["blueprint"] -->|"parentType='blueprint'"| BPN["blueprint_node"]
  BPN -->|"parentType='blueprint_node'"| BPE["blueprint_event"]
  U["user"] -->|"parentType='user'"| CONN["connection"]
```

---

## 3. Organizational Primitives (`Group`, `Tag`, `Capability`)

Platform4x models cross-cutting classification as first-class `MetaTable` rows:

- **`group`** (`GroupDataSchema`): A single container an object can belong to via `groupId`. Payload carries `displayName`, `description`, `icon`, and `color`.
- **`tag`** (`TagDataSchema`): Labels applied in a many-to-many fashion via the `tags` JSON array. Payload carries `label`, `color`, and `icon`.
- **`capabilities`** (`CapabilityDataSchema`): Capability taxonomy labels referenced via `capabilityIds`. Payload carries `label`, `description`, `color`, and `icon`.

---

## 4. `MetaCatalog` (`META_STORE` Modes)

`MetaCatalog` (`packages/models/src/meta-catalog.ts`) supports two metadata storage modes (`MetaStoreMode = "database" | "files"`):

1. **Secret & SQL-Only Partitioning**:
   - `SECRET_META_TYPES` (`connection`, `api_key`, `flow_run`) **never** become catalog files.
   - `SQL_ONLY_META_TYPES` extends `SECRET_META_TYPES` with `decision_table_data` and `decision_tree_data`—these always remain in SQL.
   - `META_SECRET_REDACT_KEYS` (`clientSecret`, `refreshToken`, `password`, `privateKey`, `accessToken`, `apiKey`) are stripped/redacted when building catalog outputs.
2. **Definition Types (`DEFINITION_META_TYPES`)**:
   - All declarative types (plus `"document"`, `"notification-template"`, `"notification-workflow"`) are written to `FileStorage` when `META_STORE=files`.
3. **Generational Indexing & Hot Shards**:
   - `MetaCatalogCurrent` tracks the active `generation` and `updatedAt`.
   - `MetaCatalogManifest` records `catalogVersion`, `dataAreaId`, object counts by type, and applied `redactions`.
   - `MetaCatalogIndex` provides pre-computed lookup maps: `byType`, `byParent`, `byAppId`, `byName`, `byTag`, and `byGroupId`.
   - `HOT_SHARD_META_TYPES` (`entity`, `view`, `menu`, `menu_item`, `app`, `event`, `event_action`, `event_action_group`, `event_action_condition`) are grouped for fast runtime loading.
