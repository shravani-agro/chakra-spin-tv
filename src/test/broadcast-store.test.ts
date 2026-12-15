import { beforeEach, describe, expect, it } from "vitest";

import {
  correctPublishedResult,
  getAdminDashboard,
  getBroadcastState,
  publishOpenResult,
  saveDisplaySettings,
} from "@/lib/broadcast.functions";

describe("Broadcast store, publication, and audit logs", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("publishes an official Open Result, prevents duplicates, and records audit logs", () => {
    const initial = getBroadcastState();
    const pending = initial.sessions.find((s) => s.status === "pending");
    expect(pending).toBeDefined();

    const published = publishOpenResult({
      data: { sessionId: pending!.id, patti: "123" },
    });
    expect(published.status).toBe("published");
    expect(published.officialPatti).toBe("123");
    expect(published.officialAnk).toBe("6");

    expect(() =>
      publishOpenResult({ data: { sessionId: pending!.id, patti: "245" } }),
    ).toThrow(/already has a published result/i);

    const corrected = correctPublishedResult({
      data: { sessionId: pending!.id, patti: "245", reason: "Typo verified by supervisor" },
    });
    expect(corrected.officialPatti).toBe("245");
    expect(corrected.officialAnk).toBe("1");

    const dashboard = getAdminDashboard();
    expect(dashboard.auditLogs.length).toBeGreaterThanOrEqual(2);
    expect(dashboard.auditLogs[0]?.action).toBe("correct");
    expect(dashboard.auditLogs[0]?.previousPatti).toBe("123");
    expect(dashboard.auditLogs[0]?.newPatti).toBe("245");
    expect(dashboard.auditLogs[0]?.reason).toBe("Typo verified by supervisor");
  });

  it("rejects invalid YouTube URLs and persists logo and theme settings", () => {
    expect(() =>
      saveDisplaySettings({
        data: {
          brandName: "ROYAL ZODIAC",
          logoUrl: null,
          chakraUrl: null,
          animationSpeed: 3,
          soundEnabled: true,
          theme: "royal-crimson",
          countdownSeconds: 300,
          youtubeUrl: "https://example.com/not-youtube",
          videoEnabled: true,
          videoDurationSeconds: 60,
        },
      }),
    ).toThrow(/valid YouTube URL/i);

    const res = saveDisplaySettings({
      data: {
        brandName: "ROYAL ZODIAC",
        logoUrl: "https://example.com/logo.png",
        chakraUrl: null,
        animationSpeed: 4,
        soundEnabled: true,
        theme: "deep-burgundy",
        countdownSeconds: 300,
        youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        videoEnabled: true,
        videoDurationSeconds: 120,
      },
    });
    expect(res.success).toBe(true);

    const state = getBroadcastState();
    expect(state.settings.logoUrl).toBe("https://example.com/logo.png");
    expect(state.settings.theme).toBe("deep-burgundy");
    expect(state.settings.youtubeUrl).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  });
});
