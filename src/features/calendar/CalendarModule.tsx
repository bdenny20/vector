import { useEffect, useMemo, useState } from "react";
import { hasSupabaseConfig } from "../../lib/supabaseClient";
import { getCalendarData } from "./queries/calendarQueries";
import { layoutAircraftEvents, getAircraftRowHeight, getEventTopForLane } from "./utils/eventLayout";
import { HOUR_MS } from "./utils/timelineMath";
import type {
    Aircraft,
    CalendarData,
    MaintenanceSnapshot,
    TimelineEvent,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
const AIRCRAFT_COL_WIDTH = 260;

type TimelineView = "day" | "72h" | "week" | "month";
type SelectedEvent = TimelineEvent | null;
type EventFilterKey = "revenue" | "maintenance" | "owner" | "positioning" | "crew";

type EventFilters = Record<EventFilterKey, boolean>;

const DEFAULT_EVENT_FILTERS: EventFilters = {
    revenue: true,
    maintenance: true,
    owner: true,
    positioning: true,
    crew: true,
};

const FILTER_EVENT_TYPE_CODES: Record<EventFilterKey, string[]> = {
    revenue: ["revenue"],
    maintenance: ["maintenance", "aog-maintenance"],
    owner: ["owner", "ferry"],
    positioning: ["positioning", "needs-position"],
    crew: ["crew", "training", "assignment"],
};

type ViewConfig = {
    label: string;
    days: number;
    basePxPerHour: number;
};

const VIEW_CONFIGS: Record<TimelineView, ViewConfig> = {
    day: {
        label: "24h",
        days: 1,
        basePxPerHour: 92,
    },
    "72h": {
        label: "72h",
        days: 3,
        basePxPerHour: 64,
    },
    week: {
        label: "Week",
        days: 8,
        basePxPerHour: 44,
    },
    month: {
        label: "Month",
        days: 36,
        basePxPerHour: 13,
    },
};

function createLocalDate(year: number, monthIndex: number, day: number) {
    return new Date(year, monthIndex, day, 0, 0, 0, 0);
}

function addDays(date: Date, days: number) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
}

function addHours(date: Date, hours: number) {
    return new Date(date.getTime() + hours * HOUR_MS);
}

function getDateRangeLabel(start: Date, endExclusive: Date) {
    const endInclusive = addDays(endExclusive, -1);

    const startText = start.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
    });

    const endText = endInclusive.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    });

    return `${startText} – ${endText}`;
}

function clampZoom(value: number) {
    return Math.min(2.5, Math.max(0.45, value));
}

