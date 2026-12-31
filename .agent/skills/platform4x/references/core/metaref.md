---
id: metaref
title: MetaRef (Metadata Reference Graph)
sidebar_label: MetaRef Dependency Graph
sidebar_position: 4
description: Derived dependency graph across MetaObjects, ReferenceEdge confidence and modes, IndexRun drift, and TypeCoverage.
---

# MetaRef (Metadata Reference Graph)

**MetaRef** (`packages/models/src/metaref-schemas.ts`) is the generated, read-only reference and dependency graph of all MetaObjects in a running Platform4x application. Nothing in MetaRef is manually authored—every node and edge is derived from `MetaTable` rows so the reference cannot drift from the system it describes.

---

## 1. Directed Dependency Edges (`ReferenceEdge`)

Each dependency between two MetaObjects is represented as a directed `ReferenceEdge`:

```mermaid
flowchart LR
  SRC["Source MetaObject<br/>(sourceType, sourceId, sourceName)"] -->|"relationship<br/>(e.g. 'reads entity', 'invokes flow')<br/>confidence + mode"| TGT["Target MetaObject<br/>(targetType, targetKey → targetId)"]
```

| Field | Type | Description |
| :--- | :--- | :--- |
| `sourceType`, `sourceId`, `sourceName` | `string` | Originating MetaObject |
| `targetType` | `string` | Expected target `MetaTableType` |
| `targetKey` | `string` | Raw identifier or name as written in the source payload |
| `targetId`, `targetName` | `string \| null` | Resolved target row ID/name; `null` indicates a **dangling reference** |
| `relationship` | `string` | Semantic edge label (e.g., `"reads entity"`, `"invokes flow"`) |
| `confidence` | `"resolved" \| "inferred"` | How the edge was matched |
| `mode` | `"strict" \| "soft"` | Whether `targetKey` always denotes a MetaObject |
| `location` | `string` | JSON path in the source payload for diagnosis |

### Confidence Levels

- **`resolved`**: The payload carried an identifier that matched a real `MetaTable` row.
- **`inferred`**: The payload carried a name matched by string equality. Because names are not guaranteed unique across apps, inferred edges are explicitly marked and never presented as certain.

### Strict vs. Soft Edges

- **`strict`** (default): The key always denotes a MetaObject; a `null` `targetId` is surfaced as a dangling reference.
- **`soft`**: The key may or may not be a MetaObject reference. A soft edge with no target is **stored but hidden**—if the target MetaObject appears later, the edge can be resolved without re-extracting.

---

## 2. Extraction Coverage & Drift (`IndexRun` & `TypeCoverage`)

Because extractors can silently stop matching if a payload shape evolves elsewhere in the platform, MetaRef tracks explicit coverage and drift metrics per `IndexRun`:

### `TypeCoverage`

| Field | Description |
| :--- | :--- |
| `type` | `MetaTableType` being analysed |
| `rowsProcessed` | Total rows inspected |
| `rowsWithReferences` | Rows that produced at least one edge |
| `edgeCount` | Total edges extracted |
| `danglingCount` | Edges with `targetId === null` |
| `analysed` | `false` when no allowlist entry covers this type (distinguishes "not analysed" from "no dependencies") |

### `IndexRun` & Drift Detection

- **`activeGeneration`**: The generation reads are currently served from (`null` if never indexed).
- **`completedAt` vs `lastWriteThroughAt`**: Incremental write-through updates keep the graph current between full rebuilds.
- **`drift`**: `{ added, removed, changed }` counts measuring how far the live graph had drifted from `MetaTable` truth when the index run started (detecting writes that bypassed the write-through listener).

---

## 3. Reference Pages & Application Index

MetaRef exposes two primary read projections:

- **`ReferencePage`**: Complete inspection view for one MetaObject:
  - `identity` (`ReferenceIdentity`: id, type, name, label, status, appId, version, parent, group, tags, capabilities, audit)
  - `members` (`MemberSection[]`: type-appropriate member rows with badges such as `"key"`, `"required"`, `"Lookup"`)
  - `outbound` & `inbound` (`ReferenceEdge[]`)
  - `related` (`ReferenceIdentity[]`)
  - `referencesAnalysed` (`boolean`) & `indexedAt` (`string | null`)
- **`ApplicationIndex`**: Groups all objects belonging to an `appId` by `type` (`ApplicationIndexGroup`), including per-type `analysed` flags and `objectCount`.

---

## 4. Package Import & Indexing

When a Marketplace Package is imported or installed via `PackageService.applyImport`, Platform4x automatically triggers `MetaRefIndexService.reindex(dataAreaId)` in the background once the package status is set to `installed`. This ensures newly imported apps, entities, views, relations, menus, and their dependency edges are indexed into the Metadata Reference graph without manual intervention.

- **Manual Rebuild**: For packages imported before automatic reindexing (or to clear drift), click **Rebuild Index** in the Metadata Reference UI or call `POST /metaref/index/rebuild`.
- **Relation MetaObjects**: Entity `Relation` fields are automatically synced via `EntityRelationService.syncEntityRelations(...)` during package import/install (`status: "draft"`), so they are included in the reference graph when indexed.
