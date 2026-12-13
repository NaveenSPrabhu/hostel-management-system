import React, { useState } from "react";
import { ArrowUpDown, Search } from "lucide-react";
import {
  api,
  Form,
  Field,
  useData,
  Modal,
  Table,
  useAction,
  Badge,
} from "./shared";

function Assign({ student: s, close, refresh }) {
  const [blocks, , waiting] = useData("admin/hostels");
  const { run, error, busy } = useAction();
  const rooms =
    blocks
      ?.filter((b) => ["All", s.gender].includes(b.occupant_type))
      .flatMap((b) => b.rooms.filter((r) => r.occupied < r.capacity)) || [];
  async function change(room) {
    await api("admin/allocations/" + s.roll, room ? "PUT" : "DELETE", room);
    await refresh();
    close();
  }
  return (
    <Modal title="Room allocation" close={close}>
      <h3>
        {s.first_name} {s.last_name} · {s.roll}
      </h3>
      <p>
        {s.gender} · CGPA {Number(s.cgpa).toFixed(2)}
        <br />
        Parent — {s.parent_name}
      </p>
      {s.block_no && (
        <p>
          Current room — {s.block_no} / {s.room_no}
        </p>
      )}
      {waiting ||
        (rooms.length ? (
          <Form
            save={(v) => change(rooms[v.room])}
            label={s.block_no ? "Move student" : "Allocate room"}
          >
            <label>
              Available rooms
              <select name="room" required defaultValue="">
                <option value="">Choose a room</option>
                {rooms.map((r, i) => (
                  <option value={i} key={i}>
                    {r.block_no} / {r.room_no} · {r.room_type} (
                    {r.capacity - r.occupied} free)
                  </option>
                ))}
              </select>
            </label>
          </Form>
        ) : (
          <p>
            No matching beds available.{" "}
            <a href="/admin/hostellist">Manage rooms</a>
          </p>
        ))}
      {s.block_no && (
        <button
          className="danger"
          disabled={busy}
          onClick={() => {
            if (confirm("Release this student’s room?")) run(() => change());
          }}
        >
          Release room
        </button>
      )}
      {error}
    </Modal>
  );
}
export function Applicants() {
  const [students, refresh, waiting] = useData("admin/applied");
  const [sort, order] = useState({}),
    [search, find] = useState(""),
    [student, select] = useState();
  if (waiting) return waiting;
  const filtered = students.filter((s) =>
    [s.roll, s.first_name + " " + s.last_name, s.email].some((v) =>
      v.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  if (sort.key)
    filtered.sort(
      (a, b) =>
        sort.dir *
        (sort.key === "cgpa"
          ? Number(a.cgpa) - Number(b.cgpa)
          : a.birth_date.localeCompare(b.birth_date)),
    );
  function button(key, label) {
    const active = sort.key === key;
    return (
      <button
        className={active ? "primary" : ""}
        onClick={() =>
          order({ key, dir: active ? -sort.dir : key === "cgpa" ? -1 : 1 })
        }
      >
        {label}
        {active ? sort.dir === 1 ? " ↑" : " ↓" : <ArrowUpDown size={14} />}
      </button>
    );
  }
  return (
    <>
      <div className="filters">
        <span>Filter By</span>
        {button("cgpa", "CGPA")}
        {button("birth_date", "Birth Date")}
        <div className="search">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search applications"
            placeholder="Search students"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        </div>
      </div>
      {filtered.length ? (
        <Table
          head={[
            "Roll No",
            "First Name",
            "Last Name",
            "CGPA",
            "Room",
            "Email",
            "Birth Date",
            "Phone Number",
            "Parent’s Email",
            "Gender",
          ]}
        >
          {filtered.map((s) => (
            <tr key={s.roll}>
              <td>{s.roll}</td>
              <td>{s.first_name}</td>
              <td>{s.last_name}</td>
              <td>{Number(s.cgpa).toFixed(2)}</td>
              <td>
                <button className="link" onClick={() => select(s)}>
                  {s.block_no ? s.block_no + " / " + s.room_no : "Allocate"}
                </button>
              </td>
              <td>{s.email}</td>
              <td>{s.birth_date}</td>
              <td>{s.phone}</td>
              <td>{s.parent_email}</td>
              <td>{s.gender}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <p>
          {students.length ? "No matching students." : "No applications yet."}
        </p>
      )}
      {student && (
        <Assign
          student={student}
          refresh={refresh}
          close={() => select(null)}
        />
      )}
    </>
  );
}
function RoomFields() {
  return (
    <>
      <Field
        name="room_no"
        label="Room number"
        maxLength={16}
        placeholder="101"
      />
      <Field
        name="room_type"
        label="Room type"
        placeholder="Double"
        maxLength={40}
      />
      <Field
        name="capacity"
        label="Beds"
        type="number"
        min="1"
        max="12"
        defaultValue={2}
      />
    </>
  );
}
function Rooms({ block, close, refresh }) {
  async function save(v) {
    await api("admin/hostels/" + block.block_no + "/rooms", "POST", v);
    await refresh();
    close();
  }
  return (
    <Modal title={block.block_no + " rooms"} close={close}>
      {block.rooms.length > 0 && (
        <Table head={["Room", "Type", "Occupied"]}>
          {block.rooms.map((r) => (
            <tr key={r.room_no}>
              <td>{r.room_no}</td>
              <td>{r.room_type}</td>
              <td>
                {r.occupied} / {r.capacity}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <h3>Add a room</h3>
      <Form label="Add room" save={save}>
        <RoomFields />
      </Form>
    </Modal>
  );
}
export function Hostels() {
  const [blocks, refresh, waiting] = useData("admin/hostels"),
    [block, select] = useState();
  if (waiting) return waiting;
  return (
    <>
      {blocks.length ? (
        <Table
          head={[
            "Occupant type",
            "Block Number",
            "Caretaker",
            "Address",
            "Free beds",
            "Rooms",
          ]}
        >
          {blocks.map((b) => (
            <tr key={b.block_no}>
              <td>{b.occupant_type}</td>
              <td>{b.block_no}</td>
              <td>{b.caretaker}</td>
              <td>{b.address}</td>
              <td>
                {b.rooms.reduce((n, r) => n + r.capacity - r.occupied, 0)}
              </td>
              <td>
                <button className="link" onClick={() => select(b)}>
                  Manage ({b.rooms.length})
                </button>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <p>
          No hostels yet. <a href="/admin/addhostel">Add a hostel</a>
        </p>
      )}
      {block && (
        <Rooms block={block} refresh={refresh} close={() => select(null)} />
      )}
    </>
  );
}
export function AddHostel() {
  return (
    <Form
      className="panel"
      label="Add hostel"
      save={async (values) => {
        await api("admin/hostels", "POST", values);
        location.assign("/admin/hostellist");
      }}
    >
      <div className="grid two">
        <Field
          label="Occupant type"
          name="occupant_type"
          options={["Female", "Male", "All"]}
        />
        <Field
          label="Block Number"
          name="block_no"
          maxLength={24}
          placeholder="BLOCK9"
        />
        <Field label="Caretaker" name="caretaker" maxLength={100} />
        <Field label="Address" name="address" maxLength={200} />
      </div>
      <h3>First room</h3>
      <div className="grid">
        <RoomFields />
      </div>
    </Form>
  );
}
export function RemoveHostel() {
  const [blocks, refresh, waiting] = useData("admin/hostels");
  const { run, error, busy } = useAction();
  if (waiting) return waiting;
  return (
    <>
      <p>
        Removing a hostel also removes its rooms. Release all residents first.
      </p>
      {error}
      {blocks.length ? (
        <Table head={["Block", "Address", "Action"]}>
          {blocks.map((b) => (
            <tr key={b.block_no}>
              <td>{b.block_no}</td>
              <td>{b.address}</td>
              <td>
                {b.rooms.some((r) => r.occupied > 0) ? (
                  <Badge>Occupied</Badge>
                ) : (
                  <button
                    disabled={busy}
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Permanently remove " +
                            b.block_no +
                            " and its rooms?",
                        )
                      )
                        run(async () => {
                          await api("admin/hostels/" + b.block_no, "DELETE");
                          await refresh();
                        });
                    }}
                  >
                    Remove
                  </button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <p>No hostels to remove.</p>
      )}
    </>
  );
}
