---
id: connectors
title: Connectors & Connections
sidebar_label: Connectors & Connections
sidebar_position: 8
description: Code-mirrored reference for Platform4x Connectors (packages/connectors, /connectors), Auth types, Connector Actions & Assignments (/connectors/actions/assignments), and User/Global Connections (/connections).
---

# Connectors & Connections

Platform4x integrates external APIs, databases, MCP servers, and channels via `packages/connectors/src/`, `packages/models/src/connector-schemas.ts`, `connector-action-assignment-schemas.ts`, and the `/connectors`, `/connections`, `/global-profiles`, and `/connectors/actions/assignments` routes in `apps/api/src/routes/`.

---

## 1. Connector Architecture (`packages/connectors/src/` & `connector-schemas.ts`)

| Component | Location / Schema | Role |
| :--- | :--- | :--- |
| **Connector App (`connector`)** | `ConnectorAppSchema` | Defines `id`, `name`, `baseUrl`, `category`, `configSchema` (`ActionParameter[]`), `defaultConfig`, `isSystem`, `status` |
| **Connector Auth** | `ConnectorAuthSchema`, `DynamicAuthSchema` | Configures `authType`: `"oauth2"` \| `"bearer"` \| `"apiKey"` \| `"header"` \| `"query"` \| `"basic"` \| `"custom"` \| `"none"` and `ConnectorAuthSettingsSchema` (`clientId`, `clientSecret`, `authUrl`, `tokenUrl`, `scope`, `profileUrl`, `revokeUrl`, custom `fields`) |
| **Connector Action (`connector_action`)** | `ConnectorActionSchema`, `DynamicActionDefSchema` | Defines HTTP `method` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), `url`, `parameters`, `outputSchema`, `headers`, `queryParams`, `pathVariables`, `bodyType` (`none`, `raw`, `form-data`, `x-www-form-urlencoded`), `hooks` (`preProcess` / `postProcess` scripts), and `handlerMapping` |
| **Handler Mappings** | `ActionHandlerMappingSchema` | Maps actions to `"entity-crud"`, `"record-type-crud"`, `"decision-execute"`, `"automation-trigger"`, or `"proxy"` |
| **Runtime Registry** | `packages/connectors/src/` | `registry.ts`, `base-connector.ts`, `metadata-connector.ts`, `piece-connector.ts`, `connector-channel-adapter.ts`, `encryption.ts` |

---

## 2. Connectors API (`/connectors` in `apps/api/src/routes/connectors.ts`)

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /connectors` | `connectors:read` | List connectors (filters: `status`, `category`) |
| `GET /connectors/available` | `connectors:read` | List available connector definitions |
| `GET /connectors/definitions` | `connectors:read` | Get full connector definitions |
| `GET /connectors/:id` | `connectors:read` | Get single connector |
| `POST /connectors` | `connectors:write` | Create connector |
| `PUT /connectors/:id` | `connectors:write` | Update connector |
| `DELETE /connectors/:id` | `connectors:delete` | Delete connector |
| `POST /connectors/proxy-swagger` | `connectors:write` | Fetch OpenAPI/Swagger spec from `url` |
| `POST /connectors/:id/execute` | `connectors:execute` | Execute connector action |
| `POST /connectors/:id/:connectionId/:actionId` | `connectors:execute` | Execute specific `actionId` using `connectionId` |

---

## 3. Connections (`/connections` & `UserConnections` / `GlobalConnections`)

Connections store authenticated credentials per user (`UserConnections`, `UserConnectionSchema`) or per tenant/profile (`GlobalConnections`, `GlobalConnectionSchema`), with `SECRET_META_TYPES` keeping `connection` rows in SQL and out of `MetaCatalog` files.

```mermaid
flowchart LR
  CON["Connector<br/>(AuthType: oauth2 / apiKey / custom / ...)"] -->|"OAuth2 / Custom / DB / MCP"| CONN["Connection<br/>(UserConnections / GlobalConnections)"]
  CONN -->|"passed to"| EXEC["POST /connectors/:id/:connectionId/:actionId"]
```

### Connection Endpoints (`apps/api/src/routes/connections.ts`)

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /connections` | `connections:read` | List connections (`search`, `connectorId`) |
| `GET /connections/by-connector/:connectorId` | `connections:read` | List connections for a connector |
| `GET /connections/:id` | `connections:read` | Get single connection |
| `POST /connections/:connectorId/oauth` | `connections:create` | Initiate OAuth2 authorization flow |
| `GET /connections/callback/:connectorName` | Public OAuth callback | Exchange OAuth `code` + `state` and persist tokens |
| `POST /connections/custom` | `connections:create` | Create API-key / bearer / basic / custom connection |
| `POST /connections/database` | `connections:create` | Create database connection |
| `POST /connections/mcp` | `connections:create` | Create MCP server connection |
| `PUT /connections/:id` | `connections:update` | Update connection |
| `DELETE /connections/:id` | `connections:delete` | Delete connection |
| `GET /connections/:id/drive/files` | `connections:read` | List Drive files via connection |
| `POST /connections/:id/drive/ingest-to-kb` | `connections:read` | Ingest Drive file (`fileId`, `fileName?`, `mimeType?`) into Knowledge Base |

---

## 4. Connector Action Assignments (`/connectors/actions/assignments`)

Defined in `packages/models/src/connector-action-assignment-schemas.ts` and served by `apps/api/src/routes/connector-action-assignments.ts`:

- **`ConnectorActionAssignmentBodySchema`**: Binds `connectorActionId` → `targetEntityId` + `targetActionKey`, with `labelOverride`, `variantOverride`, `persistenceKind`, `placement`, `parameterMappings`, `visibilityCondition`, `dependencies`, and `followUpActions` (`onSuccess` / `onError`).
- **Endpoints**: `GET /`, `GET /:id` (`query_builder:read`), `POST /`, `PUT /:id`, `PUT /:id/status`, `DELETE /:id` (`query_builder:write`).
