# @rublex/payments

Node.js SDK for the [Rublex Payment Gateway](https://panel.pay.rublex.io) — accept crypto and fiat payments through a single, terminal-scoped API.

Wraps every endpoint of the Rublex Merchant API with a thin client, plus a fluent invoice builder. Zero runtime dependencies (uses the built-in global `fetch`).

## Requirements

- Node.js **18+**

## Installation

```bash
npm install @rublex/payments
# or
pnpm add @rublex/payments
# or
yarn add @rublex/payments
```

## Configuration

The SDK needs your **terminal token** (a 60-char secret from *Stores → Terminals* in the merchant panel). Pass it explicitly or via environment variables.

```env
RUBLEX_PAYMENTS_API_KEY=<your-60-char-terminal-token>
RUBLEX_PAYMENTS_CALLBACK_URL=https://your-site.com/rublex/callback
# Override only if Rublex tells you to:
# RUBLEX_PAYMENTS_URL=https://api.pay.rublex.io/terminals/v1/
```

```js
const { RublexPayments } = require('@rublex/payments');

// Explicit
const rublex = new RublexPayments({
  apiKey: process.env.RUBLEX_PAYMENTS_API_KEY,
  callbackUrl: 'https://your-site.com/rublex/callback',
});

// Or pick up everything from the environment
const rublex = RublexPayments.fromEnv();
```

> **Treat the terminal token like a password.** Keep it server-side only — never ship it to a browser or mobile app.

## Invoice creation

> **Crypto pre-flight is mandatory.** Before creating a crypto invoice you MUST call `getSupportedCurrencies()` and use one of the returned `id` values as `currency_id`. The terminal rejects IDs it has not approved with HTTP `422`. Do not hard-code IDs.

Two equivalent styles — pick whichever fits your code.

### Fluent builder

```js
// 1) Look up which currencies this terminal supports.
const supported = await rublex.getSupportedCurrencies();
const currencyId = supported.data[0].id;

// 2) Crypto · merchant-fixed coin
const invoice = await rublex.crypto()
  .amount(0.5)
  .pick(currencyId)                                       // from /currencies/supported
  .callback('https://your-site.com/rublex/callback')
  .returnTo('https://your-site.com/checkout/return')      // success + failure
  .createInvoice();

// Fiat · direct gateway
const fiat = await rublex.fiat()
  .amount(19.99)
  .pick(4)                                                // gateway_id from /fiat/gateways
  .lockRate()                                             // fixed FX rate
  .success('https://your-site.com/checkout/success')
  .failed('https://your-site.com/checkout/cancelled')
  .customer({ email: 'buyer@example.com', firstName: 'Ada' })
  .createInvoice();

// Fiat · gateway selection (payer picks the gateway on the hosted page)
const fiatPick = await rublex.fiat()
  .amount(19.99)
  .byPayer()
  .lockRate(false)
  .returnTo('https://your-site.com/checkout/return')
  .createInvoice();
```

### Direct methods

```js
const { data: supported } = await rublex.getSupportedCurrencies();

await rublex.createCryptoInvoice({
  amount: 0.5,
  currency_id: supported[0].id,
  success_url: 'https://your-site.com/checkout/return',
  failed_url:  'https://your-site.com/checkout/return',
});

await rublex.createFiatInvoice({
  amount: 19.99,
  gateway_id: 4,
  success_url: 'https://your-site.com/checkout/return',
  failed_url:  'https://your-site.com/checkout/return',
});

await rublex.createFiatInvoice({
  amount: 19.99,
  success_url: 'https://your-site.com/checkout/return',
  failed_url:  'https://your-site.com/checkout/return',
}, true);                                                 // gateway selection
```

Redirect the customer to `response.data.invoice_url` to complete payment.

> **`success_url` / `failed_url` are UX, not proof of payment.** Always reconcile against the webhook or `getCryptoInvoice()` / `getFiatInvoice()`.

## Endpoint reference

| Group | Method | Endpoint |
|---|---|---|
| Terminal | `getInformation()` | `GET /info` |
| Catalog | `getCurrencies(page?, perPage?)` | `GET /currencies` |
| Catalog | `getSupportedCurrencies(page?, perPage?)` | `GET /currencies/supported` |
| Catalog | `getFiatGateways()` | `GET /fiat/gateways` |
| Catalog | `getFiatCurrencies()` | `GET /fiat/currencies` |
| Crypto | `createCryptoInvoice(data)` | `POST /pay-request` |
| Crypto | `getCryptoInvoice(invoiceNumber)` | `GET /invoices` |
| Crypto | `listCryptoInvoices(params?)` | `GET /invoices` |
| Crypto | `listPayRequests(params?)` | `GET /pay-requests` |
| Fiat | `createFiatInvoice(data, payerChoice?)` | `POST /fiat/pay-request-direct` or `/fiat/pay-request-selection` |
| Fiat | `getFiatInvoice(invoiceNumber)` | `GET /fiat/invoices` |
| Fiat | `listFiatInvoices(params?)` | `GET /fiat/invoices` |
| Payer | `listFiatInvoiceGateways(invoiceNumber)` | `GET /fiat/invoices/{n}/gateways` |
| Payer | `selectFiatGateway(invoiceNumber, data)` | `POST /fiat/invoices/{n}/select-gateway` |

Every method resolves with the gateway's shared envelope:

```js
{ status: 'SUCCESS' | 'ERROR', message: string, data: { /* payload */ } }
```

## Webhooks

Set a `callback_url` (per-invoice or globally via `callbackUrl`). On status change Rublex `POST`s JSON to it:

```json
{ "invoice_number": "BpXo8T60vIN9D7NCcs66rOnZVipBLUah", "status": "PAID", "amount": "0.50000000", "paid_amount": "0.50000000", "currency": "USDT (TRC20)" }
```

Required behaviour:

1. Respond `200 OK` within 10 seconds.
2. Treat the callback as **untrusted** — re-fetch the invoice via `getCryptoInvoice` / `getFiatInvoice` before marking the order paid.
3. Be **idempotent** — the same callback may be retried.

## Errors

- `RublexConfigError` — missing API key / bad configuration.
- `RublexRequestError` — network failure or non-JSON response (has `.status`, `.body`).

HTTP-level errors (4xx/5xx) are **not** thrown — the parsed envelope is returned so you can inspect `status === 'ERROR'` and the `message`.

## License

MIT © Rublex Team. See [LICENSE.md](LICENSE.md).
