'use strict';

/*
 * This file is part of the Node.js Rublex Payments SDK.
 *
 * (c) Rublex Team <payments@rublex.io>
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 */

const { InvoiceBuilder } = require('./invoice-builder');
const { RublexConfigError, RublexRequestError } = require('./errors');

const DEFAULT_BASE_URL = 'https://api.pay.rublex.io/terminals/v1/';

/**
 * Node.js client for the Rublex Payment Gateway Merchant API.
 *
 * Every method resolves with the gateway's shared response envelope:
 *   { status: 'SUCCESS' | 'ERROR', message: string, data: any }
 *
 * HTTP-level errors (4xx/5xx) are NOT thrown — the parsed envelope is returned
 * so you can inspect `status` yourself. Network failures and non-JSON responses
 * throw RublexRequestError.
 *
 * Requires Node.js >= 18 (uses the built-in global `fetch`).
 */
class RublexPayments {
  /**
   * @param {object}  options
   * @param {string}  options.apiKey        60-char terminal token.
   * @param {string} [options.baseUrl]      API base URL (including /terminals/v1).
   * @param {string} [options.callbackUrl]  Default callback URL applied to invoices.
   * @param {number} [options.timeout]      Per-request timeout in ms (default 30000).
   */
  constructor({ apiKey, baseUrl, callbackUrl, timeout } = {}) {
    if (!apiKey) {
      throw new RublexConfigError('Rublex API key (terminal token) is not set.');
    }

    this.apiKey = apiKey;
    this.baseUrl = (baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '') + '/';
    this.callbackUrl = callbackUrl || null;
    this.timeout = timeout || 30000;
  }

  /**
   * Build a client from environment variables:
   *   RUBLEX_PAYMENTS_API_KEY, RUBLEX_PAYMENTS_URL, RUBLEX_PAYMENTS_CALLBACK_URL
   */
  static fromEnv(env = process.env) {
    return new RublexPayments({
      apiKey: env.RUBLEX_PAYMENTS_API_KEY,
      baseUrl: env.RUBLEX_PAYMENTS_URL,
      callbackUrl: env.RUBLEX_PAYMENTS_CALLBACK_URL,
    });
  }

  // ---------------------------------------------------------------------
  // Invoice creation
  // ---------------------------------------------------------------------

  /** Start a fluent crypto invoice: client.crypto().amount(0.5).pick(3)... */
  crypto() {
    return new InvoiceBuilder(this, InvoiceBuilder.TYPE_CRYPTO);
  }

  /** Start a fluent fiat invoice: client.fiat().amount(19.99).pick(4)... */
  fiat() {
    return new InvoiceBuilder(this, InvoiceBuilder.TYPE_FIAT);
  }

  /**
   * Crypto invoice → POST /pay-request (merchant locks the coin).
   *
   * The `currency_id` MUST come from a prior call to `getSupportedCurrencies()`.
   * The terminal rejects any id it has not enabled with HTTP 422.
   *
   * The `payerChoice` flag is kept for backwards compatibility and is silently
   * ignored: the merchant-fixed flow is the only crypto flow exposed today.
   *
   * @param {{
   *   amount: number,
   *   currency_id: number,
   *   callback_url?: string,
   *   success_url?: string,
   *   failed_url?: string,
   * }} data
   */
  createCryptoInvoice(data, payerChoice = false) {
    const payload = { callback_url: this.callbackUrl, ...data };

    return this._request('pay-request', 'POST', payload);
  }

  /**
   * Fiat invoice.
   *   payerChoice = false → POST /fiat/pay-request-direct     (merchant locks gateway)
   *   payerChoice = true  → POST /fiat/pay-request-selection  (payer picks gateway)
   *
   * @param {{
   *   amount: number,
   *   gateway_id?: number,
   *   callback_url?: string,
   *   success_url?: string,
   *   failed_url?: string,
   *   fixed_rate?: boolean,
   *   customer_email?: string,
   * }} data
   */
  createFiatInvoice(data, payerChoice = false) {
    const payload = {
      callback_url: this.callbackUrl,
      ...data,
      invoice_type: payerChoice ? 'gateway_selection' : 'direct_gateway',
    };
    const endpoint = payerChoice
      ? 'fiat/pay-request-selection'
      : 'fiat/pay-request-direct';

    return this._request(endpoint, 'POST', payload);
  }

