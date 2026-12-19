import { createApp } from "./app.js";
import { getConfig } from "./config.js";
import { createPool } from "./db.js";

const config = getConfig();
const pool = createPool(config.database);
const server = createApp(pool).listen(config.port, "0.0.0.0", () => {
  console.log(`Digital Toolbox API listening on port ${config.port}`);
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received; shutting down`);

  server.close(async (error) => {
    if (error) {
      console.error("Failed to close HTTP server:", error);
      process.exitCode = 1;
    }

    try {
      await pool.end();
    } catch (poolError) {
      console.error("Failed to close database pool:", poolError);
      process.exitCode = 1;
    }
  });
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
