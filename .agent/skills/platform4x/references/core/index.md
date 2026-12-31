---
id: index
title: Platform4x Architecture Model
sidebar_label: Architecture Overview
sidebar_position: 1
description: Architecture and conceptual guide to the Platform4x metadata-driven application model.
---

# Platform4x Architecture Model

Platform4x is a **metadata-driven, experience-aware enterprise platform** running on **Cloudflare Workers** (D1, R2, KV) and **Node.js** (SQLite, PostgreSQL, MSSQL, Neon). Instead of hardcoding domain models in application source code, Platform4x represents its entire structural, contextual, behavioral, and UI vocabulary as **MetaObjects** governed by a unified **Semantic Experience Model**:

> **`Entity + Meaning + Context + Role + Scope + Knowledge + Allowed Actions`**

Your **core Entity Metadata** defines the global enterprise model, while the **Experience Layer** adds **contextual semantics**—governing who the participant is, what data and knowledge are relevant, and what actions users or AI agents can execute.

**Who this documentation is for:** Future **Platform4x developers** and **AI coding agents** who take business requirements and solution designs and build complete applications—entities, rules, flows, executions, and experiences—in the **Platform4x Metadata way**. Start with the [AI-Native SDLC Playbook](./ai-native-sdlc) (the default workflow) and the [Builder & Agent Playbook](./application-builder-playbook) for the step-by-step recipe.

:::important Output Target: Platform4x Marketplace Packages (Not Standalone Apps)
Developers and AI agents using this documentation **must not** generate standalone framework applications (such as independent React, Next.js, Express, or raw SQL codebases) to run the business app. Instead, all generated output must be a **Platform4x Marketplace Package**—a declarative metadata manifest (`app`, `entity`, `data_form`, `view`, `query`, `blueprint`, `event`, `event_action`, `flow`, `decision`, `menu`, `experience`, `role`/permissions, etc.) that is **imported or installed into Platform4x** (`PackageService` / Marketplace) and executed directly by the **Platform4x Runtime**.
:::

---

## Architectural Layers

The Platform4x architecture is organized into six interconnected layers:

```mermaid
flowchart TB
  subgraph Design["1. Authoring & Structure"]
    DL["Design Layer<br/>(design, design_version, design_object)"]
    BP["Blueprints<br/>(blueprint, blueprint_node, blueprint_event)"]
    SR["Schema Registry<br/>(field_set, object, composite)"]
  end

  subgraph Core["2. Universal Metadata Backbone"]
    MT["MetaTable<br/>(60+ MetaTableType kinds)"]
    MC["MetaCatalog<br/>(File-backed index & shards)"]
    MR["MetaRef<br/>(Directed dependency graph)"]
  end

  subgraph Domain["3. Domain & Identity"]
    EN["Entity & Field Model<br/>(Dynamic & Physical tables, RecordTypes)"]
    PM["Party & Multi-Tenancy<br/>(DataAreaId, PartyRoles, PartyRoleAssignments)"]
  end

  subgraph Context["4. Contextual Semantic & Execution Layer"]
    EXP["Experience Layer<br/>(experience, query_builder, experience_action_assignment, document, agent)"]
  end

  DL -->|"compiles to"| MT
  BP -->|"governs record lifecycles"| EN
  SR -->|"reusable JSON Schema 2020-12"| EN
  MT -->|"indexed by"| MC
  MT -->|"analysed by"| MR
  MT -->|"stores"| EN
  PM -->|"isolates & binds identity"| EN
  EN -->|"contextualized by"| EXP
  PM -->|"supplies Party Roles"| EXP
```

---

## Core Design Principles

1. **Single Metadata Backbone (`MetaTable`)**: All platform definitions—entities, enums, views, forms, flows, agents, connectors, blueprints, and designs—live in `MetaTable`, keyed by `(Type, Id, DataAreaId)` and `(Type, Name, DataAreaId)`.
2. **Dual Storage Modes (`MetaCatalog`)**: Definitions can be served from SQL (`database` mode) or materialized to object/file storage (`files` mode) with redaction of secret types (`connection`, `api_key`, `flow_run`).
3. **Hybrid Relational + JSON Entity Persistence**: Entities promote queryable, joinable, and relational fields to real SQL columns (`storageType: "Field"`) while packing flexible attributes into a `FieldData` JSON blob (`storageType: "JsonData"`).
4. **Derived Dependency Graph (`MetaRef`)**: Nothing in the reference graph is manually authored. `MetaRef` extracts directed `ReferenceEdge` links from `MetaTable` payloads with explicit confidence (`resolved` vs `inferred`) and drift tracking.
5. **Tenant Isolation Everywhere (`DataAreaId`)**: Every table, metadata row, and party assignment carries `DataAreaId` (defaulting to `"default"`), enforced at the service and query layer.
6. **Separation of Auth Identity & Domain Identity**: Authentication (`Users`) is decoupled from business roles (`PartyRoles` and `PartyRoleAssignments`), allowing a single user to bind to any entity and record type via a designated `IdentityField`.

