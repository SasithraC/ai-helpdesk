import React, { useState } from "react";
import { request } from "@/services/api_client";
import { Card } from "../atoms/Card";
import { Button } from "../atoms/Button";
import { Badge } from "../atoms/Badge";
import { Heading, Text, Caption } from "../atoms/Typography";
import { X, Cpu, Play, CheckCircle2, Terminal } from "lucide-react";

export interface McpInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MCP_TOOLS = [
  {
    name: "get_ticket",
    desc: "Fetch ticket symptoms, error logs, and current status from PostgreSQL.",
    params: { ticket_id: "INC-1001" },
  },
  {
    name: "check_user_account",
    desc: "Query Active Directory for employee status (ACTIVE/LOCKED) and MFA state.",
    params: { email: "kavitha.m@company.com" },
  },
  {
    name: "run_system_diagnostics",
    desc: "Simulate network latency, ping to VPN gateway, and MTU check.",
    params: { target: "vpn.internal.company.com", diagnostic_type: "ping" },
  },
  {
    name: "unlock_user_account",
    desc: "Safely unlocks an employee Active Directory account in the database.",
    params: { email: "sarah.jenkins@company.com" },
  },
  {
    name: "apply_ticket_patch",
    desc: "Apply RFC 6902 JSON Patch operations to update ticket status and notes.",
    params: {
      ticket_id: "INC-1001",
      patch_operations: [{ op: "replace", path: "/status", value: "RESOLVED" }],
    },
  },
  {
    name: "escalate_ticket",
    desc: "Escalate high-severity hardware or security incidents to Tier-2 / Tier-3.",
    params: { ticket_id: "INC-1005", tier: "Hardware-RMA", reason: "Battery swelling" },
  },
  {
    name: "create_ticket",
    desc: "Raise a new ticket for an employee who reported a problem in the chat.",
    params: {
      requester_email: "kavitha.m@company.com",
      title: "Outlook crashes on attachments",
      description: "Outlook closes every time I open a PDF attachment",
      category: "Software",
      priority: "MEDIUM",
    },
  },
];

export const McpInspectorModal: React.FC<McpInspectorModalProps> = ({ isOpen, onClose }) => {
  const [selectedTool, setSelectedTool] = useState(MCP_TOOLS[0]);
  const [executing, setExecuting] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  if (!isOpen) return null;

  const handleTestTool = async () => {
    try {
      setExecuting(true);
      setTestResult(null);
      const data = await request<{ result: any }>("/mcp/call", {
        method: "POST",
        body: JSON.stringify({
          tool_name: selectedTool.name,
          arguments: selectedTool.params,
        }),
      });
      setTestResult(data.result);
    } catch (e: any) {
      setTestResult({ error: e.message });
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-950/60 border border-emerald-800/60 text-emerald-400 rounded-lg">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">Model Context Protocol (MCP) Server</h3>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                  JSON-RPC 2.0
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Standardized enterprise tool interface exposing database, Active Directory, and diagnostics.
              </p>
            </div>
          </div>

          <Button variant="ghost" size="sm" onClick={onClose} className="p-1">
            <X className="w-5 h-5 text-slate-400" />
          </Button>
        </div>

        {/* Content Body: Split View */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left: Tools List (5 cols) */}
          <div className="md:col-span-5 p-4 border-r border-slate-800 space-y-2 overflow-y-auto custom-scrollbar">
            <Caption className="text-slate-400 uppercase font-semibold text-[11px] block mb-2">
              Registered MCP Tools ({MCP_TOOLS.length})
            </Caption>

            {MCP_TOOLS.map((t) => (
              <button
                key={t.name}
                onClick={() => {
                  setSelectedTool(t);
                  setTestResult(null);
                }}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  selectedTool.name === t.name
                    ? "bg-indigo-950/40 border-indigo-500/80 text-white shadow-md shadow-indigo-500/10"
                    : "bg-slate-950/40 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/40"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono font-bold text-indigo-400">{t.name}()</span>
                  <Badge variant="default" size="sm">
                    TOOL
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-400 line-clamp-2">{t.desc}</p>
              </button>
            ))}
          </div>

          {/* Right: Selected Tool Details & Live Execution (7 cols) */}
          <div className="md:col-span-7 p-5 flex flex-col space-y-4 overflow-y-auto custom-scrollbar bg-slate-950/40">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-sm font-mono font-bold text-slate-100">{selectedTool.name}</h4>
                <Button variant="primary" size="sm" onClick={handleTestTool} isLoading={executing}>
                  <Play className="w-3.5 h-3.5 mr-1" />
                  <span>Execute MCP Call</span>
                </Button>
              </div>
              <p className="text-xs text-slate-400">{selectedTool.desc}</p>
            </div>

            {/* Request Arguments Payload */}
            <div>
              <Caption className="text-slate-400 uppercase font-semibold text-[10px] block mb-1">
                Input Arguments (JSON Schema):
              </Caption>
              <pre className="p-3 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-emerald-400 overflow-x-auto">
                {JSON.stringify(selectedTool.params, null, 2)}
              </pre>
            </div>

            {/* Execution Result Box */}
            <div className="flex-1">
              <Caption className="text-slate-400 uppercase font-semibold text-[10px] block mb-1">
                Live Output from MCP Server:
              </Caption>
              <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-lg min-h-[140px] text-xs font-mono text-indigo-300 overflow-x-auto">
                {executing ? (
                  <span className="text-slate-400 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
                    Dispatching JSON-RPC request to MCP Server...
                  </span>
                ) : testResult ? (
                  <pre>{JSON.stringify(testResult, null, 2)}</pre>
                ) : (
                  <span className="text-slate-500">
                    Click 'Execute MCP Call' to send a live JSON-RPC request to the tool.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono">
          <span>Transport: HTTP /api/v1/mcp</span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close Inspector
          </Button>
        </div>
      </div>
    </div>
  );
};
