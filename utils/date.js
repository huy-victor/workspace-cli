// utils/date.js — Date/time helpers
// Local device time. Format YYYY-MM-DD for dates, YYYY-MM for months, HH:MM for time.

function pad(n) {
  return String(n).padStart(2, '0');
}

// YYYY-MM-DD for today (local)
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// YYYY-MM for current month (local)
export function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

// HH:MM for now (local)
export function now() {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Full timestamp YYYY-MM-DD HH:MM used in headings
export function timestamp() {
  return `${today()} ${now()}`;
}

// Validate YYYY-MM-DD (loose: digits + ranges not re-checked beyond pattern)
export function isValidDate(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

// Validate YYYY-MM
export function isValidMonth(s) {
  return /^\d{4}-\d{2}$/.test(s);
}

// Compare two YYYY-MM-DD / YYYY-MM strings: returns -1, 0, 1 (string compare is fine)
export function compare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
