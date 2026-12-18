
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

const API_BASE = "https://v3.football.api-sports.io";
const STORE_NAME = "notifyus-football-api-cache";
const REQUEST_TIMEOUT_MS = 15000;
const MAX_QUERY_PARAMS = 25;

const store = getStore(STORE_NAME);
const localCache = new Map();
const inFlight = new Map();

const ALLOWED_ENDPOINTS = new Set([
  "/status",
  "/timezone",
  "/countries",
  "/leagues",
  "/leagues/seasons",
  "/teams",
  "/teams/statistics",
  "/teams/seasons",
  "/teams/countries",
  "/venues",
  "/standings",
  "/fixtures",
  "/fixtures/statistics",
  "/fixtures/events",
  "/fixtures/lineups",
  "/fixtures/players",
  "/injuries",
  "/predictions",
  "/coachs",
  "/players",
  "/players/profiles",
  "/players/teams",
  "/players/squads",
  "/players/topscorers",
  "/players/topassists",
  "/players/topyellowcards",
  "/players/topredcards",
  "/transfers",
  "/trophies",
  "/sidelined",
  "/odds",
  "/odds/live"
]);

const ALLOWED_PARAMS = new Set([
  "id", "ids", "live", "date", "league", "season",
  "team", "last", "next", "from", "to", "round",
  "status", "venue", "timezone", "search", "country",
  "code", "name", "city", "current", "page", "player",
  "type", "fixture", "h2h", "bookmaker", "bet",
  "event", "coach", "limit"
]);

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}

function error(message, status = 400, code = "BAD_REQUEST") {
  return json({
    get: null,
    errors: { code, message },
    results: 0,
    response: []
  }, status);
}

function ttlFor(endpoint, params) {
  if (endpoint === "/status") return 60;

  if (endpoint === "/fixtures" && params.get("live")) {
    return 25;
  }

  if (
    endpoint === "/fixtures/events" ||
    endpoint === "/fixtures/statistics" ||
    endpoint === "/fixtures/players"
  ) return 45;

  if (endpoint === "/fixtures/lineups") return 90;

  if (endpoint === "/fixtures" && params.get("date")) {
    const date = params.get("date");
    const today = new Date().toISOString().slice(0, 10);
    return date < today ? 21600 : 300;
  }

  if (endpoint === "/fixtures") return 300;

  if (
    endpoint === "/standings" ||
    endpoint === "/teams/statistics"
  ) return 3600;

  if (endpoint.startsWith("/players/top")) return 21600;

  if ([
    "/leagues",
    "/teams",
    "/players",
    "/countries",
    "/venues",
    "/leagues/seasons",
    "/teams/seasons",
    "/teams/countries",
    "/timezone"
  ].includes(endpoint)) return 86400;

  if ([
    "/injuries",
    "/predictions",
    "/odds",
    "/odds/live"
  ].includes(endpoint)) return 120;

  return 600;
}

function canonicalQuery(params) {
  return [...params.entries()]
    .sort(([a, av], [b, bv]) =>
      a.localeCompare(b) || av.localeCompare(bv)
    )
    .map(([k, v]) =>
      `${encodeURIComponent(k)}=${encodeURIComponent(v)}`
    )
    .join("&");
}

function cacheKey(endpoint, params) {
  const digest = createHash("sha256")
    .update(`${endpoint}?${canonicalQuery(params)}`)
    .digest("hex");

  return `v1:${digest}`;
}

async function readCache(key) {
  const local = localCache.get(key);

  if (local && local.expiresAt > Date.now()) {
    return local.data;
  }

  if (local) localCache.delete(key);

  try {
    const saved = await store.get(key, {
      type: "json",
      consistency: "strong"
    });

    if (
      saved &&
      saved.expiresAt > Date.now() &&
      saved.data
    ) {
      localCache.set(key, saved);
      return saved.data;
    }

    if (saved) await store.delete(key);

  } catch (e) {
    console.error(
      "Football cache read failed:",
      e?.message || e
    );
  }

  return null;
}

async function writeCache(key, data, ttlSeconds) {
  const record = {
    expiresAt: Date.now() + ttlSeconds * 1000,
    data
  };

  localCache.set(key, record);

  if (localCache.size > 250) {
    const firstKey = localCache.keys().next().value;
    if (firstKey) localCache.delete(firstKey);
  }

  try {
    await store.set(key, JSON.stringify(record), {
      metadata: {
        expiresAt: String(record.expiresAt)
      }
    });
  } catch (e) {
    console.error(
      "Football cache write failed:",
      e?.message || e
    );
  }
}

