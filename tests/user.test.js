const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { PassThrough } = require("node:stream");
const mongoose = require("mongoose");
const { createApp } = require("../app");

/**
 * In-memory Mongoose-compatible User model for isolated HTTP tests.
 */
function createMockUserModel() {
  const store = new Map();

  return {
    async find() {
      return Array.from(store.values());
    },

    async findById(id) {
      return store.get(id) || null;
    },

    async create(data) {
      for (const existing of store.values()) {
        if (existing.email === data.email) {
          const err = new Error("Duplicate key");
          err.code = 11000;
          throw err;
        }
      }
      const id = new mongoose.Types.ObjectId().toString();
      const doc = { _id: id, ...data };
      store.set(id, doc);
      return doc;
    },

    async findByIdAndUpdate(id, updates) {
      const existing = store.get(id);
      if (!existing) return null;

      if (updates.email) {
        for (const [otherId, otherDoc] of store.entries()) {
          if (otherId !== id && otherDoc.email === updates.email) {
            const err = new Error("Duplicate key");
            err.code = 11000;
            throw err;
          }
        }
      }

      const updated = { ...existing, ...updates };
      store.set(id, updated);
      return updated;
    },

    async findByIdAndDelete(id) {
      const existing = store.get(id);
      if (!existing) return null;
      store.delete(id);
      return existing;
    },
  };
}

/**
 * Dispatch an HTTP request directly through an Express app without opening a TCP socket.
 */
function dispatch(app, { method = "GET", url = "/", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    socket.remoteAddress = "127.0.0.1";

    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    );

    const payload =
      body === undefined
        ? null
        : typeof body === "string"
        ? body
        : JSON.stringify(body);

    if (payload !== null && !req.headers["content-length"]) {
      req.headers["content-length"] = String(Buffer.byteLength(payload));
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origWrite(chunk, encoding, cb);
    };

    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      const result = origEnd(chunk, encoding, cb);
      const raw = Buffer.concat(chunks).toString("utf8");
      let json = null;
      try {
        json = raw ? JSON.parse(raw) : null;
      } catch {
        json = null;
      }
      resolve({ status: res.statusCode, raw, json });
      return result;
    };

    res.on("error", reject);
    app.handle(req, res, (err) => {
      if (err) reject(err);
    });

    if (payload !== null) {
      req.push(payload);
    }
    req.push(null);
  });
}

describe("Users REST API", () => {
  let app;
  let logFile;

  beforeEach(() => {
    logFile = path.join(os.tmpdir(), `restapi-test-${Date.now()}-${Math.random()}.log`);
    app = createApp({
      userModel: createMockUserModel(),
      logFilePath: logFile,
    });
  });

  afterEach(() => {
    if (fs.existsSync(logFile)) {
      fs.unlinkSync(logFile);
    }
  });

  it("responds on /health and logs requests", async () => {
    const res = await dispatch(app, { method: "GET", url: "/health" });
    assert.equal(res.status, 200);
    assert.deepEqual(res.json, { status: "ok" });

    const logged = fs.readFileSync(logFile, "utf8");
    assert.match(logged, /GET \/health/);
  });

  it("creates, fetches, updates, and deletes a user via JSON", async () => {
    const createRes = await dispatch(app, {
      method: "POST",
      url: "/api/users",
      headers: { "Content-Type": "application/json" },
      body: {
        first_name: "Monika",
        last_name: "Yadav",
        email: "monika@example.com",
        job_title: "Developer",
        gender: "Female",
      },
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.json.msg, "success");
    assert.ok(createRes.json.id);

    const listRes = await dispatch(app, { method: "GET", url: "/api/users" });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.json.length, 1);
    assert.equal(listRes.json[0].firstName, "Monika");

    const getRes = await dispatch(app, {
      method: "GET",
      url: `/api/users/${createRes.json.id}`,
    });
    assert.equal(getRes.status, 200);
    assert.equal(getRes.json.email, "monika@example.com");

    const patchRes = await dispatch(app, {
      method: "PATCH",
      url: `/api/users/${createRes.json.id}`,
      headers: { "Content-Type": "application/json" },
      body: { jobTitle: "Senior Developer" },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.json.status, "Success");
    assert.equal(patchRes.json.user.jobTitle, "Senior Developer");

    const delRes = await dispatch(app, {
      method: "DELETE",
      url: `/api/users/${createRes.json.id}`,
    });
    assert.equal(delRes.status, 200);
    assert.deepEqual(delRes.json, { status: "Success" });

    const missingRes = await dispatch(app, {
      method: "GET",
      url: `/api/users/${createRes.json.id}`,
    });
    assert.equal(missingRes.status, 404);
  });

  it("supports camelCase JSON and form-urlencoded payloads", async () => {
    const formRes = await dispatch(app, {
      method: "POST",
      url: "/api/users",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        firstName: "Asha",
        lastName: "Verma",
        email: "asha@example.com",
        jobTitle: "Engineer",
        gender: "Female",
      }).toString(),
    });
    assert.equal(formRes.status, 201);
  });

  it("validates missing fields, duplicate emails, invalid IDs, and unknown routes", async () => {
    const badCreate = await dispatch(app, {
      method: "POST",
      url: "/api/users",
      headers: { "Content-Type": "application/json" },
      body: { first_name: "OnlyFirst" },
    });
    assert.equal(badCreate.status, 400);
    assert.ok(badCreate.json.missing.includes("email"));

    await dispatch(app, {
      method: "POST",
      url: "/api/users",
      headers: { "Content-Type": "application/json" },
      body: {
        firstName: "A",
        lastName: "B",
        email: "dup@example.com",
        jobTitle: "Dev",
        gender: "Other",
      },
    });

    const dupRes = await dispatch(app, {
      method: "POST",
      url: "/api/users",
      headers: { "Content-Type": "application/json" },
      body: {
        firstName: "C",
        lastName: "D",
        email: "dup@example.com",
        jobTitle: "Dev",
        gender: "Other",
      },
    });
    assert.equal(dupRes.status, 409);

    const invalidIdRes = await dispatch(app, {
      method: "GET",
      url: "/api/users/not-an-object-id",
    });
    assert.equal(invalidIdRes.status, 400);

    const emptyPatch = await dispatch(app, {
      method: "PATCH",
      url: `/api/users/${new mongoose.Types.ObjectId().toString()}`,
      headers: { "Content-Type": "application/json" },
      body: {},
    });
    assert.equal(emptyPatch.status, 400);

    const unknownRoute = await dispatch(app, {
      method: "GET",
      url: "/non-existent",
    });
    assert.equal(unknownRoute.status, 404);
  });
});
