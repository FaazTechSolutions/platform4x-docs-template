---
id: discovery-and-solution-design
title: Discovery & Solution Design Guide
sidebar_label: Discovery & Solution Design
sidebar_position: 11
description: Guided AI-assisted Business Discovery and Solution Design methodology mapped to Platform4x Design Layer, MetaObjects, MetaRef, and Packages.
---

# Discovery & Solution Design Guide

When building a new business application on Platform4x, users and AI architects follow a two-phase methodology before generating runtime metadata:

> **Business Intent → Solution Design (`design` / `design_version`) → Marketplace Package (`MetaTable` Manifest) → Platform4x Runtime**

The **Business Analyst** phase discovers and structures requirements through conversation, and the **Solution Architect** phase translates approved requirements into Platform4x capabilities, entities, experiences, workflows, and security boundaries—outputting an installable **Platform4x Marketplace Package** rather than standalone framework code.

---

## 1. Phase One: Business Discovery

Users start by describing the business problem—not database tables or metadata. The AI conducts a **conversational discovery interview** (asking targeted follow-up questions dynamically rather than presenting a static form) across **8 discovery areas**:

1. **Business Overview**: Company services, problems being solved, and business objectives.
2. **Business Roles & Stakeholders**: Internal and external participants (employees, customers, vendors, admins) and responsibilities.
3. **Business Processes**: Core workflows, triggers, actors, and required approvals.
4. **Use Cases & Scenarios**: Normal flows, exceptions, and failure handling per role.
5. **Information & Data**: Collected records, documents, and external system inputs.
6. **Channels & Experiences**: Web apps, portals, mobile apps, WhatsApp, email, or APIs.
7. **Non-Functional Requirements**: Security, performance, availability, auditability, localization.
8. **Success Criteria & MVP Scope**: Must-have MVP capabilities vs. later phases.

### Discovery Deliverables & Approval Gate

Discovery produces structured requirements (stored in `DesignBody.businessObjective` and `document` blocks in `design`):
- Business Overview, Stakeholder Map, Business Processes, Use Case Catalogue, Business Rules, Functional Requirements, Non-Functional Requirements, and MVP Scope.
- **Approval Gate**: The user reviews and approves the requirements before Solution Design begins.

---

## 2. Phase Two: Solution Design (7 Activities)

Once requirements are approved, the AI translates them into a Platform4x architecture across seven design activities:

| Activity | What Is Designed | Platform4x Primitives |
| :--- | :--- | :--- |
| **A. Capability Design** | Functional modules and boundaries | `capabilities`, `group`, `app` |
| **B. Data Model Design** | Entities, fields, relationships, record types, business roles | `design_object` (`entity`, `enum`, `LifecycleStateSpec`), `RecordType`, `PartyRoles` |
| **C. Experience Design** | Role-specific workspaces, portals, mobile apps, forms, views, menus | `experience`, `portal`, `workspace`, `mobile_app`, `website`, `query_builder`, `view`, `data_form`, `menu` |
| **D. Process & Workflow Design** | Approvals, state transitions, multi-step lifecycles | `blueprint`, `flow`, `EntityActionTransition` |
| **E. Automation Design** | Triggers, conditions, scheduled jobs, notifications | `event`, `event_action`, `notification-workflow` |
| **F. AI Agent Design** | Objective, served role, channels, KB, tools, guardrails | `agent`, `dynamic-agent`, `skill`, `ai-guardrails`, `document` |
| **G. Security & Governance** | Roles, permissions, party-scoped queries, auditability | `Users`, `Roles`, `Permissions`, `PartyRoleAssignments`, `DataAreaId` |

### Example: Process & Approval Flow

```mermaid
flowchart LR
  REQ["Customer Manpower Request"] --> HR["HR Finds Employees"]
  HR --> OPS["Operations Review"]
  OPS --> OP_OK{"Approved?"}
  OP_OK -->|"No"| HR
  OP_OK -->|"Yes"| CUST["Send Selection to Customer"]
  CUST --> CU_OK{"Customer Approval?"}
  CU_OK -->|"No"| HR
  CU_OK -->|"Yes"| DEP["Create Deployment & Mobilize"]
```

---

## 3. Review, Compilation & Traceability

- **Design Versioning (`design_version`)**: The complete solution design is frozen as an immutable `design_version` (`in_review` → `approved`) before runtime metadata is generated.
- **Compilation (`compiled` → `released`)**: Approved `design_object` specs compile into `MetaTable` rows (`entity`, `enum`, etc.), wired with `query_builder`, `view`, `data_form`, `flow`, `experience_action_assignment`, and `agent` definitions.
- **Traceability & Packaging**: [MetaRef](./metaref) tracks every dependency edge across compiled MetaObjects (`danglingCount === 0`), and [Packages](../api-runtime-and-packages) exports/imports the validated application across environments.

---

## 4. Validation, Audit & Package Promotion

- **Schema & Rule Validation**: Inputs are validated by `@platform4x/models` Zod schemas; `FieldValidationRule`s and `TableRule`s run in-process before SQL persistence.
- **Versioning & Audit**: `MetaTable` tracks `Version`, `PreviousVersion`, `RecVersion`, `CreatedBy`/`CreatedDatetime`, and `ModifiedBy`/`ModifiedDatetime`, alongside `AuditLogs` and `EventActionAudit`.
- **Packaging (`Packages`)**: Bundles 29 `PackageComponentType`s (`export`, `dry_run`, `import`, `rollback` with `fail` / `overwrite` / `skip` conflict strategies) via `/packages`.
