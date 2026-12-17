import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { users } from '../config/mongoCollections.js';
import { requireLogin } from '../middlewares.js';
import {
  checkGroupFields,
  createGroup,
  getAllGroups,
  getGroupById,
  joinGroup,
  leaveGroup,
  deleteGroup,
  getGroupItems,
  GROUP_NAME_MAX,
  GROUP_DESCRIPTION_MAX
} from '../data/groups.js';
import { ZONES } from '../public/js/zones.js';
import { toView } from './items.js';

const router = Router();

const zoneOptions = (selected) => ZONES.map((z) => ({ value: z, selected: z === selected }));

const notFound = (res) =>
  res.status(404).render('error', { title: 'Not Found', error: 'This group does not exist.' });

const findGroup = async (id) => {
  if (typeof id !== 'string' || !ObjectId.isValid(id)) return null;
  try {
    return await getGroupById(id);
  } catch (e) {
    return null;
  }
};

const summary = (group, me) => ({
  _id: group._id.toString(),
  name: group.name,
  description: group.description,
  zoneTag: group.zoneTag,
  memberCount: group.members.length,
  isMember: !!me && group.members.some((m) => m.toString() === me),
  isOwner: !!me && group.ownerId.toString() === me
});

router.get('/', async (req, res) => {
  const me = req.session.user ? req.session.user._id : null;
  const all = (await getAllGroups()).map((g) => summary(g, me));
  res.render('groups/list', {
    title: 'Groups',
    myGroups: all.filter((g) => g.isMember),
    otherGroups: all.filter((g) => !g.isMember)
  });
});

router.get('/new', requireLogin, (req, res) => {
  res.render('groups/form', {
    title: 'Create a Group',
    zoneOptions: zoneOptions(''),
    nameMax: GROUP_NAME_MAX,
    descriptionMax: GROUP_DESCRIPTION_MAX
  });
});

router.post('/', requireLogin, async (req, res) => {
  const body = req.body || {};
  const { errors, name, description, zoneTag } = checkGroupFields(body.name, body.description, body.zoneTag);
  const rerender = (errs) =>
    res.status(400).render('groups/form', {
      title: 'Create a Group',
      errors: errs,
      name,
      description,
      zoneOptions: zoneOptions(zoneTag),
      nameMax: GROUP_NAME_MAX,
      descriptionMax: GROUP_DESCRIPTION_MAX
    });
  if (errors.length) return rerender(errors);
  try {
    const { groupId } = await createGroup(req.session.user._id, name, description, zoneTag || '');
    return res.redirect(`/groups/${groupId}`);
  } catch (e) {
    return rerender([e.message]);
  }
});

router.get('/:id', async (req, res) => {
  const group = await findGroup(req.params.id);
  if (!group) return notFound(res);
  const me = req.session.user ? req.session.user._id : null;

  const userCollection = await users();
  const members = await userCollection
    .find({ _id: { $in: group.members } }, { projection: { username: 1 } })
    .sort({ username: 1 })
    .toArray();
  const owner = members.find((m) => m._id.toString() === group.ownerId.toString());

  const posts = (await getGroupItems(group)).map(toView);
  // Only what the map needs; "<" is escaped so the JSON is safe inside a <script> tag.
  const mapItems = posts.map((p) => ({
    _id: p._id,
    title: p.title,
    type: p.type,
    status: p.status,
    photos: p.coverPhoto ? [p.coverPhoto] : [],
    location: p.location
  }));

  res.render('groups/detail', {
    title: group.name,
    usesMap: true,
    group: summary(group, me),
    isLoggedIn: !!me,
    ownerUsername: owner ? owner.username : 'unknown',
    members: members.map((m) => m.username),
    posts,
    mapItemsJson: JSON.stringify(mapItems).replace(/</g, '\\u003c')
  });
});

const groupAction = (action) => async (req, res) => {
  const group = await findGroup(req.params.id);
  if (!group) return notFound(res);
  try {
    await action(group._id.toString(), req.session.user._id);
  } catch (e) {
    return res.status(400).render('error', { title: 'Groups', error: e.message });
  }
  return res.redirect(action === deleteGroup ? '/groups' : `/groups/${group._id}`);
};

router.post('/:id/join', requireLogin, groupAction(joinGroup));
router.post('/:id/leave', requireLogin, groupAction(leaveGroup));
router.post('/:id/delete', requireLogin, groupAction(deleteGroup));

export default router;
