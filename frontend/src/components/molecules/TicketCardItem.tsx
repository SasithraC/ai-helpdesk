import React from "react";
import { Ticket } from "@/types/ticket";
import { Badge } from "../atoms/Badge";
import { Card } from "../atoms/Card";
import { Caption, Text } from "../atoms/Typography";
import { Clock, User } from "lucide-react";

export interface TicketCardItemProps {
  ticket: Ticket;
  isSelected?: boolean;
  onSelect: (ticket: Ticket) => void;
}

export const TicketCardItem: React.FC<TicketCardItemProps> = ({ ticket, isSelected = false, onSelect }) => {
  const getStatusVariant = (status: string) => {
    switch (status.toUpperCase()) {
      case "OPEN":
        return "open";
      case "IN_PROGRESS":
        return "in_progress";
      case "RESOLVED":
        return "resolved";
      case "ESCALATED":
        return "escalated";
      default:
        return "default";
    }
  };

  const getPriorityVariant = (p: string) => {
    switch (p.toUpperCase()) {
      case "CRITICAL":
        return "critical";
      case "HIGH":
        return "high";
      case "MEDIUM":
        return "medium";
      default:
        return "low";
    }
  };

  return (
    <Card
      hoverEffect
      onClick={() => onSelect(ticket)}
      className={`p-3.5 transition-all ${
        isSelected
          ? "border-indigo-500 bg-indigo-950/20 ring-1 ring-indigo-500/50 shadow-md shadow-indigo-500/10"
          : "border-slate-800 hover:border-slate-700"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <Caption className="text-indigo-400 font-bold">{ticket.id}</Caption>
          <span className="text-[11px] text-slate-500 font-mono">[{ticket.category}]</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant={getPriorityVariant(ticket.priority)} size="sm">
            {ticket.priority}
          </Badge>
          <Badge variant={getStatusVariant(ticket.status)} size="sm">
            {ticket.status}
          </Badge>
        </div>
      </div>

      <h4 className="text-sm font-medium text-slate-100 line-clamp-2 mb-2 group-hover:text-indigo-300">
        {ticket.title}
      </h4>

      <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/80">
        <div className="flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-slate-500" />
          <span className="truncate max-w-[140px]">{ticket.requester_name}</span>
        </div>
        <div className="flex items-center gap-1 text-slate-500 font-mono text-[11px]">
          <Clock className="w-3 h-3" />
          <span>{new Date(ticket.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      </div>
    </Card>
  );
};
