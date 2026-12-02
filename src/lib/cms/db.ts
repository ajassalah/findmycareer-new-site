import mysql from "mysql2/promise";
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { MIGRATIONS } from "./migrations";
import { hashPassword } from "./password";

/**
 * MySQL access for the Find My Career CMS.
 *
 * - One pool per server process (cached on globalThis so dev hot-reload does not leak connections).
 * - Schema migrations run automatically, once per process, before the first query.
 * - `isDbConfigured()` lets public pages fall back to static content when no DATABASE_URL is set
 *   (e.g. during a Docker image build that has no database access).
 */

type GlobalCms = { __fmcPool?: Pool; __fmcReady?: Promise<void> };
const g = globalThis as unknown as GlobalCms;

export function isDbConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

function createPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return mysql.createPool({
    uri: url,
    connectionLimit: Number(process.env.DATABASE_POOL_SIZE || 10),
    connectTimeout: 5000,
    waitForConnections: true,
    charset: "utf8mb4",
    timezone: "Z",
    dateStrings: false,
    supportBigNumbers: true,
  });
}

export function getPool(): Pool {
  if (!g.__fmcPool) {
    const pool = createPool();
    // Store and compare every DATETIME in UTC regardless of the server's default zone.
    pool.on("connection", (conn) => {
      conn.query("SET time_zone = '+00:00'");
    });
    g.__fmcPool = pool;
  }
  return g.__fmcPool;
}

async function runMigrations() {
  const pool = getPool();
  await pool.query(
    `CREATE TABLE IF NOT EXISTS cms_migrations (
      id INT PRIMARY KEY,
      name VARCHAR(191) NOT NULL,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
  const [rows] = await pool.query<RowDataPacket[]>("SELECT id FROM cms_migrations");
  const applied = new Set(rows.map((r) => Number(r.id)));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    const conn = await pool.getConnection();
    try {
      // MySQL DDL auto-commits, so each statement is applied in order and the
      // migration is only recorded after every statement succeeded.
      for (const statement of migration.statements) await conn.query(statement);
      await conn.query("INSERT INTO cms_migrations (id, name) VALUES (?, ?)", [migration.id, migration.name]);
      console.info(`[cms] applied migration ${migration.id} ${migration.name}`);
    } finally {
      conn.release();
    }
  }

  await bootstrapAdmin(pool);
}

/** Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when the users table is empty. */
async function bootstrapAdmin(pool: Pool) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const [rows] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM cms_users");
  if (Number(rows[0].n) > 0) return;
  if (!email || !password) {
    console.warn("[cms] No CMS users exist. Set ADMIN_EMAIL and ADMIN_PASSWORD to create the first admin.");
    return;
  }
  if (password.length < 12) {
    console.warn("[cms] ADMIN_PASSWORD must be at least 12 characters; first admin was not created.");
    return;
  }
  await pool.query("INSERT INTO cms_users (email, name, password_hash, role) VALUES (?, ?, ?, 'admin')", [
    email,
    process.env.ADMIN_NAME || "Administrator",
    await hashPassword(password),
  ]);
  console.info(`[cms] created first admin user ${email}`);
}

/** Ensures the pool exists and migrations have run. Safe to call on every request. */
export function ensureDb(): Promise<void> {
  if (!g.__fmcReady) {
    g.__fmcReady = runMigrations().catch((error) => {
      g.__fmcReady = undefined; // allow a retry on the next request
      throw error;
    });
  }
  return g.__fmcReady;
}

export async function query<T extends RowDataPacket = RowDataPacket>(sql: string, params: unknown[] = []): Promise<T[]> {
  await ensureDb();
  const [rows] = await getPool().query<T[]>(sql, params);
  return rows;
}

export async function execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  await ensureDb();
  const [result] = await getPool().query<ResultSetHeader>(sql, params);
  return result;
}

export async function transaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  await ensureDb();
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

export async function closePool() {
  if (g.__fmcPool) {
    await g.__fmcPool.end();
    g.__fmcPool = undefined;
    g.__fmcReady = undefined;
  }
}
