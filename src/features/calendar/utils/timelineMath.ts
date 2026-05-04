export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

export type PositionedEventInput = {
    id: string;
    start_at: string;
    end_at: string;
};

export type TimelinePosition = {
    left: number;
    width: number;
    clippedStart: Date;
    clippedEnd: Date;
    isClippedStart: boolean;
    isClippedEnd: boolean;
};

export function getEventPosition({
                                     event,
                                     viewStart,
                                     viewEnd,
                                     pxPerHour,
                                     minWidth = 52,
                                 }: {
    event: PositionedEventInput;
    viewStart: Date;
    viewEnd: Date;
    pxPerHour: number;
    minWidth?: number;
}): TimelinePosition | null {
    const start = new Date(event.start_at);
    const end = new Date(event.end_at);

    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
        return null;
    }

    if (end <= viewStart || start >= viewEnd) {
        return null;
    }

    const clippedStartTime = Math.max(start.getTime(), viewStart.getTime());
    const clippedEndTime = Math.min(end.getTime(), viewEnd.getTime());

    const left = ((clippedStartTime - viewStart.getTime()) / HOUR_MS) * pxPerHour;
    const rawWidth = ((clippedEndTime - clippedStartTime) / HOUR_MS) * pxPerHour;

    return {
        left,
        width: Math.max(minWidth, rawWidth),
        clippedStart: new Date(clippedStartTime),
        clippedEnd: new Date(clippedEndTime),
        isClippedStart: start.getTime() < viewStart.getTime(),
        isClippedEnd: end.getTime() > viewEnd.getTime(),
    };
}

export function rangesOverlap(
    firstStart: Date,
    firstEnd: Date,
    secondStart: Date,
    secondEnd: Date
) {
    return firstStart < secondEnd && firstEnd > secondStart;
}