export function CalendarModule() {
    const [data, setData] = useState<CalendarData>({
        aircraft: [],
        events: [],
        maintenance: [],
    });

    const [selectedEvent, setSelectedEvent] = useState<SelectedEvent>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [zoom, setZoom] = useState(1);
    const [view, setView] = useState<TimelineView>("week");
    const [anchorDate, setAnchorDate] = useState(() => createLocalDate(2026, 4, 2));
    const [eventFilters, setEventFilters] = useState<EventFilters>(DEFAULT_EVENT_FILTERS);
    const [searchQuery, setSearchQuery] = useState("");


    const viewConfig = VIEW_CONFIGS[view];

    const viewStart = useMemo(() => {
        return createLocalDate(
            anchorDate.getFullYear(),
            anchorDate.getMonth(),
            anchorDate.getDate()
        );
    }, [anchorDate]);

    const viewEnd = useMemo(() => {
        return addDays(viewStart, viewConfig.days);
    }, [viewStart, viewConfig.days]);

    const pxPerHour = viewConfig.basePxPerHour * zoom;
    const timelineWidth = viewConfig.days * 24 * pxPerHour;

    useEffect(() => {
        let active = true;

        async function loadCalendar() {
            try {
                setLoading(true);
                setError(null);

                const calendarData = await getCalendarData(viewStart, viewEnd);

                if (active) {
                    setData(calendarData);
                }
            } catch (calendarError) {
                if (active) {
                    setError(
                        calendarError instanceof Error
                            ? calendarError.message
                            : "Unable to load calendar data."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        if (hasSupabaseConfig) {
            void loadCalendar();
        } else {
            setLoading(false);
            setError("Supabase is not configured yet. Add .env.local and run the SQL files.");
        }

        return () => {
            active = false;
        };
    }, [viewStart, viewEnd]);
    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setSelectedEvent(null);
            }
        }

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, []);

    const maintenanceByAircraft = useMemo(() => {
        const map = new Map<string, MaintenanceSnapshot>();

        for (const snapshot of data.maintenance) {
            map.set(snapshot.aircraft_id, snapshot);
        }

        return map;
    }, [data.maintenance]);

    const aircraftByCertificate = useMemo(() => {
        const groups = new Map<string, Aircraft[]>();

        for (const aircraft of data.aircraft) {
            if (!shouldShowAircraft(aircraft)) {
                continue;
            }

            const certificateName = aircraft.certificates?.name ?? "Unassigned";
            const existing = groups.get(certificateName) ?? [];
            groups.set(certificateName, [...existing, aircraft]);
        }

        return Array.from(groups.entries());
    }, [data.aircraft, data.events, eventFilters, searchQuery]);

    const currentTimeMarker = useMemo(() => {
        /**
         * Prototype behavior:
         * Keep a visible "current time" marker inside the active calendar range
         * so we can test the UI against seeded 2026 data.
         *
         * Later production behavior:
         * Replace markerTime with `new Date()` and only show it when real now is visible.
         */
        const realNow = new Date();

        const markerTime = new Date(viewStart);
        markerTime.setHours(realNow.getHours(), realNow.getMinutes(), 0, 0);

        if (markerTime < viewStart || markerTime > viewEnd) {
            return null;
        }

        return {
            date: markerTime,
            left: ((markerTime.getTime() - viewStart.getTime()) / HOUR_MS) * pxPerHour,
        };
    }, [viewStart, viewEnd, pxPerHour]);

    function goToday() {
        setAnchorDate(createLocalDate(2026, 4, 2));
    }

    function goPrevious() {
        setAnchorDate((current) => addDays(current, -viewConfig.days));
    }

    function goNext() {
        setAnchorDate((current) => addDays(current, viewConfig.days));
    }

    function handleViewChange(nextView: TimelineView) {
        setView(nextView);
        setZoom(1);
    }
    function handleTimelineWheel(event: React.WheelEvent<HTMLDivElement>) {
        if (!event.ctrlKey && !event.metaKey) {
            return;
        }

        event.preventDefault();

        const zoomDirection = event.deltaY < 0 ? 0.1 : -0.1;

        setZoom((currentZoom) => {
            const nextZoom = clampZoom(currentZoom + zoomDirection);
            return Number(nextZoom.toFixed(2));
        });
    }
    function toggleEventFilter(filterKey: EventFilterKey) {
        setEventFilters((current) => ({
            ...current,
            [filterKey]: !current[filterKey],
        }));
    }

    function clearEventFilters() {
        setEventFilters({
            revenue: false,
            maintenance: false,
            owner: false,
            positioning: false,
            crew: false,
        });
    }

    function enableAllEventFilters() {
        setEventFilters(DEFAULT_EVENT_FILTERS);
    }

    function isEventVisible(event: TimelineEvent) {
        const eventCode = event.event_types?.code;

        if (!eventCode) {
            return true;
        }

        return Object.entries(FILTER_EVENT_TYPE_CODES).some(([filterKey, eventCodes]) => {
            const typedFilterKey = filterKey as EventFilterKey;

            return eventFilters[typedFilterKey] && eventCodes.includes(eventCode);
        });
    }
    function normalizeSearchValue(value: string | null | undefined) {
        return value?.toLowerCase().trim() ?? "";
    }

    function eventMatchesSearch(event: TimelineEvent, normalizedQuery: string) {
        if (!normalizedQuery) {
            return true;
        }

        const searchableValues = [
            event.title,
            event.origin,
            event.destination,
            event.customer_name,
            event.status,
            event.severity,
            event.notes,
            event.event_types?.label,
            event.event_types?.code,
        ];

        return searchableValues.some((value) =>
            normalizeSearchValue(value).includes(normalizedQuery)
        );
    }

    function aircraftMatchesSearch(aircraft: Aircraft, normalizedQuery: string) {
        if (!normalizedQuery) {
            return true;
        }

        const searchableValues = [
            aircraft.tail_number,
            aircraft.aircraft_type,
            aircraft.certificates?.name,
            aircraft.airports?.icao,
        ];

        return searchableValues.some((value) =>
            normalizeSearchValue(value).includes(normalizedQuery)
        );
    }

    function getVisibleEventsForAircraft(aircraft: Aircraft) {
        const normalizedQuery = normalizeSearchValue(searchQuery);
        const aircraftDirectMatch = aircraftMatchesSearch(aircraft, normalizedQuery);

        return data.events.filter((event) => {
            if (event.aircraft_id !== aircraft.id) {
                return false;
            }

            if (!isEventVisible(event)) {
                return false;
            }

            if (!normalizedQuery) {
                return true;
            }

            return aircraftDirectMatch || eventMatchesSearch(event, normalizedQuery);
        });
    }

    function shouldShowAircraft(aircraft: Aircraft) {
        const normalizedQuery = normalizeSearchValue(searchQuery);

        if (!normalizedQuery) {
            return true;
        }

        if (aircraftMatchesSearch(aircraft, normalizedQuery)) {
            return true;
        }

        return data.events.some(
            (event) =>
                event.aircraft_id === aircraft.id &&
                isEventVisible(event) &&
                eventMatchesSearch(event, normalizedQuery)
        );
    }
    return (
        <section className="calendar-module">
            <aside className="calendar-left-rail">
                <button className="rail-menu-button">☰</button>

                <div className="rail-section">
                    <div className="rail-label">View</div>
                    <div className="segmented-control">
                        <button
                            className={view === "day" ? "active" : ""}
                            onClick={() => handleViewChange("day")}
                        >
                            24h
                        </button>
                        <button
                            className={view === "72h" ? "active" : ""}
                            onClick={() => handleViewChange("72h")}
                        >
                            72h
                        </button>
                        <button
                            className={view === "week" ? "active" : ""}
                            onClick={() => handleViewChange("week")}
                        >
                            Week
                        </button>
                        <button
                            className={view === "month" ? "active" : ""}
                            onClick={() => handleViewChange("month")}
                        >
                            Month
                        </button>
                    </div>
                </div>

                <div className="rail-section">
                    <div className="rail-label">Zoom</div>
                    <div className="zoom-control">
                        <button
                            onClick={() => setZoom((value) => Number(clampZoom(value - 0.1).toFixed(2)))}
                            aria-label="Zoom out"
                        >
                            −
                        </button>

                        <button
                            className="zoom-reset-button"
                            onClick={() => setZoom(1)}
                            aria-label="Reset zoom"
                        >
                            {Math.round(zoom * 100)}%
                        </button>

                        <button
                            onClick={() => setZoom((value) => Number(clampZoom(value + 0.1).toFixed(2)))}
                            aria-label="Zoom in"
                        >
                            +
                        </button>
                    </div>
                    <div className="rail-hint">Ctrl/Cmd + wheel to zoom</div>
                </div>

                <div className="rail-section">
                    <div className="rail-header">
                        <div className="rail-label">Filters</div>
                        <button className="link-button" onClick={clearEventFilters}>
                            Clear all
                        </button>
                    </div>

                    <label className="filter-check revenue">
                        <input
                            type="checkbox"
                            checked={eventFilters.revenue}
                            onChange={() => toggleEventFilter("revenue")}
                        />
                        Revenue
                    </label>

                    <label className="filter-check maintenance">
                        <input
                            type="checkbox"
                            checked={eventFilters.maintenance}
                            onChange={() => toggleEventFilter("maintenance")}
                        />
                        Maintenance
                    </label>

                    <label className="filter-check owner">
                        <input
                            type="checkbox"
                            checked={eventFilters.owner}
                            onChange={() => toggleEventFilter("owner")}
                        />
                        Owner
                    </label>

                    <label className="filter-check positioning">
                        <input
                            type="checkbox"
                            checked={eventFilters.positioning}
                            onChange={() => toggleEventFilter("positioning")}
                        />
                        Positioning
                    </label>

                    <label className="filter-check crew">
                        <input
                            type="checkbox"
                            checked={eventFilters.crew}
                            onChange={() => toggleEventFilter("crew")}
                        />
                        Crew / Training
                    </label>

                    <div className="filter-actions">
                        <button onClick={enableAllEventFilters}>All on</button>
                        <button onClick={clearEventFilters}>All off</button>
                    </div>
                </div>

                <div className="rail-section">
                    <div className="rail-label">Aircraft readiness</div>
                    <div className="readiness-key">
                        <span className="dot up" /> Ready
                    </div>
                    <div className="readiness-key">
                        <span className="dot due" /> Due Soon
                    </div>
                    <div className="readiness-key">
                        <span className="dot down" /> Down / Overdue
                    </div>
                </div>

                <div className="action-card">
                    <div className="rail-section">
                        <div className="rail-label">Search</div>

                        <div className="search-box">
                            <input
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Tail, event, customer, route..."
                                aria-label="Search calendar"
                            />

                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    aria-label="Clear search"
                                >
                                    ×
                                </button>
                            )}
                        </div>

                        {searchQuery && (
                            <div className="rail-hint">
                                Filtering by: <strong>{searchQuery}</strong>
                            </div>
                        )}
                    </div>
                    <div>
                        <strong>Action queue</strong>
                        <p>14 items require attention</p>
                    </div>
                    <span>14</span>
                </div>
            </aside>

            <div className="calendar-workspace">
                <div className="calendar-toolbar">
                    <div className="toolbar-left">
                        <button onClick={goToday}>Today</button>
                        <button onClick={goPrevious}>‹</button>
                        <button onClick={goNext}>›</button>
                    </div>

                    <h1>{getDateRangeLabel(viewStart, viewEnd)}</h1>

                    <div className="toolbar-right">
                        <button>Optimize schedule</button>
                        <button>{viewConfig.label} ▾</button>
                    </div>
                </div>

                {loading && <div className="calendar-state">Loading Vector calendar…</div>}

                {error && !loading && (
                    <div className="calendar-state error">
                        <strong>Setup needed</strong>
                        <p>{error}</p>
                    </div>
                )}

                {!loading && !error && (
                    <div className="timeline-scroll" onWheel={handleTimelineWheel}>
                        <div
                            className="timeline-canvas"
                            style={{
                                width: AIRCRAFT_COL_WIDTH + timelineWidth,
                            }}
                        >
                            <div className="timeline-header">
                                <div className="aircraft-header">Aircraft</div>

                                <div
                                    className="time-header"
                                    style={{
                                        width: timelineWidth,
                                        left: AIRCRAFT_COL_WIDTH,
                                    }}
                                >
                                    {Array.from({ length: viewConfig.days }).map((_, index) => {
                                        const date = addDays(viewStart, index);

                                        return (
                                            <TimelineDayHeader
                                                key={date.toISOString()}
                                                date={date}
                                                view={view}
                                                pxPerHour={pxPerHour}
                                                stripeClass={index % 2 === 0 ? "day-stripe-even" : "day-stripe-odd"}
                                            />
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="timeline-body">
                                {currentTimeMarker !== null && (
                                    <div
                                        className="current-time-line"
                                        style={{
                                            left: AIRCRAFT_COL_WIDTH + currentTimeMarker.left,
                                        }}
                                    >
    <span>
      {currentTimeMarker.date.toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
      })}
    </span>
                                    </div>
                                )}

                                {aircraftByCertificate.map(([certificateName, aircraftList]) => (
                                    <div className="certificate-group" key={certificateName}>
                                        <div className="certificate-row">
                                            <div className="certificate-label">{certificateName}</div>
                                            <div className="certificate-line" />
                                        </div>

                                        {aircraftList.map((aircraft, aircraftIndex) => {
                                            const aircraftEvents = getVisibleEventsForAircraft(aircraft);
                                            const maintenance = maintenanceByAircraft.get(aircraft.id);

                                            const eventLayout = layoutAircraftEvents({
                                                events: aircraftEvents,
                                                viewStart,
                                                viewEnd,
                                                pxPerHour,
                                            });

                                            const rowHeight = Math.max(86, getAircraftRowHeight(eventLayout.laneCount));

                                            const rowStripeClass = aircraftIndex % 2 === 0 ? "row-stripe-even" : "row-stripe-odd";

                                            return (
                                                <div
                                                    className={`aircraft-row ${rowStripeClass}`}
                                                    key={aircraft.id}
                                                    style={{ height: rowHeight }}
                                                >
                                                    <div className="aircraft-cell" style={{ height: rowHeight }}>
                                                        <strong>{aircraft.tail_number}</strong>
                                                        <span>{aircraft.aircraft_type}</span>
                                                        <ReadinessBadge snapshot={maintenance} />
                                                    </div>

                                                    <div
                                                        className="aircraft-timeline"
                                                        style={{
                                                            width: timelineWidth,
                                                            height: rowHeight,
                                                        }}
                                                    >
                                                        {Array.from({ length: viewConfig.days }).map((_, index) => (
                                                            <div
                                                                className="grid-day"
                                                                key={index}
                                                                style={{
                                                                    left: index * 24 * pxPerHour,
                                                                    width: 24 * pxPerHour,
                                                                }}
                                                            />
                                                        ))}

                                                        {eventLayout.laidOutEvents.map((laidOutEvent) => (
                                                            <TimelineEventBlock
                                                                key={laidOutEvent.event.id}
                                                                event={laidOutEvent.event}
                                                                left={laidOutEvent.position.left}
                                                                width={laidOutEvent.position.width}
                                                                top={getEventTopForLane(laidOutEvent.lane)}
                                                                timelineWidth={timelineWidth}
                                                                selected={selectedEvent?.id === laidOutEvent.event.id}
                                                                onSelect={() => setSelectedEvent(laidOutEvent.event)}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {selectedEvent && (
                <EventInspector
                    event={selectedEvent}
                    aircraft={data.aircraft.find((item) => item.id === selectedEvent.aircraft_id)}
                    maintenance={maintenanceByAircraft.get(selectedEvent.aircraft_id)}
                    onClose={() => setSelectedEvent(null)}
                />
            )}
        </section>
    );
}
function TimelineDayHeader({
                               date,
                               view,
                               pxPerHour,
                               stripeClass,
                           }: {
    date: Date;
    view: TimelineView;
    pxPerHour: number;
    stripeClass: string;
}) {
    const dayWidth = 24 * pxPerHour;

    if (view === "day") {
        return (
            <div
                className={`day-header day-header-hourly ${stripeClass}`}
                style={{ width: dayWidth }}
            >
                <strong>
                    {date.toLocaleDateString(undefined, {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                    })}
                </strong>

                <div className="hour-header-grid">
                    {Array.from({ length: 24 }).map((_, hour) => {
                        const hourDate = addHours(date, hour);

                        return (
                            <div className="hour-header-cell" key={hour}>
                                {hourDate.toLocaleTimeString(undefined, {
                                    hour: "numeric",
                                    hour12: true,
                                })}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    if (view === "72h") {
        return (
            <div
                className={`day-header day-header-blocks ${stripeClass}`}
                style={{ width: dayWidth }}
            >
                <strong>
                    {date.toLocaleDateString(undefined, {
                        weekday: "short",
                        day: "numeric",
                    })}
                </strong>

                <div className="block-header-grid">
                    <span>12 AM</span>
                    <span>6 AM</span>
                    <span>12 PM</span>
                    <span>6 PM</span>
                </div>
            </div>
        );
    }

    return (
        <div className={`day-header ${stripeClass}`} style={{ width: dayWidth }}>
            <strong>
                {date.toLocaleDateString(undefined, {
                    weekday: "short",
                    day: "numeric",
                })}
            </strong>
            <span>12 AM</span>
            <span>12 PM</span>
        </div>
    );
}

function TimelineEventBlock({
                                event,
                                left,
                                width,
                                top,
                                timelineWidth,
                                selected,
                                onSelect,
                            }: {
    event: TimelineEvent;
    left: number;
    width: number;
    top: number;
    timelineWidth: number;
    selected: boolean;
    onSelect: () => void;
}) {
    const start = new Date(event.start_at);
    const end = new Date(event.end_at);
    const colorToken = event.event_types?.color_token ?? "other";

    return (
        <button
            className={`timeline-event ${colorToken} severity-${event.severity} ${
                selected ? "selected" : ""
            }`}
            style={{
                left,
                top,
                width: Math.min(width, timelineWidth - left),
            }}
            onClick={onSelect}
            title={event.title}
        >
            <strong>{event.title}</strong>
            <span>
        {formatTime(start)} – {formatTime(end)}
      </span>
        </button>
    );
}

function ReadinessBadge({ snapshot }: { snapshot?: MaintenanceSnapshot }) {
    if (!snapshot) {
        return <div className="readiness-badge unknown">UNKNOWN</div>;
    }

    const label = snapshot.overdue
        ? "DOWN"
        : snapshot.risk === "warning"
            ? "DUE"
            : "UP";

    const remaining =
        snapshot.remaining_hours !== null
            ? `${snapshot.remaining_hours} hrs remaining`
            : snapshot.remaining_days !== null
                ? `${snapshot.remaining_days} days remaining`
                : "No limit";

    return (
        <div className={`readiness-badge ${snapshot.risk}`}>
            <strong>{label}</strong>
            <span>{remaining}</span>
        </div>
    );
}

type EventInspectorProps = {
    event: TimelineEvent;
    aircraft?: Aircraft;
    maintenance?: MaintenanceSnapshot;
    onClose: () => void;
};

function EventInspector({
                            event,
                            aircraft,
                            maintenance,
                            onClose,
                        }: EventInspectorProps) {
    const eventType = event.event_types?.label ?? "Event";
    const colorToken = event.event_types?.color_token ?? "other";

    const readinessLabel = maintenance
        ? maintenance.overdue
            ? "DOWN"
            : maintenance.risk === "warning"
                ? "DUE SOON"
                : "UP"
        : "UNKNOWN";

    return (
        <aside className="event-inspector">
            <div className="inspector-header">
                <div>
          <span className={`inspector-type-pill ${colorToken}`}>
            {eventType}
          </span>

                    <h2>{event.title}</h2>

                    <p>
                        {aircraft?.tail_number ?? "Unknown tail"} ·{" "}
                        {aircraft?.aircraft_type ?? "Unknown type"}
                    </p>
                </div>

                <button onClick={onClose} aria-label="Close event inspector">
                    ×
                </button>
            </div>

            <div className="inspector-summary-card">
                <div>
                    <span>Route</span>
                    <strong>
                        {event.origin ?? "—"} → {event.destination ?? "—"}
                    </strong>
                </div>

                <div>
                    <span>Severity</span>
                    <strong className={`severity-text severity-${event.severity}`}>
                        {event.severity}
                    </strong>
                </div>

                <div>
                    <span>Status</span>
                    <strong>{event.status}</strong>
                </div>
            </div>

            <div className="inspector-section">
                <h3>Schedule</h3>

                <dl>
                    <div>
                        <dt>Start</dt>
                        <dd>{new Date(event.start_at).toLocaleString()}</dd>
                    </div>

                    <div>
                        <dt>End</dt>
                        <dd>{new Date(event.end_at).toLocaleString()}</dd>
                    </div>

                    <div>
                        <dt>Block</dt>
                        <dd>{getDurationLabel(event.start_at, event.end_at)}</dd>
                    </div>

                    <div>
                        <dt>Estimated enroute</dt>
                        <dd>
                            {event.estimated_enroute_hours !== null
                                ? `${event.estimated_enroute_hours} hrs`
                                : "—"}
                        </dd>
                    </div>
                </dl>
            </div>

            <div className="inspector-section">
                <h3>Trip Details</h3>

                <dl>
                    <div>
                        <dt>Customer</dt>
                        <dd>{event.customer_name ?? "—"}</dd>
                    </div>

                    <div>
                        <dt>Passengers</dt>
                        <dd>{event.passenger_count ?? "—"}</dd>
                    </div>

                    <div>
                        <dt>Aircraft</dt>
                        <dd>{aircraft?.tail_number ?? "—"}</dd>
                    </div>

                    <div>
                        <dt>Certificate</dt>
                        <dd>{aircraft?.certificates?.name ?? "—"}</dd>
                    </div>

                    <div>
                        <dt>Base</dt>
                        <dd>{aircraft?.airports?.icao ?? "Floating"}</dd>
                    </div>
                </dl>
            </div>

            <div className="inspector-section">
                <h3>Maintenance Readiness</h3>

                {maintenance ? (
                    <div className={`mx-card mx-${maintenance.risk}`}>
                        <div className="mx-card-header">
                            <strong>{readinessLabel}</strong>
                            <span>Veryon</span>
                        </div>

                        <p>{maintenance.next_due_item ?? "No due item"}</p>

                        <div className="mx-readiness-grid">
                            <div>
                                <span>Hours</span>
                                <strong>{maintenance.remaining_hours ?? "—"}</strong>
                            </div>

                            <div>
                                <span>Days</span>
                                <strong>{maintenance.remaining_days ?? "—"}</strong>
                            </div>

                            <div>
                                <span>Metric</span>
                                <strong>{maintenance.limiting_metric ?? "—"}</strong>
                            </div>
                        </div>

                        <small>
                            Synced {new Date(maintenance.synced_at).toLocaleString()}
                        </small>
                    </div>
                ) : (
                    <div className="mx-card mx-unknown">
                        <div className="mx-card-header">
                            <strong>UNKNOWN</strong>
                            <span>No snapshot</span>
                        </div>

                        <p>No maintenance readiness snapshot is available for this aircraft.</p>
                    </div>
                )}
            </div>

            {event.notes && (
                <div className="inspector-section">
                    <h3>Notes</h3>
                    <p className="inspector-notes">{event.notes}</p>
                </div>
            )}

            <div className="inspector-actions">
                <button>Edit event</button>
                <button>More actions ▾</button>
            </div>
        </aside>
    );
}

function formatTime(date: Date) {
    return date.toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
    });
}

function getDurationLabel(startAt: string, endAt: string) {
    const hours =
        (new Date(endAt).getTime() - new Date(startAt).getTime()) / HOUR_MS;

    return `${hours.toFixed(1)} hrs`;
}