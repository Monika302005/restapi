const fs = require("fs");

/**
 * Middleware that appends incoming request method and path to a log file.
 * @param {string} filename
 */
function logReqRes(filename) {
  return (req, _res, next) => {
    const entry = `${new Date().toISOString()} ${req.method} ${req.path}\n`;
    fs.appendFile(filename, entry, (err) => {
      if (err) {
        console.error("Failed to write request log:", err.message);
      }
      next();
    });
  };
}

module.exports = {
  logReqRes,
};
