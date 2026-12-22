import { api } from './api';
import { mergeCategoryNames } from './category';
import { customerPayload, NewCustomer } from './newCustomer';
import type { PaymentMethod } from './deal';
import { getLocation } from './location';

const PAGE_SIZE = 20;

export type CustomerRow = {
  _id: string;
  contactName: string;
  businessName: string;
  mobile?: string;
  countryCode?: string;
  phoneE164?: string;
  email?: string;
  city?: string;
  category?: string;
  joinedDate?: string;
  assignedRM?: { _id: string; fullName?: string; firstName?: string; lastName?: string } | null;
  totalPaid: number;
  totalReceivable: number;
  services: { name: string; expiryDate?: string | null }[];
  /** The soonest expiry still to come, and the oldest one already past. */
  nextRenewalDate?: string | null;
  overdueRenewalDate?: string | null;
};

/** 'soon' = expires within 30 days (the server decides), 'overdue' = already expired. */
export type RenewalFilter = 'soon' | 'overdue';

export type CustomerPage = { data: CustomerRow[]; total: number };

export type InvoiceStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'CANCELLED' | 'OVERDUE';

export type CustomerDetails = {
  customer: {
    _id: string;
    contactName: string;
    businessName: string;
    mobile?: string;
    countryCode?: string;
    phoneE164?: string;
    email?: string;
    city?: string;
    address?: string;
    category?: string;
    joinedDate?: string;
    /** The lead this customer was converted from. */
    leadId?: string | null;
    isActive: boolean;
  };
  services: {
    _id: string;
    serviceNameSnapshot: string;
    agreedPrice: number;
    taxType: 'GST_18' | 'NONE';
    startDate?: string;
    expiryDate?: string | null;
    status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  }[];
  invoices: {
    _id: string;
    invoiceNumber: string;
    /** What the customer sees: RE/<month>/<seq> until fully paid, then RB/<month>/<seq>. */
    receiptNumber?: string | null;
    proformaNumber?: string | null;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    status: InvoiceStatus;
    dueDate?: string;
    customerServiceId?: { serviceNameSnapshot?: string } | null;
    /** Deal invoices: one line per service. */
    lines?: { serviceName: string; lineTotal: number }[];
  }[];
};

/** Backend scopes the list itself: employees only get their own customers, Admin gets all. */
export function fetchCustomers(opts: { page: number; search?: string }) {
  return api<CustomerPage>('/customers', {
    query: { page: opts.page, limit: PAGE_SIZE, search: opts.search?.trim() },
  });
}

/**
 * Every customer matching the search, read in pages of 100 (capped at 3,000).
 * The customers screen filters by several employees at once, which the API cannot do.
 */
export async function fetchAllCustomers(opts: {
  search?: string;
  renewal?: RenewalFilter;
  /** YYYY-MM-DD. The expiry date with a renewal filter, else the onboarding date. */
  dateFrom?: string;
  dateTo?: string;
}): Promise<CustomerRow[]> {
  const all: CustomerRow[] = [];
  for (let page = 1; page <= 30; page++) {
    const res = await api<CustomerPage>('/customers', { query: { page, limit: 100, search: opts.search?.trim(), renewal: opts.renewal, dateFrom: opts.dateFrom, dateTo: opts.dateTo } });
    all.push(...res.data);
    if (all.length >= res.total || res.data.length === 0) break;
  }
  return all;
}

/** Display name of the employee a customer belongs to. */
export function rmName(rm: CustomerRow['assignedRM']) {
  if (!rm) return '';
  return rm.fullName || [rm.firstName, rm.lastName].filter(Boolean).join(' ') || 'Unknown user';
}

export function fetchCustomer(id: string) {
  return api<CustomerDetails>(`/customers/${id}`);
}

/** POST /customers: the customer is assigned to the person adding it. */
export function createCustomer(input: NewCustomer, categories: readonly string[]) {
  return api<{ _id: string }>('/customers', { method: 'POST', body: customerPayload(input, categories) });
}

/** Categories already in use by leads and customers, merged like the web form does. */
export async function fetchCategoryNames() {
  const [leads, customers] = await Promise.all([api<string[]>('/leads/categories'), api<string[]>('/customers/categories')]);
  return mergeCategoryNames([...leads, ...customers]);
}

