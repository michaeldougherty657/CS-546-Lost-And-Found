import {users} from '../config/mongoCollections.js';
import validation from '../validation.js';
import bcrypt from 'bcrypt'
import { ObjectId } from 'mongodb';

export const createUser = async (firstName, lastName, username, email, password) => {
    // Input validation
    firstName = validation.checkName(firstName, 'firstName');
    lastName = validation.checkName(lastName, 'lastName');
    username = validation.checkUsername(username, 'username');
    email = validation.checkEmail(email, 'email');
    password = validation.checkPassword(password, 'password');
    // Check if username or email in use
    username = username.toLowerCase();
    email = email.toLowerCase();
    const userCollection = await users();
    let existingUser = await userCollection.findOne({username});
    if (existingUser) throw new Error("username already in use!");
    existingUser = await userCollection.findOne({email: email});
    if (existingUser) throw new Error("email already in use!");
    // Create Account
    const hashedPassword = await bcrypt.hash(password, 16);
    let newUser = {
        firstName,
        lastName,
        username,
        email,
        hashedPassword,
        items: [],
        claims: [],
        points: 0,
        pointsHistory: [],
        badges: [],
        ratings: []
    }
    const insertInfo = await userCollection.insertOne(newUser);
    if (!insertInfo.acknowledged) throw new Error('Could not add user');
    return { userCreated: true }
};

export const authenticateEmail = async (email, password) => {
    // Input validation
    email = validation.checkEmail(email, 'email');
    email = email.toLowerCase();
    if (!password || typeof password !== 'string') throw new Error('password must be a non-empty string!');
    // Authentification
    const userCollection = await users();
    const existingUser = await userCollection.findOne({email});
    if (!existingUser || !await bcrypt.compare(password, existingUser.hashedPassword)) {
        throw new Error("Either the email or password is invalid");
    } 
    return {
        _id: existingUser._id,
        firstName: existingUser.firstName,
        lastName: existingUser.lastName,
        username: existingUser.username,
        email: existingUser.email,
        items: existingUser.items,
        claims: existingUser.claims
    }
};

export const authenticateUsername = async (username, password) => {
    // Input validation
    username = validation.checkUsername(username, 'username');
    username = username.toLowerCase();
    if (!password || typeof password !== 'string') throw new Error('password must be a non-empty string!');
    // Authentification
    const userCollection = await users();
    const existingUser = await userCollection.findOne({username});
    if (!existingUser || !await bcrypt.compare(password, existingUser.hashedPassword)) {
        throw new Error("Either the username or password is invalid");
    } 
    return {
        _id: existingUser._id,
        firstName: existingUser.firstName,
        lastName: existingUser.lastName,
        username: existingUser.username,
        email: existingUser.email,
        items: existingUser.items,
        claims: existingUser.claims
    }
};

export const getUserById = async (userId) => {
    // Input validation
    userId = validation.checkObjectId(userId, 'userId');
    // Get User
    const userCollection = await users();
    const user = await userCollection.findOne(
        {_id: new ObjectId(userId)},
        {projection: {hashedPassword: 0}});
    if (!user) throw new Error('User not found');
    return user;
};

export const updateUser = async (userId, firstName, lastName, username, email) => {
    // Input validation
    userId = validation.checkObjectId(userId, 'userId');
    firstName = validation.checkName(firstName, 'firstName');
    lastName = validation.checkName(lastName, 'lastName');
    username = validation.checkUsername(username, 'username');
    email = validation.checkEmail(email, 'email');
    // Check if username or email in use
    username = username.toLowerCase();
    email = email.toLowerCase();
    const userCollection = await users();
    let existingUsername = await userCollection.findOne({username, _id: {$ne: new ObjectId(userId)}});
    if (existingUsername) throw new Error("username already in use!");
    let existingEmail = await userCollection.findOne({email, _id: {$ne: new ObjectId(userId)}});
    if (existingEmail) throw new Error("email already in use!");
    // Update User
    const updateInfo = await userCollection.updateOne(
        {_id: new ObjectId(userId)},
        {$set: {firstName, lastName, username, email}}
    );
    if (updateInfo.matchedCount === 0) throw new Error('Could not update item');
    return {userUpdated: true};
};

export const changePassword = async (userId, currentPassword, newPassword) => {
    // Input validation
    userId = validation.checkObjectId(userId, 'userId');
    if (!currentPassword || typeof currentPassword !== 'string') throw new Error('currentPassword must be a non-empty string!');
    newPassword = validation.checkPassword(newPassword, 'newPassword');
    // Get User
    const userCollection = await users();
    const user = await userCollection.findOne({_id: new ObjectId(userId)});
    if (!user) throw new Error('User not found');
    // Verify currentPassword matches and is different
    if (!await bcrypt.compare(currentPassword, user.hashedPassword)) throw new Error('currentPassword is incorrect');
    if (await bcrypt.compare(newPassword, user.hashedPassword)) throw new Error('New password must be different from old password!');
    // Hash and Update Password
    const hashedPassword = await bcrypt.hash(newPassword, 16);
    const updateInfo = await userCollection.updateOne(
        {_id: new ObjectId(userId)},
        {$set: {hashedPassword}}
    );
    if (updateInfo.modifiedCount === 0) throw new Error('Could not update item');
    return {passwordChanged: true};
}