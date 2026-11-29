import { NotifyBanner, NotifyToggle } from "@/components/BrowserNotify";
import { DigestSettings } from "@/components/DigestSettings";
import { SettingsIntegrations } from "@/components/SettingsIntegrations";
import { SiteChrome } from "@/components/SiteChrome";
import { TestNotifyButton } from "@/components/TestNotifyButton";
import { getAppConfigPublic } from "@/lib/app-config";
import {
  digestIntervalMinutes,
  digestWindowHours,
  windowLabel,
} from "@/lib/digest-settings";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const cfg = getAppConfigPublic();
  const readyCount = [
    cfg.openRouter.ready,
    cfg.twitter.ready,
    cfg.webhook.ready,
    cfg.email.ready,
  ].filter(Boolean).length;

  return (
    <SiteChrome active="/settings" actions={<NotifyToggle />}>
      <div className="mb-7 max-w-3xl">
        <div className="section-rule">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="masthead text-[1.5rem] leading-none tracking-[-0.025em]">
              设置
            </h2>
            <span className="section-note">{readyCount}/4 已配置</span>
          </div>
        </div>
      </div>

      <div className="max-w-3xl">
        <SettingsIntegrations
          key={[
            cfg.openRouter.apiKeyHint,
            cfg.openRouter.model,
            cfg.twitter.apiKeyHint,
            cfg.webhook.url,
            cfg.webhook.kind,
            cfg.email.host,
            cfg.email.to,
            cfg.email.passHint,
          ].join("|")}
          initial={cfg}
        />
      </div>

      <section className="mt-10 max-w-3xl">
        <div className="section-rule">
          <h3 className="section-h">简报</h3>
          <span className="section-note">{windowLabel()}</span>
        </div>
        <DigestSettings
          windowHours={digestWindowHours()}
          intervalMinutes={digestIntervalMinutes()}
        />
      </section>

      <section className="mt-10 max-w-3xl">
        <div className="section-rule">
          <h3 className="section-h">试一下通知</h3>
        </div>
        <NotifyBanner />
        <div className="mt-4 flex flex-wrap items-start gap-3">
          <TestNotifyButton />
        </div>
      </section>
    </SiteChrome>
  );
}
