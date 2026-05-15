'use strict';

/*
 * This file is part of the Node.js Rublex Payments SDK.
 *
 * (c) Rublex Team <payments@rublex.io>
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 *
 * Fluent builder for invoice creation.
 *
 * Entry points : client.crypto() · client.fiat()
 * Direction    : pick(id)   → merchant locks the coin/gateway
 *                byPayer()  → fiat only: payer picks gateway on the hosted page
 * Rate (fiat)  : lockRate() / lockRate(false)
 * Customer     : customer({ email, firstName, lastName, mobile })
 * Return URLs  : success(url) / failed(url) / returnTo(url)
 * Execute      : createInvoice(extras?)
 *
 * Crypto pre-flight (NON-OPTIONAL): the `currency_id` you pass to pick() MUST
 * come from a fresh call to client.getSupportedCurrencies(). The terminal
 * rejects any id it has not enabled with HTTP 422.
 */

const TYPE_CRYPTO = 'crypto';
const TYPE_FIAT = 'fiat';

class InvoiceBuilder {
  constructor(client, type) {
    this._client = client;
    this._type = type;
    this._payerChoice = false;
    this._data = {};

    if (type === TYPE_FIAT) {
      this._data.fixed_rate = true;
    }
  }

  amount(amount) {
    this._data.amount = amount;
    return this;
  }

  /**
   * Pick the coin (crypto) or gateway (fiat) this invoice locks to.
   * Still meaningful in byPayer() mode: for crypto it is the payout coin,
   * for fiat it is the default gateway suggestion.
   */
  pick(id) {
    const key = this._type === TYPE_CRYPTO ? 'currency_id' : 'gateway_id';
    this._data[key] = id;
    return this;
  }

  /**
   * Fiat only: hand the gateway choice over to the payer on the hosted page.
   * Has no effect for crypto — the merchant always picks the coin.
   */
  byPayer() {
    this._payerChoice = true;
    return this;
  }

  callback(url) {
    this._data.callback_url = url;
    return this;
  }

  /** Where the hosted page sends the payer after a successful payment. */
  success(url) {
    this._data.success_url = url;
    return this;
  }

  /** Where the hosted page sends the payer after a failed/cancelled/expired payment. */
  failed(url) {
    this._data.failed_url = url;
    return this;
  }

  /** Shortcut: same URL for both success and failure (recommended). */
  returnTo(url) {
    return this.success(url).failed(url);
  }

  /**
   * Fiat-only: control the FX rate behaviour.
   *   lockRate()      → lock the rate at invoice creation time
   *   lockRate(false) → let the rate float until the payer pays
   */
  lockRate(lock = true) {
    this._data.fixed_rate = lock;
    return this;
  }

  /** Fiat-only: pre-fill payer details. All fields optional. */
  customer({ email, firstName, lastName, mobile } = {}) {
    if (email != null) this._data.customer_email = email;
    if (firstName != null) this._data.customer_first_name = firstName;
    if (lastName != null) this._data.customer_last_name = lastName;
    if (mobile != null) this._data.customer_mobile = mobile;
    return this;
  }

  /** Send the request; resolves with the { status, message, data } envelope. */
  createInvoice(extras = {}) {
    const data = { ...this._data, ...extras };

    return this._type === TYPE_CRYPTO
      ? this._client.createCryptoInvoice(data, this._payerChoice)
      : this._client.createFiatInvoice(data, this._payerChoice);
  }
}

InvoiceBuilder.TYPE_CRYPTO = TYPE_CRYPTO;
InvoiceBuilder.TYPE_FIAT = TYPE_FIAT;

module.exports = { InvoiceBuilder, TYPE_CRYPTO, TYPE_FIAT };
