import * as React from "react";
import { Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IS_PAYWALL_ENABLED } from "@/lib/config";

interface PaywallGuardProps {
  children: React.ReactNode;
  enabled?: boolean;
}

/**
 * Reserved Phase 2 Paywall Wrapper.
 * Controlled by `IS_PAYWALL_ENABLED` (default: `false`).
 * When enabled, blurs the 3 deep QS analysis cards and shows an upgrade CTA overlay.
 */
export function PaywallGuard({
  children,
  enabled = IS_PAYWALL_ENABLED,
}: PaywallGuardProps) {
  if (!enabled) {
    return <>{children}</>;
  }

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="pointer-events-none select-none blur-sm opacity-60"
      >
        {children}
      </div>

      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white/95 p-6 text-center shadow-xl backdrop-blur-sm">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#0B1120] text-[#FBBF24]">
            <Lock className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900">
            升級專業會員，解鎖完整 QS 深度實戰分析
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            解鎖標書報價影響（Tender Pricing）、現有合約 VO／EOT 追溯力評估，以及地盤
            Preliminaries 與分判風險分析。
          </p>
          <Button
            type="button"
            className="mt-4 w-full bg-[#F59E0B] font-bold text-[#0B1120] hover:bg-[#FBBF24]"
          >
            <Sparkles className="h-4 w-4" />
            立即升級 HKQS Pulse Pro（即將推出）
          </Button>
        </div>
      </div>
    </div>
  );
}
