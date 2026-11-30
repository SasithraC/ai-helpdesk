import React, { useState } from "react";
import { ChatMessage } from "@/types/chat";
import { Avatar } from "../atoms/Avatar";
import { CheckCircle, ChevronDown, ChevronRight, Cpu, ArrowUpRight } from "lucide-react";
import { Button } from "../atoms/Button";

export interface ChatBubbleProps {
  message: ChatMessage;
  onFixFeedback?: (message: ChatMessage, fixed: boolean) => Promise<void>;
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({ message, onFixFeedback }) => {
  const isAi = message.role === "assistant";
  const [showTrace, setShowTrace] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Ask "did this fix it?" only for an AI reply about a ticket that is still open
  const askForFeedback =
    isAi && !!message.ticket_id && ["OPEN", "IN_PROGRESS"].includes(message.ticket_status || "") && !!onFixFeedback;

  const sendFeedback = async (fixed: boolean) => {
    setIsSaving(true);
    await onFixFeedback?.(message, fixed);
    setIsSaving(false);
  };

  return (
    <div className={`flex gap-3 ${isAi ? "justify-start" : "justify-end"} mb-4`}>
      {isAi && <Avatar name="AI" isAi size="md" />}

      <div className={`max-w-[85%] md:max-w-[75%] space-y-2`}>
        {/* Expandable Thought Trace if AI */}
        {isAi && message.steps_log && message.steps_log.length > 0 && (
          <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-xs font-mono">
            <button
              onClick={() => setShowTrace(!showTrace)}
              className="flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 transition-colors w-full text-left font-semibold"
            >
              <Cpu className="w-3.5 h-3.5 text-indigo-400" />
              <span>AI Investigation Trace ({message.steps_log.length} steps)</span>
              {showTrace ? <ChevronDown className="w-3.5 h-3.5 ml-auto" /> : <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
            </button>

            {showTrace && (
              <div className="mt-2 space-y-1.5 pl-2 border-l border-indigo-500/30">
                {message.steps_log.map((step, idx) => (
                  <div key={idx} className="text-slate-300 flex items-start gap-1.5">
                    <span className="text-indigo-500 font-bold">›</span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Message Bubble */}
        <div
          className={`p-3.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
            isAi
              ? "bg-slate-900 border border-slate-800 text-slate-100 shadow-md"
              : "bg-indigo-600 text-white rounded-tr-none shadow-sm shadow-indigo-600/20"
          }`}
        >
          {message.content}
        </div>

        {/* Did the AI fix work? The user decides, the frontend updates the ticket */}
        {askForFeedback && (
          <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg space-y-2">
            <p className="text-xs text-slate-300">Did this fix your issue ({message.ticket_id})?</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" isLoading={isSaving} onClick={() => sendFeedback(true)} className="text-emerald-400">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Yes, resolve ticket</span>
              </Button>
              <Button variant="outline" size="sm" isLoading={isSaving} onClick={() => sendFeedback(false)} className="text-rose-400 border-rose-800/60">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>No, escalate</span>
              </Button>
            </div>
          </div>
        )}

        {isAi && message.ticket_id && ["RESOLVED", "ESCALATED"].includes(message.ticket_status || "") && (
          <div className="text-[11px] font-mono text-slate-400 px-1">
            Ticket {message.ticket_id}: <span className="text-indigo-300">{message.ticket_status}</span>
          </div>
        )}

        <div className={`text-[10px] text-slate-500 font-mono px-1 ${isAi ? "text-left" : "text-right"}`}>
          {new Date(message.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>

      {!isAi && <Avatar name="You" size="md" />}
    </div>
  );
};
