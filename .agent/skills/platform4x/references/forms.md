---
id: forms
title: Forms & Form Folders
sidebar_label: Forms
sidebar_position: 11
description: Code-mirrored reference for Platform4x standalone Forms (form, form_folder), 27 FormFieldTypes, jump logic, analytics, and /forms API.
---

# Forms & Form Folders

Standalone multi-page Forms (`MetaTableType.FORM = "form"` and `MetaTableType.FORM_FOLDER = "form_folder"`) are defined in `packages/models/src/form-schemas.ts` and served by `apps/api/src/routes/forms.ts`. *(For entity-bound record layouts, see `data_form` in [Entities, Data & Actions](./entity).)*

---

## 1. Form Field Types & Logic (`form-schemas.ts`)

- **27 `FormFieldType` Values**: `short_text`, `long_text`, `number`, `email`, `phone`, `url`, `date`, `datetime`, `time`, `currency`, `dropdown`, `multiple_choice`, `checkboxes`, `boolean`, `rating`, `opinion_scale`, `nps`, `slider`, `ranking`, `matrix`, `picture_choice`, `file_upload`, `signature`, `terms`, `address`, `statement`, `section_break`.
- **Field Validation & Conditional Visibility**: `FormFieldSchema` supports `FieldValidationRuleSchema`s, `visibilityCondition` (`DecisionConditionGroupSchema`), and type-specific properties (`options`, `ratingMax`, `scaleMin`/`scaleMax`, `sliderMin`/`sliderMax`/`sliderStep`, `matrixRows`/`matrixColumns`, `rankingItems`, `allowedMimeTypes`, `maxFileSizeMb`).
- **Pages & Jump Logic**: `FormJumpLogicSchema` evaluates `DecisionConditionGroupSchema` to branch across pages.

---

## 2. Forms API (`/forms` in `apps/api/src/routes/forms.ts`)

| Area | Method & Path | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| **Form CRUD** | `GET /forms`, `POST /forms`, `GET /forms/:id`, `PUT /forms/:id`, `DELETE /forms/:id` | `forms:read` / `forms:write` | Manage form definitions |
| **Field CRUD** | `POST /forms/:id/fields`, `PUT /forms/:id/fields/:fieldId`, `DELETE /forms/:id/fields/:fieldId` | `forms:write` | Add, update, or remove form fields |
| **Public Submit & Upload** | `POST /forms/:id/submit`, `POST /forms/:id/upload` | Public / route-handled | Submit form response or upload form file |
| **Responses** | `GET /forms/:id/responses`, `GET /forms/:id/responses/:recId`, `PUT /forms/:id/responses/:recId`, `DELETE /forms/:id/responses/:recId`, `GET /forms/:id/response-count` | `forms:responses_read` / `responses_write` / `responses_delete` | Inspect, edit, or delete submitted responses |
| **Analytics** | `GET /forms/:id/analytics/summary`, `GET /forms/:id/analytics/trend` | `forms:analytics_read` | Form response summary and trend metrics |
