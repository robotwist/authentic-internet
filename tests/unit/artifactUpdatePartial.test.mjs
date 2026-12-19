import assert from "node:assert/strict";
import test from "node:test";
import {
  convertLegacyArtifact,
  validateArtifactUpdate,
} from "../../server/middleware/artifactValidation.js";

function runConvert(method, body) {
  const req = { method, body: structuredClone(body) };
  const res = {
    statusCode: 200,
    payload: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    },
  };
  let nextCalled = false;
  convertLegacyArtifact(req, res, () => {
    nextCalled = true;
  });
  return { req, res, nextCalled };
}

function runUpdateValidation(body) {
  const req = { body };
  const res = {
    statusCode: 200,
    payload: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    },
  };
  let nextCalled = false;
  validateArtifactUpdate(req, res, () => {
    nextCalled = true;
  });
  return { nextCalled, status: res.statusCode, payload: res.payload };
}

test("partial artifact PUT does not invent media, tags, reviews, type, or exp", () => {
  const { req, nextCalled } = runConvert("PUT", {
    status: "dropped",
    location: { x: 0, y: 0 },
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.body, {
    status: "dropped",
    location: { x: 0, y: 0 },
  });
  assert.equal(Object.hasOwn(req.body, "media"), false);
  assert.equal(Object.hasOwn(req.body, "tags"), false);
  assert.equal(Object.hasOwn(req.body, "reviews"), false);
  assert.equal(Object.hasOwn(req.body, "type"), false);
  assert.equal(Object.hasOwn(req.body, "exp"), false);

  const validation = runUpdateValidation(req.body);
  assert.equal(validation.nextCalled, true);
});

test("empty artifact PUT stays empty instead of resetting collection fields", () => {
  const { req, nextCalled } = runConvert("PUT", {});
  assert.equal(nextCalled, true);
  assert.deepEqual(req.body, {});
});

test("artifact create still receives type, exp, and array defaults", () => {
  const { req, nextCalled } = runConvert("POST", {
    name: "Trail marker",
    description: "Left beside the path",
    content: "A carved stone.",
    area: "overworld",
    location: { x: 1, y: 2 },
  });

  assert.equal(nextCalled, true);
  assert.equal(req.body.type, "artifact");
  assert.equal(req.body.exp, 10);
  assert.deepEqual(req.body.media, []);
  assert.deepEqual(req.body.tags, []);
  assert.deepEqual(req.body.reviews, []);
});

test("multipart update parses JSON location and tags without wiping omitted arrays", () => {
  const { req, nextCalled } = runConvert("PUT", {
    name: "Sketch",
    location: JSON.stringify({ x: "32", y: "48", mapName: "overworld" }),
    tags: JSON.stringify(["ink", "map"]),
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.body.location, { x: 32, y: 48, mapName: "overworld" });
  assert.deepEqual(req.body.tags, ["ink", "map"]);
  assert.equal(Object.hasOwn(req.body, "media"), false);
  assert.equal(Object.hasOwn(req.body, "reviews"), false);

  const validation = runUpdateValidation(req.body);
  assert.equal(validation.nextCalled, true);
});

test("spreading FormData drops artifact fields, so updates must keep the FormData instance", () => {
  const form = new FormData();
  form.append("name", "Sketch");
  form.append("tags", JSON.stringify(["ink"]));

  // Axios JSON-serializes the spread object. Symbol internals are omitted, so the PUT body is {}.
  assert.equal(JSON.stringify({ ...form }), "{}");
  assert.equal(Object.keys({ ...form }).length, 0);
  assert.equal(form instanceof FormData, true);
  assert.equal(form.get("name"), "Sketch");
});
