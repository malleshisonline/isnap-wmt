import { useEffect } from "react";
import {api} from "../../../lib/axios.js"

const IDLE_LIMIT = 30 * 60 * 1000;
const PING_EVERY = 60 * 1000;
const KEY = "lastActivity"; // shared between tabs
const EVENTS = ["mousedown", "mousemove", "keydown", "scroll", "touchstart"];

export default function useIdleLogout() {
  useEffect(() => {
    let lastPing = Date.now();
    let loggingOut = false;
    localStorage.setItem(KEY, String(Date.now()));

    const isIdle = () =>
      Date.now() - Number(localStorage.getItem(KEY)) >= IDLE_LIMIT;

    const logout = async () => {
      if (loggingOut) return;
      loggingOut = true;
      // skipAuthRedirect: we redirect ourselves on the next line
      await api.post("/api/v1/auth/logout", null, { skipAuthRedirect: true }).catch(() => {});
      window.location.assign("/login");
    };

    const onActivity = () => {
      if (isIdle()) return logout(); // e.g. after the laptop slept

      const now = Date.now();
      localStorage.setItem(KEY, String(now));

      // Keep the server session alive while the user is active.
      if (now - lastPing >= PING_EVERY) {
        lastPing = now;
        // No skipAuthRedirect here on purpose: a 401 means the server ended the
        // session while the user was active, so the interceptor should send them to login.
        api.get("/api/v1/auth/me").catch(() => {});
      }
    };

    EVENTS.forEach((e) =>
      window.addEventListener(e, onActivity, { passive: true })
    );
    const timer = setInterval(() => isIdle() && logout(), 15 * 1000);

    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      clearInterval(timer);
    };
  }, []);
}