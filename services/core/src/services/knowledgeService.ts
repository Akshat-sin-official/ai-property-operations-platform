import { withTenant } from "../db";

export interface KnowledgeFact {
  id: string;
  kind: string;
  title: string;
  content: string;
  version: number;
  human_validated: boolean;
}

/**
 * Structured-first verified knowledge retrieval.
 * Emergency records are only returned if human_validated = true.
 */
export async function queryVerifiedKnowledge(
  propertyId: string,
  query: string
): Promise<KnowledgeFact[]> {
  return withTenant(propertyId, async (client) => {
    const { rows } = await client.query<KnowledgeFact>(
      `SELECT id, kind, title, content, version, human_validated
       FROM knowledge_record
       WHERE property_id = $1
         AND effective_from <= now()
         AND (kind <> 'emergency' OR human_validated = true)
         AND (title ILIKE $2 OR content ILIKE $2)
       ORDER BY version DESC
       LIMIT 5`,
      [propertyId, `%${query}%`]
    );
    return rows;
  });
}
