const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Banking Transaction API',
    version: '1.0.0',
    description: 'API REST pour la gestion de comptes bancaires — dépôts, retraits, historique des transactions.',
  },
  servers: [
    { url: 'https://banking-api-5bui.onrender.com', description: 'Production (Render)' },
    { url: 'http://localhost:3000', description: 'Local' },
  ],
  tags: [
    { name: 'Comptes', description: 'Création et gestion des comptes' },
    { name: 'Transactions', description: 'Dépôts, retraits et historique' },
  ],
  components: {
    schemas: {
      CreateAccountInput: {
        type: 'object',
        required: ['owner'],
        properties: {
          owner: { type: 'string', example: 'Jean Dupont' },
          type: { type: 'string', enum: ['courant', 'epargne'], default: 'courant' },
          initialDeposit: { type: 'number', minimum: 0, example: 50000 },
        },
      },
      Account: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' },
          accountNumber: { type: 'string', example: 'BK12345678' },
          owner: { type: 'string', example: 'Jean Dupont' },
          type: { type: 'string', enum: ['courant', 'epargne'] },
          balance: { type: 'number', example: 75000 },
          currency: { type: 'string', example: 'XAF' },
          createdAt: { type: 'string', format: 'date-time' },
          transactionCount: { type: 'integer', example: 3 },
        },
      },
      TransactionInput: {
        type: 'object',
        required: ['amount'],
        properties: {
          amount: { type: 'number', minimum: 1, example: 25000 },
          description: { type: 'string', example: 'Virement salaire' },
        },
      },
      Transaction: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: { type: 'string', enum: ['depot', 'retrait'] },
          amount: { type: 'number', example: 25000 },
          balanceAfter: { type: 'number', example: 75000 },
          description: { type: 'string', example: 'Virement salaire' },
          date: { type: 'string', format: 'date-time' },
        },
      },
      Error: {
        type: 'object',
        properties: { error: { type: 'string', example: 'Compte introuvable.' } },
      },
    },
  },
  paths: {
    '/api/accounts': {
      post: {
        summary: 'Créer un compte bancaire',
        tags: ['Comptes'],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateAccountInput' } } },
        },
        responses: {
          201: { description: 'Compte créé avec succès', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, account: { $ref: '#/components/schemas/Account' } } } } } },
          400: { description: 'Données invalides', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
      get: {
        summary: 'Liste de tous les comptes',
        tags: ['Comptes'],
        parameters: [
          { in: 'query', name: 'type', schema: { type: 'string', enum: ['courant', 'epargne'] }, description: 'Filtrer par type' },
          { in: 'query', name: 'owner', schema: { type: 'string' }, description: 'Filtrer par nom (partiel)' },
        ],
        responses: {
          200: { description: 'Liste des comptes', content: { 'application/json': { schema: { type: 'object', properties: { total: { type: 'integer' }, accounts: { type: 'array', items: { $ref: '#/components/schemas/Account' } } } } } } },
        },
      },
    },
    '/api/accounts/{id}': {
      get: {
        summary: "Détails d'un compte",
        tags: ['Comptes'],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' }, description: 'UUID du compte' }],
        responses: {
          200: { description: 'Détails du compte', content: { 'application/json': { schema: { $ref: '#/components/schemas/Account' } } } },
          404: { description: 'Compte introuvable', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
    },
    '/api/accounts/{id}/deposit': {
      post: {
        summary: 'Effectuer un dépôt',
        tags: ['Transactions'],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/TransactionInput' } } },
        },
        responses: {
          200: { description: 'Dépôt effectué', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, transaction: { $ref: '#/components/schemas/Transaction' }, newBalance: { type: 'number' }, currency: { type: 'string' } } } } } },
          400: { description: 'Montant invalide' },
          404: { description: 'Compte introuvable' },
        },
      },
    },
    '/api/accounts/{id}/withdraw': {
      post: {
        summary: 'Effectuer un retrait',
        tags: ['Transactions'],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/TransactionInput' } } },
        },
        responses: {
          200: { description: 'Retrait effectué' },
          400: { description: 'Solde insuffisant ou montant invalide' },
          404: { description: 'Compte introuvable' },
        },
      },
    },
    '/api/accounts/{id}/transactions': {
      get: {
        summary: 'Historique des transactions',
        tags: ['Transactions'],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string' } },
          { in: 'query', name: 'type', schema: { type: 'string', enum: ['depot', 'retrait'] } },
        ],
        responses: {
          200: { description: 'Historique des transactions' },
          404: { description: 'Compte introuvable' },
        },
      },
    },
  },
};

module.exports = swaggerSpec;
