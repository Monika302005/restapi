const mongoose = require("mongoose");
const DefaultUser = require("../models/user");

const FIELD_MAP = [
  ["firstName", ["firstName", "first_name"]],
  ["lastName", ["lastName", "last_name"]],
  ["email", ["email"]],
  ["jobTitle", ["jobTitle", "job_title"]],
  ["gender", ["gender"]],
];

/**
 * Extract normalized user fields from a request body supporting both camelCase and snake_case keys.
 * @param {object} body
 * @returns {object}
 */
function extractUserFields(body) {
  if (!body || typeof body !== "object") {
    return {};
  }

  const normalized = {};
  for (const [targetKey, sourceKeys] of FIELD_MAP) {
    for (const key of sourceKeys) {
      if (body[key] !== undefined && body[key] !== null) {
        normalized[targetKey] =
          typeof body[key] === "string" ? body[key].trim() : body[key];
        break;
      }
    }
  }
  return normalized;
}

/**
 * Map known Mongoose errors to appropriate HTTP status responses.
 * @param {Error} err
 * @param {import("express").Response} res
 * @returns {boolean} True if the error was handled.
 */
function handleDatabaseError(err, res) {
  if (err?.code === 11000) {
    res.status(409).json({ error: "Email already exists" });
    return true;
  }
  if (err?.name === "ValidationError") {
    res.status(400).json({ error: err.message });
    return true;
  }
  if (err?.name === "CastError") {
    res.status(400).json({ error: "Invalid user ID" });
    return true;
  }
  return false;
}

/**
 * Create user route controller handlers bound to a User model.
 * @param {object} [User]
 */
function createUserController(User = DefaultUser) {
  function validateId(id, res) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: "Invalid user ID" });
      return false;
    }
    return true;
  }

  async function handleGetAllUsers(_req, res) {
    const allDbUsers = await User.find({});
    return res.json(allDbUsers);
  }

  async function handleGetUserById(req, res) {
    if (!validateId(req.params.id, res)) return;

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    return res.json(user);
  }

  async function handleUpdateUserById(req, res) {
    if (!validateId(req.params.id, res)) return;

    const updates = extractUserFields(req.body);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No valid fields provided for update" });
    }

    try {
      const updatedUser = await User.findByIdAndUpdate(req.params.id, updates, {
        new: true,
        runValidators: true,
      });
      if (!updatedUser) {
        return res.status(404).json({ error: "User not found" });
      }
      return res.json({ status: "Success", user: updatedUser });
    } catch (err) {
      if (handleDatabaseError(err, res)) return;
      throw err;
    }
  }

  async function handleDeleteUserById(req, res) {
    if (!validateId(req.params.id, res)) return;

    const deletedUser = await User.findByIdAndDelete(req.params.id);
    if (!deletedUser) {
      return res.status(404).json({ error: "User not found" });
    }
    return res.json({ status: "Success" });
  }

  async function handleCreateNewUser(req, res) {
    const fields = extractUserFields(req.body);
    const missing = FIELD_MAP.map(([key]) => key).filter((key) => !fields[key]);

    if (missing.length > 0) {
      return res.status(400).json({
        msg: "All fields are required...",
        missing,
      });
    }

    try {
      const result = await User.create(fields);
      return res.status(201).json({
        msg: "success",
        id: result._id,
      });
    } catch (err) {
      if (handleDatabaseError(err, res)) return;
      throw err;
    }
  }

  return {
    handleGetAllUsers,
    handleGetUserById,
    handlegetUserById: handleGetUserById,
    handleUpdateUserById,
    handleDeleteUserById,
    handleCreateNewUser,
  };
}

module.exports = {
  ...createUserController(DefaultUser),
  createUserController,
  extractUserFields,
};
