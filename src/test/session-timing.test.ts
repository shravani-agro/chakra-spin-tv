import { describe, expect, it } from "vitest";

import { getIndiaHourStart, getIndiaSessionDate, getSessionTiming } from "@/lib/india-time";

describe("India hourly sessions", () => {
  it("uses the Asia/Kolkata hour and date", () => {
    const value = new Date("2026-12-14T18:45:00.000Z");
    expect(getIndiaHourStart(value).toISOString()).toBe("2026-12-14T18:30:00.000Z");
    expect(getIndiaSessionDate(value)).toBe("2026-12-15");
  });

  it("shows exactly 05:00 when the final five minutes begin", () => {
    const timing = getSessionTiming("2026-12-14T12:00:00+05:30", new Date("2026-12-14T11:55:00+05:30"), 300);
    expect(timing.inFinalCountdown).toBe(true);
    expect(timing.remaining).toBe(300);
  });

  it("waits for an official result when the countdown reaches zero", () => {
    const timing = getSessionTiming("2026-12-14T12:00:00+05:30", new Date("2026-12-14T12:00:00+05:30"), 300);
    expect(timing.remaining).toBe(0);
    expect(timing.awaitingResult).toBe(true);
  });

  it("does not start the final countdown early", () => {
    const timing = getSessionTiming("2026-12-14T12:00:00+05:30", new Date("2026-12-14T11:54:59+05:30"), 300);
    expect(timing.inFinalCountdown).toBe(false);
    expect(timing.remaining).toBe(300);
  });
});
