import { Router } from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { ObjectId } from "mongodb";
import { items } from "../config/mongoCollections.js";
import {
  uploadItem,
  editItem,
  deleteItem,
  addComment,
  editComment,
  deleteComment,
} from "../data/items.js";
import { getUserById } from "../data/users.js";
import { requireLogin, requireLoginJson } from "../middlewares.js";
import { buildClaimView } from "./claims.js";
import { ZONES, ZONE_CENTERS } from "../public/js/zones.js";
import { helpfulnessFor, helpfulnessText } from "../data/ratings.js";
import { buildRatingView } from "./ratings.js";

const router = Router();
const CATEGORIES = [
  "Electronics",
  "Clothing",
  "Accessories",
  "Bags/Luggage",
  "Keys/Access Cards",
  "Wallets",
  "Books/Documents",
  "Medical/Personal Care",
  "Sports/Outdoors",
];
const MAX_PHOTOS = 5;

const UPLOAD_DIR = "public/uploads";
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${EXTENSIONS[file.mimetype]}`;
      cb(null, name);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_PHOTOS },
  fileFilter: (req, file, cb) => {
    if (EXTENSIONS[file.mimetype]) return cb(null, true);
    cb(new Error("Photos must be JPG, PNG, GIF or WEBP images."));
  },
});

const uploadPhotos = (req, res, next) => {
  upload.array("photos", MAX_PHOTOS)(req, res, (err) => {
    if (!err) return next();
    let message = err.message;
    if (err.code === "LIMIT_FILE_SIZE")
      message = "Each photo must be smaller than 5 MB.";
    if (
      err.code === "LIMIT_FILE_COUNT" ||
      err.code === "LIMIT_UNEXPECTED_FILE"
    ) {
      message = `You can upload at most ${MAX_PHOTOS} photos.`;
    }
    return res.status(400).json({ errors: [message] });
  });
};

const photoUrl = (file) => `/public/uploads/${file.filename}`;

const removePhotoFiles = (urls) => {
  for (const url of urls) {
    if (typeof url !== "string" || !url.startsWith("/public/uploads/"))
      continue;
    fs.unlink(path.join(UPLOAD_DIR, path.basename(url)), () => {});
  }
};

const readItemForm = (body) => {
  const errors = [];
  const str = (v) => (typeof v === "string" ? v.trim() : "");

  const type = str(body.type).toLowerCase();
  const title = str(body.title);
  const category = str(body.category);
  const description = str(body.description);
  const locationName = str(body.locationName);
  const zoneTag = str(body.zoneTag);
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const tags = str(body.tags)
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (type !== "lost" && type !== "found")
    errors.push("Please choose Lost or Found.");
  if (!title) errors.push("Title is required.");
  else if (title.length > 80) errors.push("Title must be under 80 characters.");
  if (!CATEGORIES.includes(category))
    errors.push("Please choose a valid category.");
  if (!description) errors.push("Description is required.");
  else if (description.length > 500)
    errors.push("Description must be under 500 characters.");
  if (tags.length > 10) errors.push("You can add at most 10 tags.");
  if (tags.some((t) => t.length > 20))
    errors.push("Each tag must be under 20 characters.");
  if (!locationName) errors.push("Location name is required.");
  else if (locationName.length > 50)
    errors.push("Location name must be under 50 characters.");
  if (!ZONES.includes(zoneTag)) errors.push("Please choose an area.");

  // Location input methods: an exact pin (clicked or found from an address),
  // or no pin at all, in which case the chosen area's center is used.
  let location;
  const hasPin = str(body.latitude) !== "" || str(body.longitude) !== "";
  if (hasPin) {
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      errors.push("The map pin is not a valid location. Please drop it again.");
    }
    const method = str(body.locationMethod) === "address" ? "address" : "pin";
    location = { locationName, latitude, longitude, zoneTag, method, approximate: false };
  } else {
    const center = ZONE_CENTERS[zoneTag] || {};
    location = {
      locationName,
      latitude: center.latitude,
      longitude: center.longitude,
      zoneTag,
      method: "zone",
      approximate: true,
    };
  }

  return {
    errors,
    data: {
      type,
      title,
      category,
      description,
      tags,
      location,
    },
  };
};

const formOptions = (item = {}) => ({
  typeOptions: [
    {
      value: "lost",
      label: "I lost something",
      selected: item.type === "lost",
    },
    {
      value: "found",
      label: "I found something",
      selected: item.type === "found",
    },
  ],
  categoryOptions: CATEGORIES.map((c) => ({
    value: c,
    selected: item.category === c,
  })),
  zoneOptions: ZONES.map((z) => ({
    value: z,
    selected: item.location && item.location.zoneTag === z,
  })),
});

export const statusText = (status) =>
  ({ lost: "Open", "claim pending": "Claim Pending", returned: "Returned" })[
    status
  ] || status;

export const isFeatured = (item) =>
  !!item.featuredUntil && new Date(item.featuredUntil) > new Date() && item.status !== "returned";

export const toView = (item) => ({
  ...item,
  _id: item._id.toString(),
  userId: item.userId.toString(),
  isFeatured: isFeatured(item),
  typeLabel: item.type === "found" ? "Found" : "Lost",
  isFound: item.type === "found",
  statusLabel: statusText(item.status),
  dateText: item.eventDate
    ? new Date(item.eventDate).toLocaleDateString("en-US")
    : "",
  tagsText: (item.tags || []).join(", "),
  coverPhoto: (item.photos || [])[0],
});

const findItem = async (id) => {
  if (typeof id !== "string" || !ObjectId.isValid(id)) return null;
  const itemCollection = await items();
  return itemCollection.findOne({ _id: new ObjectId(id) });
};

const buildComments = async (item, currentUser) => {
  const allComments = item.comments || [];
  const viewComments = [];

  for (const c of allComments) {
    let username = "Deleted";
    if (c.userId) {
      try {
        const user = await getUserById(c.userId.toString());
        username = user.username;
      } catch (e) {
        username = "Unknown user";
      }
    }
    viewComments.push({
      _id: c._id.toString(),
      text: c.text,
      username,
      isDeleted: c.userId === null,
      isMine:
        !!currentUser &&
        c.userId !== null &&
        c.userId.toString() === currentUser._id,
      parentCommentId: c.parentCommentId ? c.parentCommentId.toString() : null,
      replies: [],
    });
  }

  const topLevel = viewComments.filter((c) => c.parentCommentId === null);
  for (const reply of viewComments.filter((c) => c.parentCommentId !== null)) {
    const parent = topLevel.find((c) => c._id === reply.parentCommentId);
    if (parent) parent.replies.push(reply);
  }

  return topLevel;
};

router.get("/", async (req, res) => {
  const itemCollection = await items();
  const all = await itemCollection
    .find(
      { status: { $ne: "returned" } },
      { projection: { claims: 0, comments: 0 } },
    )
    .sort({ _id: -1 })
    .toArray();
  // Posts boosted with reward points stay on top (sort is stable, so newest-first is kept otherwise).
  all.sort((a, b) => Number(isFeatured(b)) - Number(isFeatured(a)));
  res.render("items/list", {
    title: "All Posts",
    items: all.map(toView),
    usesMap: true,
    ...formOptions(),
  });
});

router.get("/new", requireLogin, (req, res) => {
  res.render("items/form", {
    title: "Post an Item",
    heading: "Post a Lost or Found Item",
    action: "/items",
    method: "POST",
    submitText: "Publish Post",
    usesMap: true,
    ...formOptions(),
  });
});

router.post("/", requireLoginJson, uploadPhotos, async (req, res) => {
  const newPhotos = (req.files || []).map(photoUrl);
  const { errors, data } = readItemForm(req.body);
  if (errors.length > 0) {
    removePhotoFiles(newPhotos);
    return res.status(400).json({ errors });
  }

  try {
    const userId = req.session.user._id;
    await uploadItem(
      userId,
      data.type,
      data.title,
      data.category,
      "",
      data.description,
      data.tags,
      data.location,
      newPhotos,
    );

    const itemCollection = await items();
    const newest = await itemCollection
      .find({ userId: new ObjectId(userId) })
      .sort({ _id: -1 })
      .limit(1)
      .toArray();
    const redirect = newest.length ? `/items/${newest[0]._id}` : "/profile";
    return res.json({ redirect });
  } catch (e) {
    removePhotoFiles(newPhotos);
    return res.status(400).json({ errors: [e.message] });
  }
});

router.get("/:id", async (req, res) => {
  const item = await findItem(req.params.id);
  if (!item) {
    return res.status(404).render("error", {
      title: "Not Found",
      error: "This post does not exist.",
    });
  }
  const view = toView(item);
  delete view.claims;
  const currentUser = req.session.user;
  let poster = null;
  try {
    const user = await getUserById(view.userId);
    poster = { username: user.username, helpfulnessText: helpfulnessText(helpfulnessFor(user)) };
  } catch (e) {
    poster = null;
  }
  res.render("items/detail", {
    title: item.title,
    item: view,
    poster,
    rating: await buildRatingView(item, currentUser),
    isOwner: !!currentUser && currentUser._id === view.userId,
    usesMap: true,
    comments: await buildComments(item, currentUser),
    isLoggedIn: !!currentUser,
    claim: await buildClaimView(item, currentUser),
  });
});

router.get("/:id/edit", requireLogin, async (req, res) => {
  const item = await findItem(req.params.id);
  if (!item) {
    return res.status(404).render("error", {
      title: "Not Found",
      error: "This post does not exist.",
    });
  }
  if (item.userId.toString() !== req.session.user._id) {
    return res.status(403).render("error", {
      title: "Forbidden",
      error: "You can only edit your own posts.",
    });
  }
  res.render("items/form", {
    title: "Edit Post",
    heading: "Edit Post",
    action: `/items/${item._id}`,
    method: "PUT",
    submitText: "Save Changes",
    usesMap: true,
    isEdit: true,
    item: toView(item),
    ...formOptions(item),
  });
});

router.put("/:id", requireLoginJson, uploadPhotos, async (req, res) => {
  const newPhotos = (req.files || []).map(photoUrl);
  const fail = (status, errors) => {
    removePhotoFiles(newPhotos);
    return res.status(status).json({ errors });
  };

  const item = await findItem(req.params.id);
  if (!item) return fail(404, ["This post does not exist."]);
  if (item.userId.toString() !== req.session.user._id)
    return fail(403, ["You can only edit your own posts."]);

  const { errors, data } = readItemForm(req.body);
  if (errors.length > 0) return fail(400, errors);

  let keep = (req.body && req.body.keepPhotos) || [];
  if (!Array.isArray(keep)) keep = [keep];
  const oldPhotos = item.photos || [];
  const keptPhotos = oldPhotos.filter((p) => keep.includes(p));
  const photos = [...keptPhotos, ...newPhotos];
  if (photos.length > MAX_PHOTOS)
    return fail(400, [`A post can have at most ${MAX_PHOTOS} photos.`]);

  try {
    await editItem(
      item._id.toString(),
      req.session.user._id,
      data.type,
      data.title,
      data.category,
      "",
      data.description,
      data.tags,
      data.location,
      photos,
    );
    removePhotoFiles(oldPhotos.filter((p) => !keptPhotos.includes(p)));
    return res.json({ redirect: `/items/${item._id}` });
  } catch (e) {
    return fail(400, [e.message]);
  }
});

router.delete("/:id", requireLoginJson, async (req, res) => {
  const item = await findItem(req.params.id);
  if (!item)
    return res.status(404).json({ errors: ["This post does not exist."] });
  if (item.userId.toString() !== req.session.user._id) {
    return res
      .status(403)
      .json({ errors: ["You can only delete your own posts."] });
  }
  try {
    await deleteItem(item._id.toString(), req.session.user._id);
    removePhotoFiles(item.photos || []);
    return res.json({ redirect: "/profile" });
  } catch (e) {
    return res.status(400).json({ errors: [e.message] });
  }
});

router.post("/:id/comments", requireLoginJson, async (req, res) => {
  const body = req.body || {};

  const itemId = req.params.id;
  const userId = req.session.user._id;
  const text = body.text;
  const parentCommentId = body.parentCommentId || null;

  try {
    await addComment(itemId, userId, text, parentCommentId);
    return res.json({ ok: true });
  } catch (e) {
    return res.status(400).json({ errors: [e.message] });
  }
});

router.put("/:id/comments/:commentId", requireLoginJson, async (req, res) => {
  const body = req.body || {};

  const itemId = req.params.id;
  const commentId = req.params.commentId;
  const userId = req.session.user._id;
  const text = body.text;

  try {
    await editComment(itemId, commentId, userId, text);
    return res.json({ ok: true });
  } catch (e) {
    return res.status(400).json({ errors: [e.message] });
  }
});

router.delete(
  "/:id/comments/:commentId",
  requireLoginJson,
  async (req, res) => {
    const itemId = req.params.id;
    const commentId = req.params.commentId;
    const userId = req.session.user._id;

    try {
      await deleteComment(itemId, commentId, userId);
      return res.json({ ok: true });
    } catch (e) {
      return res.status(400).json({ errors: [e.message] });
    }
  },
);

export default router;
