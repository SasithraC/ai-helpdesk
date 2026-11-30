import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { NewTicket, Ticket } from "@/types/ticket";
import { KnowledgeDocument } from "@/types/document";
import { ChatMessage } from "@/types/chat";
import {
  createTicket,
  fetchTicketById,
  fetchTickets,
  patchTicket,
  escalateTicket,
  reopenTicket,
} from "@/services/ticket_service";
import { deleteDocument, fetchDocuments, uploadDocument } from "@/services/document_service";
import { sendChatMessage, triggerInvestigation } from "@/services/chat_service";
import { fetchMeProfile, getStoredUser, logoutUser, LoginResponse } from "@/services/auth_service";

// Each user's chat is saved under their own key, e.g. "helpdesk_chat_kavitha.m@company.com".
// Nothing is saved while nobody is logged in.
const perUserChatStorage = createJSONStorage(() => ({
  getItem: (name: string) => {
    const email = getStoredUser()?.email;
    return email ? localStorage.getItem(`${name}_${email}`) : null;
  },
  setItem: (name: string, value: string) => {
    const email = getStoredUser()?.email;
    if (email) localStorage.setItem(`${name}_${email}`, value);
  },
  removeItem: (name: string) => {
    const email = getStoredUser()?.email;
    if (email) localStorage.removeItem(`${name}_${email}`);
  },
}));

export type Tab = "tickets" | "chat" | "documents";

interface HelpdeskState {
  // UI
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;

  // Auth
  currentUser: LoginResponse | null;
  login: (user: LoginResponse) => Promise<void>;
  logout: () => void;

  // Tickets
  tickets: Ticket[];
  selectedTicket: Ticket | null;
  isTicketsLoading: boolean;
  isTicketActionLoading: boolean;
  selectTicket: (ticket: Ticket) => void;
  createTicket: (newTicket: NewTicket) => Promise<void>;
  investigateTicket: (ticket: Ticket) => Promise<void>;
  resolveTicket: (ticket: Ticket) => Promise<void>;
  escalateTicket: (ticket: Ticket) => Promise<void>;
  reopenTicket: (ticket: Ticket) => Promise<void>;

  // Chat
  messages: ChatMessage[];
  isChatLoading: boolean;
  sendMessage: (text: string) => Promise<void>;
  clearChat: () => void;
  fixFeedback: (message: ChatMessage, fixed: boolean) => Promise<void>;

  // Documents
  documents: KnowledgeDocument[];
  isDocumentsLoading: boolean;
  uploadDocument: (file: File, category: string) => Promise<void>;
  deleteDocument: (doc: KnowledgeDocument) => Promise<void>;

  // Startup
  loadData: () => Promise<void>;
}

const newMessage = (role: ChatMessage["role"], content: string): ChatMessage => ({
  id: `${role.toUpperCase()}-${Date.now()}`,
  role,
  content,
  timestamp: new Date().toISOString(),
});

