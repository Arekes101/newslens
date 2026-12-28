# NewsLens

A news reader that learns which topics you care about. It ranks stories by what you like, save, skip and spend time reading, and tells you why each one was recommended.

## How the ranking works

Each reader has a weight for every news category, stored in MongoDB. It is a simple epsilon-greedy bandit:

1. Every action gives a reward:

   | Action | Reward |
   | --- | --- |
   | Save | +10 |
   | Like | +8 |
   | Open the source, or read for 15 s or more | +5 |
   | Read for 5 to 15 s | +3 |
   | Read for 2 to 5 s | +1 |
   | Close within 2 s | -4 |
   | Dislike | -8 |

2. The category weight moves toward the reward: `weight += 0.15 × (reward − weight)`, never below 0.1.
3. Stories are ranked by category weight, with newer stories favoured.
4. About 10% of the time, a story from another category is moved up so the feed does not narrow.

The app can also summarise an article, explain it simply, list key points, judge its tone and answer questions about it. It uses Google Gemini, with an optional local Ollama model as a fallback.

**Built with:** React, Vite, Node.js, Express, MongoDB, Gemini, Ollama

## Run it

You need Node.js 20 or later and MongoDB.

Create `server/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/newslens
GEMINI_API_KEY=your_key

# Optional news sources
NEWSDATA_API_KEY=
GNEWS_API_KEY=
NEWSAPI_ORG_KEY=

# Optional local fallback
ENABLE_OLLAMA_FALLBACK=true
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2:3b
```

Start the server and the client in two terminals:

```bash
cd server && npm install && npm run dev
cd client && npm install && npm run dev
```

Open http://localhost:3000.

## Test

```bash
cd server && npm test
```

This runs five scripted checks on category detection, rewards, weight updates, ranking and explanations. They use a handful of made-up examples, so they show that the logic works, not how good the recommendations are for real readers.

## Documentation

- [API reference](docs/api.md)
- [Architecture](docs/architecture.md)
- [Language model and recommender design](docs/llm-recommender.md)
- [Technical documentation](docs/technical-documentation.md)
- [Coursework reports](docs/coursework)