async function fetchFootball(endpoint, params, key) {
  const cached = await readCache(key);

  if (cached) {
    return {
      data: cached,
      cache: "HIT"
    };
  }

  if (inFlight.has(key)) {
    const result = await inFlight.get(key);

    return {
      data: result,
      cache: "COALESCED"
    };
  }

  const task = (async () => {
    const apiKey = process.env.FOOTBALL_API_KEY;

    if (!apiKey) {
      const e = new Error(
        "FOOTBALL_API_KEY is not configured in Netlify."
      );

      e.status = 503;
      e.code = "MISSING_API_KEY";
      throw e;
    }

    const upstreamUrl = new URL(
      `${API_BASE}${endpoint}`
    );

    for (const [name, value] of params.entries()) {
      upstreamUrl.searchParams.append(name, value);
    }

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS
    );

    let upstream;

    try {
      upstream = await fetch(upstreamUrl, {
        method: "GET",
        headers: {
          "x-apisports-key": apiKey,
          "Accept": "application/json"
        },
        signal: controller.signal
      });

    } catch (e) {
      const err = new Error(
        e?.name === "AbortError"
          ? "Football provider request timed out."
          : "Could not reach the football provider."
      );

      err.status = 502;
      err.code = e?.name === "AbortError"
        ? "UPSTREAM_TIMEOUT"
        : "UPSTREAM_NETWORK_ERROR";

      throw err;

    } finally {
      clearTimeout(timeout);
    }

    const text = await upstream.text();

    let payload;

    try {
      payload = JSON.parse(text);
    } catch {
      const err = new Error(
        "The football provider returned an invalid response."
      );

      err.status = 502;
      err.code = "INVALID_UPSTREAM_RESPONSE";
      throw err;
    }

    if (!upstream.ok) {
      const err = new Error(
        `Football provider returned HTTP ${upstream.status}.`
      );

      err.status = upstream.status === 429 ? 429 : 502;
      err.code = upstream.status === 429
        ? "UPSTREAM_RATE_LIMIT"
        : "UPSTREAM_ERROR";

      throw err;
    }

    if (
      payload?.errors &&
      Object.keys(payload.errors).length > 0
    ) {
      const message = typeof payload.errors === "object"
        ? Object.entries(payload.errors)
            .map(([k, v]) =>
              `${k}: ${Array.isArray(v) ? v.join(", ") : v}`
            )
            .join("; ")
        : String(payload.errors);

      const err = new Error(
        message || "Football provider rejected the request."
      );

      err.status = /limit|quota|rate/i.test(message)
        ? 429
        : 502;

      err.code = /limit|quota|rate/i.test(message)
        ? "PROVIDER_QUOTA_OR_RATE_LIMIT"
        : "PROVIDER_ERROR";

      err.payload = payload;
      throw err;
    }

    await writeCache(
      key,
      payload,
      ttlFor(endpoint, params)
    );

    return payload;
  })();

  inFlight.set(key, task);

  try {
    const data = await task;

    return {
      data,
      cache: "MISS"
    };

  } finally {
    inFlight.delete(key);
  }
}

export default async function handler(request) {
  if (request.method !== "GET") {
    return error(
      "Only GET requests are supported.",
      405,
      "METHOD_NOT_ALLOWED"
    );
  }

  const url = new URL(request.url);
  const endpoint = url.searchParams.get("endpoint");

  if (
    !endpoint ||
    !ALLOWED_ENDPOINTS.has(endpoint)
  ) {
    return error(
      "This football API endpoint is not allowed.",
      400,
      "ENDPOINT_NOT_ALLOWED"
    );
  }

  const params = new URLSearchParams();
  let count = 0;

  for (const [name, value] of url.searchParams.entries()) {
    if (name === "endpoint") continue;

    count++;

    if (!ALLOWED_PARAMS.has(name)) {
      return error(
        `Unsupported query parameter: ${name}`,
        400,
        "PARAMETER_NOT_ALLOWED"
      );
    }

    if (
      value.length > 120 ||
      /[\r\n]/.test(value)
    ) {
      return error(
        `Invalid value for query parameter: ${name}`,
        400,
        "INVALID_PARAMETER"
      );
    }

    params.append(name, value);
  }

  if (count > MAX_QUERY_PARAMS) {
    return error(
      "Too many query parameters.",
      400,
      "TOO_MANY_PARAMETERS"
    );
  }

  const key = cacheKey(endpoint, params);

  try {
    const result = await fetchFootball(
      endpoint,
      params,
      key
    );

    const headers = {
      "X-Football-Cache": result.cache,
      "X-Football-Endpoint": endpoint
    };

    return json(result.data, 200, headers);

  } catch (e) {
    console.error(
      "NotifyUs football function error:",
      e?.message || e
    );

    return json({
      get: null,
      errors: {
        code: e.code || "FOOTBALL_BACKEND_ERROR",
        message: e.message ||
          "Football service is temporarily unavailable."
      },
      results: 0,
      response: []
    }, e.status || 502);
  }
}
