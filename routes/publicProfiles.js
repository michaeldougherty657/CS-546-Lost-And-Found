import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { users, items } from '../config/mongoCollections.js';
import { helpfulnessFor, helpfulnessText } from '../data/ratings.js';
import { BADGE_LABELS } from '../data/rewards.js';
import { getGroupsForUser } from '../data/groups.js';
import { toView } from './items.js';

const router = Router();

const dateText = (d) => (d ? new Date(d).toLocaleDateString('en-US') : '');

router.get('/:username', async (req, res) => {
  const username = typeof req.params.username === 'string' ? req.params.username.trim().toLowerCase() : '';
  const notFound = () =>
    res.status(404).render('error', { title: 'Not Found', error: 'This user does not exist.' });
  if (!/^[a-z0-9]{5,15}$/.test(username)) return notFound();

  const userCollection = await users();
  const user = await userCollection.findOne(
    { username },
    { projection: { username: 1, firstName: 1, lastName: 1, ratings: 1, badges: 1 } }
  );
  if (!user) return notFound();

  const ratings = [...(user.ratings || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
  const raterIds = [...new Set(ratings.map((r) => r.fromUserId.toString()))].map((id) => new ObjectId(id));
  const raters = raterIds.length
    ? await userCollection.find({ _id: { $in: raterIds } }, { projection: { username: 1 } }).toArray()
    : [];
  const raterName = Object.fromEntries(raters.map((u) => [u._id.toString(), u.username]));

  const itemCollection = await items();
  const posts = await itemCollection
    .find({ userId: user._id, status: { $ne: 'returned' } }, { projection: { claims: 0, comments: 0 } })
    .sort({ _id: -1 })
    .toArray();

  const helpfulness = helpfulnessFor(user);
  res.render('users/public', {
    title: `@${user.username}`,
    profile: {
      username: user.username,
      displayName: `${user.firstName} ${(user.lastName || '').charAt(0)}.`,
      helpfulnessText: helpfulnessText(helpfulness),
      average: helpfulness.average,
      badges: (user.badges || []).map((b) => BADGE_LABELS[b] || b)
    },
    isMe: !!req.session.user && req.session.user._id === user._id.toString(),
    ratings: ratings.slice(0, 10).map((r) => ({
      score: r.score,
      comment: r.comment,
      from: raterName[r.fromUserId.toString()] || 'unknown',
      dateText: dateText(r.date)
    })),
    groups: (await getGroupsForUser(user._id.toString())).map((g) => ({ _id: g._id.toString(), name: g.name })),
    posts: posts.map(toView)
  });
});

export default router;
