import { PrismaClient } from "@prisma/client";
import { MULTI_SCHOOL, requestClient } from "./tenant";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * One school (Al-Huda's own server, the desktop app): a normal Prisma client.
 *
 * Every school online (MULTI_SCHOOL=1): a stand-in with the same shape. Each call
 * (prisma.student.findMany(...), prisma.$transaction(...), raw queries) goes to
 * the database of the school signed in on that request, so no page or API route
 * had to change. Calls are lazy until awaited, like Prisma's own.
 */
function schoolAware(): PrismaClient {
  type Run = (c: PrismaClient) => unknown;
  const RUN = Symbol("run");

  // A call that runs on the request's school database when awaited
  const lazy = (run: Run): unknown => {
    let started: Promise<unknown> | null = null;
    const go = () => (started ??= requestClient().then((c) => run(c)));
    return new Proxy(
      {},
      {
        get(_t, prop) {
          if (prop === RUN) return run;
          if (prop === "then") return (a?: (v: unknown) => unknown, b?: (e: unknown) => unknown) => go().then(a, b);
          if (prop === "catch") return (b?: (e: unknown) => unknown) => go().catch(b);
          if (prop === "finally") return (f?: () => void) => go().finally(f);
          if (prop === Symbol.toStringTag) return "PrismaPromise";
          // Fluent relation calls: prisma.user.findUnique(...).permissions()
          return (...args: unknown[]) => lazy((c) => (run(c) as Record<PropertyKey, (...a: unknown[]) => unknown>)[prop](...args));
        },
      }
    );
  };

  const model = (name: PropertyKey) =>
    new Proxy(
      {},
      {
        get: (_t, method) => (...args: unknown[]) => lazy((c) => (c as unknown as Record<PropertyKey, Record<PropertyKey, (...a: unknown[]) => unknown>>)[name][method](...args)),
      }
    );

  const raw = (name: string) => (...args: unknown[]) => lazy((c) => (c as unknown as Record<string, (...a: unknown[]) => unknown>)[name](...args));

  const root: Record<PropertyKey, unknown> = {
    $transaction: async (arg: unknown, opts?: unknown) => {
      const c = await requestClient();
      if (Array.isArray(arg)) {
        const ops = arg.map((x) => (x && typeof x === "object" && (x as Record<PropertyKey, unknown>)[RUN] ? ((x as Record<PropertyKey, Run>)[RUN] as Run)(c) : x));
        return (c.$transaction as (a: unknown, o?: unknown) => Promise<unknown>)(ops, opts);
      }
      return (c.$transaction as (a: unknown, o?: unknown) => Promise<unknown>)(arg, opts);
    },
    $queryRaw: raw("$queryRaw"),
    $executeRaw: raw("$executeRaw"),
    $queryRawUnsafe: raw("$queryRawUnsafe"),
    $executeRawUnsafe: raw("$executeRawUnsafe"),
    $connect: async () => undefined,
    $disconnect: async () => undefined,
    $on: () => undefined,
  };

  return new Proxy(root, {
    get: (t, prop) => (prop in t ? t[prop] : typeof prop === "string" && !prop.startsWith("$") ? model(prop) : undefined),
  }) as unknown as PrismaClient;
}

export const prisma = globalForPrisma.prisma ?? (MULTI_SCHOOL ? schoolAware() : new PrismaClient());

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
