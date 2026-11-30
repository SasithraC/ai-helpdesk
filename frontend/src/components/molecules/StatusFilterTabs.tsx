import React from "react";

export type FilterStatus = "ALL" | "OPEN" | "IN_PROGRESS" | "RESOLVED" | "ESCALATED";

export interface StatusFilterTabsProps {
  currentStatus: FilterStatus;
  onChange: (status: FilterStatus) => void;
  counts?: Record<FilterStatus, number>;
}

export const StatusFilterTabs: React.FC<StatusFilterTabsProps> = ({ currentStatus, onChange, counts }) => {
  const tabs: { label: string; value: FilterStatus }[] = [
    { label: "All Tickets", value: "ALL" },
    { label: "Open", value: "OPEN" },
    { label: "In Progress", value: "IN_PROGRESS" },
    { label: "Resolved", value: "RESOLVED" },
    { label: "Escalated", value: "ESCALATED" },
  ];

  return (
    <div className="flex items-center space-x-1.5 p-1 bg-slate-950/60 border border-slate-800 rounded-lg overflow-x-auto">
      {tabs.map((tab) => {
        const isActive = currentStatus === tab.value;
        const count = counts ? counts[tab.value] : undefined;
        return (
          <button
            key={tab.value}
            onClick={() => onChange(tab.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap flex items-center gap-1.5 ${
              isActive
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
            }`}
          >
            {tab.label}
            {count !== undefined && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  isActive ? "bg-indigo-700 text-white" : "bg-slate-800 text-slate-400"
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
