# Hostel Management System

A DBMS mini project for hostel applications, room allocation and resident services. Rebuilt from a project report using React, Express, Node.js and MySQL. A local SQLite demo includes eight fictional students and eight hostel blocks.

![Hostel management landing page](docs/home.png)

## Run locally

Use Node.js 22.13 or newer with npm. From the project folder, run

```sh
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
5. Students enter receipts for fees already paid. Admins verify or reject each receipt under **Fee Payments**. Only verified amounts count toward the total. The app does not process money.
6. Admins can post or remove announcements. Students read them under **Notices**.

<details>
<summary>View student and administrator screens</summary>

![Student sign-in](docs/signin.png)
![Student application](docs/application.png)
![Application list and allocation controls](docs/applications.png)
![Hostel inventory](docs/hostels.png)

</details>

## MySQL setup

For a clean database, create an empty MySQL 8.4 database and an application user. Replace the example password before running these statements in an administrative MySQL session.

```sql
CREATE DATABASE hostel CHARACTER SET utf8mb4;
CREATE USER 'hostel_app'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-unique-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES ON hostel.* TO 'hostel_app'@'127.0.0.1';
```

1. Copy `.env.example` to `.env` in the project root. In PowerShell use `Copy-Item .env.example .env`.
2. Set the MySQL connection fields and a unique 10–128 character `ADMIN_PASSWORD`. Generate `JWT_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and paste the result into `.env`.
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
