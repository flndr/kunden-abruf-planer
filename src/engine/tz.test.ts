/**
 * Time-zone independence (legacy bugs #15/#16): the engine must give identical
 * results whatever the local time zone is. Runs fixtures/tz-probe.ts in child
 * processes with different TZ values.
 */
import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { probe } from './fixtures/tz-probe';

const ZONES = ['Europe/Berlin', 'UTC', 'America/Santiago', 'Pacific/Kiritimati', 'America/Los_Angeles', 'Asia/Kolkata'];
const script = new URL('./fixtures/tz-probe.ts', import.meta.url).pathname;
const hash = (s: string) => createHash('sha256').update(s).digest('hex');

describe('time-zone independence', () => {
  const inProcess = probe();

  for (const TZ of ZONES) {
    test(`TZ=${TZ} gives the same results`, () => {
      const res = Bun.spawnSync([process.execPath, script], { env: { ...process.env, TZ } });
      expect(res.exitCode).toBe(0);
      const out = res.stdout.toString();
      // sanity: the child really runs in that zone (Kiritimati is UTC+14, Santiago has DST at midnight)
      expect(out.length).toBeGreaterThan(1000);
      expect(hash(out)).toBe(hash(inProcess));
    });
  }

  test('child process actually uses the TZ variable', () => {
    const res = Bun.spawnSync([process.execPath, '-e', 'process.stdout.write(String(new Date(2022, 0, 1).getTimezoneOffset()))'], {
      env: { ...process.env, TZ: 'Pacific/Kiritimati' },
    });
    expect(res.stdout.toString()).toBe('-840');
  });
});
