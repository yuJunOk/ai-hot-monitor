import { logError, logInfo } from "@/lib/logger";
import { ensureSourceRows } from "@/lib/sources";
import { runDueScans } from "@/lib/scanner";

const g = globalThis as unknown as {
  __xianScheduler?: { started: boolean; timer?: ReturnType<typeof setInterval> };
};

export function startScheduler() {
  if (g.__xianScheduler?.started) return;
  g.__xianScheduler = { started: true };
  ensureSourceRows();
  logInfo("system", "scheduler_start", "调度器已启动");

  setTimeout(() => {
    runDueScans(false).catch((e) => {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[先声] 首次扫描失败", e);
      logError("system", "scheduler_first_fail", `首次扫描失败：${msg}`, msg);
    });
  }, 8_000);

  g.__xianScheduler.timer = setInterval(() => {
    runDueScans(false).catch((e) => {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[先声] 定时扫描失败", e);
      logError("system", "scheduler_tick_fail", `定时扫描失败：${msg}`, msg);
    });
  }, 60_000);
}
