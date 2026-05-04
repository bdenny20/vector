insert into organizations (id, name)
values
    ('00000000-0000-0000-0000-000000000001', 'Vector Aviation');

insert into certificates (id, organization_id, name, active, display_order)
values
    ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Red Wing Aeroplane', true, 1),
    ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'JEM Air Holdings', true, 2),
    ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'BellAir', false, 99);

insert into airports (id, icao, iata, name, city, state, timezone)
values
    ('20000000-0000-0000-0000-000000000001', 'KTTA', null, 'Raleigh Executive Jetport', 'Sanford', 'NC', 'America/New_York'),
    ('20000000-0000-0000-0000-000000000002', 'KEFY', null, 'Monroe County Airport', 'Monroeville', 'AL', 'America/Chicago'),
    ('20000000-0000-0000-0000-000000000003', 'KTEB', 'TEB', 'Teterboro Airport', 'Teterboro', 'NJ', 'America/New_York'),
    ('20000000-0000-0000-0000-000000000004', 'KLAS', 'LAS', 'Harry Reid International', 'Las Vegas', 'NV', 'America/Los_Angeles'),
    ('20000000-0000-0000-0000-000000000005', 'KSJC', 'SJC', 'San Jose International', 'San Jose', 'CA', 'America/Los_Angeles');

insert into aircraft (
    id,
    organization_id,
    certificate_id,
    base_airport_id,
    tail_number,
    aircraft_type,
    active,
    display_order
)
values
    ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'N560CB', 'Citation 560', true, 1),
    ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'N140MC', 'King Air 350', true, 2),
    ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'N190MC', 'Citation 750', true, 3),
    ('30000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', null, 'N621FP', 'Citation 560XL', true, 4),
    ('30000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', null, 'N716XJ', 'Hawker 800XP', true, 5),
    ('30000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', null, 'N717XJ', 'Citation 560XL', true, 6);

insert into event_types (id, code, label, color_token, active, display_order)
values
    ('40000000-0000-0000-0000-000000000001', 'revenue', 'Revenue', 'revenue', true, 1),
    ('40000000-0000-0000-0000-000000000002', 'maintenance', 'Maintenance', 'maintenance', true, 2),
    ('40000000-0000-0000-0000-000000000003', 'owner', 'Owner', 'owner', true, 3),
    ('40000000-0000-0000-0000-000000000004', 'positioning', 'Positioning', 'positioning', true, 4),
    ('40000000-0000-0000-0000-000000000005', 'crew', 'Crew / Training', 'crew', true, 5),
    ('40000000-0000-0000-0000-000000000006', 'aog-maintenance', 'AOG Maintenance', 'critical', true, 6);

insert into timeline_events (
    organization_id,
    aircraft_id,
    event_type_id,
    severity,
    status,
    title,
    origin,
    destination,
    customer_name,
    start_at,
    end_at,
    estimated_enroute_hours,
    passenger_count,
    notes
)
values
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000001',
        '40000000-0000-0000-0000-000000000001',
        'normal',
        'scheduled',
        'LAS → TEB',
        'KLAS',
        'KTEB',
        'Sentient Jet',
        '2026-05-03T16:00:00Z',
        '2026-05-03T20:45:00Z',
        4.75,
        6,
        'Revenue trip. Check MX remaining before accepting additional legs.'
    ),
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000001',
        '40000000-0000-0000-0000-000000000004',
        'info',
        'scheduled',
        'TEB → AGC',
        'KTEB',
        'KAGC',
        null,
        '2026-05-05T14:30:00Z',
        '2026-05-05T17:15:00Z',
        2.75,
        0,
        'Positioning leg.'
    ),
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000002',
        '40000000-0000-0000-0000-000000000001',
        'warning',
        'scheduled',
        'TTA → OPF',
        'KTTA',
        'KOPF',
        'Magellan Jets',
        '2026-05-04T13:00:00Z',
        '2026-05-04T17:10:00Z',
        4.1,
        5,
        'Low MX margin after trip.'
    ),
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000003',
        '40000000-0000-0000-0000-000000000002',
        'warning',
        'scheduled',
        '96-Month Inspection',
        'KTTA',
        null,
        null,
        '2026-05-02T12:00:00Z',
        '2026-05-06T22:00:00Z',
        null,
        null,
        'Long maintenance block crossing multiple days.'
    ),
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000004',
        '40000000-0000-0000-0000-000000000006',
        'critical',
        'in-progress',
        'Landing Gear Overhaul',
        'KSJC',
        null,
        null,
        '2026-04-30T14:00:00Z',
        '2026-05-04T23:00:00Z',
        null,
        null,
        'Aircraft down. Overdue inspection.'
    ),
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000005',
        '40000000-0000-0000-0000-000000000003',
        'normal',
        'scheduled',
        'Owner Hold',
        'KRDU',
        'KFXE',
        null,
        '2026-05-03T18:00:00Z',
        '2026-05-03T23:00:00Z',
        3.2,
        2,
        'Owner movement.'
    ),
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000006',
        '40000000-0000-0000-0000-000000000005',
        'info',
        'scheduled',
        'Crew Training',
        'KCLT',
        null,
        null,
        '2026-05-05T15:00:00Z',
        '2026-05-05T19:00:00Z',
        null,
        null,
        'Training block.'
    );

insert into maintenance_snapshots (
    organization_id,
    aircraft_id,
    aircraft_status,
    risk,
    next_due_item,
    remaining_hours,
    remaining_days,
    overdue,
    limiting_metric,
    synced_at
)
values
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000001',
        'up',
        'normal',
        '100 hr Inspection',
        7.2,
        12,
        false,
        'hours',
        now()
    ),
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000002',
        'up',
        'warning',
        'Phase Inspection',
        3.1,
        5,
        false,
        'hours',
        now()
    ),
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000003',
        'up',
        'normal',
        'Doc Review',
        12.4,
        24,
        false,
        'hours',
        now()
    ),
    (
        '00000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000004',
        'down',
        'critical',
        'Overdue Inspection',
        -1.5,
        -1,
        true,
        'hours',
        now()
    );