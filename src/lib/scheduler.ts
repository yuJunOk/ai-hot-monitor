import { ensureSourceRows } from "@/lib/sources";
import { runDueScans } from "@/lib/scanner";

const g = globalThis as unknown as {
  __xianScheduler?: { started: boolean; timer?: ReturnType<typeof setInterval> };
};

export function startScheduler() {
  if (g.__xianScheduler?.started) return;
  g.__xianScheduler = { started: true };
  ensureSourceRows();

  // 启动后稍等再扫，避免阻塞 boot
  setTimeout(() => {
    runDueScans(false).catch((e) =>
      console.error("[先声] 首次扫描失败", e),
    );
  }, 8_000);

  g.__xianScheduler.timer = setInterval(() => {
    runDueScans(false).catch((e) =>
      console.error("[先声] 定时扫描失败", e),
    );
  }, 60_000);

  console.log("[先声] 调度器已启动（每分钟检查到期任务）");
}
