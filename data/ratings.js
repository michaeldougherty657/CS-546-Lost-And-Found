import { ObjectId } from 'mongodb';
import { users } from '../config/mongoCollections.js';
import validation from '../validation.js';
import { getItemById } from './items.js';

/*
    Helpfulness ratings ("Reporting")
    After an item is returned, the poster and the approved claimant can each
    rate the other from 1 to 5. A user's helpfulness score is the average of
    the ratings they received and is shown publicly.
*/

export const MAX_RATING_COMMENT = 200;

export const checkScore = (score) => {
  const n = Number(score);
  if ((typeof score !== 'number' && typeof score !== 'string') || !Number.isInteger(n) || n < 1 || n > 5) {
    throw new Error('Please choose a rating from 1 to 5.');
  }
  return n;
};

export const checkRatingComment = (comment) => {
  if (comment === undefined || comment === null) return '';
  if (typeof comment !== 'string') throw new Error('Comment must be text.');
  comment = comment.trim();
  if (comment.length > MAX_RATING_COMMENT) throw new Error(`Comment must be at most ${MAX_RATING_COMMENT} characters.`);
  return comment;
};

// The two people in a completed handoff, or null if the item is not returned.
export const handoffParties = (item) => {
  if (!item || item.status !== 'returned') return null;
  const accepted = (item.claims || []).find((c) => c.status === 'accepted');
  if (!accepted) return null;
  return { posterId: item.userId.toString(), claimantId: accepted.userId.toString() };
};

export const rateUser = async (raterId, itemId, score, comment) => {
  raterId = validation.checkObjectId(raterId, 'raterId');
  itemId = validation.checkObjectId(itemId, 'itemId');
  score = checkScore(score);
  comment = checkRatingComment(comment);

  const item = await getItemById(itemId);
  const parties = handoffParties(item);
  if (!parties) throw new Error('You can only rate someone after the item has been returned.');

  let rateeId;
  if (raterId === parties.posterId) rateeId = parties.claimantId;
  else if (raterId === parties.claimantId) rateeId = parties.posterId;
  else throw new Error('Only the two people in this handoff can rate each other.');

  const userCollection = await users();
  const rater = new ObjectId(raterId);
  const item_id = new ObjectId(itemId);
  // Only one rating per rater per item.
  const updateInfo = await userCollection.updateOne(
    { _id: new ObjectId(rateeId), ratings: { $not: { $elemMatch: { fromUserId: rater, itemId: item_id } } } },
    {
      $push: {
        ratings: { _id: new ObjectId(), fromUserId: rater, itemId: item_id, score, comment, date: new Date() }
      }
    }
  );
  if (updateInfo.matchedCount === 0) {
    const exists = await userCollection.findOne({ _id: new ObjectId(rateeId) }, { projection: { _id: 1 } });
    if (!exists) throw new Error('User not found');
    throw new Error('You already rated this handoff.');
  }
  return { rated: true };
};

// { average, count } from a user document (or anything with a ratings array).
export const helpfulnessFor = (user) => {
  const ratings = (user && user.ratings) || [];
  if (ratings.length === 0) return { average: null, count: 0 };
  const total = ratings.reduce((sum, r) => sum + r.score, 0);
  return { average: Math.round((total / ratings.length) * 10) / 10, count: ratings.length };
};

export const helpfulnessText = ({ average, count }) =>
  count === 0 ? 'No ratings yet' : `${average.toFixed(1)} / 5 (${count} ${count === 1 ? 'rating' : 'ratings'})`;
