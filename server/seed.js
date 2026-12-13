import { hash } from "./auth.js";
import { randomUUID } from "node:crypto";
export function now() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
}
export const demoAccounts = {
  admin: { username: "admin", password: "HostelDemo1" },
  student: { username: "STU001", password: "StudentDemo1" },
};

export async function initialize(db, env, demo) {
  if ((await db.query("SELECT username FROM users WHERE role='admin'")).length)
    return;
  const admin = demo
    ? demoAccounts.admin
    : { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD };
  if (
    !/^[\w.-]{2,32}$/.test(admin.username || "") ||
    !admin.password ||
    admin.password.length < 10 ||
    admin.password.length > 128
  )
    throw Error(
      "Set ADMIN_USERNAME and a 10–128 character ADMIN_PASSWORD for initial setup.",
    );
  await db.transaction(async (q) => {
    await q("INSERT INTO users VALUES (?,?,'admin')", [
      admin.username,
      await hash(admin.password),
    ]);
    if (!demo) return;
    const people = [
      "Asha Rao",
      "Vivek Shah",
      "Neha Menon",
      "Rohan Das",
      "Sara Ali",
      "Arjun Bose",
      "Diya Patel",
      "Krish Sen",
    ];
    for (const [i, name] of people.entries()) {
      const block = "BLOCK" + (i + 1),
        roll = "STU00" + (i + 1);
      await q("INSERT INTO hostels VALUES (?,?,?,?)", [
        block,
        i < 4 ? "Female" : "Male",
        people[(i + 3) % 8].split(" ")[0],
        i + 1 + " Campus Road",
      ]);
      for (let n = 101; n <= 104; n++)
        await q("INSERT INTO rooms VALUES (?,?,?,?)", [
          block,
          String(n),
          n === 101 ? "Single" : "Double",
          n === 101 ? 1 : 2,
        ]);
      await q("INSERT INTO users VALUES (?,?,'student')", [
        roll,
        await hash(demoAccounts.student.password),
      ]);
      await q("INSERT INTO applications VALUES (?,?,?,?,?,?,?,?,?,?,?)", [
        roll,
        ...name.split(" "),
        "900000000" + i,
        [8.5, 9.1, 7.6, 8.9, 9.8, 8.4, 9.2, 7.9][i],
        "2005-0" + (i + 1) + "-12",
        i % 2 ? "Male" : "Female",
        "Sam " + name.split(" ")[1],
        roll.toLowerCase() + "@example.com",
        "parent" + i + "@example.com",
        now(),
      ]);
      if (i === 2 || i === 5)
        await q("INSERT INTO allocations VALUES (?,?,?,?)", [
          roll,
          i === 2 ? "BLOCK1" : "BLOCK5",
          "101",
          now(),
        ]);
    }
    await q("INSERT INTO notices VALUES (?,?,?,?,?)", [
      randomUUID(),
      admin.username,
      "Welcome to the hostel",
      "Check your profile for your room assignment. Bring your student ID to the caretaker when you collect your keys.",
      now(),
    ]);
  });
}
