import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const directory = path.dirname(fileURLToPath(import.meta.url));
const examples = JSON.parse(fs.readFileSync(path.join(directory, "examples.json"), "utf8"));

// Dependency-free validator for the JSON Schema keywords used by this proposal.
// If a contract starts using another keyword, extend this validator or add a direct schema-validator dependency.
function loadSchema(schemaPath) {
  return JSON.parse(fs.readFileSync(schemaPath, "utf8"));
}

function resolveReference(reference, currentSchemaPath) {
  const [filePart, fragment = ""] = reference.split("#");
  const targetPath = filePart
    ? path.resolve(path.dirname(currentSchemaPath), filePart)
    : currentSchemaPath;
  let schema = loadSchema(targetPath);

  if (fragment) {
    for (const component of fragment.slice(1).split("/")) {
      const key = component.replaceAll("~1", "/").replaceAll("~0", "~");
      schema = schema[key];
    }
  }

  return { schema, schemaPath: targetPath };
}

function validate(schema, value, schemaPath, instancePath = "$", errors = []) {
  if (schema.$ref) {
    const target = resolveReference(schema.$ref, schemaPath);
    validate(target.schema, value, target.schemaPath, instancePath, errors);
    return errors;
  }

  for (const child of schema.allOf ?? []) {
    validate(child, value, schemaPath, instancePath, errors);
  }

  if (schema.oneOf) {
    const matchingBranches = schema.oneOf.filter((branch) =>
      validate(branch, value, schemaPath, instancePath, []).length === 0
    ).length;
    if (matchingBranches !== 1) errors.push(`${instancePath} must match exactly one schema branch`);
  }

  if (schema.not && validate(schema.not, value, schemaPath, instancePath, []).length === 0) {
    errors.push(`${instancePath} matches a forbidden schema`);
  }

  if (schema.required && value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const property of schema.required) {
      if (!Object.hasOwn(value, property)) errors.push(`${instancePath}.${property} is required`);
    }
  }

  if (schema.type === "object") {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      errors.push(`${instancePath} must be an object`);
      return errors;
    }

    for (const [property, propertySchema] of Object.entries(schema.properties ?? {})) {
      if (Object.hasOwn(value, property)) {
        validate(propertySchema, value[property], schemaPath, `${instancePath}.${property}`, errors);
      }
    }
  } else if (schema.type === "array") {
    if (!Array.isArray(value)) {
      errors.push(`${instancePath} must be an array`);
      return errors;
    }
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${instancePath} has too few items`);
    }
    if (schema.uniqueItems && new Set(value).size !== value.length) {
      errors.push(`${instancePath} items must be unique`);
    }
    if (schema.items) value.forEach((item, index) => validate(schema.items, item, schemaPath, `${instancePath}[${index}]`, errors));
  } else if (schema.type === "string") {
    if (typeof value !== "string") {
      errors.push(`${instancePath} must be a string`);
      return errors;
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${instancePath} does not match its pattern`);
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${instancePath} is too short`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${instancePath} is too long`);
    if (schema.format === "uuid" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
      errors.push(`${instancePath} must be a UUID`);
    }
    if (schema.format === "date-time" && (!Number.isFinite(Date.parse(value)) || !/(Z|[+-]\d{2}:\d{2})$/i.test(value))) {
      errors.push(`${instancePath} must be an RFC 3339 date-time`);
    }
  } else if (schema.type === "integer" && !Number.isInteger(value)) {
    errors.push(`${instancePath} must be an integer`);
  }

  if (Object.hasOwn(schema, "const") && value !== schema.const) errors.push(`${instancePath} must equal its constant`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${instancePath} is not an allowed value`);
  return errors;
}

test("all seven valid examples satisfy their versioned contract schemas", () => {
  assert.equal(examples.valid.length, 7);
  for (const example of examples.valid) {
    const schemaPath = path.join(directory, example.schema);
    assert.deepEqual(validate(loadSchema(schemaPath), example.payload, schemaPath), [], example.schema);
  }
});

test("invalid examples fail their contract schemas", () => {
  assert.ok(examples.invalid.length >= 3);
  for (const example of examples.invalid) {
    const schemaPath = path.join(directory, example.schema);
    assert.notDeepEqual(validate(loadSchema(schemaPath), example.payload, schemaPath), [], example.reason);
  }
});

test("contract examples cover the requested proposed event set", () => {
  const eventTypes = examples.valid.map(({ payload }) => payload.eventType).sort();
  assert.deepEqual(eventTypes, [
    "group.member.joined",
    "group.invitation.created",
    "group.invitation.responded",
    "group.join_request.created",
    "group.join_request.responded",
    "group.member.removed",
    "group.ownership.transferred"
  ].sort());
});
