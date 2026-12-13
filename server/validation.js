import { now } from "./seed.js";
function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function field(value, max = 60, label = "field") {
  check(
    typeof value === "string" && value.trim() && value.trim().length <= max,
    "Enter a valid " + label + " (up to " + max + " characters).",
  );
  return value.trim();
}
function code(value, max = 32) {
  const id = field(value, max, "ID").toUpperCase();
  check(
    /^[A-Z0-9_-][A-Z0-9_.-]*$/.test(id),
    "Use letters, numbers, underscores or hyphens. Dots are allowed after the first character.",
  );
  return id;
}
function number(value, min, max, integer = false) {
  const n = Number(value);
  check(
    ["string", "number"].includes(typeof value) &&
      String(value).trim() &&
      Number.isFinite(n) &&
      n >= min &&
      n <= max &&
      (integer ? Number.isInteger(n) : /^\d+(\.\d{1,2})?$/.test(String(value))),
    "Enter a number between " + min + " and " + max + ".",
  );
  return n;
}
function date(value, birth = false) {
  const d = new Date(value);
  check(
    typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !isNaN(d) &&
      d.toISOString().slice(0, 10) === value &&
      value >= "1900-01-01" &&
      value <= now().slice(0, 10) &&
      (!birth || value < now().slice(0, 10)),
    "Check the date and try again.",
  );
  return value;
}
async function applicant(q, roll) {
  const [row] = await q("SELECT * FROM applications WHERE roll=? FOR UPDATE", [
    roll,
  ]);
  check(row, "Submit a hostel application first.", 409);
  return row;
}

export { check, field, code, number, date, applicant };
