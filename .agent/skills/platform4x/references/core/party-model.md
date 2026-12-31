---
id: party-model
title: Party Model & Multi-Tenancy
sidebar_label: Party Model & Multi-Tenancy
sidebar_position: 6
description: Multi-tenant DataAreaId isolation, unified Parties model (Organization, Person, Group), PartyRoles, and PartyRoleAssignments.
---

# Party Model & Multi-Tenancy

Platform4x separates **authentication & authorization** (`Users`, `Roles`, `Permissions`) from **business identity & domain relationships** (`Parties`, `PartyRoles`, `PartyRoleAssignments`), while enforcing strict tenant isolation via `DataAreaId`.

---

## 1. Multi-Tenancy (`DataAreaId`)

Every core table, dynamic entity table, and `MetaTable` row includes a `DataAreaId` column (defaulting to `PLATFORM_DEFAULT_DATA_AREA_ID = "default"`):

- API requests carry tenant context via the `x-tenant-id` header.
- Uniqueness constraints (such as `MetaTable(Type, Name, DataAreaId)` and `PartyRoles(DataAreaId, PartyRoleName)`) are scoped per `DataAreaId`.
- All queries and services filter by `DataAreaId` to guarantee tenant isolation across Cloudflare D1, SQLite, PostgreSQL, MSSQL, and Neon.

---

## 2. Unified `Parties` Concept

The Party Model represents business actors through three primary `PartyType` classifications:

| `PartyType` | Description | Common Use Cases |
| :--- | :--- | :--- |
| **`organization`** | Legal entities, companies, departments, divisions | Customers, vendors, suppliers, partners, internal departments |
| **`person`** | Individual people | Employees, customers, contacts, representatives |
| **`group`** | Collections of parties | Teams, committees, mailing lists, ad-hoc groups |

### Hierarchies & Multiple Relationships

- **Hierarchies**: Parties support multi-level `ParentId` nesting (e.g., Department → Company, Subsidiary → Parent).
- **Multiple Simultaneous Relationships**: A single `Person` can hold multiple independent relationships with the same `Organization` (e.g., both `employee` and `customer`), each with its own `StartDate`, `EndDate`, and `Status`.

---

## 3. `PartyRoles` & `PartyRoleAssignments`

In the runtime database (`apps/api/src/schema.ts`, `apps/api/src/routes/party-types.ts`), Platform4x binds authenticated users to domain entities and record types through **Party Roles**:

```mermaid
flowchart LR
  U["Users<br/>(Auth Identity: UserId)"] -->|"assigned via"| PRA["PartyRoleAssignments<br/>(UserId, PartyRoleName, PartyRoleId,<br/>ContextUserId, StartDate, EndDate, IsActive)"]
  PRA -->|"references (DataAreaId, PartyRoleName)"| PR["PartyRoles<br/>(PartyRoleName, Entity, RecordType, IdentityField)"]
  PR -->|"resolves record in"| ENT["Target Entity / Physical Table<br/>(where IdentityField = PartyRoleId)"]
```

### `PartyRoles` (Master Role Definitions)

| Column | Type | Description |
| :--- | :--- | :--- |
| `DataAreaId` | `string` | Tenant identifier |
| `PartyRoleName` | `string` | Unique role name within `DataAreaId` |
| `Entity` | `string` | Target entity name or physical table target |
| `RecordType` | `string \| null` | Optional record type filter on the target entity |
| `IdentityField` | `string` | Field on the target entity that stores the party's identity key |

Unique constraints: `(DataAreaId, PartyRoleName)` and `(DataAreaId, Entity, COALESCE(RecordType, ''))`.

### `PartyRoleAssignments` (User ↔ Role ↔ Entity Identity)

| Column | Type | Description |
| :--- | :--- | :--- |
| `Id` | `string` | Unique assignment UUID |
| `UserId` | `string` | Authenticated user ID |
| `PartyRoleName` | `string` | Foreign key to `PartyRoles(DataAreaId, PartyRoleName)` |
| `PartyRoleId` | `string` | Value matching `IdentityField` on the target entity record |
| `ContextUserId` | `string \| null` | Optional acting-as / delegation user context |
| `StartDate` / `EndDate` | `string \| null` | Temporal validity window |
| `IsActive` | `number` | Active flag (`1` = active) |

Unique constraint: `(DataAreaId, PartyRoleName, PartyRoleId)`.
