// One place for every request to the API. Components never call fetch directly.
const BASE = (import.meta.env.VITE_API_URL || "") + "/api";

export class ApiError extends Error {
  constructor(
    message,
    { status = 0, code = "NETWORK_ERROR", details = [] } = {},
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details; // [{ field, message }]
  }
}

export async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(
      "Cannot reach the server. Check that the API is running on port 5000.",
    );
  }
  if (res.status === 204) return null;
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* non-JSON response */
  }
  if (!res.ok) {
    const e = payload?.error;
    throw new ApiError(e?.message || `Request failed (${res.status})`, {
      status: res.status,
      code: e?.code,
      details: e?.details,
    });
  }
  return payload;
}

const toQuery = (filters) => {
  const p = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== "" && v !== undefined && v !== null) p.set(k, v);
  });
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const api = {
  listProperties: (filters = {}) => request(`/properties${toQuery(filters)}`),
  getProperty: (id) => request(`/properties/${id}`),
  createProperty: (body) => request("/properties", { method: "POST", body }),
  updateProperty: (id, body) =>
    request(`/properties/${id}`, { method: "PATCH", body }),
  deleteProperty: (id) => request(`/properties/${id}`, { method: "DELETE" }),
  addReview: (id, body) =>
    request(`/properties/${id}/reviews`, { method: "POST", body }),
};
