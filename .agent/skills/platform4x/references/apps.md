---
id: apps
title: Apps & Experience Containers
sidebar_label: Apps
sidebar_position: 1
description: Complete Platform4x Apps reference covering all 12 appKind schema types, create/update validation, bootstrap flows, navigation, members, roles, settings, and channel extensions.
---

# Apps & Experience Containers

In Platform4x, an **App** is the top-level container that binds domain metadata (`entity`, `query_builder`, `view`, `flow`, `agent`, `document`) to a delivery surface. All app definitions are validated by `packages/models/src/app-schemas.ts`, served by `apps/api/src/routes/apps.ts`, and stored in `MetaTable` according to their `appKind`.

---

## 1. The 12 `appKind` Schema Types

`AppKindConfigDataSchema` is a Zod discriminated union on `appKind` covering 12 container types:

| Category | `appKind` | Key Configuration Fields |
| :--- | :--- | :--- |
| **Standard App** | `app` | `appType` (`"Dynamic"` \| `"Static"`), `appUrl` (required when `Static`), `theme`, `layout`, `chatAgentId` |
| **Portal** | `portal` | `branding`, `partyFilter` (`partyType`, `partyRoleName`), `loginConfig`, `chatAgentId`, `contextFields` |
| **Workspace** | `workspace` | `theme`, `layout`, `userPermissions` (`canCreateEntities`, `canCreateAgents`, `canCreateAutomations`, `canCreateConnections`, `canCreatePages`, `canInviteMembers`), `defaultEntityViewTypes`, `teamScoped` |
| **Experience** | `experience` | Combines `partyFilter`, `contextFields`, `userPermissions`, `defaultEntityViewTypes`, `teamScoped`, `theme`, `layout` |
| **Website** | `website` | `branding`, `partyFilter`, `loginConfig`, `seo`, `templateId`, `domain`, `nextjsConfig`, `contentEntityIds` |
| **Mobile App** | `mobile_app` | `branding` (splash/app icons), `partyFilter`, `loginConfig`, `navigation` (`tabs` \| `drawer` \| `stack`), `expo`, `features` (`offlineMode`, `pushNotifications`, `biometricAuth`, `cameraAccess`, `locationAccess`) |
| **API App** | `api_app` | `apiVersion`, `basePath`, `auth` (`api_key`, `oauth2`, `jwt`, `basic`), `gateway` (`rateLimiting`, `cors`), `documentation`, `developerPortalId`, `connectorId` |
| **Channels** | `whatsapp`, `teams`, `telegram`, `email`, `slack` | `displayName`, `description`, `icon`, `appImage` |

---

## 2. Create & Update Flows

### Create (`POST /api/apps`)

Protected by RBAC `apps:create` (`CreateAppInputSchema`):

- **Required**: `appKind`, `slug` (1–255 chars), `displayName`
- **Optional**: `description`, `icon`, `appImage`, `groupId`, `parentId`, `tags`, `appType`, `appUrl`, `config`
- **Validation**:
  - For `appKind === "app"`, if `appType` is `"Static"`, `appUrl` is **required** (enforced by `superRefine`).
  - `AppService` merges kind-specific defaults into `config` and validates against `AppKindConfigDataSchema`.

### Update (`PUT /api/apps/:id`)

Protected by RBAC `apps:update` (`UpdateAppInputSchema`), allowing partial updates to `displayName`, `description`, `icon`, `appImage`, `groupId`, `tags`, `appType`, `appUrl`, `config`, and `additionalData`.

---

## 3. Runtime & Lifecycle Flows

```mermaid
flowchart LR
  C["POST /<br/>(Create App)"] --> PUB["POST /:id/publish<br/>(or unpublish / maintenance)"]
  PUB --> INIT["GET /:id/init<br/>(Resolve App + Member Check + Bootstrap)"]
  INIT --> PARTY["POST /:id/resolve-party<br/>(Resolve PartyFilter Context)"]
  INIT --> NAV["GET / PUT /:id/nav<br/>(Load Navigation Tree)"]
  INIT --> AGENT["POST /:id/ensure-main-agent<br/>(Provision Chat Agent)"]
```