export const useHelpdeskStore = create<HelpdeskState>()(
  // persist: saves the chat messages in the browser (localStorage) so they survive a page refresh
  persist(
    (set, get) => {
  // Replace one ticket in the list (and in the detail panel) after it changes
  const updateTicket = (updated: Ticket) =>
    set((state) => ({
      tickets: state.tickets.map((t) => (t.id === updated.id ? updated : t)),
      selectedTicket: updated,
    }));

  const addMessage = (message: ChatMessage) => set((state) => ({ messages: [...state.messages, message] }));

  // Runs a ticket action with the loading flag on, and shows an alert if it fails
  const runTicketAction = async (label: string, action: () => Promise<Ticket>) => {
    try {
      set({ isTicketActionLoading: true });
      updateTicket(await action());
    } catch (err: any) {
      alert(`${label} Error: ${err.message}`);
    } finally {
      set({ isTicketActionLoading: false });
    }
  };

  const userName = () => get().currentUser?.full_name || "IT Engineer";

  return {
    // ---------- UI ----------
    activeTab: "tickets",
    setActiveTab: (tab) => set({ activeTab: tab }),

    // ---------- Auth ----------
    currentUser: null,
    login: async (user) => {
      // Load this user's own saved chat (messages are already empty after the previous logout)
      await useHelpdeskStore.persist.rehydrate();
      set({ currentUser: user });
      get().loadData();
    },
    logout: () => {
      // Remove the login first: the chat stays saved under this user's key and comes back at their next login
      logoutUser();
      // Clear the screen, so the next person on this browser doesn't see this user's tickets or chat
      set({ currentUser: null, messages: [], tickets: [], documents: [], selectedTicket: null, activeTab: "tickets" });
    },

    // ---------- Tickets ----------
    tickets: [],
    selectedTicket: null,
    isTicketsLoading: true,
    isTicketActionLoading: false,

    selectTicket: (ticket) => set({ selectedTicket: ticket }),

    createTicket: async (newTicket) => {
      const created = await createTicket(newTicket);
      set((state) => ({ tickets: [created, ...state.tickets], selectedTicket: created }));
    },

    investigateTicket: async (ticket) => {
      set({ activeTab: "chat", isChatLoading: true });
      addMessage(newMessage("user", `Investigate ticket [${ticket.id}]: "${ticket.title}"`));
      try {
        addMessage(await triggerInvestigation(ticket.id));
        // The agent escalates the ticket itself when no runbook covers it or it is an emergency, so reload it
        updateTicket(await fetchTicketById(ticket.id));
      } catch (err: any) {
        addMessage(newMessage("assistant", `Investigation failed: ${err.message}`));
      } finally {
        set({ isChatLoading: false });
      }
    },

    // Resolve ticket via RFC 6902 JSON Patch
    resolveTicket: (ticket) =>
      runTicketAction("JSON Patch", () =>
        patchTicket(ticket, [
          { op: "replace", path: "/status", value: "RESOLVED" },
          {
            op: "add",
            path: "/resolution_notes",
            // Keep any existing notes and add the confirmation below them
            value: [ticket.resolution_notes, `Resolved by ${userName()}.`].filter(Boolean).join("\n\n"),
          },
        ])
      ),

    escalateTicket: (ticket) =>
      runTicketAction("Escalate", () => escalateTicket(ticket, `Manually escalated by ${userName()}.`)),

    reopenTicket: (ticket) => runTicketAction("Reopen", () => reopenTicket(ticket)),

    // ---------- Chat ----------
    messages: [],
    isChatLoading: false,

    clearChat: () => set({ messages: [] }),

    // Chat message. A plain question just gets an answer; a reported problem also gets a new ticket from the agent.
    sendMessage: async (text) => {
      addMessage(newMessage("user", text));
      set({ isChatLoading: true });
      try {
        const reply = await sendChatMessage(text);
        addMessage(reply);
        // The agent raises a ticket when the user reports a problem -> show it in the tickets list
        if (reply.ticket_id) {
          const [tickets, ticket] = await Promise.all([fetchTickets(), fetchTicketById(reply.ticket_id)]);
          set({ tickets, selectedTicket: ticket });
        }
      } catch (err: any) {
        addMessage(newMessage("assistant", `Unable to reach AI service: ${err.message}`));
      } finally {
        set({ isChatLoading: false });
      }
    },

    // User answers "Did this fix your issue?" under an AI reply.
    // Yes -> ticket RESOLVED (JSON Patch), No -> ticket ESCALATED. The AI never resolves a ticket by itself.
    fixFeedback: async (message, fixed) => {
      if (!message.ticket_id) return;
      try {
        const ticket = await fetchTicketById(message.ticket_id);
        const updated = fixed
          ? await patchTicket(ticket, [
              { op: "replace", path: "/status", value: "RESOLVED" },
              {
                op: "add",
                path: "/resolution_notes",
                value: `Fixed using the AI suggested steps (confirmed by ${userName()}).\n\n${message.content}`,
              },
            ])
          : await escalateTicket(ticket, `The AI suggested fix did not work (reported by ${userName()}).`);

        updateTicket(updated);
        // Remember the new status on the message so the buttons disappear
        set((state) => ({
          messages: state.messages.map((m) => (m.id === message.id ? { ...m, ticket_status: updated.status } : m)),
        }));
      } catch (err: any) {
        alert(`Could not update ticket: ${err.message}`);
      }
    },

    // ---------- Documents ----------
    documents: [],
    isDocumentsLoading: true,

    uploadDocument: async (file, category) => {
      const uploaded = await uploadDocument(file, category);
      set((state) => ({ documents: [uploaded, ...state.documents] }));
    },

    deleteDocument: async (doc) => {
      await deleteDocument(doc);
      set((state) => ({ documents: state.documents.filter((d) => d.id !== doc.id) }));
    },

    // ---------- Startup: load tickets, documents and the saved login ----------
    loadData: async () => {
      // Restore the saved chat from localStorage (only in the browser, after the page has loaded)
      await useHelpdeskStore.persist.rehydrate();

      // Not logged in -> nothing to load, the login screen is shown
      const user = getStoredUser();
      if (!user) {
        set({ currentUser: null, isTicketsLoading: false, isDocumentsLoading: false });
        return;
      }
      // Check the saved token is still valid (an expired token gets a 401 and the user is logged out)
      await fetchMeProfile().catch((err) => console.error("Could not verify login:", err));

      set({ isTicketsLoading: true, isDocumentsLoading: true, currentUser: user });

      const [tickets, documents] = await Promise.all([
        fetchTickets().catch((err) => {
          console.error("Failed to load tickets:", err);
          return [] as Ticket[];
        }),
        fetchDocuments().catch((err) => {
          console.error("Failed to load documents:", err);
          return [] as KnowledgeDocument[];
        }),
      ]);

      set((state) => ({
        tickets,
        documents,
        selectedTicket: state.selectedTicket ?? tickets[0] ?? null,
        isTicketsLoading: false,
        isDocumentsLoading: false,
      }));
    },
  };
    },
    {
      name: "helpdesk_chat",                                // localStorage key (+ "_<email>")
      storage: perUserChatStorage,                          // one saved chat per user
      partialize: (state) => ({ messages: state.messages }), // save only the chat, nothing else
      skipHydration: true,                                  // restore in loadData(), after the page loads in the browser
    }
  )
);
