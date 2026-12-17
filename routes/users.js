import { Router } from 'express';
import validation from '../validation.js';
import { ObjectId } from 'mongodb';
import { items } from '../config/mongoCollections.js';
import { statusText } from './items.js';
import { getOrCreateVerificationCode, formatCode } from '../data/verification.js';
import {
  createUser,
  authenticateUsername,
  authenticateEmail,
  getUserById,
  updateUser,
  changePassword
} from '../data/users.js';
import { helpfulnessFor, helpfulnessText } from '../data/ratings.js';
import { BADGE_LABELS } from '../data/rewards.js';
import { getGroupsForUser } from '../data/groups.js';
import { labelFor } from './claims.js';

const router = Router();

router
  .route('/register')
  .get((req, res) => {
    res.render('register', { title: 'Register' });
  })
  .post(async (req, res) => {
    const { firstName, lastName, username, email, password, confirmPassword } = req.body;
    const errors = [];

    try { validation.checkName(firstName, 'First name'); } catch (e) { errors.push(e.message); }
    try { validation.checkName(lastName, 'Last name'); } catch (e) { errors.push(e.message); }
    try { validation.checkUsername(username, 'Username'); } catch (e) { errors.push(e.message); }
    try { validation.checkEmail(email, 'Email'); } catch (e) { errors.push(e.message); }
    try { validation.checkPassword(password, 'Password'); } catch (e) { errors.push(e.message); }
    if (password !== confirmPassword) errors.push('Passwords do not match!');

    const keep = { firstName, lastName, username, email };

    if (errors.length > 0) {
      return res.status(400).render('register', { title: 'Register', errors, ...keep });
    }

    try {
      await createUser(firstName, lastName, username, email, password);
      return res.redirect('/login');
    } catch (e) {
      return res.status(400).render('register', {
        title: 'Register',
        errors: [e.message],
        ...keep
      });
    }
  });

router
  .route('/login')
  .get((req, res) => {
    res.render('login', { title: 'Log In' });
  })
  .post(async (req, res) => {
    const { identifier, password } = req.body;

    if (!identifier || typeof identifier !== 'string' || identifier.trim().length === 0 ||
        !password || typeof password !== 'string') {
      return res.status(400).render('login', {
        title: 'Log In',
        errors: ['Please enter your username/email and password.'],
        identifier
      });
    }

    try {
      const user = identifier.includes('@')
        ? await authenticateEmail(identifier, password)
        : await authenticateUsername(identifier, password);

      req.session.user = {
        _id: user._id.toString(),
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        email: user.email
      };
      return res.redirect('/profile');
    } catch (e) {
      return res.status(400).render('login', {
        title: 'Log In',
        errors: ['Invalid username/email or password.'],
        identifier
      });
    }
  });

router.get('/profile', async (req, res) => {
  const user = req.session.user;
  const me = new ObjectId(user._id);
  const itemCollection = await items();

  const myItems = await itemCollection
    .find({ userId: me }, { projection: { comments: 0 } })
    .sort({ _id: -1 })
    .toArray();

  const claimedItems = await itemCollection
    .find({ 'claims.userId': me }, { projection: { title: 1, status: 1, photos: 1, claims: 1 } })
    .toArray();

  const myClaims = claimedItems
    .map((item) => {
      const latest = item.claims
        .filter((c) => c.userId.toString() === user._id)
        .sort((a, b) => new Date(b.claimDate) - new Date(a.claimDate))[0];
      return {
        itemId: item._id.toString(),
        title: item.title,
        coverPhoto: (item.photos || [])[0],
        claimDate: latest.claimDate,
        dateText: new Date(latest.claimDate).toLocaleDateString('en-US'),
        statusLabel: labelFor(latest.status, item.status),
        statusClass: latest.status.replace(' ', '-')
      };
    })
    .sort((a, b) => new Date(b.claimDate) - new Date(a.claimDate));

  // Reward points, badges, helpfulness score and groups
  let account = {};
  try {
    account = await getUserById(user._id);
  } catch (e) {
    account = {};
  }
  let myGroups = [];
  try {
    myGroups = (await getGroupsForUser(user._id)).map((g) => ({ _id: g._id.toString(), name: g.name }));
  } catch (e) {
    myGroups = [];
  }

  let verificationCode = '';
  try {
    verificationCode = formatCode(await getOrCreateVerificationCode(user._id));
  } catch (e) {
    verificationCode = '';
  }

    res.render('profile', {
    title: 'My Profile',
    user,
    justUpdated: req.query.updated === '1',
    verificationCode,
    points: account.points || 0,
    badges: (account.badges || []).map((b) => BADGE_LABELS[b] || b),
    helpfulnessText: helpfulnessText(helpfulnessFor(account)),
    myGroups,
    myClaims,
    myItems: myItems.map((item) => ({
      _id: item._id.toString(),
      title: item.title,
      typeLabel: item.type === 'found' ? 'Found' : 'Lost',
      isFound: item.type === 'found',
      statusLabel: statusText(item.status),
      coverPhoto: (item.photos || [])[0],
      pendingClaims: (item.claims || []).filter((c) => c.status === 'pending').length
    }))
  });
});

router.get('/profile/edit', async (req, res) => {
  try {
    const user = await getUserById(req.session.user._id);
    res.render('profile_edit', {
      title: 'Edit Profile',
      user: {
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        email: user.email
      }
    });
  } catch (e) {
    res.status(500).render('error', { title: 'Error', error: 'Could not load your profile.' });
  }
});

router.put('/profile', async (req, res) => {
  const { firstName, lastName, username, email } = req.body || {};
  const errors = [];
  try { validation.checkName(firstName, 'First name'); } catch (e) { errors.push(e.message); }
  try { validation.checkName(lastName, 'Last name'); } catch (e) { errors.push(e.message); }
  try { validation.checkUsername(username, 'Username'); } catch (e) { errors.push(e.message); }
  try { validation.checkEmail(email, 'Email'); } catch (e) { errors.push(e.message); }
  if (errors.length > 0) return res.status(400).json({ errors });

  try {
    await updateUser(req.session.user._id, firstName, lastName, username, email);
    const updated = await getUserById(req.session.user._id);
    req.session.user = {
      ...req.session.user,
      firstName: updated.firstName,
      lastName: updated.lastName,
      username: updated.username,
      email: updated.email
    };
    return res.json({ redirect: '/profile?updated=1' });
  } catch (e) {
    return res.status(400).json({ errors: [e.message] });
  }
});

router.put('/profile/password', async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  const errors = [];
  if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
    errors.push('Please enter your current password.');
  }
  try { validation.checkPassword(newPassword, 'New password'); } catch (e) { errors.push(e.message); }
  if (newPassword !== confirmPassword) errors.push('New passwords do not match!');
  if (errors.length > 0) return res.status(400).json({ errors });

  try {
    await changePassword(req.session.user._id, currentPassword, newPassword);
    return res.json({ ok: true });
  } catch (e) {
    let message = e.message;
    if (message === 'currentPassword is incorrect') message = 'Your current password is incorrect.';
    return res.status(400).json({ errors: [message] });
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('LostAndFoundSession');
    res.redirect('/');
  });
});

export default router;