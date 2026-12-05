-- Seed data for Phase 0/1 Pilot Hotel
INSERT INTO organization (id, name)
VALUES ('11111111-1111-1111-1111-111111111111', 'Pilot Hospitality Group')
ON CONFLICT (id) DO NOTHING;

INSERT INTO property (id, org_id, name, vertical_pack, timezone)
VALUES (
    '22222222-2222-2222-2222-222222222222',
    '11111111-1111-1111-1111-111111111111',
    'Grand Pilot Hotel',
    'hotel',
    'Asia/Kolkata'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO employee (id, property_id, name, department, skills, phone, phone_verified, status)
VALUES
    ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222222', 'Ramesh Kumar', 'housekeeping', ARRAY['towels','cleaning'], '919999999901', true, 'available'),
    ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222222', 'Suresh Sharma', 'maintenance', ARRAY['ac','plumbing','electrical'], '919999999902', true, 'available'),
    ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222222', 'Vikram Singh', 'security', ARRAY['emergency','patrol'], '919999999903', true, 'available')
ON CONFLICT (id) DO NOTHING;
