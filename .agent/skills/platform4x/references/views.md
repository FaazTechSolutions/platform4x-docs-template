---
title: Views
sidebar_label: Views
---

# Views

Views (`type: "view"`) define reusable tabular, board/kanban, or card projections over an Entity or Query Builder source.

## Runtime Rendering
- **Entity Views**: rendered via `EntityDataManager` in `singleView` mode when opened from a direct view menu item.
- **Query Views**: rendered via `ViewRenderer` (which fetches data through `POST /views/:id/query`).
- **Navigation**: prefer explicit `view` menu items (`autoSyncViews: false`) in generated packages rather than auto-syncing views inside `entity` menu items.
- **Back Navigation**: `EntityDataManager` hides the `/studio/entities/:id` back button when rendered outside Studio routes (`!location.pathname.includes("/studio/")`).

## Package Requirements
- Include required `additionalData` metadata (such as `sourceEntityId` / `sourceKind`) so entity views link properly to their parent entity in both Studio and App Runtime.
- Default `status` is `"draft"` during package generation.
