import React, { useEffect, useRef } from "react";
import { ChatMessage } from "@/types/chat";
import { ChatBubble } from "../molecules/ChatBubble";
import { ChatInputBar } from "../molecules/ChatInputBar";
import { Heading, Text } from "../atoms/Typography";
import { Sparkles, Trash2 } from "lucide-react";

export interface ChatWindowOrganismProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onFixFeedback: (message: ChatMessage, fixed: boolean) => Promise<void>;
  onClearChat: () => void;
  isLoading?: boolean;
}

export const ChatWindowOrganism: React.FC<ChatWindowOrganismProps> = ({
  messages,
  onSendMessage,
  onFixFeedback,
  onClearChat,
  isLoading = false,
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const quickPrompts = [
    "How to fix Cisco VPN Error 412?",
    "Okta MFA 6-digit code invalid",
    "Pre-approved developer software list",
    "Corp-Secure-WiFi keeps disconnecting",
  ];

  return (
    <div className="flex flex-col h-full bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
      {/* Chat Top Banner */}
      <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-950/60 border border-indigo-800/60 text-indigo-400 rounded-lg">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-100">AI IT Support Engineer</h3>
            <p className="text-[11px] text-slate-400 font-mono">LangGraph Agent • Pinecone RAG • MCP Tools</p>
          </div>
        </div>

        <button
          onClick={onClearChat}
          disabled={messages.length === 0 || isLoading}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-400 disabled:opacity-40 disabled:hover:text-slate-400 transition-colors"
          title="Clear this chat"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear chat</span>
        </button>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 p-5 overflow-y-auto space-y-4 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500">
            <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-indigo-400 mb-3">
              <Sparkles className="w-6 h-6" />
            </div>
            <Heading level={2} className="text-slate-200 text-sm mb-1">
              Welcome to the AI IT Helpdesk
            </Heading>
            <Text muted className="text-xs max-w-md mb-4">
              Ask any IT troubleshooting question, or click a ticket from the Incidents tab to start an autonomous
              investigation.
            </Text>

            {/* Quick Prompts */}
            <div className="flex flex-wrap justify-center gap-2 max-w-lg">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => onSendMessage(prompt)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-xs text-slate-300 transition-all text-left"
                >
                  "{prompt}"
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => <ChatBubble key={msg.id} message={msg} onFixFeedback={onFixFeedback} />)
        )}

        {isLoading && (
          <div className="flex items-center gap-3 text-slate-400 text-xs font-mono py-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-ping" />
            <span>AI agent is checking MCP tools, searching runbooks in Pinecone and writing a diagnosis...</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input Bar */}
      <div className="p-3.5 bg-slate-950/80 border-t border-slate-800">
        <ChatInputBar onSend={onSendMessage} isLoading={isLoading} />
      </div>
    </div>
  );
};
