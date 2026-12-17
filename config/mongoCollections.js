import {dbConnection} from './mongoConnection.js';

/* Allows one reference to each collection per app */
const getCollectionFn = (collection) => {
  let _col = undefined;

  return async () => {
    if (!_col) {
      const db = await dbConnection();
      _col = await db.collection(collection);
    }

    return _col;
  };
};

/* Collections */
export const users = getCollectionFn('users');
export const items = getCollectionFn('items');
export const conversations = getCollectionFn('conversations');
export const groups = getCollectionFn('groups');

