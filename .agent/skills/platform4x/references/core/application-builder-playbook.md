---
id: application-builder-playbook
title: Developer & AI Agent Playbook
sidebar_label: Builder & Agent Playbook
sidebar_position: 10
description: Step-by-step guide for developers and AI agents to translate business requirements and designs into Platform4x MetaObjects, executions, and experiences.
---

# Developer & AI Agent Playbook

:::tip Default Workflow: AI-Native SDLC Playbook
By default, when reading docs or requirements into a Platform4x Marketplace Package, **always** follow the 6-stage [AI-Native SDLC Playbook](./ai-native-sdlc): **Plan (`intent.md`) → Design (`spec.md` & `plan.md`) → Build (`manifest.json`) → Test (`validate-package.mjs` & `dry-run`) → Deploy (`publish` & `install`) → Maintain (feedback loop)**.
:::

This playbook is the practical guide for **developers** and **AI coding agents** building applications on Platform4x. It shows how to take **business requirements and solution designs** and construct a complete application—entities, business logic, executions, and experiences—as a **Platform4x Marketplace Package**.

:::important Generate a Platform4x Marketplace Package, Not Standalone Framework Code
Do **not** generate standalone React/Node/SQL application codebases to run the target application. Everything generated from these docs must be structured as a **Platform4x Marketplace Package** (declarative `MetaTable` / `EntitySchema` / `Role` / `Experience` manifests) ready to be dry-run, imported, or installed into the **Platform4x Runtime** via the Package & Marketplace APIs (`apps/api/src/routes/packages.ts`):
- **Dry-run & Apply Import**: `PackageImportRequestSchema` → `POST /packages/import/apply`
- **Marketplace Install & Dry-Run**: `POST /packages/marketplace/:id/dry-run` and `POST /packages/marketplace/:id/install`
- **Rollback**: `POST /packages/:id/rollback`
- **Component & Dependency Analysis**: `GET /packages/components/candidates` and `POST /packages/components/analyze`
:::

---

## 1. Requirement-to-Metadata Translation Matrix

When reading a Business Requirement Document (BRD) or `design` specification, map each business concept to its canonical Platform4x MetaObject:

| Business Requirement Concept | Platform4x Primitive (`MetaTableType` / Table) | Reference Doc |
| :--- | :--- | :--- |
| **Application / Module** | `app`, `group`, `tag`, `capabilities` | [MetaTable & MetaCatalog](./metatable-metacatalog) |
| **Shared Picklists / Statuses** | `enum` | [Entity & Field Model](./entity-model) |
| **Reusable Field Blocks** | `schema` (`field_set`, `object`, `composite`) | [Schema Registry](./schema-registry) |
| **Business Objects & Tables** | `entity` (`Field` + `JsonData`, `Lookup`, `Relation`, `Formula`) | [Entity & Field Model](./entity-model) |
| **Sub-types & Parent-Child Trees** | `RecordTypeDefinition` + `enableHierarchy` | [Entity & Field Model](./entity-model) |
| **Inline Validation & Hooks** | `TableRule` (`OnBeforeInsert`, `OnAfterUpdate`, etc.) | [Entity & Field Model](./entity-model) |
| **Participants & Business Roles** | `PartyRoles`, `PartyRoleAssignments` | [Party Model & Multi-Tenancy](./party-model) |
| **Scoped Data Views** | `query_builder`, `view`, `form`, `data_form` | [Experience Semantic Layer](./experience-semantic-layer) |
| **Automated Processes & Rules** | `flow`, `decision_table`, `decision_tree`, `event`, `event_action`, `script` | [MetaTable & MetaCatalog](./metatable-metacatalog) |
| **Multi-step Record Lifecycles** | `blueprint`, `blueprint_node`, `blueprint_event` | [Blueprints & Design Layer](./blueprints-design-layer) |
| **User Context & Allowed Actions** | `experience`, `portal`, `entity_action`, `experience_action_assignment` | [Experience Semantic Layer](./experience-semantic-layer) |
| **Knowledge & AI Execution** | `document`, `document_folder`, `agent`, `dynamic-agent`, `skill`, `ai-guardrails` | [Experience Semantic Layer](./experience-semantic-layer) |

