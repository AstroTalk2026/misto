/** 返回层级注册单测：验证优先级、同优先级后进先出与消费后移除。 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { closeTopBackLayer, registerBackLayer } from "./backNavigation";

const cleanups: Array<() => void> = [];

function addLayer(priority: number, close: () => void) {
  cleanups.push(registerBackLayer(priority, close));
}

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

describe("back layer registry", () => {
  it("closes the highest-priority layer first", () => {
    const low = vi.fn();
    const high = vi.fn();
    addLayer(10, low);
    addLayer(100, high);

    expect(closeTopBackLayer()).toBe(true);
    expect(high).toHaveBeenCalledTimes(1);
    expect(low).not.toHaveBeenCalled();
  });

  it("lets the later registration win when priorities tie", () => {
    const first = vi.fn();
    const second = vi.fn();
    addLayer(100, first);
    addLayer(100, second);

    expect(closeTopBackLayer()).toBe(true);
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });

  it("returns false when no layer is open", () => {
    expect(closeTopBackLayer()).toBe(false);
  });

  it("removes a layer once it has been consumed", () => {
    const close = vi.fn();
    addLayer(100, close);

    expect(closeTopBackLayer()).toBe(true);
    expect(closeTopBackLayer()).toBe(false);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("removes a layer on cleanup", () => {
    const close = vi.fn();
    addLayer(100, close);
    cleanups.pop()!();

    expect(closeTopBackLayer()).toBe(false);
    expect(close).not.toHaveBeenCalled();
  });
});
