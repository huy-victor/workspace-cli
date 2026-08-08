// test/date-device.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { today, currentMonth, now, timestamp, isValidDate, isValidMonth, compare } from '../utils/date.js';
import { device, deviceName, isKnownDevice } from '../utils/device.js';

test('today/currentMonth/now formats', () => {
  assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(currentMonth(), /^\d{4}-\d{2}$/);
  assert.match(now(), /^\d{2}:\d{2}$/);
  assert.match(timestamp(), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
});

test('validators', () => {
  assert.equal(isValidDate('2026-07-04'), true);
  assert.equal(isValidDate('2026-7-4'), false);
  assert.equal(isValidDate('20260704'), false);
  assert.equal(isValidMonth('2026-07'), true);
  assert.equal(isValidMonth('2026-7'), false);
});

test('compare', () => {
  assert.equal(compare('2026-07-01', '2026-08-01'), -1);
  assert.equal(compare('2026-08-01', '2026-07-01'), 1);
  assert.equal(compare('2026-07-01', '2026-07-01'), 0);
});

test('device detection', () => {
  const prev = process.env.COMPUTERNAME;
  process.env.COMPUTERNAME = 'VICTORHUYPC';
  assert.equal(device(), 'VICTORHUYPC');
  assert.equal(isKnownDevice(), true);
  process.env.COMPUTERNAME = 'SOMETHING';
  assert.equal(device(), 'UNKNOWN');
  assert.equal(isKnownDevice(), false);
  if (prev === undefined) delete process.env.COMPUTERNAME;
  else process.env.COMPUTERNAME = prev;
  assert.equal(deviceName(), prev || 'UNKNOWN');
});

test('WORKSPACE_DEVICE override bypasses KNOWN allowlist', () => {
  const prevDevice = process.env.WORKSPACE_DEVICE;
  const prevComputer = process.env.COMPUTERNAME;
  process.env.WORKSPACE_DEVICE = 'MY-NEW-MACHINE';
  process.env.COMPUTERNAME = 'SOMETHING';
  assert.equal(device(), 'MY-NEW-MACHINE');
  assert.equal(isKnownDevice(), true);
  if (prevDevice === undefined) delete process.env.WORKSPACE_DEVICE;
  else process.env.WORKSPACE_DEVICE = prevDevice;
  if (prevComputer === undefined) delete process.env.COMPUTERNAME;
  else process.env.COMPUTERNAME = prevComputer;
});
