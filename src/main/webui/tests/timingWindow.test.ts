import {test, expect} from "@playwright/test";
import {
    timingWindowToApi,
    timingWindowToGui,
    utcDateTime,
    utcDateTimeParts
} from "../src/ProposalEditorView/observations/timingWindowGui";

test("UTC date and time conversion is independent of the browser timezone", () => {
    const previousTimezone = process.env.TZ;
    try {
        for (const timezone of ["UTC", "America/New_York", "Europe/London", "Pacific/Auckland"]) {
            process.env.TZ = timezone;
            expect(utcDateTime("2027-03-14", "02:30")).toBe("2027-03-14T02:30:00.000Z");
            expect(utcDateTimeParts("2027-03-14T04:30:00+02:00")).toEqual({
                date: "2027-03-14", time: "02:30:00.000"
            });
        }
    } finally {
        if (previousTimezone === undefined) delete process.env.TZ;
        else process.env.TZ = previousTimezone;
    }
});

test("new and edited windows serialize UTC ISO timestamps", () => {
    const window = timingWindowToGui({
        "@type": "proposal:TimingWindow",
        _id: 42,
        startTime: "2027-06-01T14:30:12.123456789+02:00",
        endTime: "2027-06-01T15:45:00Z",
        note: "original",
        isAvoidConstraint: false
    });
    expect(window.startDate).toBe("2027-06-01");
    expect(window.startTime).toBe("12:30:12.123");
    expect(timingWindowToApi({...window, note: "edited"}).startTime)
        .toBe("2027-06-01T14:30:12.123456789+02:00");
    expect(timingWindowToApi({...window, startDate: "2027-06-02", startTime: "02:30"}).startTime)
        .toBe("2027-06-02T02:30:00.000Z");
    expect(timingWindowToApi({
        ...window, id: 0, originalStartTime: undefined, originalEndTime: undefined,
        startDate: "2027-06-01", startTime: "12:30",
        endDate: "2027-06-02", endTime: "00:00"
    })).toMatchObject({
        _id: 0,
        startTime: "2027-06-01T12:30:00.000Z",
        endTime: "2027-06-02T00:00:00.000Z"
    });
});

test("invalid or incomplete UTC dates and times cannot be serialized", () => {
    for (const [date, time] of [
        [null, "12:00"], ["2027-02-29", "12:00"], ["2027-01-01", ""],
        ["2027-01-01", "24:00"], ["2027-01-01", "12:60"]
    ] as const) {
        expect(utcDateTime(date, time)).toBeNull();
    }
    const window = timingWindowToGui({});
    expect(() => timingWindowToApi(window)).toThrow("Timing window date and time must be valid");
});
