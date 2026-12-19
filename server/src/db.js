import mysql from "mysql2/promise";

export function createPool(database, env = process.env) {
  // MySQL 9 uses caching_sha2_password, which mysql2 only accepts over TLS.
  // Railway's MySQL uses a self-signed certificate on the private network,
  // so encrypt the connection without verifying the CA. Set DB_SSL=false to opt out.
  const ssl = env.DB_SSL === "false" ? undefined : { rejectUnauthorized: false };

  return mysql.createPool({
    ...database,
    ssl,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
}