| Flow | Endpoint | Permission / Access |
| :--- | :--- | :--- |
| **List / Paginate** | `GET /` | `apps:read` (supports `kind`, `status`, `search`, `parentId`, `groupIds`, `tags`, `limit`, `page`, `offset`, `newestFirst`) |
| **My Apps** | `GET /me` | Authenticated user (`appService.getUserApps`) |
| **Bootstrap** | `GET /:id/init` | `apps:read` **or** app member (`canReadAppOrMember`); resolves by ID or slug (`resolveApp`) |
| **Read Single** | `GET /:id` | `apps:read` **or** app member |
| **Publish / Unpublish** | `POST /:id/publish`, `POST /:id/unpublish` | `apps:publish` |
| **Maintenance Mode** | `POST /:id/maintenance` | `apps:update` |
| **Resolve Party** | `POST /:id/resolve-party` | Authenticated user |
| **Ensure Main Agent** | `POST /:id/ensure-main-agent` | `apps:update` |
| **Delete / Hard Delete** | `DELETE /:id` | `apps:delete` (`HardDeleteSchema` requires `confirmationToken`) |

---

## 4. Navigation, Members, Roles & Settings

### Navigation (`NavDataSchema` & `NavItemSchema`)

Managed via `GET /:id/nav` and `PUT /:id/nav` (`apps:update`). Each `NavItem` supports:
- **Item `type`**: `"link"`, `"group"`, `"divider"`, `"entity"`, `"page"`, `"query"`, `"decision"`, `"agent"`, `"datanode"`, `"view"`, `"document"`
- **Data Binding**: `entityId`, `pageId`, `queryId`, `decisionId`, `agentId`, `documentId`, `sourceKind` (`"entity"` \| `"query_builder"` \| `"experience_query"`), `sourceId`, `defaultViewId`, `viewId`, `autoSyncViews`
- **Access & Scoping**: `requiredPermission`, `partyFilterField`, and recursive `children`

### Members & App Roles

- **Members**: `GET /:id/members/me`, `GET /:id/members`, `POST /:id/members` (`userId` UUID or `"*"`, `roleId` UUID or `"*"`), `PUT /:id/members/:userId`, `DELETE /:id/members/:userId`
- **Roles**: `GET /:id/roles`, `POST /:id/roles` (`name`, `isDefault`), `PUT /:id/roles/:roleId`, `DELETE /:id/roles/:roleId`

### App Settings (`SettingDataSchema`)

Managed via `GET /:id/settings`, `POST /:id/settings` (`key`, `value`), and `DELETE /:id/settings/:key` with `dataType` (`"string"`, `"number"`, `"boolean"`, `"json"`) and `isSecret`.

---

## 5. Surface-Specific Extensions

| Surface (`appKind`) | Endpoints | Schema |
| :--- | :--- | :--- |
| **`website`** | `GET/POST/DELETE /:id/templates`, `POST /:id/build` | `WebsiteTemplateSchema` (`layoutConfig`, `pageTemplates`) |
| **`mobile_app`** | `GET/POST/DELETE /:id/screens`, `GET/POST/DELETE /:id/notifications`, `POST /:id/eas-build` | `MobileScreenSchema` (`entity-list`, `entity-form`, `page-builder`, `custom`), `MobileNotificationSchema` |
| **`api_app`** | `GET/POST/DELETE /:id/policies`, `GET/POST /:id/keys`, `POST /:id/keys/:keyId/revoke\|rotate`, `POST /:id/developer-portal` | `ApiPolicySchema`, `ApiKeySchema` (key endpoints require `api_app:manage_keys`) |

---

## 6. Sample Request Payloads

### Create App (`POST /apps`)

```json
{
  "appKind": "app",
  "slug": "crm",
  "displayName": "Enterprise CRM",
  "description": "Sales pipeline, accounts, and customer operations",
  "appType": "Dynamic",
  "config": {
    "theme": { "primaryColor": "#0078d4", "density": "default" },
    "layout": { "menuPosition": "left", "showBreadcrumb": true, "showSearch": true }
  }
}
```

### Save Navigation (`PUT /apps/:id/nav`)

```json
{
  "items": [
    {
      "id": "nav-opps",
      "label": "Opportunities",
      "order": 1,
      "isVisible": true,
      "type": "entity",
      "entityId": "ent-opportunity-uuid",
      "sourceKind": "entity",
      "sourceId": "ent-opportunity-uuid",
      "autoSyncViews": true,
      "requiredPermission": "entity_data:read"
    }
  ]
}
```
