import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-xl border border-white/85 bg-white/65 px-3 py-1.5 text-sm text-slate-900 shadow-inner backdrop-blur-xl transition-colors placeholder:text-slate-500 focus-visible:border-[#0284C7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]/25 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
