---
id: blueprints-design-layer
title: Blueprints & Application Design Layer
sidebar_label: Blueprints & Design Layer
sidebar_position: 7
description: Hierarchical Blueprint definitions (blueprint, blueprint_node, blueprint_event) and the Application Design Layer lifecycle (design, design_version, design_object).
---

# Blueprints & Application Design Layer

Platform4x provides two higher-order metadata layers on top of `MetaTable`: **Blueprints** for hierarchical entity/record-type orchestration, and the **Application Design Layer** for authoring, reviewing, and compiling business specifications into runtime MetaObjects.

---

## 1. Blueprints (`blueprint`, `blueprint_rootNode`, `blueprint_node`, `blueprint_event`)

Blueprints (`packages/models/src/blueprint-schemas.ts`) model structured, multi-node processes and event-driven behaviors bound to an entity:

```mermaid
flowchart TB
  BP["blueprint<br/>(entityId, rootNodeId, type, childBehaviour,<br/>completionPolicy, statusField, dataFormId)"] -->|"parentType = 'blueprint'"| BPR["blueprint_rootNode<br/>(root node recordType & initial form)"]
  BP -->|"parentType = 'blueprint'"| BPN["blueprint_node<br/>(recordType, parentNodeId, path,<br/>dataFormId, placeholders, fields)"]
  BPN -->|"parentType = 'blueprint_node'"| EVT["event (source = 'blueprint_node')<br/>(triggerKey: on_start | on_advance | on_complete)"]
  BPN -->|"parentType = 'blueprint_node'"| BPE["blueprint_event<br/>(condition, actions[])"]
```

- **`blueprint`** (`BlueprintBodySchema`):
  - Bound to an `entityId` with optional `rootNodeId` and `type`: `"workflow" | "process" | "project" | "sop" | "checklist" | "task"` (default `"process"`).
  - Controls child execution via `childBehaviour`: `"sequential" | "parallel" | "conditional"` and parent completion via `completionPolicy`: `"all" | "any" | "count" | "percentage"` (with optional `completionPolicyValue`).
  - Uses `statusField` (default `"recordstatus"`) to detect record completion against `BlueprintCompleteRecordStatus` (`"completed" | "closed" | "done" | "approved"`), and supports `enableInsertEvent`, `enableUpdateEvent`, `enableDeleteEvent`, `dataFormId`, `placeholders`, `fields` (`ActionTemplateField`), and `addonConfigs`.
- **`blueprint_rootNode` / `blueprint_node`** (`BlueprintNodeBodySchema`):
  - Targets a specific `recordType` on the entity and forms a hierarchy tree via `parentNodeId` and `path`.
- **`blueprint_event`** (`BlueprintEventBodySchema`):
  - Evaluates an optional `DecisionConditionGroup` and dispatches `BlueprintAction`s (`trigger_flow`, `run_script`, `create_record`, `update_record`, `custom`).

### Runtime Execution & Queue Pipeline (`BlueprintEngineService` & `blueprint-jobs`)

1. **Initiation (`EntityDataService.create`)**:
   - When a record is created for a blueprint-governed entity (or with `__blueprintId`), `EntityDataService` raises `on_start` events (`source: "blueprint_node"`) and publishes a `"blueprint-jobs"` message (`action: "create"`) to `QueueAdapter`.
2. **Completion (`EntityDataService.update`)**:
   - When a blueprint record is updated (non-internal) and either `__nodeStatus === "completed"` or its `recordstatus` matches `BlueprintCompleteRecordStatus` (`"completed"`, `"closed"`, `"done"`, `"approved"`), `EntityDataService` publishes a `"blueprint-jobs"` message (`action: "complete"`).
3. **Background Execution (`BlueprintEngineService.advanceBlueprint`)**:
   - Consumed from the `"blueprint-jobs"` queue by `memory-queue-worker.ts`, `bullmq-worker.ts`, and `apps/api/src/index.ts` (Cloudflare Queue):
     - **`create`**: Fires `on_advance` node events, resolves initial active child nodes (`sequential` / `parallel` / `conditional` with `DecisionConditionGroup`), and recursively pre-creates child entity records down to leaf nodes (`__blueprintId`, `__blueprintNodeId`, `__blueprintInstanceId`, `__nodeStatus: "active"`).
     - **`complete`**: Marks the node `__nodeStatus: "completed"`, triggers `on_complete` events, evaluates the parent's `completionPolicy`, and either propagates completion upward or starts the next eligible sibling node.
