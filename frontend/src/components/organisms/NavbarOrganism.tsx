import React from "react";
import { Server, Sparkles, Cpu, User, LogIn, LogOut } from "lucide-react";
import { LoginResponse } from "@/services/auth_service";

export interface NavbarOrganismProps {
  activeTab: "tickets" | "chat" | "documents";
  onTabChange: (tab: "tickets" | "chat" | "documents") => void;
  openTicketCount?: number;
  onOpenMcp?: () => void;
  currentUser?: LoginResponse | null;
  onOpenLogin?: () => void;
  onLogout?: () => void;
}

export const NavbarOrganism: React.FC<NavbarOrganismProps> = ({
  activeTab,
  onTabChange,
  openTicketCount = 0,
  onOpenMcp,
  currentUser,
  onOpenLogin,
  onLogout,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 px-6 py-3.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Brand / Logo */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-white tracking-tight">AI IT Helpdesk</h1>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-950/60 text-indigo-400 border border-indigo-800/60">
                FastAPI + JWT + MCP
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Autonomous Tier-1 Enterprise IT Support</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-1">
          <button
            onClick={() => onTabChange("tickets")}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-2 ${
              activeTab === "tickets"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>Incidents & Tickets</span>
            {openTicketCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {openTicketCount}
              </span>
            )}
          </button>

          <button
            onClick={() => onTabChange("chat")}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-2 ${
              activeTab === "chat"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>AI Copilot & Investigation</span>
          </button>

          <button
            onClick={() => onTabChange("documents")}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-2 ${
              activeTab === "documents"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>Knowledge Base (Runbooks)</span>
          </button>
        </nav>

        {/* System & Auth Status */}
        <div className="hidden lg:flex items-center gap-3 text-xs">
          {/* MCP Tools Inspector Button (IT support staff only) */}
          {currentUser?.role === "IT_AGENT" && (
            <button
              onClick={onOpenMcp}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-600/60 text-emerald-400 font-mono text-[11px] transition-all cursor-pointer shadow-sm"
              title="Click to inspect MCP Server tools"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              <span>MCP Tools (7)</span>
            </button>
          )}

          {/* JWT User Profile / Login Button */}
          {currentUser ? (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-indigo-800/80 text-xs">
              <div className="w-2 h-2 rounded-full bg-indigo-400" />
              <User className="w-3.5 h-3.5 text-indigo-400" />
              <span className="text-slate-200 font-medium truncate max-w-[120px]">
                {currentUser.full_name}
              </span>
              <span className="text-[10px] font-mono text-indigo-300">
                {currentUser.role === "IT_AGENT" ? "IT Agent" : "Employee"}
              </span>
              <button
                onClick={onLogout}
                className="text-slate-500 hover:text-rose-400 transition-colors ml-1 p-0.5"
                title="Log out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenLogin}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs transition-all shadow-sm"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
