import React from "react";

export interface BadgeProps {
  children: React.ReactNode;
  variant?: "default" | "open" | "in_progress" | "resolved" | "escalated" | "low" | "medium" | "high" | "critical";
  size?: "sm" | "md";
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = "default", size = "sm" }) => {
  const variantStyles = {
    default: "bg-slate-800 text-slate-300 border-slate-700",
    open: "bg-amber-950/60 text-amber-300 border-amber-800/60",
    in_progress: "bg-blue-950/60 text-blue-300 border-blue-800/60",
    resolved: "bg-emerald-950/60 text-emerald-300 border-emerald-800/60",
    escalated: "bg-purple-950/60 text-purple-300 border-purple-800/60",
    low: "bg-slate-800/80 text-slate-400 border-slate-700",
    medium: "bg-sky-950/60 text-sky-300 border-sky-800/60",
    high: "bg-orange-950/60 text-orange-300 border-orange-800/60",
    critical: "bg-rose-950/80 text-rose-300 border-rose-800/80 font-semibold animate-pulse",
  };

  const sizeStyles = {
    sm: "text-[11px] px-2 py-0.5",
    md: "text-xs px-2.5 py-1",
  };

  return (
    <span
      className={`inline-flex items-center uppercase tracking-wider font-mono border rounded-md ${variantStyles[variant]} ${sizeStyles[size]}`}
    >
      {children}
    </span>
  );
};
