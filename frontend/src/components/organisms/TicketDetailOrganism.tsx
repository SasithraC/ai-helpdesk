import React, { useState } from "react";
import { Ticket } from "@/types/ticket";
import { Badge } from "../atoms/Badge";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { Caption, Heading, Text } from "../atoms/Typography";
import { Sparkles, CheckCircle, ArrowUpRight, RotateCcw, Link2, User, Building, Mail } from "lucide-react";

export interface TicketDetailOrganismProps {
  ticket: Ticket | null;
  onInvestigate: (ticket: Ticket) => void;
  onResolveWithPatch: (ticket: Ticket) => Promise<void>;
  onEscalate: (ticket: Ticket) => Promise<void>;
  onReopen: (ticket: Ticket) => Promise<void>;
  isActionLoading?: boolean;
}

export const TicketDetailOrganism: React.FC<TicketDetailOrganismProps> = ({
  ticket,
  onInvestigate,
  onResolveWithPatch,
  onEscalate,
  onReopen,
  isActionLoading = false,
}) => {
  const [showHateoas, setShowHateoas] = useState(false);

  if (!ticket) {
    return (
      <Card className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 border-dashed">
        <div className="w-12 h-12 rounded-full bg-slate-800/80 flex items-center justify-center text-slate-400 mb-3">
          <Sparkles className="w-6 h-6 text-slate-500" />
        </div>
        <Heading level={2} className="text-slate-300 text-sm mb-1">
          Select an IT Incident
        </Heading>
        <Text muted className="text-xs max-w-sm">
          Click any ticket from the left column to view incident error logs, inspect Active Directory credentials, or
          trigger an autonomous AI investigation.
        </Text>
      </Card>
    );
  }

  const isResolved = ticket.status === "RESOLVED";
  const isEscalated = ticket.status === "ESCALATED";

  return (
    <Card className="h-full flex flex-col space-y-4 overflow-y-auto">
      {/* Top Header */}
      <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-bold text-indigo-400 font-mono">{ticket.id}</span>
            <span className="text-xs text-slate-400 font-mono">[{ticket.category}]</span>
          </div>
          <Heading level={2} className="text-base text-slate-100">
            {ticket.title}
          </Heading>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={ticket.priority.toLowerCase() as any} size="md">
            {ticket.priority}
          </Badge>
          <Badge variant={ticket.status.toLowerCase() as any} size="md">
            {ticket.status}
          </Badge>
        </div>
      </div>

      {/* Incident Description */}
      <div className="space-y-1.5">
        <Caption className="text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
          Incident Description & Error Logs
        </Caption>
        <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-lg text-sm text-slate-200 leading-relaxed font-sans">
          {ticket.description}
        </div>
      </div>

      {/* Employee / Active Directory Profile */}
      <div className="p-3 bg-slate-950/50 border border-slate-800/80 rounded-lg space-y-2">
        <Caption className="text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
          Requester Identity (Active Directory)
        </Caption>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <User className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-medium truncate">{ticket.requester_name}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-400">
            <Mail className="w-3.5 h-3.5 text-slate-500" />
            <span className="truncate">{ticket.requester_email}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-400">
            <Building className="w-3.5 h-3.5 text-slate-500" />
            <span className="truncate">{ticket.department}</span>
          </div>
        </div>
      </div>

      {/* Resolution Notes (if any) */}
      {ticket.resolution_notes && (
        <div className="p-3.5 bg-emerald-950/30 border border-emerald-800/40 rounded-lg space-y-1">
          <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider font-mono">
            Resolution Notes
          </span>
          <p className="text-xs text-emerald-200 leading-relaxed whitespace-pre-wrap">{ticket.resolution_notes}</p>
        </div>
      )}

      {/* Action Buttons (Driven by HATEOAS State) */}
      <div className="pt-2 space-y-2">
        <Caption className="text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
          Available System Actions (HATEOAS Enabled)
        </Caption>
        <div className="flex flex-wrap gap-2">
          {/* AI Investigation Trigger */}
          <Button
            variant="primary"
            size="md"
            onClick={() => onInvestigate(ticket)}
            isLoading={isActionLoading}
            className="flex-1 min-w-[200px]"
          >
            <Sparkles className="w-4 h-4 text-indigo-200" />
            <span>Investigate with AI Agent</span>
          </Button>

          {/* RFC 6902 JSON Patch Action */}
          {!isResolved && (
            <Button
              variant="secondary"
              size="md"
              onClick={() => onResolveWithPatch(ticket)}
              isLoading={isActionLoading}
              className="text-emerald-400 hover:text-emerald-300 border-emerald-800/60"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Resolve via JSON Patch</span>
            </Button>
          )}

          {/* Escalate */}
          {!isEscalated && !isResolved && (
            <Button
              variant="outline"
              size="md"
              onClick={() => onEscalate(ticket)}
              isLoading={isActionLoading}
              className="text-rose-400 hover:text-rose-300 border-rose-800/60"
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>Escalate to Tier-2</span>
            </Button>
          )}

          {/* Reopen */}
          {isResolved && (
            <Button
              variant="secondary"
              size="md"
              onClick={() => onReopen(ticket)}
              isLoading={isActionLoading}
              className="text-amber-400 hover:text-amber-300"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reopen Ticket</span>
            </Button>
          )}
        </div>
      </div>

      {/* HATEOAS Inspector (Educational for Class) */}
      <div className="pt-2 border-t border-slate-800 mt-auto">
        <button
          onClick={() => setShowHateoas(!showHateoas)}
          className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 transition-colors font-mono"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>{showHateoas ? "Hide HATEOAS _links JSON" : "Inspect HATEOAS _links (REST Level 3)"}</span>
        </button>

        {showHateoas && ticket._links && (
          <pre className="mt-2 p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-[11px] font-mono text-indigo-300 overflow-x-auto">
            {JSON.stringify(ticket._links, null, 2)}
          </pre>
        )}
      </div>
    </Card>
  );
};
