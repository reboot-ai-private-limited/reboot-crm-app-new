import { normalizeCategoryName } from './category';
import { DEFAULT_CALLING_CODE, isValidNumber } from './phone';

// The rules and request body of "Add Customer": the same as the web form (frontend CustomerForm) and the backend's createCustomerSchema.
// No React Native imports here, so it can be run against the server on its own.

export type Channel = 'WHATSAPP' | 'EMAIL';

export type NewCustomer = {
  contactName: string;
  businessName: string;
  category: string;
  countryCode: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  pinCode: string;
  /** Unset until the user picks one: then it follows what has been typed. */
  communicationChannel?: Channel;
};

export type NewCustomerErrors = Partial<Record<keyof NewCustomer, string>>;

export const EMPTY_CUSTOMER: NewCustomer = {
  contactName: '',
  businessName: '',
  category: '',
  countryCode: DEFAULT_CALLING_CODE,
  mobile: '',
  email: '',
  address: '',
  city: '',
  pinCode: '',
};

export const channelOf = (v: NewCustomer): Channel => v.communicationChannel ?? (!v.mobile && v.email.trim() ? 'EMAIL' : 'WHATSAPP');

export function validateCustomer(v: NewCustomer): NewCustomerErrors {
  const e: NewCustomerErrors = {};
  const channel = channelOf(v);
  const email = v.email.trim();
  const code = v.countryCode || DEFAULT_CALLING_CODE;
  const category = v.category.trim();
  const pin = v.pinCode.trim();
  if (v.contactName.trim().length < 2) e.contactName = 'Enter at least 2 characters';
  if (!v.businessName.trim()) e.businessName = 'Enter the business name';
  if (category.length < 2 || category.length > 80) e.category = 'Select a category';
  if (channel === 'WHATSAPP' && !v.mobile) e.mobile = 'Enter a mobile number for WhatsApp, or choose Email';
  else if (v.mobile && !isValidNumber(code, v.mobile)) e.mobile = code === DEFAULT_CALLING_CODE ? 'Mobile must be exactly 10 digits' : `Enter a valid mobile number for +${code}`;
  if (channel === 'EMAIL' && !email) e.email = 'Enter an email address, or choose WhatsApp';
  else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter a valid email';
  if (v.city.trim().length < 2) e.city = 'Select a city';
  if (pin && !/^[a-zA-Z0-9][a-zA-Z0-9 -]*$/.test(pin)) e.pinCode = 'Check the PIN or postal code';
  return e;
}

/** Body of POST /customers. Empty optional fields are left out, and a country code only goes with a number. */
export function customerPayload(v: NewCustomer, categories: readonly string[]) {
  const email = v.email.trim();
  const address = v.address.trim();
  const pinCode = v.pinCode.trim();
  return {
    contactName: v.contactName.trim(),
    businessName: v.businessName.trim(),
    category: normalizeCategoryName(v.category, categories),
    city: v.city.trim(),
    communicationChannel: channelOf(v),
    ...(v.mobile ? { mobile: v.mobile, countryCode: v.countryCode || DEFAULT_CALLING_CODE } : {}),
    ...(email ? { email } : {}),
    ...(address ? { address } : {}),
    ...(pinCode ? { pinCode } : {}),
  };
}
