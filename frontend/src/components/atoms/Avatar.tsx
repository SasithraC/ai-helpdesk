import React from "react";

export interface AvatarProps {
  name: string;
  isAi?: boolean;
  size?: "sm" | "md" | "lg";
}

export const Avatar: React.FC<AvatarProps> = ({ name, isAi = false, size = "md" }) => {
  const sizeMap = {
    sm: "w-7 h-7 text-xs",
    md: "w-9 h-9 text-sm",
    lg: "w-11 h-11 text-base",
  };

  const getInitials = (n: string) => {
    const parts = n.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (n.slice(0, 2) || "U").toUpperCase();
  };

  if (isAi) {
    return (
      <div
        className={`${sizeMap[size]} rounded-full bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center font-bold shadow-md shadow-indigo-500/20`}
      >
        AI
      </div>
    );
  }

  return (
    <div
      className={`${sizeMap[size]} rounded-full bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center font-medium`}
    >
      {getInitials(name)}
    </div>
  );
};
