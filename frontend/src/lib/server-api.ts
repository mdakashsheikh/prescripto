import "server-only";
import type { Doctor } from "./types";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

async function get(path: string) {
  // Availability and fees change at any time, so always ask the API.
  const res = await fetch(`${apiUrl}/api${path}`, { cache: "no-store" });
  if (res.ok) return res.json();
  // 400: the id in the address isn't even an id
  if (res.status === 404 || res.status === 400) return null;
  throw new Error(`API responded ${res.status} for ${path}`);
}

export async function getDoctors(speciality?: string): Promise<Doctor[]> {
  const query = speciality ? `?${new URLSearchParams({ speciality })}` : "";
  return (await get(`/doctors${query}`)) ?? [];
}

export const getDoctor = (id: string): Promise<Doctor | null> =>
  get(`/doctors/${encodeURIComponent(id)}`);
