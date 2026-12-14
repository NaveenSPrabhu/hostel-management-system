# Hostel Management System

[![Build and database tests](https://github.com/NaveenSPrabhu/hostel-management-system/actions/workflows/test.yml/badge.svg)](https://github.com/NaveenSPrabhu/hostel-management-system/actions/workflows/test.yml)

Students can apply for a room, check their hostel fees and request repairs. Administrators can allocate beds, award merit discounts, verify receipts and post notices.

This DBMS mini project uses **React**, **Node.js**, **Express** and **MySQL**. The **SQLite** demo includes eight fictional students and eight hostel blocks.

[Quick start](#run-locally) · [Merit discounts](#merit-discount-on-hostel-fees) · [MySQL setup](#mysql-setup) · [Database design](#database-design) · [Tests](#development-and-tests)

![Hostel management landing page](docs/home.png)

## Run locally

Use Node.js 22.13 or newer with npm. Clone the repository and start the demo.

```sh
git clone https://github.com/NaveenSPrabhu/hostel-management-system.git
cd hostel-management-system
npm ci
npm start
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`. The first start builds the frontend and initializes the database. Some Node versions print an experimental SQLite warning.

Choose **Student** or **Admin**, then **Fill demo credentials** and **Sign in**.

| Role | Username or roll number | Demo password |
| --- | --- | --- |
| Student | STU001 | StudentDemo1 |
| Admin | admin | HostelDemo1 |

The demo stays on the local machine and stores changes in `data/hostel.sqlite`. Public sample credentials are intentional. Use fictional details only. The default local signing key changes on restart, so sign in again after restarting the server.

## Walkthrough

1. Sign up as a student or use the demo student. Complete **Hostel Form**, accept the terms and submit. **Profile** shows the application and any room assignment.
2. Sign in as admin in a separate tab. Open **Applied Student List**, search by name or roll number, and sort by CGPA or birth date. Click **Allocate** to choose a compatible room. Click an assigned room to move or release a student.
3. In **Hostel Info**, select **Manage** to check capacity and add rooms. **Add Hostel** creates a block with its first room. **Remove Hostel** only removes empty blocks.
4. Refresh the student profile. The assigned room, caretaker and address appear. Use **Maintenance** to submit a repair request. Administrators can reply and change the status.
5. In **Fee Payments**, set the student's annual fee and review receipts. Only verified amounts count toward the total. The app records payments made outside the system.
6. Admins can post or remove announcements. Students read them under **Notices**.

## Merit discount on hostel fees

1. Sign in as admin and open **Fee Payments → Set hostel fee**. Select a student and the year being billed, then enter the original fee.
2. Enter the verified CGPA and backlog count for every completed year. For a Year 3 fee, enter Year 1 and Year 2 results. The CGPA on the student’s application is self-reported and does not determine this discount.
3. If **every completed year has CGPA above 9.00 and zero backlogs**, choose the percentage for this student and year. There is no preset rate. A CGPA of exactly 9.00 or any backlog makes the student ineligible. First-year students pay the full fee because they have no completed year.
4. Check the preview and save. Students see the original fee, discount, payable amount and academic results in **Fee Payments**. A receipt can cover part or all of the available balance.

Pending receipts reserve their amounts until reviewed. Rejecting a receipt releases its amount. A fee with pending or verified receipts is locked against edits. Existing receipts recorded without a fee year remain in the payment history and are not deducted from new annual fees.

<details>
<summary>View student and administrator screens</summary>

![Student sign-in](docs/signin.png)
![Student application](docs/application.png)
![Application list and allocation controls](docs/applications.png)
![Hostel inventory](docs/hostels.png)
![Example of a student’s annual fee with a discretionary merit discount](docs/fees.png)

</details>

## MySQL setup

For a clean database, create an empty MySQL 8.4 database and an application user. Replace the example password before running these statements in an administrative MySQL session.

```sql
CREATE DATABASE hostel CHARACTER SET utf8mb4;
CREATE USER 'hostel_app'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-unique-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES ON hostel.* TO 'hostel_app'@'127.0.0.1';
```

1. Copy `.env.example` to `.env` in the project root. In PowerShell use `Copy-Item .env.example .env`.
2. Set the MySQL connection fields. For a local MySQL 8.4 server, set `MYSQL_SERVER_PUBLIC_KEY_FILE` to the absolute path of `public_key.pem` in the server data directory. You can find the directory with `SELECT @@datadir;` in MySQL. Use a unique 10–128 character `ADMIN_PASSWORD`. Generate `JWT_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and paste the result into `.env`.
3. Restart with `npm start`. The server creates tables from [schema.sql](database/schema.sql) and initializes the first administrator. Changing the bootstrap password later does not update an existing account. MySQL starts without demo accounts or SQLite records.
4. Sign in as the configured administrator and add a block. Choose **Student → Sign up** to create a student account.

This is a local academic project. Student registration uses a self-reported roll number. Before using real records, add institutional identity verification, transport security, abuse controls and a data retention policy. Keep the local environment file, database files and real student details out of version control.

## Database design

```mermaid
erDiagram
    USERS ||--o| APPLICATIONS : submits
    USERS ||--o{ NOTICES : posts
    USERS o|--o{ PAYMENTS : reviews
    HOSTELS ||--o{ ROOMS : contains
    APPLICATIONS ||--o| ALLOCATIONS : receives
    ROOMS ||--o{ ALLOCATIONS : accommodates
    APPLICATIONS ||--o{ PAYMENTS : records
    APPLICATIONS ||--o{ HOSTEL_FEES : receives
    HOSTEL_FEES ||--o{ FEE_RESULTS : documents
    HOSTEL_FEES ||--o{ FEE_RECEIPTS : tracks
    PAYMENTS ||--o| FEE_RECEIPTS : covers
    APPLICATIONS ||--o{ MAINTENANCE : requests
```

A room is identified by its block and room number. Each application can have one current allocation. A move checks the occupant type and capacity before replacing the allocation within a single transaction. MySQL locks the target room during assignment. SQLite serializes writes. Foreign keys protect occupied rooms, and receipt references are unique.

## Development and tests

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run Express with Vite development middleware |
| `npm run build` | Build the React client into `dist/` |
| `npm test` | Run API integration tests against isolated in-memory SQLite databases |
| `npm run format` | Format the client, server and tests |

The [GitHub Actions workflow](.github/workflows/test.yml) builds the app, runs the SQLite suite and repeats the application workflow against a fresh MySQL 8.4 service. The test database and credentials belong only to that temporary service.

React screens are in [client](client). Express routes are in [server/app.js](server/app.js), authentication in [server/auth.js](server/auth.js), and database adapters in [server/db.js](server/db.js). Passwords use salted scrypt hashes. The browser sends an eight-hour bearer token with API requests. The API checks the role and scopes student records to the signed-in account.
