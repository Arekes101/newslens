# NewsLens

A news reader that learns which topics you care about. It ranks stories by what you like, save, skip and spend time reading, and tells you why each one was recommended.

![The For You tab, shown with made-up stories](docs/screenshot.png)

## How the ranking works

Each reader has a weight for every news category, stored in MongoDB. It is a simple epsilon-greedy bandit:

1. Every action gives a reward:

   | Action | Reward |
   | --- | --- |
   | Save | +10 |
   | Share | +9 |
   | Like | +8 |
   | Open the source, or read for 15 s or more | +5 |
   | Ask the AI for a summary or chat about the story | +4 |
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

You need Node.js 22 or later and MongoDB.

```bash
npm run setup
cp server/.env.example server/.env
```

The app works without any key: it reads public RSS feeds and ranks them. Keys in `server/.env` add to that:

| Variable | Adds |
| --- | --- |
| `GEMINI_API_KEY` | Summaries, chat and written reasons for each recommendation |
| `ENABLE_OLLAMA_FALLBACK`, `OLLAMA_MODEL` | The same through a local Ollama model, when Gemini is unavailable |
| `NEWSDATA_API_KEY` | Search, country and language filters, and "Load more" |
| `GNEWS_API_KEY`, `NEWSAPI_ORG_KEY` | More sources |

Start the server and the client in two terminals, then open http://localhost:3000:

```bash
npm run dev:server
npm run dev:client
```

To run it as one app on port 5000, use `npm run build:client` and `npm start`.

## Test

```bash
npm test
```

The tests cover rewards, category detection, ranking, merging of news sources and the API. They need MongoDB on port 27017 and use a separate database, `newslens_test`, which they empty. Set `TEST_MONGODB_URI` to use another one. News services and AI models are replaced by stand-ins, so the tests show that the logic works, not how good the recommendations are for real readers.

## Project structure

```text
client/          React app
server/src/
  providers/     News sources and AI models
  services/      Ranking, recommendations, saved articles
  controllers/   Request checks and replies
  models/        MongoDB collections
server/tests/    Tests
docs/            API reference, design notes, coursework reports
```

## Limits

- There are no accounts. Each browser gets a random reader ID, and whoever knows an ID can read and change that reader's data. Add sign-in before you put it online.
- The AI and recommendation endpoints accept 60 requests per address every 15 minutes (`AI_REQUESTS_PER_15_MINUTES`).
- Ranking looks at the category and age of a story, not at its text.

## Documentation

- [API reference](docs/api.md)
- [Architecture](docs/architecture.md)
- [Language model and recommender design](docs/llm-recommender.md)
- [Technical documentation](docs/technical-documentation.md)
- [Coursework reports](docs/coursework)

## License

[MIT](LICENSE)
