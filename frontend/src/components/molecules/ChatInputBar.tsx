import React, { useState, KeyboardEvent } from "react";
import { Send } from "lucide-react";
import { Button } from "../atoms/Button";

export interface ChatInputBarProps {
  onSend: (message: string) => void;
  isLoading?: boolean;
  placeholder?: string;
}

export const ChatInputBar: React.FC<ChatInputBarProps> = ({
  onSend,
  isLoading = false,
  placeholder = "Ask a question, paste error log, or type /investigate...",
}) => {
  const [input, setInput] = useState("");

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    onSend(input.trim());
    setInput("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex items-center gap-2 p-2 bg-slate-900 border border-slate-800 rounded-xl">
      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={isLoading}
        className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
      />
      <Button
        variant="primary"
        size="md"
        isLoading={isLoading}
        onClick={handleSend}
        disabled={!input.trim() || isLoading}
        className="rounded-lg px-3.5"
      >
        <Send className="w-4 h-4" />
      </Button>
    </div>
  );
};
