import mysql from 'mysql2/promise'
import dotenv from 'dotenv'

dotenv.config()

export function createPool(database, env = process.env) {
  // MySQL 9 uses caching_sha2_password, which mysql2 only accepts over TLS.
  // Railway's MySQL uses a self-signed certificate on the private network,
  // so encrypt the connection without verifying the CA. Set DB_SSL=false to opt out.
  const ssl = env.DB_SSL === 'false' ? undefined : { rejectUnauthorized: false };

  return mysql.createPool({
    ...database,
    ssl,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: '+00:00',
  });
}

let pool = null;

export function getPool() {
  if (!pool) {
    pool = createPool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'digitalbox',
    });
  }
  return pool;
}

export async function query(sql, params = []) {
  const pool = getPool()
  const [rows] = await pool.query(sql, params)
  return rows
}

export async function getConnection() {
  return getPool().getConnection()
}
