// Request handler for swipes. This is where likes turn into matches.

import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { invalidateDiscover } from '../lib/cache.js';
import { maybeAutoLikeBack, sendOpener } from '../services/bot.js';
import { swipeQuota, FREE_DAILY_SWIPES } from '../lib/limits.js';
import { AppError } from '../lib/errors.js';
import { computeScore } from '../services/matching.js';
import { emitMatchEvent } from '../sockets/index.js';

/**
 * POST /swipes: records a like, pass or super like.
 * If the other user already liked back, it creates a match and tells both users live.
 * Returns { matched, matchId, swipesLeft }.
 */
export async function postSwipe(req: Request, res: Response, next: NextFunction) {
  try {
    const u = (req as any).user;
    const { toUserId, action } = req.body as { toUserId: string; action: 'LIKE' | 'PASS' | 'SUPER' };

    // Step 1: check the swipe limit.
    // The free plan gets 10 new swipes per rolling 24 hours. Swiping again on someone you already swiped is free.
    const { left, resetsAt } = await swipeQuota(u.id);
    const repeat = await prisma.swipe.findUnique({
      where: { fromUser_toUser: { fromUser: u.id, toUser: toUserId } },
      select: { id: true },
    });
    if (left !== null && left <= 0 && !repeat) {
      throw new AppError('SWIPE_LIMIT', `You've used your ${FREE_DAILY_SWIPES} free swipes for today`, 402, {
        limit: FREE_DAILY_SWIPES,
        resetsAt,
      });
    }

    // Step 2: in the demo flow, after a minute of swiping, the next right swipe on a demo flatmate becomes a match.
    const autoMatched = action !== 'PASS' && (await maybeAutoLikeBack(u.id, toUserId));

    // Step 3: save the swipe and create the match in one transaction, so we never end up with half a match.
    const result = await prisma.$transaction(async (tx) => {
      await tx.swipe.upsert({
        where: { fromUser_toUser: { fromUser: u.id, toUser: toUserId } },
        update: { action },
        create: { fromUser: u.id, toUser: toUserId, action },
      });
      let matched = false,
        matchId: string | null = null;
      if (action !== 'PASS') {
        const other = await tx.swipe.findUnique({
          where: { fromUser_toUser: { fromUser: toUserId, toUser: u.id } },
        });
        if (other && other.action !== 'PASS') {
          const [userA, userB] = u.id < toUserId ? [u.id, toUserId] : [toUserId, u.id];
          const me = await tx.user.findUnique({
            where: { id: u.id },
            include: { profile: true, lifestyle: true },
          });
          const them = await tx.user.findUnique({
            where: { id: toUserId },
            include: { profile: true, lifestyle: true },
          });
          // Score the match. If either side has no profile or lifestyle yet, use a neutral 70.
          let score = 70;
          if (me?.profile && me.lifestyle && them?.profile && them.lifestyle) {
            score = computeScore(
              {
                ...me.lifestyle,
                city: me.profile.city,
                budgetMin: me.profile.budgetMin,
                budgetMax: me.profile.budgetMax,
              } as any,
              {
                ...them.lifestyle,
                city: them.profile.city,
                budgetMin: them.profile.budgetMin,
                budgetMax: them.profile.budgetMax,
              } as any,
            ).score;
          }
          const match = await tx.match.upsert({
            where: { userA_userB: { userA, userB } },
            update: {},
            create: { userA, userB, score },
          });
          matched = true;
          matchId = match.id;
        }
      }
      return { matched, matchId };
    });

    // Step 4: clear my cached deck, send live match events and, for a demo match, the first chat message.
    invalidateDiscover(u.id);

    if (result.matched && result.matchId) {
      emitMatchEvent(u.id, toUserId, result.matchId);
      if (autoMatched) sendOpener(result.matchId, toUserId, u.id);
    }
    res.json({ ...result, swipesLeft: left === null ? null : Math.max(0, left - (repeat ? 0 : 1)) });
  } catch (e) {
    next(e);
  }
}
