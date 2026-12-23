export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);

// Dates and times arrive as clinic-local text. Reading and printing them as
// UTC keeps the visitor's own time zone from shifting them.
const print = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
    new Date(iso),
  );

export const formatDate = (date: string) =>
  print(`${date}T00:00:00Z`, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const formatWeekday = (date: string) =>
  print(`${date}T00:00:00Z`, { weekday: "short" }).toUpperCase();

export const formatTime = (time: string) =>
  print(`1970-01-01T${time}:00Z`, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

export function ageFrom(dob: string | null) {
  if (!dob) return "-";
  const today = new Date().toISOString().slice(0, 10);
  const years = Number(today.slice(0, 4)) - Number(dob.slice(0, 4));
  return String(today.slice(5) < dob.slice(5) ? years - 1 : years);
}