4. **Execution History APIs (`apps/api/src/routes/blueprints.ts`)**:
   - `GET /blueprints/:blueprintId/executions` — Paginated root execution records.
   - `GET /blueprints/:blueprintId/executions/:parentId/expand` & `GET /blueprints/:blueprintId/executions/expand` — Paginated immediate 1-level child node executions for a given `parentId`.

---

## 2. Application Design Layer (`design`, `design_version`, `design_object`)

The Application Design Layer (`packages/models/src/design-schemas.ts`, `packages/models/src/design-spec-schemas.ts`) bridges functional requirements and runtime metadata:

> **DESCRIBE → DESIGN → REVIEW → APPROVE → COMPILE → EXECUTE**

### MetaObject Representation

| `MetaTableType` | Role | Mutability |
| :--- | :--- | :--- |
| **`design`** | Live design container (`DesignBody`: `title`, `description`, `businessObjective`, `icon`, `document` blocks; `DesignMeta` in `AdditionalData`) | Editable in `draft` and `rejected` states |
| **`design_version`** | Immutable frozen snapshot (`DesignVersionBody` + `DesignVersionMeta` with `submittedBy`, `approvedBy`, `provenance`) | Written once, never updated |
| **`design_object`** | Business-level specification object owned by a design (`DesignObjectKind`: `"entity"` or `"enum"`) | Scaffolds into runtime `entity` and `enum` MetaObjects |

### Design Lifecycle (`DesignStatus`)

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> in_review : Submit
  in_review --> approved : Approve
  in_review --> rejected : Reject
  rejected --> draft : Revise
  approved --> compiled : Compile / Scaffold
  compiled --> released : Package Release
```

- **Editable States**: Only `draft` and `rejected` designs can be edited in place (`DESIGN_EDITABLE_STATUSES`).
- **Business-Level Spec (`DesignObjectKind`)**:
  - **`entity`** (`EntitySpec`): Captures `label`, `appId`, `fields` (`EntityFieldSpec` with `name`, `label`, `dataType`, `isKey`, `required`, `relatedEntity`, `relatedField`, `choices`, `enumRef`, `formula`), and optional `statusField` + `states` (`LifecycleStateSpec` with `isInitial`, `isTerminal`, `meaning`, `setWhen`)—deliberately omitting low-level storage decisions until scaffolding.
  - **`enum`**: Captures shared value sets (`code`, `label`, meaning) so `entity` fields can reference them before compilation.

---

## 3. Blueprint Persistence & Sample JSON Payloads

Blueprints (`blueprint`, `blueprint_node`, `blueprint_event`) are persisted as `MetaTable` rows via `/metatable` and can be referenced by `source: "blueprint_node"` events in `/api/v1/events/:dataAreaId/definitions`:

### `blueprint` (`BlueprintBodySchema`)

```json
{
  "entityId": "ent-deployment-uuid",
  "type": "process",
  "childBehaviour": "sequential",
  "completionPolicy": "all",
  "statusField": "recordstatus",
  "dataFormId": "df-deployment-uuid",
  "placeholders": ["customerName", "startDate"],
  "fields": [
    { "fieldName": "status", "templateValue": "pending_approval" }
  ],
  "addonConfigs": []
}
```

### `blueprint_node` (`BlueprintNodeBodySchema`)

```json
{
  "recordType": "standard_deployment",
  "parentNodeId": "bpn-root-uuid",
  "path": "/root/ops_review",
  "dataFormId": "df-ops-review-uuid",
  "placeholders": ["reviewerId"],
  "fields": [
    { "fieldName": "review_stage", "templateValue": "operations" }
  ]
}
```

### `blueprint_event` (`BlueprintEventBodySchema`)

```json
{
  "description": "Trigger mobilization flow when operations approves",
  "condition": {
    "logic": "and",
    "rules": [
      {
        "id": "r1",
        "operator": "eq",
        "left": { "kind": "field", "ref": "status" },
        "right": { "kind": "literal", "value": "approved", "dataType": "string" }
      }
    ]
  },
  "actions": [
    {
      "id": "act-1",
      "type": "trigger_flow",
      "config": { "flowId": "flow-mobilize-uuid" }
    }
  ]
}
```
