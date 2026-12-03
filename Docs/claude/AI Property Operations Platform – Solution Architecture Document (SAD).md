# AI Property Operations Platform — Solution Architecture Document (SAD)

**Version:** 1.0 | **Date:** 9 December 2026 | **Companion to:** BRD v1.0 | **Status:** Draft for review

---

## 1. Purpose and Scope

This document translates the BRD into a technical architecture: components, data, flows, failure behaviour, security controls and technology choices. Product names are **suggested defaults**; every vendor sits behind an interface and is to be confirmed by the Phase 0 bake-off.

---

## 2. Architectural Drivers

| Driver | Architectural consequence |
| --- | --- |
| Natural voice feel (p50 ≤ 800 ms) | Streaming pipeline end to end; media and AI co-located in an India region; edge-optimized telephony |
| Zero silent loss | Persist first, confirm second; transactional outbox; durable workflows |
| Security and tenant isolation | Zero trust, row-level security, policy engine between AI and actions |
| Fault tolerance | Multi-AZ, multi-provider, degradation ladder, human fallback |
| Large-scale multi-tenancy | Stateless services, cell-based isolation, config-driven verticals |
| Auditability | Event sourcing for critical workflows, immutable audit log |
| Messy PBX estate | On-site gateway/edge agent, standard SIP at the boundary |

---

## 3. Architecture Principles

1. **The AI proposes; deterministic code disposes.** The LLM never writes to the database or calls integrations directly.
2. **The database is the truth, not the conversation.** Every statement of fact to a guest is generated from recorded state.
3. **Persist before acknowledge.** Nothing is confirmed to a user until durably stored.
4. **Everything is idempotent.** Retries are normal and must be harmless.
5. **Providers are replaceable.** Speech, LLM, telephony and messaging are adapters.
6. **Configuration over code.** Verticals, SLAs, permissions and assignment rules are data.
7. **Fail toward a human.** Every degradation path ends in a person, never a dead line.
8. **Measure before shipping.** Every AI change passes automated evaluation gates.

---

## 4. System Context

```
 Guest phone / room extension          WhatsApp users            Browser users
          |                                 |                          |
   [Property PBX] --SIP--> [On-site SIP gateway / edge agent]          |
          |  (TLS/SRTP trunk)                |                          |
          v                                 v                          v
  +---------------------------------------------------------------------------+
  |                        PLATFORM (India cloud region)                      |
  |  Voice Gateway | Messaging Gateway | API Gateway / BFF                    |
  |        \                |                  /                              |
  |         Conversation Orchestrator (AI layer)                              |
  |                         |  structured intents                             |
  |           Policy & Tool Execution Layer                                   |
  |                         |                                                 |
  |  Request Svc | Workflow Engine | Knowledge Svc | Notification Svc         |
  |                         |                                                 |
  |        Postgres | Event bus | Object store | Vector index | Audit store   |
  +---------------------------------------------------------------------------+
          |                  |                       |
   Staff WhatsApp     Staff dashboard        Manager dashboard / Admin
```

External systems: telephony carrier or SIP trunk provider, WhatsApp Business Platform, STT/TTS/LLM providers, email/SMS, and later PMS and society-management software.

---

## 5. Logical Architecture

### 5.1 Component catalogue

