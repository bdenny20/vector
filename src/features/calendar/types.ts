export type Certificate = {
    id: string;
    name: string;
    display_order: number;
};

export type Airport = {
    id: string;
    icao: string;
};

export type Aircraft = {
    id: string;
    tail_number: string;
    aircraft_type: string;
    display_order: number;
    certificates: Certificate | null;
    airports: Airport | null;
};

export type EventType = {
    id: string;
    code: string;
    label: string;
    color_token: string;
};

export type TimelineEvent = {
    id: string;
    aircraft_id: string;
    event_type_id: string;
    severity: "normal" | "info" | "warning" | "critical" | "grounding" | "unknown";
    status: string;
    title: string;
    origin: string | null;
    destination: string | null;
    customer_name: string | null;
    start_at: string;
    end_at: string;
    estimated_enroute_hours: number | null;
    passenger_count: number | null;
    notes: string | null;
    event_types: EventType | null;
};

export type MaintenanceSnapshot = {
    id: string;
    aircraft_id: string;
    aircraft_status: "up" | "down" | "unknown";
    risk: "normal" | "warning" | "critical" | "unknown";
    next_due_item: string | null;
    remaining_hours: number | null;
    remaining_days: number | null;
    overdue: boolean;
    limiting_metric: string | null;
    synced_at: string;
};

export type CalendarData = {
    aircraft: Aircraft[];
    events: TimelineEvent[];
    maintenance: MaintenanceSnapshot[];
};