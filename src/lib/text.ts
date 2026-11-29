/** A small, escaped subset: **bold**, *italic*, and line breaks. No raw HTML. */
export function renderRich(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const withBold = escaped.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const withItalic = withBold.replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  return withItalic.replace(/\n/g, "<br />");
}
