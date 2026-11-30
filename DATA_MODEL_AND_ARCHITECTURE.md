# AI IT Helpdesk Automation — Data Model & System Architecture Specification

> **Version:** 1.0.0  
> **Status:** Completed & Active  
> **Tech Stack:** Python FastAPI, Next.js 14, Tailwind CSS, PostgreSQL / SQLite, Grok (xAI), Pinecone, MCP  

---

## 1. Enterprise Data Models (Database Schema)

### 1.1 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ TICKETS : "submits / requests"
    TICKETS ||--o{ CHAT_MESSAGES : "investigated_by"
    DOCUMENTS ||--o{ CHAT_MESSAGES : "cited_by_rag"

    USERS {
        string id PK "EMP-101"
        string email UK "kavitha.m@company.com"
        string full_name "Kavitha Murugan"
        string department "Payments Engineering"
        string account_status "ACTIVE | LOCKED | SUSPENDED"
        boolean mfa_enrolled "true / false"
        string manager_email "suresh.k@company.com"
        datetime created_at
    }

    TICKETS {
        string id PK "INC-1001"
        string title "Cisco AnyConnect VPN Error 412"
        text description "Full error logs and user report"
        string category "Network | IAM | Hardware | Software | Security"
        string priority "LOW | MEDIUM | HIGH | CRITICAL"
        string status "OPEN | IN_PROGRESS | RESOLVED | ESCALATED"
        string requester_email FK "kavitha.m@company.com"
        string requester_name "Kavitha Murugan"
        string department "Payments Engineering"
        text resolution_notes "Root cause and remediation log"
        datetime created_at
        datetime updated_at
    }

    DOCUMENTS {
        string id PK "RUN-NET-001"
        string title "Cisco AnyConnect VPN Troubleshooting"
        string filename "vpn_troubleshooting_guide.md"
        string category "Network | IAM | Hardware | Software | Security"
        integer file_size_bytes "1248"
        text content "Full markdown text indexed into Pinecone"
        datetime created_at
    }

    CHAT_MESSAGES {
        string id PK "MSG-A1B2C3"
        string role "user | assistant | system"
        text content "Message body or AI diagnosis"
        string ticket_id FK "INC-1001 (optional)"
        text thought_trace "JSON-encoded array of agent reasoning steps"
        datetime timestamp
    }
```

---

### 1.2 Table Schema Definitions

#### Table 1: `users` (Active Directory / Identity Store)
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(50)` | Primary Key | Unique Employee Identifier (e.g., `EMP-101`) |
| `email` | `VARCHAR(100)` | Unique, Not Null, Index | Corporate Email address |
| `full_name` | `VARCHAR(100)` | Not Null | Employee First & Last name |
| `department` | `VARCHAR(100)` | Not Null | Department / Business Unit |
| `account_status` | `VARCHAR(20)` | Default `'ACTIVE'`, Not Null | `ACTIVE`, `LOCKED`, or `SUSPENDED` |
| `mfa_enrolled` | `BOOLEAN` | Default `TRUE`, Not Null | Whether Duo/Okta MFA token is configured |
| `manager_email` | `VARCHAR(100)` | Not Null | Reporting manager email for approval routing |
| `created_at` | `TIMESTAMP` | Default UTC | Account creation date |

#### Table 2: `tickets` (IT Incident Management)
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(50)` | Primary Key, Index | Incident Ticket Number (e.g., `INC-1001`) |
| `title` | `VARCHAR(255)` | Not Null | Short summary of the technical issue |
| `description` | `TEXT` | Not Null | Detailed error logs, symptoms, and user notes |
| `category` | `VARCHAR(50)` | Not Null, Index | `Network`, `IAM`, `Hardware`, `Software`, `Security` |
| `priority` | `VARCHAR(20)` | Not Null, Index | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` |
| `status` | `VARCHAR(20)` | Not Null, Index | `OPEN`, `IN_PROGRESS`, `RESOLVED`, `ESCALATED` |
| `requester_email`| `VARCHAR(100)` | Not Null, Index | Submitting employee email |
| `requester_name` | `VARCHAR(100)` | Not Null | Submitting employee name |
| `department` | `VARCHAR(100)` | Not Null | Employee department |
| `resolution_notes`| `TEXT` | Nullable | Documented root cause and solution applied |
| `created_at` | `TIMESTAMP` | Default UTC | Incident creation timestamp |
| `updated_at` | `TIMESTAMP` | Default UTC | Last update timestamp |

#### Table 3: `documents` (Knowledge Base & Runbooks for RAG)
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(50)` | Primary Key, Index | Runbook ID (e.g., `RUN-NET-001`) |
| `title` | `VARCHAR(255)` | Not Null | Human-readable guide title |
| `filename` | `VARCHAR(255)` | Not Null | Storage filename (`vpn_troubleshooting_guide.md`) |
| `category` | `VARCHAR(50)` | Not Null | Domain category |
| `file_size_bytes`| `INTEGER` | Not Null | Physical file size in bytes |
| `content` | `TEXT` | Not Null | Full Markdown text chunked and vectorized |
| `created_at` | `TIMESTAMP` | Default UTC | Indexing timestamp |

---

## 2. API Architecture Standards: HATEOAS & RFC 6902 JSON Patch

### 2.1 HATEOAS State Machine (Richardson Maturity Model Level 3)
Every ticket response contains a dynamic `_links` object that dictates legal client and agent actions based on the ticket's current state:

#### When Status is `OPEN` or `IN_PROGRESS`:
```json
{
  "id": "INC-1001",
  "status": "OPEN",
  "_links": {
    "self": { "href": "/api/v1/tickets/INC-1001", "method": "GET" },
    "requester": { "href": "/api/v1/users/kavitha.m@company.com", "method": "GET" },
    "patch": { "href": "/api/v1/tickets/INC-1001", "method": "PATCH", "type": "application/json-patch+json" },
    "investigate": { "href": "/api/v1/chat/investigate/INC-1001", "method": "POST" },
    "escalate": { "href": "/api/v1/tickets/INC-1001/escalate", "method": "POST" }
  }
}
```

#### When Status transitions to `RESOLVED`:
```json
{
  "id": "INC-1001",
  "status": "RESOLVED",
  "_links": {
    "self": { "href": "/api/v1/tickets/INC-1001", "method": "GET" },
    "requester": { "href": "/api/v1/users/kavitha.m@company.com", "method": "GET" },
    "reopen": { "href": "/api/v1/tickets/INC-1001/reopen", "method": "POST" }
  }
}
```

### 2.2 RFC 6902 JSON Patch Specification
Ticket state modifications are executed as atomic, auditable patch operations:
```http
PATCH /api/v1/tickets/INC-1001 HTTP/1.1
Content-Type: application/json-patch+json

[
  { "op": "test", "path": "/status", "value": "OPEN" },
  { "op": "replace", "path": "/status", "value": "RESOLVED" },
  { "op": "add", "path": "/resolution_notes", "value": "MTU mismatch fixed. Reset Wi-Fi adapter MTU to 1350." }
]
```

---

## 3. Backend Architecture: SOLID Clean Architecture

```
src/
├── domain/                  <-- Core Business Logic & Enterprise Rules
│   ├── entities.py          (Pure Python dataclasses with HATEOAS attachers)
│   └── interfaces.py        (ITicketRepository, IDocumentRepository, IUserRepository)
│
├── infrastructure/          <-- Database & External Adapters
│   ├── config/settings.py   (Pydantic Settings loading .env)
│   ├── database/
│   │   ├── connection.py    (PostgreSQL engine with auto SQLite fallback)
│   │   └── models.py        (SQLAlchemy ORM models)
│   └── repositories/
│       ├── postgres_ticket_repo.py (Implements ITicketRepository & RFC 6902 Patch)
│       ├── postgres_doc_repo.py    (Implements IDocumentRepository)
│       └── postgres_user_repo.py   (Implements IUserRepository)
│
├── application/             <-- Use Cases & Application Services
│   └── services/
│       ├── ticket_service.py   (Ticket queries, filtering, lifecycle transitions)
│       ├── document_service.py (Runbook filesystem sync & indexing)
│       └── chat_service.py     (Autonomous triage, RAG retrieval & thought tracing)
│
└── presentation/            <-- Web Controllers & Routing
    ├── dependencies.py      (IoC Dependency Injection container)
    ├── schemas.py           (Pydantic validation schemas with HATEOAS models)
    └── api/
        ├── router.py        (Common Index Router with '/api/v1' prefix)
        └── v1/
            ├── tickets_api.py   (GET /tickets, PATCH /tickets, POST /escalate)
            ├── documents_api.py (GET /documents, POST /documents/upload)
            ├── chat_api.py      (POST /chat, POST /chat/investigate)
            └── users_api.py     (GET /users/{email})
```

---

## 4. Frontend Architecture: Atomic Design Pattern

```
src/
├── types/                   <-- TypeScript Data Interfaces (Ticket, Document, Chat)
├── services/                <-- API Clients with HATEOAS link traversal
│
└── components/
    ├── atoms/               <-- Smallest, indivisible UI elements
    │   ├── Button.tsx       (Variants: primary, secondary, danger, ghost, outline)
    │   ├── Input.tsx        (Search & text input with left/right icon slots)
    │   ├── Badge.tsx        (Status & Priority badge variants)
    │   ├── Card.tsx         (Glassmorphism dark card container)
    │   ├── Avatar.tsx       (Employee initial / AI agent avatar)
    │   ├── Spinner.tsx      (Animated loading indicator)
    │   └── Typography.tsx   (Heading, Text, Caption components)
    │
    ├── molecules/           <-- Combinations of Atoms
    │   ├── SearchBar.tsx          (Input + Search Icon + Clear button)
    │   ├── StatusFilterTabs.tsx   (Filter tabs with dynamic counter badges)
    │   ├── TicketCardItem.tsx     (Compact ticket item card)
    │   ├── ChatBubble.tsx         (Avatar + Text bubble + Expandable AI Thought Trace)
    │   ├── ChatInputBar.tsx       (Input + Send button)
    │   ├── DocumentCardItem.tsx   (Runbook item card)
    │   └── DocumentDropzone.tsx   (Drag-and-drop file upload zone)
    │
    ├── organisms/           <-- Complete functional UI modules
    │   ├── NavbarOrganism.tsx         (Navigation, Logo, System Health badges)
    │   ├── TicketsListOrganism.tsx    (Search + Filters + Scrollable tickets)
    │   ├── TicketDetailOrganism.tsx   (Full incident logs, AD identity, HATEOAS actions)
    │   ├── ChatWindowOrganism.tsx     (Message list + Quick prompts + AI Copilot)
    │   └── DocumentLibraryOrganism.tsx (Dropzone + Runbook grid + Markdown modal)
    │
    ├── templates/           <-- Page Layout Skeletons
    │   └── HelpdeskDashboardTemplate.tsx (3-view responsive layout controller)
    │
    └── app/                 <-- Next.js App Router (Thin wrapper)
        ├── layout.tsx       (Root layout with Inter font and dark theme)
        ├── page.tsx         (Loads initial data and delegates to Template)
        └── globals.css      (Tailwind directives and minimal custom scrollbars)
```
