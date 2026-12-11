import { and, desc, eq, gt } from "drizzle-orm";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

import { db } from "#/db";
import { session as sessionTable } from "#/db/auth-schema";
import { auth } from "#/lib/auth";

export const getAccountSessions = createServerFn({
  method: "GET",
}).handler(async () => {
  const headers = getRequestHeaders();

  const current = await auth.api.getSession({ headers });

  if (!current) {
    throw new Error("Unauthorized");
  }

  const sessions = await db
    .select({
      id: sessionTable.id,
      ipAddress: sessionTable.ipAddress,
      userAgent: sessionTable.userAgent,
      createdAt: sessionTable.createdAt,
      updatedAt: sessionTable.updatedAt,
      expiresAt: sessionTable.expiresAt,
    })
    .from(sessionTable)
    .where(
      and(
        eq(sessionTable.userId, current.user.id),
        gt(sessionTable.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(sessionTable.updatedAt));

  return {
    currentSessionId: current.session.id,
    sessions: sessions.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
      expiresAt: item.expiresAt.toISOString(),
      isCurrent: item.id === current.session.id,
    })),
  };
});

export const revokeAccountSession = createServerFn({
  method: "POST",
})
  .validator((input: unknown) => {
    if (
      typeof input !== "object" ||
      input === null ||
      !("sessionId" in input) ||
      typeof input.sessionId !== "string"
    ) {
      throw new Error("Invalid session identifier");
    }

    const sessionId = input.sessionId.trim();

    if (!sessionId || sessionId.length > 128) {
      throw new Error("Invalid session identifier");
    }

    return { sessionId };
  })
  .handler(async ({ data }) => {
    const headers = getRequestHeaders();

    const current = await auth.api.getSession({ headers });

    if (!current) {
      throw new Error("Unauthorized");
    }

    if (data.sessionId === current.session.id) {
      throw new Error("Cannot revoke the current session here");
    }

    const [target] = await db
      .select({
        token: sessionTable.token,
      })
      .from(sessionTable)
      .where(
        and(
          eq(sessionTable.id, data.sessionId),
          eq(sessionTable.userId, current.user.id),
          gt(sessionTable.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (!target) {
      throw new Error("Session not found");
    }

    const result = await auth.api.revokeSession({
      body: {
        token: target.token,
      },
      headers,
    });

    if (!result.status) {
      throw new Error("Could not revoke session");
    }

    return { success: true };
  });

export const revokeOtherAccountSessions = createServerFn({
  method: "POST",
}).handler(async () => {
  const headers = getRequestHeaders();

  const current = await auth.api.getSession({ headers });

  if (!current) {
    throw new Error("Unauthorized");
  }

  await auth.api.revokeOtherSessions({ headers });

  return { success: true };
});
