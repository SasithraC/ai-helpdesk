import React, { HTMLAttributes } from "react";

export interface HeadingProps extends HTMLAttributes<HTMLHeadingElement> {
  level?: 1 | 2 | 3;
}

export const Heading: React.FC<HeadingProps> = ({
  level = 2,
  className = "",
  children,
  ...props
}) => {
  const styles = {
    1: "text-2xl font-bold tracking-tight text-white",
    2: "text-lg font-semibold tracking-tight text-slate-100",
    3: "text-sm font-semibold tracking-wide text-slate-200 uppercase",
  };

  if (level === 1) {
    return (
      <h1 className={`${styles[1]} ${className}`} {...props}>
        {children}
      </h1>
    );
  }
  if (level === 3) {
    return (
      <h3 className={`${styles[3]} ${className}`} {...props}>
        {children}
      </h3>
    );
  }
  return (
    <h2 className={`${styles[2]} ${className}`} {...props}>
      {children}
    </h2>
  );
};

export const Text: React.FC<HTMLAttributes<HTMLParagraphElement> & { muted?: boolean }> = ({
  muted = false,
  className = "",
  children,
  ...props
}) => {
  return (
    <p className={`text-sm ${muted ? "text-slate-400" : "text-slate-200"} ${className}`} {...props}>
      {children}
    </p>
  );
};

export const Caption: React.FC<HTMLAttributes<HTMLSpanElement>> = ({ className = "", children, ...props }) => {
  return (
    <span className={`text-xs text-slate-500 font-mono ${className}`} {...props}>
      {children}
    </span>
  );
};
