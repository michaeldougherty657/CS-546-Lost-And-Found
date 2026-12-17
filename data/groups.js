import { ObjectId } from 'mongodb';
import { groups, items } from '../config/mongoCollections.js';
import validation from '../validation.js';
import { getUserById } from './users.js';
import { ZONES } from '../public/js/zones.js';

/*
    Groups
    Users can create and join groups, optionally tied to an area. A group page
    shows open posts from its members and from its area.
*/

export const GROUP_NAME_MIN = 3;
export const GROUP_NAME_MAX = 40;
export const GROUP_DESCRIPTION_MAX = 300;

export const checkGroupFields = (name, description, zoneTag) => {
  const errors = [];
  name = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  description = typeof description === 'string' ? description.trim() : '';
  zoneTag = typeof zoneTag === 'string' ? zoneTag.trim() : '';

  if (!name) errors.push('Group name is required.');
  else if (name.length < GROUP_NAME_MIN || name.length > GROUP_NAME_MAX) {
    errors.push(`Group name must be between ${GROUP_NAME_MIN} and ${GROUP_NAME_MAX} characters.`);
  } else if (!/^[A-Za-z0-9 '&.,-]+$/.test(name)) {
    errors.push("Group name can only use letters, numbers, spaces and ' & . , -");
  }
  if (!description) errors.push('Description is required.');
  else if (description.length > GROUP_DESCRIPTION_MAX) {
    errors.push(`Description must be at most ${GROUP_DESCRIPTION_MAX} characters.`);
  }
  if (zoneTag && !ZONES.includes(zoneTag)) errors.push('Please choose a valid area.');

  return { errors, name, description, zoneTag: zoneTag || null };
};

export const createGroup = async (ownerId, name, description, zoneTag) => {
  ownerId = validation.checkObjectId(ownerId, 'ownerId');
  const checked = checkGroupFields(name, description, zoneTag);
  if (checked.errors.length) throw new Error(checked.errors[0]);
  await getUserById(ownerId);

  const groupCollection = await groups();
  const nameLower = checked.name.toLowerCase();
  if (await groupCollection.findOne({ nameLower })) throw new Error('A group with that name already exists.');

  const owner = new ObjectId(ownerId);
  const insertInfo = await groupCollection.insertOne({
    name: checked.name,
    nameLower,
    description: checked.description,
    zoneTag: checked.zoneTag,
    ownerId: owner,
    members: [owner],
    createdAt: new Date()
  });
  if (!insertInfo.acknowledged) throw new Error('Could not create group');
  return { groupId: insertInfo.insertedId.toString() };
};

export const getAllGroups = async () => {
  const groupCollection = await groups();
  return groupCollection.find({}).sort({ createdAt: -1 }).toArray();
};

export const getGroupById = async (groupId) => {
  groupId = validation.checkObjectId(groupId, 'groupId');
  const groupCollection = await groups();
  const group = await groupCollection.findOne({ _id: new ObjectId(groupId) });
  if (!group) throw new Error('Group not found');
  return group;
};

export const getGroupsForUser = async (userId) => {
  userId = validation.checkObjectId(userId, 'userId');
  const groupCollection = await groups();
  return groupCollection.find({ members: new ObjectId(userId) }).sort({ name: 1 }).toArray();
};

export const joinGroup = async (groupId, userId) => {
  groupId = validation.checkObjectId(groupId, 'groupId');
  userId = validation.checkObjectId(userId, 'userId');
  await getUserById(userId);
  const groupCollection = await groups();
  const updateInfo = await groupCollection.updateOne(
    { _id: new ObjectId(groupId) },
    { $addToSet: { members: new ObjectId(userId) } }
  );
  if (updateInfo.matchedCount === 0) throw new Error('Group not found');
  return { joined: true };
};

export const leaveGroup = async (groupId, userId) => {
  groupId = validation.checkObjectId(groupId, 'groupId');
  userId = validation.checkObjectId(userId, 'userId');
  const group = await getGroupById(groupId);
  if (group.ownerId.toString() === userId) {
    throw new Error('You created this group, so you cannot leave it. You can delete it instead.');
  }
  const groupCollection = await groups();
  await groupCollection.updateOne({ _id: group._id }, { $pull: { members: new ObjectId(userId) } });
  return { left: true };
};

export const deleteGroup = async (groupId, userId) => {
  groupId = validation.checkObjectId(groupId, 'groupId');
  userId = validation.checkObjectId(userId, 'userId');
  const groupCollection = await groups();
  const deleteInfo = await groupCollection.deleteOne({ _id: new ObjectId(groupId), ownerId: new ObjectId(userId) });
  if (deleteInfo.deletedCount === 0) throw new Error('Only the person who created this group can delete it.');
  return { deleted: true };
};

// Open posts made by members, or located in the group's area.
export const getGroupItems = async (group) => {
  const or = [{ userId: { $in: group.members } }];
  if (group.zoneTag) or.push({ 'location.zoneTag': group.zoneTag });
  const itemCollection = await items();
  return itemCollection
    .find({ status: { $ne: 'returned' }, $or: or }, { projection: { claims: 0, comments: 0 } })
    .sort({ _id: -1 })
    .limit(50)
    .toArray();
};
