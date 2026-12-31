import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Loading from "./Loading";

const MAX_WAIT_MS = 10_000; // then show the page anyway, with its own loading and error messages

// Requests of the page on screen that have no data yet. Refreshing data that is already shown doesn't count.
const FIRST_LOAD = { type: "active", predicate: (query) => query.state.status === "pending" };

// Covers a newly opened page with a spinner until all its data has arrived, so nobody sees it half filled.
// The page is already there underneath: that is what starts its requests. New pages need no extra code.
export default function PageLoader({ children, className = "" }) {
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const loadingCount = useIsFetching(FIRST_LOAD);
  const [readyPath, setReadyPath] = useState(null);
  const waiting = readyPath !== pathname;

  useEffect(() => {
    if (!waiting) return;
    // Checked a moment later, because one answer can start the next request
    const timer = setTimeout(() => {
      if (queryClient.isFetching(FIRST_LOAD) === 0) setReadyPath(pathname);
    });
    return () => clearTimeout(timer);
  }, [waiting, pathname, loadingCount, queryClient]);

  useEffect(() => {
    const timer = setTimeout(() => setReadyPath(pathname), MAX_WAIT_MS);
    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <div className="relative min-h-0 flex-1">
      {/* inert: what is covered can't be clicked, reached with Tab or read aloud */}
      <main inert={waiting} className={className}>{children}</main>
      {waiting && (
        <div className="absolute inset-0 z-10 grid min-h-60 place-items-center bg-page"><Loading /></div>
      )}
    </div>
  );
}
