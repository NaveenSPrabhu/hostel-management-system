import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.js";
import { once } from "node:events";

async function start(t, env = {}) {
  const { app, db } = await createApp({ SQLITE_FILE: ":memory:", ...env });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.close();
  });
  return async (path, token, method = "GET", body, status = 200) => {
    const response = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(body),
      },
    );
    const data = await response.json();
    assert.equal(response.status, status, path + " " + JSON.stringify(data));
    return data;
  };
}
test("demo accounts, authentication and permissions", async (t) => {
  const request = await start(t);
  const { demo } = await request("config");
  const student = (
    await request("user/signin", null, "POST", {
      role: "student",
      ...demo.student,
    })
  ).token;
  await request("admin/applied", student, "GET", undefined, 403);
  await request("student/profile", "invalid", "GET", undefined, 401);
  await request(
    "user/signin",
    null,
    "POST",
    { ...demo.admin, role: "admin", password: "incorrect" },
    401,
  );
  const admin = (
    await request("user/signin", null, "POST", { role: "admin", ...demo.admin })
  ).token;
  assert.equal((await request("admin/applied", admin)).length, 8);
  await request("student/profile", admin, "GET", undefined, 403);
  await request("admin/hostels/BLOCK1", admin, "DELETE", undefined, 409);
});

test("new database, applications, allocation, payment, repairs and notices", async (t) => {
  const mysql = process.env.HMS_TEST_MYSQL_PASSWORD;
  const request = await start(t, {
    ...(mysql
      ? {
          DB_DRIVER: "mysql",
          MYSQL_HOST: "127.0.0.1",
          MYSQL_DATABASE: "hms_test",
          MYSQL_USERNAME: "hms_test",
          MYSQL_PASSWORD: mysql,
          MYSQL_SERVER_PUBLIC_KEY_FILE: process.env.MYSQL_SERVER_PUBLIC_KEY_FILE,
        }
      : {}),
    DEMO: "false",
    JWT_SECRET: "x".repeat(45),
    ADMIN_USERNAME: "warden",
    ADMIN_PASSWORD: "test-password",
  });
  assert.equal((await request("config")).demo, null);
  const admin = (
    await request("user/signin", null, "POST", {
      username: "warden",
      password: "test-password",
      role: "admin",
    })
  ).token;
  const signup = (username, status = 201) =>
    request(
      "user/signup",
      null,
      "POST",
      { username, password: "student-pw", role: "admin" },
      status,
    );
  const a = (await signup("st01")).token,
    b = (await signup("st02")).token;
  await signup("ST01", 409);
  await request("admin/applied", a, "GET", undefined, 403);
  const info = {
    first_name: "Anu",
    last_name: "P",
    phone: "9876543210",
    birth_date: "2004-02-29",
    gender: "Female",
    email: "anu@example.com",
    parent_name: "Anil",
    parent_email: "parent@example.org",
    cgpa: 8.75,
    consent: true,
  };
  for (const change of [
    { cgpa: 11 },
    { consent: false },
    { birth_date: "2005-02-29" },
    { email: "a" },
  ])
    await request(
      "student/application",
      a,
      "POST",
      { ...info, ...change },
      400,
    );
  for (const token of [a, b])
    await request("student/application", token, "POST", info);
  await request("student/maintenance", a, "POST", { issue: "Test" }, 409);
  const room = {
    room_no: "10",
    room_type: "Single",
    capacity: 1,
    block_no: "A",
  };
  const block = {
    ...room,
    occupant_type: "Female",
    caretaker: "Asha",
    address: "College Road",
  };
  await request("admin/hostels", admin, "POST", { ...block, capacity: 0 }, 400);
  assert.equal((await request("admin/hostels", admin)).length, 0);
  await request("admin/hostels", admin, "POST", block, 201);
  await request(
    "admin/hostels/A/rooms",
    admin,
    "POST",
    { ...room, room_no: "11" },
    201,
  );
  await request("admin/allocations/ST01", admin, "PUT", room);
  await request("admin/allocations/ST02", admin, "PUT", {
    ...room,
    room_no: "11",
  });
  await request("admin/allocations/ST02", admin, "PUT", room, 409);
  assert.equal((await request("student/profile", b)).room_no, "11");
  await request(
    "student/application",
    a,
    "POST",
    { ...info, gender: "Male" },
    409,
  );
  await request(
    "student/maintenance",
    a,
    "POST",
    { issue: "Replace light" },
    201,
  );
  assert.deepEqual(await request("maintenance", b), []);
  const [ticket] = await request("maintenance", admin);
  await request("admin/maintenance/" + ticket.id, admin, "PATCH", {
    status: "Resolved",
    reply: "Done",
  });
  assert.equal((await request("maintenance", a))[0].reply, "Done");
  const payment = { amount: 1250.75, paid_on: "2024-02-01", receipt: "abc" };
  await request("student/payments", a, "POST", payment, 201);
  await request("student/payments", b, "POST", payment, 409);
  assert.deepEqual(await request("payments", b), []);
  const [fee] = await request("payments", admin);
  await request("admin/payments/" + fee.id, admin, "PATCH", {
    status: "Verified",
  });
  await request(
    "admin/payments/" + fee.id,
    admin,
    "PATCH",
    { status: "Rejected" },
    409,
  );
  assert.equal((await request("payments", a))[0].status, "Verified");
  await checkFeeDiscounts(request, admin, a, b);
  await request(
    "admin/notices",
    admin,
    "POST",
    { title: "News", message: "Hello" },
    201,
  );
  const [notice] = await request("notices", a);
  await request("admin/notices/" + notice.id, admin, "DELETE");
  assert.deepEqual(await request("notices", b), []);
  for (const roll of ["ST01", "ST02"])
    await request("admin/allocations/" + roll, admin, "DELETE");
  await request("admin/hostels/A", admin, "DELETE");
  assert.deepEqual(await request("admin/hostels", admin), []);
});

