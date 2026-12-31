---
id: experience
title: Experience & Action Assignments
sidebar_label: Experience
sidebar_position: 2
description: Code-mirrored reference for Platform4x Experience containers (ExperienceConfigDataSchema), party resolution (AppService.resolveParty), navigation scoping, and Experience Action Assignments (/experience-queries/actions/assignments).
---

# Experience & Action Assignments

In Platform4x, an **Experience** is a `MetaTable` container (`MetaTableType.EXPERIENCE = "experience"`) managed through `/apps` (`appKind: "experience"`) and extended with contextual action bindings via `/experience-queries/actions/assignments`.

---

## 1. Experience Container Schema (`ExperienceConfigDataSchema`)

Defined in `packages/models/src/app-schemas.ts` and validated by `AppKindConfigDataSchema`:

| Field | Type | Default / Notes |
| :--- | :--- | :--- |
| `appKind` | `"experience"` | Discriminator literal |
| `displayName` | `string` | Required display title |
| `description`, `icon`, `appImage` | `string?` | Optional presentation metadata |
| `theme` | `ThemeSchema?` | `primaryColor`, `accentColor`, `darkMode`, `density` (`"default"` \| `"compact"` \| `"comfortable"`), `customCss` |
| `layout` | `LayoutSchema?` | `menuPosition` (`"left"` \| `"top"` \| `"hidden"`), `showBreadcrumb`, `showHeader`, `showSearch`, `defaultRoute`, `activeMenuId` |
| `partyFilter` | `PartyFilterSchema?` | `{ partyType?: string, partyRoleName?: string }` |
| `tags` | `string[]?` | Taxonomy tags |
| `contextFields` | `Record<string, unknown>[]?` | Contextual field definitions |
| `userPermissions` | `object` | `canCreateEntities`, `canCreateAgents`, `canCreateAutomations`, `canCreateConnections`, `canCreatePages`, `canInviteMembers` (all default `false`) |
| `defaultEntityViewTypes` | `string[]` | Default `[]` |
| `teamScoped` | `boolean` | Default `true` |

### Create & Lifecycle

- Created via `POST /apps` (`CreateAppInputSchema` with `appKind: "experience"`, `slug`, `displayName`).
- Bootstrapped via `GET /apps/:id/init` and updated via `PUT /apps/:id`.

---

## 2. Party Context Resolution (`POST /apps/:id/resolve-party`)

Implemented in `apps/api/src/routes/apps.ts` and `AppService.resolveParty` (`apps/api/src/services/app-service.ts`):

```mermaid
flowchart LR
  REQ["POST /apps/:id/resolve-party<br/>(userId, tenantId)"] --> PF["Read app.configData.partyFilter<br/>(partyRoleName)"]
  PF --> SQL["Query PartyRoleAssignments<br/>WHERE UserId = ? AND DataAreaId = ? AND IsActive = true<br/>[AND PartyRoleName = ?]"]
  SQL -->|"rows.length === 1"| ONE["{ party: { id, name, partyType, partyRoleId }, autoSelected: true }"]
  SQL -->|"rows.length !== 1"| NONE["{ party: null, autoSelected: false }"]
```

---

## 3. Navigation & Query Scoping (`NavItemSchema`)

Experience navigation (`GET /apps/:id/nav`, `PUT /apps/:id/nav`) binds menu items to scoped data sources via `NavItemSchema`:

- **`sourceKind`**: `"entity"` \| `"query_builder"` \| `"experience_query"`
- **`sourceId`** / **`queryId`**: Target entity or query identifier
- **`partyFilterField`**: Field name used to scope records to the resolved party
- **`requiredPermission`**: Permission string required to render the item
- **`defaultViewId`** / **`viewId`** / **`autoSyncViews`**: View binding and auto-sync behavior

---

## 4. Experience Action Assignments

Experience-scoped actions are defined in `packages/models/src/experience-action-assignment-schemas.ts`, served by `apps/api/src/routes/experience-action-assignments.ts` (mounted at `/experience-queries/actions/assignments` in `apps/api/src/app.ts`), and persisted by `ExperienceActionAssignmentService` (`apps/api/src/services/experience-action-assignment.ts`).

### Storage Pattern in `MetaTable`

