---
title: Physical Tables
sidebar_label: Physical Tables
---

# Physical Tables

Physical Tables provide schema inspection and management for existing SQL tables managed directly in the database (as opposed to dynamic entity tables).

## API Endpoints
- `GET /physical-tables/schema/:id` — retrieve a physical table schema by ID.
- `PUT /physical-tables/schema/:id` — update physical table schema metadata.
- `DELETE /physical-tables/schema/:id` — delete a physical table schema registration.

## Frontend Module
- Located under `apps/frontend/src/apps/platform/pages/physical-tables/`.
- API client: `apps/frontend/src/apps/platform/api/physical-tables.ts`.
- Uses the same MetaTable-backed schema conventions while keeping `physicalTable: true` / `sourceKind: "physical"` distinct from dynamic entities.
