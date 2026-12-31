---
id: entity-model
title: Entity & Field Model
sidebar_label: Entity & Field Model
sidebar_position: 3
description: Dynamic and physical entities, 18 field data types, storage strategies, Lookup/Relation/Enum/Formula, RecordTypes, hierarchies, and TableRules.
---

# Entity & Field Model

Entities are the core domain data structures of Platform4x (`packages/models/src/entity-schemas.ts`). Each entity is stored as a `MetaTable` row with `type = "entity"`, and backs a physical SQL table (either auto-generated as `{appId}_{name}` or mapped to an existing physical table).

---

## 1. Dynamic Entities vs. Physical Tables

Platform4x supports two entity `sourceKind` modes:

| Mode (`sourceKind`) | Table Naming | Field Management | Use Case |
| :--- | :--- | :--- | :--- |
| **`dynamic`** | Derived as `{appId}_{name}` (lowercase, `name` 2–50 chars, immutable after creation) | Designer-managed; `Field` columns are DDL-migrated, `JsonData` fields live in `FieldData` | Custom business objects created in Studio or via Design Layer |
| **`physical-table`** | Mapped via `AssignPhysicalTableSchemaInput` to an existing `tableName` (`assignedTable`) | Fields marked `systemManaged: true` with `systemColumnName`; optional `primaryKeyField` (default `"Id"`) & `displayField` | Exposing platform/system tables (e.g., `Parties`, `Users`) to dynamic views, forms, and party roles |

Every `EntityRecord` includes standard system columns: `RecId`, `DataAreaId`, `EntityId`, `CreatedBy`, `CreatedAt`, `ModifiedBy`, `ModifiedAt`, and `RecVersion`.

---

## 2. Field Data Types & Storage Model

Platform4x defines **18 `FieldDataType` values** and **2 `FieldStorageType` strategies**:

### Storage Strategies (`storageType`)

- **`"Field"`**: Promoted to a real SQL column on the entity's table. Indexable, sortable, and joinable. **Required** for `Lookup` and `Relation` fields.
- **`"JsonData"`**: Packed into the `FieldData` JSON blob. **Required** for `File` and `Formula` fields.

### Supported Field Data Types

| Category | `dataType` | Storage Requirement | Notes |
| :--- | :--- | :--- | :--- |
| **Text & Identity** | `String`, `Text`, `Email`, `Phone`, `URL` | `Field` or `JsonData` | Supports `maxLength` and `Pattern` validation |
| **Numeric** | `Int`, `Decimal`, `Float`, `Currency` | `Field` or `JsonData` | `Currency` pairs with `displayAs: "currency"` |
| **Boolean & Temporal** | `Boolean`, `Date`, `DateTime` | `Field` or `JsonData` | `DateTime` supports `displayAs: "relative_time"` |
| **Choice & Shared Enum** | `DropDown`, `Enum` | `Field` or `JsonData` | `DropDown` owns inline `options` or `dataSource`; `Enum` references a shared `enum` MetaObject (`enumId`, `enumName`) |
| **Relational** | `Lookup`, `Relation` | **Must be `"Field"`** | `Lookup` joins any SQL table (`lookupConfig` or `dataSource`); `Relation` links another entity (`relationConfig`) |
| **Binary Reference** | `File` | **Must be `"JsonData"`** | Stores `{ id, name, size, contentType }` metadata; binary is managed by `AttachmentService` |
| **Computed** | `Formula` | **Must be `"JsonData"`** & `readOnly: true` | Virtual field computed at read time via SQL transpilation (`compiledSql`) or JS (`compiledJs`); never persisted |

### Naming & Reserved Fields

Custom field names must match `/^[a-z][a-z0-9_]{1,62}$/` (unless `systemManaged` or `systemColumnName` is set) and cannot collide with `RESERVED_FIELD_NAMES`:
`recid`, `dataareaid`, `entityid`, `createdby`, `createdat`, `createddatetime`, `modifiedby`, `modifiedat`, `modifieddatetime`, `recversion`, `fielddata`, `recordtype`, `parentid`, `path`.

