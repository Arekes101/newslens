import express from "express";
import { rateLimit } from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

import newsRoutes from "./routes/newsRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import interactionRoutes from "./routes/interactionRoutes.js";
import savedArticleRoutes from "./routes/savedArticleRoutes.js";
import recommendationRoutes from "./routes/recommendationRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const clientDistPath = path.join(__dirname, "../../client/dist");

app.disable("x-powered-by");
app.use(express.json());

// Each of these calls costs AI quota.
const aiLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AI_REQUESTS_PER_15_MINUTES) || 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many AI requests. Try again in a few minutes." },
});

// API routes
app.use("/api/news", newsRoutes);
app.use("/api/ai", aiLimit, aiRoutes);
app.use("/api/interactions", interactionRoutes);
app.use("/api/saved", savedArticleRoutes);
app.use("/api/recommendations", aiLimit, recommendationRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ success: false, message: "Not found" });
});

// Static file serving from client build if present
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.use((req, res) => {
    res.sendFile(path.join(clientDistPath, "index.html"));
  });
}

// Centralized error middleware
app.use(errorHandler);

export default app;
