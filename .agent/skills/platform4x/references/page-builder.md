---
title: Page Builder
sidebar_label: Page Builder
---

# Page Builder

Pages (`type: "Page"`) and Layouts (`type: "Layout"`) are declarative UI MetaObjects rendered at runtime by `PagePreview.tsx` and edited in `PageBuilderPage.tsx`.

## Data Schema
- `name`: display name of the page.
- `mode`: `"visual"` (default).
- `canvas`: array of grid rows, each with `id`, `width` (typically `12`), `height`, and `components`.
- `dataSources`: array of query/view/API data sources referenced by components via `dataSourceId`.
- `rules`: optional page-level rules.

## Component Contract
- **Always use `config` (not `props`)** for component properties inside `canvas[].components[]`.
- Heading levels should be normalized (`"h1"`–`"h6"` or numeric `1`–`6`; runtime strips any duplicate leading `h` before rendering).
- View components bind `viewId`, `entityId`, and `dataSourceId` inside `config`.

## Versioning & Editing
- Route: `/pages/:id/edit` (or `/layouts/:id/edit`).
- Supports `?version=<num>` via `metaApi.get(id, { version })` and `<MetaVersionControl />`.
