// utils/device.js — Device detection from COMPUTERNAME

const KNOWN = ['VICTORHUYPC', 'VICTORHUYDELL'];

export function deviceName() {
  return process.env.COMPUTERNAME || 'UNKNOWN';
}

// Returns VICTORHUYPC | VICTORHUYDELL | UNKNOWN
export function device() {
  const n = deviceName();
  return KNOWN.includes(n) ? n : 'UNKNOWN';
}

export function isKnownDevice() {
  return device() !== 'UNKNOWN';
}
