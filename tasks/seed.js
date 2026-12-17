import {dbConnection, closeConnection} from '../config/mongoConnection.js';
import {users, items, conversations} from '../config/mongoCollections.js'
import { createUser } from '../data/users.js';
import { uploadItem, makeClaim, acceptClaim, withdrawClaim, confirmReturn, addComment } from '../data/items.js';
import { sendMessage } from '../data/conversations.js';
import { rateUser } from '../data/ratings.js';
import { redeemReward } from '../data/rewards.js';
import { createGroup, joinGroup } from '../data/groups.js';

const db = await dbConnection();
await db.dropDatabase();

// Create Users
await createUser('Joe', 'Schmoe', 'joeschmoe1', 'joe@schmoe.com', 'Password123!');
await createUser('Jane', 'Doe', 'jdoe5', 'jdoe@email.com', 'Password123!')
await createUser('Mark', 'Lastname', 'marklastname', 'marklastname@email.com', 'Password123!');
await createUser('Mary', 'Lastname', 'marylastname', 'marylastname@email.com', 'Password123!')

// Get userIds
const userCollection = await users();

const joe = await userCollection.findOne({username: 'joeschmoe1'});
const jane = await userCollection.findOne({username: 'jdoe5'});
const mark = await userCollection.findOne({username: 'marklastname'});
const mary = await userCollection.findOne({username: 'marylastname'});

const joeId = joe._id.toString();
const janeId = jane._id.toString();
const markId = mark._id.toString();
const maryId = mary._id.toString();

// Locations
const campus = {
    locationName: 'Stevens Institute of Technology',
    latitude: 40.7449,
    longitude: -74.0251,
    zoneTag: 'Stevens Institute of Technology'
};
const waterfront = {
    locationName: 'Hoboken Waterfront',
    latitude: 40.7369,
    longitude: -74.0270,
    zoneTag: 'Waterfront'
};
const downtown = {
    locationName: 'Downtown Hoboken',
    latitude: 40.7395,
    longitude: -74.0290,
    zoneTag: 'Downtown'
};

// Create Items
await uploadItem(joeId, 'found', 'Black Backpack', 'Bags/Luggage', null, 
                'Black backpack found near campus library', ['backpack', 'black', 'school'], campus, ['/public/seed-photos/backpack.jpg']);
await uploadItem(janeId, 'lost', 'Silver Water Bottle', 'Accessories', null, 
                'Lost my silver water bottle near the waterfront', ['water bottle', 'silver'], waterfront, ['/public/seed-photos/bottle.jpg']);
await uploadItem(markId, 'found', 'Wireless Earbuds', 'Electronics', null, 
                'Found wireless earbuds downtown', ['earbuds', 'wireless'], downtown, ['/public/seed-photos/earbuds.jpg']);
await uploadItem(maryId, 'lost', 'Blue Notebook', 'Books/Documents', null, 
                'Lost my blue notebook with notes inside.', ['notebook', 'blue', 'school'], campus, ['/public/seed-photos/notebook1.jpg', '/public/seed-photos/notebook2.jpg']);

// Get itemIds
const itemCollection = await items();

const backpack = await itemCollection.findOne({title: 'Black Backpack'});
const bottle = await itemCollection.findOne({title: 'Silver Water Bottle'});
const earbuds = await itemCollection.findOne({title: 'Wireless Earbuds'});
const notebook = await itemCollection.findOne({title: 'Blue Notebook'});

const backpackId = backpack._id.toString();
const bottleId = bottle._id.toString();
const earbudsId = earbuds._id.toString();
const notebookId = notebook._id.toString();

// Add Comments and Replies
await addComment(backpackId, janeId, 'I think this might be my backpack');
const backpackAfterComment = await itemCollection.findOne({_id: backpack._id});
const commentId = backpackAfterComment.comments[0]._id.toString();

await addComment(backpackId, joeId, 'Can you describe what is inside?', commentId);
await addComment(bottleId, markId, 'Where did you last see your bottle?');

// Backpack (Multiple Pending Claims)
await makeClaim(backpackId, janeId, 'I lost a black backpack with a tear in the front pocket.');
await makeClaim(backpackId, markId, 'This might be my backpack.');

// Water Bottle (One Accepted Claim, One On-Hold)
await makeClaim(bottleId, joeId, 'I lost a silver bottle with a dent on the bottom.');
await makeClaim(bottleId, maryId, 'This might be my bottle.');

