export type LinkPreview = {
  url: string;
  title: string | null;
  description: string | null;
  /** Site icon (favicon / apple-touch-icon) URL. */
  icon: string | null;
  siteName: string | null;
};

// http(s) URLs and bare "www." addresses; trailing punctuation is trimmed below.
const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
const TRAILING_PUNCTUATION = `.,;:!?'"]}`;

const count = (text: string, char: string) => text.split(char).length - 1;

/**
 * Drops punctuation that ends the sentence rather than the URL, like the "."
 * in "see example.com." — but keeps ")" when the URL has a matching "(".
 */
function trimUrl(raw: string) {
  let url = raw;
  while (url.length > 0) {
    const last = url[url.length - 1];
    if (TRAILING_PUNCTUATION.includes(last)) {
      url = url.slice(0, -1);
    } else if (last === ")" && count(url, ")") > count(url, "(")) {
      url = url.slice(0, -1);
    } else {
      break;
    }
  }
  return url;
}

function findUrls(text: string) {
  return (
    [...text.matchAll(URL_PATTERN)]
      .map((match) => ({ start: match.index ?? 0, raw: trimUrl(match[0]) }))
      // Needs at least a domain with a dot, e.g. not just "http://".
      .filter((match) => /[a-z0-9]\.[a-z]/i.test(match.raw))
  );
}

export type TextPart = { text: string; url?: string };

function normalizeUrl(raw: string) {
  return raw.toLowerCase().startsWith("www.") ? `https://${raw}` : raw;
}

/**
 * A link as it reads in a bubble: without "https://" and "www.", with "%20"
 * and the like decoded, and cut short with "…" when it's long.
 */
export function shortUrl(url: string, max = 40) {
  let text = url.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  try {
    text = decodeURI(text);
  } catch {
    // Badly encoded: show it as it is.
  }
  text = text.replace(/\/$/, "");
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Text with every link in it shortened, as with shortUrl. */
export function shortenLinks(text: string) {
  return splitLinks(text)
    .map((part) => (part.url ? shortUrl(part.text) : part.text))
    .join("");
}

/** Splits text into plain parts and link parts. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const { start, raw } of findUrls(text)) {
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ text: raw, url: normalizeUrl(raw) });
    last = start + raw.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

export function firstUrl(text: string): string | null {
  const [match] = findUrls(text);
  return match ? normalizeUrl(match.raw) : null;
}

export function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// ---- Metadata fetching -----------------------------------------------------

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === "#") {
      const n =
        code[1].toLowerCase() === "x"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

function attr(tag: string, name: string) {
  const match = tag.match(
    new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
}

function clean(value: string | null | undefined, max: number) {
  if (!value) return null;
  const text = decodeEntities(value).replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function parseHead(html: string, pageUrl: string): LinkPreview {
  const head = html.slice(0, 200_000);
  const meta: Record<string, string> = {};
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
    const key = (attr(tag, "property") ?? attr(tag, "name"))?.toLowerCase();
    const content = attr(tag, "content");
    if (key && content && !(key in meta)) meta[key] = content;
  }

  // Prefer a large touch icon, then any icon, then /favicon.ico.
  let icon: string | null = null;
  let iconRank = 0;
  for (const [tag] of head.matchAll(/<link\b[^>]*>/gi)) {
    const rel = attr(tag, "rel")?.toLowerCase() ?? "";
    const href = attr(tag, "href");
    if (!href) continue;
    const rank = rel.includes("apple-touch-icon")
      ? 3
      : rel.split(/\s+/).includes("icon")
        ? 2
        : 0;
    if (rank > iconRank) {
      icon = href;
      iconRank = rank;
    }
  }

  const resolve = (value: string | null) => {
    if (!value) return null;
    try {
      return new URL(decodeEntities(value), pageUrl).toString();
    } catch {
      return null;
    }
  };

  const titleTag = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];

  return {
    url: pageUrl,
    title: clean(meta["og:title"] ?? meta["twitter:title"] ?? titleTag, 120),
    description: clean(
      meta["og:description"] ??
        meta["twitter:description"] ??
        meta["description"],
      200,
    ),
    icon: resolve(icon) ?? resolve("/favicon.ico"),
    siteName: clean(meta["og:site_name"], 60),
  };
}

/**
 * Fetches the page and reads its title, description and icon.
 * Throws on network errors so the caller can retry later.
 */
export async function fetchLinkPreview(url: string): Promise<LinkPreview> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "text/html,application/xhtml+xml" },
    });
    const finalUrl = response.url || url;
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.includes("html")) {
      // Not a web page (e.g. a PDF or image): still show the site.
      return parseHead("", finalUrl);
    }
    return parseHead(await response.text(), finalUrl);
  } finally {
    clearTimeout(timeout);
  }
}
