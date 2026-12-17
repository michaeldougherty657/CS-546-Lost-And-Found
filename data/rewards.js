import { ObjectId } from 'mongodb';
import { users, items } from '../config/mongoCollections.js';
import validation from '../validation.js';

/*
    Reward points
    - Finders earn points when an item they found is confirmed as returned.
    - Points can be redeemed for on-site rewards: profile badges, or featuring
      one of your posts at the top of the Browse page for a few days.
*/

export const RETURN_POINTS = 50;
export const FEATURE_DAYS = 7;

export const REWARDS = [
  {
    id: 'helping-hand',
    kind: 'badge',
    name: 'Helping Hand badge',
    cost: 50,
    description: 'Show a Helping Hand badge on your public profile.'
  },
  {
    id: 'feature-post',
    kind: 'feature',
    name: 'Feature a post',
    cost: 75,
    description: `Pin one of your open posts to the top of the Browse page for ${FEATURE_DAYS} days.`
  },
  {
    id: 'super-finder',
    kind: 'badge',
    name: 'Super Finder badge',
    cost: 150,
    description: 'Show a Super Finder badge on your public profile.'
  }
];

export const BADGE_LABELS = {
  'helping-hand': 'Helping Hand',
  'super-finder': 'Super Finder'
};

const historyEntry = (amount, reason, itemId = null) => ({
  _id: new ObjectId(),
  amount,
  reason,
  itemId: itemId ? new ObjectId(itemId) : null,
  date: new Date()
});

export const awardPoints = async (userId, amount, reason, itemId = null) => {
  userId = validation.checkObjectId(userId, 'userId');
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('amount must be a positive whole number!');
  if (!reason || typeof reason !== 'string' || reason.trim().length === 0) throw new Error('reason must be a non-empty string!');
  if (itemId !== null) itemId = validation.checkObjectId(itemId, 'itemId');

  const userCollection = await users();
  const updateInfo = await userCollection.updateOne(
    { _id: new ObjectId(userId) },
    { $inc: { points: amount }, $push: { pointsHistory: historyEntry(amount, reason.trim(), itemId) } }
  );
  if (updateInfo.matchedCount === 0) throw new Error('User not found');
  return { pointsAwarded: amount };
};

// The person who found the item: the poster of a "found" post, or the
// approved claimant on a "lost" post.
export const finderIdFor = (item) => {
  if (item.type === 'found') return item.userId.toString();
  const accepted = (item.claims || []).find((c) => c.status === 'accepted');
  return accepted ? accepted.userId.toString() : null;
};

// Called once, when the poster confirms the item was returned.
export const awardReturnPoints = async (item) => {
  const finderId = finderIdFor(item);
  if (!finderId) return null;
  await awardPoints(finderId, RETURN_POINTS, `Returned "${item.title}" to its owner`, item._id.toString());
  return finderId;
};

export const redeemReward = async (userId, rewardId, itemId = null) => {
  userId = validation.checkObjectId(userId, 'userId');
  const reward = REWARDS.find((r) => r.id === rewardId);
  if (!reward) throw new Error('That reward does not exist.');

  const userCollection = await users();
  const me = new ObjectId(userId);
  const notEnough = 'You do not have enough points for this reward.';

  if (reward.kind === 'badge') {
    // Only deducts if the user has the points and does not own the badge yet.
    const updateInfo = await userCollection.updateOne(
      { _id: me, points: { $gte: reward.cost }, badges: { $ne: reward.id } },
      {
        $inc: { points: -reward.cost },
        $addToSet: { badges: reward.id },
        $push: { pointsHistory: historyEntry(-reward.cost, `Redeemed: ${reward.name}`) }
      }
    );
    if (updateInfo.matchedCount === 0) {
      const user = await userCollection.findOne({ _id: me }, { projection: { badges: 1 } });
      if (!user) throw new Error('User not found');
      if ((user.badges || []).includes(reward.id)) throw new Error('You already have this badge.');
      throw new Error(notEnough);
    }
    return { redeemed: true, rewardId: reward.id };
  }

  // Feature a post
  itemId = validation.checkObjectId(itemId, 'Post');
  const itemCollection = await items();
  const item = await itemCollection.findOne({ _id: new ObjectId(itemId), userId: me });
  if (!item) throw new Error('You can only feature your own posts.');
  if (item.status === 'returned') throw new Error('Returned posts cannot be featured.');

  const updateInfo = await userCollection.updateOne(
    { _id: me, points: { $gte: reward.cost } },
    {
      $inc: { points: -reward.cost },
      $push: {
        pointsHistory: historyEntry(-reward.cost, `Featured "${item.title}" for ${FEATURE_DAYS} days`, itemId)
      }
    }
  );
  if (updateInfo.matchedCount === 0) throw new Error(notEnough);

  // Extends an existing feature instead of resetting it.
  const now = new Date();
  const start = item.featuredUntil && new Date(item.featuredUntil) > now ? new Date(item.featuredUntil) : now;
  const featuredUntil = new Date(start.getTime() + FEATURE_DAYS * 24 * 60 * 60 * 1000);
  await itemCollection.updateOne({ _id: item._id }, { $set: { featuredUntil } });
  return { redeemed: true, rewardId: reward.id, featuredUntil };
};

export const getRewardsSummary = async (userId) => {
  userId = validation.checkObjectId(userId, 'userId');
  const userCollection = await users();
  const user = await userCollection.findOne(
    { _id: new ObjectId(userId) },
    { projection: { points: 1, badges: 1, pointsHistory: 1 } }
  );
  if (!user) throw new Error('User not found');
  return {
    points: user.points || 0,
    badges: user.badges || [],
    history: [...(user.pointsHistory || [])].sort((a, b) => new Date(b.date) - new Date(a.date))
  };
};
