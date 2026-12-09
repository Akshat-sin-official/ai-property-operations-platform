-- 002_rbac_auth.sql
-- Real RBAC user accounts & sessions per property

CREATE TABLE IF NOT EXISTS app_user (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'reception', 'staff')),
    department TEXT,
    password_hash TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed real role accounts (password for all demo accounts: 'pilot123' hashed with sha256 for dev)
INSERT INTO app_user (property_id, email, name, role, department, password_hash)
VALUES
    ('22222222-2222-2222-2222-222222222222', 'admin@grandpilot.in', 'Aarav Mehta', 'admin', 'management', encode(digest('pilot123', 'sha256'), 'hex')),
    ('22222222-2222-2222-2222-222222222222', 'manager@grandpilot.in', 'Priya Nair', 'manager', 'operations', encode(digest('pilot123', 'sha256'), 'hex')),
    ('22222222-2222-2222-2222-222222222222', 'reception@grandpilot.in', 'Rohan Verma', 'reception', 'front_desk', encode(digest('pilot123', 'sha256'), 'hex')),
    ('22222222-2222-2222-2222-222222222222', 'ramesh@grandpilot.in', 'Ramesh Kumar', 'staff', 'housekeeping', encode(digest('pilot123', 'sha256'), 'hex'))
ON CONFLICT (email) DO NOTHING;
