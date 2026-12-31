---
id: query
title: Query Builder, Engine & Actions
sidebar_label: Query
sidebar_position: 6
description: Code-mirrored reference for Platform4x Query Builder (builder & raw SQL modes), Query Engine (packages/query-engine), /query-builders API, and Query Actions (/queries/actions).
---

# Query Builder, Engine & Actions

Platform4x queries are defined in `packages/models/src/query-builder-schemas.ts` and `query-action-schemas.ts`, compiled and sanitized cross-dialect by `packages/query-engine/src/`, and served via `/query-builders` (`apps/api/src/routes/query-builders.ts`) and `/queries/actions` (`apps/api/src/routes/query-actions.ts`).

---

## 1. Saved Query Storage Modes (`SavedQueryPayloadSchema`)

Every `query_builder` MetaTable row stores one of two `storageKind` variants:

| `storageKind` | Schema | Description |
| :--- | :--- | :--- |
| **`"builder"`** | `BuilderSavedQueryBodySchema` | Visual JSON query AST (`primarySource`, `joins`, `ctes`, `select`, `windowFns`, `where`, `groupBy`, `having`, `orderBy`, `distinct`, `rowLimit`, `params`, `pagination`) |
| **`"raw"`** | `RawSavedQueryBodySchema` | Stored `SELECT` / `WITH … SELECT` SQL text (`max 100,000` chars) with positional `?` placeholders matching `params[]` |

Both modes declare `queryType`:
- **`"list"`**: Executes with pagination and a `COUNT(*)` total query. When backing a `view` (`primarySource.kind === "entity"`, no `groupBy`), `ViewService` automatically injects hidden `RecId` and `RecVersion` columns if not already selected so row **View / Edit / Delete** operations have the record ID and optimistic-concurrency version.
- **`"aggregate"`**: Executes as a single result set with a row cap (no `COUNT(*)` wrapper).

---

## 2. Builder AST & Capabilities (`QueryBuilderBodySchema`)

- **Sources (`QuerySourceSchema`)**: `kind`: `"entity"` \| `"raw_table"` \| `"subquery"` (recursive `QueryBuilderBodySchema`), bound to an `alias`.
- **Joins (`QueryJoinSchema`)**: `INNER`, `LEFT`, `RIGHT`, `FULL`, `CROSS`, `SELF` with `JoinConditionSchema` (`eq`, `neq`, `gt`, `gte`, `lt`, `lte`) and optional `extraWhere` (`DecisionConditionGroup`).
- **CTEs (`QueryCTESchema`)**: Named Common Table Expressions with `recursive` flag and nested `body`.
- **Select (`QuerySelectColumnSchema`)**: Discriminated union on `kind`:
  - `"column"`: `sourceAlias`, `columnName`, `alias?`, `label?`, `hidden`
  - `"aggregate"`: `COUNT`, `COUNT_DISTINCT`, `SUM`, `AVG`, `MIN`, `MAX`, `FIRST`, `LAST`, `MEDIAN`, `STDDEV`, `VARIANCE`, `STRING_AGG`, `ARRAY_AGG`, `JSON_AGG`
  - `"expression"`: `expression`, `alias`, `label?`
- **Window Functions (`WindowFunctionSchema`)**: `ROW_NUMBER`, `RANK`, `DENSE_RANK`, `LAG`, `LEAD`, `SUM_OVER`, `AVG_OVER`, `COUNT_OVER` with `partitionBy`, `orderBy`, `offset`, `defaultVal`.
- **Parameters & Options (`SavedQueryOptionsSchema`)**:
  - `params`: `QueryParam[]` (can be driven by a Schema Registry row via `parameterSchemaMetaTableId` or inline `parameterJsonSchemaRoot`).
  - `persistLastUsedValues`: Persists last-used parameter values per user into `FlowRuns` for UI prefill (`GET /query-builders/:id/last-used-params`).

---

## 3. Cross-Dialect Query Engine (`packages/query-engine/src/`)

```mermaid
flowchart LR
  AST["Builder AST / Raw SQL"] --> SAN["sanitizer.ts<br/>(SQL injection & identifier guards)"]
  SAN --> ASM["query-assembler.ts<br/>(cte, join, select, group-by, order-by, condition-transpiler)"]
  ASM --> DIA["dialect.ts & entity-column-sql.ts<br/>(SQLite/D1, PostgreSQL, MSSQL)"]
  DIA --> EXE["query-executor.ts<br/>(QueryExecuteResult + type-inference.ts)"]
```

