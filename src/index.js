require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { v4: uuidv4 } = require('uuid');
const { pool, testConnection, initTables } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// ─── Frontend statique ─────────────────────────────────────────
app.use(express.static(path.join(__dirname, '../public')));

// ─── Helpers ───────────────────────────────────────────────────
function generateAccountNumber() {
  return 'BK' + Date.now().toString().slice(-8);
}

function parseAccount(row) {
  return {
    ...row,
    balance:          parseFloat(row.balance),
    transactionCount: parseInt(row.transactionCount ?? 0),
  };
}

function parseTransaction(row) {
  return {
    ...row,
    amount:       parseFloat(row.amount),
    balanceAfter: parseFloat(row.balanceAfter),
  };
}

// ─── Route racine ──────────────────────────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// ─── POST /api/accounts ───────────────────────────────────────
app.post('/api/accounts', async (req, res) => {
  const { owner, type, initialDeposit } = req.body;

  if (!owner || typeof owner !== 'string' || owner.trim() === '')
    return res.status(400).json({ error: 'Le champ "owner" est requis.' });

  const validTypes  = ['courant', 'epargne'];
  const accountType = type || 'courant';
  if (!validTypes.includes(accountType))
    return res.status(400).json({ error: `Type invalide. Valeurs : ${validTypes.join(', ')}` });

  const deposit = initialDeposit ? parseFloat(initialDeposit) : 0;
  if (isNaN(deposit) || deposit < 0)
    return res.status(400).json({ error: 'Le dépôt initial doit être positif.' });

  const id            = uuidv4();
  const accountNumber = generateAccountNumber();
  const createdAt     = new Date().toISOString().slice(0, 19).replace('T', ' ');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.execute(
      `INSERT INTO accounts (id, accountNumber, owner, type, balance, currency, createdAt)
       VALUES (?, ?, ?, ?, ?, 'XAF', ?)`,
      [id, accountNumber, owner.trim(), accountType, deposit, createdAt]
    );

    if (deposit > 0) {
      await conn.execute(
        `INSERT INTO transactions (id, accountId, type, amount, balanceAfter, description, date)
         VALUES (?, ?, 'depot', ?, ?, 'Dépôt initial', ?)`,
        [uuidv4(), id, deposit, deposit, createdAt]
      );
    }

    await conn.commit();

    const [rows] = await conn.execute(
      `SELECT a.*, COUNT(t.id) AS transactionCount
       FROM accounts a
       LEFT JOIN transactions t ON t.accountId = a.id
       WHERE a.id = ?
       GROUP BY a.id`,
      [id]
    );

    res.status(201).json({
      message: 'Compte créé avec succès.',
      account: parseAccount(rows[0]),
    });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  } finally {
    conn.release();
  }
});

