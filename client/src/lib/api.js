import { SERVER_URL } from "./config";

function buildURL(path) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return `${SERVER_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

// Low-level request helper: returns the raw response so callers can handle
// optional endpoints (for example subscription status) themselves.
export async function apiRequest(path, options = {}) {
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  const response = await fetch(buildURL(path), {
    ...options,
    credentials: "include",
    headers: {
      ...(isFormData || !options.body
        ? {}
        : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { response, data };
}

// Convenience helper that throws on non-2xx responses.
export async function apiFetch(path, options = {}) {
  const { response, data } = await apiRequest(path, options);

  if (!response.ok) {
    throw new Error(
      data?.message || `Request failed with status ${response.status}`
    );
  }

  return data;
}

export { SERVER_URL };