  // ---------------------------------------------------------------------
  // Terminal & catalog (read-only)
  // ---------------------------------------------------------------------

  /** GET /terminals/v1/info */
  getInformation() {
    return this._request('info', 'GET');
  }

  /** GET /terminals/v1/currencies */
  getCurrencies(page = null, perPage = null) {
    return this._request('currencies', 'GET', { page, per_page: perPage });
  }

  /** GET /terminals/v1/currencies/supported */
  getSupportedCurrencies(page = null, perPage = null) {
    return this._request('currencies/supported', 'GET', { page, per_page: perPage });
  }

  /** GET /terminals/v1/fiat/gateways */
  getFiatGateways() {
    return this._request('fiat/gateways', 'GET');
  }

  /** GET /terminals/v1/fiat/currencies */
  getFiatCurrencies() {
    return this._request('fiat/currencies', 'GET');
  }

  // ---------------------------------------------------------------------
  // Invoice lookup (read-only)
  // ---------------------------------------------------------------------

  /** GET /terminals/v1/invoices?invoice_number=... */
  getCryptoInvoice(invoiceNumber) {
    return this._request('invoices', 'GET', { invoice_number: invoiceNumber });
  }

  /** GET /terminals/v1/invoices */
  listCryptoInvoices(params = {}) {
    return this._request('invoices', 'GET', params);
  }

  /** GET /terminals/v1/pay-requests */
  listPayRequests(params = {}) {
    return this._request('pay-requests', 'GET', params);
  }

  /** GET /terminals/v1/fiat/invoices?invoice_number=... */
  getFiatInvoice(invoiceNumber) {
    return this._request('fiat/invoices', 'GET', { invoice_number: invoiceNumber });
  }

  /** GET /terminals/v1/fiat/invoices */
  listFiatInvoices(params = {}) {
    return this._request('fiat/invoices', 'GET', params);
  }

  // ---------------------------------------------------------------------
  // Payer-facing actions on hosted invoices (no Token header)
  // ---------------------------------------------------------------------

  /** GET /terminals/v1/fiat/invoices/{invoiceNumber}/gateways */
  listFiatInvoiceGateways(invoiceNumber) {
    return this._request(
      'fiat/invoices/' + encodeURIComponent(invoiceNumber) + '/gateways',
      'GET',
      {},
      true,
    );
  }

  /** POST /terminals/v1/fiat/invoices/{invoiceNumber}/select-gateway */
  selectFiatGateway(invoiceNumber, data) {
    return this._request(
      'fiat/invoices/' + encodeURIComponent(invoiceNumber) + '/select-gateway',
      'POST',
      data,
      true,
    );
  }

  // ---------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------

  async _request(relativeUrl, method, payload = {}, isPublic = false) {
    method = method.toUpperCase();
    const clean = filterNullish(payload);

    let url = this.baseUrl + relativeUrl;
    const init = { method, headers: { Accept: 'application/json' } };
    if (!isPublic) init.headers.Token = this.apiKey;

    if (method === 'GET') {
      const qs = new URLSearchParams(stringifyValues(clean)).toString();
      if (qs) url += (url.includes('?') ? '&' : '?') + qs;
    } else {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(clean);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    init.signal = controller.signal;

    let res;
    try {
      res = await fetch(url, init);
    } catch (err) {
      throw new RublexRequestError(
        `Rublex request to "${relativeUrl}" failed: ${err.message}`,
      );
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text();
    if (!text) return {};

    try {
      return JSON.parse(text);
    } catch {
      throw new RublexRequestError(
        `Rublex returned a non-JSON response from "${relativeUrl}".`,
        { status: res.status, body: text },
      );
    }
  }
}

/** Drop null/undefined entries so optional params are simply omitted. */
function filterNullish(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (v !== null && v !== undefined) out[k] = v;
  }
  return out;
}

/** URLSearchParams needs string values. */
function stringifyValues(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) out[k] = String(v);
  return out;
}

module.exports = { RublexPayments };
