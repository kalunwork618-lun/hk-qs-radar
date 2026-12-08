import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold backdrop-blur-md transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-white/80 bg-[#0F172A]/85 text-white shadow-sm",
        secondary: "border-white/80 bg-white/60 text-slate-700",
        outline: "border-slate-300/70 bg-white/50 text-slate-700",
        bd: "border-sky-300/80 bg-sky-100/70 text-sky-900",
        devb: "border-indigo-300/80 bg-indigo-100/70 text-indigo-900",
        news: "border-emerald-300/80 bg-emerald-100/70 text-emerald-900",
        revised: "border-amber-300/80 bg-amber-100/75 text-amber-900",
        newItem: "border-sky-400/70 bg-[#0F172A]/90 text-[#FDE68A]",
        warning: "border-amber-400/80 bg-amber-100/85 text-amber-950",
        urgent: "border-rose-300/80 bg-rose-100/80 text-rose-800",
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
