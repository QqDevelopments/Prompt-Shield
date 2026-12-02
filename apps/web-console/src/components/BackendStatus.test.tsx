import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { PreferencesProvider } from "../features/preferences/Preferences";
import { BackendStatus, useBackendStatus } from "./BackendStatus";

function Harness() {
  const { backendStatus, checkBackend } = useBackendStatus();
  return (
    <BackendStatus
      status={backendStatus}
      onRetry={() => void checkBackend()}
    />
  );
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("BackendStatus", () => {
  it("transitions from checking to online when /readyz succeeds", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ status: "ready" }), { status: 200 }),
    );
    render(
      <PreferencesProvider>
        <Harness />
      </PreferencesProvider>,
    );
    await waitFor(() => {
      const button = screen.getByRole("button");
      expect(button.className).toContain("backend-status-online");
    });
  });

  it("transitions to offline when /readyz fails and recovers on retry", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "ready" }), { status: 200 }),
      );
    render(
      <PreferencesProvider>
        <Harness />
      </PreferencesProvider>,
    );
    await waitFor(() => {
      expect(screen.getByRole("button").className).toContain(
        "backend-status-offline",
      );
    });
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => {
      expect(screen.getByRole("button").className).toContain(
        "backend-status-online",
      );
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
