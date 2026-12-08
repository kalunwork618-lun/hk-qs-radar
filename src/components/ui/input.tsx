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
          "flex h-9 w-full rounded-xl border border-white/20 bg-[#070B1E]/60 px-3 py-1.5 text-sm text-slate-100 shadow-inner backdrop-blur-xl transition-colors placeholder:text-slate-400 focus-visible:border-[#22D3EE] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#22D3EE] disabled:cursor-not-allowed disabled:opacity-50",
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
