---
id: flows-and-agents
title: Flows, Business Events, Agents & Chat Flows
sidebar_label: Flows & Agents
sidebar_position: 7
description: Code-mirrored reference for Platform4x Automation Flows (/automation), Business Events (businessEvent), AI Agents & Dynamic Agents (apps/ai), and Chat Flows (/chat-flows).
---

# Flows, Business Events, Agents & Chat Flows

Platform4x orchestrates business processes, event-driven workflows, conversational bots, and AI agents across `packages/models/src/` (`automation-schemas.ts`, `agent-schemas.ts`, `dynamic-agent-schemas.ts`, `skill-schemas.ts`), `apps/api/src/routes/` (`automation.ts`, `chat-flows.ts`), and `apps/ai/src/`.

---

## 1. Automation Flows (`/automation` & `automation-schemas.ts`)

### `FlowSchema` (`MetaTableType.FLOW = "flow"`)

| Field | Type | Notes |
| :--- | :--- | :--- |
| `id`, `name`, `description` | `string` | Unique flow identity and name |
| `ui_definition` | `object` | `nodes[]`, `edges[]`, `trigger?`, `inputSchema?`, `outputSchema?`, `configJsonSchemaRoot?`, `configParameters?`, `inputDefaultValues?`, `configDefaultValues?` |
| `status` | `"active" \| "draft" \| "disabled"` | Default `"draft"` |
| `version`, `previousVersion` | `number?` | Revision tracking |

### `FlowRunSchema` (`FlowRuns` Table)

- **`type`**: `"automation"` \| `"script"` \| `"log"` \| `"connector_action"` \| `"query"` (default `"automation"`)
- **`status`**: `"pending"` \| `"running"` \| `"success"` \| `"failed"` \| `"cancelled"` \| `"waiting"`
- **Step Tracking**: `last_step_index`, `results` (`StepResultSchema`: `status`, `input`, `output`, `error`, `duration`, `pausedAt`, `connectorRunId`, `attempts: StepAttemptSchema[]`).

### Automation Endpoints (`apps/api/src/routes/automation.ts`)

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `POST /automation/flows/:id/run` | `connectors:execute` | Execute a flow |
| `PUT /automation/flows/:id` | `automations:update` | Update a flow definition |
| `POST /automation/flows/:id/telegram-register` | `automations:update` | Register Telegram webhook for a flow |
| `GET /automation/events/:flowId` | — | Stream/fetch flow execution events (`runId?`) |
| `GET /automation/runs` / `GET /automation/flows/:id/runs` | `connectors:read` | List flow runs |
| `GET /automation/runs/:id` | `connectors:read` | Get single flow run |
| `POST /automation/runs` / `PUT /automation/runs/:id` | `connectors:execute` | Create / update flow run record |
| `POST /automation/runs/:id/resume` / `POST /automation/runs/:id/retry` | `connectors:execute` | Resume a waiting run or retry a failed run |

---

## 2. Business Events (`MetaTableType.BUSINESS_EVENT = "businessEvent"`)

Business Events (`apps/frontend/src/apps/platform/api/business-events.ts`) define reusable, typed domain event contracts stored in `MetaTable` with `type = "businessEvent"` and linked to flows:

| Field | Type | Notes |
| :--- | :--- | :--- |
| `source` | `"entity" \| "webhook" \| "scheduler" \| "blueprint_node" \| ""` | Event origin |
| `triggerKey` | `string?` | Trigger identifier |
| `entityId`, `blueprintId`, `nodeId` | `string?` | Associated entity or blueprint node |
| `scheduleType`, `cronExpression`, `scheduledAt` | `"cron" \| "datetime"`, `string?` | Schedule configuration |
| `parameters` | `BusinessEventParameter[]` | Typed parameters (`string`, `number`, `boolean`, `object`, `array`, `any`) |
| `jsonSchemaRoot`, `linkedSchemaMetaTableId` | `object?`, `string?` | JSON Schema payload definition |
| `usedFlowIds` | `string[]?` | Automation flows bound to this business event |

---

## 3. Agents & Dynamic Agent Flows (`apps/ai/src/`)

```mermaid
flowchart LR
  AG["agent<br/>(AgentDataSchema: instructions, model,<br/>tools, subagents, ragEnabled, guardrailEnabled, partyRoleName)"]
  DAG["dynamic-agent<br/>(DynamicAgentDataSchema: type='agent'|'llm',<br/>skills[], defaultSkill, provider, memory)"]
  SK["skill<br/>(SkillDataSchema: folderPath, files manifest, tools[])"]
  DAG -->|"activates at runtime"| SK
  AG -->|"delegates to"| AG
```

### Standard Agents (`agent`, `packages/models/src/agent-schemas.ts`)

- **`AgentDataSchema`**: `instructions`, `model`, `memory` (`boolean`), `tools[]`, `subagents[]`, `ragEnabled`, `evalsEnabled`, `guardrailEnabled`, `partyRoleName`, `workingMemory` (`enabled`, `scope`: `"conversation" | "user"`, `type`: `"markdown" | "json" | "plain"`, `template`, `schema`), `contextConfig` (`enabled`, `data`).

