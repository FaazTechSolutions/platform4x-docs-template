---
id: channels-and-notifications
title: Channels & Notifications
sidebar_label: Channels & Notifications
sidebar_position: 9
description: Code-mirrored reference for Platform4x Omnichannel Messaging (omnichannel-schemas.ts, /channels), Notification Templates & Workflows (notification-schemas.ts), User Preferences & In-App Feed (/notifications), and Notification Admin (/admin/notifications).
---

# Channels & Notifications

Platform4x provides unified omnichannel messaging and multi-channel notifications across `packages/models/src/omnichannel-schemas.ts`, `packages/models/src/notification-schemas.ts`, and the `/channels`, `/notifications`, and `/admin/notifications` routes in `apps/api/src/routes/`.

---

## 1. Omnichannel Channels (`omnichannel-schemas.ts` & `/channels`)

### Supported Channel Types (`ChannelTypeSchema`)

`"in-app"`, `"email"`, `"sms"`, `"push"`, `"whatsapp"`, `"slack"`, `"teams"`, `"webhook"`

### Capabilities & Message Envelopes

- **`ChannelCapabilitiesSchema`**: `inbound`, `outbound`, `attachments`, `richText`, `reactions`, `readReceipts`, `typingIndicator`, `threading`, `multiMedia`.
- **`OutboundMessageSchema`**: `threadId`, `to`, `body`, `htmlBody?`, `subject?`, `attachments?` (`image` | `file` | `audio` | `video`), `actions?` (`reply` | `url` | `postback`), `metadata?`, `providerOptions?`.
- **`InboundMessageSchema`**: `channel`, `from`, `threadId?`, `body`, `subject?`, `attachments?`, `actionResponse?`, `rawPayload`, `receivedAt`.
- **`ChannelVerificationSchema`**: `"hmac-sha256"`, `"ms-graph-validation"`, `"slack-challenge"`, `"none"`, `"custom"` (`signatureHeader`, `secretRef`).

### Channels API (`apps/api/src/routes/channels.ts`)

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `POST /channels/inbound/:channelType` | Public / verified | Receive inbound channel webhook/message |
| `GET /channels` | `channels:read` | List registered channels (`channelRegistry.list()`) |
| `GET /channels/health` | `channels:read` | Health check across registered channels (`channelRegistry.healthAll()`) |

### Omnichannel Database Tables (`apps/api/src/schema.ts`)

- `OmnichannelContact`, `ConversationThread`, `ChannelEvent`

---

## 2. Notification Templates & Workflows (`notification-schemas.ts`)

```mermaid
flowchart LR
  T["notification-template<br/>(BCP-47 locale → channel → content)"] --> W["notification-workflow<br/>(send, delay, digest, branch)"]
  W -->|"triggered via /admin/notifications/trigger<br/>or /campaigns/:id/send"| D["Multi-Channel Delivery<br/>(in-app, email, sms, push, whatsapp, slack, teams, webhook)"]
  D --> PREF["NotificationPreference<br/>(quiet hours, per-channel opt-in)"]
  D --> LOG["NotificationLog & NotificationInApp"]
```

- **`NotificationTemplateDataSchema`** (`"notification-template"` in `MetaTable`): Stores multi-locale (`BCP-47`), multi-channel `LocaleChannelContentSchema` (`subject`, `body`, `htmlBody`, `textBody`, `preheader`, `title`, `payload`, `actionUrl`).
- **`NotificationWorkflowDataSchema`** (`"notification-workflow"` in `MetaTable`): Composes `WorkflowStepSchema` steps:
  - **`send`**: `templateId`, `channels[]`, `critical` (`boolean`)
  - **`delay`**: `duration` (ISO-8601, e.g. `"PT1H"`), `next?`
  - **`digest`**: `window` (ISO-8601), `templateId`, `channels[]`
  - **`branch`**: `condition`, `then`, `else`

---

## 3. User Preferences & In-App Feed (`/notifications`)

Implemented in `apps/api/src/routes/notification-preferences.ts` (`NotificationPreferenceSchema` + `QuietHoursSchema` + `ChannelPreferenceSchema`):

| Method & Path | Purpose |
| :--- | :--- |
| `GET /notifications/preferences` | Fetch authenticated user's locale, quiet hours, and channel preferences |
| `PUT /notifications/preferences` | Update user notification preferences |
| `PATCH /notifications/preferences/channels/:channel` | Toggle/update a single channel preference |
| `GET /notifications/feed` | Fetch user's in-app notification feed (`NotificationInApp`) |
| `POST /notifications/feed/:id/seen` | Mark a single in-app notification as seen |
| `POST /notifications/feed/seen-all` | Mark all in-app notifications as seen |

---

## 4. Notification Admin API (`/admin/notifications`)

Implemented in `apps/api/src/routes/notification-admin.ts`:

| Area | Endpoints |
| :--- | :--- |
| **Templates** | `GET /admin/notifications/templates`, `POST /templates`, `GET /templates/:id`, `PUT /templates/:id`, `DELETE /templates/:id`, `POST /templates/:id/preview` (`locale`, `sampleData`) |
| **Workflows** | `GET /admin/notifications/workflows`, `POST /workflows`, `GET /workflows/:id`, `PUT /workflows/:id`, `DELETE /workflows/:id` |
| **Campaigns** | `GET /admin/notifications/campaigns`, `POST /campaigns`, `GET /campaigns/:id`, `PUT /campaigns/:id`, `POST /campaigns/:id/send`, `POST /campaigns/:id/cancel` |
| **Direct Trigger & Logs** | `POST /admin/notifications/trigger`, `GET /admin/notifications/logs`, `GET /admin/notifications/logs/:id` |

### Notification Database Tables (`apps/api/src/schema.ts`)

- `NotificationCampaign`, `NotificationLog`, `NotificationPreference`, `NotificationInApp`
