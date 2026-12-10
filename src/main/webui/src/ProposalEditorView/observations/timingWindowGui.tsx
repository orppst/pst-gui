import type {TimingWindow} from "../../generated/proposalToolSchemas.ts";

export type TimingWindowGui = {
    startDate: string | null,
    startTime: string,
    endDate: string | null,
    endTime: string,
    originalStartTime?: string,
    originalEndTime?: string,
    note: string,
    isAvoidConstraint: boolean,
    key: string,
    id: number
}

export function utcDateTimeParts(value: string | undefined): {date: string | null, time: string} {
    if (!value) return {date: null, time: ""};
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return {date: null, time: ""};
    const iso = date.toISOString();
    return {date: iso.slice(0, 10), time: iso.slice(11, 23)};
}

export function utcDateTime(date: string | null, time: string): string | null {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?$/.test(time)) {
        return null;
    }

    const value = new Date(`${date}T${time.length === 5 ? `${time}:00` : time}Z`);
    if (Number.isNaN(value.getTime()) || value.toISOString().slice(0, 10) !== date) return null;
    return value.toISOString();
}

function apiDateTime(date: string | null, time: string, original: string | undefined): string {
    const value = utcDateTime(date, time);
    if (!value) throw new Error("Timing window date and time must be valid");
    const originalParts = utcDateTimeParts(original);
    if (original && utcDateTime(originalParts.date, originalParts.time) === value) return original;
    return value;
}

export function timingWindowToGui(input: TimingWindow): TimingWindowGui {
    const start = utcDateTimeParts(input.startTime);
    const end = utcDateTimeParts(input.endTime);
    return {
        startDate: start.date,
        startTime: start.time,
        endDate: end.date,
        endTime: end.time,
        originalStartTime: input.startTime,
        originalEndTime: input.endTime,
        note: input.note ?? "",
        isAvoidConstraint: input.isAvoidConstraint ?? false,
        key: String(input._id),
        id: input._id!
    };
}

export function timingWindowToApi(input: TimingWindowGui): TimingWindow {
    return {
        "@type": "proposal:TimingWindow",
        startTime: apiDateTime(input.startDate, input.startTime, input.originalStartTime),
        endTime: apiDateTime(input.endDate, input.endTime, input.originalEndTime),
        note: input.note,
        isAvoidConstraint: input.isAvoidConstraint,
        _id: input.id
    };
}