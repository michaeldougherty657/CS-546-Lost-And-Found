import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { items } from '../config/mongoCollections.js';
import { requireLogin, requireLoginJson } from '../middlewares.js';
import {
  REWARDS,
  BADGE_LABELS,
  RETURN_POINTS,
  getRewardsSummary,
  redeemReward
} from '../data/rewards.js';
import { isFeatured } from './items.js';

const router = Router();

const dateText = (d) => (d ? new Date(d).toLocaleDateString('en-US') : '');

router.get('/', requireLogin, async (req, res) => {
  const me = req.session.user._id;
  let summary;
  try {
    summary = await getRewardsSummary(me);
  } catch (e) {
    return res.status(500).render('error', { title: 'Error', error: 'Could not load your rewards.' });
  }

  const itemCollection = await items();
  const openPosts = await itemCollection
    .find({ userId: new ObjectId(me), status: { $ne: 'returned' } }, { projection: { title: 1, featuredUntil: 1, status: 1 } })
    .sort({ _id: -1 })
    .toArray();

  res.render('rewards', {
    title: 'My Rewards',
    points: summary.points,
    returnPoints: RETURN_POINTS,
    badges: summary.badges.map((b) => BADGE_LABELS[b] || b),
    rewards: REWARDS.map((r) => ({
      ...r,
      isBadge: r.kind === 'badge',
      isFeature: r.kind === 'feature',
      owned: r.kind === 'badge' && summary.badges.includes(r.id),
      affordable: summary.points >= r.cost
    })),
    openPosts: openPosts.map((p) => ({
      _id: p._id.toString(),
      title: p.title,
      featuredText: isFeatured(p) ? ` (featured until ${dateText(p.featuredUntil)})` : ''
    })),
    history: summary.history.slice(0, 20).map((h) => ({
      amountText: h.amount > 0 ? `+${h.amount}` : String(h.amount),
      isGain: h.amount > 0,
      reason: h.reason,
      dateText: dateText(h.date)
    }))
  });
});

router.post('/redeem', requireLoginJson, async (req, res) => {
  const body = req.body || {};
  const rewardId = typeof body.rewardId === 'string' ? body.rewardId.trim() : '';
  const itemId = typeof body.itemId === 'string' && body.itemId.trim() ? body.itemId.trim() : null;
  if (!REWARDS.some((r) => r.id === rewardId)) {
    return res.status(400).json({ errors: ['Please choose a valid reward.'] });
  }
  try {
    await redeemReward(req.session.user._id, rewardId, itemId);
    return res.json({ ok: true });
  } catch (e) {
    return res.status(400).json({ errors: [e.message] });
  }
});

export default router;
