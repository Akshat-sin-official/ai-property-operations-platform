import crypto from "node:crypto";
import { withTenant } from "../db";

export interface CreateRequestParams {
  propertyId: string;
  idemKey: string;
  category: string;
  priority: "P0" | "P1" | "P2" | "P3";
  locationText: string;
  description: string;
  actor: string;
  conversationId?: string;
}

export interface CreateRequestResult {
  requestId: string;
  status: string;
  duplicate: boolean;
}

export async function createRequest(
  params: CreateRequestParams
): Promise<CreateRequestResult> {
  return withTenant(params.propertyId, async (client) => {
    const existing = await client.query<{ id: string; status: string }>(
      `SELECT id, status FROM request WHERE idem_key = $1`,
      [params.idemKey]
    );

    if (existing.rows.length > 0) {
      return {
        requestId: existing.rows[0].id,
        status: existing.rows[0].status,
        duplicate: true,
      };
    }

    const inserted = await client.query<{ id: string; status: string }>(
      `INSERT INTO request (
         property_id, idem_key, category, priority, location_text,
         description, status, created_by_actor, conversation_id
       ) VALUES ($1, $2, $3, $4, $5, $6, 'created', $7, $8)
       RETURNING id, status`,
      [
        params.propertyId,
        params.idemKey,
        params.category,
        params.priority,
        params.locationText,
        params.description,
        params.actor,
        params.conversationId ?? null,
      ]
    );

    const requestId = inserted.rows[0].id;

    // Hash-chained audit event
    const prevHashRes = await client.query<{ hash: string }>(
      `SELECT hash FROM audit_event WHERE property_id = $1 ORDER BY ts DESC LIMIT 1`,
      [params.propertyId]
    );
    const prevHash = prevHashRes.rows[0]?.hash ?? "GENESIS";
    const payloadStr = JSON.stringify({
      requestId,
      category: params.category,
      priority: params.priority,
      actor: params.actor,
    });
    const hash = crypto
      .createHash("sha256")
      .update(`${prevHash}:${payloadStr}`)
      .digest("hex");

    await client.query(
      `INSERT INTO audit_event (property_id, actor, action, subject, after_state, prev_hash, hash)
       VALUES ($1, $2, 'request.created', $3, $4::jsonb, $5, $6)`,
      [params.propertyId, params.actor, `request:${requestId}`, payloadStr, prevHash, hash]
    );

    // Transactional outbox event
    await client.query(
      `INSERT INTO outbox (property_id, topic, payload)
       VALUES ($1, 'RequestCreated', $2::jsonb)`,
      [
        params.propertyId,
        JSON.stringify({
          requestId,
          propertyId: params.propertyId,
          category: params.category,
          priority: params.priority,
          locationText: params.locationText,
          description: params.description,
        }),
      ]
    );

    return {
      requestId,
      status: inserted.rows[0].status,
      duplicate: false,
    };
  });
}
