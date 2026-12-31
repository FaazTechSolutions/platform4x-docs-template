---
id: menus
title: Menus & Navigation
sidebar_label: Menus
sidebar_position: 13
description: Code-mirrored reference for Platform4x Menus (menu, menu_item), MenuItemBodyBaseSchema, tree hierarchy, and /menus API.
---

# Menus & Navigation

Platform4x models navigation trees as `menu` and `menu_item` MetaObjects (`packages/models/src/menu-schemas.ts`), served by `/menus` (`apps/api/src/routes/menus.ts`).

---

## 1. Menu & MenuItem Schemas (`menu-schemas.ts`)

- **`MenuBodyBaseSchema` (`menu`)**: `label`, `description?`, `icon?` (`CreateMenuInputSchema` adds `name`, `appId?`).
- **`MenuItemBodyBaseSchema` (`menu_item`)**:
  - **Item `type`**: `"link"`, `"group"`, `"divider"`, `"entity"`, `"page"`, `"query"`, `"decision"`, `"agent"`, `"datanode"`, `"view"`, `"document"`, `"experience_query"`, `"experience_action"`.
  - **Target References**: `route?`, `entityId?`, `pageId?` (required when `type === "page"` to reference a `page` MetaObject), `queryId?`, `decisionId?`, `agentId?`, `documentId?`, `experienceQueryId?`, `experienceActionId?`, `sourceKind?` (`"entity"` | `"query_builder"` | `"experience_query"`), `sourceId?`, `defaultViewId?`, `viewId?`, `autoSyncViews`, `externalUrl?`, `openInNewTab`.
  - **Access & Hierarchy**: `requiredPermission?`, `partyFilterField?`, `parentId?`, `parentType?` (`"menu"` | `"menu_item"`).

---

## 2. Menus API (`/menus` in `apps/api/src/routes/menus.ts`)

All `/menus` routes require an authenticated user (`401` otherwise) and scope by `DataAreaId`:

| Method & Path | Purpose |
| :--- | :--- |
| `GET /menus` / `POST /menus` | List (supports `appId`, `search`, pagination) / create menu |
| `GET /menus/:id` / `PUT /menus/:id` / `DELETE /menus/:id` | Read, update, or delete menu |
| `PUT /menus/:id/tree` | Save full nested `MenuItemTree[]` for a menu |
| `GET /menus/items/list` | List menu items (`parentId?`) |
| `POST /menus/items` / `PUT /menus/items/:id` / `DELETE /menus/items/:id` | Create, update, or delete individual menu items |
