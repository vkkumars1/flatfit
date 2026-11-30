// Swipe limits for the free plan: 10 new swipes in any rolling 24 hours.

import { prisma } from './prisma.js';

/** Free plan: this many new swipes in any rolling 24 hours. VERIFIED / BOOST are unlimited. */
export const FREE_DAILY_SWIPES = 10;
// Length of the rolling window, in milliseconds.
const WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Remaining free swipes right now, plus when the next one frees up (24h after the oldest swipe in the window).
 * `left` is null for unlimited plans. Plan is read from the DB because the JWT can be stale after an upgrade.
 */
export async function swipeQuota(
  userId: string,
  now = new Date(),
): Promise<{ left: number | null; resetsAt: Date | null }> {
  // Step 1: paid plans have no limit.
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
  if (user?.plan !== 'FREE') return { left: null, resetsAt: null };
  // Step 2: load the swipes made in the last 24 hours, oldest first.
  const since = new Date(now.getTime() - WINDOW_MS);
  const recent = await prisma.swipe.findMany({
    where: { fromUser: userId, createdAt: { gte: since } },
    orderBy: { createdAt: 'asc' },
    select: { createdAt: true },
    take: FREE_DAILY_SWIPES,
  });
  // Step 3: work out how many are left and when the oldest one drops out of the window.
  const left = Math.max(0, FREE_DAILY_SWIPES - recent.length);
  const resetsAt = recent.length ? new Date(recent[0]!.createdAt.getTime() + WINDOW_MS) : null;
  return { left, resetsAt };
}

/** Older helper kept for callers that only need the number of swipes left. */
export async function swipesLeft(userId: string): Promise<number | null> {
  return (await swipeQuota(userId)).left;
}
