/**
 * Tests Banking API — version MySQL
 * Unitaires  : helpers (generateAccountNumber, parseAccount, findAccount)
 * Intégration: tous les endpoints HTTP via supertest
 * Lancer : npm test
 */
const request = require('supertest');

let app;
beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  app = require('../src/index');
  await new Promise(r => setTimeout(r, 2000));
}, 15000);

async function creerCompte(owner = 'Test User', type = 'courant', initialDeposit = 0) {
  const res = await request(app).post('/api/accounts').send({ owner, type, initialDeposit });
  expect(res.status).toBe(201);
  return res.body.account;
}

// ═══════════════════════════════════════════════════════════════
// BLOC 1 — UNITAIRES
// ═══════════════════════════════════════════════════════════════

describe('UNITAIRES — generateAccountNumber', () => {
  it('génère un numéro au format BK + 8 chiffres', async () => {
    const acc = await creerCompte('NumTest');
    expect(acc.accountNumber).toMatch(/^BK\d{8}$/);
  });
  it('génère des numéros uniques', async () => {
    const a1 = await creerCompte('Alice U');
    await new Promise(r => setTimeout(r, 10));
    const a2 = await creerCompte('Bob U');
    expect(a1.accountNumber).not.toBe(a2.accountNumber);
  });
});

describe('UNITAIRES — parseAccount / sanitizeAccount', () => {
  it('ne retourne pas le tableau transactions brut', async () => {
    const acc = await creerCompte('Sanitize', 'courant', 5000);
    expect(acc).not.toHaveProperty('transactions');
  });
  it('expose transactionCount numérique', async () => {
    const acc = await creerCompte('CountTest', 'courant', 5000);
    expect(typeof acc.transactionCount).toBe('number');
    expect(acc.transactionCount).toBe(1);
  });
  it('balance est un Number (pas string MySQL)', async () => {
    const acc = await creerCompte('TypeTest', 'courant', 12345);
    expect(typeof acc.balance).toBe('number');
    expect(acc.balance).toBe(12345);
  });
  it('transactionCount = 0 sans dépôt initial', async () => {
    const acc = await creerCompte('ZeroTx');
    expect(acc.transactionCount).toBe(0);
  });
});

