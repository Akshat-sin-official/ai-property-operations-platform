import { z } from "zod";
import { withTenant } from "../db";
import { createRequest } from "../services/requestService";
import { transitionRequestStatus } from "../workflows/requestWorkflow";

const CreateRequestArgsSchema = z.object({
  category: z.enum([
    "housekeeping",
    "room_service",
    "maintenance",
    "security",
    "assistance",
    "reservations",
    "billing",
    "lost_and_found",
    "complaints",
    "medical_emergency",
    "other",
  ]),
  description: z.string().min(3).max(500),
  location_text: z.string().min(1).max(100),
  urgency_hint: z.enum(["P0", "P1", "P2", "P3"]).default("P2"),
});

const RequestIdSchema = z.object({
  request_id: z.string().uuid(),
});

export const ToolExecuteSchema = z.object({
  propertyId: z.string().uuid(),
  sessionId: z.string().min(1),
  actor: z.string().default("ai_agent"),
  tool: z.string().min(1),
  args: z.record(z.unknown()),
});

export type ToolExecuteInput = z.infer<typeof ToolExecuteSchema>;

const ALLOWED_TOOLS = new Set([
  "create_request",
  "get_request_status",
  "cancel_request",
  "escalate",
]);

export async function executeTool(input: ToolExecuteInput) {
  const { propertyId, sessionId, actor, tool, args } = input;

  if (!ALLOWED_TOOLS.has(tool)) {
    await logAction(propertyId, actor, tool, args, "refused", {
      reason: "Tool not permitted in Phase 1 policy",
    });
    return {
      allowed: false,
      reason: `Tool '${tool}' is not permitted by policy.`,
    };
  }

  if (tool === "create_request") {
    const parsed = CreateRequestArgsSchema.safeParse(args);
    if (!parsed.success) {
      await logAction(propertyId, actor, tool, args, "refused", {
        reason: "Schema validation failed",
        issues: parsed.error.issues,
      });
      return {
        allowed: false,
        reason: "Invalid arguments for create_request",
        issues: parsed.error.issues,
      };
    }

    const idemKey = `${sessionId}:create_request:${parsed.data.category}:${parsed.data.location_text}`;
    const result = await createRequest({
      propertyId,
      idemKey,
      category: parsed.data.category,
      priority: parsed.data.urgency_hint,
      locationText: parsed.data.location_text,
      description: parsed.data.description,
      actor,
    });

    await logAction(propertyId, actor, tool, parsed.data, "allowed", result);
    return { allowed: true, result };
  }

  if (tool === "get_request_status") {
    const parsed = RequestIdSchema.safeParse(args);
    if (!parsed.success) {
      return { allowed: false, reason: "Invalid request_id" };
    }
    const row = await withTenant(propertyId, async (client) => {
      const res = await client.query(
        `SELECT id, category, priority, location_text, status, created_at FROM request WHERE id = $1`,
        [parsed.data.request_id]
      );
      return res.rows[0] || null;
    });
    await logAction(propertyId, actor, tool, parsed.data, "allowed", row);
    return { allowed: true, result: row };
  }

  if (tool === "cancel_request") {
    const parsed = RequestIdSchema.safeParse(args);
    if (!parsed.success) {
      return { allowed: false, reason: "Invalid request_id" };
    }
    const res = await withTenant(propertyId, async (client) => {
      const updated = await client.query(
        `UPDATE request SET status = 'cancelled', updated_at = now()
         WHERE id = $1 AND status IN ('created', 'assigned')
         RETURNING id, status`,
        [parsed.data.request_id]
      );
      return updated.rows[0] || null;
    });
    await logAction(propertyId, actor, tool, parsed.data, res ? "allowed" : "refused", res);
    return res
      ? { allowed: true, result: res }
      : { allowed: false, reason: "Request cannot be cancelled once in progress" };
  }

  if (tool === "escalate") {
    const parsed = RequestIdSchema.safeParse(args);
    if (!parsed.success) {
      return { allowed: false, reason: "Invalid request_id" };
    }
    const result = await transitionRequestStatus(
      propertyId,
      parsed.data.request_id,
      "escalated",
      actor
    );
    await logAction(propertyId, actor, tool, parsed.data, "escalated", result);
    return { allowed: true, result };
  }

  return { allowed: false, reason: "Unhandled tool" };
}

async function logAction(
  propertyId: string,
  actor: string,
  tool: string,
  inputJson: unknown,
  decision: "allowed" | "refused" | "escalated",
  resultJson: unknown
) {
  await withTenant(propertyId, async (client) => {
    await client.query(
      `INSERT INTO action_log (property_id, actor, tool, input_jsonb, decision, result_jsonb)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb)`,
      [
        propertyId,
        actor,
        tool,
        JSON.stringify(inputJson),
        decision,
        JSON.stringify(resultJson),
      ]
    );
  });
}
