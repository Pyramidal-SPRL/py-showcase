// pyramidal.be, built as a static site: every page is plain HTML, nginx serves dist/ (see Dockerfile).
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://pyramidal.be",
  // Clean addresses without a trailing slash: /legal-notice is dist/legal-notice.html.
  trailingSlash: "never",
  build: { format: "file", inlineStylesheets: "never" },
  // The Content-Security-Policy allows no inline script (nginx/headers.conf): keep every script in a file.
  vite: { build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
  server: { port: 4322, host: "127.0.0.1" },
});
