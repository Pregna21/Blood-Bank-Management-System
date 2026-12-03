const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// ==================== DASHBOARD & ANALYTICS ====================

// 1. Live Stock View (uses your BLOOD_STOCK_VIEW)
app.get('/api/stock', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT * FROM BLOOD_STOCK_VIEW
      ORDER BY Bank_id, FIELD(BloodGroup, 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Blood Groups with Shortage (< 2 valid available units)
app.get('/api/alerts/shortages', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT G.BloodGroup, COUNT(S.Unit_id) AS AvailableUnits
      FROM (
        SELECT 'A+' AS BloodGroup UNION ALL SELECT 'A-' UNION ALL SELECT 'B+' UNION ALL SELECT 'B-'
        UNION ALL SELECT 'AB+' UNION ALL SELECT 'AB-' UNION ALL SELECT 'O+' UNION ALL SELECT 'O-'
      ) G
      LEFT JOIN (
        SELECT U.Unit_id, D.BloodGroup
        FROM BLOOD_UNITS U
        JOIN DONATIONS DN ON U.Donation_id = DN.Donation_id
        JOIN DONORS D ON DN.Donor_id = D.Donor_id
        WHERE U.Status = 'Available' AND U.ExpiryDate >= CURDATE()
      ) S ON G.BloodGroup = S.BloodGroup
      GROUP BY G.BloodGroup
      HAVING COUNT(S.Unit_id) < 2
      ORDER BY FIELD(G.BloodGroup, 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Units Expiring Within 30 Days (FEFO order)
app.get('/api/alerts/expiring', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT U.Unit_id, B.BankName, D.BloodGroup, U.Component, U.ExpiryDate,
             DATEDIFF(U.ExpiryDate, CURDATE()) AS DaysLeft
      FROM BLOOD_UNITS U
      JOIN DONATIONS DN ON U.Donation_id = DN.Donation_id
      JOIN DONORS D ON DN.Donor_id = D.Donor_id
      JOIN BLOOD_BANKS B ON DN.Bank_id = B.Bank_id
      WHERE U.Status = 'Available'
        AND U.ExpiryDate BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)
      ORDER BY U.ExpiryDate ASC, U.Unit_id ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Collection Summary (calls your Cursor Stored Procedure)
app.get('/api/reports/collection-summary', async (req, res) => {
  try {
    const [results] = await pool.query('CALL DisplayCollectionSummary()');
    res.json(results[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== DONORS & DONATIONS ====================

// 5. Get All Donors + Eligibility Status
app.get('/api/donors', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT D.*, MAX(DN.DonationDate) AS LastDonation,
             DATEDIFF(CURDATE(), MAX(DN.DonationDate)) AS DaysSinceLast
      FROM DONORS D
      LEFT JOIN DONATIONS DN ON D.Donor_id = DN.Donor_id
      GROUP BY D.Donor_id
      ORDER BY D.Donor_id ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Register New Donor
app.post('/api/donors', async (req, res) => {
  const { Name, Gender, DOB, BloodGroup, PhoneNo, Email, Address, Location } = req.body;
  try {
    const [result] = await pool.query(
      `INSERT INTO DONORS (Name, Gender, DOB, BloodGroup, PhoneNo, Email, Address, Location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [Name, Gender, DOB, BloodGroup, PhoneNo, Email, Address, Location]
    );
    res.status(201).json({ message: 'Donor registered successfully', donorId: result.insertId });
  } catch (err) {
    res.status(400).json({ error: err.sqlMessage || err.message });
  }
});

// 7. Donor History (calls your GetDonorDonations Stored Procedure)
app.get('/api/donors/:id/history', async (req, res) => {
  try {
    const [results] = await pool.query('CALL GetDonorDonations(?)', [req.params.id]);
    res.json(results[0][0] || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Record Donation & Split into Blood Units (Transaction)
app.post('/api/donations', async (req, res) => {
  const { Donor_id, Bank_id, DonationDate, Quantity_ml, Hemoglobin, components } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Enforces 90-day gap trigger & Hemoglobin >= 12.5 check
    const [donResult] = await conn.query(
      'INSERT INTO DONATIONS (Donor_id, Bank_id, DonationDate, Quantity_ml, Hemoglobin) VALUES (?, ?, ?, ?, ?)',
      [Donor_id, Bank_id, DonationDate, Quantity_ml, Hemoglobin]
    );
    const donationId = donResult.insertId;

    const shelfLife = { 'Whole Blood': 35, 'RBC': 42, 'Plasma': 365, 'Platelets': 5 };
    const selectedComponents = components && components.length > 0 ? components : ['Whole Blood'];

    for (const comp of selectedComponents) {
      await conn.query(
        `INSERT INTO BLOOD_UNITS (Donation_id, Component, ExpiryDate, Status)
         VALUES (?, ?, DATE_ADD(?, INTERVAL ? DAY), 'Available')`,
        [donationId, comp, DonationDate, shelfLife[comp] || 35]
      );
    }

    await conn.commit();
    res.status(201).json({ message: 'Donation recorded and blood units stocked!', donationId });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ error: err.sqlMessage || err.message });
  } finally {
    conn.release();
  }
});

// ==================== REQUESTS & BLOOD ISSUES ====================

// 9. Get All Requests with Issued Count
app.get('/api/requests', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT R.*, P.Name AS PatientName, P.BloodGroup, H.HospitalName,
             (SELECT COUNT(*) FROM BLOOD_ISSUES I WHERE I.Request_id = R.Request_id) AS UnitsIssued
      FROM BLOOD_REQUESTS R
      JOIN PATIENTS P ON R.Patient_id = P.Patient_id
      JOIN HOSPITALS H ON P.Hospital_id = H.Hospital_id
      ORDER BY FIELD(R.Status, 'Pending', 'Partially Fulfilled', 'Fulfilled', 'Cancelled'),
               FIELD(R.Priority, 'Urgent', 'Normal'), R.RequestDate ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 10. Get Patients (for creating new requests)
app.get('/api/patients', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT P.*, H.HospitalName
      FROM PATIENTS P
      JOIN HOSPITALS H ON P.Hospital_id = H.Hospital_id
      ORDER BY P.Patient_id ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11. Create a New Blood Request (triggers after_request_insert audit)
app.post('/api/requests', async (req, res) => {
  const { Patient_id, Component, UnitsRequired, RequestDate, Priority } = req.body;
  try {
    const [result] = await pool.query(
      `INSERT INTO BLOOD_REQUESTS (Patient_id, Component, UnitsRequired, RequestDate, Priority, Status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [Patient_id, Component, UnitsRequired, RequestDate, Priority || 'Normal']
    );
    res.status(201).json({ message: 'Blood request created', requestId: result.insertId });
  } catch (err) {
    res.status(400).json({ error: err.sqlMessage || err.message });
  }
});

// 12. Get Compatible Available Units for a Request (FEFO - earliest expiry first)
app.get('/api/requests/:id/compatible-units', async (req, res) => {
  try {
    const [reqRows] = await pool.query(
      `SELECT R.Component, P.BloodGroup
       FROM BLOOD_REQUESTS R
       JOIN PATIENTS P ON R.Patient_id = P.Patient_id
       WHERE R.Request_id = ?`,
      [req.params.id]
    );
    if (reqRows.length === 0) return res.status(404).json({ error: 'Request not found' });

    const { Component, BloodGroup } = reqRows[0];
    const compatMap = {
      'O-': ['O-'],
      'O+': ['O-', 'O+'],
      'A-': ['O-', 'A-'],
      'A+': ['O-', 'O+', 'A-', 'A+'],
      'B-': ['O-', 'B-'],
      'B+': ['O-', 'O+', 'B-', 'B+'],
      'AB-': ['O-', 'A-', 'B-', 'AB-'],
      'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']
    };
    const allowedGroups = compatMap[BloodGroup] || [BloodGroup];

    const [units] = await pool.query(
      `SELECT U.Unit_id, U.Component, U.ExpiryDate, U.Status, D.BloodGroup, B.BankName,
              DATEDIFF(U.ExpiryDate, CURDATE()) AS DaysLeft
       FROM BLOOD_UNITS U
       JOIN DONATIONS DN ON U.Donation_id = DN.Donation_id
       JOIN DONORS D ON DN.Donor_id = D.Donor_id
       JOIN BLOOD_BANKS B ON DN.Bank_id = B.Bank_id
       WHERE U.Status IN ('Available', 'Reserved')
         AND U.ExpiryDate >= CURDATE()
         AND U.Component = ?
         AND D.BloodGroup IN (?)
       ORDER BY U.ExpiryDate ASC`,
      [Component, allowedGroups]
    );
    res.json(units);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 13. Issue a Blood Unit (triggers before_issue_insert & after_issue_insert)
app.post('/api/issues', async (req, res) => {
  const { Request_id, Unit_id, IssueDate } = req.body;
  try {
    await pool.query(
      'INSERT INTO BLOOD_ISSUES (Request_id, Unit_id, IssueDate) VALUES (?, ?, ?)',
      [Request_id, Unit_id, IssueDate]
    );
    res.status(201).json({ message: 'Blood unit issued and inventory updated!' });
  } catch (err) {
    res.status(400).json({ error: err.sqlMessage || err.message });
  }
});

// 14. Request Audit Log
app.get('/api/audit', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM REQUEST_AUDIT ORDER BY AuditTime DESC, Audit_id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});