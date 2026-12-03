## The core idea

**Build 80% of this as ordinary, deterministic backend software, and treat the AI as a thin, untrusted front end.** The AI listens, talks, and proposes structured actions. A normal workflow engine decides, executes, tracks and escalates. That split is what makes it secure and fault tolerant, because the AI never holds authority or state.

```
Guest voice/WhatsApp → [AI layer] → structured intent → [Policy + Workflow engine] → staff / notifications
                                                              ↓
                                                  Postgres (source of truth) + audit
```

## Build order

1. **Thin vertical slice (weeks 1-4):** one phone line → voice agent → creates a ticket in Postgres → WhatsApp message to one staff member → they tap accept. This proves the riskiest parts (telephony, Hinglish quality, latency) before anything else.
2. **Workflow core:** request lifecycle, assignment, SLA timers, escalation, audit log.
3. **Property knowledge:** structured records first, documents second.
4. **Dashboards:** staff, then manager.
5. **Hardening:** fallbacks, failover, red-team, load and chaos tests.
6. **Shadow-mode pilot** at a real property.

## Platform stack (suggested)

- **Core:** Postgres with row-level security for tenant isolation, plus an outbox table for reliable events.
- **Durable workflows:** Temporal (or similar). SLA timers, escalation chains and retries survive crashes, which is exactly your fault-tolerance requirement.
- **Queue/events:** NATS, Kafka or Redis Streams.
- **Apps:** Next.js dashboards (PWA for staff) and WhatsApp Cloud API through a provider.
- **Observability:** OpenTelemetry tracing, with call IDs carried through every service.

## The AI part

**1. Telephony.** The PBX connects to an on-site SIP gateway, which connects to your cloud over a secured SIP trunk. Use a media layer like LiveKit Agents, Pipecat, FreeSWITCH or Asterisk. The PBX is the messiest part, so test your target hotel's PBX early.

**2. Voice pipeline.** Two designs to bake off:
- **Cascaded:** streaming speech-to-text → LLM → streaming text-to-speech. You get control, full logs, and the ability to swap vendors. Run every stage streaming, and keep the latency budget roughly: network ~100 ms, STT ~250 ms, LLM first token ~300 ms, TTS first audio ~200 ms.
- **Speech-to-speech realtime models:** lower latency and more natural-sounding, but weaker control, harder auditing, and uneven Hinglish and phone-audio quality. They may win on feel, so test them.

Candidates to test for Indian languages include Sarvam, Deepgram, Google, Azure, ElevenLabs and others. Vendors move fast, so decide from your own test calls, not from marketing. Use 8 kHz phone-quality recordings with noise in the test set.

**3. Conversation brain.** Use a hybrid, not one giant prompt:
- The LLM extracts intent and slots (room, issue, urgency) and talks naturally.
- An **emergency detector runs in parallel on every utterance** (keywords plus a small classifier). It bypasses the normal flow and triggers the human alert immediately.
- Natural feel comes from short replies, barge-in handling, filler phrases while tools run, and digit-by-digit read-back of room numbers.
- Bias speech recognition toward your vocabulary: hotel names, room numbers, "AC", "geyser", "housekeeping."

**4. Tools, not free actions.** Give the model a small set of schema-validated functions: `create_request`, `get_request_status`, `lookup_property_fact`, `escalate`, `handoff_to_human`.
- Every call goes through a policy check (permissions, limits, tenant).
- Use idempotency keys (call ID + intent) so retries never create duplicates.
- **Confirmation speech is generated from the tool result**, so the AI can't say "done" unless the database says so.

**5. Grounding.** Store the property as structured tables (building → floor → room → facility, with relationships), with pgvector for documents. Every fact carries a source and version. If retrieval finds nothing verified, the agent says it will check with the team and doesn't guess. Emergency routes are served only from human-validated records.

**6. Security for the AI.** Treat caller speech and uploaded documents as untrusted data. The model's permissions are enforced in code, not in the prompt. Staff actions never come through the guest voice line.

**7. Evaluation, which is your real moat.** Build this from day one:
- A **golden set** of Hinglish call recordings and scripts: easy, noisy, angry, multi-issue, emergency, and adversarial.
- An **LLM-driven caller simulator** that places thousands of test calls.
- Metrics: word error rate, task success, latency percentiles, hallucination rate, correct escalation, injection resistance.
- A release gate: no prompt, model or vendor change ships if the scores drop.

Skip fine-tuning at first. Prompt design, tool design, vocabulary biasing and evals will take you most of the way.

## Where the real difficulty is

Not the LLM. It's the PBX integration, Hinglish audio quality, staff adoption, and the evaluation harness. If you spend your first month on those, you'll know quickly whether this works.

