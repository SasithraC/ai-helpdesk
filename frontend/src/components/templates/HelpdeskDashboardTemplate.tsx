import React, { useState } from "react";
import { useHelpdeskStore } from "@/store/helpdeskStore";
import { NavbarOrganism } from "../organisms/NavbarOrganism";
import { TicketsListOrganism } from "../organisms/TicketsListOrganism";
import { TicketDetailOrganism } from "../organisms/TicketDetailOrganism";
import { ChatWindowOrganism } from "../organisms/ChatWindowOrganism";
import { DocumentLibraryOrganism } from "../organisms/DocumentLibraryOrganism";
import { McpInspectorModal } from "../organisms/McpInspectorModal";
import { LoginModal } from "../organisms/LoginModal";
import { CreateTicketModal } from "../organisms/CreateTicketModal";

export const HelpdeskDashboardTemplate: React.FC = () => {
  // All app data & actions come from the Zustand store
  const store = useHelpdeskStore();

  // Modal open/close state only matters inside this layout, so it stays local
  const [isMcpOpen, setIsMcpOpen] = useState(false);
  const [isCreateTicketOpen, setIsCreateTicketOpen] = useState(false);
  const openCount = store.tickets.filter((t) => t.status === "OPEN").length;
  const isItAgent = store.currentUser?.role === "IT_AGENT";

  // Not logged in -> only the login screen (it can't be closed)
  if (!store.currentUser) {
    // Still checking the saved login on page load -> show nothing yet (avoids a flash of the login screen)
    if (store.isTicketsLoading) return <div className="min-h-screen bg-slate-950" />;
    return (
      <div className="min-h-screen bg-slate-950">
        <LoginModal isOpen onSuccess={store.login} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navbar Organism */}
      <NavbarOrganism
        activeTab={store.activeTab}
        onTabChange={store.setActiveTab}
        openTicketCount={openCount}
        onOpenMcp={() => setIsMcpOpen(true)}
        currentUser={store.currentUser}
        onLogout={store.logout}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 overflow-hidden">
        {store.activeTab === "tickets" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
            {/* Left Column: Tickets List (5 cols) */}
            <div className="lg:col-span-5 h-full overflow-hidden">
              <TicketsListOrganism
                tickets={store.tickets}
                selectedTicket={store.selectedTicket}
                onSelectTicket={store.selectTicket}
                onNewTicket={() => setIsCreateTicketOpen(true)}
                isLoading={store.isTicketsLoading}
              />
            </div>

            {/* Right Column: Ticket Detail & HATEOAS Actions (7 cols) */}
            <div className="lg:col-span-7 h-full overflow-hidden">
              <TicketDetailOrganism
                ticket={store.selectedTicket}
                onInvestigate={store.investigateTicket}
                onResolveWithPatch={store.resolveTicket}
                onEscalate={store.escalateTicket}
                onReopen={store.reopenTicket}
                isActionLoading={store.isTicketActionLoading}
              />
            </div>
          </div>
        )}

        {store.activeTab === "chat" && (
          <div className="h-[calc(100vh-140px)]">
            <ChatWindowOrganism
              messages={store.messages}
              onSendMessage={store.sendMessage}
              onFixFeedback={store.fixFeedback}
              onClearChat={store.clearChat}
              isLoading={store.isChatLoading}
            />
          </div>
        )}

        {store.activeTab === "documents" && (
          <div className="h-[calc(100vh-140px)] overflow-y-auto pr-1 custom-scrollbar">
            <DocumentLibraryOrganism
              documents={store.documents}
              onUpload={store.uploadDocument}
              onDelete={store.deleteDocument}
              canManage={isItAgent}
              isLoading={store.isDocumentsLoading}
            />
          </div>
        )}
      </main>

      {/* MCP Tools Live Inspector Modal (IT agents only) */}
      {isItAgent && <McpInspectorModal isOpen={isMcpOpen} onClose={() => setIsMcpOpen(false)} />}

      {/* Raise New Ticket Modal */}
      <CreateTicketModal
        isOpen={isCreateTicketOpen}
        requesterName={store.currentUser.full_name}
        onClose={() => setIsCreateTicketOpen(false)}
        onCreate={store.createTicket}
      />
    </div>
  );
};
