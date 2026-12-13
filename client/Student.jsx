import React, { useState } from "react";
import {
  api,
  session,
  Form,
  Field,
  useData,
  today,
  Modal,
  Badge,
} from "./shared";
export function Application() {
  const [data, , waiting] = useData("student/profile");
  const [terms, show] = useState(false);
  if (waiting) return waiting;
  function input(name, label, extra = {}) {
    return (
      <Field
        label={label}
        name={name}
        defaultValue={data?.[name]}
        maxLength={60}
        {...extra}
      />
    );
  }
  async function submit(values) {
    await api("student/application", "POST", {
      ...values,
      consent: values.consent === "on",
    });
    location.assign("/student/profile");
  }
  return (
    <>
      <Form
        save={submit}
        className="application"
        label={data ? "Update application" : "Submit"}
      >
        <div className="grid">
          {input("first_name", "First name")}
          {input("last_name", "Last name")}
          <Field
            name="roll"
            label="Roll No"
            value={session.username}
            readOnly
          />
          {input("phone", "Phone number", { type: "tel", maxLength: 20 })}
          {input("cgpa", "CGPA", {
            type: "number",
            step: "0.01",
            min: 0,
            max: 10,
            placeholder: "8.5",
          })}
          {input("birth_date", "Birth Date", { type: "date", max: today() })}
          {input("gender", "Gender", {
            options: ["Female", "Male", "Non-Binary", "Other"],
          })}
          {input("parent_name", "Parent’s name", { maxLength: 120 })}
        </div>
        {input("email", "Email address", {
          type: "email",
          maxLength: 150,
          placeholder: "student@example.com",
        })}
        {input("parent_email", "Parent’s Email address", {
          type: "email",
          maxLength: 150,
          placeholder: "parent@example.com",
        })}
        <div className="consent">
          <input
            aria-label="Accept terms"
            type="checkbox"
            name="consent"
            id="terms"
            required
          />
          <label htmlFor="terms">I agree with the</label>{" "}
          <button type="button" className="link" onClick={() => show(true)}>
            terms and conditions
          </button>
        </div>
      </Form>
      {terms && (
        <Modal title="Application terms" close={() => show(false)}>
          <p>
            I confirm that the details are accurate and that I have permission
            to provide my parent’s contact information. Hostel staff may use
            these details to review my application and manage my stay.
          </p>
          <p>
            Submitting this form does not guarantee a room. Assignments depend
            on available beds.
          </p>
        </Modal>
      )}
    </>
  );
}
export function Profile() {
  const [data, , waiting] = useData("student/profile");
  if (waiting) return waiting;
  if (!data)
    return (
      <p>
        Start by submitting your <a href="/student/application">hostel form</a>.
      </p>
    );
  return (
    <>
      <section className="panel">
        <header>
          <h2>
            {data.first_name} {data.last_name}
          </h2>
          <Badge>{data.block_no ? "Allocated" : "Awaiting allocation"}</Badge>
        </header>
        {data.block_no && (
          <p>
            {data.block_no} · Room {data.room_no} ({data.room_type})<br />
            {data.address}
            <br />
            Caretaker — {data.caretaker}
          </p>
        )}
        <dl>
          {Object.entries({
            "Roll No": data.roll,
            Email: data.email,
            Phone: data.phone,
            "Birth date": data.birth_date,
            CGPA: Number(data.cgpa).toFixed(2),
            Gender: data.gender,
            Parent: data.parent_name,
            "Parent email": data.parent_email,
          }).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <a href="/student/application">Edit application</a>
      </section>
    </>
  );
}
