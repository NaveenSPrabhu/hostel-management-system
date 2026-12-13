CREATE TABLE IF NOT EXISTS users (
 username VARCHAR(32) PRIMARY KEY,
 password_hash VARCHAR(200) NOT NULL,
 role VARCHAR(12) NOT NULL CHECK (role IN ('student','admin'))
);

CREATE TABLE IF NOT EXISTS applications (
 roll VARCHAR(32) PRIMARY KEY,
 first_name VARCHAR(60) NOT NULL,
 last_name VARCHAR(60) NOT NULL,
 phone VARCHAR(20) NOT NULL,
 cgpa DECIMAL(4,2) NOT NULL CHECK (cgpa BETWEEN 0 AND 10),
 birth_date DATE NOT NULL,
 gender VARCHAR(24) NOT NULL,
 parent_name VARCHAR(120) NOT NULL,
 email VARCHAR(150) NOT NULL,
 parent_email VARCHAR(150) NOT NULL,
 submitted_at DATETIME NOT NULL,
 FOREIGN KEY (roll) REFERENCES users(username)
);

CREATE TABLE IF NOT EXISTS hostels (
 block_no VARCHAR(24) PRIMARY KEY,
 occupant_type VARCHAR(24) NOT NULL,
 caretaker VARCHAR(100) NOT NULL,
 address VARCHAR(200) NOT NULL
);

CREATE TABLE IF NOT EXISTS rooms (
 block_no VARCHAR(24) NOT NULL,
 room_no VARCHAR(16) NOT NULL,
 room_type VARCHAR(40) NOT NULL,
 capacity INT NOT NULL CHECK (capacity BETWEEN 1 AND 12),
 PRIMARY KEY (block_no,room_no),
 FOREIGN KEY (block_no) REFERENCES hostels(block_no) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS allocations (
 roll VARCHAR(32) PRIMARY KEY,
 block_no VARCHAR(24) NOT NULL,
 room_no VARCHAR(16) NOT NULL,
 allocated_at DATETIME NOT NULL,
 FOREIGN KEY (roll) REFERENCES applications(roll),
 FOREIGN KEY (block_no,room_no) REFERENCES rooms(block_no,room_no)
);

CREATE TABLE IF NOT EXISTS payments (
 id CHAR(36) PRIMARY KEY,
 roll VARCHAR(32) NOT NULL,
 amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
 receipt VARCHAR(60) NOT NULL UNIQUE,
 paid_on DATE NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Verified','Rejected')),
 reviewer VARCHAR(32),
 FOREIGN KEY (roll) REFERENCES applications(roll),
 FOREIGN KEY (reviewer) REFERENCES users(username)
);

CREATE TABLE IF NOT EXISTS hostel_fees (
 roll VARCHAR(32) NOT NULL,
 study_year INT NOT NULL CHECK (study_year >= 1),
 base_fee DECIMAL(10,2) NOT NULL CHECK (base_fee > 0),
 discount_percent DECIMAL(5,2) NOT NULL CHECK (discount_percent BETWEEN 0 AND 100),
 assessed_by VARCHAR(32) NOT NULL,
 PRIMARY KEY (roll,study_year),
 FOREIGN KEY (roll) REFERENCES applications(roll),
 FOREIGN KEY (assessed_by) REFERENCES users(username)
);

CREATE TABLE IF NOT EXISTS fee_results (
 roll VARCHAR(32) NOT NULL,
 study_year INT NOT NULL,
 completed_year INT NOT NULL,
 cgpa DECIMAL(4,2) NOT NULL CHECK (cgpa BETWEEN 0 AND 10),
 backlogs INT NOT NULL CHECK (backlogs >= 0),
 PRIMARY KEY (roll,study_year,completed_year),
 CHECK (completed_year >= 1 AND completed_year < study_year),
 FOREIGN KEY (roll,study_year) REFERENCES hostel_fees(roll,study_year)
);

CREATE TABLE IF NOT EXISTS fee_receipts (
 payment_id CHAR(36) PRIMARY KEY,
 roll VARCHAR(32) NOT NULL,
 study_year INT NOT NULL,
 FOREIGN KEY (payment_id) REFERENCES payments(id),
 FOREIGN KEY (roll,study_year) REFERENCES hostel_fees(roll,study_year)
);

CREATE TABLE IF NOT EXISTS maintenance (
 id CHAR(36) PRIMARY KEY,
 roll VARCHAR(32) NOT NULL,
 location VARCHAR(60) NOT NULL,
 issue VARCHAR(500) NOT NULL,
 submitted_at DATETIME NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','In progress','Resolved')),
 reply VARCHAR(500) NOT NULL DEFAULT '',
 FOREIGN KEY (roll) REFERENCES applications(roll)
);

CREATE TABLE IF NOT EXISTS notices (
 id CHAR(36) PRIMARY KEY,
 author VARCHAR(32) NOT NULL,
 title VARCHAR(120) NOT NULL,
 message VARCHAR(1500) NOT NULL,
 posted_at DATETIME NOT NULL,
 FOREIGN KEY (author) REFERENCES users(username)
);