---

## 2. Canonical MetaObject Creation Order

Always create MetaObjects in **dependency order** so `Relation`, `Enum`, `Query`, `Action`, and `MetaRef` edges resolve cleanly without dangling references:

```mermaid
flowchart TB
  S1["1. App & Taxonomy<br/>(app, group, tag, capabilities)"] --> S2["2. Shared Types<br/>(enum, schema)"]
  S2 --> S3["3. Domain Entities<br/>(entity, RecordTypes, TableRules)"]
  S3 --> S4["4. Party & Access<br/>(PartyRoles, RBAC)"]
  S4 --> S5["5. Queries & UI<br/>(query_builder, view, form, menu)"]
  S5 --> S6["6. Execution & Logic<br/>(decision_table, flow, entity_action, event, blueprint)"]
  S6 --> S7["7. Experience & AI<br/>(experience, experience_action_assignment, document, agent)"]
  S7 --> S8["8. Validate & Review Gate<br/>(Schema + Binding + RBAC Checklist)"]
  S8 --> S9["9. Publish & Install<br/>(Apps4x Store -> dry-run / install)"]
```

---

## 3. Worked Example: Requirement → Metadata

Suppose a requirement states:
> *"Employees can be assigned to customers for deployments, provided deployment dates do not overlap. Customers can view their own active deployments and request a cancellation; Operations can approve or complete deployments."*

An AI agent or developer constructs this in dependency order:

1. **Shared Enums (`enum`)**:
   - `deployment_status`: `draft`, `pending_approval`, `active`, `completed`, `cancelled`.
2. **Entities (`entity`)**:
   - `employee` (with `employee_code`, `full_name`, `status` as `Enum`).
   - `deployment` with:
     - `employee_id` (`Relation` → `employee`, `storageType: "Field"`)
     - `customer_id` (`Relation` → `customer`, `storageType: "Field"`)
     - `start_date`, `end_date` (`Date`, `storageType: "Field"`, `mandatory: true`)
     - `status` (`Enum` → `deployment_status`)
     - `TableRule` (`OnBeforeInsert` / `OnBeforeUpdate`): invokes `TriggerFlow` to reject overlapping `[start_date, end_date]` for the same `employee_id`.
3. **Party Roles (`PartyRoles` via `apps/api/src/routes/party-types.ts`)**:
   - `Customer` role bound to `customer` entity (`IdentityField: "Id"`).
   - `Employee` role bound to `employee` entity (`IdentityField: "Id"`).
4. **Scoped Queries (`query_builder` via `QueryBuilderSchema`)**:
   - `customer_active_deployments`: `deployment WHERE customer_id = CurrentParty AND status = 'active'`.
   - `ops_all_deployments`: `deployment` (unfiltered for Operations).
5. **Core & Scoped Actions (`entity_action` + `experience_action_assignment`)**:
   - Core actions (`EntityActionPersistenceKind`: `update` / `custom`, with `EntityActionTransitionSchema` on `status`) on `deployment`: `request_cancel`, `approve`, `complete`.
   - Customer Experience (`ExperienceConfigDataSchema` with `partyFilter.partyRoleName: "Customer"`) binds `request_cancel` via `ExperienceActionAssignmentBodySchema` (`experienceQueryId`, `targetEntityId`, `targetActionKey`, `visibilityCondition`).
   - Operations Experience binds `approve` and `complete` to `ops_all_deployments`.
6. **Knowledge & AI (`document` + `agent` / `dynamic-agent` + `skill`)**:
   - Customer Experience scopes deployment FAQ `document`s (`DocumentPermissionOverrideSchema`); Operations Experience scopes SLA runbooks and an approval-assistant `agent` (`AgentDataSchema` with `ragEnabled: true`, `guardrailEnabled: true`, `partyRoleName: "Operations"`).
7. **Verification & Packaging (`MetaRef` + `Packages`)**:
   - Inspect `MetaRef` `ApplicationIndex` and `ReferencePage` (`packages/models/src/metaref-schemas.ts`) for `deployment` to confirm all outbound/inbound edges are `resolved` with `danglingCount === 0`, then export via `PackageManifestSchema` (`packages/models/src/package-manifest.ts`).

