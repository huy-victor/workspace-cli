// utils/device.js — Device detection from COMPUTERNAME
// Override: WORKSPACE_DEVICE env — a second machine opts in by setting it
// to its own name; the override bypasses the KNOWN allowlist.

const KNOWN = ['VICTORHUYPC', 'VICTORHUYDELL'];

export function deviceName() {
  return process.env.WORKSPACE_DEVICE || process.env.COMPUTERNAME || 'UNKNOWN';
}

// Returns VICTORHUYPC | VICTORHUYDELL | UNKNOWN
export function device() {
  if (process.env.WORKSPACE_DEVICE) return process.env.WORKSPACE_DEVICE;
  const n = deviceName();
  return KNOWN.includes(n) ? n : 'UNKNOWN';
}

export function isKnownDevice() {
  return device() !== 'UNKNOWN';
}
