import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";


// BigInt JSON serialization polyfill for financial precision
if (typeof BigInt !== 'undefined' && !(BigInt.prototype as any).toJSON) {
  (BigInt.prototype as any).toJSON = function () {
    return this.toString();
  };
}

const CURRENT_SCHEMA_VERSION = 5;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  schemaVersion: number | undefined;
};

function createPrismaClient(): PrismaClient {
  try {
    // If require is available, check and reload fresh client if needed
    if (typeof require !== "undefined" && require.cache) {
      for (const key of Object.keys(require.cache)) {
        if (key.includes("@prisma") || key.includes(".prisma")) {
          delete require.cache[key];
        }
      }
      try {
        const Database = require("better-sqlite3");
        const rawDb = new Database("dev.db");
        rawDb.pragma("journal_mode = WAL");
        rawDb.pragma("synchronous = NORMAL");
        rawDb.pragma("cache_size = -64000");
        rawDb.pragma("busy_timeout = 5000");
        rawDb.close();
      } catch (_) {}
      const { PrismaClient: FreshClient } = require("@prisma/client");
      const url = process.env.DATABASE_URL || "file:./dev.db";
      const adapter = new PrismaBetterSqlite3({ url });
      return new FreshClient({
        adapter,
        log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
      });
    }
  } catch (err) {
    console.warn("Fallback to default PrismaClient import:", err);
  }

  const url = process.env.DATABASE_URL || "file:./dev.db";
  const adapter = new PrismaBetterSqlite3({ url });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

function getPrismaInstance(): PrismaClient {
  // If no instance yet, or schema version mismatch, or if customRole model is missing
  if (
    !globalForPrisma.prisma ||
    globalForPrisma.schemaVersion !== CURRENT_SCHEMA_VERSION ||
    !(globalForPrisma.prisma as any).customRole
  ) {
    globalForPrisma.prisma = undefined;
    globalForPrisma.schemaVersion = CURRENT_SCHEMA_VERSION;
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export const db = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    let client = getPrismaInstance();
    // If accessing a model property that is undefined on the client, try refreshing once
    if ((client as any)[prop] === undefined && typeof prop === "string" && !prop.startsWith("$") && !prop.startsWith("_")) {
      globalForPrisma.prisma = undefined;
      client = getPrismaInstance();
    }
    const value = (client as any)[prop];
    if (typeof value === "function") {
      return value.bind(client);
    }
    return value;
  },
});

