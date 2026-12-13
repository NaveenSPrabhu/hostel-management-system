import React, { useState } from "react";
import {
  api,
  useData,
  Form,
  Field,
  Table,
  Modal,
  Badge,
  useAction,
  today,
} from "./shared";

import { Fees, money } from "./Fees";
export function Payments({ admin }) {
  const [rows, reloadPayments, waiting] = useData("payments");
  const [fees, reloadFees, loadingFees] = useData("fees");
  const refresh = () => Promise.all([reloadPayments(), reloadFees()]);
  const [adding, show] = useState(false);
  const { run, busy, error } = useAction();
  const review = (id, status) =>
    run(async () => {
      await api("admin/payments/" + id, "PATCH", { status });
      await refresh();
    });
  if (waiting || loadingFees) return waiting || loadingFees;
  return (
    <>
      <Fees admin={admin} fees={fees} refresh={refresh} submit={show} />
      <header>
        <h3>
          Verified total ·{" "}
          {money.format(
            rows.reduce(
              (sum, p) =>
                p.status === "Verified" ? sum + Number(p.amount) : sum,
              0,
            ),
          )}
        </h3>
        {!admin && !fees.length && (
          <button className="primary" onClick={() => show({})}>
            Submit receipt
          </button>
        )}
      </header>
      {error}
      {rows.length ? (
        <Table
          head={[
            "Roll No",
            "Year",
            "Date",
            "Amount",
            "Receipt",
            "Status",
            "Review",
          ]}
        >
          {rows.map((p) => (
            <tr key={p.id}>
              <td>{p.roll}</td>
              <td>{p.study_year ?? "—"}</td>
              <td>{p.paid_on}</td>
              <td>{money.format(p.amount)}</td>
              <td>{p.receipt}</td>
              <td>
                <Badge>{p.status}</Badge>
              </td>
              <td>
                {admin && p.status === "Pending" ? (
                  <div className="actions">
                    <button
                      disabled={busy}
                      onClick={() => review(p.id, "Verified")}
                    >
                      Verify
                    </button>
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() => review(p.id, "Rejected")}
                    >
                      Reject
                    </button>
                  </div>
                ) : (
                  p.reviewer || "—"
                )}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <p>No payments recorded.</p>
      )}
      {adding && (
        <Modal title="Submit fee receipt" close={() => show(false)}>
          <p>
            Enter the reference from a payment you’ve already made. Staff will
            verify it.
          </p>
          <Form
            save={async (v) => {
              await api("student/payments", "POST", {
                ...v,
                study_year: adding.study_year,
              });
              show(false);
              await refresh();
            }}
          >
            <Field
              name="paid_on"
              label="Payment date"
              type="date"
              max={today()}
              defaultValue={today()}
            />
            <Field
              name="amount"
              label={
                adding.study_year
                  ? "Year " + adding.study_year + " amount paid (₹)"
                  : "Amount (₹)"
              }
              type="number"
              step="0.01"
              min="0.01"
              max={adding.available ?? 99999999.99}
              defaultValue={adding.available}
            />
            <Field
              name="receipt"
              label="Receipt or transaction number"
              maxLength={60}
            />
          </Form>
        </Modal>
      )}
    </>
  );
}
export function Maintenance({ admin }) {
  const [rows, refresh, waiting] = useData("maintenance"),
    [selected, select] = useState();
  if (waiting) return waiting;
  return (
    <>
      {!admin && (
        <button className="primary" onClick={() => select({})}>
          New request
        </button>
      )}
      {!rows.length && <p>No maintenance requests yet.</p>}
      {rows.map((r) => (
        <article key={r.id}>
          <header>
            <h3>
              {r.location} · {r.roll}
            </h3>
            <Badge>{r.status}</Badge>
          </header>
          <small>{r.submitted_at.slice(0, 10)}</small>
          <p>{r.issue}</p>
          {r.reply && (
            <p>
              <strong>Staff reply</strong>
              <br />
              {r.reply}
            </p>
          )}
          {admin && <button onClick={() => select(r)}>Update request</button>}
        </article>
      ))}
      {selected && (
        <Modal
          title={admin ? "Update request" : "New request"}
          close={() => select(null)}
        >
          <Form
            label={admin ? "Save changes" : "Send request"}
            save={async (v) => {
              await api(
                admin
                  ? "admin/maintenance/" + selected.id
                  : "student/maintenance",
                admin ? "PATCH" : "POST",
                v,
              );
              select(null);
              await refresh();
            }}
          >
            {admin ? (
              <>
                <Field
                  name="status"
                  label="Status"
                  options={["Open", "In progress", "Resolved"]}
                  defaultValue={selected.status}
                />
                <Field
                  area
                  label="Reply"
                  name="reply"
                  defaultValue={selected.reply}
                  required={false}
                  maxLength={500}
                />
              </>
            ) : (
              <Field
                area
                label="What needs repair in your room?"
                name="issue"
                maxLength={500}
              />
            )}
          </Form>
        </Modal>
      )}
    </>
  );
}
export function Notices({ admin }) {
  const [rows, refresh, waiting] = useData("notices"),
    [adding, show] = useState(false);
  const { run, error, busy } = useAction();
  if (waiting) return waiting;
  return (
    <>
      {admin && (
        <button className="primary" onClick={() => show(true)}>
          Post notice
        </button>
      )}
      {error}
      {!rows.length && <p>No notices yet.</p>}
      {rows.map((n) => (
        <article key={n.id}>
          <header>
            <h3>{n.title}</h3>
            {admin && (
              <button
                disabled={busy}
                className="danger"
                onClick={() => {
                  if (confirm("Remove this notice?"))
                    run(async () => {
                      await api("admin/notices/" + n.id, "DELETE");
                      await refresh();
                    });
                }}
              >
                Remove
              </button>
            )}
          </header>
          <small>
            {n.author} · {n.posted_at.slice(0, 10)}
          </small>
          <p>{n.message}</p>
        </article>
      ))}
      {adding && (
        <Modal title="Post notice" close={() => show(false)}>
          <Form
            save={async (v) => {
              await api("admin/notices", "POST", v);
              show(false);
              await refresh();
            }}
            label="Post to all students"
          >
            <Field label="Title" name="title" maxLength={120} />
            <Field area label="Message" name="message" maxLength={1500} />
          </Form>
        </Modal>
      )}
    </>
  );
}
