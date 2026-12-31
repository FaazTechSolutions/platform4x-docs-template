---
id: formula-and-adapters
title: Formula Engine & Core Adapters
sidebar_label: Formula & Adapters
sidebar_position: 16
description: "Code-mirrored reference for Platform4x Formula Engine (packages/formula-engine: functions, operators, SQL transpilation) and Core Infrastructure Adapters (packages/core: DB, Storage, Cache, Queue, KMS, SMS, Email, IDP)."
---

# Formula Engine & Core Adapters

Platform4x provides a cross-runtime **Formula Engine** (`packages/formula-engine/src/`) and a multi-runtime **Adapter & Provider Layer** (`packages/core/src/`) supporting **Cloudflare Workers** and **Node.js**.

---

## 1. Formula Engine (`packages/formula-engine/src/`)

Formulas power virtual `Formula` entity fields (`FormulaFieldConfigSchema`), `DecisionTable`/`DecisionTree` `formula` operands, `TableRule` `SetFieldValue`/`Flow` mappings, and `QueryBuilder` expressions.

### Execution & Transpilation Pipeline

```mermaid
flowchart LR
  SRC["Formula String<br/>e.g. CONCAT({first_name}, ' ', {last_name})"] --> LEX["lex() / parse()<br/>(lexer.ts, parser.ts)"]
  LEX --> VAL["validate()<br/>(validator.ts)"]
  VAL -->|"in-process JS"| EV["evaluate()<br/>(evaluator.ts)"]
  VAL -->|"SQL pushdown"| SQL["transpileSql()<br/>(transpilers/sql.ts)"]
```

### Operators & SQL Transpilation Rules (`transpilers/sql.ts`)

- **Binary Operators**:
  - Arithmetic: `+`, `-`, `*`, `/`, `%`
  - Comparison: `==` → `=`, `!=` → `<>`, `<`, `<=`, `>`, `>=`
  - Logical: `&&` → `AND`, `||` → `OR`, unary `!` → `NOT (...)`
- **Identifier Quoting**: `mssql` uses `[identifier]`; `postgres`, `sqlite`, and `d1` use `"identifier"` (overridable via `fieldSqlMap`).
- **Parameterization**: `Literal` (non-null) and `ParamRef` values always emit `?` bind parameters. Missing `ParamRef` values throw `SqlTranspileError`.
- **`jsOnly` Restriction**: Functions marked `jsOnly: true` cannot be transpiled to SQL and throw `SqlTranspileError` if invoked in a SQL context (mark `sqlSupported: false` on `FormulaFieldConfig` to force JS evaluation).

### Function Catalog (`packages/formula-engine/src/functions/`)

| Category | Functions | SQL-Supported? |
| :--- | :--- | :--- |
| **String (`string.ts`)** | `CONCAT`, `UPPER`, `LOWER`, `TRIM`, `LEFT`, `RIGHT`, `SUBSTR`, `LEN`, `REPLACE`, `CONTAINS`, `STARTS_WITH`, `ENDS_WITH`, `REGEX_MATCH`, `REPEAT`, `PAD_LEFT`, `PAD_RIGHT`, `TO_STRING`, `SPLIT` | Yes (dialect-mapped) |
| **Numeric (`numeric.ts`)** | `ABS`, `CEIL`, `FLOOR`, `ROUND`, `SQRT`, `POWER`, `MOD`, `MIN`, `MAX`, `CLAMP`, `TO_NUMBER`, `RANDOM`, `IS_NUMBER` | All except `IS_NUMBER` (`jsOnly`) |
| **Date & Time (`date.ts`)** | `NOW`, `TODAY`, `DATE`, `YEAR`, `MONTH`, `DAY`, `HOUR`, `MINUTE`, `WEEKDAY`, `DATEDIFF`, `DATEADD`, `FORMAT_DATE`, `TO_DATE`, `IS_BEFORE`, `IS_AFTER`, `IS_BETWEEN` | Yes |
| **Logic (`logic.ts`)** | `IF`, `IFS`, `SWITCH`, `COALESCE`, `NOT`, `AND`, `OR` | Yes |
| **Aggregate (`aggregate.ts`)** | `COUNT`, `SUM`, `AVG`, `MIN_AGG`, `MAX_AGG`, `COUNT_DISTINCT` | Yes |
| **Array (`array.ts`)** | `ARRAY_LENGTH`, `ARRAY_CONTAINS`, `IN`, `ARRAY_INDEX`, `ARRAY_SUM`, `ARRAY_FLAT` | `ARRAY_INDEX`, `ARRAY_SUM`, `ARRAY_FLAT` are `jsOnly` |
| **Type (`type.ts`)** | `IS_NULL`, `IS_NOT_NULL`, `IS_EMPTY`, `IS_NOT_EMPTY`, `TO_BOOLEAN`, `IS_STRING`, `IS_BOOLEAN`, `IS_DATE`, `TYPE_OF` | `IS_STRING`, `IS_BOOLEAN`, `IS_DATE`, `TYPE_OF` are `jsOnly` |

---

## 2. Core Infrastructure Adapters (`packages/core/src/`)

All platform infrastructure is abstracted behind interfaces in `packages/core/src/providers.ts` and resolved by `ProviderRegistry` (`adapters/registry.ts`, `adapters/runtime.ts`), throwing `ProviderError` on adapter failures.

| Adapter Interface | Cloudflare Workers | Node.js / Cloud | Purpose |
| :--- | :--- | :--- | :--- |
| **`DatabaseAdapter`** | `d1.ts` (D1) | `sqlite.ts`, `postgres.ts`, `neon.ts`, `mssql.ts` | `query()`, `execute()`, `transaction()`, `batch()`, and `queryBuilder` |
| **`FileStorageAdapter`** | `r2-storage.ts` (R2) | `local-storage.ts`, `s3-storage.ts` | Binary attachments, `MetaCatalog` files, skill artifacts |
| **`CacheAdapter`** | `kv-cache.ts` (KV) | `memory-cache.ts`, `redis-cache.ts` | Ephemeral caching and rate-limiting state |
| **`QueueAdapter`** | `cloudflare-queue.ts` | `memory-queue.ts`, `bullmq-queue.ts`, `sqs-queue.ts` | Async background job dispatch (`event-actions`, `blueprint-jobs`, automation/flow jobs) |
| **`KmsAdapter`** | `local-kms.ts` | `local-kms.ts`, `gcp-kms.ts`, `azure-keyvault.ts` | Secret & credential encryption |
| **`ChannelAdapter` / Messaging** | `sms-providers/`, `email-providers/` | `unifonic.ts`, `mock.ts` | SMS, Email, and omnichannel transport |
| **`IdpProvider`** | `idp-providers/` | `apple.ts`, `google.ts`, `microsoft.ts`, `oidc.ts`, `security-sentinel.ts`, `mock.ts` | External SSO identity providers |

### Queue Workers & Topics (`apps/api`)

Background jobs published through `QueueAdapter` are consumed uniformly across `memory-queue-worker.ts` (local/in-memory), `bullmq-worker.ts` (Redis/BullMQ), and `apps/api/src/index.ts` (Cloudflare Workers `queue()`):

- **`event-actions`**: Dispatches `EventActionProcessor.process(correlationId, dataAreaId)` for entity, webhook, scheduler, and blueprint events.
- **`blueprint-jobs`**: Invokes `BlueprintEngineService.advanceBlueprint(...)` for `"create"`, `"complete"`, and `"advance"` actions to open child stages and propagate completion up the blueprint hierarchy.
- **Automation / Flow jobs**: Runs `AutomationRunner.runFlow(...)` for scheduled and triggered flows.
