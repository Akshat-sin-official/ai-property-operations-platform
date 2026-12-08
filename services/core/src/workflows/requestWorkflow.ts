import { withTenant } from "../db";

export async function transitionRequestStatus(
  propertyId: string,
  requestId: string,
  newStatus: "accepted" | "in_progress" | "completed" | "verified" | "closed" | "escalated",
  actor: string
): Promise<{ requestId: string; status: string }> {
  return withTenant(propertyId, async (client) => {
    const res = await client.query<{ id: string; status: string }>(
      `UPDATE request
       SET status = $1, updated_at = now()
       WHERE id = $2 AND property_id = $3
       RETURNING id, status`,
      [newStatus, requestId, propertyId]
    );

    if (res.rows.length === 0) {
      throw new Error(`Request ${requestId} not found`);
    }

    if (newStatus === "accepted" || newStatus === "completed") {
      await client.query(
        `UPDATE assignment
         SET state = $1, responded_at = COALESCE(responded_at, now())
         WHERE task_id IN (SELECT id FROM task WHERE request_id = $2)`,
        [newStatus, requestId]
      );
    }

    await client.query(
      `INSERT INTO outbox (property_id, topic, payload)
       VALUES ($1, $2, $3::jsonb)`,
      [
        propertyId,
        `Request.${newStatus}`,
        JSON.stringify({ requestId, status: newStatus, actor }),
      ]
    );

    return { requestId: res.rows[0].id, status: res.rows[0].status };
  });
}
