# Blood Bank Management System

DBMS course project (MySQL) by:

| Roll No. | Name | GitHub |
|---|---|---|
| 25WH1A0568 | P. Sri Pregna | [Pregna21](https://github.com/Pregna21) |
| 25WH1A0565 | N. Yoshitha | [Yoshitha2214](https://github.com/Yoshitha2214) |
| 25WH1A05A7 | S. V. Nainika | [25wh1a05a7](https://github.com/25wh1a05a7) |

A full-stack **Blood Bank Management System** built to streamline blood inventory tracking, donor eligibility verification, hospital patient blood requests, ABO-compatible unit issuing, and automated audit logging.

Powered by a relational **MySQL** database (featuring triggers, views, stored procedures, and cursors), a **Node.js + Express** REST API, and a responsive **React + Tailwind CSS** dashboard.

---

## 🏗️ Tech Stack

* **Database:** MySQL 8.0+ (Relational Schema, Triggers, Views, Stored Procedures, Cursors)
* **Backend:** Node.js, Express.js, `mysql2`, `dotenv`, `cors`
* **Frontend:** React (Vite), Tailwind CSS, Lucide-React Icons
* **Tooling:** Concurrently, Nodemon, Git & GitHub

---

## ✨ Core Features & Database Logic

* **Real-Time Stock Monitoring & Shortage Alerts:** Tracks available blood units grouped by blood type across blood banks, highlighting low-stock shortages (`< 2` units) and flagging units expiring within 30 days.
* **90-Day Donation Interval Enforcement (`Trigger`):** A MySQL `BEFORE INSERT` trigger on `DONATION` automatically validates donor eligibility and blocks donations if fewer than 90 days have passed since their last donation.
* **ABO Blood Compatibility & FEFO Issuing:** Filters compatible donor units for incoming hospital requests and orders them by **First-Expired-First-Out (FEFO)** to minimize blood wastage.
* **Automated Status Audit Trail (`Trigger`):** A MySQL `AFTER UPDATE` trigger logs every blood request status change (`Pending` → `Issued` / `Rejected`) into `REQUEST_AUDIT` with timestamps.
* **Cursor-Based Collection Summaries (`Stored Procedure`):** Uses a MySQL cursor (`DisplayCollectionSummary`) to iterate through blood groups and compute running collection totals.

---

## 📂 Project Structure

```text
Blood-Bank-Management-System/
├── backend/
│   ├── server.js               # Express REST API endpoints & MySQL connection pool
│   ├── package.json            # Backend dependencies
│   └── .env                    # Local MySQL credentials (excluded from Git)
├── frontend/
│   ├── src/
│   │   ├── App.jsx             # Main React dashboard, forms & API integration
│   │   ├── main.jsx            # React entry point
│   │   └── index.css           # Tailwind CSS styles
│   └── package.json            # Frontend dependencies
├── 01_create_tables.sql        # Normalized DDL schema, primary/foreign keys & constraints
├── 02_insert_data.sql          # Initial seed data for blood banks, donors, patients & stock
├── 03_queries.sql              # Operational & analytical SQL queries
├── 04_views_triggers.sql       # Stock summary views, 90-day donation trigger & audit trigger
├── 05_procedures_cursors.sql   # Stored procedures & cursor-based reporting logic
├── 06_sample_queries.sql       # Test queries for verifying triggers, views & procedures
├── blood_bank_full.sql         # Consolidated all-in-one SQL setup script
├── ER_Diagram.png              # Entity-Relationship (ER) Diagram
├── package.json                # Root concurrent script to run API & Web together
└── .gitignore                  # Excludes node_modules and .env secrets
```

## Work split
| Member | Part |
|---|---|
| P. Sri Pregna |Full-Stack Integration, API Architecture & Frontend Dashboard |
| N. Yoshitha |Database Schema Design, Triggers & Integrity Logic |
| S. V. Nainika |Stored Procedures, Cursors & Analytical Query Engineering|
