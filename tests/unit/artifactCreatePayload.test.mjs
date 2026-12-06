import assert from "node:assert/strict";
import test from "node:test";
import {
  buildArtifactCreateRequest,
  canonicalArea,
  normalizeArtifactCreateBody,
} from "../../shared/artifactCreatePayload.js";

test("canonicalArea maps in-game map titles onto the server enum", () => {
  assert.equal(canonicalArea("Overworld"), "overworld");
  assert.equal(canonicalArea("Overworld 3"), "overworld");
  assert.equal(canonicalArea("Desert 1"), "desert");
  assert.equal(canonicalArea("Dungeon Level 2"), "dungeon");
  assert.equal(canonicalArea("Yosemite"), "yosemite");
  assert.equal(canonicalArea("Unknown"), "overworld");
  assert.equal(canonicalArea("somewhere else"), "custom");
});

test("in-game standard submit uses the form payload and the player position", () => {
  const submitted = {
    name: "Trail marker",
    description: "Left beside the path",
    type: "artifact",
    content: "A carved stone.",
    area: "Overworld",
    location: { x: 0, y: 0, mapName: "Overworld" },
    createdBy: "user-1",
  };

  // The dock used to call preventDefault on this object and throw before any request.
  assert.equal(typeof submitted.preventDefault, "undefined");

  const request = buildArtifactCreateRequest(submitted, {
    userId: "user-1",
    position: { x: 128, y: 256 },
    currentArea: "Overworld",
  });

  assert.equal(request.name, "Trail marker");
  assert.equal(request.content, "A carved stone.");
  assert.equal(request.area, "overworld");
  assert.deepEqual(request.location, { x: 128, y: 256, mapName: "overworld" });
  assert.equal(request.createdBy, "user-1");
});

test("puzzle payload gains content, type, location, and a canonical area", () => {
  const request = buildArtifactCreateRequest(
    {
      name: "Muir's riddle",
      description: "A question about the valley",
      area: "Yosemite",
      riddle: "What stays?",
      unlockAnswer: "the mountains",
    },
    {
      userId: "user-2",
      position: { x: 64, y: 96 },
      currentArea: "Yosemite",
    },
  );

  assert.equal(request.type, "artifact");
  assert.equal(request.content, "A question about the valley");
  assert.equal(request.area, "yosemite");
  assert.equal(request.location.x, 64);
  assert.equal(request.location.y, 96);
});

test("explicit puzzle type and riddle content are kept", () => {
  const request = buildArtifactCreateRequest(
    {
      name: "Hamlet",
      description: "A duel",
      type: "PUZZLE",
      content: "The point envenomed too",
      area: "Dungeon Level 1",
    },
    { userId: "user-2", position: null, currentArea: "Dungeon Level 1" },
  );

  assert.equal(request.type, "PUZZLE");
  assert.equal(request.content, "The point envenomed too");
  assert.equal(request.area, "dungeon");
  assert.deepEqual(request.location, { x: 0, y: 0, mapName: "dungeon" });
});

test("multipart form fields are rewritten for the create route", () => {
  const form = new FormData();
  form.set("name", "Sketch");
  form.set("description", "Ink on paper");
  form.set("content", "");
  form.set("area", "Desert 2");
  form.set("location", JSON.stringify({ x: 0, y: 0 }));
  form.set("tags", JSON.stringify(["ink", "map"]));

  const request = buildArtifactCreateRequest(form, {
    userId: "user-3",
    position: { x: 32, y: 48 },
    currentArea: "Desert 2",
  });

  assert.equal(request, form);
  assert.equal(form.get("area"), "desert");
  assert.equal(form.get("content"), "Ink on paper");
  assert.equal(form.get("createdBy"), "user-3");
  assert.deepEqual(JSON.parse(form.get("location")), {
    x: 32,
    y: 48,
    mapName: "desert",
  });
});

test("server normalizer does not invent fields on a partial update", () => {
  const body = normalizeArtifactCreateBody({ name: "Renamed" });
  assert.deepEqual(body, { name: "Renamed" });
});

test("server normalizer accepts multipart strings before validation", () => {
  const body = normalizeArtifactCreateBody({
    name: "Sketch",
    description: "Ink on paper",
    content: "",
    type: "ART",
    area: "Overworld 2",
    location: JSON.stringify({ x: "32", y: "48", mapName: "overworld" }),
    tags: JSON.stringify(["ink"]),
    exp: "10",
  });

  assert.equal(body.area, "overworld");
  assert.equal(body.content, "");
  assert.equal(body.location.x, 32);
  assert.equal(body.location.y, 48);
  assert.deepEqual(body.tags, ["ink"]);
  assert.equal(body.exp, 10);
});
