import React, { useState } from "react";
import { api, Field, Form, Modal, Table, useData, Badge } from "./shared";
import { feeTotal, qualifies } from "../shared/merit";

export const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
const rule =
  "CGPA must be above 9.00 with zero backlogs in every completed year.";
function FeeEditor({ fees, initial, close, refresh }) {
  const [students, , waiting] = useData("admin/applied");
  const [roll, select] = useState(initial?.roll || "");
  const [year, setYear] = useState(initial?.study_year || 1);
  const studentFees = fees.filter((f) => f.roll === roll);
  const current = studentFees.find((f) => f.study_year === year);
  const previous = current || studentFees[0];
  if (waiting) return waiting;
  return (
    <Modal title="Set hostel fee" close={close}>
      <div className="fee-fields">
        <label>
          Student
          <select value={roll} onChange={(e) => select(e.target.value)}>
            <option value="">Choose a student</option>
            {students.map((s) => (
              <option value={s.roll} key={s.roll}>
                {s.roll} · {s.first_name} {s.last_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fee for
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {Array.from({ length: 20 }, (_, i) => (
              <option key={i} value={i + 1}>
                Year {i + 1}
              </option>
            ))}
          </select>
        </label>
      </div>
      {roll &&
        (current?.paid || current?.pending ? (
          <p>This fee has pending or verified receipts and is locked.</p>
        ) : (
          <Assessment
            key={roll + ":" + year}
            {...{ roll, year, previous, current, refresh, close }}
          />
        ))}
    </Modal>
  );
}

function Assessment({ roll, year, previous, current, refresh, close }) {
  const [results, setResults] = useState(() =>
    Array.from(
      { length: year - 1 },
      (_, i) => previous?.results[i] || { cgpa: "", backlogs: "" },
    ),
  );
  const [base, setBase] = useState(current?.base_fee ?? "");
  const [rate, setRate] = useState(current?.discount_percent || "");
  const eligible = qualifies(year, results);
  const complete = results.every((r) => r.cgpa !== "" && r.backlogs !== "");
  function update(i, key, value) {
    setResults(results.map((r, j) => (i === j ? { ...r, [key]: value } : r)));
  }
  async function save() {
    await api("admin/fees/" + roll, "PUT", {
      study_year: year,
      base_fee: base,
      results,
      discount_percent: eligible ? rate : 0,
    });
    await refresh();
    close();
  }
  const totals = feeTotal(base, eligible ? rate : 0);
  return (
    <Form save={save} label={current ? "Update fee" : "Save fee"}>
      <Field
        label="Hostel fee before discount (₹)"
        name="base"
        type="number"
        step="0.01"
        min="0.01"
        max="99999999.99"
        value={base}
        onChange={(e) => setBase(e.target.value)}
      />
      {year > 1 ? (
        <div>
          <strong>Verified academic results</strong>
          <p className="fee-hint">{rule}</p>
          {results.map((r, i) => (
            <div className="fee-fields" key={i}>
              <Field
                label={"Year " + (i + 1) + " CGPA"}
                type="number"
                min="0"
                max="10"
                step="0.01"
                value={r.cgpa}
                onChange={(e) => update(i, "cgpa", e.target.value)}
              />
              <Field
                label={"Year " + (i + 1) + " backlogs"}
                type="number"
                min="0"
                max="999"
                value={r.backlogs}
                onChange={(e) => update(i, "backlogs", e.target.value)}
              />
            </div>
          ))}
        </div>
      ) : (
        <small>
          First year students have no completed years yet. The full fee applies.
        </small>
      )}
      {eligible ? (
        <Field
          label="Merit discount (%)"
          type="number"
          min="0.01"
          max="100"
          step="0.01"
          placeholder="Choose the percentage for this year"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
        />
      ) : (
        year > 1 &&
        complete && <strong>No discount · Academic criteria not met</strong>
      )}
      {complete && base > 0 && (!eligible || (rate > 0 && rate <= 100)) && (
        <div className="fee-preview" aria-live="polite">
          Discount {money.format(totals.discount)}
          <br />
          <strong>Payable {money.format(totals.payable)}</strong>
        </div>
      )}
    </Form>
  );
}

export function Fees({ admin, fees, refresh, submit }) {
  const [editing, edit] = useState(null);
  return (
    <section className="fees">
      <header>
        <h2>Annual hostel fees</h2>
        {admin && (
          <button className="primary" onClick={() => edit({})}>
            Set hostel fee
          </button>
        )}
      </header>
      <p className="fee-hint">
        Merit discount · {rule} The admin sets the percentage for each eligible
        student.
      </p>
      {!fees.length && (
        <p>
          {admin
            ? "Set the fee and enter verified results to calculate a student’s discount."
            : "No annual fee has been set yet."}
        </p>
      )}
      {fees.map((f) => (
        <article key={f.roll + ":" + f.study_year}>
          <header>
            <h3>
              {admin ? f.roll + " · " : ""}Year {f.study_year}
            </h3>
            {f.eligible ? (
              <Badge>{f.discount_percent}% merit discount</Badge>
            ) : (
              <small>
                {f.study_year === 1
                  ? "No completed years"
                  : "Academic criteria not met"}
              </small>
            )}
          </header>
          <dl className="fee-summary">
            <div>
              <dt>Original fee</dt>
              <dd>{money.format(f.base_fee)}</dd>
            </div>
            <div>
              <dt>Discount</dt>
              <dd>{money.format(f.discount)}</dd>
            </div>
            <div>
              <dt>Payable</dt>
              <dd>{money.format(f.payable)}</dd>
            </div>
          </dl>
          {f.results.length > 0 && (
            <details>
              <summary>Academic results</summary>
              <Table head={["Year", "CGPA", "Backlogs"]}>
                {f.results.map((r, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{Number(r.cgpa).toFixed(2)}</td>
                    <td>{r.backlogs}</td>
                  </tr>
                ))}
              </Table>
            </details>
          )}
          <header className="fee-balance">
            <div>
              <small>
                Verified {money.format(f.paid)} · Pending{" "}
                {money.format(f.pending)}
              </small>
              <br />
              <strong>
                {f.available > 0
                  ? "Remaining " + money.format(f.available)
                  : f.pending
                    ? "Awaiting verification"
                    : "Paid in full"}
              </strong>
            </div>
            {admin
              ? !f.pending &&
                !f.paid && <button onClick={() => edit(f)}>Edit fee</button>
              : f.available > 0 && (
                  <button className="primary" onClick={() => submit(f)}>
                    Submit receipt
                  </button>
                )}
          </header>
        </article>
      ))}
      {editing && (
        <FeeEditor
          initial={editing}
          close={() => edit(null)}
          fees={fees}
          refresh={refresh}
        />
      )}
    </section>
  );
}