---

## 3. Lookups, Relations, Enums & Formulas

```mermaid
flowchart LR
  E["Entity Field"] -->|"dataType = 'Lookup'"| L["LookupConfig<br/>table, idField, labelField, staticFilters"]
  E -->|"dataType = 'Relation'"| R["RelationConfig<br/>entityId, tableName, displayFields, valueField, conditions"]
  E -->|"dataType = 'Enum'"| EN["Enum MetaObject<br/>enumId, enumName"]
  E -->|"dataType = 'Formula'"| F["FormulaFieldConfig<br/>definition, returnType, compiledSql / compiledJs"]
```

- **`LookupConfig`**: Targets any system or entity table (`table`), storing `idField` (typically `"Id"`) and displaying `labelField` (must be a real SQL column, not JSON), with optional `staticFilters` and `recordType` constraints.
- **`RelationConfig`**: Targets a registered entity (`entityId`), resolves `tableName` automatically at schema-save time, supports multiple `displayFields`, optional `valueField` (defaults to `RecId`), `recordType` filtering, and `DecisionConditionGroup` constraints.
- **`FormulaFieldConfig`**: Supports return types `string`, `number`, `integer`, `boolean`, `date`, `datetime`, tracks `referencedFields`, and sets `sqlSupported` (default `true`).
- **Sequences**: Any field with `sequence: true` can auto-generate values using `sequencePrefix`, `sequenceTemplate`, `isOverwriteSequence`, and structured `sequencePattern` segments (`Date`, `Literal`, `Number`, `SpecialCharacter`, `Random`).

---

## 4. Field Validation & Display

- **Pre-SQL `FieldValidationRule`s**: Executed in order before persistence:
  - `Required`
  - `MinLength` / `MaxLength`
  - `MinValue` / `MaxValue`
  - `Pattern` (with custom `message`)
- **UI Presentation (`displayAs`)**: `default`, `badge`, `progress`, `rating`, `avatar`, `code`, `link`, `currency`, `relative_time`, `related_label`, plus conditional `badgeRules` (`DecisionConditionGroup` → `textColor` / `bgColor`) and `linkType` (`static`, `record`, `page`, `view`).

---

## 5. Record Types & Hierarchies

Entities support polymorphic sub-shapes and parent-child record trees:

- **`enableRecordType`**: Allows one entity table to host derived record shapes defined in `recordTypes` (`RecordTypeDefinition`).
  - Each record type has a unique `code` (cannot equal the base entity `name`), `label`, and `additionalFields`.
- **`enableHierarchy`**: Requires `enableRecordType: true` (enforced by Zod refinement).
  - Enables `parentId` and `rootsOnly` filtering on list queries (`ListParamsSchema`).
  - Enforces strict child-type rules: `baseAllowedChildRecordTypeCodes` for base records and `allowedChildRecordTypeCodes` per `RecordTypeDefinition` (omitted = no children allowed).

---

## 6. Table Rules & Attachment Types

### `TableRule` Lifecycle Hooks

`TableRule`s run in-process in the service layer before/after SQL operations across six triggers:
`OnBeforeInsert`, `OnAfterInsert`, `OnBeforeUpdate`, `OnAfterUpdate`, `OnBeforeDelete`, `OnAfterDelete`.

Each rule can filter by `condition` (`DecisionConditionGroup | null`) and `recordTypeCodes`, and execute actions:
- `Validation` (`Required`, `MinMax`, `MinLength`, `MaxLength`, `Pattern`, `StartsWith`, `EndsWith`)
- `RequireField` / `BlockSave` / `Alert`
- `SetFieldValue` (from `manual`, `field`, or `formula`) / `ClearField`
- `TriggerFlow` / `Flow` (with `TableRuleFlowParamMapping`)

### `EntityAttachmentTypeDefinition`

Entities can declare typed attachment slots (`code` in `UPPER_SNAKE_CASE`, e.g., `ID_PROOF`, `INVOICE`) with `required`, `multiple`, `allowedExtensions`, and `maxFileSizeMb` constraints.
