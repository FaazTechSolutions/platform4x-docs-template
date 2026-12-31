---
id: schema-registry
title: Schema Registry
sidebar_label: Schema Registry
sidebar_position: 5
description: Reusable JSON Schema draft 2020-12 registry for field_set, object, and composite schemas.
---

# Schema Registry

The **Schema Registry** (`packages/models/src/schema-registry.ts`) provides reusable **JSON Schema draft 2020-12** definitions stored in `MetaTable` with `type = "schema"`. It allows teams to define canonical field sets, standalone objects, and composed schemas once and reference them across entities, forms, and APIs.

---

## 1. Schema Kinds (`AppSchemaKind`)

Every `AppSchemaDefinition` declares a `kind` that governs how it can be composed:

| `kind` | Purpose | `includes` Allowed? |
| :--- | :--- | :--- |
| **`field_set`** | Reusable group of fields (e.g., address block, audit metadata) | Must **not** have `includes` |
| **`object`** | Standalone object schema with a complete JSON Schema root | Must **not** have `includes` |
| **`composite`** | Aggregated schema composed from one or more other registry schemas | **Required** (`includes.length >= 1`) |

---

## 2. Schema Definition Structure

`AppSchemaDefinitionSchema` validates the `data` payload of a `schema` MetaTable row:

```typescript
{
  id?: string;              // Optional UUID
  kind: "field_set" | "object" | "composite";
  label: string;            // Human-readable name
  description?: string;
  jsonSchema: Record<string, unknown>; // JSON Schema draft 2020-12 root object
  example?: unknown;        // Optional example instance for the Example panel
  includes?: AppSchemaReference[];     // Only for kind = "composite"
}
```

### Composition via `includes` and `$ref`

- **Property-level `$ref`**: Properties inside `jsonSchema` may use `$ref` (with optional `title` / `description`) pointing to another registry entry's root `$id` URI.
- **Composite `includes`** (`AppSchemaReference`):

```mermaid
flowchart LR
  C["Composite Schema<br/>(kind: 'composite')"] -->|"includes (mode: 'inline' | 'nested')"| FS["Field Set<br/>(kind: 'field_set')"]
  C -->|"includes (schemaVersion: number | 'active')"| OB["Object Schema<br/>(kind: 'object')"]
```

| `AppSchemaReference` Field | Type | Description |
| :--- | :--- | :--- |
| `schemaId` | `string` | Non-empty ID of the target `schema` MetaObject |
| `schemaVersion` | `number \| "active"` | Pin a specific integer version (`>= 0`) or track `"active"` |
| `alias` | `string` | Optional alias when mounting the included schema |
| `mode` | `"inline" \| "nested"` | Flatten properties inline or nest under a sub-object |
| `required` | `boolean` | Whether the included schema block is required |

### Validation Rules

`collectAppSchemaKindRuleIssues` enforces strict structural invariants via `superRefine`:
1. A `composite` schema **must** list at least one entry in `includes`, and every entry must have a non-empty `schemaId`.
2. `object` and `field_set` schemas **cannot** specify `includes`.
