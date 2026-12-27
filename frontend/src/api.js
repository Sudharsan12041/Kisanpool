// All backend calls go through this file.
// The same-origin proxy also works when a phone opens the frontend.
const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

// Turn the server's error reply into one readable sentence.
// FastAPI sends { detail: "text" } for our own errors, and
// { detail: [{ loc, msg }] } when the data format is wrong (HTTP 422).
function errorMessage(data) {
  if (!data || !data.detail) return null;
  if (typeof data.detail === "string") return data.detail;
  const first = data.detail[0];
  return first ? `${first.loc[first.loc.length - 1]}: ${first.msg}` : null;
}

// One helper makes every request, so error handling lives in one place.
async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { credentials: "include", ...options });
  } catch {
    // fetch itself failed: server not running, no internet, or blocked
    throw new Error("Cannot reach the server. Check your connection.");
  }
  const data = await response.json().catch(() => null);
  if (response.status === 401 && !path.startsWith("/auth/")) window.location.reload();
  if (!response.ok) {
    throw new Error(errorMessage(data) || `Request failed (${response.status})`);
  }
  return data;
}

// Same as request, but sends a JSON body with a POST
function post(path, body) {
  return request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-KisanPool-Request": "1" },
    body: JSON.stringify(body),
  });
}

// ---------- Real backend calls ----------

export async function getLots() {
  return request("/lots");
}

export async function createListing(data) {
  // The form gives quantityKg as text; the backend wants a number
  return post("/listings", { ...data, quantityKg: Number(data.quantityKg) });
}

export async function placeOrder(lotId, agentId, expectedUnitPrice) {
  return post("/orders", { lotId, agentId, expectedUnitPrice });
}

export async function confirmDelivery(orderId, otp) {
  return post(`/orders/${encodeURIComponent(orderId)}/confirm`, { otp });
}

export async function getOrderStatus(orderId) {
  return request(`/orders/${encodeURIComponent(orderId)}`);
}

export const getMyDeliveries = () => request("/deliveries");
export const getMyListings = () => request("/listings");
export const getMyOrders = () => request("/orders");
export const getSession = () => request("/session");
export const signOut = () => post("/auth/logout", {});
export const authenticate = (register, body) => post(register ? "/auth/register" : "/auth/login", body);
export const getAgents = () => request("/agents");

export async function getPriceRange(crop) {
  return request(`/price?crop=${encodeURIComponent(crop)}`);
}
