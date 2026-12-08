import "dotenv/config";
import Fastify from "fastify";
import { pool, withTenant } from "./db";
import { executeTool, ToolExecuteSchema } from "./policy/policyEngine";
import { transitionRequestStatus } from "./workflows/requestWorkflow";
import { queryVerifiedKnowledge } from "./services/knowledgeService";
import { processOutboxBatch } from "./workers/outboxRelay";

const app = Fastify({ logger: true });

app.addHook("onRequest", async (_req, reply) => {
  reply.header("Access-Control-Allow-Origin", "*");
  reply.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  reply.header("Access-Control-Allow-Headers", "Content-Type");
});

app.options("*", async (_req, reply) => reply.send());

app.get("/health", async () => {
  await pool.query("SELECT 1");
  return { status: "ok", service: "core" };
});

app.get("/v1/requests", async () => {
  const { rows } = await pool.query(
    `SELECT id, category, priority, location_text, description, status, created_by_actor, created_at
     FROM request
     ORDER BY created_at DESC
     LIMIT 50`
  );
  return { requests: rows };
});

app.post("/v1/tools/execute", async (req, reply) => {
  const parsed = ToolExecuteSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.status(400).send({
      error: "Invalid tool execution payload",
      issues: parsed.error.issues,
    });
  }

  const outcome = await executeTool(parsed.data);
  if (!outcome.allowed) {
    return reply.status(403).send(outcome);
  }
  return reply.send(outcome);
});

app.post("/v1/requests/:id/accept", async (req, reply) => {
  const { id } = req.params as { id: string };
  const body = (req.body || {}) as { propertyId?: string; actor?: string };
  const propertyId = body.propertyId || "22222222-2222-2222-2222-222222222222";
  const result = await transitionRequestStatus(propertyId, id, "accepted", body.actor || "staff");
  return reply.send(result);
});

app.post("/v1/requests/:id/complete", async (req, reply) => {
  const { id } = req.params as { id: string };
  const body = (req.body || {}) as { propertyId?: string; actor?: string };
  const propertyId = body.propertyId || "22222222-2222-2222-2222-222222222222";
  const result = await transitionRequestStatus(propertyId, id, "completed", body.actor || "staff");
  return reply.send(result);
});

app.post("/v1/knowledge/query", async (req, reply) => {
  const body = (req.body || {}) as { propertyId?: string; query?: string };
  const propertyId = body.propertyId || "22222222-2222-2222-2222-222222222222";
  const facts = await queryVerifiedKnowledge(propertyId, body.query || "");
  return reply.send({ facts });
});

app.post("/v1/knowledge", async (req, reply) => {
  const body = (req.body || {}) as {
    propertyId?: string;
    kind?: string;
    title?: string;
    content?: string;
    humanValidated?: boolean;
  };
  const propertyId = body.propertyId || "22222222-2222-2222-2222-222222222222";
  if (!body.title || !body.content) {
    return reply.status(400).send({ error: "title and content are required" });
  }
  const row = await withTenant(propertyId, async (client) => {
    const res = await client.query(
      `INSERT INTO knowledge_record (property_id, kind, title, content, human_validated, approved_by)
       VALUES ($1, $2, $3, $4, $5, 'manager')
       RETURNING id, kind, title, content, human_validated, version`,
      [propertyId, body.kind || "fact", body.title, body.content, Boolean(body.humanValidated)]
    );
    return res.rows[0];
  });
  return reply.send({ record: row });
});

app.get("/v1/analytics", async () => {
  const [reqStats, empCount, auditRows] = await Promise.all([
    pool.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status NOT IN ('completed','closed','cancelled'))::int AS open,
         COUNT(*) FILTER (WHERE priority = 'P0')::int AS p0,
         COUNT(*) FILTER (WHERE status IN ('completed','closed'))::int AS completed
       FROM request`
    ),
    pool.query(`SELECT COUNT(*)::int AS staff_count FROM employee WHERE status = 'available'`),
    pool.query(`SELECT id, actor, action, subject, hash, ts FROM audit_event ORDER BY ts DESC LIMIT 15`),
  ]);
  return {
    metrics: { ...reqStats.rows[0], ...empCount.rows[0] },
    audit: auditRows.rows,
  };
});

app.post("/v1/webhooks/evolution", async (req, reply) => {
  const body = (req.body || {}) as { data?: { message?: { conversation?: string } } };
  const text = body?.data?.message?.conversation?.trim() || "";
  const match = text.match(/^(ACCEPT|DONE)\s+([a-f0-9]{8})/i);
  if (match) {
    const action = match[1].toUpperCase() === "ACCEPT" ? "accepted" : "completed";
    const prefix = match[2].toLowerCase();
    const found = await pool.query<{ id: string; property_id: string }>(
      `SELECT id, property_id FROM request WHERE id::text LIKE $1 LIMIT 1`,
      [`${prefix}%`]
    );
    if (found.rows.length > 0) {
      await transitionRequestStatus(found.rows[0].property_id, found.rows[0].id, action, "whatsapp_staff");
    }
  }
  return reply.send({ received: true });
});

const port = Number(process.env.CORE_PORT || 4000);
app.listen({ port, host: "0.0.0.0" }).then(() => {
  setInterval(() => {
    processOutboxBatch().catch((err) => app.log.error(err, "Outbox relay error"));
  }, 3000);
}).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
