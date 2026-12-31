---
id: documents
title: Documents & Knowledge Base
sidebar_label: Documents
sidebar_position: 12
description: Code-mirrored reference for Platform4x Documents (document, document_folder), block/markdown content, per-role/user permissions, and /documents API.
---

# Documents & Knowledge Base

Platform4x manages rich-text documents and hierarchical folders (`"document"` in `DEFINITION_META_TYPES` and `MetaTableType.DOCUMENT_FOLDER = "document_folder"`) via `packages/models/src/document-schemas.ts` and `apps/api/src/routes/documents.ts`.

---

## 1. Document & Folder Schemas (`document-schemas.ts`)

| Schema | Key Fields | Notes |
| :--- | :--- | :--- |
| **`DocumentBodySchema`** | `title`, `icon?`, `coverImage?`, `markdown?`, `content` (BlockNote `BlockSchema[]`), `parentDocumentId?`, `folderId?`, `navOrder`, `isPublic`, `permissions` (`DocumentPermissionOverrideSchema[]`) | Stored in `MetaTable.Data` (`DocumentMetaSchema` in `AdditionalData`) |
| **`DocumentPermissionOverrideSchema`** | `subjectKind` (`"role"` \| `"user"`), `subjectId`, `canView`, `canEdit` | Fine-grained access overrides per document |
| **`DocumentFolderBodySchema`** | `title`, `description?`, `icon?`, `color?`, `parentFolderId?`, `navOrder` | Hierarchical folder container (`document_folder`) |

---

## 2. Documents API (`/documents` in `apps/api/src/routes/documents.ts`)

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /documents` | `metatable:read` | List documents (supports `parentDocumentId` filter) |
| `GET /documents/:id/children` | `metatable:read` | List child documents |
| `GET /documents/:id` | `metatable:read` | Fetch single document |
| `PATCH /documents/:id` | `metatable:update` | Update document (`PatchDocumentInputSchema`) |
| `POST /documents/:id/move` | `metatable:update` | Move document to another parent/folder |
