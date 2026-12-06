/**
 * Shared shaping for POST /api/artifacts.
 * The in-game creator receives ArtifactForm's data object (or FormData),
 * not a DOM submit event. Map display names must become the server area enum.
 */

const CANONICAL_AREAS = ["overworld", "desert", "dungeon", "yosemite", "custom"];

export function canonicalArea(area) {
  const value = String(area || "").trim().toLowerCase();
  if (!value || value === "unknown") return "overworld";
  if (value.includes("desert")) return "desert";
  if (value.includes("dungeon")) return "dungeon";
  if (value.includes("yosemite")) return "yosemite";
  if (value.includes("overworld")) return "overworld";
  if (CANONICAL_AREAS.includes(value)) return value;
  return "custom";
}

function playerLocation(position, area) {
  const x = Number(position?.x);
  const y = Number(position?.y);
  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    mapName: area,
  };
}

function parseJsonArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : value;
  } catch {
    return value;
  }
}

/**
 * Normalize a JSON or multipart body before artifact validation.
 * Mutates and returns the same object.
 */
export function normalizeArtifactCreateBody(artifactData) {
  if (!artifactData || typeof artifactData !== "object") return artifactData;

  if (typeof artifactData.location === "string") {
    try {
      const parsed = JSON.parse(artifactData.location);
      if (parsed && typeof parsed === "object") artifactData.location = parsed;
    } catch {
      // Validation reports a bad location.
    }
  }

  if (artifactData.location && typeof artifactData.location === "object") {
    if (artifactData.location.x !== undefined) {
      artifactData.location.x = Number(artifactData.location.x);
    }
    if (artifactData.location.y !== undefined) {
      artifactData.location.y = Number(artifactData.location.y);
    }
  }

  if (artifactData.area !== undefined && artifactData.area !== null && artifactData.area !== "") {
    artifactData.area = canonicalArea(artifactData.area);
  }

  for (const key of ["tags", "media", "reviews", "allowedUsers"]) {
    if (artifactData[key] !== undefined) {
      artifactData[key] = parseJsonArray(artifactData[key]);
    }
  }

  if (artifactData.exp !== undefined && artifactData.exp !== "") {
    const exp = Number(artifactData.exp);
    if (Number.isFinite(exp)) artifactData.exp = exp;
  }

  return artifactData;
}

/**
 * Turn an ArtifactForm submit value into a request body.
 * `submitted` is the form payload, never the submit event.
 */
export function buildArtifactCreateRequest(
  submitted,
  { userId, position, currentArea } = {},
) {
  const area = canonicalArea(
    (typeof FormData !== "undefined" && submitted instanceof FormData
      ? submitted.get("area")
      : submitted?.area) || currentArea,
  );
  const location = playerLocation(position, area);

  if (typeof FormData !== "undefined" && submitted instanceof FormData) {
    submitted.set("area", area);
    submitted.set("location", JSON.stringify(location));
    if (!submitted.get("type")) submitted.set("type", "artifact");
    if (!String(submitted.get("content") || "").trim()) {
      submitted.set(
        "content",
        submitted.get("description") || submitted.get("riddle") || submitted.get("name") || "",
      );
    }
    if (userId && !submitted.get("createdBy")) {
      submitted.set("createdBy", String(userId));
    }
    return submitted;
  }

  const payload =
    submitted && typeof submitted === "object" ? { ...submitted } : {};
  if (!payload.content || !String(payload.content).trim()) {
    payload.content = payload.description || payload.riddle || payload.name || "";
  }

  return {
    ...payload,
    type: payload.type || "artifact",
    area,
    creator: payload.creator || userId,
    createdBy: payload.createdBy || userId,
    location,
  };
}
