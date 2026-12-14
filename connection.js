const mongoose = require("mongoose");

/**
 * Connect to MongoDB using the provided connection string.
 * @param {string} url
 * @returns {Promise<typeof mongoose>}
 */
async function connectMongoDb(url) {
  return mongoose.connect(url);
}

module.exports = {
  connectMongoDb,
};