import { useCallback, useEffect, useRef, useState } from "react";
import { apiURL } from "../app/runtime";
import { usePreferences } from "../features/preferences/Preferences";

export type BackendState = "checking" | "online" | "offline";

const READYZ_TIMEOUT_MS = 3000;

export function useBackendStatus() {
  const [backendStatus, setBackendStatus] = useState<BackendState>("checking");
  const activeCheck = useRef<AbortController | null>(null);

  const checkBackend = useCallback(async () => {
    activeCheck.current?.abort();
    const controller = new AbortController();
    activeCheck.current = controller;
    setBackendStatus("checking");
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, READYZ_TIMEOUT_MS);
    try {
      const response = await fetch(apiURL("/readyz"), {
        method: "GET",
        credentials: "omit",
        signal: controller.signal,
      });
      if (!response.ok) {
        if (!controller.signal.aborted && activeCheck.current === controller) {
          setBackendStatus("offline");
        }
        return;
      }
      const data = (await response.json().catch(() => null)) as {
        status?: string;
      } | null;
      if (!controller.signal.aborted && activeCheck.current === controller) {
        setBackendStatus(data?.status === "ready" ? "online" : "offline");
      }
    } catch {
      if (
        (timedOut || !controller.signal.aborted) &&
        activeCheck.current === controller
      ) {
        setBackendStatus("offline");
      }
    } finally {
      window.clearTimeout(timer);
      if (activeCheck.current === controller) {
        activeCheck.current = null;
      }
    }
  }, []);

  useEffect(() => {
    void checkBackend();
    return () => {
      activeCheck.current?.abort();
    };
  }, [checkBackend]);

  return { backendStatus, setBackendStatus, checkBackend };
}

export function BackendStatus({
  status,
  onRetry,
}: {
  status: BackendState;
  onRetry: () => void;
}) {
  const { t } = usePreferences();
  return (
    <button
      type="button"
      className={`backend-status backend-status-${status}`}
      onClick={onRetry}
      aria-live="polite"
      title={t(`backend.${status}`)}
    >
      <span className="backend-status-dot" aria-hidden="true" />
      <span>{t(`backend.${status}`)}</span>
    </button>
  );
}
