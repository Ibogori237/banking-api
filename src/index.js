const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');

const app = express();
app.use(cors());
app.use(express.json());

// ─── Swagger UI ────────────────────────────────────────────────
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: `
    .swagger-ui .topbar { background-color: #1a3c5e; }
    .swagger-ui .topbar-wrapper img { display: none; }
    .swagger-ui .topbar-wrapper::after {
      content: '🏦 Banking Transaction API';
      color: white;
      font-size: 1.2rem;
      font-weight: bold;
    }
  `,
  customSiteTitle: 'Banking API — Documentation',
}));

// ─── In-memory store ───────────────────────────────────────────
const accounts = [];

function findAccount(id) { return accounts.find(a => a.id === id); }
function generateAccountNumber() { return 'BK' + Date.now().toString().slice(-8); }
function sanitizeAccount(account) {
  const { transactions, ...rest } = account;
  return { ...rest, transactionCount: transactions.length };
}

// ─── Routes ────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Système de Transaction Bancaire API v1.0', documentation: '/api-docs' });
});

app.post('/api/accounts', (req, res) => {
  const { owner, type, initialDeposit } = req.body;
  if (!owner || typeof owner !== 'string' || owner.trim() === '')
    return res.status(400).json({ error: 'Le champ "owner" (nom du propriétaire) est requis.' });
  const validTypes = ['courant', 'epargne'];
  const accountType = type || 'courant';
  if (!validTypes.includes(accountType))
    return res.status(400).json({ error: `Type de compte invalide. Valeurs acceptées : ${validTypes.join(', ')}` });
  const deposit = initialDeposit ? parseFloat(initialDeposit) : 0;
  if (isNaN(deposit) || deposit < 0)
    return res.status(400).json({ error: 'Le dépôt initial doit être un nombre positif.' });
  const account = {
    id: uuidv4(), accountNumber: generateAccountNumber(),
    owner: owner.trim(), type: accountType, balance: deposit, currency: 'XAF',
    createdAt: new Date().toISOString(),
    transactions: deposit > 0 ? [{ id: uuidv4(), type: 'depot', amount: deposit, balanceAfter: deposit, description: 'Dépôt initial', date: new Date().toISOString() }] : []
  };
  accounts.push(account);
  res.status(201).json({ message: 'Compte créé avec succès.', account: sanitizeAccount(account) });
});

app.get('/api/accounts', (req, res) => {
  const { type, owner } = req.query;
  let result = accounts;
  if (type) result = result.filter(a => a.type === type);
  if (owner) result = result.filter(a => a.owner.toLowerCase().includes(owner.toLowerCase()));
  res.json({ total: result.length, accounts: result.map(sanitizeAccount) });
});

app.get('/api/accounts/:id', (req, res) => {
  const account = findAccount(req.params.id);
  if (!account) return res.status(404).json({ error: 'Compte introuvable.' });
  res.json(sanitizeAccount(account));
});

app.post('/api/accounts/:id/deposit', (req, res) => {
  const account = findAccount(req.params.id);
  if (!account) return res.status(404).json({ error: 'Compte introuvable.' });
  const { amount, description } = req.body;
  const value = parseFloat(amount);
  if (isNaN(value) || value <= 0)
    return res.status(400).json({ error: 'Le montant doit être un nombre strictement positif.' });
  account.balance += value;
  const transaction = { id: uuidv4(), type: 'depot', amount: value, balanceAfter: account.balance, description: description || 'Dépôt', date: new Date().toISOString() };
  account.transactions.push(transaction);
  res.json({ message: 'Dépôt effectué avec succès.', transaction, newBalance: account.balance, currency: account.currency });
});

app.post('/api/accounts/:id/withdraw', (req, res) => {
  const account = findAccount(req.params.id);
  if (!account) return res.status(404).json({ error: 'Compte introuvable.' });
  const { amount, description } = req.body;
  const value = parseFloat(amount);
  if (isNaN(value) || value <= 0)
    return res.status(400).json({ error: 'Le montant doit être un nombre strictement positif.' });
  if (value > account.balance)
    return res.status(400).json({ error: 'Solde insuffisant.', currentBalance: account.balance, requested: value, currency: account.currency });
  account.balance -= value;
  const transaction = { id: uuidv4(), type: 'retrait', amount: value, balanceAfter: account.balance, description: description || 'Retrait', date: new Date().toISOString() };
  account.transactions.push(transaction);
  res.json({ message: 'Retrait effectué avec succès.', transaction, newBalance: account.balance, currency: account.currency });
});

app.get('/api/accounts/:id/transactions', (req, res) => {
  const account = findAccount(req.params.id);
  if (!account) return res.status(404).json({ error: 'Compte introuvable.' });
  const { type } = req.query;
  let transactions = account.transactions;
  if (type) transactions = transactions.filter(t => t.type === type);
  res.json({ accountId: account.id, accountNumber: account.accountNumber, owner: account.owner, total: transactions.length, transactions: [...transactions].reverse() });
});

// ─── Démarrage ─────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Banking API    → http://localhost:${PORT}`);
  console.log(`📚 Swagger docs   → http://localhost:${PORT}/api-docs`);
});

module.exports = app;
