import { useEffect } from "react";

const BRAND = "Flowboard";

/**
 * Keep the browser tab / screen-reader page title in step with the current page (WCAG 2.4.2).
 * By default the title is "<title> – Flowboard"; pass `{ full: true }` to use it exactly as given.
 */
export function usePageTitle(title: string | null, options?: { full?: boolean }) {
  const full = options?.full ?? false;
  useEffect(() => {
    if (title) document.title = full ? title : `${title} – ${BRAND}`;
  }, [title, full]);
}

/**
 * Tell search engines whether this view may be indexed. Only the public sign-in page should be;
 * everything behind sign-in (and the style guide) is marked noindex.
 */
export function useRobots(indexable: boolean) {
  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
    }
    meta.content = indexable ? "index, follow" : "noindex, nofollow";
  }, [indexable]);
}