| Component | Responsibility | Stateful? |
| --- | --- | --- |
| **Voice Gateway** | SIP termination, RTP/SRTP media, audio codec handling, call session lifecycle, DTMF, transfer | Per-call session only |
| **Messaging Gateway** | WhatsApp inbound/outbound, templates, webhooks, signature verification, dedupe | No |
| **API Gateway / BFF** | AuthN/Z, rate limits, routing for web apps and partner API | No |
| **Conversation Orchestrator** | Runs the dialogue loop: STT stream, LLM reasoning, tool proposals, TTS stream, barge-in | Per-conversation state in Redis |
| **Emergency Detector** | Parallel classifier on every utterance; fires P0 path independently of the LLM loop | No |
| **Policy & Tool Execution Layer** | Validates every proposed action against schema, tenant, role, limits and approval rules; executes via services | No |
| **Request Service** | Request/task records, classification metadata, duplicate detection, idempotent creation | Postgres |
| **Workflow Engine** | Durable assignment, acceptance, SLA timers, escalation, verification | Temporal state |
| **Assignment Engine** | Skills/availability/workload/proximity matching, rule-driven | No |
| **Knowledge Service** | Property graph (relational), document ingestion, retrieval, versioning, approval | Postgres + vector |
| **Notification Service** | Multi-channel delivery with fallbacks, retries, delivery receipts | Outbox + queue |
| **Identity & Access** | Users, roles, MFA, SSO, employee verification, service identities | Postgres/IdP |
| **Audit Service** | Append-only, hash-chained event log; separate access plane | Write-once store |
| **Analytics Service** | Event stream to warehouse; KPIs, cost per request | Columnar store |
| **Admin & Config Service** | Tenant config, vertical packs, SLAs, permissions, AI settings | Postgres |
| **Evaluation Service** | Replays golden calls, runs simulators, scores releases | Offline |

### 5.2 Technology defaults (to be validated)

| Layer | Default | Notes |
| --- | --- | --- |
| Language | TypeScript (services, apps) and Python (AI/eval) | Go for media-heavy gateways if profiling demands |
| Database | PostgreSQL 16+ (managed, multi-AZ) | RLS for tenancy; pgvector for retrieval |
| Workflows | Temporal | Durable timers and retries are core to SLAs |
| Event bus | NATS JetStream or Kafka | Outbox publishes to it |
| Cache/session | Redis (clustered) | Conversation state, rate limits |
| Voice media | LiveKit Agents, Pipecat, or FreeSWITCH/Asterisk | Chosen in Phase 0 |
| Object storage | S3-compatible, per-tenant prefixes and keys | Recordings, evidence, documents |
| Frontend | Next.js; staff app as an installable PWA | Low-end Android and low bandwidth |
| Infrastructure | Kubernetes, Terraform, GitOps | India region primary, second AZ/region for DR |
| Observability | OpenTelemetry, Prometheus/Grafana, Loki, Tempo | Call ID is the trace root |

---

## 6. Voice Architecture

### 6.1 Telephony path

1. The PBX routes extension 9 (or the configured service number) to an **on-site SIP gateway**: an ATA/FXS or FXO gateway for analog PBX, or a direct SIP trunk for IP PBX.
2. The gateway or edge agent opens a **TLS-signalled, SRTP-encrypted** trunk to the platform's SBC (session border controller).
3. The SBC applies IP allow-listing, authentication, rate limits and toll-fraud rules, then hands the call to the Voice Gateway.
4. The Voice Gateway creates a **call session** (tenant, property, source extension, timestamp) and attaches an Orchestrator worker.

**Supported-PBX matrix** is maintained as a product artifact: PBX vendor/model, interface type, required hardware, tested codec set, known quirks. New PBX models are certified in a lab before sale.

### 6.2 Voice pipeline options

| Option | Description | Strengths | Weaknesses |
| --- | --- | --- | --- |
| **A. Cascaded** (default) | Streaming STT → LLM → streaming TTS | Control, logs, vendor swapping, per-stage tuning, auditable text | More stages to optimise for latency |
| **B. Realtime speech-to-speech** | Single multimodal realtime model | Low latency, natural prosody | Weaker control, audit and Hinglish consistency on phone audio |
| **C. Hybrid** | Realtime model for dialogue, with text mirrored to the policy layer | Natural feel with auditability | Complex; evaluate after A and B |

Phase 0 runs A and B against the same 8 kHz noisy Hinglish test set. The pipeline is abstracted behind a `VoiceAgentRuntime` interface so the choice can change without touching workflow or data layers.

### 6.3 Latency budget (cascaded, target p50)

