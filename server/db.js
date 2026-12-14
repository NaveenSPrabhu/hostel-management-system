import { readFile } from "node:fs/promises";
import { mkdirSync, readFileSync } from "node:fs";
import mysql from "mysql2/promise";

const schema = new URL("../database/schema.sql", import.meta.url);

function sqliteQuery(db) {
  return async (sql, params = []) => {
    const query = db.prepare(sql.replace(/ FOR UPDATE$/, ""));
    return /^\s*SELECT/i.test(sql)
      ? query.all(...params)
      : { affectedRows: query.run(...params).changes };
  };
}

async function sqliteStore(filename) {
  const { DatabaseSync } = await import("node:sqlite");
  if (!filename) mkdirSync("data", { recursive: true });
  const db = new DatabaseSync(filename || "data/hostel.sqlite");
  db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
  const query = sqliteQuery(db);
  // All access shares a single connection. Queue reads too, so no request sees uncommitted data.
  let tail = Promise.resolve();
  function queue(work) {
    const result = tail.then(work);
    tail = result.catch(() => {});
    return result;
  }
  return {
    query: (...args) => queue(() => query(...args)),
    transaction: (work) =>
      queue(async () => {
        db.exec("BEGIN IMMEDIATE");
        try {
          const result = await work(query);
          db.exec("COMMIT");
          return result;
        } catch (err) {
          db.exec("ROLLBACK");
          throw err;
        }
      }),
    close: () => db.close(),
  };
}

function mysqlStore(env) {
  const pool = mysql.createPool({
    host: env.MYSQL_HOST,
    port: Number(env.MYSQL_PORT || 3306),
    user: env.MYSQL_USERNAME,
    password: env.MYSQL_PASSWORD,
    database: env.MYSQL_DATABASE,
    serverPublicKey: env.MYSQL_SERVER_PUBLIC_KEY_FILE
      ? readFileSync(env.MYSQL_SERVER_PUBLIC_KEY_FILE, "utf8")
      : undefined,
    dateStrings: true,
    decimalNumbers: true,
    charset: "utf8mb4",
    connectionLimit: 8,
  });
  const run =
    (connection) =>
    async (sql, params = []) =>
      (await connection.execute(sql, params))[0];
  return {
    query: run(pool),
    transaction: async (work) => {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const result = await work(run(conn));
        await conn.commit();
        return result;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    },
    close: () => pool.end(),
  };
}

export async function connect(env) {
  const driver = env.DB_DRIVER || "sqlite";
  if (!["mysql", "sqlite"].includes(driver))
    throw Error("DB_DRIVER must be sqlite or mysql");
  if (driver === "mysql" && (!env.MYSQL_USERNAME || !env.MYSQL_DATABASE))
    throw Error("Set MYSQL_USERNAME and MYSQL_DATABASE");
  const db =
    driver === "mysql" ? mysqlStore(env) : await sqliteStore(env.SQLITE_FILE);
  try {
    for (const sql of (await readFile(schema, "utf8")).split(";"))
      if (sql.trim()) await db.query(sql.trim());
    return db;
  } catch (err) {
    await db.close();
    throw err;
  }
}
