import { supabase } from "../../../lib/supabaseClient";
import type { Aircraft, CalendarData, MaintenanceSnapshot, TimelineEvent } from "../types";

const ORGANIZATION_ID = "00000000-0000-0000-0000-000000000001";

export async function getCalendarData(viewStart: Date, viewEnd: Date): Promise<CalendarData> {
    if (!supabase) {
        throw new Error("Supabase is not configured. Add your .env.local values first.");
    }

    const [aircraftResult, eventsResult, maintenanceResult] = await Promise.all([
        supabase
            .from("aircraft")
            .select(`
        id,
        tail_number,
        aircraft_type,
        display_order,
        certificates (
          id,
          name,
          display_order
        ),
        airports (
          id,
          icao
        )
      `)
            .eq("organization_id", ORGANIZATION_ID)
            .eq("active", true)
            .order("display_order", { ascending: true }),

        supabase
            .from("timeline_events")
            .select(`
        id,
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
        notes,
        event_types (
          id,
          code,
          label,
          color_token
        )
      `)
            .eq("organization_id", ORGANIZATION_ID)
            .lt("start_at", viewEnd.toISOString())
            .gt("end_at", viewStart.toISOString())
            .order("start_at", { ascending: true }),

        supabase
            .from("maintenance_snapshots")
            .select(`
        id,
        aircraft_id,
        aircraft_status,
        risk,
        next_due_item,
        remaining_hours,
        remaining_days,
        overdue,
        limiting_metric,
        synced_at
      `)
            .eq("organization_id", ORGANIZATION_ID)
            .order("synced_at", { ascending: false }),
    ]);

    if (aircraftResult.error) throw aircraftResult.error;
    if (eventsResult.error) throw eventsResult.error;
    if (maintenanceResult.error) throw maintenanceResult.error;

    return {
        aircraft: aircraftResult.data as Aircraft[],
        events: eventsResult.data as TimelineEvent[],
        maintenance: keepLatestMaintenanceSnapshot(
            maintenanceResult.data as MaintenanceSnapshot[]
        ),
    };
}

function keepLatestMaintenanceSnapshot(
    snapshots: MaintenanceSnapshot[]
): MaintenanceSnapshot[] {
    const latestByAircraft = new Map<string, MaintenanceSnapshot>();

    for (const snapshot of snapshots) {
        if (!latestByAircraft.has(snapshot.aircraft_id)) {
            latestByAircraft.set(snapshot.aircraft_id, snapshot);
        }
    }

    return Array.from(latestByAircraft.values());
}