| Stage | Budget |
| --- | --- |
| Network and media transport | \~100 ms |
| Endpointing (decide user has finished) | \~150 ms |
| STT final result (streaming, partials earlier) | \~150 ms |
| LLM time to first token | \~300 ms |
| TTS time to first audio | \~150 ms |
| **Total to first audio** | **≈ 850 ms** (optimise toward 800 ms) |

Techniques: co-locate media, STT, LLM and TTS in one region; keep persistent provider connections; stream everything; use a small, fast model for routine turns and escalate to a larger model only for complex reasoning; prompt caching; short system prompts; speculative responses while the user is finishing; filler acknowledgments ("sure, one moment") during tool calls so silence never exceeds \~1.5 s.

### 6.4 Conversation mechanics

- **Barge-in:** VAD plus echo cancellation; on user speech, TTS audio is cancelled within \~300 ms and the interrupted text is kept in context as "partially spoken."
- **Endpointing:** semantic plus acoustic endpointing, tolerant of pauses and "umm."
- **Language handling:** per-turn language ID; TTS voice and register follow the user; code-mixed output allowed.
- **Critical value confirmation:** room numbers and names read back digit by digit before submission.
- **Vocabulary biasing:** STT custom vocabulary per tenant (hotel name, outlets, staff roles, local terms).
- **Recording and transcripts:** off, transcript-only, or audio plus transcript according to tenant consent policy; encrypted per tenant.

---

## 7. AI Architecture

### 7.1 Orchestrator loop

```
loop per user turn:
  audio -> STT (stream) -> text + language + confidence
     |-> Emergency Detector (parallel, always on)
  context = system policy + tenant config + call state + short history
          + retrieved verified facts
  LLM -> { reply_text, proposed_actions[] }       (structured output, schema-enforced)
  proposed_actions -> Policy & Tool Layer -> executes or refuses -> result
  reply composer uses RESULT (not intent) to produce confirmation text
  reply_text -> TTS (stream) -> caller
```

### 7.2 Tool contract (initial set)

| Tool | Effect | Default policy |
| --- | --- | --- |
| `lookup_property_fact(query)` | Read-only retrieval of verified knowledge | Always allowed |
| `get_request_status(request_id or room)` | Read status for the verified caller | Allowed with identity match |
| `create_request(category, description, location, urgency_hint)` | Creates request via Request Service | Allowed within tenant rules |
| `cancel_request(request_id)` | Cancels eligible request | Allowed if owner and not yet in progress |
| `escalate(request_id, reason)` | Raises priority or notifies manager | Allowed |
| `trigger_emergency(type, location)` | Starts P0 protocol | Always allowed; no confirmation delay |
| `handoff_to_human(reason, summary)` | Transfers call with context | Always allowed |
| `book_facility(...)` | Books eligible facility | Tenant-enabled, limits apply |

Refunds, room changes, charges and any financial action are **not** exposed to the model in Phase 1. Later they appear only as `request_approval` tools that create a human approval task.

### 7.3 Policy & Tool Execution Layer

Every proposed action passes these checks in order, in code:

1. **Schema validation** (typed arguments, enum values, length limits).
2. **Tenant and session binding** (tenant ID is taken from the call session, never from model output).
3. **Identity and authorization** (caller verified level vs. action requirement).
4. **Policy rules** (allowed hours, spending or quantity limits, eligible categories, approval requirements).
5. **Idempotency key** (call ID + action fingerprint) to avoid duplicates on retry.
6. **Execution** against the owning service.
7. **Audit write** (actor = AI agent identity, input, decision, result).
8. **Result returned** to the orchestrator in a form the reply composer must use.

The model cannot widen its own permissions; the permission set is loaded from tenant configuration at call start and enforced here.

### 7.4 Emergency detector

A separate lightweight path (keyword/phrase lists per language plus a small classifier) runs on partial and final transcripts. On detection it:

