import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
export type Row = Record<string, unknown>;
export interface Query {
  <T = Row>(sql: string, args?: unknown[]): Promise<T[]>;
}
export interface DB {
  query: Query;
  transaction<T>(fn: (q: Query) => Promise<T>): Promise<T>;
}
const globalDb = globalThis as unknown as { thoughtDb?: Promise<DB> };
export async function database(): Promise<DB> {
  if (!globalDb.thoughtDb) globalDb.thoughtDb = connect();
  return globalDb.thoughtDb;
}
async function connect(): Promise<DB> {
  const c = config();
  if (c.local) {
    await mkdir(c.dir, { recursive: true });
    const pg = new PGlite(path.join(c.dir, "database"));
    await pg.waitReady;
    return {
      query: async <T>(sql: string, args: unknown[] = []) =>
        args.length
          ? (await pg.query<T>(sql, args)).rows
          : (((await pg.exec(sql)).at(-1)?.rows || []) as T[]),
      transaction: (fn) =>
        pg.transaction((tx) =>
          fn(async <T>(sql: string, args: unknown[] = []) =>
            args.length
              ? (await tx.query<T>(sql, args)).rows
              : (((await tx.exec(sql)).at(-1)?.rows || []) as T[]),
          ),
        ),
    };
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const pg = postgres(process.env.DATABASE_URL, {
    ssl: "require",
    max: 5,
    prepare: false,
  });
  return {
    query: async <T>(sql: string, args: unknown[] = []) =>
      (await pg.unsafe(sql, args as never[])) as unknown as T[],
    transaction: async (fn) =>
      (await pg.begin(async (tx) =>
        fn(
          async <T>(sql: string, args: unknown[] = []) =>
            (await tx.unsafe(sql, args as never[])) as unknown as T[],
        ),
      )) as never,
  };
}
export async function migrate() {
  const db = await database();
  if (config().local)
    await db.query(
      `DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$; CREATE SCHEMA IF NOT EXISTS auth; CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $fn$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $fn$; GRANT USAGE ON SCHEMA auth TO authenticated;`,
    );
  await db.query(
    "CREATE TABLE IF NOT EXISTS public.schema_migrations(version int PRIMARY KEY)",
  );
  if (
    !(await db.query("SELECT 1 FROM public.schema_migrations WHERE version=1"))
      .length
  ) {
    const sql = await readFile(
      path.join(process.cwd(), "migrations/001_core.sql"),
      "utf8",
    );
    await db.transaction(async (q) => {
      await q(sql);
      await q("INSERT INTO public.schema_migrations VALUES(1)");
    });
  }
  if (
    !(await db.query("SELECT 1 FROM public.schema_migrations WHERE version=3"))
      .length
  ) {
    const sql = await readFile(
      path.join(process.cwd(), "migrations/003_integrity.sql"),
      "utf8",
    );
    await db.transaction(async (q) => {
      await q(sql);
      await q("INSERT INTO public.schema_migrations VALUES(3)");
    });
  }
  await db.query(
    "INSERT INTO private.owner(singleton,id) VALUES(true,$1) ON CONFLICT(singleton) DO NOTHING",
    [config().owner],
  );
  const owners = await db.query<{ id: string }>("SELECT id FROM private.owner");
  if (owners[0]?.id !== config().owner)
    throw new Error(
      "Configured owner does not match provisioned database owner",
    );
  await db.query(
    "INSERT INTO public.profiles(id) VALUES($1) ON CONFLICT DO NOTHING",
    [config().owner],
  );
}
export async function asOwner<T>(
  id: string,
  fn: (q: Query) => Promise<T>,
): Promise<T> {
  if (id !== config().owner) throw new Error("Unauthorized");
  return (await database()).transaction(async (q) => {
    await q("SET LOCAL ROLE authenticated");
    await q("SELECT set_config('request.jwt.claim.sub',$1,true)", [id]);
    return fn(q);
  });
}
