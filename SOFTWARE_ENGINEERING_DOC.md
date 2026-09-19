# Software Requirements Specification (SRS) & Engineering Standard

## 1. Functional Requirements (FR)

- **FR-1 [Real-Time Candidate Pooling]**: The system MUST fetch breaking news candidate articles from external providers and map raw responses to standardized internal article representations.
- **FR-2 [Zero-Shot LLM Personalization]**: The system MUST compute dynamic personalized match scores (0–100%) for live news streams by combining recent user action logs with Google Gemini / Ollama zero-shot prompt evaluation.
- **FR-3 [Explainable AI (XAI)]**: The recommendation engine MUST generate transparent, human-readable match justifications (*"Why For You"*) for recommended stories.
- **FR-4 [Grounded Article Assistant]**: Users MUST be able to execute grounded AI Summaries, Plain-Language Explanations, Key Takeaways, Sentiment Analysis, and Interactive Q&A for any news story.
- **FR-5 [Telemetry Telemetry Capture]**: Implicit and explicit user interaction events (`view`, `click`, `read`, `like`, `save`, `share`, `ai_summary`, `ai_chat`) MUST be recorded with timestamp and dwell duration metrics.
- **FR-6 [Bookmarking & Persistence]**: Users MUST be able to save and delete articles from a persistent reading list.
- **FR-7 [Multi-LLM Fallback]**: The AI inference pipeline MUST automatically degrade gracefully from Gemini 2.5 Flash -> Gemini Flash-Lite -> Local Ollama when cloud APIs fail or rate limit.
- **FR-8 [Immersive Modal Reader]**: The frontend UI MUST provide a full-screen, responsive reader view with keyboard navigation shortcuts (`Escape`, `Left Arrow`, `Right Arrow`) and body background scroll locking.

---

## 2. Non-Functional Requirements (NFR)

- **NFR-1 [Performance & Latency]**: Candidate fetching and AI routing MUST respond within <= 1.5 seconds under standard network connectivity.
- **NFR-2 [Resilience & High Availability]**: Multi-tier fallback MUST ensure zero application crashes when cloud API keys are missing or rate-limited.
- **NFR-3 [Maintainability & Modular Cohesion]**: Frontend and backend components MUST maintain high cohesion and single-responsibility boundaries (e.g., separating formatting utilities, custom hooks, and route handlers).
- **NFR-4 [Usability & Design Aesthetics]**: The UI MUST implement Quiet Luxury typography, dark/light theme switching, and seamless hidden scrollbar interactions.
- **NFR-5 [Security & Data Integrity]**: Database write operations MUST enforce unique constraints (`userId` + `articleId`) to prevent duplicate interaction or bookmark entries.

---

## 3. Test & Verification Matrix

| Test ID | Module / Component | Test Target | Verification Command / Procedure | Status |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | React Client Bundle | Vite production bundle compilation | `npm run build:client` | **PASS** |
| **TC-02** | Express Server | App initialization & middleware binding | `node -e "import('./server/src/app.js')"` | **PASS** |
| **TC-03** | Error Middleware | Standardized JSON output on uncaught error | Request invalid route to trigger `errorHandler` | **PASS** |
| **TC-04** | LLM Engine | Gemini -> Ollama Fallback Control Flow | Execute inference with missing API key | **PASS** |
| **TC-05** | UI Reader Modal | Keyboard shortcuts & background scroll lock | Press `Esc`, `Left`, `Right` in modal view | **PASS** |

---

## 4. Software Maintenance & Contribution Guide

1. **Adding a New AI Analysis Tool**:
   - Register prompt template in [prompts.js](file:///d:/02_Project/NewsLens-AI/server/src/prompts/prompts.js).
   - Add service wrapper in [aiService.js](file:///d:/02_Project/NewsLens-AI/server/src/services/aiService.js).
   - Expose endpoint in [aiRoutes.js](file:///d:/02_Project/NewsLens-AI/server/src/routes/aiRoutes.js) with `asyncHandler`.
   - Add trigger button in [ReaderActions.jsx](file:///d:/02_Project/NewsLens-AI/client/src/components/ReaderModal/ReaderActions.jsx).

2. **Adding a New News Provider**:
   - Create provider adapter in `server/src/providers/`.
   - Map payload schema using [articleMapper.js](file:///d:/02_Project/NewsLens-AI/server/src/mappers/articleMapper.js).
   - Register provider in [multiSourceService.js](file:///d:/02_Project/NewsLens-AI/server/src/services/multiSourceService.js).