1. Immediately calls `trigger_emergency` through the policy layer (bypassing normal slot-filling).
2. Switches the conversation to the emergency script (calm, brief, pre-validated instructions only).
3. Keeps gathering location while the human alert is already in flight.
4. Does not state the emergency is "handled"; it says "I have alerted the duty team and I will stay with you" only after the alert is recorded.

The detector is tuned for high recall; false positives are cheaper than misses and route to human confirmation.

### 7.5 Knowledge grounding

- **Structured first:** rooms, facilities, departments, hours, policies are relational records with `source_document`, `version`, `approved_by`, `effective_from`.
- **Documents second:** chunked text with embeddings in pgvector; retrieval is filtered by tenant, property, approval status and effective date.
- **Answer policy:** an answer must cite at least one verified record internally; with none, the agent says it will check with the team and creates a request or hands over.
- **Emergency content** (exits, assembly points, equipment) is served only from records flagged `human_validated = true` with a re-validation date.

### 7.6 Model strategy

- **Router:** a fast model for routine turns; a stronger model for ambiguity, multi-issue or complaint handling; both behind a provider abstraction with health-based failover.
- **No fine-tuning at first.** Quality comes from prompt design, tool design, vocabulary biasing, retrieval, and evaluation. Revisit fine-tuned ASR or small classifiers once production data exists and consent allows.
- **Data protection:** PII minimisation before external model calls (for example, guest names replaced by tokens when not needed), contractual no-training terms, India-region endpoints where available.

### 7.7 Prompt-injection and abuse resilience

- Caller speech, WhatsApp text and uploaded documents are wrapped and labelled as untrusted data.
- Authority comes from tenant configuration and the policy layer, not the prompt.
- Retrieved document text is stripped of instruction-like content and is never concatenated into the system prompt.
- Output guard: reply text is scanned for leaked secrets, other guests' data, and false completion claims.
- Staff-only functions are unreachable from the guest voice path (different identities, different tool sets).

---

## 8. Request and Workflow Architecture

### 8.1 Request creation (persist first)

```
Tool call create_request
  -> Policy layer (validated)
  -> Request Service: BEGIN TX
        insert request (idempotency key unique)
        insert audit_event
        insert outbox_event(RequestCreated)
     COMMIT
  -> return request_id to orchestrator  (only now may the agent say "I have raised it")
  -> outbox relay publishes RequestCreated -> Workflow Engine starts RequestWorkflow
```

The transactional outbox guarantees that a committed request always results in a workflow, even if the bus or relay was down at commit time.

### 8.2 Request workflow (Temporal)

One durable workflow per request:

1. Classify/validate (rules plus model suggestion; low confidence routes to human triage).
2. Compute SLA deadlines from tenant policy, shift calendars and priority.
3. **Assign:** call the Assignment Engine; create an assignment with an acknowledgment timer.
4. Notify through the Notification Service (WhatsApp, push, dashboard).
5. Await signal: Accept / Reject / Timeout.
6. On reject or timeout: re-notify per policy, reassign, then escalate to the department manager, then reception/management.
7. Await progress signals (In progress, Blocked, Completed) with execution SLA timers.
8. Verification step by guest confirmation, supervisor, or auto-policy.
9. Close, request feedback, emit analytics events.

Timers are durable, so a restart of any service loses nothing. Manual overrides (reassign, change priority, cancel) are signals to the same workflow.

### 8.3 P0 emergency workflow

Separate workflow with **repeating, multi-channel escalation until acknowledged**: push + WhatsApp + SMS + automated voice call to the on-duty chain (security, duty manager, then GM), with a maximum interval between attempts. Acknowledgment is a human action, recorded with the person's identity. The system never marks the emergency "resolved"; only a human does.

### 8.4 Assignment engine

Rule pipeline, configurable per tenant: filter (department, skill, on shift, available), score (workload, proximity zone, past completion time, fairness), pick, then fall back to the pool queue. The score weights are configuration, and each decision stores its inputs for audit and later tuning.

---

## 9. Data Architecture

### 9.1 Stores

