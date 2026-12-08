import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold backdrop-blur-md transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-white/25 bg-white/15 text-white",
        secondary: "border-white/15 bg-white/10 text-slate-200",
        outline: "border-white/20 bg-white/5 text-slate-200",
        bd: "border-cyan-400/40 bg-cyan-400/15 text-cyan-200",
        devb: "border-violet-400/40 bg-violet-500/20 text-violet-200",
        news: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
        revised: "border-amber-400/40 bg-amber-500/15 text-amber-200",
        newItem: "border-cyan-300/45 bg-cyan-400/20 text-cyan-100",
        warning: "border-amber-400/50 bg-amber-500/20 text-amber-200",
        urgent: "border-rose-400/50 bg-rose-500/20 text-rose-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
