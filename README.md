# 🏦 Banking Transaction API

API REST pour un système de transaction bancaire — création de comptes, dépôts, retraits et historique des transactions.

## 🚀 Stack

- **Runtime** : Node.js 18+
- **Framework** : Express.js
- **Hébergement** : Render (free tier)
- **Stockage** : En mémoire (in-memory) — à remplacer par PostgreSQL en production

---

## 📦 Installation locale

```bash
git clone <votre-repo>
cd banking-api
npm install
npm run dev   # développement avec rechargement auto
# ou
npm start     # production
```

L'API écoute sur `http://localhost:3000`

---

## ☁️ Déploiement sur Render

### Étape 1 — Créer un repo GitHub

```bash
git init
git add .
git commit -m "feat: initial banking API"
git remote add origin https://github.com/VOTRE_USER/banking-api.git
git push -u origin main
```

### Étape 2 — Déployer sur Render

1. Allez sur **https://render.com** et connectez-vous (ou créez un compte)
2. Cliquez **"New +"** → **"Web Service"**
3. Connectez votre repo GitHub
4. Render détecte automatiquement `render.yaml` — vérifiez les paramètres :
   - **Name** : `banking-transaction-api`
   - **Build Command** : `npm install`
   - **Start Command** : `npm start`
   - **Plan** : Free
5. Cliquez **"Create Web Service"**
6. Attendez ~2 minutes → votre API est live sur `https://banking-transaction-api.onrender.com`

> ⚠️ Sur le plan gratuit de Render, le service se met en veille après 15 min d'inactivité. Le premier appel peut prendre 30-60 secondes.

---

## 📋 Endpoints

### `GET /`
Health check — liste tous les endpoints disponibles.

---

### `POST /api/accounts` — Créer un compte

**Body JSON :**
```json
{
  "owner": "Jean Dupont",
  "type": "courant",        // "courant" ou "epargne"
  "initialDeposit": 50000   // optionnel, en XAF
}
```

**Réponse 201 :**
```json
{
  "message": "Compte créé avec succès.",
  "account": {
    "id": "uuid-...",
    "accountNumber": "BK12345678",
    "owner": "Jean Dupont",
    "type": "courant",
    "balance": 50000,
    "currency": "XAF",
    "createdAt": "2024-01-15T10:00:00.000Z",
    "transactionCount": 1
  }
}
```

---

### `GET /api/accounts` — Liste des comptes

**Query params optionnels :**
- `?type=courant` — filtrer par type
- `?owner=Jean` — filtrer par nom (partiel, insensible à la casse)

**Réponse 200 :**
```json
{
  "total": 2,
  "accounts": [ ... ]
}
```

---

### `GET /api/accounts/:id` — Détails d'un compte

**Réponse 200 :** détails du compte sans l'historique complet.

---

### `POST /api/accounts/:id/deposit` — Dépôt

**Body JSON :**
```json
{
  "amount": 25000,
  "description": "Virement salaire"
}
```

**Réponse 200 :**
```json
{
  "message": "Dépôt effectué avec succès.",
  "transaction": {
    "id": "uuid-...",
    "type": "depot",
    "amount": 25000,
    "balanceAfter": 75000,
    "description": "Virement salaire",
    "date": "2024-01-15T11:00:00.000Z"
  },
  "newBalance": 75000,
  "currency": "XAF"
}
```

---

### `POST /api/accounts/:id/withdraw` — Retrait

**Body JSON :**
```json
{
  "amount": 10000,
  "description": "Retrait guichet"
}
```

**Erreur solde insuffisant (400) :**
```json
{
  "error": "Solde insuffisant.",
  "currentBalance": 5000,
  "requested": 10000,
  "currency": "XAF"
}
```

---

### `GET /api/accounts/:id/transactions` — Historique

**Query params :**
- `?type=depot` — uniquement les dépôts
- `?type=retrait` — uniquement les retraits

**Réponse 200 :**
```json
{
  "accountId": "uuid-...",
  "accountNumber": "BK12345678",
  "owner": "Jean Dupont",
  "total": 3,
  "transactions": [ ... ]   // du plus récent au plus ancien
}
```

---

## 🔧 Codes d'erreur

| Code | Signification |
|------|--------------|
| 400  | Données invalides (montant négatif, champ manquant, solde insuffisant) |
| 404  | Compte introuvable |
| 500  | Erreur serveur interne |

---

## 🗺️ Roadmap (prochaines étapes)

- [ ] Persistance avec PostgreSQL (via Render Managed DB)
- [ ] Authentification JWT
- [ ] Transferts entre comptes
- [ ] Cahier des charges complet (spécifications fonctionnelles & non-fonctionnelles)
