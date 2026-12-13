import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Building2,
  GraduationCap,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Menu,
  Inbox,
  CircleUserRound,
  Power,
  FileText,
  FilePlus2,
  FileMinus2,
  Wallet,
  Wrench,
  Megaphone,
  Eye,
  EyeOff,
} from "lucide-react";
import "@fontsource/ubuntu/400.css";
import "@fontsource/ubuntu/500.css";
import "@fontsource/ubuntu/700.css";
import "./style.css";
import { api, session, logout, Field, Form, useData } from "./shared";
import { Application, Profile } from "./Student";
import { Applicants, Hostels, AddHostel, RemoveHostel } from "./Admin";
import { Payments, Maintenance, Notices } from "./Services";

const path = location.pathname.replace(/\/$/, "");
const home = (role) =>
  role === "admin" ? "/admin/applied" : "/student/application";
function Landing() {
  return (
    <main className="landing">
      <div className="rail">
        <div className="logo">
          <Building2 size={32} /> HMS
        </div>
        <svg
          viewBox="0 0 340 385"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <defs>
            <g id="window">
              <path d="M0 0h25v36H0zM12.5 0v36M-4 36h33" />
            </g>
            <g id="row">
              {[0, 1, 2, 3].map((i) => (
                <use key={i} href="#window" x={i * 48} />
              ))}
            </g>
          </defs>
          <circle cx="222" cy="80" r="44" fill="#e1ffb9" stroke="none" />
          <path d="M0 103h101c0-12-11-22-24-20a31 31 0 0 0-59 6Q2 87 0 103ZM286 110h70m-49-17h36M97 59q8-1 12 6 4-9 14-9M133 34q7-1 11 6 4-8 13-9" />
          <path
            d="M-2 375V210l87-35v201M266 375V155l90 34v186"
            fill="#06b768"
          />
          {[214, 269, 324].map((y) => (
            <use key={y} href="#window" x="34" y={y} />
          ))}
          <path fill="#00cf6a" d="M78 375V152l112-47 89 42v228z" />
          <path fill="#009958" d="M190 105l89 42v228h-89z" />
          <path d="M68 156l122-52 100 47M190 105V63h35v20h-35M78 290h201M105 375v-60h56v60M133 315v60M0 375h340" />
          {[171, 233].map((y) => (
            <g key={y}>
              {[96, 144, 207, 245].map((x) => (
                <use key={x} href="#window" x={x} y={y} />
              ))}
            </g>
          ))}
          <use href="#window" x="219" y="315" />
          {[20, 307].map((x) => (
            <g key={x} transform={"translate(" + x + " 375)"}>
              <path fill="#00aa61" d="M0-22C-50-18-22-130 0-132S51-20 0-22Z" />
              <path d="M0 0v-96m0 44-13-16m13 2 12-15" />
            </g>
          ))}
        </svg>
      </div>
      <section>
        <h1>Hostel Management System</h1>
        <p>Allot hostels with ease</p>
        <div className="roles">
          <a className="primary" href="/adminsignin">
            <ShieldCheck />
            Admin
            <ArrowRight />
          </a>
          <a className="primary" href="/studentsignin">
            <GraduationCap />
            Student
            <ArrowRight />
          </a>
        </div>
      </section>
    </main>
  );
}
function Auth() {
  const role = path === "/adminsignin" ? "admin" : "student",
    signup = path === "/studentsignup";
  const [show, toggle] = useState(false),
    [config, , waiting] = useData("config");
  const demo = config?.demo?.[role];
  const [values, fill] = useState({ username: "", password: "" });
  async function submit(body) {
    const result = await api(signup ? "user/signup" : "user/signin", "POST", {
      ...body,
      role,
    });
    sessionStorage.setItem("hms", JSON.stringify(result));
    location.replace(home(result.role));
  }
  return (
    <main className="auth">
      <section>
        <a className="back" href="/">
          <ArrowLeft size={16} /> Back
        </a>
        <h1>{signup ? "Sign up" : "Sign in"}</h1>
        <p>
          {role === "student" ? "Student" : "Admin"}{" "}
          {signup ? "registration" : "Sign in"}
        </p>
        <Form save={submit} label={signup ? "Sign up" : "Sign in"}>
          <Field
            label={role === "student" ? "Roll No" : "Username"}
            autoComplete="username"
            name="username"
            maxLength={32}
            value={values.username}
            onChange={(e) => fill({ ...values, username: e.target.value })}
            placeholder={role === "student" ? "STU001" : "Username"}
          />
          <div className="password">
            <Field
              label="Password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={8}
              maxLength={128}
              placeholder="At least 8 characters"
              value={values.password}
              onChange={(e) => fill({ ...values, password: e.target.value })}
            />
            <button
              type="button"
              className="icon"
              aria-label={show ? "Hide password" : "Show password"}
              onClick={() => toggle(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </Form>
        {role === "student" && (
          <div>
            {signup ? "Already registered? " : "Don’t have an account? "}
            <a href={signup ? "/studentsignin" : "/studentsignup"}>
              {signup ? "Sign in" : "Sign up"}
            </a>
          </div>
        )}
        {!signup &&
          (waiting ||
            (demo && (
              <button className="fill" onClick={() => fill(demo)}>
                Fill demo credentials
              </button>
            )))}
      </section>
    </main>
  );
}

function Dashboard() {
  const [open, setOpen] = useState(false);
  const admin = path.startsWith("/admin/");
  const role = admin ? "admin" : "student";
  if (session?.role !== role) {
    location.replace("/" + role + "signin");
    return null;
  }
  const pages = [
    ...(admin
      ? [
          ["applied", "Applied Student List", Inbox, Applicants],
          ["hostellist", "Hostel Info", FileText, Hostels],
          ["addhostel", "Add Hostel", FilePlus2, AddHostel],
          ["removehostel", "Remove Hostel", FileMinus2, RemoveHostel],
        ]
      : [
          ["application", "Hostel Form", Inbox, Application],
          ["profile", "Profile", CircleUserRound, Profile],
        ]),
    ["payments", "Fee Payments", Wallet, Payments],
    ["maintenance", "Maintenance", Wrench, Maintenance],
    ["notices", "Notices", Megaphone, Notices],
  ];
  const selected = pages.find((p) => path === "/" + role + "/" + p[0]);
  if (!selected) {
    location.replace(home(role));
    return null;
  }
  const [id, title, , Page] = selected;
  return (
    <div className="dashboard">
      <aside className={open ? "open" : ""}>
        <header>
          <h2>Menu</h2>
          <button
            className="icon"
            aria-label="Toggle menu"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Menu />
          </button>
        </header>
        <nav>
          {pages.map(([key, label, Icon]) => (
            <a
              aria-current={key === id ? "page" : undefined}
              href={"/" + role + "/" + key}
              key={key}
            >
              <Icon />
              {label}
            </a>
          ))}
          <button onClick={logout}>
            <Power />
            Log Out
          </button>
        </nav>
        <div className="identity">
          <CircleUserRound />
          {session.username}
        </div>
      </aside>
      <main>
        <h1>{id === "application" ? "Application Form" : title}</h1>
        <Page admin={admin} />
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  !path ? (
    <Landing />
  ) : ["/studentsignin", "/adminsignin", "/studentsignup"].includes(path) ? (
    <Auth />
  ) : (
    <Dashboard />
  ),
);
