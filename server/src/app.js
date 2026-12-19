import express from "express";

export function createApp(pool, logger = console) {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  app.get("/health/live", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.get("/health", async (_request, response) => {
    try {
      await pool.query("SELECT 1");
      response.json({ status: "ok", database: "connected" });
    } catch (error) {
      logger.error("Database health check failed:", error);
      response.status(503).json({ status: "error", database: "unavailable" });
    }
  });

  return app;
}
