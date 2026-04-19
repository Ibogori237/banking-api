const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: '🏦 Banking Transaction API',
      version: '1.0.0',
      description: `
## Système de Transaction Bancaire

API REST permettant la gestion de comptes bancaires avec dépôts, retraits et historique des transactions.

### Fonctionnalités
- ✅ Créer des comptes (courant ou épargne)
- ✅ Lister et filtrer les comptes
- ✅ Effectuer des dépôts
- ✅ Effectuer des retraits (avec vérification du solde)
- ✅ Consulter l'historique des transactions

### Devise
Toutes les opérations sont en **XAF (Franc CFA)**.
      `,
      contact: {
        name: 'Banking System Support',
        email: 'support@banking-api.cm'
      },
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Serveur local (développement)',
      },
      {
        url: 'https://banking-transaction-api.onrender.com',
        description: 'Serveur de production (Render)',
      },
    ],
    tags: [
      { name: 'Général', description: 'Health check et informations générales' },
      { name: 'Comptes', description: 'Création et gestion des comptes bancaires' },
      { name: 'Transactions', description: 'Dépôts, retraits et historique' },
    ],
    components: {
      schemas: {
        CreateAccountInput: {
          type: 'object',
          required: ['owner'],
          properties: {
            owner: {
              type: 'string',
              description: 'Nom complet du propriétaire du compte',
              example: 'Jean Dupont',
            },
            type: {
              type: 'string',
              enum: ['courant', 'epargne'],
              default: 'courant',
              description: 'Type de compte bancaire',
            },
            initialDeposit: {
              type: 'number',
              minimum: 0,
              description: 'Montant du dépôt initial en XAF (optionnel)',
              example: 50000,
            },
          },
        },
        Account: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' },
            accountNumber: { type: 'string', example: 'BK12345678' },
            owner: { type: 'string', example: 'Jean Dupont' },
            type: { type: 'string', enum: ['courant', 'epargne'] },
            balance: { type: 'number', example: 75000 },
            currency: { type: 'string', example: 'XAF' },
            createdAt: { type: 'string', format: 'date-time' },
            transactionCount: { type: 'integer', example: 3 },
          },
        },
        AccountResponse: {
          type: 'object',
          properties: {
            message: { type: 'string', example: 'Compte créé avec succès.' },
            account: { '$ref': '#/components/schemas/Account' },
          },
        },
        TransactionInput: {
          type: 'object',
          required: ['amount'],
          properties: {
            amount: {
              type: 'number',
              minimum: 1,
              description: 'Montant de la transaction en XAF',
              example: 25000,
            },
            description: {
              type: 'string',
              description: 'Description de la transaction (optionnelle)',
              example: 'Virement salaire',
            },
          },
        },
        Transaction: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            type: { type: 'string', enum: ['depot', 'retrait'] },
            amount: { type: 'number', example: 25000 },
            balanceAfter: { type: 'number', example: 75000 },
            description: { type: 'string', example: 'Virement salaire' },
            date: { type: 'string', format: 'date-time' },
          },
        },
        TransactionResponse: {
          type: 'object',
          properties: {
            message: { type: 'string', example: 'Dépôt effectué avec succès.' },
            transaction: { '$ref': '#/components/schemas/Transaction' },
            newBalance: { type: 'number', example: 75000 },
            currency: { type: 'string', example: 'XAF' },
          },
        },
        TransactionHistory: {
          type: 'object',
          properties: {
            accountId: { type: 'string', format: 'uuid' },
            accountNumber: { type: 'string', example: 'BK12345678' },
            owner: { type: 'string', example: 'Jean Dupont' },
            total: { type: 'integer', example: 3 },
            transactions: {
              type: 'array',
              items: { '$ref': '#/components/schemas/Transaction' },
            },
          },
        },
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string', example: 'Compte introuvable.' },
          },
        },
      },
    },
    paths: {
      '/': {
        get: {
          summary: 'Health check',
          tags: ['Général'],
          responses: { '200': { description: 'API opérationnelle' } },
        },
      },
      '/api/accounts': {
        post: {
          summary: 'Créer un nouveau compte bancaire',
          tags: ['Comptes'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { '$ref': '#/components/schemas/CreateAccountInput' },
              },
            },
          },
          responses: {
            '201': { description: 'Compte créé', content: { 'application/json': { schema: { '$ref': '#/components/schemas/AccountResponse' } } } },
            '400': { description: 'Données invalides', content: { 'application/json': { schema: { '$ref': '#/components/schemas/Error' } } } },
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
            '200': {
              description: 'Liste des comptes',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      total: { type: 'integer' },
                      accounts: { type: 'array', items: { '$ref': '#/components/schemas/Account' } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/api/accounts/{id}': {
        get: {
          summary: 'Détails d\'un compte',
          tags: ['Comptes'],
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' }, description: 'UUID du compte' }],
          responses: {
            '200': { description: 'Détails du compte', content: { 'application/json': { schema: { '$ref': '#/components/schemas/Account' } } } },
            '404': { description: 'Compte introuvable', content: { 'application/json': { schema: { '$ref': '#/components/schemas/Error' } } } },
          },
        },
      },
      '/api/accounts/{id}/deposit': {
        post: {
          summary: 'Effectuer un dépôt',
          tags: ['Transactions'],
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' }, description: 'UUID du compte' }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { '$ref': '#/components/schemas/TransactionInput' } } },
          },
          responses: {
            '200': { description: 'Dépôt effectué', content: { 'application/json': { schema: { '$ref': '#/components/schemas/TransactionResponse' } } } },
            '400': { description: 'Montant invalide' },
            '404': { description: 'Compte introuvable' },
          },
        },
      },
      '/api/accounts/{id}/withdraw': {
        post: {
          summary: 'Effectuer un retrait',
          tags: ['Transactions'],
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' }, description: 'UUID du compte' }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { '$ref': '#/components/schemas/TransactionInput' } } },
          },
          responses: {
            '200': { description: 'Retrait effectué', content: { 'application/json': { schema: { '$ref': '#/components/schemas/TransactionResponse' } } } },
            '400': { description: 'Solde insuffisant ou montant invalide' },
            '404': { description: 'Compte introuvable' },
          },
        },
      },
      '/api/accounts/{id}/transactions': {
        get: {
          summary: 'Historique des transactions',
          tags: ['Transactions'],
          parameters: [
            { in: 'path', name: 'id', required: true, schema: { type: 'string' }, description: 'UUID du compte' },
            { in: 'query', name: 'type', schema: { type: 'string', enum: ['depot', 'retrait'] }, description: 'Filtrer par type' },
          ],
          responses: {
            '200': { description: 'Historique', content: { 'application/json': { schema: { '$ref': '#/components/schemas/TransactionHistory' } } } },
            '404': { description: 'Compte introuvable' },
          },
        },
      },
    },
  },
  apis: [],
};

module.exports = swaggerJsdoc(options);
