import type { TimelineEvent } from "../types";
import { getEventPosition, rangesOverlap, type TimelinePosition } from "./timelineMath";

export type LaidOutTimelineEvent = {
    event: TimelineEvent;
    lane: number;
    position: TimelinePosition;
};

export type AircraftEventLayout = {
    laidOutEvents: LaidOutTimelineEvent[];
    laneCount: number;
};

export function layoutAircraftEvents({
                                         events,
                                         viewStart,
                                         viewEnd,
                                         pxPerHour,
                                     }: {
    events: TimelineEvent[];
    viewStart: Date;
    viewEnd: Date;
    pxPerHour: number;
}): AircraftEventLayout {
    const visibleEvents = events
        .map((event) => {
            const position = getEventPosition({
                event,
                viewStart,
                viewEnd,
                pxPerHour,
            });

            if (!position) {
                return null;
            }

            return {
                event,
                position,
            };
        })
        .filter((item): item is { event: TimelineEvent; position: TimelinePosition } =>
            Boolean(item)
        )
        .sort((a, b) => {
            const startDiff =
                new Date(a.event.start_at).getTime() - new Date(b.event.start_at).getTime();

            if (startDiff !== 0) {
                return startDiff;
            }

            return new Date(a.event.end_at).getTime() - new Date(b.event.end_at).getTime();
        });

    const lanes: LaidOutTimelineEvent[][] = [];
    const laidOutEvents: LaidOutTimelineEvent[] = [];

    for (const item of visibleEvents) {
        const start = new Date(item.event.start_at);
        const end = new Date(item.event.end_at);

        let assignedLane = -1;

        for (let laneIndex = 0; laneIndex < lanes.length; laneIndex += 1) {
            const laneEvents = lanes[laneIndex];

            const conflictsWithLane = laneEvents.some((laidOutEvent) => {
                const existingStart = new Date(laidOutEvent.event.start_at);
                const existingEnd = new Date(laidOutEvent.event.end_at);

                return rangesOverlap(start, end, existingStart, existingEnd);
            });

            if (!conflictsWithLane) {
                assignedLane = laneIndex;
                break;
            }
        }

        if (assignedLane === -1) {
            assignedLane = lanes.length;
            lanes.push([]);
        }

        const laidOutEvent: LaidOutTimelineEvent = {
            event: item.event,
            lane: assignedLane,
            position: item.position,
        };

        lanes[assignedLane].push(laidOutEvent);
        laidOutEvents.push(laidOutEvent);
    }

    return {
        laidOutEvents,
        laneCount: Math.max(1, lanes.length),
    };
}

export function getAircraftRowHeight(laneCount: number) {
    const topPadding = 12;
    const bottomPadding = 12;
    const eventHeight = 42;
    const laneGap = 6;

    return topPadding + bottomPadding + laneCount * eventHeight + (laneCount - 1) * laneGap;
}

export function getEventTopForLane(lane: number) {
    const topPadding = 12;
    const eventHeight = 42;
    const laneGap = 6;

    return topPadding + lane * (eventHeight + laneGap);
}