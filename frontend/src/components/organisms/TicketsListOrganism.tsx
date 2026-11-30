import React, { useState, useMemo } from "react";
import { Ticket } from "@/types/ticket";
import { SearchBar } from "../molecules/SearchBar";
import { FilterStatus, StatusFilterTabs } from "../molecules/StatusFilterTabs";
import { TicketCardItem } from "../molecules/TicketCardItem";
import { Spinner } from "../atoms/Spinner";
import { Button } from "../atoms/Button";
import { Plus } from "lucide-react";

export interface TicketsListOrganismProps {
  tickets: Ticket[];
  selectedTicket: Ticket | null;
  onSelectTicket: (ticket: Ticket) => void;
  onNewTicket: () => void;
  isLoading?: boolean;
}

export const TicketsListOrganism: React.FC<TicketsListOrganismProps> = ({
  tickets,
  selectedTicket,
  onSelectTicket,
  onNewTicket,
  isLoading = false,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("ALL");

  const counts = useMemo(() => {
    const res: Record<FilterStatus, number> = {
      ALL: tickets.length,
      OPEN: 0,
      IN_PROGRESS: 0,
      RESOLVED: 0,
      ESCALATED: 0,
    };
    tickets.forEach((t) => {
      const s = t.status.toUpperCase() as FilterStatus;
      if (res[s] !== undefined) res[s]++;
    });
    return res;
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const matchesStatus = statusFilter === "ALL" || t.status.toUpperCase() === statusFilter;
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.requester_name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);

      return matchesStatus && matchesSearch;
    });
  }, [tickets, statusFilter, search]);

  return (
    <div className="flex flex-col h-full space-y-3">
      {/* Search Bar + New Ticket */}
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <SearchBar value={search} onChange={setSearch} placeholder="Search tickets by ID, title, person..." />
        </div>
        <Button variant="primary" size="md" onClick={onNewTicket} className="whitespace-nowrap">
          <Plus className="w-4 h-4" />
          <span>New Ticket</span>
        </Button>
      </div>

      {/* Filter Tabs */}
      <StatusFilterTabs currentStatus={statusFilter} onChange={setStatusFilter} counts={counts} />

      {/* Tickets Scrollable List */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar min-h-[400px]">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-2">
            <Spinner size="lg" />
            <span className="text-xs text-slate-400 font-mono">Loading tickets from database...</span>
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="py-16 text-center text-slate-500 text-xs">
            No tickets match your filter criteria.
          </div>
        ) : (
          filteredTickets.map((ticket) => (
            <TicketCardItem
              key={ticket.id}
              ticket={ticket}
              isSelected={selectedTicket?.id === ticket.id}
              onSelect={onSelectTicket}
            />
          ))
        )}
      </div>
    </div>
  );
};
