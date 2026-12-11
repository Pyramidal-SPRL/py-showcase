/*
 * The sitemap: the site's two pages, at their clean URL.
 */
import type { APIRoute } from "astro";
import { SITE } from "../data/site";

const pages = ["/", "/legal-notice"];

export const GET: APIRoute = () => {
  const urls = pages.map((p) => `  <url><loc>${new URL(p, SITE.url).href}</loc></url>`).join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
