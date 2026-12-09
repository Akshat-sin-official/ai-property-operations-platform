import crypto from "node:crypto";
import "dotenv/config";
import Fastify from "fastify";
import { pool, withTenant } from "./db";
import { executeTool, ToolExecuteSchema } from "./policy/policyEngine";
import { transitionRequestStatus } from "./workflows/requestWorkflow";
import { queryVerifiedKnowledge } from "./services/knowledgeService";
import { processOutboxBatch } from "./workers/outboxRelay";
import { requireRole, signToken, UserRole } from "./middleware/auth";

const app = Fastify({ logger: true });

app.addHook("onRequest", async (_req, reply) => {
  reply.header("Access-Control-Allow-Origin", "*");
  reply.header("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
  reply.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
});

app.options("*", async (_req, reply) => reply.send());

app.get("/health", async () => {
  await pool.query("SELECT 1");
  return { status: "ok", service: "core" };
});

app.post("/v1/auth/login", async (req, reply) => {
  const { email, password } = (req.body || {}) as { email?: string; password?: string };
  if (!email || !password) {
    return reply.status(400).send({ error: "email and password are required" });
  }
  const hash = crypto.createHash("sha256").update(password).digest("hex");
  const { rows } = await pool.query<{
    id: string;
    property_id: string;
    email: string;
    name: string;
    role: UserRole;
    department: string | null;
  }>(
    `SELECT id, property_id, email, name, role, department
     FROM app_user WHERE email = $1 AND password_hash = $2 AND active = true`,
    [email, hash]
  );
  if (rows.length === 0) {
    return reply.status(401).send({ error: "Invalid credentials" });
  }
  const u = rows[0];
  const user = {
    id: u.id,
    propertyId: u.property_id,
    email: u.email,
    name: u.name,
    role: u.role,
    department: u.department,
  };
  return reply.send({ token: signToken(user), user });
});

app.get("/v1/staff", async () => {
  const { rows } = await pool.query(
    `SELECT id, name, department, skills, phone, phone_verified, status
     FROM employee ORDER BY department, name`
  );
  return { staff: rows };
});

app.post("/v1/staff", { preHandler: requireRole(["admin", "manager"]) }, async (req, reply) => {
  const { name, department, phone, skills } = (req.body || {}) as {
    name?: string;
    department?: string;
    phone?: string;
    skills?: string[];
  };
  if (!name || !department || !phone) {
    return reply.status(400).send({ error: "name, department, and phone are required" });
  }
  const propertyId = "22222222-2222-2222-2222-222222222222";
  const row = await withTenant(propertyId, async (client) => {
    const res = await client.query(
      `INSERT INTO employee (property_id, name, department, phone, skills, phone_verified, status)
       VALUES ($1, $2, $3, $4, $5, true, 'available')
       RETURNING id, name, department, phone, skills, status`,
      [propertyId, name, department, phone, skills || []]
    );
    return res.rows[0];
  });
  return reply.send({ staff: row });
});

app.patch("/v1/staff/:id/status", async (req, reply) => {
  const { id } = req.params as { id: string };
  const { status } = (req.body || {}) as { status?: string };
  if (!status || !["available", "busy", "off_shift"].includes(status)) {
    return reply.status(400).send({ error: "Invalid status" });
  }
  const propertyId = "22222222-2222-2222-2222-222222222222";
  await withTenant(propertyId, async (client) => {
    await client.query(`UPDATE employee SET status = $1 WHERE id = $2`, [status, id]);
  });
  return reply.send({ id, status });
});

app.post("/v1/requests/:id/assign", { preHandler: requireRole(["admin", "manager", "reception"]) }, async (req, reply) => {
  const { id } = req.params as { id: string };
  const { employeeId } = (req.body || {}) as { employeeId?: string };
  if (!employeeId) return reply.status(400).send({ error: "employeeId is required" });
  const propertyId = "22222222-2222-2222-2222-222222222222";
  await withTenant(propertyId, async (client) => {
    await client.query(`UPDATE request SET status = 'assigned', updated_at = now() WHERE id = $1`, [id]);
  });
  return reply.send({ requestId: id, employeeId, status: "assigned" });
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
