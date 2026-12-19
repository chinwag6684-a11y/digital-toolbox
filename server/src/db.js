import mysql from "mysql2/promise";

export function createPool(database) {
  return mysql.createPool({
    ...database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
}
