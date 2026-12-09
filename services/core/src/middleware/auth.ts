import crypto from "node:crypto";
import { FastifyReply, FastifyRequest } from "fastify";

const TOKEN_SECRET = process.env.AUTH_SECRET || "dev-aiops-secret-change-in-prod";

export type UserRole = "admin" | "manager" | "reception" | "staff";

export interface AuthUser {
  id: string;
  propertyId: string;
  email: string;
  name: string;
  role: UserRole;
  department: string | null;
}

export function signToken(user: AuthUser): string {
  const payload = Buffer.from(JSON.stringify(user)).toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyToken(token: string): AuthUser | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AuthUser;
  } catch {
    return null;
  }
}

export function requireRole(allowed: UserRole[]) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) {
      return reply.status(401).send({ error: "Missing Bearer token" });
    }
    const user = verifyToken(auth.slice(7));
    if (!user) {
      return reply.status(401).send({ error: "Invalid or expired token" });
    }
    if (!allowed.includes(user.role)) {
      return reply.status(403).send({ error: `Role '${user.role}' is not permitted` });
    }
    (req as FastifyRequest & { user: AuthUser }).user = user;
  };
}
