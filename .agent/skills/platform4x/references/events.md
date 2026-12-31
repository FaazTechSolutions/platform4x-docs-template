---
id: events
title: Events & Event Actions
sidebar_label: Events & Actions
sidebar_position: 5
description: Code-mirrored reference for Platform4x Event Definitions (/events/:dataAreaId/definitions), Webhook ingestion (/webhooks/:dataAreaId/:webhookId), Event Action groups/conditions/actions, and EventStore/EventActionInstance/EventActionAudit runtime tables.
---

# Events & Event Actions

Platform4x implements an event-driven execution pipeline across `apps/api/src/schemas/event-schemas.ts`, `apps/api/src/routes/events.ts`, `apps/api/src/routes/event-actions.ts`, and the `EventStore`, `EventActionInstance`, and `EventActionAudit` tables in `apps/api/src/schema.ts`.

---

## 1. Event Definition Schema (`EventDefinitionDataSchema`)

Event definitions are stored in `MetaTable` with `type = "event"` (`MetaTableType.EVENT`) and validated by `apps/api/src/schemas/event-schemas.ts`:

| Field | Type | Notes |
| :--- | :--- | :--- |
| `name`, `triggerKey` | `string` | Programmatic name and trigger key |
| `source` | `"entity" \| "webhook" \| "scheduler" \| "blueprint_node"` | Origin of the event |
| `entityId`, `blueprintId`, `nodeId` | `string?` | Target entity or blueprint node (for `entity` / `blueprint_node` sources) |
| `scheduleType`, `cronExpression`, `scheduledAt` | `"cron" \| "datetime"`, `string?` | Scheduler configuration (for `scheduler` source) |
| `status` | `"active" \| "off" \| "log" \| "pause" \| "scheduled" \| "inactive" \| "draft"` | Lifecycle state (default `"active"`) |
| `schema`, `requestParameters`, `requestJsonSchemaRoot`, `requestLinkedSchemaId` | `object / array` | Request payload schema & linked Schema Registry ID |
| `responseSchemaParameters`, `responseJsonSchemaRoot`, `responseLinkedSchemaId`, `response` | `object / array` | Response schema & `WebhookResponseConfigSchema` (`statusCode`, `headers`, `body`) |

### Event Definition Endpoints (`apps/api/src/routes/events.ts`)

All endpoints require `event-actions:admin`:

| Method & Path | Purpose |
| :--- | :--- |
| `GET /events/:dataAreaId/definitions` | List definitions (filters: `source`, `nodeId`, `entityId`, `search`, `groupIds`, `tags`, `status`; batch-joins referenced entities and blueprints) |
| `POST /events/:dataAreaId/definitions` | Create event definition (`CreateEventDefinitionBodySchema`) |
| `PUT /events/:dataAreaId/definitions/:id` | Update event definition (`UpdateEventDefinitionBodySchema`) |
| `POST /events/:dataAreaId/definitions/:id/resume` | Resume a paused event definition |
| `DELETE /events/:dataAreaId/definitions/:id` | Delete event definition |

---

## 2. Event Action Hierarchy & Pipeline

```mermaid
flowchart TB
  SRC["Event Sources<br/>(entity, webhook, scheduler, blueprint_node)"] --> EVT["event<br/>(MetaTableType.EVENT)"]
  EVT --> GRP["event_action_group<br/>(MetaTableType.EVENT_ACTION_GROUP)"]
  GRP --> COND["event_action_condition<br/>(MetaTableType.EVENT_ACTION_CONDITION)"]
  COND --> ACT["event_action<br/>(MetaTableType.EVENT_ACTION)"]
  SRC -->|"writes immutable log"| ES["EventStore<br/>(Status, Retry, Payload)"]
  ES -->|"spawns"| EAI["EventActionInstance<br/>(ActionType, Config, Status, ExecutedAt)"]
  EAI -->|"records attempts"| EAA["EventActionAudit<br/>(AttemptNumber, HttpStatusCode, DurationMs, Error)"]
```

### Runtime Tables (`apps/api/src/schema.ts`)

