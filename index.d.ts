/*
 * Node.js Rublex Payments SDK — type declarations.
 *
 * (c) Rublex Team <payments@rublex.io>
 */

export interface RublexResponse<T = any> {
  status: 'SUCCESS' | 'ERROR' | string;
  message: string;
  data: T;
}

export interface RublexOptions {
  /** 60-char terminal token from your Rublex merchant panel. */
  apiKey: string;
  /** API base URL (including `/terminals/v1`). Defaults to the production URL. */
  baseUrl?: string;
  /** Default `callback_url` applied to every invoice you create. */
  callbackUrl?: string;
  /** Per-request timeout in ms. Defaults to 30000. */
  timeout?: number;
}

export interface CryptoInvoiceData {
  amount: number;
  currency_id: number;
  callback_url?: string | null;
  /** Where the hosted page sends the payer after a successful payment. */
  success_url?: string | null;
  /** Where the hosted page sends the payer after a failed/cancelled/expired payment. */
  failed_url?: string | null;
  [key: string]: unknown;
}

export interface FiatInvoiceData {
  amount: number;
  gateway_id?: number;
  callback_url?: string | null;
  /** Where the hosted page sends the payer after a successful payment. */
  success_url?: string | null;
  /** Where the hosted page sends the payer after a failed/cancelled/expired payment. */
  failed_url?: string | null;
  fixed_rate?: boolean;
  customer_email?: string;
  customer_first_name?: string;
  customer_last_name?: string;
  customer_mobile?: string;
  [key: string]: unknown;
}

export interface CustomerDetails {
  email?: string;
  firstName?: string;
  lastName?: string;
  mobile?: string;
}

export class RublexError extends Error {}

export class RublexConfigError extends RublexError {}

export class RublexRequestError extends RublexError {
  status: number | null;
  body: string | null;
}

export class InvoiceBuilder {
  static readonly TYPE_CRYPTO: 'crypto';
  static readonly TYPE_FIAT: 'fiat';

  amount(amount: number): this;
  pick(id: number): this;
  /** Fiat-only: hand gateway choice to the payer on the hosted page. */
  byPayer(): this;
  callback(url: string | null): this;
  /** Where the hosted page sends the payer after success. */
  success(url: string | null): this;
  /** Where the hosted page sends the payer after failure/expiry/cancel. */
  failed(url: string | null): this;
  /** Shortcut: same URL for both success and failure. */
  returnTo(url: string | null): this;
  /** Fiat-only. */
  lockRate(lock?: boolean): this;
  /** Fiat-only. */
  customer(details: CustomerDetails): this;
  createInvoice(extras?: Record<string, unknown>): Promise<RublexResponse>;
}

export class RublexPayments {
  constructor(options: RublexOptions);
  static fromEnv(env?: Record<string, string | undefined>): RublexPayments;

  readonly apiKey: string;
  readonly baseUrl: string;
  readonly callbackUrl: string | null;
  readonly timeout: number;

  // Invoice creation
  crypto(): InvoiceBuilder;
  fiat(): InvoiceBuilder;
  createCryptoInvoice(data: CryptoInvoiceData, payerChoice?: boolean): Promise<RublexResponse>;
  createFiatInvoice(data: FiatInvoiceData, payerChoice?: boolean): Promise<RublexResponse>;

  // Terminal & catalog
  getInformation(): Promise<RublexResponse>;
  getCurrencies(page?: number | null, perPage?: number | null): Promise<RublexResponse>;
  getSupportedCurrencies(page?: number | null, perPage?: number | null): Promise<RublexResponse>;
  getFiatGateways(): Promise<RublexResponse>;
  getFiatCurrencies(): Promise<RublexResponse>;

  // Invoice lookup
  getCryptoInvoice(invoiceNumber: string): Promise<RublexResponse>;
  listCryptoInvoices(params?: Record<string, unknown>): Promise<RublexResponse>;
  listPayRequests(params?: Record<string, unknown>): Promise<RublexResponse>;
  getFiatInvoice(invoiceNumber: string): Promise<RublexResponse>;
  listFiatInvoices(params?: Record<string, unknown>): Promise<RublexResponse>;

  // Payer-facing actions on hosted invoices
  listFiatInvoiceGateways(invoiceNumber: string): Promise<RublexResponse>;
  selectFiatGateway(invoiceNumber: string, data: Record<string, unknown>): Promise<RublexResponse>;
}

export default RublexPayments;