/** Where the web app lives (same setting the proposal links use). */
const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');

export type InvoiceChannel = 'WHATSAPP' | 'COPY_LINK';

/**
 * POST /invoices/:id/send (WHATSAPP): the customer gets the proforma_estimate_ready template with a View Invoice button.
 * Only unpaid invoices; the server refuses a paid one, a customer without a mobile, or a message WhatsApp did not accept,
 * with the reason as the error. Returns DRY_RUN when WhatsApp sending is off on the server (development).
 */
export async function sendInvoiceOnWhatsApp(id: string) {
  const res = await api<{ publicToken: string; whatsapp?: string }>(`/invoices/${id}/send`, { method: 'POST', body: { deliveryChannel: 'WHATSAPP' } });
  return res.whatsapp ?? 'SENT';
}

/**
 * POST /invoices/:id/send — creates the public link on first use and logs the send. Returns the link the customer sees
 * (Proforma with the number hidden until fully paid, then the Billing invoice).
 */
export async function sendInvoice(id: string, channel: InvoiceChannel) {
  const { publicToken } = await api<{ publicToken: string }>(`/invoices/${id}/send`, { method: 'POST', body: { deliveryChannel: channel } });
  if (!WEB_URL) throw new Error('Invoice links need EXPO_PUBLIC_WEB_URL in the app settings.');
  return `${WEB_URL}/public/invoice/${publicToken}`;
}

// --- Edit customer, add a service, record a payment (the same three actions as the web Customer page) -------------------
// The backend needs the phone's GPS position with each of them, like the web does.

export type CustomerEdit = { contactName: string; businessName: string; mobile: string; email: string };

/** PATCH /customers/:id. Employees can only change their own customers; the backend says so if not. */
export async function updateCustomer(id: string, input: CustomerEdit) {
  const location = await getLocation();
  return api(`/customers/${id}`, {
    method: 'PATCH',
    body: { contactName: input.contactName.trim(), businessName: input.businessName.trim(), mobile: input.mobile.trim(), email: input.email.trim(), location },
  });
}

export type ServiceAttach = { serviceId: string; agreedPrice: number; discount: number; taxType: 'NONE' | 'GST_18'; expiryDate: Date | null };

/** POST /customers/:id/services. The backend creates the invoice for it a moment later. */
export async function attachService(customerId: string, input: ServiceAttach) {
  const location = await getLocation();
  return api(`/customers/${customerId}/services`, {
    method: 'POST',
    body: {
      serviceId: input.serviceId,
      agreedPrice: input.agreedPrice,
      ...(input.discount > 0 ? { discount: input.discount } : {}),
      taxType: input.taxType,
      ...(input.expiryDate ? { expiryDate: input.expiryDate.toISOString() } : {}),
      location,
    },
  });
}

/** `paymentDate`: when the customer paid (not in the future). */
export type PaymentRecord = { amount: number; method: PaymentMethod; referenceId: string; paymentDate: Date };

/** The number on the customer's document: the proforma number once paid, else the receipt number (the internal number for very old data). */
export const documentNumberOf = (inv: { status: string; invoiceNumber: string; receiptNumber?: string | null; proformaNumber?: string | null }) =>
  (inv.status === 'PAID' ? inv.proformaNumber : inv.receiptNumber) || inv.invoiceNumber;

/** POST /invoices/:id/payments. Manual payments only (no gateway). */
export async function recordPayment(invoiceId: string, input: PaymentRecord) {
  const location = await getLocation();
  return api(`/invoices/${invoiceId}/payments`, {
    method: 'POST',
    body: {
      amount: input.amount,
      method: input.method,
      ...(input.referenceId.trim() ? { referenceId: input.referenceId.trim() } : {}),
      // Never later than now (the server refuses a future date).
      paymentDate: new Date(Math.min(input.paymentDate.getTime(), Date.now())).toISOString(),
      location,
    },
  });
}

export const rupees = (n?: number) => `₹${(n ?? 0).toLocaleString('en-IN')}`;

export function shortDate(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
