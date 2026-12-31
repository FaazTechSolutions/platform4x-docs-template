---
id: datasources-and-config
title: DataSources, Action Templates & System Config
sidebar_label: DataSources & Config
sidebar_position: 15
description: Code-mirrored reference for Platform4x DataSources (datasource, data-source.ts), Action Templates (action_template, /action-templates), and System Config (system_config, /system-config).
---

# DataSources, Action Templates & System Config

Platform4x provides reusable data bindings (`datasource`), parameterized action presets (`action_template`), and runtime configuration overrides (`system_config`).

---

## 1. DataSources (`datasource` & `packages/models/src/data-source.ts`)

`DataSourceConfigSchema` defines reusable data bindings used by `DropDown` / `Lookup` entity fields, forms, and UI components:

| `DataSourceType` | Config Schema | Key Fields |
| :--- | :--- | :--- |
| **`"static"`** | `StaticDataSourceConfigSchema` | `items: Array<{ label, value }>` |
| **`"entity"`** | `EntityDataSourceConfigSchema` | `entityId`, `action` (`"list"` \| `"single"`), `pageSize`, `page`, `sortBy`, `sortDir`, `filters[]`, `recordType` |
| **`"connector"`** | `ConnectorDataSourceConfigSchema` | `connectorId`, `connectionId?`, `action`, `input` |
| **`"query"`** | `QueryDataSourceConfigSchema` | `queryId`, `params` |
| **`"api"`** | `ApiDataSourceConfigSchema` | `url`, `method` (`"GET"` \| `"POST"`), `headers`, `body` |
| **`"view"`** | — | Binds to a saved `view` MetaObject |

`DataSourceConfigSchema` also specifies `key`, `refreshInterval?`, and `mapping` (`labelField` default `"name"`, `valueField` default `"id"`).

---

## 2. Action Templates (`action_template` & `/action-templates`)

Defined in `packages/models/src/action-template-schemas.ts` and served by `apps/api/src/routes/action-templates.ts`:

- **`ActionTemplateBodySchema`**:
  - `actionType`: `"entity"` \| `"connector"` \| `"flow"` (default `"entity"`)
  - Target references: `entityId?`, `dataFormId?`, `connectorId?`, `actionName?`, `connectionId?`, `flowId?`
  - `configMode`: `"manual"` \| `"profile"` (`flowProfileId?`)
  - `fields`: `ActionTemplateFieldSchema[]` (`fieldName`, `templateValue`)
  - `parameters` & `parameterJsonSchemaRoot`: Typed input parameters (draft 2020-12 compatible)
- **Endpoints (`/action-templates`)**: `GET /`, `GET /:id` (`entity:read`), `POST /` (`entity:create`), `PUT /:id` (`entity:update`), `DELETE /:id` (`entity:delete`).

---

## 3. System Config (`system_config` & `/system-config`)

Managed as `MetaTableType.SYSTEM_CONFIG` (`"system_config"`) via `apps/api/src/routes/system-config.ts`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /system-config` | `system:read` | List database configuration overrides (`listDatabaseValues`) |
| `GET /system-config/:key` | `system:read` | Get a single configuration value by `key` |
| `PUT /system-config/:key` | `system:manage` | Set or update a configuration override |
| `DELETE /system-config/:key` | `system:manage` | Delete a configuration override |

*(Note: `MetaTableType.OTHER = "other"` serves as the fallback discriminator for untyped/custom `MetaTable` entries.)*
