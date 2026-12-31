---
id: security
title: Security, Auth & User Management
sidebar_label: Security & Users
sidebar_position: 3
description: Complete code-mirrored reference for Platform4x Authentication, Authorization (RBAC), User Management, Role Management, and Permissions Management.
---

# Security, Auth & User Management

Platform4x implements end-to-end identity, authentication, authorization, and user/role administration across `packages/security/src/`, `packages/models/src/security-schemas.ts`, `apps/api/src/middleware/rbac.ts`, and the `/auth`, `/users`, `/user-roles`, and `/roles` route groups in `apps/api/src/routes/`.

---

## 1. Authentication (`/auth` & `packages/security/src/`)

### Cryptographic Primitives

| Module | Implementation | Details |
| :--- | :--- | :--- |
| **`jwt.ts`** | `JwtService` (`jose`) | Signs/verifies `TokenPair` (`accessToken`, `refreshToken`, `expiresAt`). `JwtPayload` carries `sub`, `email`, `roles`, `tenantId`. Defaults: `DEFAULT_ACCESS_TTL = 5 * 60` (5 min), `DEFAULT_REFRESH_TTL = 30 * 24 * 60 * 60` (30 days). |
| **`password.ts`** | Web Crypto `PBKDF2` | Cross-runtime (Node.js 18+ and Cloudflare Workers): `PBKDF2` with `SHA-512`, `100000` iterations, `64`-byte key length, `32`-byte salt. |
| **`totp.ts` / `secret.ts`** | TOTP & Secrets | Generates/verifies time-based one-time passwords (`totp`) and secret tokens. |

### Password Policy & Auth Schemas (`packages/models/src/security-schemas.ts`)

- **`PasswordComplexitySchema`**: 10–128 chars, at least 1 uppercase, 1 lowercase, 1 digit, and 1 special character.
- **`MfaMethodEnum`**: `"sms"` \| `"email"` \| `"totp"`.
- **`ContactTypeEnum`**: `"email"` \| `"mobile"`.
- **Login Inputs**: `LoginSchema` (`email`, `password`), `PortalLoginSchema` (`email`, `password`, `appName`), `MfaLoginSchema` (`mfaToken`, `mfaCode`), `LoginSsoMsSchema` (`idToken`, `appId`).

### Authentication & Session Flow (`apps/api/src/routes/auth.ts`)

```mermaid
flowchart LR
  L["POST /auth/login<br/>(/login/portal, /sso/:provider/callback)"] -->|"MFA disabled"| TOK["LoginResponse<br/>(accessToken, refreshToken, user)"]
  L -->|"MFA enabled"| MFA["MfaRequiredResponse<br/>(mfaToken, mfaMethod, mfaTarget)"]
  MFA --> ML["POST /auth/login/mfa"] --> TOK
  TOK --> REF["POST /auth/refresh"]
```

| Category | Endpoints |
| :--- | :--- |
| **Login & Registration** | `GET /auth/config`, `POST /auth/register`, `POST /auth/login`, `POST /auth/authorize`, `POST /auth/login/portal`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/logout`, `POST /auth/logout-all` |
| **SSO Callbacks** | `POST /auth/sso/ms-callback`, `POST /auth/sso/:provider/callback` |
| **Password & Sessions** | `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/change-password`, `GET /auth/sessions`, `DELETE /auth/sessions/:id` |
| **MFA** | `POST /auth/login/mfa`, `POST /auth/login/mfa/resend`, `GET /auth/mfa/settings`, `GET /auth/mfa/totp/setup`, `POST /auth/mfa/send-code`, `POST /auth/mfa/verify-code`, `POST /auth/mfa/enable`, `POST /auth/mfa/disable` |
| **Action OTP & Access** | `POST /auth/actions/otp/send`, `POST /auth/actions/otp/verify`, `GET /auth/roles`, `POST /auth/access-requests`, `GET /auth/access-requests/status` |

---

## 2. Authorization (`requirePermission` & `RbacService`)

### Route Middleware (`apps/api/src/middleware/rbac.ts`)

Every protected API route uses `requirePermission(rbacService, resource, action, auditService)`:

1. Extracts `userId` via `getUserId(c)`. Returns `401` (`"unauthorized"`) if unauthenticated.
2. Allows internal service-to-service calls when `userId === "system-service"` (set by auth middleware when `x-internal-service-key` is valid).
3. Resolves `tenantId` (`DataAreaId`, defaulting to `DEFAULT_DATA_AREA_ID`) and `appId` (`getRequestAppId(c)`).
4. Evaluates `rbacService.hasPermission(userId, resource, action, appId, tenantId)`.
5. On denial, records `auditService.logPermissionDenied(userId, resource, action, context)` and returns `403` (`"permission_denied"`).

### Wildcard Evaluation (`packages/security/src/rbac.ts`)

`RbacService.hasPermission` matches in order:
1. Full wildcard: `resource === "*"` and `action === "*"`
2. Resource wildcard: `resource === targetResource` and `action === "*"`
3. Exact match: `resource === targetResource` and `action === targetAction`

Default role definitions (`defaultRoles`): `admin` (`*:*`), `editor` (`meta:read|create|update`), `viewer` (`meta:read`).

---

## 3. User Management (`/users`)

Implemented in `apps/api/src/routes/users.ts` using `CreateUserSchema`, `UpdateUserSchema`, and `UserResponseSchema`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /users` | `users:read` | List users in tenant |
| `GET /users/:id` | `users:read` | Get single user (`UserResponse`) |
| `POST /users` | `users:create` | Create user (`email`, `password`, `mobileNumber?`, `displayName?`, `isActive?`, `roles?`) |
| `PUT /users/:id` | `users:update` | Update user (`email?`, `mobileNumber?`, `displayName?`, `isActive?`) |
| `DELETE /users/:id` | `users:delete` | Delete / deactivate user |
| `POST /users/:id/activate` | `users:update` | Activate user account |
| `POST /users/:id/reset-password` | `users:update` | Admin-initiated password reset |
| `GET /users/access-requests` | `users:read` | List pending access requests |
| `POST /users/access-requests/:id/approve` | `users:create` | Approve access request |
| `POST /users/access-requests/:id/reject` | `users:update` | Reject access request |

