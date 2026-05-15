'use strict';

/*
 * This file is part of the Node.js Rublex Payments SDK.
 *
 * (c) Rublex Team <payments@rublex.io>
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 */

/** Base error for everything thrown by the Rublex SDK. */
class RublexError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RublexError';
  }
}

/** Thrown when required configuration (e.g. the API key) is missing. */
class RublexConfigError extends RublexError {
  constructor(message) {
    super(message);
    this.name = 'RublexConfigError';
  }
}

/** Thrown on network failures or non-JSON responses from the gateway. */
class RublexRequestError extends RublexError {
  constructor(message, { status = null, body = null } = {}) {
    super(message);
    this.name = 'RublexRequestError';
    this.status = status;
    this.body = body;
  }
}

module.exports = { RublexError, RublexConfigError, RublexRequestError };
