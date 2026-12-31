---
id: scripts-and-helpers
title: Scripts & Handlebars Helpers
sidebar_label: Scripts & Helpers
sidebar_position: 14
description: Code-mirrored reference for Platform4x Server Scripts (script, /scripts) and Handlebars Helpers (handlebars_helper, /handlebars-helpers).
---

# Scripts & Handlebars Helpers

Platform4x supports custom JavaScript execution via `script` MetaObjects (`packages/models/src/script-schemas.ts`, `apps/api/src/routes/script.ts`) and template helpers via `handlebars_helper` (`apps/api/src/routes/handlebars-helper.ts`).

---

## 1. Server Scripts (`script` & `script-schemas.ts`)

- **`ScriptDefinitionSchema`**:
  - `code`: JavaScript source containing `default export async function handler(input, ctx)`
  - `parameters` / `outputSchema`: `ActionParameterSchema[]` (shared with connector actions; optionally linked to Schema Registry via `options.parameterSchemaMetaTableId` / `outputSchemaMetaTableId`)
  - `isPublic`: Expose unauthenticated HTTP execution endpoint (default `false`)
  - `timeoutMs`: `100` – `86,400,000` ms (default `5,000`)
  - `allowNetwork`: Allow outbound `fetch()` calls (default `false`)
- **`ScriptRunResultSchema`**: Returns `success`, `runId`, `output`, `error?`, and `logs` (`info` | `warn` | `error`).

### Scripts API (`/scripts` in `apps/api/src/routes/script.ts`)

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /scripts` / `GET /scripts/:id` | `scripts:read` | List (filters: `appId`/`appIds`, `status`/`statuses`) / get script |
| `POST /scripts` / `PUT /scripts/:id` / `DELETE /scripts/:id` | `scripts:create` / `update` / `delete` | Manage script definitions |
| `POST /scripts/:id/validate` / `POST /scripts/validate/code` | `scripts:read` | Validate saved script or raw code |
| `POST /scripts/:id/run` | `scripts:execute` | Execute script with input payload |
| `GET /scripts/:id/runs` | `scripts:read` | List execution runs (`limit?`) |

---

## 2. Handlebars Helpers (`/handlebars-helpers`)

Managed as `MetaTableType.HANDLEBARS_HELPER` (`"handlebars_helper"`) in `apps/api/src/routes/handlebars-helper.ts`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /handlebars-helpers` | `metatable:read` | List helpers (filters: `status`/`statuses`, `groupId`/`groupIds`) |
| `GET /handlebars-helpers/:id` | `metatable:read` | Get single helper |
| `POST /handlebars-helpers` | `system:create` | Create helper |
| `PUT /handlebars-helpers/:id` | `system:update` | Update helper |
| `DELETE /handlebars-helpers/:id` | `system:delete` | Delete helper |
