import { randomUUID } from "node:crypto";
import { applicant, check, date, field, number } from "./validation.js";
import { qualifies, feeTotal, paise } from "../shared/merit.js";

export async function listFees(q, roll) {
  const filter = roll ? " WHERE roll=?" : "",
    args = roll ? [roll] : [];
  const bills = await q(
    "SELECT * FROM hostel_fees" + filter + " ORDER BY roll,study_year DESC",
    args,
  );
  const grades = await q(
    "SELECT * FROM fee_results" + filter + " ORDER BY completed_year",
    args,
  );
  const receipts = await q(
    "SELECT f.roll,f.study_year,p.status,p.amount FROM fee_receipts f JOIN payments p ON p.id=f.payment_id WHERE p.status<>'Rejected'" +
      (roll ? " AND f.roll=?" : ""),
    args,
  );
  const byRoll = new Map();
  for (const bill of bills) {
    Object.assign(bill, feeTotal(bill.base_fee, bill.discount_percent), {
      results: [],
      paid: 0,
      pending: 0,
    });
    byRoll.set(bill.roll + ":" + bill.study_year, bill);
  }
  for (const r of grades)
    byRoll
      .get(r.roll + ":" + r.study_year)
      .results.push({ cgpa: r.cgpa, backlogs: r.backlogs });
  for (const r of receipts) {
    const bill = byRoll.get(r.roll + ":" + r.study_year);
    bill[r.status === "Verified" ? "paid" : "pending"] += paise(r.amount);
  }
  for (const bill of bills) {
    bill.eligible = qualifies(bill.study_year, bill.results);
    bill.available = (paise(bill.payable) - bill.paid - bill.pending) / 100;
    bill.paid /= 100;
    bill.pending /= 100;
  }
  return bills;
}

export async function saveFee(q, roll, b, admin) {
  const year = number(b.study_year, 1, 20, true);
  const base = number(b.base_fee, 0.01, 99999999.99);
  check(
    Array.isArray(b.results) && b.results.length === year - 1,
    "Enter results for every completed year.",
  );
  const results = b.results.map((r) => ({
    cgpa: number(r?.cgpa, 0, 10),
    backlogs: number(r?.backlogs, 0, 999, true),
  }));
  const eligible = qualifies(year, results);
  const rate = eligible ? number(b.discount_percent, 0.01, 100) : 0;
  check(
    !eligible || feeTotal(base, rate).discount > 0,
    "The discount must be at least one paisa.",
  );
  // Serialize fee edits and receipt submissions for this student.
  await applicant(q, roll);
  const existing = (await listFees(q, roll)).find((f) => f.study_year === year);
  if (existing) {
    check(
      !existing.paid && !existing.pending,
      "This fee already has pending or verified receipts.",
      409,
    );
    await q(
      "UPDATE hostel_fees SET base_fee=?, discount_percent=?, assessed_by=? WHERE roll=? AND study_year=?",
      [base, rate, admin, roll, year],
    );
    await q("DELETE FROM fee_results WHERE roll=? AND study_year=?", [
      roll,
      year,
    ]);
  } else {
    await q(
      "INSERT INTO hostel_fees (roll,study_year,base_fee,discount_percent,assessed_by) VALUES (?,?,?,?,?)",
      [roll, year, base, rate, admin],
    );
  }
  for (const [index, r] of results.entries()) {
    await q(
      "INSERT INTO fee_results (roll,study_year,completed_year,cgpa,backlogs) VALUES (?,?,?,?,?)",
      [roll, year, index + 1, r.cgpa, r.backlogs],
    );
  }
}

export async function recordPayment(q, roll, b) {
  await applicant(q, roll);
  const bills = await listFees(q, roll);
  const amount = number(b.amount, 0.01, 99999999.99);
  const id = randomUUID();
  let bill;
  if (bills.length || b.study_year != null) {
    bill = bills.find((f) => f.study_year === Number(b.study_year));
    check(bill, "Choose a valid hostel fee year.");
    check(
      paise(amount) <= paise(bill.available),
      "This exceeds the outstanding fee after discounts and pending receipts.",
      409,
    );
  }
  await q(
    "INSERT INTO payments (id,roll,amount,receipt,paid_on) VALUES (?,?,?,?,?)",
    [
      id,
      roll,
      amount,
      field(b.receipt, 60, "receipt number").toUpperCase(),
      date(b.paid_on),
    ],
  );
  if (bill)
    await q(
      "INSERT INTO fee_receipts (payment_id,roll,study_year) VALUES (?,?,?)",
      [id, roll, bill.study_year],
    );
}
