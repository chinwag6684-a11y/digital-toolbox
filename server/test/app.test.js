import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.js";

let server;
let baseUrl;
let databaseAvailable = true;

before(async () => {
  const pool = {
    query: async () => {
      if (!databaseAvailable) throw new Error("Database unavailable");
      return [[{ result: 1 }]];
    },
  };
  const logger = { error() {} };

  server = createApp(pool, logger).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("liveness endpoint responds without querying the database", async () => {
  const response = await fetch(`${baseUrl}/health/live`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("readiness endpoint reports database connectivity", async () => {
  const response = await fetch(`${baseUrl}/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: "ok",
    database: "connected",
  });
});

test("readiness endpoint returns 503 when database is unavailable", async () => {
  databaseAvailable = false;
  const response = await fetch(`${baseUrl}/health`);
  databaseAvailable = true;

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    status: "error",
    database: "unavailable",
  });
});
