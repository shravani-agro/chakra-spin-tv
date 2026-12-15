import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ResultReveal } from "@/components/broadcast/ResultReveal";

describe("Open result reveal", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("reveals 1, 12, 123, the Ank, and the combined 123-6 result in order", () => {
    render(<ResultReveal patti="123" ank="6" />);

    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Revealing Patti 1");

    act(() => vi.advanceTimersByTime(900));
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Revealing Patti 12");

    act(() => vi.advanceTimersByTime(900));
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Revealing Patti 123");

    act(() => vi.advanceTimersByTime(1100));
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Revealing Ank 6");

    act(() => vi.advanceTimersByTime(1200));
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Open result 123-6");

    act(() => vi.advanceTimersByTime(3500));
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Open result 123-6");
  });
  it("keeps a completed result visible until the next broadcast reveal starts", () => {
    const { rerender } = render(<ResultReveal patti="123" ank="6" active={false} />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Open result 123-6");
    rerender(<ResultReveal patti="245" ank="1" active />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Revealing Patti 2");
    act(() => vi.advanceTimersByTime(4100));
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Open result 245-1");
  });
});