User contact management schemas (`CreateContactSchema`, `UpdateContactSchema`, `VerifyContactCodeSchema`, `ContactResponseSchema`) track verified `email` and `mobile` channels (`isVerified`, `isPrimary`, `canReceiveMfa`).

---

## 4. Role & User-Role Management (`/roles`, `/users/:id/roles`, `/user-roles`)

### Role CRUD (`apps/api/src/routes/roles.ts`)

Validated by `CreateRoleSchema` (`name`, `description?`, `parentId?`), `UpdateRoleSchema`, and `RoleResponseSchema` (`id`, `name`, `description`, `isSystem`, `parentId`, `appId?`, `isDefault?`):

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /roles` | `roles:read` | List roles |
| `GET /roles/:id` | `roles:read` | Get role by ID |
| `POST /roles` | `roles:create` | Create role |
| `PUT /roles/:id` | `roles:update` | Update role |
| `DELETE /roles/:id` | `roles:delete` | Delete role |

### User ↔ Role Assignments

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /users/:id/roles` | `users:read` | List roles assigned to a user |
| `POST /users/:id/roles` | `users:update` | Assign role (`AssignRoleSchema`: `roleId`, `expiresAt?`) |
| `DELETE /users/:id/roles/:roleId` | `users:update` | Revoke role from user |
| `GET /user-roles` | `users:read` | Paginated list (`limit`, `offset`) of users with their assigned roles (`apps/api/src/routes/user-roles.ts`) |

---

## 5. Permissions Management (`/roles/:id/permissions`)

Permissions follow `{ id, resource, action, description }` (`PermissionResponseSchema`) and are managed via `apps/api/src/routes/roles.ts`:

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /roles/permissions/all` | `roles:read` | List all registered permissions in the platform |
| `GET /roles/:id/permissions` | `roles:read` | List permissions currently assigned to a role |
| `PUT /roles/:id/permissions` | `roles:update` | Replace a role's permission set (`UpdateRolePermissionsSchema`: `{ permissionIds: string[] }`) |

---

## 6. Database Tables (`apps/api/src/schema.ts`)

All security tables are tenant-scoped via `DataAreaId`:

- **Identity & RBAC**: `Users`, `Roles`, `Permissions`, `RolePermissions`, `UserRoles`
- **Tokens & Sessions**: `RefreshTokens`, `Sessions`, `PasswordResets`, `MfaCodes`, `OtpVerificationGrants`
- **Audit**: `AuditLogs`

---

## 7. Sample Request & Response Payloads

### Login (`POST /auth/login`)

```json
// Request
{ "email": "rep@acme.com", "password": "StrongPassword!123" }

// Response (200 OK)
{
  "accessToken": "<jwt>",
  "refreshToken": "<refresh-token>",
  "expiresAt": "2026-12-17T12:05:00.000Z",
  "user": {
    "id": "user-uuid",
    "email": "rep@acme.com",
    "displayName": "Sales Rep",
    "isActive": true,
    "mfaEnabled": false
  }
}
```

### Assign Permissions to Role (`PUT /roles/:id/permissions`)

```json
{
  "permissionIds": ["perm-entity-data-read", "perm-entity-data-create", "perm-entity-data-update"]
}
```
