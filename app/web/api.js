const CONTROL_HEADER = "X-RAYA-Control";

function isMutating(method = "GET") {
  const upper = String(method).toUpperCase();
  return upper === "POST" || upper === "PUT" || upper === "PATCH" || upper === "DELETE";
}

async function readErrorMessage(response) {
  const text = await response.text();
  if (!text) return `خطای سرور (${response.status})`;
  try {
    const parsed = JSON.parse(text);
    if (parsed?.error) return String(parsed.error);
  } catch (_) {}
  return text;
}

export async function apiFetch(url, options = {}) {
  const method = options.method || "GET";
  const headers = new Headers(options.headers || {});
  if (isMutating(method) && !headers.has(CONTROL_HEADER)) {
    headers.set(CONTROL_HEADER, "1");
  }
  const response = await fetch(url, { ...options, method, headers });
  if (!response.ok) {
    const error = new Error(await readErrorMessage(response));
    error.status = response.status;
    throw error;
  }
  return response;
}

export async function apiJSON(url, options = {}) {
  const headers = new Headers(options.headers || {});
  let body = options.body;
  if (body != null && typeof body === "object" && !(body instanceof ArrayBuffer) && !(body instanceof Blob) && !(body instanceof FormData)) {
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }
  const response = await apiFetch(url, { ...options, headers, body });
  return response.json();
}

export function listProjects() {
  return apiJSON("/api/projects");
}

export function getProject(id) {
  return apiJSON(`/api/projects/${encodeURIComponent(id)}`);
}

export function createProject({ name, description = "", profileId = "blank-studio" }) {
  return apiJSON("/api/projects", {
    method: "POST",
    body: { name, description, profileId },
  });
}

export function saveProject(id, { configVersion, name, config }) {
  const payload = { configVersion, config };
  if (name !== undefined) payload.name = name;
  return apiJSON(`/api/projects/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: payload,
  });
}

export function patchProject(id, patch) {
  return apiJSON(`/api/projects/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: patch,
  });
}

export function activateProject(id, { clearActive = false, confirm = true } = {}) {
  return apiJSON(`/api/projects/${encodeURIComponent(id)}/activate`, {
    method: "POST",
    body: { clearActive, confirm },
  });
}

export function duplicateProject(id, name = "") {
  return apiJSON(`/api/projects/${encodeURIComponent(id)}/duplicate`, {
    method: "POST",
    body: name ? { name } : {},
  });
}

export function deleteProject(id) {
  return apiJSON(`/api/projects/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function exportProjectUrl(id, format = "json") {
  return `/api/projects/${encodeURIComponent(id)}/export?format=${encodeURIComponent(format)}`;
}

export async function importProject(file, name = "") {
  const isZip = file.name.toLowerCase().endsWith(".zip") || file.type === "application/zip" || file.type === "application/x-zip-compressed";
  const format = isZip ? "zip" : "json";
  const params = new URLSearchParams({ format });
  if (name) params.set("name", name);
  return apiJSON(`/api/projects/import?${params.toString()}`, {
    method: "POST",
    headers: { "Content-Type": isZip ? "application/zip" : "application/json" },
    body: file,
  });
}

export function createProfile({ projectId, name, description = "" }) {
  return apiJSON("/api/profiles", {
    method: "POST",
    body: { projectId, name, description },
  });
}

export function deleteProfile(id) {
  return apiJSON(`/api/profiles/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function uploadAsset(file) {
  return apiJSON(`/api/assets?name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    body: file,
  });
}

export function listAssets() {
  return apiJSON("/api/assets");
}

export function deleteAsset(name) {
  return apiJSON(`/api/assets/${encodeURIComponent(name)}`, {
    method: "DELETE",
  });
}

export function getDiagnostics() {
  return apiJSON("/api/diagnostics");
}

export function getIntegrations() {
  return apiJSON("/api/integrations");
}

export async function checkHealth() {
  const start = performance.now();
  const data = await apiJSON("/health");
  return { ...data, latencyMs: Math.max(0, Math.round(performance.now() - start)) };
}

export function shutdownServer() {
  return apiJSON("/api/shutdown", { method: "POST" });
}
