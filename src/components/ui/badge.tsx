import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-slate-900 text-white",
        secondary: "border-transparent bg-slate-100 text-slate-800",
        outline: "border-slate-200 bg-white text-slate-700",
        bd: "border-sky-200 bg-sky-50 text-sky-800",
        devb: "border-indigo-200 bg-indigo-50 text-indigo-800",
        news: "border-emerald-200 bg-emerald-50 text-emerald-800",
        revised: "border-amber-200 bg-amber-50 text-amber-800",
        newItem: "border-slate-200 bg-slate-900 text-white",
        warning: "border-amber-300 bg-amber-50 text-amber-900",
        urgent: "border-rose-200 bg-rose-50 text-rose-700",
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
