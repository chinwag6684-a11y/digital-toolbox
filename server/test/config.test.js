import assert from "node:assert/strict";
import test from "node:test";
import { getConfig } from "../src/config.js";

const validEnv = {
  DB_HOST: "mysql.internal",
  DB_USER: "app",
  DB_PASSWORD: "secret",
  DB_NAME: "digital_toolbox",
};

test("loads Railway database settings and default ports", () => {
  assert.deepEqual(getConfig(validEnv), {
    port: 3001,
    database: {
      host: "mysql.internal",
      port: 3306,
      user: "app",
      password: "secret",
      database: "digital_toolbox",
    },
  });
});

test("rejects missing database settings", () => {
  assert.throws(() => getConfig({}), /DB_HOST, DB_USER, DB_PASSWORD, DB_NAME/);
});

test("rejects an invalid port", () => {
  assert.throws(
    () => getConfig({ ...validEnv, PORT: "not-a-port" }),
    /PORT must be an integer/,
  );
});
