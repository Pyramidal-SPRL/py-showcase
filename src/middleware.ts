/*
 * French typography on every page: a no-break space before « : » and a narrow one before « ; ! ? »
 * and inside guillemets, so that a line never starts with a colon. Only the text between tags is
 * touched, never scripts, styles or attributes. Runs in development and when the build writes the
 * pages.
 */
import { defineMiddleware } from "astro:middleware";

const NBSP = " ";
const NNBSP = " ";

function typeset(text: string): string {
  return text
    // A product name never breaks: « EZ Diablink », « EZ Convention »…
    .replace(/\bEZ (?=[A-Z])/g, `EZ${NBSP}`)
    .replace(/ :(?=\s|$|<)/g, `${NBSP}:`)
    .replace(/ ([;!?])/g, `${NNBSP}$1`)
    .replace(/« /g, `«${NNBSP}`)
    .replace(/ »/g, `${NNBSP}»`);
}

export function frenchTypography(html: string): string {
  return html
    .split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/)
    .map((part, i) => (i % 2 === 0 ? typeset(part) : part))
    .join("");
}

export const onRequest = defineMiddleware(async (_context, next) => {
  const response = await next();
  if (!response.headers.get("content-type")?.includes("text/html")) return response;
  const html = await response.text();
  return new Response(frenchTypography(html), { status: response.status, headers: response.headers });
});