### Dynamic Agents & Skills (`dynamic-agent` & `skill`)

- **`DynamicAgentDataSchema`** (`packages/models/src/dynamic-agent-schemas.ts`): `type` (`"agent"` VoltAgent tool loop | `"llm"` direct LLM framework), `skills[]`, `defaultSkill`, `instructions`, `model` (default `"cohere.command-a-03-2025"`), `provider` (default `"oci"`), `connectionId`, `memory` (`true`). At runtime, `DynamicAgentRuntimeContextSchema` selects `skill` or `skills[]` per turn.
- **`SkillDataSchema`** (`packages/models/src/skill-schemas.ts`): `name`, `description`, `folderPath` (R2 root), `files` (`SkillFilesManifestSchema`), `tools[]`.

### AI App Routes & Specialized Agents (`apps/ai/src/`)

- **Routes (`apps/ai/src/routes/`)**: `agents.ts`, `dynamic-agents.ts`, `object-agent.ts`, `system-agents.ts`, `public-chat.ts`, `evaluations.ts`, `knowledge.ts`, `mcp.ts`, `models.ts`, `logs.ts`, `sync.ts`.
- **Specialized Agents (`apps/ai/src/agent/`)**: `Entity-agent.ts`, `Document-agent.ts`, `Obj-agent.ts`, `wayfinder-agent.ts`, `evaluation-agent.ts`, `ExternalComponents-agent.ts`, `ConversationTitle-agent.ts`, `playground-agent.ts`, `prompt-agent.ts`.
- **Additional AI `MetaTableType`s**: `agentType`, `ai-guardrails`, and `ai-agent-template` are registered in `MetaTableType` (`packages/models/src/meta-table.ts`) and `DEFINITION_META_TYPES` (`meta-catalog.ts`); `apps/ai/src/services/agent-manager.ts` and `dynamic-agent-repository.ts` manage runtime agent loading.

---

## 4. Chat Flows (`/chat-flows` in `apps/api/src/routes/chat-flows.ts`)

Chat Flows are stored in `MetaTable` with `type = "chat-flow"` (`MetaTableType.CHAT_FLOW`) and power conversational automation:

- **Statuses (`ChatFlowStatus`)**: `"draft"` \| `"active"` \| `"paused"`
- **Triggers (`ChatFlowTrigger`)**: `"keyword"`, `"first_inbound_message"`, `"new_message_received"`, `"button_list_reply"`, `"conversation_assigned"`, `"tag_added"`, `"time_based"`, `"manual"`
- **Node Types (`ChatFlowNodeType`)**: `"start"`, `"send_message"`, `"send_buttons"`, `"send_list"`, `"send_media"`, `"collect_input"`, `"condition"`, `"set_tag"`, `"ai_reply"`, `"handoff"`, `"end"`, `"send_template"`, `"assign_conversation"`, `"update_contact"`, `"wait"`, `"send_webhook"`, `"close_conversation"`
- **Fallback Policy**: `on_unknown_reply` (`"reprompt"` | `"handoff"` | `"ignore"`), `max_reprompts` (`2`), `on_timeout_hours` (`24`), `on_exhaust` (`"handoff"` | `"end"`).

| Method & Path | Purpose |
| :--- | :--- |
| `GET /chat-flows` | List chat flows (`chat-flow` / `chat_flow`) |
| `GET /chat-flows/:id` | Get single chat flow |
| `POST /chat-flows` | Create chat flow |
| `PUT /chat-flows/:id` | Update chat flow |
| `GET /chat-flows/:id/runs` | List execution runs for a chat flow |
| `DELETE /chat-flows/:id` | Delete chat flow |

---

## 5. Flow `ui_definition` Structure & Sample Payloads

`FlowSchema.ui_definition` (`packages/models/src/automation-schemas.ts`) stores the visual DAG (`nodes`, `edges`), optional `trigger`, typed `inputSchema`/`outputSchema`, `configJsonSchemaRoot`, and default values:

### Sample Flow Update (`PUT /automation/flows/:id`)

```json
{
  "name": "opportunity_approval_flow",
  "status": "active",
  "ui_definition": {
    "trigger": {
      "type": "webhook",
      "actionId": "trigger_opp_approval",
      "settings": {}
    },
    "nodes": [
      {
        "id": "step_1",
        "type": "decision",
        "name": "Evaluate Deal Tier",
        "config": { "decisionId": "dec-deal-tier-uuid" }
      },
      {
        "id": "step_2",
        "type": "connector_action",
        "name": "Notify Sales Manager",
        "config": { "connectorId": "slack", "actionId": "send_message" }
      }
    ],
    "edges": [
      { "id": "e1", "source": "step_1", "target": "step_2" }
    ],
    "inputDefaultValues": { "amount": 0 }
  }
}
```

### Run Flow (`POST /automation/flows/:id/run`)

```json
// Request
{ "input": { "opportunityRecId": 101, "amount": 48000 } }
```
