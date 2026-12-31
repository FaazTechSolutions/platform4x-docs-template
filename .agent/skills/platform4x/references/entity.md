---
id: entity
title: Entities, Data & Actions
sidebar_label: Entity
sidebar_position: 4
description: Code-mirrored reference for Platform4x Entity features (Fields, Types & Tree, Child Entities, Rules, Attachments, Data Forms, Actions, Views) and their runtime APIs.
---

# Entities, Data & Actions

This module documents the complete Entity feature set in Platform4x across `packages/models/src/` (`entity-schemas.ts`, `entity-action-schemas.ts`, `data-form-schemas.ts`, `view-schemas.ts`) and `apps/api/src/routes/` (`entity-schema.ts`, `physical-table-schema.ts`, `entity-data.ts`, `entity-actions.ts`, `attachment.ts`, `data-forms.ts`, `views.ts`). For the core field-type and storage model, see [Entity & Field Model](./core/entity-model).

---

## 1. Entity Feature Map

Every Entity in Platform4x brings together eight capabilities:

| Feature | Schema / MetaObject | API Mount |
| :--- | :--- | :--- |
| **1. Fields** | `FieldDefinitionSchema` (18 `FieldDataType`s, `Field` vs `JsonData`, sequences, `FieldValidationRule`s) | `/entities/schema`, `/physical-tables/schema` |
| **1. Fields** | `FieldDefinitionSchema` (18 `FieldDataType`s, `Field` vs `JsonData`, sequences, `defaultValue` as `string`, `FieldValidationRule`s) | `/entities/schema`, `/physical-tables/schema` |
| **2. Types & Tree** | `enableRecordType`, `recordTypes` (`RecordTypeDefinition`), `enableHierarchy`, `allowedChildRecordTypeCodes` | `/entities/schema`, `/entities/data` (`recordType`, `parentId`, `rootsOnly`) |
| **3. Child Entities** | `parentId`, `parentType` on `CreateEntitySchemaInput` / `UpdateEntitySchemaInput` | `/entities/schema` |
| **4. Rules** | `TableRuleSchema` (`OnBeforeInsert` / `OnAfterInsert` / `OnBeforeUpdate` / `OnAfterUpdate` / `OnBeforeDelete` / `OnAfterDelete`) | Executed in-process by `EntityDataService` |
| **5. Attachments** | `EntityAttachmentTypeDefinitionSchema` (`code`, `required`, `multiple`, `allowedExtensions`, `maxFileSizeMb`) | `/attachment` |
| **5. Attachments** | `EntityAttachmentTypeDefinitionSchema` (`id`, `code` in `UPPER_SNAKE_CASE`, `label`, `required`, `multiple`, `allowedExtensions`, `maxFileSizeMb`) | `/attachment` |
| **6. Data Forms** | `DataFormBodySchema` (`data_form`: `sections`, `tabs`, `sidebar`, `rules`, `actions`, `modes`, `recordTypeFilter`) | `/data-forms` |
| **7. Actions** | `EntityActionDefinitionBodySchema` & `EntityActionAssignmentBodySchema` | `/entities/actions`, `/entities/data/:entityId/records/.../actions/...` |
| **8. Views** | `ViewLayoutSchema` (`table`, `board`, `gallery`, `calendar`, `list`, `card`, `feed`), `ViewColumnSchema`, `ViewSourceSchema` | `/views` |

---

## 2. Dynamic Entity Schema API (`/entities/schema`)

Implemented in `apps/api/src/routes/entity-schema.ts` using `CreateEntitySchemaInputSchema` and `UpdateEntitySchemaInputSchema`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /entities/schema` | `entity:read` | List entity schemas |
| `GET /entities/schema/resolved/:id` | `entity:read` | Resolve entity schema with full field/relation metadata |
| `GET /entities/schema/:id` | `entity:read` | Get single entity schema (`EntitySchemaRecord`) |
| `POST /entities/schema` | `entity:create` (or workspace permission) | Create dynamic entity and provision `{appId}_{name}` table |
| `PUT /entities/schema/:id` | `entity:update` | PATCH-style merge update (`UpdateEntitySchemaInputSchema`); increments `version` |
| `DELETE /entities/schema/:id` | `entity:delete` | Delete entity schema |

### Types & Tree (`enableRecordType`, `enableHierarchy`) & Child Entities

- **Types & Tree**: Setting `enableRecordType: true` allows derived `recordTypes` with `additionalFields` on the same table. Setting `enableHierarchy: true` (requires `enableRecordType: true`) enables `parentId` / `rootsOnly` tree queries and enforces `baseAllowedChildRecordTypeCodes` and per-type `allowedChildRecordTypeCodes`.
- **Child Entities**: Entities can declare `parentId` and `parentType` to establish parent-child relationships between entity schemas.

---

## 3. Physical Table Schema API (`/physical-tables/schema`)

Implemented in `apps/api/src/routes/physical-table-schema.ts` using `AssignPhysicalTableSchemaInputSchema` and `UpdatePhysicalTableSchemaInputSchema`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /physical-tables/schema` | `entity:read` | List assigned physical-table entities |
| `GET /physical-tables/schema/available` | `entity:read` | List unassigned SQL tables available for registration |
| `GET /physical-tables/schema/introspect/:tableName` | `entity:read` | Introspect columns of an existing SQL table |
| `GET /physical-tables/schema/resolved/:id` | `entity:read` | Resolve assigned physical-table schema |
| `GET /physical-tables/schema/:id` | `entity:read` | Get single physical-table schema |
| `POST /physical-tables/schema` | `entity:create` | Assign a physical SQL table as an entity (`systemManaged: true` fields) |
| `POST /physical-tables/schema/bulk` | `entity:create` | Bulk-assign multiple physical tables |
| `PUT /physical-tables/schema/:id` | `entity:update` | Update physical-table entity metadata/fields |
| `DELETE /physical-tables/schema/:id` | `entity:delete` | Unassign physical-table entity |

