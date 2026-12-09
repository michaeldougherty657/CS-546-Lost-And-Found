import {items} from '../config/mongoCollections.js';
import validation from '../validation.js';
import {users} from '../config/mongoCollections.js';
import {ObjectId} from 'mongodb';
import {getUserById} from './users.js';

/*
    Manage Items (upload, edit, delete)
*/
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
    const user = await getUserById(userId);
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
        eventDate: new Date(),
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
    const updateInfo = await itemCollection.updateOne(
        {_id: new ObjectId(itemId), userId: new ObjectId(userId)}, 
        {$set: {type, title, category, description, tags, location, photos}});
    if (updateInfo.matchedCount === 0) throw new Error('Could not update item');
    return { itemUpdated: true };
}

export const deleteItem = async (itemId, userId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    // Delete Post
    const itemCollection = await items();
    const deleteInfo = await itemCollection.deleteOne({_id: new ObjectId(itemId), userId: new ObjectId(userId)});
    if (deleteInfo.deletedCount === 0) throw new Error('Could not delete item');
    // Update User
    const userCollection = await users();
    const updateInfo = await userCollection.updateOne(
        {_id: new ObjectId(userId)}, 
        {$pull: {items: new ObjectId(itemId)}});
    if (!updateInfo.acknowledged) throw new Error('Could not update user with deleted item');
    return { itemDeleted: true };
}

/* 
    Get items by an attribute (itemId, userId, type, category, tags)
*/
export const getItemById = async (itemId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    // Get Post
    const itemCollection = await items();
    const item = await itemCollection.findOne({_id: new ObjectId(itemId)});
    if (!item) throw new Error('Item not found');
    return item;
};

export const getItemsByUserId = async (userId) => {
    // Input validation
    userId = validation.checkObjectId(userId, 'userId');
    // Get Posts
    const user = await getUserById(userId);
    if (!user) throw new Error('User not found');
    const itemCollection = await items();
    const items = await itemCollection.find({_id: {$in: user.items}}).toArray();
    return items;
}

export const getItemsByType = async (type) => {
    // Input validation
    type = validation.checkType(type, 'type');
    // Get Posts
    const itemCollection = await items();
    const items = await itemCollection.find({type}).toArray();
    return items;
}

export const getItemsByCategory = async (category, optionalCategoryText) => {
    // Input validation
    category = validation.checkCategory(category, optionalCategoryText, 'category');
    // Get Posts
    const itemCollection = await items();
    const items = await itemCollection.find({category}).toArray();
    return items;
}

export const getItemsByTags = async (tags) => {
    // Input validation
    tags = validation.checkTags(tags, 'tags');
    // Get Posts
    const itemCollection = await items();
    const items = await itemCollection.find({tags: {$in: tags}}).toArray();
    return items;
};

/*
    Manage claims (make, withdraw, accept, reject)
*/
export const makeClaim = async (itemId, userId, claimText) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    claimText = validation.checkClaimText(claimText, 'claimText');
    // Get Item
    const item = await getItemById(itemId);
    if (!item) throw new Error('Item not found');
    // Check Item Status
    if (item.status === 'returned') throw new Error('Item has already been returned')
    if (item.type === 'lost') throw new Error('Item is not available for claims')
    // Check Item Doesn't Belong to User
    if (item.userId.toString() === userId) throw new Error('Cannot claim your own item')
    // Check If User Already Has A Pending Or Accepted Claim
    const existingClaim = item.claims.find(claim => claim.userId.toString() === userId && ['pending','accepted', 'on hold'].includes(claim.status));
    if (existingClaim) throw new Error('User has already made a claim on this item');
    // Create Claim
    const claimId = new ObjectId();
    const newClaim = {
        _id: claimId,
        itemId: new ObjectId(itemId),
        userId: new ObjectId(userId),
        claimDate: new Date(),
        status: 'pending',
        claimText
    };
    const itemCollection = await items();
    const updateInfo = await itemCollection.updateOne(
        {_id: new ObjectId(itemId)}, 
        {$push: {claims: newClaim}});
    if (!updateInfo.acknowledged) throw new Error('Could not add claim to item');
    return { claimMade: true };
}

// Claim-maker can withdraw their claim. Finds claims under an item belonging to their userId.
export const withdrawClaim = async (itemId, userId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    // Get Item
    const itemCollection = await items();
    const item = await itemCollection.findOne({_id: new ObjectId(itemId)});
    if (!item) throw new Error('Item not found.')
    // Find User Claim
    const claimExists = item.claims.some(claim => claim.userId.toString() === userId && ['pending','accepted', 'on hold'].includes(claim.status));
    if (!claimExists) throw new Error('User does not have an existing claim on this item');
    // Update Claims
    const updatedClaims = item.claims.map(claim => {
        if (claim.userId.toString() === userId && ['pending','accepted', 'on hold'].includes(claim.status)) {
            return {...claim, status: 'withdrawn'};
        }
        // If claim was accepted, take other claims off hold
        if (item.claims.some(c => c.userId.toString() === userId && c.status === 'accepted') && claim.status === 'on hold') {
            return {...claim, status: 'pending'};
        }
        return claim;
    });
    // Update Item (If accepted claim withdrawn)]
    const acceptedClaimWithdrawn = item.claims.some(claim => claim.userId.toString() === userId && claim.status === 'accepted');
    const updateInfo = await itemCollection.updateOne(
        {_id: new ObjectId(itemId)},
        {$set: {
            claims: updatedClaims,
            ...(acceptedClaimWithdrawn && {status: 'lost'})
        }});
    if (updateInfo.matchedCount === 0) throw new Error('Could not withdraw claim from item');
    return { claimWithdrawn: true };
}

