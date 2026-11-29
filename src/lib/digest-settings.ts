import { setting, setSetting } from "@/lib/db";

const WINDOW_KEY = "digest_window_hours";
const INTERVAL_KEY = "digest_interval_minutes";

/** 简报回看多久（小时），默认 24。 */
export function digestWindowHours(): number {
  const n = Number(setting(WINDOW_KEY, "24"));
  if (!Number.isFinite(n)) return 24;
  return Math.min(168, Math.max(1, Math.round(n)));
}

/** 多久自动重写一期简报（分钟），默认 120。 */
export function digestIntervalMinutes(): number {
  const n = Number(setting(INTERVAL_KEY, "120"));
  if (!Number.isFinite(n)) return 120;
  return Math.min(24 * 60, Math.max(15, Math.round(n)));
}

export function setDigestWindowHours(hours: number) {
  setSetting(WINDOW_KEY, String(digestWindowHoursClamp(hours)));
}

export function setDigestIntervalMinutes(minutes: number) {
  setSetting(INTERVAL_KEY, String(digestIntervalMinutesClamp(minutes)));
}

function digestWindowHoursClamp(n: number) {
  if (!Number.isFinite(n)) return 24;
  return Math.min(168, Math.max(1, Math.round(n)));
}

function digestIntervalMinutesClamp(n: number) {
  if (!Number.isFinite(n)) return 120;
  return Math.min(24 * 60, Math.max(15, Math.round(n)));
}

export function windowLabel(hours = digestWindowHours()) {
  if (hours % 24 === 0) {
    const d = hours / 24;
    return d === 1 ? "近 1 天" : `近 ${d} 天`;
  }
  return `近 ${hours} 小时`;
}
