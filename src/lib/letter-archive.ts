// The school's own copy of applications from the Campusly app (parents and students
// writing to the office or a teacher). The Campusly server is only the way between:
// it deletes them after 30 days, so every application and reply is copied into this
// school's database as it comes, and the Applications page reads from here.
import { prisma } from "@/lib/prisma";
import { campusly, campuslyConfigured, CAMPUSLY_SCHOOL_CODE } from "@/lib/campusly";

type ServerMessage = { id: string; authorKind: string; authorName: string; body: string; createdAt: string };
type ServerLetter = {
  id: string;
  subject: string;
  status: string;
  studentName: string;
  classLabel: string | null;
  fromName: string;
  fromRole: string;
  toKind: string;
  toName: string;
  lastBy: string;
  lastMessageAt: string;
  createdAt: string;
  familyReadAt?: string | null;
  staffReadAt?: string | null;
  otherReadAt?: string | null;
  closedByName?: string | null;
  updatedAt?: string;
  messages?: ServerMessage[];
};

const base = () => `/schools/${CAMPUSLY_SCHOOL_CODE}/letters`;

/** Calls the Campusly server; { status, data } */
export async function server<T>(path: string, init?: { method?: string; body?: unknown }): Promise<{ status: number; data: T & { error?: string } }> {
  const res = await campusly(`${base()}${path}`, init);
  return { status: res.status, data: await res.json() };
}

/** Saves one application and any messages it came with */
export async function keep(l: ServerLetter, messages: ServerMessage[] = l.messages ?? []) {
  const row = {
    subject: l.subject,
    status: l.status,
    studentName: l.studentName,
    classLabel: l.classLabel,
    fromName: l.fromName,
    fromRole: l.fromRole,
    toKind: l.toKind,
    toName: l.toName,
    lastBy: l.lastBy,
    lastMessageAt: new Date(l.lastMessageAt),
    ...(l.familyReadAt !== undefined ? { familyReadAt: l.familyReadAt ? new Date(l.familyReadAt) : null } : l.otherReadAt !== undefined ? { familyReadAt: l.otherReadAt ? new Date(l.otherReadAt) : null } : {}),
    ...(l.staffReadAt !== undefined ? { staffReadAt: l.staffReadAt ? new Date(l.staffReadAt) : null } : {}),
    ...(l.closedByName !== undefined ? { closedByName: l.closedByName } : {}),
    createdAt: new Date(l.createdAt),
    serverUpdatedAt: new Date(l.updatedAt ?? l.lastMessageAt),
    goneFromServer: false,
  };
  await prisma.letterArchive.upsert({ where: { id: l.id }, create: { id: l.id, ...row }, update: row });
  for (const m of messages) {
    await prisma.letterArchiveMessage.upsert({
      where: { id: m.id },
      create: { id: m.id, letterId: l.id, authorKind: m.authorKind, authorName: m.authorName, body: m.body, createdAt: new Date(m.createdAt) },
      update: {},
    });
  }
}

let lastSync = 0;
/** Copies what changed on the server since the last copy (at most every 20 seconds) */
export async function syncLetters(force = false): Promise<{ ok: boolean; error?: string }> {
  if (!campuslyConfigured()) return { ok: false, error: "not set up" };
  if (!force && Date.now() - lastSync < 20_000) return { ok: true };
  try {
    for (let round = 0; round < 10; round++) {
      const newest = await prisma.letterArchive.findFirst({ orderBy: { serverUpdatedAt: "desc" }, select: { serverUpdatedAt: true } });
      const since = newest ? `?since=${encodeURIComponent(newest.serverUpdatedAt.toISOString())}` : "";
      const { status, data } = await server<{ letters: ServerLetter[] }>(`/sync${since}`);
      if (status >= 400) return { ok: false, error: data.error };
      for (const l of data.letters) await keep(l);
      if (data.letters.length < 500) break;
    }
    lastSync = Date.now();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** The page's shape of an application, from the school's copy */
export async function listLocal(filter: { status?: string | null; to?: string | null }) {
  const where = {
    ...(filter.status === "OPEN" || filter.status === "CLOSED" ? { status: filter.status } : {}),
    ...(filter.to === "OFFICE" || filter.to === "TEACHER" ? { toKind: filter.to } : {}),
  };
  const rows = await prisma.letterArchive.findMany({
    where,
    orderBy: { lastMessageAt: "desc" },
    take: 300,
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1 }, _count: { select: { messages: true } } },
  });
  const toOffice = await prisma.letterArchive.findMany({ where: { toKind: "OFFICE" }, select: { status: true, lastBy: true, lastMessageAt: true, staffReadAt: true } });
  return {
    items: rows.map((r) => view(r, r._count.messages, r.messages[0]?.body ?? "")),
    counts: {
      openToOffice: toOffice.filter((r) => r.status === "OPEN").length,
      unread: toOffice.filter((r) => r.lastBy === "FAMILY" && (!r.staffReadAt || r.staffReadAt < r.lastMessageAt)).length,
    },
  };
}

type Row = Awaited<ReturnType<typeof prisma.letterArchive.findFirstOrThrow>>;
function view(r: Row, messages: number, last: string) {
  return {
    id: r.id,
    subject: r.subject,
    status: r.status,
    studentName: r.studentName,
    classLabel: r.classLabel,
    fromName: r.fromName,
    fromRole: r.fromRole,
    toKind: r.toKind,
    toName: r.toName,
    lastBy: r.lastBy,
    lastMessageAt: r.lastMessageAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
    preview: last.replace(/\s+/g, " ").slice(0, 140),
    messages,
    // To the office: unread until someone here opens it
    unread: r.toKind === "OFFICE" && r.lastBy === "FAMILY" && (!r.staffReadAt || r.staffReadAt < r.lastMessageAt),
    /** When the family last opened it (the office's replies are seen up to then) */
    otherReadAt: r.familyReadAt?.toISOString() ?? null,
    closedByName: r.closedByName,
    gone: r.goneFromServer,
  };
}

/** One application with every message the school has kept */
export async function threadLocal(id: string) {
  const r = await prisma.letterArchive.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  if (!r) return null;
  return {
    letter: view(r, r.messages.length, r.messages[r.messages.length - 1]?.body ?? ""),
    messages: r.messages.map((m) => ({ id: m.id, authorKind: m.authorKind, authorName: m.authorName, body: m.body, createdAt: m.createdAt.toISOString(), mine: m.authorKind === "OFFICE" })),
  };
}

/** The server's thread arrived (opening, replying, closing): keep it */
export async function keepThread(t: { letter: ServerLetter; messages: ServerMessage[] }) {
  await keep(t.letter, t.messages);
}

export async function markGone(id: string) {
  await prisma.letterArchive.updateMany({ where: { id }, data: { goneFromServer: true } });
}
