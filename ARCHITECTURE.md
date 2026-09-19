# Technical Design Specification & Architecture Document

## 1. Executive System Architecture

**NewsLens-AI** is designed as a decoupled, multi-tier software architecture comprising:
1. **Client Tier (Presentation)**: Single-Page Application (SPA) built with React 18, Vite, and custom CSS design tokens.
2. **Application Server Tier (Business Logic)**: RESTful Node.js + Express backend implementing centralized error management, async flow control, candidate pooling, and data mapping.
3. **Intelligence Engine Tier (AI & Inference)**: Multi-provider resilient LLM pipeline leveraging Google Gemini (primary/fallback models) with zero-latency local fallback to Ollama (Llama 3).
4. **Data Persistence Tier (Storage & Telemetry)**: SQLite embedded database for article bookmarking and user telemetry tracking.

---

## 2. High-Level Component & Interaction Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Client UI
    participant Client as React SPA (Vite)
    participant Server as Express REST API
    participant DB as SQLite Storage
    participant Provider as Multi-Source News Engine
    participant LLM as Resilient LLM Service (Gemini / Ollama)

    User->>Client: Open Application / Browse Feed
    Client->>Server: GET /api/recommendations/:userId
    Server->>DB: Query User Interaction Telemetry (Likes, Saves, Reads)
    DB-->>Server: Return Action Logs & Topic Weights
    Server->>Provider: Fetch Candidate Articles across Categories
    Provider-->>Server: Return Raw Article Candidates
    Server->>LLM: Post Prompt: Rerank Candidates + XAI Rationale
    LLM-->>Server: Return Ranked JSON (Scores & "Why For You" Reasons)
    Server-->>Client: Return Grounded Personalized Feed
    Client->>User: Display Feed with Match % & XAI Badges

    User->>Client: Click Article / Open Reader Modal
    Client->>Server: POST /api/interactions (event: 'view' / 'read')
    Server->>DB: Persist Telemetry Log asynchronously
```

---

## 3. Design Patterns & Engineering Architecture

### 3.1. Strategy Pattern for Multi-LLM Provider Fallback
The AI Provider sub-system (`geminiProvider.js` & `ollamaProvider.js`) implements the **Strategy Pattern** with multi-tier fallback:
- **Primary Tier**: `gemini-2.5-flash` / `gemini-1.5-flash` for high-throughput zero-shot reasoning.
- **Secondary Tier**: `gemini-1.5-flash-lite` for rate-limit resilience.
- **Local Fallback Tier**: Local `Ollama` engine (`llama3` model) when internet connectivity is severed or cloud API quotas are exhausted.

### 3.2. Higher-Order Route Decorator (`asyncHandler`)
Express controllers are wrapped in a higher-order function (`asyncHandler.js`), ensuring all asynchronous promise rejections automatically route to centralized `errorHandler` middleware without explicit try/catch blocks.

### 3.3. Mapper Pattern (`articleMapper.js`)
External news payloads vary significantly across APIs (NewsData.io, GNews, RSS). The `articleMapper` standardizes all incoming news items into a unified schema:
```json
{
  "articleId": "hash_or_unique_url",
  "title": "Normalized Title",
  "description": "Cleaned description string",
  "content": "Full story body text",
  "image": "Valid image URL or empty string",
  "url": "Source link",
  "source": "Publisher name",
  "publishedAt": "ISO date string"
}
```

### 3.4. Custom React Telemetry Hook (`useReadingTracker`)
Client telemetry logic is decoupled from component UI rendering using a custom React hook (`useReadingTracker.js`), managing window event listeners, keyboard navigation shortcuts, body scroll locks, and dwell-time duration counters cleanly.

---

## 4. Telemetry & User Intent Weight Matrix

User interactions are logged to track real-time implicit and explicit intent:

| Action Event | Weight Value | Significance Level | Triggers Telemetry Adaptation |
| :--- | :--- | :--- | :--- |
| `view` | 1 | Low (Modal open) | Yes |
| `click` | 2 | Low (Outbound link click) | Yes |
| `read` | 4 | Medium (Dwell time >= 3s) | Yes |
| `ai_summary` | 5 | Medium (Requested AI Summary) | Yes |
| `ai_chat` | 6 | High (Interacted with Q&A) | Yes |
| `like` | 8 | High (Explicit positive feedback) | Yes |
| `save` | 10 | Critical (Bookmarked to reading list) | Yes |

---

## 5. Persistence Database Schema

### 5.1. `interactions` Table
```sql
CREATE TABLE IF NOT EXISTS interactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL,
    articleId TEXT NOT NULL,
    event TEXT NOT NULL,
    duration INTEGER DEFAULT 0,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### 5.2. `saved_articles` Table
```sql
CREATE TABLE IF NOT EXISTS saved_articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL,
    articleId TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    image TEXT,
    url TEXT,
    source TEXT,
    publishedAt TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(userId, articleId)
);
```