import { useEffect, useState } from "react";

export type Route =
  | { name: "boards" }
  | { name: "board"; id: string }
  | { name: "design-system" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#\/?/, "");
  if (path === "design-system") return { name: "design-system" };
  const m = path.match(/^boards\/([^/]+)$/);
  if (m && UUID_RE.test(m[1])) return { name: "board", id: m[1] };
  // Anything else (including auth-callback hashes like #access_token=...) lands on the dashboard.
  return { name: "boards" };
}

export function navigate(path: string) {
  window.location.hash = path;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