// Poster can accept a claim. Accepting a claim puts other claims on hold. Uses claimId to identify the claim, and userId to ensure the accepting user is the original poster.
export const acceptClaim = async (itemId, userId, claimId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    claimId = validation.checkObjectId(claimId, 'claimId');
    // Get Item and Verify User Owns It
    const itemCollection = await items();
    const item = await itemCollection.findOne({_id: new ObjectId(itemId), userId: new ObjectId(userId)});
    if (!item) throw new Error('Item not found.')
    // Verify Item Status
    if (item.status !== 'lost') throw new Error('Item is not available for claim.');
    // Verify Claim is Pending
    const claimExists = item.claims.some(claim => claim._id.toString() === claimId && claim.status === 'pending');
    if (!claimExists) throw new Error('Pending claim not found.')
    // Update Claims
    const updatedClaims = item.claims.map(claim => {
        if (claim._id.toString() === claimId) {
            return {...claim, status: 'accepted'};
        }
        if (claim.status === 'pending') {
            return {...claim, status: 'on hold'};
        }
        return claim;
    });
    // Accept Claim
    const updateInfo = await itemCollection.updateOne(
        {_id: new ObjectId(itemId), userId: new ObjectId(userId)}, 
        {$set: {claims: updatedClaims, status: 'claim pending'}});
    if (!updateInfo.acknowledged) throw new Error('Could not update item');
    return { claimAccepted: true };
}

// Post-maker can reject a claim. Uses claimId to identify the claim, and userId to ensure the rejecting user is the original poster.
export const rejectClaim = async (itemId, userId, claimId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    claimId = validation.checkObjectId(claimId, 'claimId');
    // Get Item and Verify User Owns It
    const itemCollection = await items();
    const item = await itemCollection.findOne({_id: new ObjectId(itemId), userId: new ObjectId(userId)});
    if (!item) throw new Error('Item not found.')
    // Verify Claim is Pending
    const claimExists = item.claims.some(claim => claim._id.toString() === claimId && claim.status === 'pending');
    if (!claimExists) throw new Error('Pending claim not found.')
    // Update Claims
    const updatedClaims = item.claims.map(claim => {
        if (claim._id.toString() === claimId) {
            return {...claim, status: 'rejected'};
        }
        return claim;
    });
    // Reject Claim
    const updateInfo = await itemCollection.updateOne(
        {_id: new ObjectId(itemId), userId: new ObjectId(userId)}, 
        {$set: {claims: updatedClaims}});
    if (!updateInfo.acknowledged) throw new Error('Could not update item');
    return { claimRejected : true };
}

// Confirm Return - Allows Poster to archive an item.
export const confirmReturn = async (itemId, userId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    userId = validation.checkObjectId(userId, 'userId');
    // Get Item and Verify User Owns It
    const itemCollection = await items();
    const item = await itemCollection.findOne({_id: new ObjectId(itemId), userId: new ObjectId(userId)});
    if (!item) throw new Error('Item not found.')
    if (item.status !== 'claim pending' || !item.claims.some(claim => claim.status === 'accepted')) throw new Error('Item does not have accepted claim');
    // Close Remaining Claims
    const updatedClaims = item.claims.map(claim => {
        if (claim.status === 'on hold') {
            return {...claim, status: 'closed'};
        }
        return claim;
    });
    // Update Item
    const updateInfo = await itemCollection.updateOne(
        {_id: new ObjectId(itemId), userId: new ObjectId(userId)},
        {$set: {
            status: 'returned',
            claims: updatedClaims
        }});
    if (updateInfo.matchedCount === 0) throw new Error('Could not withdraw claim from item');
    return { itemReturned: true };
}

/*
    Get claims (itemId, userId)
*/
export const getClaimsForItem = async (itemId) => {
    // Input validation
    itemId = validation.checkObjectId(itemId, 'itemId');
    // Get Claims
    const item = await getItemById(itemId);
    if (!item) throw new Error('Item not found');
    return item.claims;
}

export const getClaimsForUser = async (userId) => {
    // Input validation
    userId = validation.checkObjectId(userId, 'userId');
    // Get Claims
    const itemCollection = await items();
    const claims = await itemCollection.find({'claims.userId': new ObjectId(userId)}).toArray();
    return claims;
}