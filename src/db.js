const mysql = require('mysql2/promise');
require('dotenv').config();

// ─── Pool de connexions ────────────────────────────────────────
// Un pool gère plusieurs connexions simultanées efficacement
const pool = mysql.createPool({
  host:     process.env.DB_HOST,
  port:     parseInt(process.env.DB_PORT) || 3306,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit:    5,     // FreeSQLDatabase limite les connexions
  queueLimit:         0,
  connectTimeout:     10000,
});

// ─── Test de connexion au démarrage ───────────────────────────
async function testConnection() {
  try {
    const conn = await pool.getConnection();
    console.log('✅ MySQL connecté →', process.env.DB_HOST);
    conn.release();
  } catch (err) {
    console.error('❌ Erreur connexion MySQL :', err.message);
    process.exit(1); // on arrête si pas de DB
  }
}

// ─── Initialisation des tables ────────────────────────────────
async function initTables() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS accounts (
      id             VARCHAR(36)  PRIMARY KEY,
      accountNumber  VARCHAR(12)  NOT NULL UNIQUE,
      owner          VARCHAR(100) NOT NULL,
      type           ENUM('courant','epargne') NOT NULL DEFAULT 'courant',
      balance        DECIMAL(15,2) NOT NULL DEFAULT 0.00,
      currency       VARCHAR(5)   NOT NULL DEFAULT 'XAF',
      createdAt      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS transactions (
      id           VARCHAR(36)  PRIMARY KEY,
      accountId    VARCHAR(36)  NOT NULL,
      type         ENUM('depot','retrait') NOT NULL,
      amount       DECIMAL(15,2) NOT NULL,
      balanceAfter DECIMAL(15,2) NOT NULL,
      description  VARCHAR(255),
      date         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  console.log('✅ Tables vérifiées / créées.');
}

module.exports = { pool, testConnection, initTables };
