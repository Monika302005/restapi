const express = require("express");
const path = require("path");
const { logReqRes } = require("./middlewares");
const { createUserRouter } = require("./routes/user");

/**
 * Create and configure the Express application.
 * @param {object} [options]
 * @param {object} [options.userModel] - Optional Mongoose/mock User model for testing.
 * @param {string} [options.logFilePath] - Path to the request log file.
 * @returns {import("express").Express}
 */
function createApp({ userModel, logFilePath = path.join(__dirname, "log.txt") } = {}) {
  const app = express();

  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(logReqRes(logFilePath));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/users", createUserRouter(userModel));

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    res.status(status).json({
      error: status === 500 ? "Internal server error" : err.message,
    });
  });

  return app;
}

module.exports = { createApp };
