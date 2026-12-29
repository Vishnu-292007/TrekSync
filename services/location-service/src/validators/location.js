export const freshMs = 30_000;

export function fail(status, code, message) {
  throw Object.assign(new Error(message), { status, publicCode: code });
}

export function id(value) {
  if (typeof value !== "string" || !/^[0-9a-f]{24}$/i.test(value)) fail(400, "INVALID_ID", "Invalid identifier");
  return value.toLowerCase();
}

export function integer(value, min, max, label) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    fail(400, "INVALID_VALUE", label + " must be an integer between " + min + " and " + max);
  }
  return value;
}

function geometry(value) {
  const { latitude, longitude } = value ?? {};
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    fail(400, "INVALID_COORDINATES", "Invalid latitude or longitude");
  }
  return { type: "Point", coordinates: [longitude, latitude] };
}

export function coordinates(point) {
  const [longitude, latitude] = point.coordinates;
  return { latitude, longitude };
}

export function gpsFix(input, now) {
  const { accuracyM, observedAt, seq } = input ?? {};
  const time = typeof observedAt === "string" ? Date.parse(observedAt) : NaN;
  if (!Number.isFinite(time) || time <= now - freshMs || time > now + 5000) {
    fail(400, "INVALID_TIME", "A fresh observation timestamp is required");
  }
  if (!Number.isFinite(accuracyM) || accuracyM <= 0) fail(400, "INVALID_ACCURACY", "Invalid accuracy");
  return {
    seq: integer(seq, 1, Number.MAX_SAFE_INTEGER, "Sequence"),
    point: geometry(input.coordinates), observedAt: new Date(time), accuracyM
  };
}

export function pointFields(body, partial = false) {
  const input = body ?? {};
  const fields = {};
  for (const key of Object.keys(input)) {
    if (!["name", "kind", "coordinates", "radiusM", "order"].includes(key)) {
      fail(400, "INVALID_POINT", "Unexpected map point field");
    }
  }
  if (!partial || input.name !== undefined) {
    if (typeof input.name !== "string" || !input.name.trim() || input.name.trim().length > 100) {
      fail(400, "INVALID_NAME", "Enter a name of up to 100 characters");
    }
    fields.name = input.name.trim();
  }
  if (!partial || input.kind !== undefined) {
    if (!["destination", "meeting_point", "stop"].includes(input.kind)) fail(400, "INVALID_KIND", "Invalid point type");
    fields.kind = input.kind;
  }
  if (!partial || input.coordinates !== undefined) fields.point = geometry(input.coordinates);
  if (!partial || input.radiusM !== undefined) fields.radiusM = integer(input.radiusM ?? 100, 1, 5000, "Radius");
  if (input.order !== undefined) fields.order = integer(input.order, 0, 10000, "Order");
  if (!Object.keys(fields).length) fail(400, "EMPTY_UPDATE", "Provide a field to update");
  return fields;
}
