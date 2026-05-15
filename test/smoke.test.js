'use strict';

const test = require('node:test');
const assert = require('node:assert');

const {
  RublexPayments,
  InvoiceBuilder,
  RublexConfigError,
} = require('../src');

test('throws when API key is missing', () => {
  assert.throws(() => new RublexPayments({}), RublexConfigError);
});

test('builds a crypto invoice payload', () => {
  const client = new RublexPayments({ apiKey: 'x'.repeat(60) });
  const builder = client.crypto().amount(0.5).pick(3);
  assert.ok(builder instanceof InvoiceBuilder);
  assert.strictEqual(builder._data.amount, 0.5);
  assert.strictEqual(builder._data.currency_id, 3);
  assert.strictEqual(builder._payerChoice, false);
});

test('byPayer() flags the fiat gateway-selection flow', () => {
  const client = new RublexPayments({ apiKey: 'x'.repeat(60) });
  const builder = client.fiat().amount(50).byPayer();
  assert.strictEqual(builder._payerChoice, true);
});

test('returnTo() sets both success_url and failed_url', () => {
  const client = new RublexPayments({ apiKey: 'x'.repeat(60) });
  const builder = client
    .crypto()
    .amount(0.5)
    .pick(3)
    .returnTo('https://example.com/return');
  assert.strictEqual(builder._data.success_url, 'https://example.com/return');
  assert.strictEqual(builder._data.failed_url, 'https://example.com/return');
});

test('fiat builder defaults fixed_rate to true', () => {
  const client = new RublexPayments({ apiKey: 'x'.repeat(60) });
  const builder = client.fiat().amount(19.99).pick(4);
  assert.strictEqual(builder._data.fixed_rate, true);
  assert.strictEqual(builder._data.gateway_id, 4);
});

test('customer() maps camelCase to snake_case fields', () => {
  const client = new RublexPayments({ apiKey: 'x'.repeat(60) });
  const builder = client
    .fiat()
    .amount(1)
    .customer({ email: 'a@b.com', firstName: 'Ada', lastName: 'L', mobile: '+1' });
  assert.strictEqual(builder._data.customer_email, 'a@b.com');
  assert.strictEqual(builder._data.customer_first_name, 'Ada');
  assert.strictEqual(builder._data.customer_last_name, 'L');
  assert.strictEqual(builder._data.customer_mobile, '+1');
});

test('baseUrl normalises trailing slashes', () => {
  const client = new RublexPayments({
    apiKey: 'x'.repeat(60),
    baseUrl: 'https://api.pay.rublex.io/terminals/v1///',
  });
  assert.strictEqual(client.baseUrl, 'https://api.pay.rublex.io/terminals/v1/');
});
