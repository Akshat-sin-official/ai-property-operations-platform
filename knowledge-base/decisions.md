# Decision Log

Every significant technical, product, or tooling decision is logged here with its rationale.

---

## DEC-001: Use Self-Hosted Evolution Go for WhatsApp Integration (Phase 0 / Vertical Slice)
- **Date:** 2026-12-09
- **Decision:** Implement an `EvolutionGoMessagingAdapter` behind the `MessagingProvider` interface instead of integrating Meta WhatsApp Cloud API directly right now.
- **Reason:** The user already has Evolution Go hosted and ready. This removes Meta BSP/template approval delays from the critical path while preserving swap-ability for production via the adapter pattern (SAD Section 10, ADR-5).

## DEC-002: Terminate Calls from Normal Phone Dialers (No On-Site PBX Yet)
- **Date:** 2026-12-09
- **Decision:** For Phase 0 and the thin vertical slice, inbound calls will come from standard mobile/PSTN phone dialers rather than an on-site hotel PBX.
- **Reason:** Allows immediate testing of real 8 kHz mobile-carrier audio, Hinglish STT/TTS, latency, and barge-in without waiting for physical hotel PBX hardware or on-site gateway certification.

## DEC-003: Use Docker Compose for Local Infrastructure
- **Date:** 2026-12-09
- **Decision:** Run PostgreSQL 16+ (`pgvector`), Redis, Temporal, and NATS JetStream via Docker Compose for local development.
- **Reason:** System audit showed `docker` is installed while `psql`, `redis-cli`, and `temporal` are not installed natively. Docker Compose gives reproducible, isolated local infrastructure with zero host pollution.

## DEC-004: Polyglot Monorepo Layout (pnpm + Python)
- **Date:** 2026-12-09
- **Decision:** Use a pnpm workspace (`apps/web`, `services/core`, `packages/shared`) alongside a Python service (`services/voice-ai` with `pyproject.toml`).
- **Reason:** Matches SAD Section 5.2 (TypeScript for services/apps, Python for AI/voice/evals) while keeping shared contracts, infra, and knowledge base in one repository.

## DEC-005: Map Redis Host Port to 6380
- **Date:** 2026-12-09
- **Decision:** Expose `aiops-redis` on host port `6380` (`6380:6379`) instead of `6379`.
- **Reason:** Host port `6379` is already allocated on the machine (likely by Evolution Go or another local service). Using `6380` avoids port conflicts without touching existing services.

## DEC-006: Use Sarvam AI for Phase 0 STT/TTS
- **Date:** 2026-12-09
- **Decision:** Wire `SarvamVoiceAdapter` (`saarika:v2` STT and `bulbul:v1` TTS) behind `services/voice-ai` for Phase 0 Hinglish/Hindi/English voice testing.
- **Reason:** User selected Sarvam for initial Indian-language voice quality testing; remains swappable behind the voice adapter layer.
