import express from "express";
import { randomBytes, randomUUID } from "node:crypto";
import { connect } from "./db.js";
import { initialize, demoAccounts, now } from "./seed.js";
import { authentication, hash, matches } from "./auth.js";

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
function email(value) {
  const address = field(value, 150, "email");
  check(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address),
    "Enter a valid email address.",
  );
  return address;
}
function option(value, allowed) {
  check(allowed.includes(value), "Select a valid option.");
  return value;
}
function password(value) {
  check(
    typeof value === "string" && value.length >= 8 && value.length <= 128,
    "Use 8–128 characters for your password.",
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
async function addRoom(q, block, b) {
  await q("INSERT INTO rooms VALUES (?,?,?,?)", [
    block,
    code(b.room_no, 16),
    field(b.room_type, 40, "room type"),
    number(b.capacity, 1, 12, true),
  ]);
}
const students =
  "SELECT a.*,s.block_no,s.room_no,s.allocated_at,h.address,h.caretaker,r.room_type FROM applications a LEFT JOIN allocations s ON a.roll=s.roll LEFT JOIN hostels h ON h.block_no=s.block_no LEFT JOIN rooms r ON s.block_no=r.block_no AND s.room_no=r.room_no";

export async function createApp(env = process.env) {
  const demo =
    (!env.DB_DRIVER || env.DB_DRIVER === "sqlite") && env.DEMO !== "false";
  if (!demo && (!env.JWT_SECRET || env.JWT_SECRET.length < 32))
    throw Error("Set a JWT_SECRET of at least 32 characters.");
  const { sign, guard } = authentication(env.JWT_SECRET || randomBytes(32));
  const db = await connect(env);
  try {
    await initialize(db, env, demo);
  } catch (err) {
    await db.close();
    throw err;
  }
  const { query: q, transaction } = db;
  const app = express(),
    api = express.Router(),
    admin = express.Router(),
    student = express.Router();
  app.disable("x-powered-by");
  app.use("/api", express.json({ limit: "16kb" }), api);
  api.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    req.body ??= {};
    next();
  });
  api.get("/config", (req, res) =>
    res.json({ demo: demo ? demoAccounts : null }),
  );
  api.post("/user/signup", async (req, res) => {
    const username = code(req.body.username);
    check(
      username.length >= 2,
      "Enter a roll number of at least two characters.",
    );
    await q("INSERT INTO users VALUES (?,?,'student')", [
      username,
      await hash(password(req.body.password)),
    ]);
    res
      .status(201)
      .json({ username, role: "student", token: sign(username, "student") });
  });
  api.post("/user/signin", async (req, res) => {
    const role = option(req.body.role, ["student", "admin"]);
    const username =
      role === "student"
        ? code(req.body.username)
        : field(req.body.username, 32, "username");
    const [user] = await q("SELECT * FROM users WHERE username=? AND role=?", [
      username,
      role,
    ]);
    const pass = password(req.body.password);
    check(
      user && (await matches(pass, user.password_hash)),
      "Incorrect sign-in details.",
      401,
    );
    res.json({
      username: user.username,
      role,
      token: sign(user.username, role),
    });
  });
  api.use("/admin", guard("admin"), admin);
  api.use("/student", guard("student"), student);
  student.get("/profile", async (req, res) =>
    res.json(
      (await q(students + " WHERE a.roll=?", [req.user.username]))[0] || null,
    ),
  );
  student.post("/application", async (req, res) => {
    const b = req.body,
      roll = req.user.username;
    check(b.consent === true, "Accept the application terms first.");
    const phone = field(b.phone, 20, "phone number");
    check(
      /^\+?[0-9 ()-]+$/.test(phone) &&
        /^[0-9]{7,15}$/.test(phone.replace(/\D/g, "")),
      "Enter a phone number with 7–15 digits.",
    );
    const values = [
      field(b.first_name),
      field(b.last_name),
      phone,
      number(b.cgpa, 0, 10),
      date(b.birth_date, true),
      option(b.gender, ["Female", "Male", "Non-Binary", "Other"]),
      field(b.parent_name, 120),
      email(b.email),
      email(b.parent_email),
    ];
    await transaction(async (run) => {
      const [current] = await run(
        "SELECT * FROM applications WHERE roll=? FOR UPDATE",
        [roll],
      );
      if (current) {
        if (current.gender !== b.gender)
          check(
            !(
              await run(
                "SELECT roll FROM allocations WHERE roll=? FOR UPDATE",
                [roll],
              )
            ).length,
            "Contact the administrator before changing gender after allocation.",
            409,
          );
        await run(
          "UPDATE applications SET first_name=?,last_name=?,phone=?,cgpa=?,birth_date=?,gender=?,parent_name=?,email=?,parent_email=? WHERE roll=?",
          [...values, roll],
        );
      } else
        await run("INSERT INTO applications VALUES (?,?,?,?,?,?,?,?,?,?,?)", [
          roll,
          ...values,
          now(),
        ]);
    });
    res.json({ ok: true });
  });
  admin.get("/applied", async (req, res) =>
    res.json(await q(students + " ORDER BY a.submitted_at DESC,a.roll")),
  );
  admin.get("/hostels", async (req, res) => {
    const blocks = await q("SELECT * FROM hostels ORDER BY block_no");
    const rooms = await q(
      "SELECT r.*,(SELECT COUNT(*) FROM allocations a WHERE a.block_no=r.block_no AND a.room_no=r.room_no) AS occupied FROM rooms r ORDER BY block_no,room_no",
    );
    res.json(
      blocks.map((h) => ({
        ...h,
        rooms: rooms.filter((r) => r.block_no === h.block_no),
      })),
    );
  });
  admin.post("/hostels", async (req, res) => {
    const b = req.body,
      block = code(b.block_no, 24);
    await transaction(async (run) => {
      await run("INSERT INTO hostels VALUES (?,?,?,?)", [
        block,
        option(b.occupant_type, ["Male", "Female", "All"]),
        field(b.caretaker, 100),
        field(b.address, 200),
      ]);
      if (b.room_no) await addRoom(run, block, b);
    });
    res.status(201).json({ ok: true });
  });
  admin.post("/hostels/:block/rooms", async (req, res) => {
    await addRoom(q, code(req.params.block, 24), req.body);
    res.status(201).json({ ok: true });
  });
  admin.delete("/hostels/:block", async (req, res) => {
    const result = await q("DELETE FROM hostels WHERE block_no=?", [
      code(req.params.block, 24),
    ]);
    check(result.affectedRows, "Hostel not found.", 404);
    res.json({ ok: true });
  });
  admin.put("/allocations/:roll", async (req, res) => {
    const roll = code(req.params.roll),
      block = code(req.body.block_no, 24),
      room = code(req.body.room_no, 16);
    await transaction(async (run) => {
      const application = await applicant(run, roll);
      const [target] = await run(
        "SELECT r.capacity,h.occupant_type FROM rooms r JOIN hostels h ON r.block_no=h.block_no WHERE r.block_no=? AND r.room_no=? FOR UPDATE",
        [block, room],
      );
      check(target, "Room not found.", 404);
      check(
        ["All", application.gender].includes(target.occupant_type),
        "This block is for a different occupant type.",
        409,
      );
      const other = await run(
        "SELECT roll FROM allocations WHERE block_no=? AND room_no=? AND roll<>? FOR UPDATE",
        [block, room, roll],
      );
      check(other.length < target.capacity, "This room is full.", 409);
      await run("DELETE FROM allocations WHERE roll=?", [roll]);
      await run("INSERT INTO allocations VALUES (?,?,?,?)", [
        roll,
        block,
        room,
        now(),
      ]);
    });
    res.json({ ok: true });
  });
  admin.delete("/allocations/:roll", async (req, res) => {
    await q("DELETE FROM allocations WHERE roll=?", [code(req.params.roll)]);
    res.json({ ok: true });
  });
  student.post("/payments", async (req, res) => {
    const b = req.body,
      roll = req.user.username;
    await applicant(q, roll);
    await q(
      "INSERT INTO payments (id,roll,amount,receipt,paid_on) VALUES (?,?,?,?,?)",
      [
        randomUUID(),
        roll,
        number(b.amount, 0.01, 99999999.99),
        field(b.receipt, 60, "receipt number").toUpperCase(),
        date(b.paid_on),
      ],
    );
    res.status(201).json({ ok: true });
  });
  admin.patch("/payments/:id", async (req, res) => {
    const result = await q(
      "UPDATE payments SET status=?,reviewer=? WHERE id=? AND status='Pending'",
      [
        option(req.body.status, ["Verified", "Rejected"]),
        req.user.username,
        req.params.id,
      ],
    );
    check(result.affectedRows, "Payment unavailable or already reviewed.", 409);
    res.json({ ok: true });
  });
  student.post("/maintenance", async (req, res) => {
    const roll = req.user.username;
    const [room] = await q("SELECT * FROM allocations WHERE roll=?", [roll]);
    check(room, "You need a room assignment to request maintenance.", 409);
    await q(
      "INSERT INTO maintenance (id,roll,location,issue,submitted_at) VALUES (?,?,?,?,?)",
      [
        randomUUID(),
        roll,
        room.block_no + " / " + room.room_no,
        field(req.body.issue, 500, "description"),
        now(),
      ],
    );
    res.status(201).json({ ok: true });
  });
  admin.patch("/maintenance/:id", async (req, res) => {
    const result = await q(
      "UPDATE maintenance SET status=?,reply=? WHERE id=?",
      [
        option(req.body.status, ["Open", "In progress", "Resolved"]),
        req.body.reply?.trim() ? field(req.body.reply, 500) : "",
        req.params.id,
      ],
    );
    check(result.affectedRows, "Request not found.", 404);
    res.json({ ok: true });
  });
  for (const [table, sort] of [
    ["payments", "paid_on"],
    ["maintenance", "submitted_at"],
  ]) {
    api.get("/" + table, guard(), async (req, res) => {
      const own = req.user.role === "student";
      res.json(
        await q(
          "SELECT * FROM " +
            table +
            (own ? " WHERE roll=?" : "") +
            " ORDER BY " +
            sort +
            " DESC,id",
          own ? [req.user.username] : [],
        ),
      );
    });
  }
  api.get("/notices", guard(), async (req, res) =>
    res.json(await q("SELECT * FROM notices ORDER BY posted_at DESC")),
  );
  admin.post("/notices", async (req, res) => {
    await q("INSERT INTO notices VALUES (?,?,?,?,?)", [
      randomUUID(),
      req.user.username,
      field(req.body.title, 120),
      field(req.body.message, 1500),
      now(),
    ]);
    res.status(201).json({ ok: true });
  });
  admin.delete("/notices/:id", async (req, res) => {
    await q("DELETE FROM notices WHERE id=?", [req.params.id]);
    res.json({ ok: true });
  });
  api.use((req, res) => res.status(404).json({ error: "Unknown endpoint." }));
  app.use((err, req, res, next) => {
    if (
      err.code === "ER_DUP_ENTRY" ||
      /UNIQUE constraint failed/.test(err.message)
    )
      return res
        .status(409)
        .json({ error: "That ID, room or receipt already exists." });
    if (
      ["ER_ROW_IS_REFERENCED_2", "ER_NO_REFERENCED_ROW_2"].includes(err.code) ||
      /FOREIGN KEY constraint/.test(err.message)
    )
      return res.status(409).json({
        error:
          "Check the hostel exists and release all assigned rooms before removal.",
      });
    if (err.status && err.status < 500)
      return res
        .status(err.status)
        .json({ error: err.type ? "Invalid request body." : err.message });
    console.error(err.code || err.name);
    res
      .status(500)
      .json({ error: "Could not save or load data. Please try again." });
  });
  return { app, db, demo };
}
