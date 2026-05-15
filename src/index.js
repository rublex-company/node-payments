'use strict';

/*
 * Node.js Rublex Payments SDK — public entry point.
 *
 * (c) Rublex Team <payments@rublex.io>
 */

const { RublexPayments } = require('./rublex-payments');
const { InvoiceBuilder } = require('./invoice-builder');
const {
  RublexError,
  RublexConfigError,
  RublexRequestError,
} = require('./errors');

module.exports = {
  RublexPayments,
  InvoiceBuilder,
  RublexError,
  RublexConfigError,
  RublexRequestError,
};

// Allow `import RublexPayments from '@rublex/payments'` as well.
module.exports.default = RublexPayments;
