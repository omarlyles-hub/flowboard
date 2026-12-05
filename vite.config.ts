import { defineConfig, loadEnv } from "vite";
import type { HtmlTagDescriptor, Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Adds everything that needs the site's real address, from VITE_SITE_URL: the canonical link,
 * og:url, the social image URLs, the JSON-LD url, sitemap.xml and the Sitemap line in robots.txt.
 * With no VITE_SITE_URL nothing absolute is emitted (no guessing). Also warms up the connection to
 * the Supabase server so the first sign-in check starts sooner.
 */
function seo(rawSiteUrl: string | undefined, rawSupabaseUrl: string | undefined): Plugin {
  let siteUrl: string | undefined;
  if (rawSiteUrl) {
    try {
      const u = new URL(rawSiteUrl);
      if (u.protocol === "http:" || u.protocol === "https:") siteUrl = u.href.replace(/\/+$/, "");
    } catch {
      /* handled below */
    }
    if (!siteUrl) console.warn(`[seo] Ignoring VITE_SITE_URL "${rawSiteUrl}": it must be a full http(s) URL.`);
  }

  let supabaseOrigin: string | undefined;
  try {
    if (rawSupabaseUrl) supabaseOrigin = new URL(rawSupabaseUrl).origin;
  } catch {
    /* ignore */
  }

  return {
    name: "flowboard-seo",
    transformIndexHtml(html) {
      const tags: HtmlTagDescriptor[] = [];
      if (supabaseOrigin) {
        tags.push({ tag: "link", attrs: { rel: "preconnect", href: supabaseOrigin, crossorigin: "" }, injectTo: "head" });
      }

      let out = html;
      if (siteUrl) {
        const page = `${siteUrl}/`;
        const image = `${siteUrl}/og-image.png`;
        const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: "meta", attrs, injectTo: "head" });
        tags.push(
          { tag: "link", attrs: { rel: "canonical", href: page }, injectTo: "head" },
          meta({ property: "og:url", content: page }),
          meta({ property: "og:image", content: image }),
          meta({ property: "og:image:width", content: "1200" }),
          meta({ property: "og:image:height", content: "630" }),
          meta({
            property: "og:image:alt",
            content: "Flowboard: a Kanban board with Backlog, In Progress, In Review and Done columns",
          }),
          meta({ name: "twitter:card", content: "summary_large_image" }),
          meta({ name: "twitter:image", content: image })
        );
        // Add the site address to the structured data that is already in index.html.
        out = out.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_m, open, json, close) => {
          try {
            return `${open}${JSON.stringify({ ...JSON.parse(json), url: page }, null, 2)}${close}`;
          } catch {
            return _m;
          }
        });
      } else {
        tags.push({ tag: "meta", attrs: { name: "twitter:card", content: "summary" }, injectTo: "head" });
      }
      return { html: out, tags };
    },
    generateBundle() {
      const robots = ["User-agent: *", "Allow: /", ...(siteUrl ? ["", `Sitemap: ${siteUrl}/sitemap.xml`] : [])].join("\n");
      this.emitFile({ type: "asset", fileName: "robots.txt", source: `${robots}\n` });
      if (siteUrl) {
        const sitemap =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          `  <url><loc>${siteUrl}/</loc></url>\n` +
          `</urlset>\n`;
        this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_"); // "." = the project folder
  return {
    plugins: [react(), seo(env.VITE_SITE_URL, env.VITE_SUPABASE_URL)],
    build: {
      rollupOptions: {
        output: {
          // Library code changes rarely, so keep it in its own files that browsers can keep cached
          // across deploys of the app code.
          manualChunks(id: string) {
            if (id.includes("node_modules/@supabase")) return "supabase";
            if (id.includes("node_modules/react-dom") || id.includes("node_modules/react/") || id.includes("node_modules/scheduler"))
              return "react";
          },
        },
      },
    },
  };
});
