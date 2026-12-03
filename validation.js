// Import ObjectId
import ObjectId from 'mongodb';

// Export validation methods 
const exportedMethods = {
    // User Fields - all take in a string (the input being checked) and a fieldName (the name of the field being checked, for error messages)
    // firstName and lastName must only contain letters and be under 20 characters
    checkName(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (!/^[a-zA-Z]+$/.test(string)) throw new Error(`${fieldName} contains invalid characters!`);
        if (string.length > 20) throw new Error(`${fieldName} must be under 20 characters!`);
        return string;
    },
    // usernames must be between 5 and 15 characters, can only contain letters and numbers.
    checkUsername(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (!/^[a-zA-Z0-9]+$/.test(string)) throw new Error(`${fieldName} contains invalid characters!`);
        if (string.length < 5 || string.length > 15) throw new Error(`${fieldName} must be between 5 and 15 characters!`);
        return string;
    },
    // email must be in proper email format
    checkEmail(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(string)) throw new Error(`${fieldName} contains invalid characters!`);
        return string;
    },
    // passwords must be at least 8 characters, contain at least one uppercase letter, one lowercase letter, one digit, and one special character. cannot contain spaces.
    checkPassword(string, fieldName) {
        if (!string || typeof string !== 'string') throw new Error(`${fieldName} must be a non-empty string!`);
        if (/\s/.test(string)) throw new Error(`${fieldName} cannot contain spaces!`);
        if (string.length < 8) throw new Error(`${fieldName} must be at least 8 characters!`);
        if (!/^(?=.*[A-Z])/.test(string)) throw new Error(`${fieldName} must contain an uppercase letter!`);
        if (!/^(?=.*[a-z])/.test(string)) throw new Error(`${fieldName} must contain a lowercase letter!`);
        if (!/^(?=.*[0-9])/.test(string)) throw new Error(`${fieldName} must contain a digit!`);
        if (!/^(?=.*[^A-Za-z0-9])/.test(string)) throw new Error(`${fieldName} must contain a special character!`);
        return string;
    },
    // Item Fields - all take in an input and a fieldName (the name of the field being checked, for error messages)
    // simple check if input is a valid ObjectId
    checkObjectId(id, fieldName) {
        if (!id || typeof id !== 'string' || id.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        id = id.trim();
        if (!ObjectId.isValid(id)) throw new Error(`${fieldName} is not a valid ObjectId!`);
        return id;
    },
    // checks if type is either 'lost' or 'found'
    checkType(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (string.toLowerCase() !== 'lost' && string.toLowerCase() !== 'found') throw new Error(`${fieldName} must be either 'lost' or 'found'!`);
        return string;
    },
    // checks if title is a non-empty string under 80 characters
    checkTitle(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (string.length > 80) throw new Error(`${fieldName} must be under 80 characters!`);
        return string;
    },
    // checks if category is a valid category, or if 'other', checks if optionalCategoryText is a non-empty string under 30 characters
    checkCategory(string, optionalCategoryText, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        let validCategories = ['Electronics', 'Clothing', 'Accessories', 'Bags/Luggage', 'Keys/Access Cards', 'Wallets', 'Books/Documents', 'Medical/Personal Care', 'Sports/Outdoors','Other'];
        if (string == 'other') {
            if (!optionalCategoryText || typeof optionalCategoryText !== 'string' || optionalCategoryText.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
            optionalText = optionalText.trim();
            if (optionalText.length > 30) throw new Error(`${fieldName} must be under 30 characters!`);
            return optionalText;
        }
        if (!validCategories.includes(string)) throw new Error(`${fieldName} is not a valid category!`);
        return string;
    },
    // checks if description is a non-empty string under 500 characters
    checkDescription(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (string.length > 500) throw new Error(`${fieldName} must be under 500 characters!`);
        return string;
    },
    // checks if tags is an array of non-empty strings under 20 characters, with a maximum of 10 tags (tags are user-assigned, for now)
    checkTags(array, fieldName) {
        if (!Array.isArray(array)) throw new Error(`${fieldName} must be an array!`);
        if (array.length > 10) throw new Error(`${fieldName} must have at most 10 tags!`);
        for (let i = 0; i < array.length; i++) {
            if (!array[i] || typeof array[i] !== 'string' || array[i].trim().length === 0) throw new Error(`${fieldName} must be an array of non-empty strings!`);
            array[i] = array[i].trim();
            if (array[i].length > 20) throw new Error(`${fieldName} must have tags under 20 characters!`);
        }
        return array;
    },
    // checks if location contains locationName, a valid latitude, a valid longitude, and a zoneTag
    // NOTE: might need to modify later for a proper location-based package
    checkLocation(object, fieldName) {
        // Check Object
        if (!object || typeof object !== 'object') throw new Error(`${fieldName} must be an object!`);
        // Check locationName
        if (!object.locationName || typeof object.locationName !== 'string' || object.locationName.trim().length === 0) throw new Error(`${fieldName} must have a non-empty string locationName!`);
        object.locationName = object.locationName.trim();
        if (object.locationName.length > 50) throw new Error(`${fieldName} must have a locationName under 50 characters!`);
        // Check Latitude/Longitude
        if (!object.latitude || typeof object.latitude !== 'number') throw new Error(`${fieldName} must have a number latitude!`);
        if (!object.longitude || typeof object.longitude !== 'number') throw new Error(`${fieldName} must have a number longitude!`);
        if (object.latitude < -90 || object.latitude > 90) throw new Error(`${fieldName} must have a latitude between -90 and 90!`);
        if (object.longitude < -180 || object.longitude > 180) throw new Error(`${fieldName} must have a longitude between -180 and 180!`);
        // Check zoneTag
        if (!object.zoneTag || typeof object.zoneTag !== 'string' || object.zoneTag.trim().length === 0) throw new Error(`${fieldName} must have a non-empty string zoneTag!`);
        object.zoneTag = object.zoneTag.trim();
        // unsure if there should be more/different zoneTags, but for now, just check if it's one of the following
        let validZoneTags = ['Downtown', 'Uptown', 'Midtown', 'Stevens Institute of Technology', 'Waterfront'];
        if (!validZoneTags.includes(object.zoneTag)) throw new Error(`${fieldName} must have a valid zoneTag!`);
        return object;
    },
    // checks if photos if an array, with a maximum of 5 photos
    // NOTE: will need to add more checks later for proper photo format, but for now, just check if it's an array with a maximum of 5 photos
    checkPhotos(array, fieldName) {
        if (!Array.isArray(array)) throw new Error(`${fieldName} must be an array!`);
        if (array.length > 5) throw new Error(`${fieldName} must have at most 5 photos!`);
        return array;
    },
    // checks if claimText is a non-empty string under 500 characters
    checkClaimText(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (string.length > 500) throw new Error(`${fieldName} must be under 500 characters!`);
        return string;
    }
}

export default exportedMethods;