// utils/device.js — Device detection from COMPUTERNAME
// Override: WORKSPACE_DEVICE env (e.g. second machine opt-in without editing source)

const KNOWN = ['VICTORHUYPC', 'VICTORHUYDELL'];

export function deviceName() {
  return process.env.WORKSPACE_DEVICE || process.env.COMPUTERNAME || 'UNKNOWN';
}

// Returns VICTORHUYPC | VICTORHUYDELL | UNKNOWN
export function device() {
  const n = deviceName();
  return KNOWN.includes(n) ? n : 'UNKNOWN';
}

export function isKnownDevice() {
  return device() !== 'UNKNOWN';
}