---

## Documentation Map

| Module | Document | Scope |
| :--- | :--- | :--- |
| **MetaTable & MetaCatalog** | [MetaTable & MetaCatalog](./metatable-metacatalog) | Universal object registry, `MetaTableType` taxonomy, taxonomy tags/groups, file-backed catalog |
| **Entity & Field Model** | [Entity & Field Model](./entity-model) | Dynamic & physical entities, 18 field data types, `Lookup`/`Relation`/`Enum`/`Formula`, `RecordType`, `TableRule` |
| **MetaRef** | [MetaRef Dependency Graph](./metaref) | `ReferenceEdge`, `resolved` vs `inferred`, `strict` vs `soft`, `IndexRun` drift & `TypeCoverage` |
| **Schema Registry** | [Schema Registry](./schema-registry) | Reusable JSON Schema draft 2020-12 (`field_set`, `object`, `composite`) & `$ref` composition |
| **Party Model & Multi-Tenancy** | [Party Model & Multi-Tenancy](./party-model) | `DataAreaId`, `Parties` (Organization/Person/Group), `PartyRoles`, `PartyRoleAssignments` |
| **Blueprints & Design Layer** | [Blueprints & Design Layer](./blueprints-design-layer) | `Blueprint` hierarchies, `Design` → `DesignVersion` → `DesignObject` lifecycle |
| **Experience Semantic Layer** | [Experience Semantic Layer](./experience-semantic-layer) | Contextual semantics: Party Roles, Scoped Queries, Scoped Actions, Scoped Knowledge, and AI Agents |
| **Discovery & Solution Design** | [Discovery & Solution Design](./discovery-and-solution-design) | Guided 8-area discovery, 7-activity solution design, versioning, audit & packaging |
| **Builder & Agent Playbook** | [Builder & Agent Playbook](./application-builder-playbook) | Step-by-step guide to turn business requirements into Platform4x MetaObjects, executions & experiences |

---

## Modules Reference

| Module | Document | Scope |
| :--- | :--- | :--- |
| **Apps** | [Apps](../apps) | 12 `appKind` types, create/update, `/init` bootstrap, nav, members, roles, settings |
| **Experience** | [Experience](../experience) | `ExperienceConfigDataSchema`, `resolveParty`, `/experience-queries/actions/assignments` |
| **Security & Users** | [Security & Users](../security) | Auth (`/auth`), RBAC (`requirePermission`), Users (`/users`), Roles & Permissions (`/roles`, `/user-roles`) |
| **Entity** | [Entity](../entity) | `/entities/schema`, `/physical-tables/schema`, `/entities/data`, `/attachment`, `/data-forms`, `/views`, `/entities/actions` |
| **Events & Actions** | [Events & Actions](../events) | `/events/:dataAreaId/definitions`, `/webhooks`, `/event-actions`, `EventStore` |
| **Query** | [Query](../query) | `Builder` & `Raw` SQL modes, `packages/query-engine`, `/query-builders`, `/queries/actions` |
| **Flows & Agents** | [Flows & Agents](../flows-and-agents) | `/automation` flows, `businessEvent`, `agent`/`dynamic-agent`/`skill`, `/chat-flows` |
| **Connectors & Connections** | [Connectors & Connections](../connectors) | `/connectors`, `/connections` (OAuth2/Custom/DB/MCP), `/connectors/actions/assignments` |
| **Channels & Notifications** | [Channels & Notifications](../channels-and-notifications) | `/channels`, `notification-template`, `notification-workflow`, `/notifications`, `/admin/notifications` |
| **Decisions** | [Decisions](../decisions) | `decision_table`, `decision_tree`, shared condition AST, `/decisions` |
| **Forms** | [Forms](../forms) | `form` & `form_folder`, 27 `FormFieldType`s, `/forms` |
| **Documents** | [Documents](../documents) | `document` & `document_folder`, `/documents` |
| **Menus** | [Menus](../menus) | `menu` & `menu_item`, `/menus` |
| **Scripts & Helpers** | [Scripts & Helpers](../scripts-and-helpers) | `/scripts` & `/handlebars-helpers` |
| **DataSources & Config** | [DataSources & Config](../datasources-and-config) | `datasource`, `action_template`, `system_config` |
| **Formula & Adapters** | [Formula & Adapters](../formula-and-adapters) | `packages/formula-engine` functions/SQL rules & `packages/core` DB/Storage/Cache/Queue/KMS adapters |
| **Dashboards & Comments** | [Dashboards & Comments](../dashboards-and-comments) | `/dashboard/stats` & `/record-comments` |
| **API Runtime & Packages** | [API Runtime & Packages](../api-runtime-and-packages) | HTTP headers, error format, live bootstrap sequence, `/packages` |
