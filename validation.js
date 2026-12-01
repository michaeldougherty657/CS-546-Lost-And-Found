// Export validation methods 
const exportedMethods = {
    // User Fields
    checkName(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (!/^[a-zA-Z]+$/.test(string)) throw new Error(`${fieldName} contains invalid characters!`);
        if (string.length > 20) throw new Error(`${fieldName} must be under 20 characters!`);
        return string;
    },
    checkUsername(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (!/^[a-zA-Z0-9]+$/.test(string)) throw new Error(`${fieldName} contains invalid characters!`);
        if (string.length < 5 || string.length > 15) throw new Error(`${fieldName} must be between 5 and 15 characters!`);
        return string;
    },
    checkEmail(string, fieldName) {
        if (!string || typeof string !== 'string' || string.trim().length === 0) throw new Error(`${fieldName} must be a non-empty string!`);
        string = string.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`${fieldName} contains invalid characters!`);
        return string;
    },
    checkPassword(string, fieldName) {
        if (!string || typeof string !== 'string') throw new Error(`${fieldName} must be a non-empty string!`);
        if (/\s/.test(string)) throw new Error(`${fieldName} cannot contain spaces!`);
        if (string.length < 8) throw new Error(`${fieldName} must be at least 8 characters!`);
        if (!/^(?=.*[A-Z])/.test(string)) throw new Error(`${fieldName} must contain an uppercase letter!`);
        if (!/^(?=.*[a-z])/.test(string)) throw new Error(`${fieldName} must contain a lowercase letter!`);
        if (!/^(?=.*[0-9])/.test(string)) throw new Error(`${fieldName} must contain a digit!`);
        if (!/^(?=.*[^A-Za-z0-9])/.test(string)) throw new Error(`${fieldName} must contain a special character!`);
        return string;
    }
}

export default exportedMethods;