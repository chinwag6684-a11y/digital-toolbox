# Express API

This directory is a separate Railway service from the root React/Vite and Cloudflare Worker app.

## Run locally

Copy `.env.example` to `.env`, set the MySQL credentials, then run:

```sh
npm install
npm start
```

The service listens on `PORT` (default `3001`) and binds to `0.0.0.0`.

## Railway setup

Set this service's **Root Directory** to `/server`. Railway will install from
`server/package-lock.json` and run the `start` script. Configure `DB_HOST`,
`DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to reference the private
MySQL service. The API does not require public database access.

Use `/health/live` for process liveness and `/health` for readiness; readiness
returns HTTP 503 when MySQL cannot be reached.

The initial backend only provides health checks and a MySQL connection pool.
Application API routes, authentication, and storage have not been implemented.
