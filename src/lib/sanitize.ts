import sanitizeHtml from "sanitize-html";

/**
 * Sanitises rich-text HTML from the CMS editor / blog API before it is stored.
 * Scripts, event handlers, iframes, inline styles and javascript: URLs are always removed.
 */
export function clean(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      "h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "b", "em", "i", "u", "s", "code", "pre",
      "a", "blockquote", "hr", "br", "img", "figure", "figcaption", "div",
      "table", "thead", "tbody", "tr", "th", "td", "colgroup", "col",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "loading", "decoding", "class"],
      div: ["class"],
      th: ["colspan", "rowspan", "scope"],
      td: ["colspan", "rowspan"],
      col: ["span"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https"] },
    transformTags: {
      a: (tagName, attribs) => {
        const external = /^https?:\/\//i.test(attribs.href || "") && !/^https?:\/\/(www\.)?findmycareer\.org\.uk/i.test(attribs.href || "");
        return {
          tagName,
          attribs: external ? { ...attribs, target: "_blank", rel: "noopener noreferrer" } : attribs,
        };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { loading: "lazy", decoding: "async", ...attribs } }),
    },
  });
}

/** Plain-text word count of an HTML string (used for read time). */
export function wordCount(html: string) {
  const text = html.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");
  return text.split(/\s+/).filter(Boolean).length;
}

export function readTimeMinutes(html: string) {
  return Math.max(1, Math.ceil(wordCount(html) / 200));
}
