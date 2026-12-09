# Engineering Changelog

Chronological log of every step taken during the build.

---

## 2026-12-09

### Step 1: Requirements & Architecture Ingestion
- Read and internalized `Docs/AI Property Operations Platform – Business Requirements Document (BRD).md`, `Docs/claude/AI Property Operations Platform – Solution Architecture Document (SAD).md`, and `Docs/claude/ini.md`.
- **Outcome:** Established core principles—80% deterministic backend + thin untrusted AI front end, persist-first/confirm-second, RLS multi-tenancy, and eval-first voice development.

### Step 2: Local Environment & Workspace Audit
- Inspected `d:\Project files\ML Projects\AI Ops` (greenfield; only `Docs/` present).
- Checked installed tools: `git`, `node`, `npm`, `pnpm`, `python` (3.12), `docker`, `go` are available; `uv`, `psql`, `redis-cli`, `temporal` are not installed natively.
- **Outcome:** Confirmed Docker Compose will host local data/workflow services.

### Step 3: Channel & Telephony Constraints Confirmed
- User confirmed self-hosted **Evolution Go** will be used for WhatsApp messaging and **normal phone dialer calls** will be used for voice testing initially.
- **Outcome:** Logged `DEC-001` and `DEC-002`.

### Step 4: Knowledge Base Initialization
- Created `knowledge-base/` with `README.md`, `decisions.md`, and `changelog.md` to track all steps and decisions on the go.

### Step 5: Monorepo & Local Infrastructure Scaffolded
- Initialized Git repository and `.gitignore`.
- Created `pnpm-workspace.yaml`, root `package.json`, and `.env.example`.
- Created `docker-compose.yml` with PostgreSQL 16 (`pgvector`), Redis 7, NATS JetStream, Temporal, and Temporal UI, plus `infra/postgres/init.sql` (`uuid-ossp`, `pgcrypto`, `vector`).
- Scaffolded `packages/shared`, `services/core`, `services/voice-ai`, and `apps/web`.
- **Outcome:** Logged `DEC-004`.

### Step 6: Infrastructure Started & Core Postgres Schema Applied
- Resolved Redis host port conflict (`6379` → `6380`, logged `DEC-005`) and started all 5 Docker containers (`aiops-postgres`, `aiops-redis`, `aiops-nats`, `aiops-temporal`, `aiops-temporal-ui`).
- Created and applied `infra/postgres/migrations/001_core_schema.sql` with all 14 core tables, `pgvector` support, transactional `outbox`, hash-chained `audit_event`, and Row-Level Security (`tenant_isolation` policies) across all tenant-owned tables.

### Step 7: Core Service (`services/core`) Built
- Implemented `services/core/src/db.ts` with `withTenant(propertyId, fn)` enforcing PostgreSQL RLS per transaction.
- Implemented `services/core/src/adapters/messaging.ts` with `MessagingProvider` interface and `EvolutionGoMessagingAdapter`.
- Implemented `services/core/src/services/requestService.ts` with idempotent `createRequest`, hash-chained `audit_event`, and transactional `outbox` (`RequestCreated`).
- Implemented `services/core/src/policy/policyEngine.ts` with Zod schema validation, tool allow-listing, session-bound `propertyId`, and `action_log` recording.
- Implemented `services/core/src/index.ts` (Fastify server with `/health`, `/v1/tools/execute`, `/v1/webhooks/evolution`).

### Step 8: Outbox Relay, Voice AI Orchestrator & Pilot Seed Data
- Implemented `services/core/src/workers/outboxRelay.ts` to poll `outbox`, create tasks/assignments, and dispatch WhatsApp notifications via `EvolutionGoMessagingAdapter`.
- Implemented `services/voice-ai/app/main.py` (FastAPI `/health` and `/v1/turn` with parallel `detect_emergency` and `services/core` tool execution).
- Created and applied `infra/postgres/seed.sql` with Pilot Hospitality Group, Grand Pilot Hotel, and 3 sample staff members.

### Step 9: Completed Modules 1–5 (Voice/LLM Pipeline, Workflows, Knowledge, Dashboard, Verification)
- Added `services/voice-ai/app/runtime.py` (`VoiceAgentRuntime` + `CascadedRuntime` with Gemini + deterministic fallback) and wired `/v1/turn` to `services/core/v1/tools/execute`.
- Added `services/core/src/workflows/requestWorkflow.ts` (`transitionRequestStatus`) and `/v1/requests/:id/accept`, `/v1/requests/:id/complete` endpoints.
- Added `services/core/src/services/knowledgeService.ts` (`queryVerifiedKnowledge` with `human_validated` emergency guard) and `/v1/knowledge/query`.
- Upgraded `apps/web/index.html` with live **Accept** and **Complete** staff actions.
- Verified with `pnpm --filter @ai-ops/core typecheck` (0 errors) and `services/voice-ai/eval/run_eval.py` (5/5 passing).

### Step 10: Sarvam 105B Wired & UI Redesigned (Sarvam.ai Aesthetic)
- Created `knowledge-base/ui-spec.md` defining the warm ivory (`#FAF8F5`), `Instrument Serif` + `Plus Jakarta Sans` + `JetBrains Mono` editorial design system.
- Wired `sarvam-105b-conversations` into `services/voice-ai/app/runtime.py` (`CascadedRuntime`).
- Redesigned `apps/web/index.html` with the Sarvam.ai editorial layout, quick-test chips, filterable Operations Queue (`All`, `P0`, `Open`, `Completed`), and live **Speak (Sarvam)** mic button.

### Step 11: Full Multi-View Sarvam UI, Policy Tools, Outbox Loop & Knowledge/Analytics APIs
- Expanded `services/core/src/policy/policyEngine.ts` with `get_request_status`, `cancel_request`, and `escalate`.
- Wired 3-second `processOutboxBatch()` loop and `ACCEPT`/`DONE` WhatsApp webhook parsing in `services/core/src/index.ts`.
- Added `POST /v1/knowledge` and `GET /v1/analytics` (metrics + hash-chained `audit_event` trail).
- Upgraded `apps/web/index.html` with 3-view navigation (**Operations**, **Knowledge Base**, **Analytics & Audit**) and live KPI strip in the Sarvam.ai editorial aesthetic.

### Step 12: Real RBAC, Staff Roster Management & Enterprise App Shell UI
- Created and applied `infra/postgres/migrations/002_rbac_auth.sql` with `app_user` table and 4 seeded role accounts (`admin`, `manager`, `reception`, `staff`).
- Implemented `services/core/src/middleware/auth.ts` (HMAC-SHA256 Bearer tokens + `requireRole` middleware) and added `/v1/auth/login`, `/v1/staff`, `/v1/staff/:id/status`, `/v1/requests/:id/assign`.
- Rebuilt `apps/web/index.html` as a real App Shell (Login Gate with role pills, fixed left sidebar, role-gated views: Operations Dispatch, AI Receptionist, Staff Roster, Knowledge Base, Audit & Governance).
