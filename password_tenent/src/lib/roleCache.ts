// Simple in-memory cache for user roles
const roleCache = new Map<string, { role: string; timestamp: number }>();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export function getCachedRole(userId: string): string | null {
  const cached = roleCache.get(userId);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.role;
  }
  return null;
}

export function setCachedRole(userId: string, role: string): void {
  roleCache.set(userId, { role, timestamp: Date.now() });
}

export function clearCachedRole(userId: string): void {
  roleCache.delete(userId);
}
