import axios from "axios";

const baseURL =
  import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000/api/v1";

export const api = axios.create({ baseURL, timeout: 30000 });

export async function listShipments() {
  const { data } = await api.get("/shipments/");
  return data;
}

export async function getShipment(code) {
  const { data } = await api.get(`/shipments/${code}`);
  return data;
}

export async function uploadShipment(form) {
  const { data } = await api.post("/shipments/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}
// ─── Vaccine Safety Score ───────────────────────────
export async function getSafetyScore(payload) {
  const res = await fetch("http://localhost:8000/api/v1/safety-score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Safety score API failed");
  return res.json();
}