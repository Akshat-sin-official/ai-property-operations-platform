import { Pool, PoolClient } from "pg";

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://aiops:aiops_dev_password@localhost:5433/aiops",
});

/**
 * Execute a callback inside a transaction with PostgreSQL RLS bound to `propertyId`.
 * Ensures strict tenant isolation on every query.
 */
export async function withTenant<T>(
  propertyId: string,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.current_property_id', $1, true)", [
      propertyId,
    ]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
