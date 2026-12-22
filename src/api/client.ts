/**
 * client.ts — typed fetch client for the Node API in server/.
 *
 * Every method returns the parsed record(s) or throws an ApiError that
 * carries the server's JSON error envelope ({ error: { code, message,
 * details } }), so callers can show validation problems directly.
 */
import type {
  ApiErrorBody,
  CareNote,
  Incident,
  NewCareNote,
  NewIncident,
  NewResident,
  NewShift,
  NewStaffMember,
  Resident,
  Shift,
  StaffMember,
} from "../types.js";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: string[];

  constructor(status: number, body: ApiErrorBody) {
    super(body.error.message);
    this.name = "ApiError";
    this.status = status;
    this.code = body.error.code;
    this.details = body.error.details ?? [];
  }
}

export interface HealthStatus {
  status: "ok";
  service: string;
  version: string;
  counts: Record<string, number>;
}

type Query = Record<string, string | undefined>;

function toQueryString(query: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Generic CRUD surface for one API resource. */
export interface ResourceClient<TRecord, TNew> {
  list(query?: Query): Promise<TRecord[]>;
  get(id: string): Promise<TRecord>;
  create(payload: TNew): Promise<TRecord>;
  update(id: string, payload: Partial<TNew>): Promise<TRecord>;
  remove(id: string): Promise<void>;
}

export class AgedCareApiClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  /**
   * @param baseUrl API origin, e.g. "http://localhost:3000".
   *                Defaults to the current origin in the browser.
   * @param fetchFn injectable for tests; defaults to global fetch.
   */
  constructor(baseUrl = "", fetchFn: typeof fetch = fetch) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.fetchFn = fetchFn;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await this.fetchFn(`${this.baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...(init.headers ?? {}) },
    });
    if (response.status === 204) return undefined as T;
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const errorBody = (body ?? {
        error: { code: "unknown_error", message: `Request failed (${response.status}).` },
      }) as ApiErrorBody;
      throw new ApiError(response.status, errorBody);
    }
    return body as T;
  }

  private resource<TRecord, TNew>(path: string): ResourceClient<TRecord, TNew> {
    return {
      list: (query: Query = {}) =>
        this.request<TRecord[]>(`${path}${toQueryString(query)}`),
      get: (id: string) => this.request<TRecord>(`${path}/${encodeURIComponent(id)}`),
      create: (payload: TNew) =>
        this.request<TRecord>(path, { method: "POST", body: JSON.stringify(payload) }),
      update: (id: string, payload: Partial<TNew>) =>
        this.request<TRecord>(`${path}/${encodeURIComponent(id)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        }),
      remove: async (id: string): Promise<void> => {
        await this.request<void>(`${path}/${encodeURIComponent(id)}`, { method: "DELETE" });
      },
    };
  }

  health(): Promise<HealthStatus> {
    return this.request<HealthStatus>("/api/health");
  }

  readonly residents: ResourceClient<Resident, NewResident> = this.resource("/api/residents");
  readonly staff: ResourceClient<StaffMember, NewStaffMember> = this.resource("/api/staff");
  readonly shifts: ResourceClient<Shift, NewShift> = this.resource("/api/shifts");
  readonly incidents: ResourceClient<Incident, NewIncident> = this.resource("/api/incidents");
  readonly careNotes: ResourceClient<CareNote, NewCareNote> = this.resource("/api/care-notes");
}