---

## 4. Non-Negotiable Rules for Developers & AI Agents

1. **Follow the Change Lifecycle**:
   - New features follow **New Development** (`Discovery → Design → Approval → Metadata`).
   - Changes to existing behavior follow **Enhancement** (`Change Request → Impact Analysis → Proposed Design → Approval → Implementation`)—never silently mutate live entities without impact analysis.
   - See [Discovery & Solution Design Guide](./discovery-and-solution-design).
2. **Respect Storage Rules**:
   - `Lookup` and `Relation` fields **must** use `storageType: "Field"`.
   - `File` and `Formula` fields **must** use `storageType: "JsonData"` (`Formula` must also be `readOnly: true`).
3. **Tenant Isolation (`DataAreaId`)**:
   - Never omit `DataAreaId` scoping in queries, `MetaTable` operations, or `PartyRoles`.
4. **Cross-Runtime Compatibility**:
   - Platform4x runs on **Cloudflare Workers** and **Node.js**. Any supporting TypeScript code must use `.js` extensions on internal imports and dynamic imports for Node-only database drivers.

---

## 5. Pre-Publish Validation & Review Gate (AI-Native SDLC)

Before publishing any generated `manifest.json` to **Apps4x Store** (`POST /packages/marketplace/publish`), complete both automated validation and the review checklist:

### A. Automated Package Checks

Run the zero-dependency validator included in `apps/documents/scripts/validate-package.mjs` (or from `apps/documents` via `npm run validate:package -- <path-to-manifest.json>`):

```bash
node apps/documents/scripts/validate-package.mjs path/to/manifest.json
```

It enforces:
1. **Top-Level `PackageManifestSchema`**: `formatVersion: "1.0"`, `name`, `version`, `createdAt`, `createdBy`, `components[]` (no `"package"` wrapper).
2. **Component Format & References**:
   - Every `id` is a valid **UUID v4** (`ViewSourceSchema` requires `z.string().uuid()`).
   - `data` is a **JSON-stringified string**, `dependencies` is an array of `{ type, id?, name?, required? }` objects, and no `parentId` or `dependency.id` is dangling.
3. **Top-Level Parent Bindings**:
   - `menu_item` → `parentType: "menu" | "menu_item"`, `parentId`
   - `data_form`, `entity_action`, `view` → `parentType: "entity"`, `parentId`
   - `experience` → `parentType: "app"`, `parentId`
   - `blueprint_node`, `blueprint_rootNode` → `parentType: "blueprint"`, `parentId`
4. **Schema-Specific Contracts**:
   - `app` & `experience`: `theme`, `layout.activeMenuId`, and `navigationMenus` at the top level of `data` (not nested under `data.config`).
   - `entity`: Every `defaultValue` is a `string`, no duplicate field names, and every `attachmentTypes[]` item includes `id`, `UPPER_SNAKE_CASE` `code`, and `label`.
   - `view`: Includes `label`, `source: { kind, id }` (not `sourceKind`/`sourceId`), and `isPublic: true`.
   - `query_builder`: Includes `select` (min 1 column, plus hidden `RecId` & `RecVersion` on `list` queries), `aggFn` (not `fn`) for aggregates, `{ sourceAlias, columnName }` objects in `groupBy`, and `DecisionConditionGroupSchema` (`left`/`right`) in `where.rules`.

### B. Pre-Publish Review Checklist
- **Traceability:** Every component traces to an approved requirement/design specification; zero standalone React/Node/SQL app code was generated.
- **Security & Scoping:** `role` permissions are least-privilege; sensitive `menu_item`s and `entity_action`s enforce `requiredPermission`; `experience`s configure `partyFilter` / `teamScoped`.
- **Safe Rollout:** Publish via `POST /packages/marketplace/publish`, then in target environments run `POST /packages/marketplace/:id/dry-run` before `POST /packages/marketplace/:id/install` (with `POST /packages/:id/rollback` available if needed).
