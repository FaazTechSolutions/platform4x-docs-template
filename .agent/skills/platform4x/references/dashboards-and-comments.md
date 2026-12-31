---
id: dashboards-and-comments
title: Dashboards & Record Comments
sidebar_label: Dashboards & Comments
sidebar_position: 17
description: Code-mirrored reference for Platform4x Dashboard KPI stats (/dashboard/stats) and threaded Record Comments & Reactions (/record-comments).
---

# Dashboards & Record Comments

Platform4x provides tenant-scoped KPI aggregation via `/dashboard/stats` (`apps/api/src/routes/dashboard.ts`) and threaded record collaboration via `/record-comments` (`apps/api/src/routes/record-comments.ts`, backed by `RecordComments` and `RecordCommentReactions` in `apps/api/src/schema.ts`).

---

## 1. Dashboard KPIs (`GET /dashboard/stats`)

Implemented in `apps/api/src/routes/dashboard.ts` (`users:read`):
- Executes cross-dialect (`postgres`, `mssql`, `sqlite`/`d1`) aggregations in a single batch, returning KPI counts and a 30-day time series (`YYYY-MM-DD`).

---

## 2. Record Comments & Reactions (`/record-comments`)

Comments are one-level threaded (`RecordComments` + `RecordCommentReactions` in `apps/api/src/schema.ts`) and scoped by `DataAreaId`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /record-comments` | `entity_data:read` | List top-level comments for a record (`entityId`, `recordRecId`) |
| `POST /record-comments` | `entity_data:read` | Create a comment on a record |
| `GET /record-comments/:id/replies` | `entity_data:read` | List replies for a comment |
| `POST /record-comments/:id/replies` | `entity_data:read` | Reply to a comment |
| `PUT /record-comments/:id` | `entity_data:update` | Edit comment |
| `DELETE /record-comments/:id` | `entity_data:delete` | Delete comment |
| `POST /record-comments/:id/reactions` | `entity_data:read` | Add emoji reaction |
| `DELETE /record-comments/:id/reactions/:emoji` | `entity_data:read` | Remove emoji reaction |
| `POST /record-comments/:id/resolve` | `entity_data:update` | Mark comment thread resolved |
| `DELETE /record-comments/:id/resolve` | `entity_data:update` | Reopen resolved comment thread |

### Sample Request & Response (`POST /record-comments`)

```json
// Request
{
  "entityId": "b1a7c8d0-1234-4abc-9def-001122334455",
  "recordRecId": 42,
  "body": "Verified customer tax registration; ready for approval."
}

// Response (201 Created)
{
  "id": "c9f1e2a0-5678-4def-8abc-998877665544",
  "entityId": "b1a7c8d0-1234-4abc-9def-001122334455",
  "recordRecId": 42,
  "body": "Verified customer tax registration; ready for approval.",
  "isResolved": false,
  "createdBy": "user-uuid",
  "createdAt": "2026-12-17T10:00:00.000Z"
}
```
