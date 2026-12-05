-- 001_core_schema.sql
-- Core multi-tenant schema with Row-Level Security (RLS), Transactional Outbox, and Hash-Chained Audit Log.

CREATE TABLE IF NOT EXISTS organization (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS property (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    vertical_pack TEXT NOT NULL DEFAULT 'hotel',
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    config_jsonb JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS location (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES location(id) ON DELETE CASCADE,
    type TEXT NOT NULL, -- building, floor, room, facility
    name TEXT NOT NULL,
    meta JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS employee (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    department TEXT NOT NULL,
    skills TEXT[] NOT NULL DEFAULT '{}',
    phone TEXT NOT NULL,
    phone_verified BOOLEAN NOT NULL DEFAULT false,
    status TEXT NOT NULL DEFAULT 'available', -- available, busy, off_shift
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS guest (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    display_name TEXT,
    room_id UUID REFERENCES location(id),
    phone TEXT,
    valid_from TIMESTAMPTZ,
    valid_to TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conversation (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    channel TEXT NOT NULL, -- voice, whatsapp, web
    caller_ref TEXT,
    consent_state TEXT NOT NULL DEFAULT 'pending',
    summary TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS request (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    idem_key TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'P2', -- P0, P1, P2, P3
    location_id UUID REFERENCES location(id),
    location_text TEXT,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'created', -- created, assigned, accepted, in_progress, completed, verified, closed, cancelled, escalated
    created_by_actor TEXT NOT NULL,
    conversation_id UUID REFERENCES conversation(id),
    deadline_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS task (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    request_id UUID NOT NULL REFERENCES request(id) ON DELETE CASCADE,
    department TEXT NOT NULL,
    required_skills TEXT[] NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS assignment (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    task_id UUID NOT NULL REFERENCES task(id) ON DELETE CASCADE,
    employee_id UUID NOT NULL REFERENCES employee(id),
    state TEXT NOT NULL DEFAULT 'offered', -- offered, accepted, rejected, expired, completed
    offered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    responded_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS sla_policy (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    priority TEXT NOT NULL,
    ack_secs INTEGER NOT NULL DEFAULT 180,
    exec_secs INTEGER NOT NULL DEFAULT 900,
    escalation_chain_jsonb JSONB NOT NULL DEFAULT '[]'::jsonb,
    UNIQUE (property_id, category, priority)
);

CREATE TABLE IF NOT EXISTS knowledge_record (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    kind TEXT NOT NULL, -- fact, policy, emergency, document_chunk
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    embedding vector(1536),
    source_doc_id TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    approved_by TEXT,
    human_validated BOOLEAN NOT NULL DEFAULT false,
    effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
    revalidate_by TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS action_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    actor TEXT NOT NULL,
    tool TEXT NOT NULL,
    input_jsonb JSONB NOT NULL,
    decision TEXT NOT NULL, -- allowed, refused, escalated
    result_jsonb JSONB,
    ts TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_event (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    subject TEXT NOT NULL,
    before_state JSONB,
    after_state JSONB,
    prev_hash TEXT NOT NULL,
    hash TEXT NOT NULL,
    ts TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS outbox (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES property(id) ON DELETE CASCADE,
    topic TEXT NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at TIMESTAMPTZ
);

-- Enable Row-Level Security (RLS) on all tenant-owned tables
ALTER TABLE location ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation ENABLE ROW LEVEL SECURITY;
ALTER TABLE request ENABLE ROW LEVEL SECURITY;
ALTER TABLE task ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignment ENABLE ROW LEVEL SECURITY;
ALTER TABLE sla_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE action_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies (bypassed only by table owner / superuser when no setting is set in dev, or strictly enforced when app.current_property_id is set)
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'location', 'employee', 'guest', 'conversation', 'request',
        'task', 'assignment', 'sla_policy', 'knowledge_record',
        'action_log', 'audit_event', 'outbox'
    ]
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I;', tbl);
        EXECUTE format(
            'CREATE POLICY tenant_isolation ON %I USING (property_id = NULLIF(current_setting(''app.current_property_id'', true), '''')::uuid);',
            tbl
        );
    END LOOP;
END $$;
