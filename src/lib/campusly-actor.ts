import type { Session } from "next-auth";

/** Who in the web app did something, for Campusly's records ("approved by ...") */
export function actorOf(session: Session) {
  const user = session.user as { id?: string; name?: string | null; email?: string | null };
  return { actorId: user.id ?? user.email ?? "web", actorName: user.name || user.email || "School admin" };
}