`QueryExecuteResultSchema` returns `columns` (`QueryColumnMeta`: `alias`, `label`, `dataType`, `kind`, `aggFn?`), `rows`, `total?`, `page?`, `pageSize?`, `executedAt`, `durationMs`, `dialect`, and optional `debugSql` / `debugCountSql`.

---

## 4. Query Builder API (`/query-builders`)

Implemented in `apps/api/src/routes/query-builders.ts`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /query-builders` | `query_builders:read` | List saved queries |
| `GET /query-builders/:id` | `query_builders:read` | Get single saved query |
| `POST /query-builders` | `query_builders:create` | Create saved query (`CreateQueryInputSchema`) |
| `PUT /query-builders/:id` | `query_builders:update` | Update saved query (`UpdateQueryInputSchema`) |
| `DELETE /query-builders/:id` | `query_builders:delete` | Delete saved query |
| `POST /query-builders/:id/duplicate` | `query_builders:create` | Duplicate a saved query |
| `POST /query-builders/:id/validate` | `query_builders:read` | Validate query definition |
| `POST /query-builders/:id/execute` | `query_builders:execute` | Execute saved query (`QueryExecuteRequestSchema`: `params`, `pagination?`, `bodyOverride?`) |
| `POST /query-builders/execute` | `query_builders:execute` | Execute ad-hoc builder query payload |
| `POST /query-builders/execute-raw` | `query_builders:execute` | Execute ad-hoc raw SQL query |
| `GET /query-builders/:id/last-used-params` | `query_builders:read` | Fetch user's last-used parameter values |

---

## 5. Query Actions (`/queries/actions`)

Query Actions (`packages/models/src/query-action-schemas.ts`, `apps/api/src/routes/query-actions.ts`) bind an `entity_action` (`targetEntityId`, `targetActionKey`) onto a `query_builder` (`queryId`), with `labelOverride`, `variantOverride`, `persistenceKind`, `placement`, `parameterMappings`, `visibilityCondition`, and `followUpActions`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /queries/actions` | `query_builder:read` | List query action assignments |
| `GET /queries/actions/:id` | `query_builder:read` | Get single query action assignment |
| `POST /queries/actions` | `query_builder:write` | Create query action assignment (`CreateQueryActionAssignmentInputSchema`) |
| `PUT /queries/actions/:id` | `query_builder:write` | Update query action assignment (`UpdateQueryActionAssignmentInputSchema`) |
| `PUT /queries/actions/:id/status` | `query_builder:write` | Update assignment status |
| `DELETE /queries/actions/:id` | `query_builder:write` | Delete query action assignment |
| `POST /queries/actions/:queryId/records/:recId/:actionKey` | Route-handled | Execute a bound action on a query result record |

---

## 6. Sample Request & Response Payloads

### Create Builder Query (`POST /query-builders`)

```json
{
  "name": "open_opportunities_by_account",
  "label": "Open Opportunities by Account",
  "appId": "crm",
  "body": {
    "storageKind": "builder",
    "queryType": "list",
    "primarySource": { "alias": "o", "kind": "entity", "entityId": "ent-opportunity-uuid" },
    "select": [
      { "kind": "column", "sourceAlias": "o", "columnName": "title", "alias": "title" },
      { "kind": "column", "sourceAlias": "o", "columnName": "amount", "alias": "amount" }
    ],
    "where": {
      "logic": "and",
      "rules": [
        {
          "id": "r1",
          "operator": "eq",
          "left": { "kind": "field", "ref": "o.account_id" },
          "right": { "kind": "param", "name": "accountId" }
        }
      ]
    },
    "params": [
      { "name": "accountId", "type": "number", "label": "Account RecId", "required": true }
    ]
  }
}
```

### Execute Query (`POST /query-builders/:id/execute`)

```json
// Request
{
  "params": { "accountId": 12 },
  "pagination": { "page": 1, "pageSize": 20 }
}

// Response
{
  "columns": [
    { "alias": "title", "label": "title", "dataType": "string", "kind": "column" },
    { "alias": "amount", "label": "amount", "dataType": "number", "kind": "column" }
  ],
  "rows": [
    { "title": "Enterprise License — Acme Corp", "amount": 48000 }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 20,
  "durationMs": 4,
  "dialect": "sqlite"
}
```