| Store | Contents | Notes |
| --- | --- | --- |
| PostgreSQL (primary) | Tenants, properties, locations, employees, requests, tasks, assignments, SLAs, config, knowledge records, consent | RLS enforced; PITR; multi-AZ |
| Temporal persistence | Workflow history and timers | Separate cluster/DB |
| Redis | Live call/conversation state, rate limits, locks | Ephemeral; reconstructable |
| Object storage | Recordings, transcripts, evidence photos, documents | Per-tenant prefix and KMS key; lifecycle retention |
| Vector index (pgvector initially) | Document embeddings | Tenant-filtered; move to a dedicated engine at scale |
| Audit store | Append-only hash-chained events | Separate credentials; write-once (object lock) archive |
| Warehouse (ClickHouse/BigQuery-class) | Analytics events | PII-minimised |

### 9.2 Core schema (abridged)

```
organization(id, name, ...)
property(id, org_id, vertical_pack, timezone, config_jsonb)
location(id, property_id, parent_id, type, name, meta)     -- building/floor/room/facility tree
employee(id, property_id, dept_id, skills[], shift_id, phone_verified, status)
guest(id, property_id, display_name, room_id, valid_from, valid_to)
conversation(id, property_id, channel, started_at, consent_state, summary)
request(id, property_id, idem_key UNIQUE, category, priority, location_id,
        description, status, created_by_actor, conversation_id, deadline_at)
task(id, request_id, department_id, required_skills[], status)
assignment(id, task_id, employee_id, state, offered_at, responded_at, expires_at)
sla_policy(id, property_id, category, priority, ack_secs, exec_secs, escalation_chain_jsonb)
knowledge_record(id, property_id, kind, payload_jsonb, source_doc_id, version,
                 approved_by, human_validated, effective_from, revalidate_by)
action_log(id, property_id, actor, tool, input_jsonb, decision, result_jsonb, ts)
audit_event(id, property_id, actor, action, subject, before, after, prev_hash, hash, ts)
outbox(id, topic, payload, created_at, published_at)
```

Every tenant-owned table carries `property_id` (and `org_id` where relevant), has an RLS policy bound to a session variable set by the service identity, and is covered by automated cross-tenant leak tests in CI.

### 9.3 Tenancy model

- **Pool model (default):** shared services and database with RLS, per-tenant encryption keys for sensitive objects.
- **Cell model (scale and enterprise):** the platform is deployed as identical **cells**; each cell serves a bounded set of tenants with its own database, queues and workflows. A global control plane routes tenants to cells. This limits blast radius and enables data-residency and dedicated-stack offerings without code changes.

---

## 10. Integration Architecture

- **Adapter pattern:** `TelephonyProvider`, `SttProvider`, `TtsProvider`, `LlmProvider`, `MessagingProvider`, `PmsConnector` interfaces with per-vendor implementations and contract tests.
- **Reliability:** all outbound calls via the outbox and a dispatcher with exponential backoff and jitter, idempotency keys, dead-letter queues, and circuit breakers per provider.
- **Inbound webhooks:** signature verification, replay protection, immediate persist then process, and dedupe by provider message ID.
- **PMS connectors (later):** read-only guest and room identity first, writes only after explicit approval; connector-level sandboxes and mapping tables.
- **Public API:** versioned REST plus webhooks, OAuth2 client credentials, per-tenant rate limits.

---

## 11. Notification Architecture

| Message class | Primary | Fallback chain |
| --- | --- | --- |
| Routine assignment | WhatsApp template + dashboard | Push, then SMS |
| Urgent (P1) | WhatsApp + push | SMS, then automated voice call |
| Emergency (P0) | All channels in parallel | Repeat until human acknowledgment |
| Guest status updates | WhatsApp (if opted in) | SMS or voice read-out on next call |

Delivery receipts feed SLA logic. A message with no delivery receipt within a threshold triggers the next channel. WhatsApp templates and opt-ins are managed centrally for compliance.

---

## 12. Security Architecture

### 12.1 Layers