let bottleAfterClaims = await itemCollection.findOne({_id: bottle._id});
const joeBottleClaim = bottleAfterClaims.claims.find(claim => claim.userId.toString() === joeId);
await acceptClaim(bottleId, janeId, joeBottleClaim._id.toString());

// Earbuds (Successfully Returned)
await makeClaim(earbudsId, janeId, 'These are my earbuds.');

let earbudsAfterClaims = await itemCollection.findOne({_id: earbuds._id});
const janeEarbudsClaim = earbudsAfterClaims.claims.find(claim => claim.userId.toString() === janeId);

await acceptClaim(earbudsId, markId, janeEarbudsClaim._id.toString());
await confirmReturn(earbudsId, markId);

// Notebook (Accepted Claim Withdrawn)
await makeClaim(notebookId, joeId, 'I lost a blue notebook.');
await makeClaim(notebookId, markId, 'This seems like my notebook.');

let notebookAfterClaims = await itemCollection.findOne({_id: notebook._id});
const joeNotebookClaim = notebookAfterClaims.claims.find(claim => claim.userId.toString() === joeId);

await acceptClaim(notebookId, maryId, joeNotebookClaim._id.toString());
await withdrawClaim(notebookId, joeId);

// Add Messages to Conversation
let backpackAfterClaims = await itemCollection.findOne({_id: backpack._id});
const janeBackpackClaim = backpackAfterClaims.claims.find(claim => claim.userId.toString() === janeId);

const conversationCollection = await conversations();

const backpackConversation = await conversationCollection.findOne({
    itemId: backpack._id,
    claimId: janeBackpackClaim._id
});

await sendMessage(backpackConversation._id.toString(), janeId, 'Does the backpack have a laptop compartment?')
await sendMessage(backpackConversation._id.toString(), joeId, 'Yes, it does.')

// Area-only location (no exact pin): uses the area's center and is marked approximate
await uploadItem(janeId, 'lost', 'Set of Keys', 'Keys/Access Cards', null,
                'Three keys on a red lanyard, lost somewhere uptown.', ['keys', 'red', 'lanyard'],
                { locationName: 'Somewhere on Washington St', latitude: 40.7520, longitude: -74.0285, zoneTag: 'Uptown', method: 'zone', approximate: true }, []);

// Helpfulness ratings for the returned earbuds (Mark found them, Jane got them back)
await rateUser(janeId, earbudsId, 5, 'Mark replied quickly and was easy to meet.');
await rateUser(markId, earbudsId, 4, 'Friendly and on time.');

// Reward points: Mark earned 50 points when the earbuds were returned; he spends them on a badge
await redeemReward(markId, 'helping-hand');

// Groups
const stevensGroup = await createGroup(joeId, 'Stevens Students', 'Lost and found help for the Stevens campus community.', 'Stevens Institute of Technology');
await joinGroup(stevensGroup.groupId, maryId);
const waterfrontGroup = await createGroup(janeId, 'Hoboken Waterfront Walkers', 'For people who walk, run or bike along the Hoboken waterfront.', 'Waterfront');
await joinGroup(waterfrontGroup.groupId, markId);

// Search and matching
await uploadItem(
    maryId, 'found', 'Found AirPods Case',
    'Electronics', null,
    'Found an empty AirPods charging case.',
    ['airpods', 'case'], campus, []
);

await uploadItem(
    janeId, 'lost', 'Lost White AirPods Pro',
    'Electronics', null,
    'Lost white AirPods Pro near downtown Hoboken.',
    ['airpods', 'white', 'apple'], downtown, []
);

await uploadItem(
    joeId, 'found', 'Found White AirPods Pro',
    'Electronics', null,
    'Found white AirPods Pro near downtown Hoboken.',
    ['airpods', 'white', 'apple'], downtown, []
);

await uploadItem(
    markId, 'found', 'Found Black AirPods',
    'Electronics', null,
    'Found black AirPods near the waterfront.',
    ['airpods', 'black'], waterfront, []
);

// Set different dates for date filtering and matching
for (const [title, daysAgo] of [
    ['Found AirPods Case', 10],
    ['Lost White AirPods Pro', 5],
    ['Found White AirPods Pro', 4],
    ['Found Black AirPods', 2]
]) {
    const date = new Date();

    date.setDate(date.getDate() - daysAgo);
    date.setHours(12, 0, 0, 0);

    await itemCollection.updateOne(
        { title },
        { $set: { eventDate: date } }
    );
}

console.log('Done seeding database');
await closeConnection();
