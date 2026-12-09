# Master Build Checklist (BRD v1.0 & SAD v1.0)

Status legend: `[x]` Built & verified | `[ ]` Remaining

---

## 1. Infrastructure & Multi-Tenant Core
- [x] Docker Compose stack: Postgres 16 (`pgvector`), Redis (port `6380`), NATS JetStream, Temporal, Temporal UI
- [x] Core PostgreSQL schema (`001_core_schema.sql`): 14 tables, `outbox`, hash-chained `audit_event`, RLS (`tenant_isolation`)
- [x] Pilot seed data (`seed.sql`): Pilot Hospitality Group, Grand Pilot Hotel, 3 staff members
- [ ] Automated cross-tenant RLS leak tests in CI
- [ ] Postgres PITR backup & DR restore drill

## 2. Conversational Voice & Messaging (AI Reception)
- [x] `CascadedRuntime` (`services/voice-ai/app/runtime.py`) using `sarvam-105b-conversations` + fallback
- [x] Sarvam STT (`saarika:v2`) & TTS (`bulbul:v1`) adapter (`services/voice-ai/app/sarvam.py`)
- [x] Browser mic + text turn simulator (`apps/web/index.html`)
- [ ] Live PSTN / SIP trunking (phone-dialer calls → SBC → Voice Gateway)
- [ ] Barge-in cancellation (`≤ 300 ms`), backchannel fillers, and digit-by-digit room read-back
- [ ] Seamless human transfer with full conversation summary (`handoff_to_human`)
- [ ] Guest WhatsApp channel (inbound guest messages via Evolution Go)

## 3. Request Intelligence & Policy Layer
- [x] Parallel P0/P1 Emergency Detector (`services/voice-ai/app/emergency_detector.py`)
- [x] Deterministic Policy & Tool Execution Layer (`services/core/src/policy/policyEngine.ts`)
- [x] Idempotent `create_request` + `action_log` + `audit_event`
- [ ] Duplicate & repeat-request detection across channels/time
- [ ] Low-confidence classification routing to human triage
- [x] `cancel_request`, `get_request_status`, `escalate`, and `create_request` tools

## 4. Workforce Orchestration & Workflows
- [x] Transactional `outboxRelay` worker (`services/core/src/workers/outboxRelay.ts`)
- [x] `EvolutionGoMessagingAdapter` (`services/core/src/adapters/messaging.ts`)
- [x] Staff status transitions (`accept` / `complete` endpoints)
- [ ] Temporal worker process with durable SLA timers (`ack_secs`, `exec_secs`)
- [ ] Auto-escalation chain (re-notify → manager → reception) & P0 repeating multi-channel alerts
- [ ] Completion evidence (photo upload / guest confirmation)

## 5. Property Intelligence (Knowledge Base)
- [x] `queryVerifiedKnowledge` (`services/core/src/services/knowledgeService.ts`) with `human_validated` emergency guard
- [ ] Document ingestion pipeline (PDF/spreadsheet/text → chunking → `pgvector` embeddings)
- [ ] Knowledge versioning, approval workflow, and rollback UI

## 6. Staff PWA & Manager Console (`apps/web`)
- [x] Sarvam.ai-inspired Operations Dashboard (`http://localhost:3000`) with RBAC Login Gate, Staff Roster, Assign Staff, Knowledge Base, and Activity Log
- [ ] Staff mobile PWA (personal queue, offline-tolerant sync, quick-reply)
- [ ] Manager live conversation monitor + one-click human takeover
- [ ] Analytics & SLA compliance reports

## 7. AI Evaluation & Security Hardening
- [x] Phase 0 Golden Set & Eval Runner (`services/voice-ai/eval/run_eval.py`, 5/5 passing)
- [ ] LLM-driven synthetic caller simulator + latency/WER gates
- [x] Prompt-injection & RBAC security audit (401/403/policy block verified)
- [ ] AI provider failover & deterministic IVR-lite degradation mode
