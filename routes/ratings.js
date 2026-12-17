import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { users } from '../config/mongoCollections.js';
import { requireLoginJson } from '../middlewares.js';
import { handoffParties, rateUser } from '../data/ratings.js';

const router = Router();

// What the item page shows in the "Rate this handoff" panel, or null.
export const buildRatingView = async (item, currentUser) => {
  if (!currentUser) return null;
  const parties = handoffParties(item);
  if (!parties) return null;
  const me = currentUser._id;
  let otherId;
  if (me === parties.posterId) otherId = parties.claimantId;
  else if (me === parties.claimantId) otherId = parties.posterId;
  else return null;

  const userCollection = await users();
  const other = await userCollection.findOne(
    { _id: new ObjectId(otherId) },
    { projection: { username: 1, ratings: 1 } }
  );
  if (!other) return null;
  const mine = (other.ratings || []).find(
    (r) => r.fromUserId.toString() === me && r.itemId.toString() === item._id.toString()
  );
  return {
    otherUsername: other.username,
    alreadyRated: !!mine,
    myScore: mine ? mine.score : null,
    scoreOptions: [1, 2, 3, 4, 5]
  };
};

router.post('/:id/rating', requireLoginJson, async (req, res) => {
  const body = req.body || {};
  try {
    await rateUser(req.session.user._id, req.params.id, body.score, body.comment);
    return res.json({ ok: true });
  } catch (e) {
    return res.status(400).json({ errors: [e.message] });
  }
});

export default router;
