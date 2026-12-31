---
title: State Machines
sidebar_label: State Machines
---

# State Machines

State Machines (`type: "state_machine"`) are standalone MetaObjects that define lifecycle workflows (stages, transitions, actions, and conditions) independently from Entity schemas.

## Key Design Rule
- **Do not embed workflow definitions inside `entity` schemas.** Editing a state machine should not increment entity versions.
- Each `state_machine` binds to its target entity and status/stage field directly inside its own `data` payload.

## Structure
- **Entity & Field Binding**: target `entityId` and status/state field name.
- **Stages (States)**: ordered lifecycle states (e.g., `draft`, `pending`, `approved`, `rejected`, `closed`).
- **Actions & Transitions**: allowed transitions between stages with optional conditions, guards, and actions.
- **Authoring UI**: managed in Studio via `StateMachinesPage.tsx` (`Canvas | List` views, `If/Else` conditions, and `<Sheet>` inspector drawer).

## Versioning
Follows the standard MetaTable same-`Id` versioning lifecycle (`1 Draft / 1 Active / Multiple Inactive`) via `<MetaVersionControl />`.
