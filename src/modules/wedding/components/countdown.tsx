"use client";

import { memo, useCallback, useSyncExternalStore } from "react";
import { countdown, nextWeddingMidnight } from "../wedding-date";

export const Countdown = memo(function Countdown({ date, timeZone, initialTime }: {
  date: string; timeZone: string; initialTime: number;
}) {
  const subscribe = useCallback((notify: () => void) => {
    let timer: number | undefined;
    function refresh() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const midnight = nextWeddingMidnight(timeZone, Date.now());
      notify();
      timer = window.setTimeout(refresh, Math.max(1, midnight - Date.now()));
    }

    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [timeZone]);

  const label = useSyncExternalStore(
    subscribe,
    () => countdown(date, timeZone, Date.now()),
    () => countdown(date, timeZone, initialTime),
  );
  return <span>{label}</span>;
});
