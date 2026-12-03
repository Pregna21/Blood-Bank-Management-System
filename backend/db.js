const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'BloodBank',
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true // Keeps MySQL DATE columns as clean 'YYYY-MM-DD' strings
});

// Verify database connection when the backend starts
(async () => {
  try {
    const connection = await pool.getConnection();
    console.log(`Connected to MySQL database: ${process.env.DB_NAME || 'BloodBank'}`);
    connection.release();
  } catch (err) {
    console.error('MySQL connection failed:',err.code, err.message);
  }
})();

module.exports = pool;