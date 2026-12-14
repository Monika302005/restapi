//ek hi route hai api/user
const express = require("express");
const { createUserController } = require("../controllers/user");

/**
 * Create the Express router for /api/users endpoints.
 * @param {object} [userModel] - Optional User model override (used in tests).
 * @returns {import("express").Router}
 */
function createUserRouter(userModel) {
  const {
    handleGetAllUsers,
    handleGetUserById,
    handleUpdateUserById,
    handleDeleteUserById,
    handleCreateNewUser,
  } = createUserController(userModel);

  const router = express.Router();

  // Routes
  // JSON Response//rest api
  router.get("/", handleGetAllUsers);
  router.post("/", handleCreateNewUser);

  router
    .route("/:id") // slash matlab user
    //handlers=controllers -functions hai jo routes se attached
    .get(handleGetUserById)
    .patch(handleUpdateUserById)
    .delete(handleDeleteUserById);

  return router;
}

const defaultRouter = createUserRouter();
defaultRouter.createUserRouter = createUserRouter;

module.exports = defaultRouter;
