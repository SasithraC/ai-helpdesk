import React, { HTMLAttributes, forwardRef } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ hoverEffect = false, className = "", children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-xl p-4 shadow-lg ${
          hoverEffect ? "hover:border-slate-700 hover:shadow-indigo-500/5 transition-all duration-200 cursor-pointer" : ""
        } ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";