| Table | Purpose | Key Columns |
| :--- | :--- | :--- |
| **`EventStore`** | Immutable event log (`Status` and `Retry` are the only mutable columns) | `Id`, `DataAreaId`, `EventSource`, `EventTrigger`, `SourceRef`, `RefRecId`, `Payload`, `Status` (`'pending'`), `Retry`, `OccurredAt` |
| **`EventActionInstance`** | One row per dispatched action instance | `Id`, `DataAreaId`, `EventStoreId`, `DefinitionId`, `DefinitionVersion`, `ActionIndex`, `ActionType`, `Config`, `Status`, `Retry`, `Remarks`, `ExecutedAt` |
| **`EventActionAudit`** | Per-attempt execution & HTTP audit log | `ActionInstanceId`, `DataAreaId`, `AttemptNumber`, `HttpMethod`, `HttpUrl`, `HttpStatusCode`, `DurationMs`, `Error` |

---

## 3. Webhook Ingestion (`POST /webhooks/:dataAreaId/:webhookId`)

Implemented in `apps/api/src/routes/event-actions.ts`:

1. Looks up `event` definitions in `MetaTable` for `dataAreaId` matching `source === "webhook"` and `eventId === webhookId`. Returns `404` if not found.
2. Unless `skipSignatureVerification === true`:
   - Loads secret `WEBHOOK_SECRET_${webhookId}` via `getNamedSecret`.
   - Verifies `X-Signature-SHA256` against the raw request body via `verifyWebhookSignature`.
   - Rejects `X-Webhook-Timestamp` older than 5 minutes (`5 * 60 * 1000` ms).
3. Parses the JSON (or `{ raw }` fallback) payload and dispatches through `EventActionService`.

---

## 4. Event Action Admin & Testing API (`/event-actions/:dataAreaId/*`)

All admin endpoints in `apps/api/src/routes/event-actions.ts` require `event-actions:admin`:

| Area | Endpoints |
| :--- | :--- |
| **History & Retries** | `GET /event-actions/:dataAreaId/history`, `GET /.../history/:eventId`, `GET /.../history/:eventId/payload`, `POST /.../history/:eventId/retry` |
| **Action Instances** | `GET /event-actions/:dataAreaId/action-instances`, `POST /.../action-instances/:instanceId/retry` |
| **Definitions** | `GET /event-actions/:dataAreaId/definitions`, `GET /.../definitions/:eventId` |
| **Events / Groups / Conditions / Actions** | `POST/PUT/DELETE /event-actions/:dataAreaId/events`, `POST/PUT/DELETE /.../groups`, `POST/PUT/DELETE /.../conditions`, `GET/POST/PUT/DELETE /.../actions` |
| **Test Fire** | `POST /event-actions/:dataAreaId/test` (`TestFireBodySchema`: `source` `"entity" \| "webhook" \| "scheduler"`, `event`, `sourceRef?`, `refRecId?`, `payload`) |

### Supported Event Action Types & Blueprint Integration

- **`EventActionStepDataSchema`** (`apps/api/src/schemas/event-action-schemas.ts`) supports `actionType` handlers including `connector`, `notification`, and **`blueprint`** (`apps/api/src/services/event-action-handlers/blueprint.handler.ts`, `BlueprintHandler`), which creates an entity record via `EntityDataService.create` to automatically initiate a blueprint execution.
- **`blueprint_node` Lifecycle Events**: `EntityDataService` and `BlueprintEngineService` automatically raise `source: "blueprint_node"` events for `triggerKey`s **`on_start`** (when a node record is created), **`on_advance`** (when child nodes are opened), and **`on_complete`** (when a node is marked completed).

---

## 5. Sample Request Payloads

### Create Event Definition (`POST /api/v1/events/:dataAreaId/definitions`)

```json
{
  "name": "opportunity_created",
  "data": "{\"name\":\"opportunity_created\",\"triggerKey\":\"entity.opportunity.created\",\"source\":\"entity\",\"entityId\":\"ent-opportunity-uuid\",\"status\":\"active\"}"
}
```

### Test Fire Event (`POST /api/v1/event-actions/:dataAreaId/test`)

```json
{
  "source": "entity",
  "event": "entity.opportunity.created",
  "sourceRef": "ent-opportunity-uuid",
  "refRecId": "101",
  "payload": { "title": "Enterprise License — Acme Corp", "amount": 48000 }
}
```