| Layer | Controls |
| --- | --- |
| Edge | WAF, DDoS protection, SBC with IP allow-lists, toll-fraud and call-rate limits, TLS everywhere, SRTP for media |
| Identity | OIDC IdP, MFA for admins/managers, SSO option, phone-verified staff with device binding, short-lived tokens |
| Service identity | mTLS between services (service mesh), workload identities, no shared long-lived secrets |
| Authorization | RBAC plus attribute checks (tenant, department, shift); central policy engine (OPA-style) for service and AI actions |
| Data | Encryption at rest with KMS, per-tenant keys for recordings and documents, field-level encryption for sensitive PII, tokenisation for model prompts |
| Secrets | Managed vault, automatic rotation, no secrets in config, logs or prompts |
| Audit | Hash-chained immutable log, separate account and keys, alerting on tamper or gaps |
| Supply chain | Signed images, SBOM, dependency and container scanning, pinned versions, protected CI/CD |
| Operations | Just-in-time privileged access, session recording, break-glass with approvals, support access to tenant data logged and customer-visible |

### 12.2 Threat model highlights (STRIDE-style, abridged)

| Threat | Mitigation |
| --- | --- |
| Caller impersonates guest or staff | Verification levels; staff actions only through authenticated staff channels |
| Prompt injection via speech, WhatsApp or documents | Untrusted-data handling, policy layer authority, output guards, red-team suite in CI |
| Cross-tenant data exposure | RLS, tenant binding from session, per-tenant keys, leak tests, tenant-scoped vector retrieval |
| Call/SMS toll fraud, floods and denial of wallet | SBC limits, per-tenant quotas and spend caps, anomaly alerts, circuit breakers |
| Tampered knowledge base (wrong exits) | Approval workflow, human validation flag, version history, change alerts |
| Insider misuse | Least privilege, JIT access, immutable audit, quarterly access reviews |
| Recording leak | Encryption, short retention default, access logging, signed time-limited URLs |

---

## 13. Fault Tolerance and Disaster Recovery

### 13.1 Failure modes and responses

| Failure | Detection | Response |
| --- | --- | --- |
| Primary LLM down or slow | Health checks, latency SLO breach | Fail over to secondary provider; smaller model fallback |
| STT or TTS provider down | Health checks, error rate | Switch vendor; if all fail use deterministic IVR-lite plus ticket capture |
| All AI unavailable | Orchestrator health | Deterministic flow: capture room and issue by simple prompts, create ticket, notify staff |
| Voice Gateway or region outage | SBC probes | SBC routes to secondary region; else PBX fallback routes to human reception |
| Internet outage at property | Edge agent heartbeat | PBX hunt-group falls back to reception; edge agent queues voicemail-to-ticket and syncs on recovery |
| WhatsApp outage | Delivery receipt timeouts | SMS, push, voice call per class |
| Database primary failure | Managed failover | Automatic promotion; clients retry with idempotency keys |
| Workflow engine node failure | Cluster health | Workflows resume from persisted history |
| Poison message | Retry count | Dead-letter queue with alert and replay tooling |
| Bad release or prompt regression | Canary metrics, eval gate | Automatic rollback, feature flags, tenant-level pinning |

### 13.2 Resilience patterns

Circuit breakers, bulkheads (separate pools for voice, workflow and dashboards), timeouts everywhere, retries with jitter, load shedding that protects P0 traffic first, and graceful degradation modes exposed as an explicit state machine on the admin console.

### 13.3 PBX-level fallback (critical)

The property PBX is configured so extension 9 **rings the AI first with a short ring timeout and a defined fallback destination** (reception hunt group). If the SIP trunk is down or the AI does not answer, the PBX itself routes to humans. This fallback lives on the customer's own hardware and works even if our cloud is entirely offline.

### 13.4 Backup and DR

- Postgres PITR with RPO ≤ 5 minutes; cross-region replica; tested restores monthly.
- RTO ≤ 1 hour for core platform; warm standby region for control plane, workflow and gateways.
- Object storage versioned and replicated; audit archive write-once.
- DR drills twice a year; runbooks versioned in the repository.