describe('UNITAIRES — findAccount (via GET /:id)', () => {
  it('trouve un compte existant par id', async () => {
    const acc = await creerCompte('Findable');
    const res = await request(app).get(`/api/accounts/${acc.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(acc.id);
  });
  it('retourne 404 pour un id inexistant', async () => {
    const res = await request(app).get('/api/accounts/00000000-0000-0000-0000-000000000000');
    expect(res.status).toBe(404);
  });
});

// ═══════════════════════════════════════════════════════════════
// BLOC 2 — INTÉGRATION
// ═══════════════════════════════════════════════════════════════

describe('INTÉGRATION — POST /api/accounts', () => {
  it('crée un compte courant sans dépôt → 201', async () => {
    const res = await request(app).post('/api/accounts').send({ owner: 'Jean Dupont', type: 'courant' });
    expect(res.status).toBe(201);
    expect(res.body.account).toMatchObject({ owner: 'Jean Dupont', type: 'courant', balance: 0, currency: 'XAF' });
    expect(res.body.account).toHaveProperty('id');
  });
  it('crée un compte épargne avec dépôt → 201', async () => {
    const res = await request(app).post('/api/accounts').send({ owner: 'Marie', type: 'epargne', initialDeposit: 50000 });
    expect(res.status).toBe(201);
    expect(res.body.account.balance).toBe(50000);
    expect(res.body.account.transactionCount).toBe(1);
  });
  it('type courant par défaut', async () => {
    const res = await request(app).post('/api/accounts').send({ owner: 'Default' });
    expect(res.status).toBe(201);
    expect(res.body.account.type).toBe('courant');
  });
  it('rejette owner absent → 400', async () => {
    const res = await request(app).post('/api/accounts').send({ type: 'courant' });
    expect(res.status).toBe(400);
  });
  it('rejette owner vide → 400', async () => {
    const res = await request(app).post('/api/accounts').send({ owner: '   ' });
    expect(res.status).toBe(400);
  });
  it('rejette type invalide → 400', async () => {
    const res = await request(app).post('/api/accounts').send({ owner: 'Test', type: 'hypotheque' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalide/i);
  });
  it('rejette dépôt négatif → 400', async () => {
    const res = await request(app).post('/api/accounts').send({ owner: 'Test', initialDeposit: -500 });
    expect(res.status).toBe(400);
  });
});

describe('INTÉGRATION — GET /api/accounts', () => {
  it('retourne liste + total → 200', async () => {
    const res = await request(app).get('/api/accounts');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('total');
    expect(Array.isArray(res.body.accounts)).toBe(true);
  });
  it('filtre par type=epargne', async () => {
    await creerCompte('EpargneF', 'epargne');
    const res = await request(app).get('/api/accounts?type=epargne');
    expect(res.status).toBe(200);
    res.body.accounts.forEach(a => expect(a.type).toBe('epargne'));
  });
  it('filtre par owner partiel', async () => {
    await creerCompte('Recherche Partielle');
    const res = await request(app).get('/api/accounts?owner=rEcHerChe');
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThanOrEqual(1);
  });
});

describe('INTÉGRATION — GET /api/accounts/:id', () => {
  it('retourne le détail → 200', async () => {
    const acc = await creerCompte('Détail');
    const res = await request(app).get(`/api/accounts/${acc.id}`);
    expect(res.status).toBe(200);
    expect(res.body.owner).toBe('Détail');
  });
  it('retourne 404 pour id inconnu', async () => {
    const res = await request(app).get('/api/accounts/id-inexistant');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/introuvable/i);
  });
});

describe('INTÉGRATION — POST /api/accounts/:id/deposit', () => {
  it('crédite le compte → 200', async () => {
    const acc = await creerCompte('Déposant', 'courant', 10000);
    const res = await request(app).post(`/api/accounts/${acc.id}/deposit`).send({ amount: 25000 });
    expect(res.status).toBe(200);
    expect(res.body.newBalance).toBe(35000);
    expect(res.body.transaction.type).toBe('depot');
  });
  it('solde persisté en base', async () => {
    const acc = await creerCompte('PersistDep');
    await request(app).post(`/api/accounts/${acc.id}/deposit`).send({ amount: 15000 });
    const after = await request(app).get(`/api/accounts/${acc.id}`);
    expect(after.body.balance).toBe(15000);
  });
  it('rejette compte inexistant → 404', async () => {
    const res = await request(app).post('/api/accounts/fake/deposit').send({ amount: 1000 });
    expect(res.status).toBe(404);
  });
  it('rejette montant = 0 → 400', async () => {
    const acc = await creerCompte('DepZero');
    const res = await request(app).post(`/api/accounts/${acc.id}/deposit`).send({ amount: 0 });
    expect(res.status).toBe(400);
  });
  it('rejette montant négatif → 400', async () => {
    const acc = await creerCompte('DepNeg');
    const res = await request(app).post(`/api/accounts/${acc.id}/deposit`).send({ amount: -100 });
    expect(res.status).toBe(400);
  });
  it('rejette montant non numérique → 400', async () => {
    const acc = await creerCompte('DepNaN');
    const res = await request(app).post(`/api/accounts/${acc.id}/deposit`).send({ amount: 'abc' });
    expect(res.status).toBe(400);
  });
});

describe('INTÉGRATION — POST /api/accounts/:id/withdraw', () => {
  it('débite le compte → 200', async () => {
    const acc = await creerCompte('Retraitant', 'courant', 50000);
    const res = await request(app).post(`/api/accounts/${acc.id}/withdraw`).send({ amount: 20000 });
    expect(res.status).toBe(200);
    expect(res.body.newBalance).toBe(30000);
    expect(res.body.transaction.type).toBe('retrait');
  });
  it('solde persisté en base', async () => {
    const acc = await creerCompte('PersistWdr', 'courant', 40000);
    await request(app).post(`/api/accounts/${acc.id}/withdraw`).send({ amount: 10000 });
    const after = await request(app).get(`/api/accounts/${acc.id}`);
    expect(after.body.balance).toBe(30000);
  });
  it('rejette solde insuffisant → 400', async () => {
    const acc = await creerCompte('Pauvre', 'courant', 1000);
    const res = await request(app).post(`/api/accounts/${acc.id}/withdraw`).send({ amount: 5000 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/insuffisant/i);
    expect(res.body).toHaveProperty('currentBalance', 1000);
  });
  it('rejette compte inexistant → 404', async () => {
    const res = await request(app).post('/api/accounts/fake/withdraw').send({ amount: 1000 });
    expect(res.status).toBe(404);
  });
  it('rejette montant = 0 → 400', async () => {
    const acc = await creerCompte('WdrZero', 'courant', 5000);
    const res = await request(app).post(`/api/accounts/${acc.id}/withdraw`).send({ amount: 0 });
    expect(res.status).toBe(400);
  });
  it('autorise retrait égal au solde (limite)', async () => {
    const acc = await creerCompte('Limite', 'courant', 10000);
    const res = await request(app).post(`/api/accounts/${acc.id}/withdraw`).send({ amount: 10000 });
    expect(res.status).toBe(200);
    expect(res.body.newBalance).toBe(0);
  });
});

describe('INTÉGRATION — GET /api/accounts/:id/transactions', () => {
  it('retourne historique ordre DESC → 200', async () => {
    const acc = await creerCompte('Histo', 'courant', 30000);
    await request(app).post(`/api/accounts/${acc.id}/deposit`).send({ amount: 5000 });
    await request(app).post(`/api/accounts/${acc.id}/withdraw`).send({ amount: 2000 });
    const res = await request(app).get(`/api/accounts/${acc.id}/transactions`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.transactions[0].type).toBe('retrait');
  });
  it('filtre par type=depot', async () => {
    const acc = await creerCompte('FiltDep', 'courant', 10000);
    await request(app).post(`/api/accounts/${acc.id}/withdraw`).send({ amount: 2000 });
    const res = await request(app).get(`/api/accounts/${acc.id}/transactions?type=depot`);
    expect(res.status).toBe(200);
    res.body.transactions.forEach(t => expect(t.type).toBe('depot'));
  });
  it('filtre par type=retrait', async () => {
    const acc = await creerCompte('FiltWdr', 'courant', 20000);
    await request(app).post(`/api/accounts/${acc.id}/withdraw`).send({ amount: 5000 });
    const res = await request(app).get(`/api/accounts/${acc.id}/transactions?type=retrait`);
    expect(res.status).toBe(200);
    res.body.transactions.forEach(t => expect(t.type).toBe('retrait'));
  });
  it('retourne 404 compte inexistant', async () => {
    const res = await request(app).get('/api/accounts/fake/transactions');
    expect(res.status).toBe(404);
  });
  it('expose accountNumber et owner', async () => {
    const acc = await creerCompte('OwnerChk');
    const res = await request(app).get(`/api/accounts/${acc.id}/transactions`);
    expect(res.body).toHaveProperty('accountNumber');
    expect(res.body).toHaveProperty('owner', 'OwnerChk');
  });
});

describe('INTÉGRATION — Scénario bout en bout', () => {
  it('crée → dépose → retire → vérifie historique', async () => {
    const create = await request(app)
      .post('/api/accounts')
      .send({ owner: 'Bout en Bout', type: 'epargne', initialDeposit: 100000 });
    const id = create.body.account.id;

    const dep = await request(app).post(`/api/accounts/${id}/deposit`).send({ amount: 50000 });
    expect(dep.body.newBalance).toBe(150000);

    const wdr = await request(app).post(`/api/accounts/${id}/withdraw`).send({ amount: 30000 });
    expect(wdr.body.newBalance).toBe(120000);

    const detail = await request(app).get(`/api/accounts/${id}`);
    expect(detail.body.balance).toBe(120000);
    expect(detail.body.transactionCount).toBe(3);

    const hist = await request(app).get(`/api/accounts/${id}/transactions`);
    expect(hist.body.total).toBe(3);
    expect(hist.body.transactions[0].type).toBe('retrait');
  });
});
