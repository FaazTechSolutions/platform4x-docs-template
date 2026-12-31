---
id: decisions
title: Decisions (Tables & Trees)
sidebar_label: Decisions
sidebar_position: 10
description: Code-mirrored reference for Platform4x Decision Tables & Trees (decision_table, decision_tree, decision_table_data, decision_tree_data), shared condition AST, Decision Engine (packages/decision-engine), and /decisions API.
---

# Decisions (Tables & Trees)

Platform4x models declarative business rules as **Decision Tables** and **Decision Trees** in `packages/models/src/decision-schemas.ts`, evaluates them in `packages/decision-engine/src/` (`evaluate.ts`, `table-executor.ts`, `tree-executor.ts`), and exposes them through `/decisions` (`apps/api/src/routes/decisions.ts`).

---

## 1. MetaTable Storage Split (`SQL_ONLY_META_TYPES`)

Decision definitions and their rule data are stored as separate `MetaTableType`s:
- **Definitions** (`DEFINITION_META_TYPES`): `decision_table`, `decision_tree` — store `DecisionSchemaBodySchema` (`inputType`: `"parameters"` | `"entity"` | `"schema"`, `inputs`, `outputs`, `Condition`, `Result`, `hitPolicy`: `"first"` | `"all"`).
- **Rule Data** (`SQL_ONLY_META_TYPES`, always kept in SQL): `decision_table_data` (`DecisionTableRowsSchema`) and `decision_tree_data` (`DecisionTreeNodeSchema[]`).

---

## 2. Shared Condition AST (`DecisionConditionGroupSchema`)

The same condition AST powers Decision Tables, Decision Trees, `TableRule`s, `QueryBuilder`, `EntityAction` eligibility, and `ExperienceActionAssignment` visibility:

- **Recursive Groups**: `DecisionConditionGroup` (`logic: "and" | "or"`, `rules: Array<DecisionConditionRule | DecisionConditionGroup>`).
- **15 Operators (`DecisionOperatorSchema`)**: `"eq"`, `"neq"`, `"gt"`, `"gte"`, `"lt"`, `"lte"`, `"contains"`, `"not_contains"`, `"starts_with"`, `"ends_with"`, `"in"`, `"not_in"`, `"is_empty"`, `"is_not_empty"`, `"any"`.
- **4 Operand Kinds (`OperandSchema`)**:
  - `"field"` (`ref`)
  - `"param"` (`name`)
  - `"literal"` (`value`, `dataType`: `"string"` | `"number"` | `"boolean"` | `"date"`)
  - `"formula"` (`expression`, optional `returnType` via `FormulaReturnTypeSchema`)

---

## 3. Decision Tables vs. Decision Trees

```mermaid
flowchart LR
  IN["Input Payload<br/>(parameters / entity / schema)"] --> AST["evaluate.ts<br/>(DecisionConditionGroup)"]
  AST -->|"hitPolicy: first | all"| TBL["table-executor.ts<br/>(DecisionTableRow: return | transform)"]
  AST -->|"recursive children[]"| TREE["tree-executor.ts<br/>(DecisionTreeNode: continue | return | transform)"]
```

| Feature | Decision Table (`decision_table`) | Decision Tree (`decision_tree`) |
| :--- | :--- | :--- |
| **Rule Structure** | Ordered `DecisionTableRow[]` (`orderId`, `isDefault`, `rules`) | Recursive `DecisionTreeNode[]` (`condition`, `children[]`, `isDefault`, `fallbackResult`) |
| **Hit / Action Semantics** | `hitPolicy`: `"first"` \| `"all"`; `actionType`: `"return"` \| `"transform"` | `actionType`: `"continue"` \| `"return"` \| `"transform"` |
| **Transforms** | `transformCode` (`"javascript"` \| `"jsonata"`) | `transformCode` (`"javascript"` \| `"jsonata"`) |

---

## 4. Decisions API (`/decisions` in `apps/api/src/routes/decisions.ts`)

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /decisions` | `decisions:read` | List decision definitions |
| `GET /decisions/:decisionId` | `decisions:read` | Get single decision definition |
| `POST /decisions` | `decisions:create` | Create decision table or tree |
| `PUT /decisions/:decisionId` | `decisions:update` | Update decision definition |
| `DELETE /decisions/:decisionId` | `decisions:delete` | Delete decision |
| `GET /decisions/:decisionId/data` | `decisions:read` | Fetch decision table rows or tree nodes |
| `PUT /decisions/:decisionId/data` | `decisions:update` | Save decision table rows or tree nodes |
| `POST /decisions/:decisionId/activate` | `decisions:update` | Activate decision |
| `GET /decisions/:decisionId/versions` | `decisions:read` | List decision versions |
| `POST /decisions/tables/:decisionId/execute` | `decisions:execute` | Execute a Decision Table |
| `POST /decisions/trees/:decisionId/execute` | `decisions:execute` | Execute a Decision Tree |

---

## 5. Sample Request & Execution Payloads

### Save Decision Table Rows (`PUT /decisions/:decisionId/data`)

```json
[
  {
    "id": "row-high-value",
    "orderId": 1,
    "isDefault": false,
    "actionType": "return",
    "rules": {
      "logic": "and",
      "rules": [
        {
          "id": "c1",
          "operator": "gte",
          "left": { "kind": "field", "ref": "amount" },
          "right": { "kind": "literal", "value": 25000, "dataType": "number" }
        }
      ]
    },
    "results": { "tier": "enterprise", "requiresApproval": true }
  }
]
```

### Execute Decision Table (`POST /decisions/tables/:decisionId/execute`)

```json
// Request
{ "amount": 48000 }

// Response
{
  "matched": true,
  "results": { "tier": "enterprise", "requiresApproval": true }
}
```
