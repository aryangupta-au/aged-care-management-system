/**
 * index.js — zero-dependency Node.js HTTP API + static file server.
 *
 * Built only on node:http / node:fs, like the rest of this project: no
 * framework, no npm install needed to run it.
 *
 *   node server/index.js          # PORT env var, default 3000
 *
 * Routes (all JSON; errors are { error: { code, message, details } }):
 *   GET    /api/health
 *   GET    /api/residents|staff|shifts|incidents|care-notes   (filters below)
 *   POST   /api/<resource>                  create (201)
 *   GET    /api/<resource>/:id
 *   PUT    /api/<resource>/:id              partial update
 *   DELETE /api/<resource>/:id              (204, cascading rules apply)
 *   GET    /  and other paths               static demo app files
 *
 * List filters: residents ?search&wing&careLevel · staff ?search&role ·
 * shifts ?staffId&date&from&to · incidents ?status&severity&residentId ·
 * care-notes ?residentId.
 *
 * Data lives in the in-memory store (server/store.js) seeded with
 * fictional sample data. There is no authentication yet — do not expose
 * this server publicly or use it with real resident information.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  filterIncidents,
  filterResidents,
  filterStaff,
} from "../js/utils.js";
import { createStore } from "./store.js";
import { sanitise, validateRecord, withDefaults } from "./validation.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const MAX_BODY_BYTES = 1_000_000;

const RESOURCES = {
  residents: "residents",
  staff: "staff",
  shifts: "shifts",
  incidents: "incidents",
  "care-notes": "careNotes",
};

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function sendError(res, status, code, message, details) {
  sendJson(res, status, { error: { code, message, ...(details ? { details } : {}) } });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request body too large."), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function parseJsonBody(req, res) {
  const text = await readBody(req);
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      sendError(res, 400, "invalid_body", "Request body must be a JSON object.");
      return null;
    }
    return parsed;
  } catch {
    sendError(res, 400, "invalid_json", "Request body is not valid JSON.");
    return null;
  }
}

function applyFilters(collection, records, query) {
  switch (collection) {
    case "residents":
      return filterResidents(records, {
        search: query.get("search") ?? "",
        wing: query.get("wing") ?? "All",
        careLevel: query.get("careLevel") ?? "All",
      });
    case "staff":
      return filterStaff(records, {
        search: query.get("search") ?? "",
        role: query.get("role") ?? "All",
      });
    case "shifts":
      return records
        .filter((shift) => !query.get("staffId") || shift.staffId === query.get("staffId"))
        .filter((shift) => !query.get("date") || shift.date === query.get("date"))
        .filter((shift) => !query.get("from") || shift.date >= query.get("from"))
        .filter((shift) => !query.get("to") || shift.date <= query.get("to"))
        .sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`));
    case "incidents": {
      const filtered = filterIncidents(records, {
        status: query.get("status") ?? "All",
        severity: query.get("severity") ?? "All",
      });
      return filtered.filter(
        (incident) => !query.get("residentId") || incident.residentId === query.get("residentId"),
      );
    }
    case "careNotes":
      return records
        .filter((note) => !query.get("residentId") || note.residentId === query.get("residentId"))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    default:
      return records;
  }
}

async function handleApi(req, res, store, segments, query) {
  const [resource, id] = segments;

  if (resource === "health" && segments.length === 1) {
    if (req.method !== "GET") return sendError(res, 405, "method_not_allowed", "Use GET.");
    return sendJson(res, 200, {
      status: "ok",
      service: "aged-care-management-system",
      version: "2.0.0",
      counts: store.counts(),
    });
  }

  const collection = RESOURCES[resource];
  if (!collection || segments.length > 2) {
    return sendError(res, 404, "not_found", "Unknown API route.");
  }

  if (!id) {
    if (req.method === "GET") {
      return sendJson(res, 200, applyFilters(collection, store.list(collection), query));
    }
    if (req.method === "POST") {
      const body = await parseJsonBody(req, res);
      if (body === null) return;
      const record = withDefaults(collection, sanitise(collection, body));
      const { errors, conflicts } = validateRecord(collection, record, store);
      if (errors.length > 0) {
        return sendError(res, 400, "validation_failed", "Record is not valid.", errors);
      }
      if (conflicts.length > 0) {
        return sendError(
          res, 409, "shift_conflict",
          "Shift overlaps an existing shift for this staff member.",
          conflicts.map((s) => `${s.date} ${s.start}–${s.end} (${s.wing})`),
        );
      }
      return sendJson(res, 201, store.create(collection, record));
    }
    return sendError(res, 405, "method_not_allowed", "Use GET or POST on this route.");
  }

  const existing = store.get(collection, id);
  if (!existing) return sendError(res, 404, "not_found", `No ${resource} record with id ${id}.`);

  if (req.method === "GET") return sendJson(res, 200, existing);
  if (req.method === "DELETE") {
    store.remove(collection, id);
    res.writeHead(204);
    return res.end();
  }
  if (req.method === "PUT" || req.method === "PATCH") {
    const body = await parseJsonBody(req, res);
    if (body === null) return;
    const merged = { ...existing, ...sanitise(collection, body) };
    const { errors, conflicts } = validateRecord(collection, merged, store, id);
    if (errors.length > 0) {
      return sendError(res, 400, "validation_failed", "Record is not valid.", errors);
    }
    if (conflicts.length > 0) {
      return sendError(
        res, 409, "shift_conflict",
        "Shift overlaps an existing shift for this staff member.",
        conflicts.map((s) => `${s.date} ${s.start}–${s.end} (${s.wing})`),
      );
    }
    return sendJson(res, 200, store.update(collection, id, merged));
  }
  return sendError(res, 405, "method_not_allowed", "Use GET, PUT, PATCH or DELETE on this route.");
}

async function serveStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return sendError(res, 405, "method_not_allowed", "Use GET.");
  }
  const relative = pathname === "/" ? "index.html" : pathname.slice(1);
  // Only the demo app's public folders are served — never server/, db/ etc.
  const allowed = /^(index\.html|(css|js|assets)\/[\w./-]+)$/.test(relative);
  const filePath = allowed ? normalize(join(ROOT, relative)) : null;
  if (!filePath || !filePath.startsWith(ROOT)) {
    return sendError(res, 404, "not_found", "Not found.");
  }
  try {
    const content = await readFile(filePath);
    res.writeHead(200, {
      "content-type": CONTENT_TYPES[extname(filePath)] ?? "application/octet-stream",
      "content-length": content.length,
    });
    return res.end(req.method === "HEAD" ? undefined : content);
  } catch {
    return sendError(res, 404, "not_found", "Not found.");
  }
}

/** Create the HTTP server. `store` is injectable for tests. */
export function createAppServer(store = createStore()) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const segments = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
      if (segments[0] === "api") {
        await handleApi(req, res, store, segments.slice(1), url.searchParams);
      } else {
        await serveStatic(req, res, url.pathname);
      }
    } catch (error) {
      const status = error.status ?? 500;
      if (!res.headersSent) {
        sendError(res, status, status === 413 ? "body_too_large" : "internal_error",
          status === 413 ? error.message : "Something went wrong on the server.");
      } else {
        res.end();
      }
      if (status === 500) console.error(error);
    }
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const port = Number(process.env.PORT ?? 3000);
  createAppServer().listen(port, () => {
    console.log(`Aged Care Management System listening on http://localhost:${port}`);
    console.log(`API health check: http://localhost:${port}/api/health`);
  });
}
