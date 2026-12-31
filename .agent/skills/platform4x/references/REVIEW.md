# Platform4x AI-Native SDLC Review Gate (`REVIEW.md`)

Run this checklist before publishing any generated `manifest.json` to **Apps4x Store** (`POST /packages/marketplace/publish`):

## 1. Traceability (Plan & Design)
- Every `entity`, `enum`, `view`, `data_form`, `blueprint`, `flow`, `role`, and `experience` traces back to an approved requirement/design specification.
- No standalone React/Node/SQL framework code was generated for the business app.

## 2. Automated Package Validation (Stage 4 Gate)
Run the skill validator from any directory:
```bash
node "C:\Users\Admin\.gemini\config\skills\platform4x\scripts\validate-package.mjs" path/to/manifest.json
```
Must exit with **`0`** (`PASS: 0 schema or binding errors`).

## 3. Security & Experience Governance (Stage 5 Gate)
- **Roles & Permissions:** Every `role` defines least-privilege permissions; sensitive `menu_item`s and `entity_action`s declare `requiredPermission`.
- **Experience Scoping:** Each `experience` has `parentType: "app"`, `parentId`, `navigationMenus` / `layout.activeMenuId`, and appropriate `partyFilter` / `teamScoped` settings.
- **Query & View CRUD:** List `query_builder`s backing `view`s include hidden `RecId` and `RecVersion` columns, and `view`s set `isPublic: true` (or explicit `permissionOverrides`).

## 4. Publish & Safe Rollout
1. Publish to **Apps4x Store**: `POST /packages/marketplace/publish` (with `{ manifest }`).
2. In target environments, always run **`POST /packages/marketplace/:id/dry-run`** before **`POST /packages/marketplace/:id/install`**.
3. Use `POST /packages/:id/rollback` if a deployment needs to be reverted.