// ─── GET /api/accounts ────────────────────────────────────────
app.get('/api/accounts', async (req, res) => {
  const { type, owner } = req.query;

  let sql    = `SELECT a.*, COUNT(t.id) AS transactionCount
                FROM accounts a
                LEFT JOIN transactions t ON t.accountId = a.id`;
  const params = [];
  const where  = [];

  if (type)  { where.push('a.type = ?');     params.push(type); }
  if (owner) { where.push('a.owner LIKE ?'); params.push(`%${owner}%`); }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' GROUP BY a.id ORDER BY a.createdAt DESC';

  try {
    const [rows] = await pool.execute(sql, params);
    res.json({ total: rows.length, accounts: rows.map(parseAccount) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ─── GET /api/accounts/:id ────────────────────────────────────
app.get('/api/accounts/:id', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT a.*, COUNT(t.id) AS transactionCount
       FROM accounts a
       LEFT JOIN transactions t ON t.accountId = a.id
       WHERE a.id = ?
       GROUP BY a.id`,
      [req.params.id]
    );
    if (!rows.length)
      return res.status(404).json({ error: 'Compte introuvable.' });
    res.json(parseAccount(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ─── POST /api/accounts/:id/deposit ──────────────────────────
app.post('/api/accounts/:id/deposit', async (req, res) => {
  const { amount, description } = req.body;
  const value = parseFloat(amount);

  if (isNaN(value) || value <= 0)
    return res.status(400).json({ error: 'Le montant doit être strictement positif.' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      'SELECT * FROM accounts WHERE id = ? FOR UPDATE',
      [req.params.id]
    );
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ error: 'Compte introuvable.' });
    }

    const account    = rows[0];
    const newBalance = parseFloat(account.balance) + value;

    await conn.execute('UPDATE accounts SET balance = ? WHERE id = ?', [newBalance, account.id]);

    const txId = uuidv4();
    const date = new Date().toISOString().slice(0, 19).replace('T', ' ');
    await conn.execute(
      `INSERT INTO transactions (id, accountId, type, amount, balanceAfter, description, date)
       VALUES (?, ?, 'depot', ?, ?, ?, ?)`,
      [txId, account.id, value, newBalance, description || 'Dépôt', date]
    );

    await conn.commit();

    res.json({
      message:     'Dépôt effectué avec succès.',
      transaction: { id: txId, type: 'depot', amount: value, balanceAfter: newBalance, description: description || 'Dépôt', date },
      newBalance,
      currency:    account.currency,
    });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  } finally {
    conn.release();
  }
});

// ─── POST /api/accounts/:id/withdraw ─────────────────────────
app.post('/api/accounts/:id/withdraw', async (req, res) => {
  const { amount, description } = req.body;
  const value = parseFloat(amount);

  if (isNaN(value) || value <= 0)
    return res.status(400).json({ error: 'Le montant doit être strictement positif.' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      'SELECT * FROM accounts WHERE id = ? FOR UPDATE',
      [req.params.id]
    );
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ error: 'Compte introuvable.' });
    }

    const account    = rows[0];
    const currentBal = parseFloat(account.balance);

    if (value > currentBal) {
      await conn.rollback();
      return res.status(400).json({
        error:          'Solde insuffisant.',
        currentBalance: currentBal,
        requested:      value,
        currency:       account.currency,
      });
    }

    const newBalance = currentBal - value;
    await conn.execute('UPDATE accounts SET balance = ? WHERE id = ?', [newBalance, account.id]);

    const txId = uuidv4();
    const date = new Date().toISOString().slice(0, 19).replace('T', ' ');
    await conn.execute(
      `INSERT INTO transactions (id, accountId, type, amount, balanceAfter, description, date)
       VALUES (?, ?, 'retrait', ?, ?, ?, ?)`,
      [txId, account.id, value, newBalance, description || 'Retrait', date]
    );

    await conn.commit();

    res.json({
      message:     'Retrait effectué avec succès.',
      transaction: { id: txId, type: 'retrait', amount: value, balanceAfter: newBalance, description: description || 'Retrait', date },
      newBalance,
      currency:    account.currency,
    });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  } finally {
    conn.release();
  }
});

// ─── GET /api/accounts/:id/transactions ──────────────────────
app.get('/api/accounts/:id/transactions', async (req, res) => {
  try {
    const [accRows] = await pool.execute(
      'SELECT id, accountNumber, owner FROM accounts WHERE id = ?',
      [req.params.id]
    );
    if (!accRows.length)
      return res.status(404).json({ error: 'Compte introuvable.' });

    const { type } = req.query;
    let sql      = 'SELECT * FROM transactions WHERE accountId = ?';
    const params = [req.params.id];

    if (type) { sql += ' AND type = ?'; params.push(type); }
    sql += ' ORDER BY date DESC';

    const [txRows] = await pool.execute(sql, params);

    res.json({
      accountId:     accRows[0].id,
      accountNumber: accRows[0].accountNumber,
      owner:         accRows[0].owner,
      total:         txRows.length,
      transactions:  txRows.map(parseTransaction),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ─── Démarrage ─────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

async function start() {
  await testConnection();
  await initTables();
  if (require.main === module) {
    app.listen(PORT, () => {
      console.log(`✅ Banking API  → http://localhost:${PORT}`);
      console.log(`🌐 Interface    → http://localhost:${PORT}`);
    });
  }
}

start();

module.exports = app;
