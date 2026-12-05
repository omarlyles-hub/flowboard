import { useEffect } from "react";

/** Keep the browser tab / screen-reader page title in step with the current page (WCAG 2.4.2). */
export function usePageTitle(title: string | null) {
  useEffect(() => {
    if (title) document.title = `${title} – Flowboard`;
  }, [title]);
}