- `MetaTable.Type`: `MetaTableType.EXPERIENCE_ACTION_ASSIGNMENT` (`"experience_action_assignment"`)
- **Container ID**: `${experienceQueryId}::actions` (`PARENT_TYPE = "experience_query"`)
- `MetaTable.Data`: JSON `{ actions: ExperienceActionAssignmentRecord[] }`

### `ExperienceActionAssignmentBodySchema`

| Field | Type | Default / Notes |
| :--- | :--- | :--- |
| `experienceQueryId` | `string` | Required target experience query ID |
| `targetEntityId` | `string` | Required target entity ID |
| `targetActionKey` | `string` | Required `entity_action` key |
| `labelOverride`, `descriptionOverride` | `string?` | Contextual UI overrides |
| `variantOverride` | `EntityActionVariantSchema?` | `"primary"` \| `"secondary"` \| `"danger"` \| `"ghost"` |
| `persistenceKind` | `EntityActionPersistenceKindSchema` | `"create"` \| `"update"` \| `"delete"` \| `"custom"` \| `"header"` \| `"list_row"` (default `"create"`) |
| `placement` | `EntityActionPlacementSchema[]` | `"record_header"` \| `"record_more_menu"` \| `"list_row"` \| `"bulk_toolbar"` \| `"portal"` \| `"api"` (default `["record_header"]`) |
| `priority` | `number` | Integer display order (default `0`) |
| `status` | `EntityActionStatusSchema` | `"draft"` \| `"active"` \| `"deprecated"` \| `"inactive"` (default `"draft"`) |
| `parameterMappings` | `EntityActionParameterMapping[]` | `EntityActionValueExpression` (`literal`, `sourceField`, `sourceRecordId`, `param`, `currentUser`, `context`, `now`) + `inputPolicy` |
| `visibilityCondition` | `DecisionConditionGroup?` | Conditional visibility rule |
| `assignmentVersion` | `number` | Positive integer (default `1`) |
| `dependencies` | `Array<{ type, id?, name?, required }>` | Declared MetaObject dependencies |
| `followUpActions` | `{ onSuccess?, onError? }` | Chained follow-up action (`enabled`, `actionKey`, `assignmentId`, `passResult` / `passError`, `mappings`) |
| `publishedAt`, `deprecatedAt` | `string \| null?` | Lifecycle timestamps |

### API Endpoints (`/experience-queries/actions/assignments`)

| Method & Path | RBAC Permission | Behavior |
| :--- | :--- | :--- |
| `GET /` | `query_builder:read` | Lists assignments; supports `experienceQueryId`, `search`, `statuses`, `placements`, `groupIds`, `tags` |
| `GET /:id` | `query_builder:read` | Fetches single assignment record (`404` if missing) |
| `POST /` | `query_builder:write` | Creates assignment (`CreateExperienceActionAssignmentInputSchema`, returns `201`) |
| `PUT /:id` | `query_builder:write` | Updates assignment (`UpdateExperienceActionAssignmentInputSchema`) |
| `PUT /:id/status` | `query_builder:write` | Updates `status` (`EntityActionStatusSchema`) |
| `DELETE /:id` | `query_builder:write` | Deletes assignment (returns `204`) |

---

## 5. Sample Request Payloads

### Create Customer Experience (`POST /apps`)

```json
{
  "appKind": "experience",
  "slug": "customer-portal",
  "displayName": "Customer Self-Service",
  "config": {
    "partyFilter": { "partyRoleName": "Customer" },
    "teamScoped": true,
    "userPermissions": {
      "canCreateEntities": false,
      "canCreateAgents": false,
      "canCreatePages": false
    }
  }
}
```

### Assign Scoped Action (`POST /experience-queries/actions/assignments`)

```json
{
  "name": "customer_cancel_order",
  "status": "active",
  "body": {
    "experienceQueryId": "qb-customer-orders-uuid",
    "targetEntityId": "ent-order-uuid",
    "targetActionKey": "cancel_order",
    "labelOverride": "Request Cancellation",
    "variantOverride": "danger",
    "persistenceKind": "update",
    "placement": ["record_header"],
    "visibilityCondition": {
      "logic": "and",
      "rules": [
        {
          "id": "r1",
          "operator": "eq",
          "left": { "kind": "field", "ref": "status" },
          "right": { "kind": "literal", "value": "active", "dataType": "string" }
        }
      ]
    }
  }
}
```
