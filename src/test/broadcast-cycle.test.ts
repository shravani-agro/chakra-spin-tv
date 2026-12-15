import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatCountdown, useBroadcastCycle } from "@/hooks/use-broadcast";

describe("Broadcast cycle", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("moves from reveal to completion, a five-minute countdown, spinning, and the next result", () => {
    const { result } = renderHook(() => useBroadcastCycle(12));

    expect(result.current.phase).toBe("reveal");
    expect(result.current.resultIndex).toBe(0);

    act(() => vi.advanceTimersByTime(7_600));
    expect(result.current.phase).toBe("complete");

    act(() => vi.advanceTimersByTime(4_500));
    expect(result.current.phase).toBe("countdown");
    expect(result.current.remaining).toBe(300);

    act(() => vi.advanceTimersByTime(1_000));
    expect(result.current.remaining).toBe(299);
    expect(formatCountdown(result.current.remaining).formatted).toBe("04:59");

    act(() => vi.advanceTimersByTime(299_000));
    expect(result.current.phase).toBe("spinning");
    expect(result.current.remaining).toBe(0);

    act(() => vi.advanceTimersByTime(5_500));
    expect(result.current.phase).toBe("reveal");
    expect(result.current.resultIndex).toBe(1);
  });
});