---

## 4. Entity Data Runtime (`/entities/data` & `/physical-tables/data`)

Both `/entities/data` and `/physical-tables/data` mount `createEntityDataRoutes` (`apps/api/src/routes/entity-data.ts`):

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /:entityId` | `entity_data:read` | Paginated list (`ListParamsSchema`: `page`, `pageSize`, `sortBy`, `sortDir`, `sorts`, `search`, `recordType`, `parentId`, `rootsOnly`) |
| `GET /:entityId/:recId` | `entity_data:read` | Get single record by `RecId` |
| `POST /:entityId` | `entity_data:create` | Create record (runs field validation, sequences, and `TableRule`s) |
| `PUT /:entityId/:recId` | `entity_data:update` | Update record by `RecId` |
| `DELETE /:entityId/:recId` | `entity_data:delete` | Delete record by `RecId` |
| `GET /:entityId/export` | `entity_data:read` | Export entity records |
| `POST /:entityId/import` | `entity_data:create` | Bulk import entity records |
| `GET /:entityId/records/:recId/activity` | `entity_data:read` | Fetch record activity timeline (`ActivityEntrySchema`) |
| `POST /:entityId/services/:serviceName` | Route-handled | Invoke entity-scoped service endpoint |

---

## 5. Attachments (`/attachment`)

Entities declare typed attachment slots in `attachmentTypes` (`EntityAttachmentTypeDefinitionSchema`), and binary files are managed via `apps/api/src/routes/attachment.ts` (backed by the `Attachments` table):

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `POST /attachment/upload` | `attachment:upload` | Upload attachment binary and metadata |
| `POST /attachment/from-media` | `attachment:upload` | Attach an existing media library item |
| `GET /attachment/files` | `attachment:read` | List attachments for a record/entity |
| `GET /attachment/download/:id` | `attachment:download` | Download attachment by ID |
| `GET /attachment/download-by-doctype` | `attachment:download` | Download attachment by document/attachment type code |
| `DELETE /attachment/:id` | `attachment:delete` | Delete attachment |

---

## 6. Data Forms (`/data-forms`)

Data Forms (`packages/models/src/data-form-schemas.ts`, `apps/api/src/routes/data-forms.ts`) define structured layouts (`sections`, `tabs`, `sidebar`), `DataFormRelatedWidget`s, form rules, form actions, `modes` (`create`, `edit`, `view`), `saveMode`, and `recordTypeFilter` for an `entityId`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /data-forms` | `entity:read` | List data forms |
| `GET /data-forms/resolve/:entityId` | `entity:read` | Resolve active data form for an entity (and record type) |
| `GET /data-forms/:id` | `entity:read` | Get single data form |
| `POST /data-forms` | `entity:create` | Create data form |
| `PUT /data-forms/:id` | `entity:update` | Update data form |
| `DELETE /data-forms/:id` | `entity:delete` | Delete data form |

---

## 7. Views (`/views`)

