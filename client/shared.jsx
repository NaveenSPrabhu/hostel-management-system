import React, { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
export const session = JSON.parse(sessionStorage.getItem("hms") || "null");
export function logout() {
  sessionStorage.removeItem("hms");
  location.replace("/");
}
export async function api(path, method = "GET", body) {
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: "Bearer " + session.token } : {}),
    },
    body: JSON.stringify(body),
  });
  if (res.status === 401 && session && !path.startsWith("user/")) logout();
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Please try again.");
  return data;
}
export function useData(path) {
  const [data, set] = useState(undefined),
    [error, fail] = useState("");
  const load = async () => {
    try {
      set(await api(path));
      fail("");
    } catch (e) {
      fail(e.message);
    }
  };
  useEffect(() => {
    load();
  }, [path]);
  const waiting = error ? (
    <p role="alert">
      {error} <button onClick={load}>Retry</button>
    </p>
  ) : data === undefined ? (
    <p>Loading…</p>
  ) : null;
  return [data, load, waiting];
}
export function useAction() {
  const [error, set] = useState(""),
    [busy, lock] = useState(false);
  async function run(fn) {
    if (busy) return;
    set("");
    lock(true);
    try {
      await fn();
    } catch (e) {
      set(e.message);
    } finally {
      lock(false);
    }
  }
  return { run, busy, error: error ? <p role="alert">{error}</p> : null };
}
export function Form({ save, children, label = "Submit", className = "" }) {
  const { run, busy, error } = useAction();
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        run(() => save(values));
      }}
    >
      {children}
      {error}
      <button className="primary" disabled={busy}>
        {busy ? "Please wait…" : label}
      </button>
    </form>
  );
}
export function Field({ label, name, options, area = false, ...props }) {
  const settings = { name, required: true, ...props };
  return (
    <label>
      {label}
      {options ? (
        <select {...settings}>
          <option value="">Select</option>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : area ? (
        <textarea {...settings} rows={3} />
      ) : (
        <input {...settings} />
      )}
    </label>
  );
}
export function Modal({ title, children, close }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Table({ head, children }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export const Badge = ({ children }) => (
  <span className={"badge " + String(children).split(" ")[0]}>{children}</span>
);
