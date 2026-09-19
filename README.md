# 📰 NewsLens-AI — Real-Time LLM Personalization Engine & Grounded AI Intelligence Dashboard

> **An advanced, production-grade Software Engineering project featuring Zero-Shot LLM Semantic Personalization, Multi-LLM Fallback Architecture (Google Gemini + Local Ollama), and Explainable AI (XAI).**

---

## 🌟 Executive Summary

Traditional news recommendation systems rely on static offline ML pipelines (e.g., matrix factorization, batch embeddings, collaborative filtering) that suffer from cold-start latency and lack transparency.

**NewsLens-AI** introduces a modern software engineering architecture that replaces heavy offline model training with a **Real-Time Zero-Shot LLM Reranking & Grounded Intelligence Engine**. Built with a decoupled **Express.js API Backend** and a **Vite + React Frontend**, NewsLens-AI dynamically tracks user interaction telemetry (likes, saves, read duration, AI queries) on-the-fly to score, filter, and provide human-readable explanations (*"Why For You"*) for live news streams.

---

## ✨ Core Features

- 🎯 **Real-Time Zero-Shot Personalization**: Dynamically ranks breaking news candidate pools (0–100% Match) based on live interaction history without pre-trained model weights.
- 💡 **Explainable AI (XAI)**: Every recommended article features a transparent, human-readable rationale explaining why the story aligns with user interest.
- ⚡ **Multi-LLM Resilience Engine**: Primary inference using **Google Gemini 2.5 Flash**, with automatic fallback to **Gemini Flash-Lite** and local offline **Ollama (Llama 3 / Mistral)** engines.
- 📖 **Immersive Dual-Panel Reader View**: Full-screen Apple-inspired modal with multi-paragraph reading mode, grounded Q&A drawer, and interactive AI analysis (Summarize, Explain, Key Points, Sentiment).
- 🌓 **Obsidian & Titanium Quiet Luxury Design**: Sleek dark/light theme switching with custom hidden scrollbars, micro-animations, and fluid responsive design.
- 🔄 **Multi-Source News Aggregation**: Ingests and normalizes live news across multiple provider APIs (NewsData.io, GNews, NewsAPI.org, RSS feeds).

---

## 🏗️ Architecture & Component Overview

```mermaid
graph TD
    subgraph Client ["Client Layer (Vite + React SPA)"]
        UI[App.jsx / Modern Quiet Luxury UI]
        Reader[ReaderModal & Custom Hooks]
        API_Client[services/api.js]
    end

    subgraph Backend ["Backend Layer (Express.js API)"]
        Server[server.js / app.js]
        Routes[Express REST Routes]
        Controllers[Async Controllers]
        Services[NewsService / AIService / RecService]
        Middleware[ErrorHandler & AsyncHandler]
    end

    subgraph Intelligence ["LLM Inference Engine"]
        Gemini[Google Gemini API]
        Ollama[Local Ollama Engine]
    end

    subgraph Storage ["Data Layer"]
        DB[(SQLite / Persistence DB)]
        NewsAPIs[News Provider APIs]
    end

    UI --> API_Client
    API_Client --> Routes
    Routes --> Controllers
    Controllers --> Services
    Services --> DB
    Services --> NewsAPIs
    Services --> Gemini
    Gemini -->|Fallback| Ollama
    Middleware --> Server
```

---

## 📁 Directory Structure

```
NewsLens-AI/
├── client/                     # Vite + React Single-Page Application
│   ├── src/
│   │   ├── components/         # Component architecture
│   │   │   ├── ReaderModal/    # Modular Reader Modal sub-components
│   │   │   │   ├── ReaderActions.jsx
│   │   │   │   ├── ReaderAISection.jsx
│   │   │   │   └── ReaderUpNextCard.jsx
│   │   │   ├── ArticleCard.jsx
│   │   │   ├── Controls.jsx
│   │   │   ├── Header.jsx
│   │   │   ├── ReaderModal.jsx
│   │   │   ├── StateMessage.jsx
│   │   │   └── ViewTabs.jsx
│   │   ├── hooks/             # Custom React Hooks (useReadingTracker)
│   │   ├── services/          # API Client integration layer (api.js)
│   │   ├── utils/             # Pure utility functions (markdownFormatter)
│   │   ├── App.jsx            # Main App Orchestrator
│   │   └── index.css          # Design Tokens & Quiet Luxury CSS System
│   ├── package.json
│   └── vite.config.js
│
├── server/                     # Node.js + Express API Backend
│   ├── src/
│   │   ├── config/             # Environment & service configurations
│   │   ├── controllers/        # Express route handlers (wrapped in asyncHandler)
│   │   ├── mappers/            # Article normalization & sanitization
│   │   ├── middleware/         # Centralized error handling middleware
│   │   ├── models/             # Database models (SavedArticle, Interaction)
│   │   ├── prompts/            # Grounded AI prompt engineering templates
│   │   ├── providers/          # Gemini, Ollama & News provider adapters
│   │   ├── routes/             # RESTful API endpoints
│   │   ├── services/           # Core business logic
│   │   ├── utils/              # Async handler & logging utilities
│   │   ├── app.js              # Express app instantiation & middleware
│   │   └── server.js           # Express HTTP listener
│   └── package.json
│
├── package.json                # Root orchestration & scripts
├── README.md                   # Master Documentation
├── ARCHITECTURE.md             # System Architecture & Technical Design Specification
├── API_DOCS.md                 # REST API Documentation
└── SOFTWARE_ENGINEERING_DOC.md # SRS, Requirements & Testing Matrix
```

---

## 🚀 Quick Start & Installation Guide

### Prerequisites
- **Node.js** (v18.x or higher)
- **npm** (v9.x or higher)
- **Google Gemini API Key** ([Get free key](https://aistudio.google.com/))
- **(Optional) Local Ollama** ([Download Ollama](https://ollama.ai/))

### 1. Environment Setup
Navigate to `server/` and set up your `.env` configuration:
```bash
cd server
cp .env.example .env
```

Configure `.env`:
```env
PORT=5000
GEMINI_API_KEY=your_gemini_api_key_here
NEWSDATA_API_KEY=your_newsdata_api_key_here
OLLAMA_ENABLED=true
OLLAMA_MODEL=llama3
```

### 2. Install Dependencies
Install dependencies from the root directory:
```bash
# Install root, server, and client dependencies
npm install
npm install --prefix server
npm install --prefix client
```

### 3. Running Development Mode
Run both client (Vite dev server) and server (Express API) concurrently:
```bash
# Start Client (Port 5173)
npm run dev:client

# Start Server (Port 5000)
npm run dev:server
```

### 4. Production Build & Execution
Build the React production bundle:
```bash
npm run build:client
npm run start
```
Open your browser at `http://localhost:5000`. Express will serve the built React application with full backend API support.

---

## 📄 License & Attribution
This project is open-source under the MIT License. Developed as an advanced Software Engineering demonstration of Zero-Shot LLM Personalization and Explainable AI (XAI).
