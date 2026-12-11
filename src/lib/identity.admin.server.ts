const adminUserIds = new Set(
  (process.env.IDENTITY_ADMIN_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean),
);

export function isIdentityAdmin(userId: string): boolean {
  return adminUserIds.has(userId);
}
