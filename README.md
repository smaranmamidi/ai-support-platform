# AI Customer Support Platform

A full-stack support-ticket platform (Zendesk-style) with AI-assisted reply drafting, conversation summarization, ticket classification, and sentiment analysis.

## Architecture

- **backend/** — Node.js + Express + TypeScript API. JWT auth with role-based access (customer / agent / admin), REST endpoints for tickets and messages, Socket.io for real-time updates, Redis for read-cache on ticket lists, PostgreSQL via Prisma for persistence.
- **ai-service/** — Python + FastAPI microservice wrapping the OpenAI API for reply suggestions, summarization, classification, and sentiment analysis. Kept separate from the main API so AI calls can be scaled, rate-limited, or swapped to a different provider independently of core ticket logic.
- **frontend/** — React + TypeScript (Vite) SPA. Role-aware UI: customers create/view their own tickets, agents see the full queue, assign themselves, change status, and use the AI actions while replying.

## Local development

Requires Docker and Docker Compose.

1. Copy the env files and fill in real values (at minimum, `OPENAI_API_KEY` in `ai-service/.env`):
   ```
   cp backend/.env.example backend/.env
   cp ai-service/.env.example ai-service/.env
   cp frontend/.env.example frontend/.env
   ```
2. Start everything:
   ```
   docker compose up --build
   ```
3. Run the initial database migration (first time only):
   ```
   docker compose exec backend npx prisma migrate deploy
   ```
4. Open the app at `http://localhost:5173`.

### Running without Docker

Each service can run standalone during development:

```
# Postgres + Redis
docker compose up postgres redis

# Backend
cd backend && npm install && npx prisma generate && npx prisma migrate dev && npm run dev

# AI service
cd ai-service && pip install -r requirements.txt && uvicorn main:app --reload

# Frontend
cd frontend && npm install && npm run dev
```

## Design Decisions

- **AI Microservice:** AI functionality is isolated into a separate FastAPI service, allowing the core ticketing system to continue operating even if the AI provider is unavailable.
- **Redis Caching:** Uses a cache-aside strategy to cache frequently accessed ticket lists while PostgreSQL remains the source of truth.
- **Ticket Assignment:** Agents can manually claim unassigned tickets, keeping the assignment workflow simple and extensible.

## Future Improvements

- Add unit and integration tests using Jest and Pytest.
- Implement automated ticket assignment and load balancing.
- Add rate limiting and request monitoring.
- Improve observability with centralized logging and metrics.
- Support multiple AI providers with configurable failover.
