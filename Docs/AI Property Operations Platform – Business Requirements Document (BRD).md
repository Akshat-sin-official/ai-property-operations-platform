# AI Property Operations Platform — Business Requirements Document (BRD)

**Version:** 1.0 | **Date:** 9 December 2026 | **Initial market:** India | **Initial vertical:** Hotels (single-property pilot) | **Classification:** Confidential

---

## 1. Executive Summary

The platform is an AI-native operations layer between the people who need help in a property (guests, residents, patients' attendants, hostellers) and the people who deliver it (reception, housekeeping, maintenance, security, vendors). A person dials a short internal extension (for example, 9), speaks naturally in Hindi, English or a mix, and an AI agent understands the request, answers general questions from a verified property knowledge base, creates structured tasks, assigns them to the right staff, tracks acceptance, execution and completion, and escalates when humans do not respond.

The business outcome is not "calls answered by AI." It is **requests reliably resolved**, with fewer missed requests, faster response, lower reception load, and full accountability.

This BRD defines the business requirements for a platform built from day one for **large-scale multi-tenant expansion, fault tolerance, security, and a natural, human-feeling conversational experience.**

### 1.1 Honest positioning

Voice AI receptionists, hotel task-dispatch tools and apartment management apps each exist. The combination of a natural-language voice agent on the existing room extension, wired into a closed-loop workforce engine (assign, accept, execute, verify, escalate), is less common. The defensible advantage is therefore **execution**: Indian-language voice quality, low-friction PBX integration, fast property onboarding, staff adoption, and trustworthiness. This document is written to protect those four things.

---

## 2. Business Context and Problem

### 2.1 Current state

- Guests and residents call reception for everything: food orders, towels, a broken window, directions, billing questions, emergencies.
- During peak hours calls queue or go unanswered; urgent issues wait behind trivial ones.
- Requests are relayed verbally or via ad hoc WhatsApp messages and are frequently lost.
- Staff receive fragmented instructions; nobody can prove who was told what, when.
- Managers have no live view of open, overdue or repeated issues.

### 2.2 Business pain

| Pain | Consequence |
| --- | --- |
| Reception saturation at peak | Guest dissatisfaction, abandoned calls |
| No triage by urgency | Safety and damage risk (leaks, electrical, medical) |
| No closed loop | Lost requests, repeat complaints, bad reviews |
| No audit trail | No accountability, disputes unresolved |
| Dependence on specific people | Quality collapses on shift changes and absences |

### 2.3 Opportunity

A single point of contact that triages, executes permitted actions, coordinates the workforce and verifies completion, while leaving humans in control of anything risky.

---

## 3. Vision, Objectives and Success Metrics

**Vision:** One intelligent point of contact for every person in a property, connected to every operational department.

### 3.1 Business objectives

| ID | Objective |
| --- | --- |
| BO-1 | Answer every inbound request immediately, with no queueing, at any concurrency level |
| BO-2 | Convert requests into tracked, owned tasks with zero silent loss |
| BO-3 | Reduce receptionist coordination workload measurably |
| BO-4 | Improve time-to-acknowledge and time-to-resolve |
| BO-5 | Give management real-time, trustworthy operational visibility |
| BO-6 | Achieve a conversational experience that guests describe as natural, not as a bot |
| BO-7 | Operate as a secure, multi-tenant platform that scales to hundreds of properties without re-architecture |
| BO-8 | Remain operational through telephony, AI-provider and infrastructure failures |

### 3.2 Key metrics (targets to validate in pilot, not promises)

| Metric | Initial pilot target |
| --- | --- |
| Call answer rate | 100% answered within 2 rings or 3 seconds |
| Request understood and created correctly (clear, supported requests) | ≥ 95% |
| Correct department routing | ≥ 90% |
| Silent loss of accepted requests | 0 |
| Operational notification delivery | ≥ 95% |
| Privileged AI actions audit-logged | 100% |
| Emergency (P0) human acknowledgment monitored and escalated | 100% |
| Human handover rate | Tracked; target trend downward |
| Guest-perceived naturalness score (post-call survey) | Baseline in pilot; improve monthly |
| Cost per resolved request vs. human-handled baseline | Must be favourable at target volume |

The headline commercial metric is **resolved requests per month and SLA compliance**, not call volume.

---

## 4. Scope

### 4.1 In scope (Phase 1 pilot: single hotel)

1. Voice agent on existing hotel extension via PBX/SIP integration
2. WhatsApp guest channel and web guest interface
3. Property knowledge base (structured records plus approved documents)
4. Request classification, priority, duplicate detection, multi-issue handling
5. Task creation, employee matching, accept/reject, status lifecycle
6. Employee dashboard and employee WhatsApp interface
7. SLA tracking and escalation
8. Completion evidence and verification
9. Manager dashboard and basic analytics
10. Human takeover, audit logging, configurable AI permissions

### 4.2 Out of scope for Phase 1

- Multi-hotel enterprise admin UI (architecture must support it; UI deferred)
- Full reservation or PMS replacement
- Autonomous refunds or financial transactions
- Smart-lock, IoT, predictive maintenance, building-management integration
- Automated evacuation control
- Fully autonomous medical or emergency response
- Hospitals (regulatory and life-safety scope handled as a later vertical)

### 4.3 Vertical sequencing

Hotels (50 to 300 rooms) first, then large gated apartment communities, then hostels and campuses, then hospital reception (separate compliance workstream). Vertical differences are handled through configuration (Section 7.9), not forks.

---

## 5. Stakeholders and Users

| Role | Needs |
| --- | --- |
| Guest / resident | Fast, natural help with zero learning curve; honest status updates |
| Receptionist | Fewer repetitive calls; visibility into AI conversations; easy takeover |
| Department employee | Clear, concise assignments; one-tap accept and complete; works on low-end phones |
| Department manager | Workload view, reassignment, escalation handling |
| Property administrator | Configuration, permissions, knowledge base, audit |
| Property owner / GM | Outcome analytics, cost savings, brand protection |
| Platform operator (us) | Tenant management, observability, support, billing |
| Regulators / auditors | Privacy, consent, retention, telecom compliance |

---

## 6. High-Level Solution Overview

Three distinct products, kept as separate modules and sold as one:

1. **AI Reception:** conversational access across voice, WhatsApp and web.
2. **AI Operations Engine:** understanding, decisions, permitted execution, workforce orchestration, SLA and escalation.
3. **Property Intelligence:** a structured, versioned, verified digital model of the property.

### 6.1 Request lifecycle

Received, Understood, Validated and prioritized, Task created, Assigned, Accepted, In progress, Completed, Verified, Closed. Side states: Rejected, Expired, Blocked, Escalated, Cancelled, Reopened. Every transition records actor, time, authorization and result. **Assigned never means done.**

### 6.2 Priority model (configurable per tenant)

| Priority | Example | Handling |
| --- | --- | --- |
| P0 Critical | Fire, medical emergency, personal danger | Emergency protocol, human alert, monitored acknowledgment |
| P1 Urgent | Major leak, electrical fault, security concern | Immediate staff and manager escalation |
| P2 Normal | AC not cooling, room service | Standard SLA |
| P3 Low | Extra towels, scheduled requests | Scheduled queue |

---

## 7. Business Requirements

Requirements are labelled **M** (must), **S** (should), **C** (could). Phase 1 covers all M items.

### 7.1 Conversational Voice and Messaging (AI Reception)

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-CV-01 | Answer inbound calls from existing extensions without IVR menus; open-ended natural-language dialogue | M |
| BR-CV-02 | Support Hindi, English and code-mixed Hinglish in the same call; further Indian languages in later phases | M |
| BR-CV-03 | Handle unlimited practical concurrency per tenant via elastic scaling; no busy signals | M |
| BR-CV-04 | Maintain context across turns; resolve references ("that one", "the same room") | M |
| BR-CV-05 | Ask at most one short clarifying question at a time, only when needed | M |
| BR-CV-06 | Detect multiple requests in one call and handle each separately | M |
| BR-CV-07 | Identify caller and room from extension, caller ID, booking or session; confirm when uncertain | M |
| BR-CV-08 | Seamless transfer to a human with a full summary so the guest never repeats themselves | M |
| BR-CV-09 | WhatsApp guest channel via the official Business Platform, with status notifications | M |
| BR-CV-10 | Web guest interface via authenticated session or QR code | S |
| BR-CV-11 | Always disclose that the caller is speaking to an AI assistant at the start of the call, in a warm, brief manner | M |
| BR-CV-12 | Callback or SMS/WhatsApp fallback when the AI cannot complete a request | S |

### 7.2 Natural-Language Experience Requirements

Naturalness is a core product differentiator and is specified as measurable requirements, not a vague aspiration.

| ID | Requirement | Target |
| --- | --- | --- |
| BR-NL-01 | Response latency (end of user speech to first audio) | p50 ≤ 800 ms, p95 ≤ 1.5 s |
| BR-NL-02 | Barge-in: user can interrupt the agent at any time; agent stops within 300 ms and adapts | M |
| BR-NL-03 | Turn-taking: no talking over the user; tolerant of pauses, "umm", and background chatter | M |
| BR-NL-04 | Backchannel acknowledgments ("sure", "okay, one moment") during lookups so silence never exceeds \~1.5 s | M |
| BR-NL-05 | Short, spoken-style responses; no reading of lists longer than three items; no written-style phrasing | M |
| BR-NL-06 | Voice that is natural, consistent, regionally appropriate, with correct Indian pronunciation of names, room numbers and local terms | M |
| BR-NL-07 | Language and register matching: reply in the language the caller uses; mirror formality (aap vs. tum handled safely, default respectful) | M |
| BR-NL-08 | Robust to Indian accents, telephone-quality audio (8 kHz), noisy rooms, and speakerphone | M |
| BR-NL-09 | Handle number, spelling and room-number confirmation reliably (digit-by-digit read-back for critical values) | M |
| BR-NL-10 | Graceful repair: when it mishears, it recovers conversationally, not with "I did not understand, please repeat" loops | M |
| BR-NL-11 | Empathy calibration: tone shifts for distress, urgency or anger; no jokes or filler during emergencies | M |
| BR-NL-12 | Never invent confirmations: it states only what has actually happened ("I have raised the request", not "it is done") | M |
| BR-NL-13 | Word error rate on a representative Hinglish test set, and task-success rate, measured continuously and gated before release | M |
| BR-NL-14 | Continuous evaluation: weekly human review of sampled calls plus automated regression suites of recorded scenarios | M |

**Design principle:** the agent speaks like a calm, competent front-desk professional. It is brief, confirms what matters, and never over-talks.

### 7.3 Property Intelligence

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-PI-01 | Structured hierarchy: Organization, Property, Building, Floor, Room, Facility/Equipment, with relationships and operational rules | M |
| BR-PI-02 | Ingest PDFs, spreadsheets, text, floor-plan images and manual entry; assisted extraction with human review | M |
| BR-PI-03 | Every fact traceable to a source document and version; unverified facts never presented as certain | M |
| BR-PI-04 | Versioning, approval workflow, effective dates and rollback | M |
| BR-PI-05 | Answer from structured records first, approved documents second; refuse or hand over when no verified answer exists | M |
| BR-PI-06 | Emergency navigation and safety information active only after explicit human validation and periodic re-validation | M |
| BR-PI-07 | Real-time facility status (for example, lift out of service) with expiry | S |
| BR-PI-08 | Onboarding toolkit: templates, bulk import, guided setup; target onboarding of a standard hotel within days, not weeks | M |
| BR-PI-09 | Per-tenant knowledge isolation; no cross-tenant learning from private data without contract | M |

### 7.4 Request Intelligence

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-RI-01 | Classify into configurable categories (housekeeping, room service, maintenance, security, assistance, reservations, billing, lost and found, complaints, medical/emergency, other) | M |
| BR-RI-02 | Assign priority from policy plus context, with managers able to override | M |
| BR-RI-03 | Duplicate and repeat-request detection across channels and time | M |
| BR-RI-04 | Structured request record: ID, tenant, property, guest, room, category, description, priority, department, skills, timestamps, deadline, status, assignee, conversation reference, attachments, audit history | M |
| BR-RI-05 | Idempotent creation: retries must never create duplicate tasks | M |
| BR-RI-06 | Emergency keyword and semantic detection that bypasses normal flow and triggers P0 protocol without waiting for details | M |
| BR-RI-07 | Confidence thresholds: low-confidence classification routes to human triage rather than guessing | M |

### 7.5 Workforce Orchestration

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-WO-01 | Employee profiles: skills, department, shift, availability, workload, permissions, language | M |
| BR-WO-02 | Auto-assignment using department, skills, availability, workload, shift, priority and proximity; rules configurable | M |
| BR-WO-03 | Accept, reject (with optional reason), expire, reassign outcomes for every assignment | M |
| BR-WO-04 | Full status lifecycle with complete transition history | M |
| BR-WO-05 | Configurable SLAs by category and priority, calendar and shift aware | M |
| BR-WO-06 | Escalation chain: re-notify, manager, reassign, reception and management; separate emergency chain | M |
| BR-WO-07 | Completion evidence (photo, note, guest confirmation) and verification by guest, supervisor or policy | M |
| BR-WO-08 | Multiple assignees per task; contractors and external vendors supported | S |
| BR-WO-09 | Staff interface must work on low-end Android phones and low bandwidth, in local languages | M |
| BR-WO-10 | Fairness and wellbeing guardrails: workload balancing, no overnight pings outside shift unless P0 | S |

### 7.6 Autonomous Operations (Controlled Autonomy)

**Principle:** the AI has operational autonomy, never unrestricted authority.

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-AO-01 | Tool-based execution only through explicitly registered, schema-validated tools | M |
| BR-AO-02 | Per-action permission policy: allowed roles, conditions, value limits, approval rules, time windows | M |
| BR-AO-03 | Out-of-policy actions are refused, escalated or sent for approval, never silently executed | M |
| BR-AO-04 | High-impact actions (refunds, room changes, financial adjustments, safety decisions) require explicit human authorization | M |
| BR-AO-05 | Every action logged with actor, input, decision, authorization, result and timestamp | M |
| BR-AO-06 | The AI may report only verified system state; confirmation messages are generated from execution results, not from model intent | M |
| BR-AO-07 | Kill switch: administrators can pause autonomy per tenant, per action type, or globally | M |
| BR-AO-08 | Dry-run and shadow mode: the AI proposes actions while humans execute, for safe pilot onboarding | M |

### 7.7 Employee Applications

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-EA-01 | Web dashboard with personal and department queues, task detail, accept/reject, status, blockers, evidence upload | M |
| BR-EA-02 | WhatsApp interface using approved templates for assignment, accept/reject, status, escalation | M |
| BR-EA-03 | Verified employee identity before acceptance or updates (phone verification, PIN or device binding) | M |
| BR-EA-04 | Quick-reply buttons and minimal typing; supports voice notes as an optional input | S |
| BR-EA-05 | Offline-tolerant behaviour with queued updates and clear sync state | S |

### 7.8 Management Dashboard and Analytics

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-MD-01 | Live view: active, pending, overdue, critical, completed; department workload; employee availability | M |
| BR-MD-02 | Conversation monitor with live listen/read and one-click takeover | M |
| BR-MD-03 | Analytics: acknowledgment time, resolution time, SLA compliance, reassignment, reopen rate, satisfaction, trends, cost per resolved request | M |
| BR-MD-04 | Administration: employees, departments, services, SLAs, permissions, AI settings, knowledge base | M |
| BR-MD-05 | Incident and audit reports exportable for owners and regulators | S |
| BR-MD-06 | Quality review console: flagged calls, low-confidence cases, correction workflow that feeds evaluation sets | M |

### 7.9 Industry Configuration and Extensibility

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-IC-01 | No hotel-specific logic in the core; vertical behaviour defined through configuration packs (location model, roles, service catalogue, SLAs, identity model, integrations) | M |
| BR-IC-02 | Hotel pack in Phase 1; apartment, hostel, hospital packs later via configuration plus integrations | M |
| BR-IC-03 | Integration framework with documented adapters for PMS, society management software, payment, inventory, access control | S |
| BR-IC-04 | Public API and webhooks for tenants and partners | S |

### 7.10 Integrations

Phase 1: telephony/PBX (SIP trunk or gateway), WhatsApp Business Platform, speech-to-text, text-to-speech, LLM provider(s), notifications, email. Later: PMS, booking engines, payments, inventory, smart locks, IoT, BMS. All integrations require secure authentication, retries with backoff, idempotency, circuit breakers and failure monitoring.

---

## 8. Security Requirements

Security is a first-class requirement because the platform handles voice recordings, personal data, room-level location, and can trigger real-world actions.

### 8.1 Security principles

1. **Zero trust:** authenticate and authorize every request between every component.
2. **Least privilege:** humans, services and the AI each get the minimum permission needed.
3. **Defence in depth:** no single control failure exposes data or causes an unauthorized action.
4. **Assume the model can be manipulated:** the AI is an untrusted component whose outputs are validated by deterministic code.
5. **Secure by default and auditable by design.**

### 8.2 Requirements

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-SE-01 | Strict tenant isolation at data, compute, storage, cache, vector index and log levels; tenant ID enforced in every query via row-level security or equivalent, with automated cross-tenant leak tests | M |
| BR-SE-02 | Role-based and attribute-based access control; separate roles for platform staff, administrators, managers, employees | M |
| BR-SE-03 | Strong authentication: MFA for administrators and managers; SSO option; employee phone-verified identity | M |
| BR-SE-04 | Encryption in transit (TLS 1.2+ minimum, 1.3 preferred, SRTP/TLS for voice) and at rest; per-tenant keys where feasible; managed key rotation | M |
| BR-SE-05 | Secrets in a managed vault; no credentials in code, logs or prompts | M |
| BR-SE-06 | **Prompt-injection and social-engineering defence:** callers and documents are untrusted input; the AI cannot exceed its tool permissions regardless of what is said; instructions inside caller speech, uploaded documents or messages never override system policy | M |
| BR-SE-07 | **Caller authentication for sensitive actions:** identity-sensitive information (bills, reservation details, other guests) requires verification; the AI never reveals one guest's data to another or confirms who is in a room | M |
| BR-SE-08 | Output validation: all tool calls pass deterministic schema, policy and limit checks before execution | M |
| BR-SE-09 | PII minimization and redaction in logs, analytics and model prompts; avoid sending unnecessary personal data to third-party AI providers | M |
| BR-SE-10 | Configurable retention and deletion for recordings, transcripts and personal data; legal hold support | M |
| BR-SE-11 | Immutable, tamper-evident audit logs for privileged actions, with separate access control | M |
| BR-SE-12 | Rate limiting, abuse detection, toll-fraud and call-flood protection on telephony, anti-spam on WhatsApp | M |
| BR-SE-13 | Secure SDLC: code review, dependency and container scanning, SAST/DAST, signed builds, SBOM | M |
| BR-SE-14 | Regular third-party penetration testing, with an AI-specific red-team exercise (jailbreak, injection, data exfiltration) before pilot and before each major release | M |
| BR-SE-15 | Vendor security review for every sub-processor (telephony, speech, LLM, WhatsApp, cloud); contractual no-training-on-customer-data terms where available | M |
| BR-SE-16 | Security monitoring, alerting, incident-response plan, breach-notification workflow, regular drills | M |
| BR-SE-17 | Data residency: customer data stored and processed in India by default, with documented exceptions | M |
| BR-SE-18 | Target alignment with ISO 27001 and SOC 2 controls from the start; certification roadmap within 12 to 18 months | S |

### 8.3 AI-specific threats to be addressed explicitly

| Threat | Required control |
| --- | --- |
| Caller tries to trick the AI into free services, refunds or other guests' info | Policy engine, verification, limits, human approval |
| Malicious text in uploaded documents or WhatsApp messages | Treat as data only; strip and isolate instructions |
| Voice spoofing or impersonation of staff or management | Staff actions only via authenticated staff channels, never via the guest voice line |
| Hallucinated property or emergency facts | Retrieval from validated records only; refuse when unverified |
| Data leakage across tenants through shared model context | No shared context across tenants; tenant-scoped retrieval |
| Excessive AI cost or denial of wallet through call floods | Per-tenant quotas, anomaly detection, circuit breakers |

---

## 9. Privacy and Regulatory Compliance

The following must be reviewed by qualified legal counsel before production deployment. This BRD records business obligations, not legal advice.

- **India's Digital Personal Data Protection Act, 2023 and its Rules:** lawful basis and notice, consent management, purpose limitation, data minimization, retention limits, data-principal rights (access, correction, erasure, grievance), breach notification, and obligations for processing children's data.
- **Call recording and AI disclosure:** clear disclosure that the call is with an AI and may be recorded, with a configurable consent and opt-out flow; recording off by default where consent cannot be assured.
- **Telecom regulation:** review of applicable DoT/TRAI requirements for hosted telephony, SIP trunking and voice AI deployment.
- **WhatsApp Business Platform policies:** opt-in, approved templates, conversation windows, and anti-spam rules.
- **Sector rules (later verticals):** hospitals involve health-data and clinical-safety obligations and require a dedicated compliance plan.
- **Employee data and monitoring:** staff must be informed about task tracking and performance analytics; local labour considerations reviewed.
- **Fire and safety norms:** emergency guidance must align with the property's approved fire safety plan; the platform is an aid, not a replacement for mandated systems.

Privacy by design requirements: consent records, per-purpose data tagging, a self-service export and deletion workflow, and a data-processing register.

---

## 10. Scalability and Fault Tolerance

### 10.1 Scalability requirements

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-SC-01 | Horizontally scalable, stateless services; tenant onboarding requires configuration, not deployment | M |
| BR-SC-02 | Design targets: 1,000+ properties, 10,000+ concurrent calls platform-wide, with per-tenant burst capacity; validated by load tests | M |
| BR-SC-03 | Event-driven architecture with durable queues between ingestion, understanding, execution and notification | M |
| BR-SC-04 | Independent scaling of voice media, AI inference, workflow engine and dashboards | M |
| BR-SC-05 | Multi-tenant with a path to dedicated tenant cells (isolated stacks) for large enterprise customers | S |
| BR-SC-06 | Cost observability per tenant, per call and per request; automatic model-tier routing to control inference cost | M |
| BR-SC-07 | Region-ready design for future geographies and data residency rules | S |

### 10.2 Fault-tolerance requirements

| ID | Requirement | Pri |
| --- | --- | --- |
| BR-FT-01 | **Zero silent loss:** a request accepted from a guest is persisted durably before the guest is told it was recorded | M |
| BR-FT-02 | No single point of failure; multi-zone deployment with automatic failover | M |
| BR-FT-03 | Target availability of 99.9% for core platform (99.95% as the scaling goal), with published, measured SLOs | M |
| BR-FT-04 | **AI-provider redundancy:** multiple speech and LLM providers with automatic failover and health-based routing; degraded modes defined for each | M |
| BR-FT-05 | **Telephony fallback:** if the AI is unreachable, calls automatically route to the human reception line, a voicemail-to-ticket capture, or a simplified deterministic voice flow; never a dead line | M |
| BR-FT-06 | WhatsApp failure fallback to SMS, voice call or dashboard alert for critical notifications | M |
| BR-FT-07 | Idempotency keys, outbox pattern, retries with exponential backoff and dead-letter queues for all integrations | M |
| BR-FT-08 | Circuit breakers, bulkheads and graceful degradation so one failing component does not cascade | M |
| BR-FT-09 | Workflow state is durable and resumable; interrupted tasks and escalations recover automatically after outages | M |
| BR-FT-10 | On-premise edge agent option for properties with unstable internet: local call survivability and queueing of requests until connectivity returns | S |
| BR-FT-11 | Backups with tested restores; RPO ≤ 5 minutes and RTO ≤ 1 hour for core data; disaster recovery drills at least twice a year | M |
| BR-FT-12 | Chaos and failure-injection testing (provider outage, network partition, database failover) before pilot and before major releases | M |
| BR-FT-13 | Full observability: metrics, distributed tracing, structured logs, synthetic call monitoring, on-call rotation and alert runbooks | M |
| BR-FT-14 | Emergency escalation uses redundant channels (push, WhatsApp, SMS, voice call) and requires acknowledgment, repeating until someone acknowledges | M |

### 10.3 Degradation ladder

1. Normal: full natural-language agent.
2. Primary AI provider fails: automatic switch to the secondary provider.
3. All AI reasoning unavailable: a lightweight deterministic flow captures the room and issue, then creates a ticket and notifies staff.
4. Platform unreachable: call routes to the human reception line, with the property's local fallback.
5. Always: no dead ends, and a durable record or human handover for every call.

---

## 11. Architecture Principles (Business-Level)

Detailed technical design follows in a separate Solution Architecture Document. The business requires these principles:

- **Separation of reasoning and execution:** the AI proposes; a deterministic policy and workflow engine decides and executes.
- **System of record is the database, not the model:** conversation claims must reflect recorded state.
- **Modular services:** voice gateway, conversation orchestrator, knowledge service, request service, workflow/SLA engine, notification service, integration layer, analytics, administration, identity and audit.
- **Provider abstraction:** speech, LLM, telephony and messaging providers are swappable behind interfaces to avoid lock-in and enable failover.
- **Event sourcing for critical workflows** to enable replay, audit and recovery.
- **Configuration over code** for verticals, SLAs, permissions and assignment rules.
- **Evaluation-driven AI development:** every prompt, model or provider change passes automated regression and voice-quality gates before release.

---

## 12. Data Requirements

Core entities: Organization, Property, Building, Floor, Room, Facility, Department, Employee, Role, Shift, Guest/Resident, Reservation, Conversation, Message, Call recording, Service, Request, Task, Assignment, SLA policy, Escalation, Knowledge document, Knowledge version, Workflow, Action log, Integration, Audit event, Consent record.

- All property-owned records are tenant-scoped.
- Recordings and transcripts have independent retention settings and encryption.
- Knowledge versions are immutable once approved; changes create new versions.
- Analytics derive from event streams with PII minimization.
- Training or tuning on customer data requires explicit contractual consent and anonymization.

---

## 13. AI Governance and Safety

| Area | Requirement |
| --- | --- |
| Grounding | Answers only from verified records; "I will check with the team" is preferred to guessing |
| Honesty | The AI never claims completion, acknowledgment or emergency handling unless system state confirms it |
| Emergency conduct | Detect, alert humans immediately, keep the caller calm, give only pre-validated instructions, never diagnose or make medical decisions |
| Handover | Triggered by caller request, anger, low confidence, repeated misunderstanding, policy limits or emergencies |
| Bias and fairness | Accent, dialect and language equality tested; no degraded service by language or speech pattern |
| Monitoring | Sampled human review, automated scoring, drift detection, incident post-mortems |
| Change management | Versioned prompts, models and policies with staged rollouts, canary and instant rollback |
| Transparency | AI disclosure on every call; audit explanation for every action |

---

## 14. Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Hinglish voice quality below expectation | Core value lost | Test early on real PBX audio; multi-vendor ASR/TTS bake-off; domain tuning; strict quality gates |
| PBX heterogeneity (analog, digital, proprietary) | Slow, costly onboarding | Standard SIP gateway kit; supported-PBX matrix; installer playbook; edge agent |
| Staff do not adopt the apps | Closed loop breaks | WhatsApp-first simplicity, manager accountability metrics, onboarding and incentives |
| Poor or missing property data | Wrong answers, slow onboarding | Assisted ingestion, templates, verification workflow, refuse when unverified |
| Emergency mishandling | Safety and legal liability, brand loss | Human-in-the-loop protocols, monitored acknowledgment, conservative scope, legal review, insurance |
| Price sensitivity of Indian hotels | Weak adoption | Target mid and large properties first; outcome-based pricing; strict unit-cost control |
| AI provider outage or policy change | Service disruption | Multi-provider design, degraded modes, contracts |
| Security incident or data leak | Existential trust loss | Controls in Section 8, red teaming, audits, insurance |
| Competition from PMS and society-app incumbents | Market squeeze | Speed, vertical depth, integrations, partnerships |
| Regulatory change on recording or AI | Rework | Consent-configurable design, counsel review, privacy by design |
| Scope creep across verticals | Delay | Strict phase gates; hotels first |

---

## 15. Commercial Considerations

- **Pricing models to evaluate:** per-room per-month subscription, per-resolved-request, or tiered platform fee plus usage; onboarding fee for setup and telephony kit.
- **Unit economics must be modelled before pilot ends:** voice minutes, speech and LLM costs, WhatsApp conversation fees, telephony, hosting, support, onboarding labour versus the receptionist-hours saved and incidents avoided.
- **Value proof:** each pilot captures baseline data (peak call volume, abandonment, missed tasks, resolution time) before go-live to produce a defensible ROI case.
- **Channel:** direct to mid and large hotels, then hotel groups and system integrators; partnerships with PBX and telecom installers.

---

## 16. Delivery Plan and Phasing

| Phase | Focus | Exit criteria |
| --- | --- | --- |
| 0. Validation (4 to 6 weeks) | Pilot partner, baseline measurement, Hinglish voice bake-off on real PBX audio, vendor selection, legal review | Voice quality meets gate; pilot property signed |
| 1. Foundation | Multi-tenant core, identity, audit, knowledge service, request and workflow engine, WhatsApp, dashboards | Internal end-to-end flows pass; security baseline met |
| 2. Voice and pilot readiness | Voice agent, PBX integration, fallbacks, red team, chaos tests, onboarding toolkit | Acceptance criteria and failure drills passed; shadow mode clean |
| 3. Controlled pilot | Single property, limited channels, human oversight, daily review | Pilot targets met for agreed period |
| 4. Full property rollout | All channels and departments, optimization | KPIs and unit economics validated |
| 5. Scale-out | Second and third properties, onboarding automation, second vertical pack | Onboarding time and per-property support cost within targets |

Suggested sequencing inside the pilot: **shadow mode (AI proposes, humans act), then supervised autonomy for low-risk actions, then broader autonomy** as measured accuracy justifies it.

---

## 17. Acceptance Criteria (Phase 3 Pilot Readiness)

1. Callers can speak naturally in Hindi, English or Hinglish and complete requests without menus.
2. Concurrent call load tests pass at the agreed multiple of the property's peak.
3. Latency and naturalness targets (Section 7.2) are met on real PBX audio.
4. Every accepted request has a durable, unique record before confirmation.
5. Routing, assignment, acceptance, expiry, escalation and verification flows work end to end.
6. AI answers use only verified knowledge; unverified queries are handed over.
7. Unauthorized and out-of-policy actions are blocked, including under adversarial testing.
8. Prompt-injection and social-engineering red-team findings are resolved.
9. Cross-tenant isolation tests pass.
10. Failure drills pass: provider outage, telephony outage, database failover, WhatsApp outage, with no silent loss and no dead-end calls.
11. Human takeover works at any moment, with context transfer.
12. P0 emergency flow validated with property management, with monitored acknowledgment and repeated escalation.
13. 100% of privileged actions appear in the audit trail.
14. Legal and privacy review completed, with consent and retention policies configured.

---

## 18. Assumptions, Dependencies and Open Questions

**Assumptions**

- The pilot property provides PBX access, a Wi-Fi/mobile data environment for staff, and an authorized contact for emergency procedures.
- Staff have WhatsApp-capable smartphones.
- Premium Indian-language speech and LLM services meet the latency and quality targets.

**Dependencies**

- Telephony provider or SIP gateway; WhatsApp Business Platform approval; cloud region in India; legal counsel; pilot partner commitment.

**Open questions (to resolve in Phase 0)**

1. Which PBX model and vendor does the pilot hotel use, and is SIP available?
2. Does the hotel use a PMS that must be integrated for guest identification?
3. Will recordings be stored, and what is the consent mechanism?
4. What are the property's actual peak call volumes and abandonment rates?
5. Who owns emergency procedure sign-off at the pilot property?
6. What is the target price point and acceptable payback period?
7. What is the preferred hosting model (public cloud only, or hybrid with an edge agent)?

---

## 19. Glossary

**BRD:** Business Requirements Document. **PBX:** private branch exchange. **SIP:** Session Initiation Protocol. **ASR/STT:** speech-to-text. **TTS:** text-to-speech. **SLA:** service-level agreement. **SLO:** service-level objective. **RPO/RTO:** recovery point and recovery time objectives. **PMS:** property management system. **Barge-in:** user interrupting the agent while it speaks. **Shadow mode:** AI proposes actions that humans execute, used to validate behaviour safely. **Tenant:** a customer organization whose data is isolated from all others.

---

*This document defines business requirements. Technical architecture, detailed API specifications, data schemas and test plans will be produced as companion documents.*
