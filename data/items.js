import {items} from '../config/mongoCollections.js';
import validation from '../validation.js';
import {users} from '../config/mongoCollections.js';
import {ObjectId} from 'mongodb';

export const uploadItem = async (userId, type, title, category, optionalCategoryText, description, tags, location, photos) => {
    // Input validation
    userId = validation.checkObjectId(userId, 'userId');
    type = validation.checkType(type, 'type');
    title = validation.checkTitle(title, 'title');
    category = validation.checkCategory(category, optionalCategoryText, 'category');
    description = validation.checkDescription(description, 'description');
    tags = validation.checkTags(tags, 'tags');
    location = validation.checkLocation(location, 'location');
    photos = validation.checkPhotos(photos, 'photos');
    // Create Post
    const userCollection = await users();
    const user = await userCollection.findOne({_id: new ObjectId(userId)});
    if (!user) throw new Error('User not found');
    const itemCollection = await items();
    const newItem = {
        userId: new ObjectId(userId),
        type,
        title,
        category,
        description,
        tags,
        location,
        photos,
        createdAt: new Date(),
        status: 'lost',
        comments: [],
        claims: []
    };
    // Insert Post and Update User
    const insertInfo = await itemCollection.insertOne(newItem);
    if (!insertInfo) throw new Error('Could not add item');
    const updateInfo = await userCollection.updateOne({_id: new ObjectId(userId)}, {$push: {items: insertInfo.insertedId}});
    if (!updateInfo.acknowledged) throw new Error('Could not update user with new item');
    return { itemCreated: true };
}

export const editItem = async (itemId, userId, type, title, category, optionalCategoryText, description, tags, location, photos) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    type = validation.checkType(type, 'type');
    title = validation.checkTitle(title, 'title');
    category = validation.checkCategory(category, optionalCategoryText, 'category');
    description = validation.checkDescription(description, 'description');
    tags = validation.checkTags(tags, 'tags');
    location = validation.checkLocation(location, 'location');
    photos = validation.checkPhotos(photos, 'photos');
    // Update Post
    const itemCollection = await items();
    const updateInfo = await itemCollection.updateOne({_id: new ObjectId(itemId), userId: new ObjectId(userId)}, {$set: {type, title, category, description, tags, location, photos}});
    if (!updateInfo.acknowledged) throw new Error('Could not update item');
    return { itemUpdated: true };
}

export const deleteItem = async (itemId, userId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    // Delete Post
    const itemCollection = await items();
    const deleteInfo = await itemCollection.deleteOne({_id: new ObjectId(itemId), userId: new ObjectId(userId)});
    if (!deleteInfo) throw new Error('Could not delete item');
    // Update User
    const userCollection = await users();
    const updateInfo = await userCollection.updateOne({_id: new ObjectId(userId)}, {$pull: {items: new ObjectId(itemId)}});
    if (!updateInfo.acknowledged) throw new Error('Could not update user with deleted item');
    return { itemDeleted: true };
}

export const makeClaim = async (itemId, userId, claimText) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    claimText = validation.checkClaimText(claimText, 'claimText');
    // Create Claim
    const itemCollection = await items();
    const item = await itemCollection.findOne({_id: new ObjectId(itemId)});
    if (!item) throw new Error('Item not found');
    const newClaim = {
        itemId: new ObjectId(itemId),
        userId: new ObjectId(userId),
        claimDate: new Date(),
        status: 'pending',
        claimText
    };
    const updateInfo = await itemCollection.updateOne({_id: new ObjectId(itemId)}, {$push: {claims: newClaim}});
    if (!updateInfo.acknowledged) throw new Error('Could not add claim to item');
    return { claimMade: true };
}

export const getClaimsForItem = async (itemId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    // Get Claims
    const itemCollection = await items();
    const item = await itemCollection.findOne({_id: new ObjectId(itemId)});
    if (!item) throw new Error('Item not found');
    return item.claims;
}

// Claim-maker can withdraw their claim. Finds claims under an item belonging to their userId.
export const withdrawClaim = async (itemId, userId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    // Withdraw Claim
    const itemCollection = await items();
    const updateInfo = await itemCollection.updateOne({_id: new ObjectId(itemId), 'claims.userId': new ObjectId(userId)}, {$set: {'claims.$.status': 'withdrawn'}});
    if (!updateInfo.acknowledged) throw new Error('Could not withdraw claim from item');
    return { claimWithdrawn: true };
}

// Post-maker can accept a claim. Accepting a claim rejects all other claims. Uses claimId to identify the claim, and userId to ensure the accepting user is the original poster.
export const acceptClaim = async (itemId, userId, claimId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    claimId = validation.checkObjectId(claimId, 'claimId');
    // Accept Claim
    const itemCollection = await items();
    const updateInfo = await itemCollection.updateOne({_id: new ObjectId(itemId), userId: new ObjectId(userId), 'claims._id': new ObjectId(claimId)}, {$set: {'claims.$.status': 'accepted'}});
    if (!updateInfo.acknowledged) throw new Error('Could not accept claim for item');
    const autoRejectClaims = await itemCollection.updateMany({_id: new ObjectId(itemId), userId: new ObjectId(userId), 'claims._id': {$ne: new ObjectId(claimId)}}, {$set: {'claims.$.status': 'rejected'}});
    if (!autoRejectClaims.acknowledged) throw new Error('Could not auto-reject other claims for item');
    return { claimAccepted: true };
}

// Post-maker can reject a claim. Uses claimId to identify the claim, and userId to ensure the rejecting user is the original poster.
export const rejectClaim = async (itemId, userId, claimId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    claimId = validation.checkObjectId(claimId, 'claimId');
    // Reject Claim
    const itemCollection = await items();
    const updateInfo = await itemCollection.updateOne({_id: new ObjectId(itemId), userId: new ObjectId(userId), 'claims._id': new ObjectId(claimId)}, {$set: {'claims.$.status': 'rejected'}});
    if (!updateInfo.acknowledged) throw new Error('Could not reject claim for item');
    return { claimRejected: true };
}