Views (`packages/models/src/view-schemas.ts`, `apps/api/src/routes/views.ts`) bind to an `entity`, `query_builder`, or `experience_query` (`ViewSourceSchema`) and support 7 layouts (`table`, `board`, `gallery`, `calendar`, `list`, `card`, `feed`), column formatting (`ViewColumnSchema`), sorting, grouping, and conditional `badgeRules`. Each `columns[]` entry requires `{ key, label?, visible, order }`, and board grouping requires `grouping: { key }` (`ViewGroupingSchema`); if `ViewBodyBaseSchema` validation fails, `ViewService` falls back to `NIL_UUID` (`00000000-0000-0000-0000-000000000000`) and `layout: "table"`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /views` / `GET /views/mine` | `views:read` | List views / current user's views |
| `POST /views` | `views:create` | Create view |
| `GET /views/:viewId` / `GET /views/:viewId/meta` | `views:read` | Get view config / metadata |
| `PATCH /views/:viewId/config` | `views:update` | Update view columns, filters, sort, or layout |
| `DELETE /views/:viewId` | `views:delete` | Delete view |
| `POST /views/:viewId/query` / `POST /views/:viewId/export` | `views:execute` | Execute view query / export view results |
| `POST /views/:viewId/attach` / `DELETE /views/:viewId/attach/:appId` | `views:update` | Attach or detach view from an app |

---

## 8. Entity Actions & Assignments (`/entities/actions`)

Defined in `packages/models/src/entity-action-schemas.ts` and served by `apps/api/src/routes/entity-actions.ts`:

```mermaid
flowchart LR
  DEF["EntityActionDefinition<br/>(entityId, actionKey, persistenceKind, transition,<br/>preCommitFlowId, postCommitFlowId, otp)"] -->|"owned execution"| RUN["POST /entities/data/:entityId/records/[:recId]/actions/:actionKey"]
  DEF -->|"cross-entity binding"| ASN["EntityActionAssignment<br/>(sourceEntityId → targetEntityId + targetActionKey,<br/>parameterMappings, visibilityCondition)"]
  ASN -->|"referenced execution"| RRUN["POST /entities/data/:sourceEntityId/records/:sourceRecId/action-assignments/:assignmentId"]
```

### `EntityActionDefinitionBodySchema` Highlights

- **Identity & UI**: `entityId`, `actionKey`, `label`, `variant` (`primary` | `secondary` | `danger` | `ghost`), `placement` (`record_header`, `record_more_menu`, `list_row`, `bulk_toolbar`, `portal`, `api`), `confirmation`, `supportsBulk`.
- **Form & Field Presets**: `persistenceKind` (`create`, `update`, `delete`, `custom`, `header`, `list_row`), `formMode` (`none`, `default`, `layout`, `custom`), `dataFormLayoutId`, `actionForm`, `presetFieldValues`, `conditionalPresetFieldValues`, `writableFieldNames`, `parameterSchema`.
- **Workflow, Transition & OTP**: `eligibilityCondition`, `transition` (`statusField`, `from`, `to`, `idempotency`), `validationProfileId`, `preCommitFlowId`, `postCommitFlowId`, `otp` (`before_form` | `before_submit`), `followUpActions` (`onSuccess` / `onError`).

### Action Definition, Assignment & Execution Endpoints

| Category | Endpoints |
| :--- | :--- |
| **Definitions (`/entities/actions`)** | `GET /`, `GET /:id`, `GET /by-key/:entityId/:actionKey`, `GET /availability/:entityId`, `GET /:id/history`, `GET /:id/metrics`, `POST /`, `PUT /:id`, `POST /:id/status`, `DELETE /:id` |
| **Assignments (`/entities/actions`)** | `GET /assignments`, `GET /assignments/:id`, `POST /assignments`, `PUT /assignments/:id`, `POST /assignments/:id/status`, `DELETE /assignments/:id` |
| **Runtime Execution (`/entities/data`)** | `POST /:entityId/records/actions/:actionKey`, `POST /:entityId/records/:recId/actions/:actionKey`, `POST /:entityId/records/actions/:actionKey/bulk`, `POST /:sourceEntityId/records/:sourceRecId/action-assignments/:assignmentId` |

---

## 9. Sample Request & Response Payloads

### Create Entity (`POST /entities/schema`)

```json
{
  "name": "opportunity",
  "appId": "crm",
  "label": "Opportunity",
  "enableRecordType": true,
  "enableHierarchy": false,
  "eventActionsEnabled": true,
  "fields": [
    {
      "id": "f1a2b3c4-0001-4000-8000-000000000001",
      "name": "title",
      "label": "Title",
      "dataType": "String",
      "storageType": "Field",
      "mandatory": true
    },
    {
      "id": "f1a2b3c4-0002-4000-8000-000000000002",
      "name": "amount",
      "label": "Deal Amount",
      "dataType": "Currency",
      "storageType": "Field",
      "displayAs": "currency"
    },
    {
      "id": "f1a2b3c4-0003-4000-8000-000000000003",
      "name": "account_id",
      "label": "Account",
      "dataType": "Relation",
      "storageType": "Field",
      "relationConfig": {
        "entityId": "ent-account-uuid",
        "displayFields": ["name"]
      }
    }
  ]
}
```

### Create Record (`POST /entities/data/:entityId`)

```json
// Request
{
  "title": "Enterprise License — Acme Corp",
  "amount": 48000,
  "account_id": 12
}

// Response (201 Created)
{
  "recId": 101,
  "dataAreaId": "default",
  "entityId": "ent-opportunity-uuid",
  "title": "Enterprise License — Acme Corp",
  "amount": 48000,
  "account_id": 12,
  "recVersion": 1
}
```
