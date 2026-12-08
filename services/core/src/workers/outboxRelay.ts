import { pool, withTenant } from "../db";
import { EvolutionGoMessagingAdapter } from "../adapters/messaging";

const messaging = new EvolutionGoMessagingAdapter();

/**
 * Polls the transactional outbox for unpublished RequestCreated events,
 * assigns an available staff member in the matching department, and
 * dispatches a WhatsApp notification via Evolution Go.
 */
export async function processOutboxBatch(limit = 10): Promise<number> {
  const { rows } = await pool.query<{
    id: string;
    property_id: string;
    topic: string;
    payload: {
      requestId: string;
      category: string;
      priority: string;
      locationText: string;
      description: string;
    };
  }>(
    `SELECT id, property_id, topic, payload
     FROM outbox
     WHERE published_at IS NULL
     ORDER BY created_at ASC
     LIMIT $1`,
    [limit]
  );

  for (const event of rows) {
    if (event.topic === "RequestCreated") {
      await handleRequestCreated(event.property_id, event.payload);
    }

    await pool.query(`UPDATE outbox SET published_at = now() WHERE id = $1`, [
      event.id,
    ]);
  }

  return rows.length;
}

async function handleRequestCreated(
  propertyId: string,
  payload: {
    requestId: string;
    category: string;
    priority: string;
    locationText: string;
    description: string;
  }
) {
  await withTenant(propertyId, async (client) => {
    const taskRes = await client.query<{ id: string }>(
      `INSERT INTO task (property_id, request_id, department, status)
       VALUES ($1, $2, $3, 'pending')
       RETURNING id`,
      [propertyId, payload.requestId, payload.category]
    );
    const taskId = taskRes.rows[0].id;

    const empRes = await client.query<{ id: string; name: string; phone: string }>(
      `SELECT id, name, phone FROM employee
       WHERE property_id = $1 AND status = 'available'
       ORDER BY (department = $2) DESC, created_at ASC
       LIMIT 1`,
      [propertyId, payload.category]
    );

    if (empRes.rows.length === 0) {
      return;
    }

    const emp = empRes.rows[0];
    await client.query(
      `INSERT INTO assignment (property_id, task_id, employee_id, state, expires_at)
       VALUES ($1, $2, $3, 'offered', now() + interval '3 minutes')`,
      [propertyId, taskId, emp.id]
    );

    await client.query(
      `UPDATE request SET status = 'assigned', updated_at = now() WHERE id = $1`,
      [payload.requestId]
    );

    const msg = `[${payload.priority}] New ${payload.category} request at ${payload.locationText}: ${payload.description}. Reply ACCEPT ${payload.requestId.slice(0, 8)} to claim.`;
    try {
      await messaging.sendText({ to: emp.phone, text: msg });
    } catch (err) {
      console.error("Failed to send WhatsApp via Evolution Go:", err);
    }
  });
}
