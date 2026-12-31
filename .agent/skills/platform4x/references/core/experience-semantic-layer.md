---
id: experience-semantic-layer
title: Experience Layer (Contextual Semantics)
sidebar_label: Experience Semantic Layer
sidebar_position: 8
description: How the Platform4x Experience Layer acts as a contextual semantic layer over the enterprise metadata model for users and AI agents.
---

# Experience Layer (Contextual Semantics)

In Platform4x, **core Entity Metadata** defines the global enterprise model—what exists in the business. The **Experience Layer** adds **contextual semantics** on top of that model, tailoring meaning, visibility, knowledge, and allowed actions for a specific participant and situation.

So the semantic model is not merely:

> `Entity → Fields → Relationships`

It becomes:

> **`Entity + Meaning + Context + Role + Scope + Knowledge + Allowed Actions`**

---

## 1. Enterprise Semantic Model vs. Experience Layer

```mermaid
flowchart TB
  subgraph Enterprise["Core Enterprise Semantic Model (Global)"]
    ESM["Entities • Attributes • Relationships<br/>States • Events • Rules • Core Actions"]
  end

  subgraph Exp["Experience Layer (Contextual Semantic Layer)"]
    PR["Party Roles<br/>(PartyRoles, PartyFilter)"]
    SQ["Scoped Queries<br/>(query_builder)"]
    SA["Scoped Actions<br/>(experience_action_assignment)"]
    SK["Scoped Knowledge<br/>(document, document_folder, RAG)"]
    PP["Permissions & Guardrails<br/>(RBAC, ai-guardrails)"]
  end

  subgraph Ctx["Experience Context"]
    Q["Who am I? • What can I see?<br/>What data is relevant? • What knowledge do I need?<br/>What can I do?"]
  end

  subgraph Exec["Execution"]
    AI["AI Agents<br/>(agent, dynamic-agent, skill)"]
    UX["User Experience<br/>(portal, workspace, app)"]
    RUN["Governed Execution"]
  end

  Enterprise -->|"Contextualized by"| Exp
  Exp --> Ctx
  Ctx --> AI
  Ctx --> UX
  AI --> RUN
  UX --> RUN
```

---

## 2. The Five Dimensions of Experience Context

### 1. Party Roles — *"Who am I in this context?"*

The same `Party` can participate in multiple capacities across the enterprise—Customer, Employee, Supplier, Partner, or Agent. Within an Experience (`ExperienceConfigDataSchema` in `packages/models/src/app-schemas.ts`), `partyFilter` (`PartyFilterSchema`: `partyType`, `partyRoleName`) and `userPermissions` (`canCreateEntities`, `canCreateAgents`, `canCreateAutomations`, `canCreateConnections`, `canCreatePages`, `canInviteMembers`)—backed by `PartyRoles` and `PartyRoleAssignments`—determine **how that entity participates in the experience**.

### 2. Scoped Queries — *"What can I see? What data is relevant?"*

The enterprise model may hold `All Orders`, but each Experience scopes what part of enterprise reality is visible using `query_builder` (`QueryBuilderSchema`):

- **Customer Experience**: `Orders WHERE Customer = Current Party`
- **Employee Experience**: `Orders WHERE AssignedEmployee = Current User`

Scoped queries define **what slice of the enterprise model is relevant** in that experience.

### 3. Scoped Actions — *"What can I do?"*

An enterprise entity (e.g., `Order`) may define a full set of core `entity_action`s (`Create`, `Update`, `Approve`, `Cancel`, `Refund`). An Experience binds only the contextually appropriate subset using `experience_action_assignment` (`ExperienceActionAssignmentBodySchema` in `packages/models/src/experience-action-assignment-schemas.ts`):

- Binds `experienceQueryId` + `targetEntityId` + `targetActionKey`
- Supports `labelOverride`, `descriptionOverride`, `variantOverride`, `placement`, and `priority`
- Enforces contextual visibility via `visibilityCondition` (`DecisionConditionGroup`)
- Maps inputs via `parameterMappings` and chains outcomes via `followUpActions` (`onSuccess` / `onError`)

For example, a **Customer Experience** exposes `Create Order`, `View Order`, and `Cancel Order`, while an internal **Operations Experience** exposes `Approve`, `Fulfill`, and `Refund`.

### 4. Scoped Knowledge — *"What should I know?"*

AI agents and users should not receive the entire enterprise knowledge base indiscriminately. Each Experience scopes relevant knowledge using `document` and `document_folder` MetaObjects (`DocumentPermissionOverrideSchema` by `role` or `user`) and agent RAG/skill bindings:

- **Customer Experience**: FAQs, product guides, policies, help articles
- **Employee Experience**: HR policies, SOPs, internal documentation
- **Operations Experience**: Procedures, runbooks, compliance rules

### 5. AI Agents & Governed Execution — *"What should happen next?"*

AI Agents (`agent`, `dynamic-agent`, `skill`, `ai-guardrails` in `packages/models/src/agent-schemas.ts` and `dynamic-agent-schemas.ts`) understand **both** the global Enterprise Entity Model and the active Experience Context. Specifically, `AgentDataSchema` directly supports `partyRoleName`, `ragEnabled`, `guardrailEnabled`, `evalsEnabled`, `tools`, `subagents`, `workingMemory`, and `contextConfig`, while `DynamicAgentDataSchema` activates scoped `skills` at runtime.

---

## 3. Summary Mapping

| Layer | Question It Answers | Platform4x Primitive |
| :--- | :--- | :--- |
| **Entity Model** | What exists in the business? | `entity`, `enum`, `schema` |
| **Relationships** | How are things connected? | `Lookup`, `Relation`, `MetaRef` |
| **Experience** | In what context am I operating? | `experience`, `portal`, `workspace` |
| **Party Role** | Who am I in this context? | `PartyRoles`, `PartyRoleAssignments`, `PartyFilter` |
| **Scoped Query** | What can I see? | `query_builder`, `query_action` |
| **Scoped Knowledge** | What should I know? | `document`, `document_folder`, RAG / `skill` |
| **Scoped Actions** | What can I do? | `experience_action_assignment`, `entity_action` |
| **AI Agent** | What should happen next? | `agent`, `dynamic-agent`, `ai-guardrails` |