---

## 14. Scalability Architecture

- **Stateless horizontal scaling** for gateways, orchestrators, APIs and workers via Kubernetes HPA, with voice workers autoscaled on active-call count.
- **Capacity model:** one orchestrator worker per N concurrent calls (set by load tests); admission control rejects to human fallback before quality degrades, rather than degrading every call.
- **Data scaling:** partition large tables by property and time; read replicas for analytics; move hot knowledge retrieval to a dedicated vector engine at scale.
- **Cost control:** per-tenant metering of voice minutes, tokens and messages; model routing by task complexity; budgets and alerts.
- **Load test plan:** simulated concurrent calls (synthetic callers) at 3× expected peak per property and at platform-wide targets before each scale milestone.

---

## 15. Observability and Operations

- **Tracing:** call ID and request ID propagate through all services; one trace shows speech, LLM, tool, workflow and notification spans.
- **Voice quality telemetry:** per-turn latency breakdown, interruption counts, silence gaps, ASR confidence, mean opinion score proxies.
- **Business telemetry:** requests created, routed, accepted, SLA breaches, handover reasons.
- **Synthetic monitoring:** automated test calls every few minutes through the real trunk path per region and per pilot property.
- **Alerting and on-call:** SLO burn-rate alerts, runbooks, incident process, post-mortems, error-budget policy.
- **Support tooling:** conversation replay with transcripts and tool traces (access-controlled and logged).

---

## 16. AI Evaluation and Release Pipeline

1. **Golden set:** curated Hinglish/English recordings and scripts (clean, noisy, angry, elderly, speakerphone, multi-issue, emergency, adversarial) with expected structured outcomes.
2. **Caller simulator:** an LLM-driven synthetic caller with accent/noise augmentation places thousands of calls against the staging pipeline.
3. **Metrics:** WER, intent/slot accuracy, task success, latency percentiles, barge-in correctness, hallucination and false-completion rate, emergency recall, injection resistance, handover appropriateness.
4. **Gates in CI/CD:** a prompt, model, vendor or policy change must meet thresholds; regressions block release.
5. **Release stages:** shadow mode, then canary on one tenant or a traffic slice, then progressive rollout with automatic rollback.
6. **Production learning loop:** flagged and sampled real calls are reviewed, corrected and added to the golden set (consent permitting).

---

## 17. Deployment and Environments

| Environment | Purpose |
| --- | --- |
| Dev | Per-developer stacks with mock telephony and provider stubs |
| Staging | Production-like, real provider sandboxes, synthetic call load, eval runs |
| Pilot/Prod | Multi-AZ India region, GitOps deployments, feature flags |
| Lab | Physical PBX test rack for certification of PBX models and gateways |

Infrastructure as code (Terraform), declarative deployments (Argo CD/Flux), blue-green or canary releases, database migrations backward-compatible with one prior version, and environment parity for the voice path.

---

## 18. Key Sequence Flows

### 18.1 Housekeeping call (happy path)

1. Guest dials 9; PBX rings the AI trunk; SBC admits the call; Voice Gateway creates the session.
2. Agent greets with AI disclosure and asks how it can help.
3. Guest: "Room 305, two extra towels please." STT streams; the LLM extracts room and item; the agent reads back "Room three-zero-five, two towels, correct?"
4. Guest confirms; `create_request` goes through the policy layer, is persisted with an outbox event, and returns an ID.
5. Agent: "Done, I have raised it with housekeeping." The text is composed from the result.
6. Workflow assigns an employee; WhatsApp template delivered; employee taps Accept.
7. Employee completes with a tap; workflow notifies the guest and closes or awaits confirmation.

### 18.2 Leak emergency

