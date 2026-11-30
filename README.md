# NextGen AI IT Helpdesk Automation — Enterprise System

> **Architecture:** Full SOLID Clean Architecture (Backend) + Atomic Design (Frontend)  
> **API Standards:** HATEOAS (Richardson Maturity Model Level 3) + RFC 6902 JSON Patch  
> **GenAI Stack:** Grok (xAI), Pinecone RAG, Model Context Protocol (MCP)  

---

## 1. System Architecture Overview

### Backend (Python FastAPI) — SOLID Clean Architecture
* **`src/domain/`**: Pure Python entities (`Ticket`, `Employee`, `KnowledgeDocument`) and abstract repository interfaces (`interfaces.py`).
* **`src/infrastructure/`**: PostgreSQL / SQLite connection pool with auto-fallback (`database/`), Pydantic settings (`config/`), and repository implementations (`repositories/`).
* **`src/application/`**: Business logic services (`ticket_service.py`, `document_service.py`, `chat_service.py`).
* **`src/presentation/`**: REST API endpoints with common `/api/v1` index router (`router.py`), HATEOAS link generator, and RFC 6902 JSON Patch engine.

### Frontend (Next.js 14 + Tailwind CSS) — Atomic Design
* **`atoms/`**: Smallest UI units (`Button`, `Input`, `Badge`, `Card`, `Avatar`, `Spinner`, `Typography`).
* **`molecules/`**: Combinations of atoms (`SearchBar`, `StatusFilterTabs`, `TicketCardItem`, `ChatBubble`, `ChatInputBar`, `DocumentCardItem`, `DocumentDropzone`).
* **`organisms/`**: Functional modules (`NavbarOrganism`, `TicketsListOrganism`, `TicketDetailOrganism`, `ChatWindowOrganism`, `DocumentLibraryOrganism`).
* **`templates/`**: Page layout skeleton (`HelpdeskDashboardTemplate`).
* **`app/page.tsx`**: Thin page wrapper that only fetches data and delegates rendering to the template.

---

## 2. Quickstart Guide

### Step 1: Run the Database Seeder & Backend
```bash
cd backend
pip install -r requirements.txt
python seed_data.py   # Populates 30 IT tickets, 10 employee accounts & 5 runbooks
python main.py        # Starts FastAPI on http://localhost:8000
```
Swagger API Documentation is available at: `http://localhost:8000/docs`

### Step 2: Run the Next.js Frontend
```bash
cd frontend
npm install
npm run dev           # Starts Next.js on http://localhost:3000
```
Open `http://localhost:3000` to interact with the Helpdesk Dashboard!
