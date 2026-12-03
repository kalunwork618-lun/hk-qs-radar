import { FetchLike } from "./types";

export interface FetchTextResult {
  ok: boolean;
  status: number;
  text: string;
  error?: string;
}

const DEFAULT_HEADERS: Record<string, string> = {
  "User-Agent":
    "HK-QS-Radar/1.0 (+https://github.com/kalunwork618-lun/hk-qs-radar; Hong Kong Public Works Intelligence)",
  Accept: "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8",
  "Accept-Language": "zh-HK,zh-TW;q=0.9,en-HK;q=0.8,en;q=0.7",
};

export async function fetchWithTimeout(
  url: string,
  timeoutMs = 4500,
  fetchImpl: FetchLike = fetch
): Promise<FetchTextResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: DEFAULT_HEADERS,
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        text: "",
        error: `HTTP ${response.status} ${response.statusText}`,
      };
    }

    const text = await response.text();
    return {
      ok: true,
      status: response.status,
      text,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? `Timeout after ${timeoutMs}ms`
          : err.message
        : "Unknown network error";
    return {
      ok: false,
      status: 0,
      text: "",
      error: message,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function stripHtmlTags(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export interface ParsedAnchorRow {
  title: string;
  href: string;
}

/**
 * Extracts tender-like anchor links from HK government HTML tables or lists.
 */
export function extractTenderAnchors(html: string, baseUrl: string): ParsedAnchorRow[] {
  const results: ParsedAnchorRow[] = [];
  const anchorRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = anchorRegex.exec(html)) !== null) {
    const rawHref = match[1].trim();
    const text = stripHtmlTags(match[2]);
    if (!text || text.length < 12) continue;

    const looksLikeTender =
      /tender|contract|works|工程|招標|合約|SS\s?[A-Z]\d+|DC\/\d{4}|NE\/\d{4}|HY\/\d{4}|WSD|HA\//i.test(
        text
      );
    if (!looksLikeTender) continue;

    let resolvedHref = baseUrl;
    try {
      resolvedHref = new URL(rawHref, baseUrl).toString();
    } catch {
      resolvedHref = baseUrl;
    }

    results.push({ title: text, href: resolvedHref });
    if (results.length >= 12) break;
  }

  return results;
}