async function checkFeeDiscounts(request, admin, a, b) {
  const result = { cgpa: 9.01, backlogs: 0 };
  const bill = {
    study_year: 3,
    base_fee: 10000.04,
    discount_percent: 12.5,
    results: [result, { cgpa: 9.9, backlogs: 0 }],
  };
  const save = (changes, status = 200) =>
    request("admin/fees/ST01", admin, "PUT", { ...bill, ...changes }, status);
  const read = async () => (await request("fees", a))[0];
  await request("admin/fees/ST01", a, "PUT", bill, 403);
  await save({ results: [result] }, 400);
  await save({ results: [result, { cgpa: 9.99 }] }, 400);
  await save({ results: [result, { cgpa: 10.01, backlogs: 0 }] }, 400);
  for (const rate of [0, undefined, -10, 101])
    await save({ discount_percent: rate }, 400);
  await save({ study_year: 1, results: [] });
  assert.equal((await read()).discount, 0);
  for (const disqualifier of [
    { cgpa: 9, backlogs: 0 },
    { cgpa: 8.99, backlogs: 0 },
    { cgpa: 9.7, backlogs: 1 },
  ]) {
    await save({ results: [disqualifier, bill.results[1]] });
    const fee = await read();
    assert.equal(fee.eligible, false);
    assert.equal(fee.payable, bill.base_fee);
    assert.equal(fee.discount_percent, 0);
  }
  await save({});
  const fee = await read();
  assert.equal(fee.eligible, true);
  assert.equal(fee.discount, 1250.01);
  assert.equal(fee.payable, 8750.03);
  assert.equal(fee.available, 8750.03);
  assert.deepEqual(await request("fees", b), []);
  const receipt = { paid_on: "2024-02-02", amount: 8750.03, receipt: "fee-1" };
  const pay = (changes, status = 201) =>
    request(
      "student/payments",
      a,
      "POST",
      { study_year: 3, ...receipt, ...changes },
      status,
    );
  await pay({ study_year: undefined }, 400);
  await pay({ amount: 8750.04 }, 409);
  await pay({});
  await save({ discount_percent: 25 }, 409);
  assert.equal((await read()).available, 0);
  await pay({ amount: 1, receipt: "duplicate" }, 409);
  const review = async (status) => {
    const pending = (await request("payments", admin)).find(
      (p) => p.status === "Pending",
    );
    assert.equal(pending.study_year, 3);
    await request("admin/payments/" + pending.id, admin, "PATCH", { status });
  };
  await review("Rejected");
  assert.equal((await read()).available, 8750.03);
  await pay({ receipt: "fee-2", amount: 5000 });
  await review("Verified");
  assert.equal((await read()).available, 3750.03);
  await pay({ receipt: "fee-3", amount: 3750.03 });
  await review("Verified");
  assert.equal((await read()).paid, 8750.03);
  await save({ discount_percent: 20 }, 409);
}