1. Caller: "Water is pouring from my ceiling." Emergency Detector flags urgency in parallel.
2. Policy layer opens a P1/P0 request instantly; the emergency workflow alerts maintenance and the duty manager on multiple channels.
3. Agent keeps the caller calm, asks for room and whether electricity is near the water, and gives only pre-validated safety guidance.
4. If no human acknowledges within the interval, the workflow escalates and repeats alerts.
5. Agent says the team has been alerted; it announces arrival only after a human marks it so.

### 18.3 AI outage during a call

1. Orchestrator health check fails mid-call.
2. Voice Gateway plays a short, pre-recorded apology and either transfers to the reception line or switches to the deterministic capture flow.
3. Any captured partial data is saved as a ticket with a "needs human review" flag.

---

## 19. Architecture Decision Records (initial)

| ID | Decision | Rationale | Revisit when |
| --- | --- | --- | --- |
| ADR-1 | Deterministic policy layer between LLM and actions | Security, auditability, correctness | Never weakened |
| ADR-2 | Postgres as system of record with RLS | Mature, transactional, strong tenancy tools | Per-tenant scale demands cells |
| ADR-3 | Temporal for workflows and SLA timers | Durable timers, retries, visibility | Operational burden exceeds benefit |
| ADR-4 | Cascaded voice pipeline as default | Control, logs, vendor flexibility | Realtime models match quality and auditability |
| ADR-5 | Provider abstraction for STT/TTS/LLM/messaging | Failover, price leverage | Never |
| ADR-6 | Transactional outbox for all events | Zero silent loss | Never |
| ADR-7 | On-site gateway plus PBX-level fallback | Survives cloud and internet failure | New PBX integration options |
| ADR-8 | Cell-based scaling path | Blast radius, residency, enterprise isolation | At \~100 properties per cell |
| ADR-9 | No fine-tuning initially | Faster iteration; evals first | Sufficient consented data exists |
| ADR-10 | India-region hosting by default | Latency and data residency | New geographies |

---

## 20. Build Plan and Team

**Thin vertical slice (weeks 1–4):** one SIP line → voice agent → `create_request` → Postgres + outbox → Temporal workflow → WhatsApp to one employee → accept/complete → audit entry. Plus the first golden set and a latency dashboard.

**Then:** SLA/escalation, knowledge service, dashboards, PBX fallback and failover drills, security hardening and red-team, shadow-mode pilot.

**Suggested core team:** a telephony/voice engineer, an AI/conversation engineer, 1–2 backend/platform engineers (workflow, data, security), a frontend engineer (PWA and dashboards), and part-time DevOps/SRE and security review. A founder-led build can sequence these roles, but the voice and evaluation work should never be deferred.

---

## 21. Risks Specific to the Architecture

| Risk | Mitigation |
| --- | --- |
| Voice latency cannot reach target on Indian carriers | Region co-location, edge SBC, provider bake-off, option B/C pipelines |
| Vendor lock-in or sudden vendor change | Adapter interfaces, dual-vendor operation, contract tests |
| Temporal or event-bus operational complexity | Managed offerings, runbooks, simple topology at pilot |
| Evaluation set unrepresentative | Collect real pilot calls under consent, review weekly, expand sets continuously |
| Edge hardware support burden | Certified kits, remote management, standard images, supported-PBX matrix |
| Cost per call too high | Model routing, shorter prompts, caching, silence suppression, per-tenant budgets |

---

## 22. Open Technical Questions (resolve in Phase 0)

1. Which STT/TTS/LLM combination or realtime model best meets Hinglish quality on 8 kHz audio at the latency target?
2. What is the pilot hotel's PBX and which gateway hardware is needed?
3. Managed vs. self-hosted Temporal and event bus at pilot scale?
4. Which cloud region and provider give the best latency and compliant India residency for all vendors involved?
5. Where are recordings stored and for how long, given consent and retention policy?
6. Which messaging aggregator or direct WhatsApp Cloud API route fits cost and template needs?

---

*Next documents: API specification, detailed data model and migration plan, test and evaluation plan, security threat model and runbooks, Phase 0 voice bake-off protocol.*
