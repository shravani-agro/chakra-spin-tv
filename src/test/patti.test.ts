import { describe, expect, it } from "vitest";

import {
  ANK_GROUPS,
  PATTI_BY_ANK,
  PATTI_LIST,
  calculateAnk,
  getAnkForPatti,
  getYouTubeEmbedUrl,
  getYouTubeVideoId,
  isValidPatti,
  validatePattiCatalog,
} from "@/lib/patti";

describe("Official Patti catalogue", () => {
  it("contains exactly 10 Ank groups with 22 Patti each and 220 unique Patti", () => {
    const validation = validatePattiCatalog();
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);
    expect(validation.totalPatti).toBe(220);
    expect(ANK_GROUPS).toHaveLength(10);
    for (const ank of ANK_GROUPS) {
      expect(PATTI_BY_ANK[ank]).toHaveLength(22);
    }
    expect(PATTI_LIST).toHaveLength(220);
    expect(new Set(PATTI_LIST).size).toBe(220);
  });

  it("passes acceptance tests 1-4 for 123-6, 245-1, 777-1, and 000-0", () => {
    expect(calculateAnk("123")).toBe("6");
    expect(getAnkForPatti("123")).toBe("6");
    expect(calculateAnk("245")).toBe("1");
    expect(getAnkForPatti("245")).toBe("1");
    expect(calculateAnk("777")).toBe("1");
    expect(getAnkForPatti("777")).toBe("1");
    expect(calculateAnk("000")).toBe("0");
    expect(getAnkForPatti("000")).toBe("0");
  });

  it("includes zero-ending official Patti like 100 and 290 and rejects invalid Patti", () => {
    expect(isValidPatti("100")).toBe(true);
    expect(calculateAnk("100")).toBe("1");
    expect(isValidPatti("290")).toBe(true);
    expect(calculateAnk("290")).toBe("1");
    expect(isValidPatti("321")).toBe(false);
    expect(isValidPatti("001")).toBe(false);
    expect(isValidPatti("123")).toBe(true);
  });
});

describe("YouTube configuration", () => {
  it("accepts watch, short and embed URLs without executing embeds", () => {
    expect(getYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(getYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(getYouTubeEmbedUrl("https://www.youtube.com/embed/dQw4w9WgXcQ")).toContain(
      "youtube-nocookie.com/embed/dQw4w9WgXcQ",
    );
  });

  it("rejects non-YouTube URLs", () => {
    expect(getYouTubeVideoId("https://example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
  });
});
