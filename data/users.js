import {users} from '../config/mongoCollections.js';
import validation from '../validation.js';
import bcrypt from 'bcrypt'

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
    if (existingUser) throw "username already in use!"
    existingUser = await userCollection.findOne({email: email});
    if (existingUser) throw "email already in use!"
    // Create Account
    const hashedPassword = await bcrypt.hash(password, 16);
    let newUser = {
        firstName,
        lastName,
        username,
        email,
        hashedPassword,
        items: [],
        claims: []
    }
    const insertInfo = await userCollection.insertOne(newUser);
    if (!insertInfo) throw new Error('Could not add user');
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
    const user = await userCollection.findOne({_id: new ObjectId(userId)});
    if (!user) throw new Error('User not found');
    return user;
}