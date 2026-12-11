import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// export const GATEWAY_BASE_URL = 'https://pilot-api.moon.exchange';
export const GATEWAY_BASE_URL = 'https://stifling-glance-grout.ngrok-free.dev';

export const AUTH_STORAGE_KEYS = {
  TOKEN: 'token',
  USER_ID: 'moon_user_id',
  USER_NAME: 'moon_user_name',
  USER_EMAIL: 'moon_user_email',
  USER_PHONE: 'moon_user_phone',
  WITHDRAW_LOCKED_UNTIL: 'moon_withdraw_locked_until',
} as const;

export const gatewayClient = axios.create({
  baseURL: GATEWAY_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export const publicGatewayClient = axios.create({
  baseURL: GATEWAY_BASE_URL,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
});

gatewayClient.interceptors.request.use(async (config) => {
  try {
    if (!config.headers?.Authorization) {
      const token = await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN);
      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
  } catch {
    // Ignore storage read failure for public auth endpoints
  }
  return config;
});

export interface DeviceInfoPayload {
  model: string;
  os: string;
  app_version: string;
}

export interface DevicePayload {
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export function getDevicePayload(): DevicePayload {
  const isIos = Platform.OS === 'ios';
  const constants = Platform.constants as Record<string, any> | undefined;
  const rawModel = isIos
    ? constants?.interfaceIdiom || 'iPhone'
    : constants?.Model || constants?.Brand || 'Android Device';

  const info: DeviceInfoPayload = {
    model: String(rawModel).slice(0, 80),
    os: `${isIos ? 'iOS' : 'Android'} ${String(Platform.Version)}`.slice(0, 50),
    app_version: '1.0.0',
  };

  return {
    device_type: isIos ? 'ios' : 'android',
    device_info: info,
  };
}

// =============================================================================
// Frontend Validation Helpers (aligned with Moon Exchange Gateway API rules)
// =============================================================================

export const NAME_REGEX = /^[A-Za-z][A-Za-z .'-]{1,49}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
export const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;
export const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{8,64}$/;
export const REFERRAL_ID_REGEX = /^\d{6,12}$/;
export const OTP_6_REGEX = /^\d{6}$/;
export const MPIN_4_REGEX = /^\d{4}$/;
export const AUTH_CODE_REGEX = /^(\d{6}|[A-Z0-9]{4}-[A-Z0-9]{4})$/;
export const ANTI_PHISHING_REGEX = /^[A-Za-z0-9]{4,20}$/;

export function normalizeIndianPhoneInput(text: string): string {
  let digits = text.replace(/[^0-9]/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 10);
}

const VALID_EMAIL_TLDS = new Set([
  'com', 'in', 'org', 'net', 'io', 'co', 'ai', 'app', 'dev', 'tech', 'info', 'biz',
  'me', 'pro', 'xyz', 'online', 'site', 'store', 'cloud', 'email', 'edu', 'gov',
  'ac', 'uk', 'us', 'ca', 'au', 'de', 'fr', 'jp', 'sg', 'ae', 'nl', 'ch', 'it',
  'es', 'se', 'no', 'fi', 'dk', 'be', 'at', 'pl', 'br', 'mx', 'za', 'nz', 'hk',
  'tw', 'kr', 'exchange', 'finance', 'money', 'trade', 'capital', 'solutions',
  'services', 'agency', 'studio', 'digital', 'group', 'live', 'tv', 'cc', 'gg',
  'to', 'sh', 'ly', 'vc', 'global', 'world', 'club', 'design', 'media',
]);

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com', 'tempmail.com', 'temp-mail.org', 'yopmail.com',
  'guerrillamail.com', 'guerrillamail.org', '10minutemail.com', 'trashmail.com',
  'getnada.com', 'fakeinbox.com', 'dispostable.com', 'maildrop.cc',
  'sharklasers.com', 'throwawaymail.com', 'mintemail.com', 'tempail.com',
]);

export function normalizeEmailInput(text: string): string {
  // Strip whitespace & disallow invalid characters/emojis
  let cleaned = text
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9@._+-]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '');

  // Keep at most one '@'
  const atIndex = cleaned.indexOf('@');
  if (atIndex !== -1) {
    const local = cleaned.slice(0, atIndex);
    const domain = cleaned.slice(atIndex + 1).replace(/@/g, '');
    cleaned = `${local}@${domain}`;
  }

  return cleaned.slice(0, 254);
}

export function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'Please enter your full name';
  }
  if (!NAME_REGEX.test(trimmed)) {
    return 'Please enter a valid name';
  }
  return null;
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) {
    return 'Please enter your email address';
  }
  if (trimmed.length > 254 || !EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address';
  }

  const parts = trimmed.split('@');
  if (parts.length !== 2) {
    return 'Please enter a valid email address';
  }

  const [localPart, domain] = parts;
  const LOCAL_PART_REGEX = /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?$/;
  const DOMAIN_REGEX =
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

  if (!LOCAL_PART_REGEX.test(localPart) || localPart.includes('..')) {
    return 'Please enter a valid email username';
  }

  if (!DOMAIN_REGEX.test(domain) || domain.includes('..')) {
    return 'Please enter a valid email domain';
  }

  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return 'Disposable email addresses are not allowed';
  }

  // Catch invalid extensions/typos on major providers (e.g. gmail.hbdhbhbh, gmail.co, gamil.com)
  if (
    /^(gmail|gamil|gmial|gmai|gmal|googlemail)\./.test(domain) &&
    domain !== 'gmail.com' &&
    domain !== 'googlemail.com'
  ) {
    return 'Please enter a valid Gmail address (e.g. name@gmail.com)';
  }
  if (
    /^(yahoo|yaho|yhoo)\./.test(domain) &&
    !['yahoo.com', 'yahoo.in', 'yahoo.co.in', 'yahoo.co.uk', 'ymail.com'].includes(domain)
  ) {
    return 'Please enter a valid Yahoo address (e.g. name@yahoo.com)';
  }
  if (
    /^(outlook|outlok)\./.test(domain) &&
    !['outlook.com', 'outlook.in', 'outlook.co.uk'].includes(domain)
  ) {
    return 'Please enter a valid Outlook address (e.g. name@outlook.com)';
  }
  if (
    /^(hotmail|hotmial)\./.test(domain) &&
    !['hotmail.com', 'hotmail.in', 'hotmail.co.uk'].includes(domain)
  ) {
    return 'Please enter a valid Hotmail address (e.g. name@hotmail.com)';
  }
  if (/^(icloud|iclod)\./.test(domain) && domain !== 'icloud.com') {
    return 'Please enter a valid iCloud address (e.g. name@icloud.com)';
  }
  if (
    /^(proton|protonmail)\./.test(domain) &&
    !['proton.me', 'protonmail.com'].includes(domain)
  ) {
    return 'Please enter a valid Proton email address';
  }

  const domainLabels = domain.split('.');
  const tld = domainLabels[domainLabels.length - 1];
  if (!VALID_EMAIL_TLDS.has(tld)) {
    return 'Please enter a valid email domain (e.g. .com, .in, .org)';
  }

  return null;
}

export function validateTotp6Only(code: string): string | null {
  const trimmed = code.trim();
  if (!/^\d{6}$/.test(trimmed)) {
    return 'Please enter the 6-digit authenticator code';
  }
  return null;
}

export function validateAntiPhishingCode(code: string): string | null {
  const trimmed = code.trim();
  if (!ANTI_PHISHING_REGEX.test(trimmed)) {
    return 'Code must be 4–20 letters or digits';
  }
  return null;
}

export function isWeakWithdrawalPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return true;
  if (pin === '123456' || pin === '654321') return true;
  if (/^(\d)\1{5}$/.test(pin)) return true;
  return false;
}

export function validateWithdrawalPin(pin: string): string | null {
  const trimmed = pin.trim();
  if (!/^\d{6}$/.test(trimmed)) {
    return 'Withdrawal password must be 6 digits';
  }
  if (isWeakWithdrawalPin(trimmed)) {
    return 'Avoid weak PINs like 123456, 654321, or repeated digits';
  }
  return null;
}

export function validateConfirmWithdrawalPin(pin: string, confirmPin: string): string | null {
  if (!confirmPin.trim() || confirmPin.trim() !== pin.trim()) {
    return 'Withdrawal passwords do not match';
  }
  return null;
}

export function validateIndianPhone(phone: string): string | null {
  const trimmed = phone.trim();
  if (!trimmed) {
    return 'Please enter your 10-digit mobile number';
  }
  if (!INDIAN_PHONE_REGEX.test(trimmed)) {
    return 'Please enter a valid 10-digit Indian mobile number';
  }
  return null;
}

export function validateStrongPassword(password: string): string | null {
  const trimmed = password.trim();
  if (!trimmed) {
    return 'Please enter a password';
  }
  if (!STRONG_PASSWORD_REGEX.test(trimmed)) {
    return 'Password must be 8–64 characters with uppercase, lowercase, number and special character (@$!%*#?&)';
  }
  return null;
}

export function validateSignupMpin(mpin: string): string | null {
  const trimmed = mpin.trim();
  if (!trimmed) {
    return 'Please enter a 4-digit MPIN';
  }
  if (!MPIN_4_REGEX.test(trimmed)) {
    return 'MPIN must be 4 digits';
  }
  return null;
}

const WEAK_4_DIGIT_MPINS = new Set([
  '0123', '1234', '2345', '3456', '4567', '5678', '6789',
  '9876', '8765', '7654', '6543', '5432', '4321', '3210',
]);

export function isWeak4DigitMpin(mpin: string): boolean {
  const trimmed = mpin.trim();
  if (!MPIN_4_REGEX.test(trimmed)) return true;
  if (/^(\d)\1{3}$/.test(trimmed)) return true;
  if (WEAK_4_DIGIT_MPINS.has(trimmed)) return true;
  return false;
}

export function validateNewMpin(mpin: string): string | null {
  const trimmed = mpin.trim();
  if (!trimmed) {
    return 'Please enter a 4-digit MPIN';
  }
  if (!MPIN_4_REGEX.test(trimmed)) {
    return 'MPIN must be 4 digits';
  }
  if (isWeak4DigitMpin(trimmed)) {
    return 'Avoid simple MPINs like 1111 or 1234';
  }
  return null;
}

export function validateConfirmNewMpin(mpin: string, confirmMpin: string): string | null {
  if (!confirmMpin.trim()) {
    return 'Please confirm your 4-digit MPIN';
  }
  if (mpin.trim() !== confirmMpin.trim()) {
    return 'MPINs do not match';
  }
  return null;
}

export function validateCurrentMpin(mpin: string): string | null {
  const trimmed = mpin.trim();
  if (!trimmed) {
    return 'Please enter your current MPIN';
  }
  if (!MPIN_4_REGEX.test(trimmed)) {
    return 'Current MPIN must be 4 digits';
  }
  return null;
}

export async function getOptionalFcmToken(): Promise<string | undefined> {
  try {
    const stored = await AsyncStorage.getItem('fcm_token');
    if (typeof stored === 'string' && stored.trim().length > 0 && stored.trim().length <= 512) {
      return stored.trim();
    }
  } catch {
    // Ignore storage read failure
  }
  return undefined;
}

export function validateLoginPassword(password: string): string | null {
  const trimmed = password.trim();
  if (!trimmed) {
    return 'Please enter your password';
  }
  if (trimmed.length > 64) {
    return 'Password must not exceed 64 characters';
  }
  return null;
}

export function validateConfirmPassword(password: string, confirmPassword: string): string | null {
  const pwd = password.trim();
  const confirm = confirmPassword.trim();
  if (!confirm) {
    return 'Please confirm your password';
  }
  if (pwd !== confirm) {
    return 'Passwords do not match';
  }
  return null;
}

export function validateReferralId(referralId: string): string | null {
  const trimmed = referralId.trim();
  if (!trimmed) {
    return null;
  }
  if (!REFERRAL_ID_REGEX.test(trimmed)) {
    return 'Invalid referral code';
  }
  return null;
}

export function validateOtpCode(otp: string, channel: 'email' | 'mobile'): string | null {
  const trimmed = otp.trim();
  if (!OTP_6_REGEX.test(trimmed)) {
    return channel === 'email'
      ? 'Please enter the 6-digit email OTP'
      : 'Please enter the 6-digit mobile OTP';
  }
  return null;
}

export function validateAuthenticatorCode(code: string): string | null {
  const trimmed = code.trim().toUpperCase();
  if (!trimmed) {
    return 'Authenticator code is required';
  }
  if (!AUTH_CODE_REGEX.test(trimmed)) {
    return 'Please enter the 6-digit authenticator code';
  }
  return null;
}

export function getPasswordStrengthChecks(password: string) {
  const trimmed = password.trim();
  const hasInvalidChars = /[^A-Za-z\d@$!%*#?&]/.test(trimmed);
  return {
    length: trimmed.length >= 8 && trimmed.length <= 64,
    lower: /[a-z]/.test(trimmed),
    upper: /[A-Z]/.test(trimmed),
    digit: /\d/.test(trimmed),
    special: /[@$!%*#?&]/.test(trimmed),
    noInvalidChars: !hasInvalidChars,
    allValid: STRONG_PASSWORD_REGEX.test(trimmed),
  };
}

// =============================================================================
// Auth API Types & Functions
// =============================================================================

export interface SignupStep1Request {
  name: string;
  email: string;
  country_code: '91';
  phone: string;
  mpin: string;
  referral_id?: string;
  fcm_token?: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface SignupStep2Request extends SignupStep1Request {
  otp_session_id: string;
  email_otp: string;
  mobile_otp: string;
}

export interface SignupStep1Response {
  status: string;
  message: string;
  login?: 'no' | 'yes';
  data: {
    otp_session_id: string;
    email_masked?: string;
    mobile_masked?: string;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface SignupStep2Response {
  status: string;
  message: string;
  login?: 'no' | 'yes';
  data: {
    user_id: string;
    token: string;
    email_verified?: boolean;
    mobile_verified?: boolean;
  };
}

export type LoginIdentifier =
  | { email: string; country_code?: never; phone?: never }
  | { country_code: '91'; phone: string; email?: never };

export interface LoginStep1Request {
  country_code: '91';
  phone: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface LoginStep2Request {
  otp_session_id: string;
  mobile_otp: string;
  authenticator_code?: string;
  fcm_token?: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface LoginStep1Response {
  status: string;
  message: string;
  login?: 'no' | 'yes';
  data: {
    otp_session_id: string;
    two_fa_required?: boolean;
    email_masked?: string;
    mobile_masked?: string;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface LoginStep2Response {
  status: string;
  message: string;
  login?: 'no' | 'yes';
  data: {
    user_id: string;
    token: string;
  };
}

export type ForgotMpinStep1Request = LoginIdentifier & {
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
};

export type ForgotMpinStep2Request = ForgotMpinStep1Request & {
  step?: 2;
  otp_session_id: string;
  mobile_otp?: string;
  email_otp?: string;
  authenticator_code?: string;
};

export type ForgotMpinStep3Request = ForgotMpinStep1Request & {
  otp_session_id: string;
  reset_token: string;
  mpin: string;
  confirm_mpin: string;
  authenticator_code?: string;
};

export interface ForgotMpinStep1Response {
  status: string;
  message: string;
  data: {
    otp_session_id: string;
    mobile_masked?: string;
    email_masked?: string;
    two_fa_required?: boolean;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface ForgotMpinStep2Response {
  status: string;
  message: string;
  data: {
    reset_token: string;
    two_fa_required?: boolean;
  };
}

export interface ForgotMpinStep3Response {
  status: string;
  message: string;
  data: {
    withdraw_locked_until?: string;
  };
}

export type ForgotPasswordStep1Request = ForgotMpinStep1Request;
export type ForgotPasswordStep2Request = ForgotMpinStep2Request;
export type ForgotPasswordStep3Request = ForgotMpinStep3Request;
export type ForgotPasswordStep1Response = ForgotMpinStep1Response;
export type ForgotPasswordStep2Response = ForgotMpinStep2Response;
export type ForgotPasswordStep3Response = ForgotMpinStep3Response;

export type OtpPurpose =
  | 'signup'
  | 'login'
  | 'forgot_mpin'
  | 'forgot_password'
  | 'change_email'
  | 'change_mobile'
  | 'change_mpin'
  | 'change_password'
  | 'disable_2fa'
  | 'anti_phishing'
  | 'withdrawal_password';
export type OtpChannel = 'both' | 'email' | 'mobile';

export interface Setup2FaRequest {
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface Setup2FaResponse {
  status: string;
  message: string;
  data: {
    secret: string;
    otpauth_url: string;
    expires_in: number;
  };
}

export interface Enable2FaRequest {
  authenticator_code: string;
  mpin: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface Enable2FaResponse {
  status: string;
  message: string;
  data: {
    backup_codes: string[];
  };
}

export interface Disable2FaStep1Request {
  mpin: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface Disable2FaStep2Request extends Disable2FaStep1Request {
  otp_session_id: string;
  email_otp: string;
  mobile_otp: string;
  authenticator_code: string;
}

export interface Disable2FaStep1Response {
  status: string;
  message: string;
  data: {
    otp_session_id: string;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface Disable2FaStep2Response {
  status: string;
  message: string;
  data: {
    withdraw_locked_until?: string;
  };
}

export interface RegenerateBackupCodesRequest {
  mpin: string;
  authenticator_code: string;
}

export interface RegenerateBackupCodesResponse {
  status: string;
  message: string;
  data: {
    backup_codes: string[];
    remaining?: number;
  };
}

export interface ChangeMpinStep1Request {
  old_mpin: string;
  new_mpin: string;
  confirm_new_mpin: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface ChangeMpinStep2Request extends ChangeMpinStep1Request {
  otp_session_id: string;
  email_otp: string;
  mobile_otp: string;
  authenticator_code?: string;
}

export interface ChangeMpinStep1Response {
  status: string;
  message: string;
  data: {
    otp_session_id: string;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface ChangeMpinStep2Response {
  status: string;
  message: string;
  data: {
    token: string;
    withdraw_locked_until?: string;
  };
}

export interface ChangePasswordStep1Request {
  old_password: string;
  new_password: string;
  confirm_new_password: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface ChangePasswordStep2Request extends ChangePasswordStep1Request {
  otp_session_id: string;
  email_otp: string;
  mobile_otp: string;
  authenticator_code?: string;
}

export interface ChangePasswordStep1Response {
  status: string;
  message: string;
  data: {
    otp_session_id: string;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface ChangePasswordStep2Response {
  status: string;
  message: string;
  data: {
    token: string;
    withdraw_locked_until?: string;
  };
}

export interface ChangeEmailStep1Request {
  new_email: string;
  password: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface ChangeEmailStep2Request extends ChangeEmailStep1Request {
  otp_session_id: string;
  new_email_otp: string;
  mobile_otp: string;
  authenticator_code?: string;
}

export interface ChangeEmailStep1Response {
  status: string;
  message: string;
  data: {
    otp_session_id: string;
    new_email_masked?: string;
    mobile_masked?: string;
    two_fa_required?: boolean;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface ChangeEmailStep2Response {
  status: string;
  message: string;
  data: {
    email: string;
    withdraw_locked_until?: string;
  };
}

export interface ChangeMobileStep1Request {
  country_code: '91' | '+91';
  new_phone: string;
  password: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface ChangeMobileStep2Request extends ChangeMobileStep1Request {
  otp_session_id: string;
  new_mobile_otp: string;
  email_otp: string;
  authenticator_code?: string;
}

export interface ChangeMobileStep1Response {
  status: string;
  message: string;
  data: {
    otp_session_id: string;
    new_mobile_masked?: string;
    email_masked?: string;
    two_fa_required?: boolean;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface ChangeMobileStep2Response {
  status: string;
  message: string;
  data: {
    mobile: string;
    withdraw_locked_until?: string;
  };
}

export interface UpdateProfileNameRequest {
  name: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface UpdateProfileNameResponse {
  status: string;
  message?: string;
  data: {
    name?: string;
  } & Partial<UserProfileData>;
}

export interface AntiPhishingStep1Request {
  anti_phishing_code: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface AntiPhishingStep2Request extends AntiPhishingStep1Request {
  otp_session_id: string;
  email_otp: string;
  mobile_otp: string;
  authenticator_code?: string;
}

export interface AntiPhishingStep1Response {
  status: string;
  message: string;
  data: {
    otp_session_id: string;
    email_masked?: string;
    mobile_masked?: string;
    two_fa_required?: boolean;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface AntiPhishingStep2Response {
  status: string;
  message: string;
  data: {
    anti_phishing_code: string;
  };
}

export interface WithdrawalPasswordStep1Request {
  old_withdrawal_password?: string;
  withdrawal_password: string;
  confirm_withdrawal_password: string;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface WithdrawalPasswordStep2Request extends WithdrawalPasswordStep1Request {
  otp_session_id: string;
  email_otp: string;
  mobile_otp: string;
  authenticator_code?: string;
}

export interface WithdrawalPasswordStep1Response {
  status: string;
  message: string;
  data: {
    otp_session_id: string;
    email_masked?: string;
    mobile_masked?: string;
    two_fa_required?: boolean;
    otp_expires_in?: number;
    resend_after?: number;
  };
}

export interface WithdrawalPasswordStep2Response {
  status: string;
  message: string;
  data: {
    withdrawal_password_set?: boolean;
    withdraw_locked_until?: string;
  };
}

export interface SendOtpRequest {
  otp_session_id: string;
  purpose: OtpPurpose;
  channel: OtpChannel;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface SendOtpResponse {
  status: string;
  message: string;
  data: {
    channel: OtpChannel;
    otp_expires_in?: number;
    resend_after?: number;
    resends_left?: number;
  };
}

export interface LogoutRequest {
  all_devices?: boolean;
  device_type: 'android' | 'ios';
  device_info: DeviceInfoPayload;
}

export interface LogoutResponse {
  status: string;
  message: string;
}

export interface UserProfileData {
  user_id: string;
  name: string;
  email: string;
  mobile: string;
  email_verified: boolean;
  mobile_verified: boolean;
  two_fa_enabled: boolean;
  kyc_status: 'not_started' | 'pending' | 'approved' | 'rejected' | 'resubmission_required' | string;
  withdrawal_password_set: boolean;
  anti_phishing_code: string | null;
  account_status: string;
  referral_code: string;
  withdraw_locked_until: string | null;
  last_login_at: string | null;
  created_at: string;
}

export interface GetProfileResponse {
  status: string;
  data: UserProfileData;
}

export type SecurityActivityType =
  | 'signup'
  | 'login'
  | 'login_failed'
  | 'logout'
  | 'profile_update'
  | 'password_reset'
  | 'password_change'
  | 'email_change'
  | 'mobile_change'
  | '2fa_enabled'
  | '2fa_disabled'
  | 'withdrawal_password_change'
  | 'anti_phishing_change'
  | 'account_locked'
  | 'account_unlocked'
  | 'session_revoked';

export interface SecurityActivityItem {
  type: SecurityActivityType | string;
  device: string | null;
  ip: string | null;
  location: string | null;
  created_at: string;
}

export interface GetSecurityActivityParams {
  page?: number;
  limit?: number;
  type?: SecurityActivityType;
}

export interface GetSecurityActivityResponse {
  status: string;
  data: {
    items: SecurityActivityItem[];
    page: number;
    limit: number;
    total: number;
  };
}

export interface UserSessionItem {
  session_id: string;
  device: string;
  device_type?: string | null;
  ip?: string | null;
  location?: string | null;
  is_current: boolean;
  last_active_at?: string | null;
  created_at?: string | null;
}

export interface GetSessionsResponse {
  status: string;
  message?: string;
  sessions: UserSessionItem[];
  raw: any;
}

export interface RevokeSessionResponse {
  status: string;
  message: string;
  data?: Record<string, any>;
}

export interface FuturesAccountResponse {
  status?: string;
  message?: string;
  ready: boolean;
  data: {
    ready?: boolean;
    [key: string]: any;
  };
  raw?: any;
}

export type FuturesMarginAsset = 'INR' | 'USDT';

export interface FuturesWalletData {
  marginAsset: FuturesMarginAsset;
  availableBalance: number;
  walletBalance: number;
  inrBalance: number;
  marginBalance: number;
  lockedBalance: number;
  lockedBalanceIsolated: number;
  lockedBalanceCross: number;
  withdrawableBalance: number;
  maxWithdrawableBalance: number;
  maintenanceMargin: number;
  unrealizedPnl: number;
  unrealisedPnlCross: number;
  unrealisedPnlIsolated: number;
  pnlPercentCross: number;
  pnlPercentIsolated: number;
  raw: any;
}

export interface FuturesWalletResponse {
  status?: string;
  message?: string;
  data: FuturesWalletData;
  raw: any;
}

export function validateFuturesMarginAsset(asset: string): FuturesMarginAsset {
  if (asset !== 'INR' && asset !== 'USDT') {
    throw new Error('marginAsset must be INR or USDT');
  }
  return asset;
}

export type FuturesPositionMode = 'ONE_WAY' | 'HEDGE';

export interface FuturesPositionModeResponse {
  status?: string;
  message?: string;
  data: {
    positionMode: FuturesPositionMode;
  };
  raw: any;
}

export function validateFuturesPositionMode(mode: string): FuturesPositionMode {
  if (mode !== 'ONE_WAY' && mode !== 'HEDGE') {
    throw new Error('positionMode must be ONE_WAY or HEDGE');
  }
  return mode;
}

export type FuturesMarginMode = 'ISOLATED' | 'CROSS';
export type FuturesPositionSide = 'LONG' | 'SHORT';

export interface FuturesPairPreferenceData {
  symbol: string;
  marginMode: FuturesMarginMode;
  leverage: number;
  longMarginMode?: FuturesMarginMode;
  longLeverage?: number;
  shortMarginMode?: FuturesMarginMode;
  shortLeverage?: number;
  maxLeverage?: number;
  raw?: any;
}

export interface FuturesPairPreferenceResponse {
  status?: string;
  message?: string;
  data: FuturesPairPreferenceData;
  raw: any;
}

export interface SetFuturesPairPreferenceRequest {
  symbol: string;
  marginMode: FuturesMarginMode;
}

export interface SetFuturesLeverageRequest {
  symbol: string;
  leverage: number;
  positionSide?: FuturesPositionSide;
}

export interface FuturesLeverageBracket {
  bracket?: number;
  maxLeverage: number;
  notionalFloor?: number;
  notionalCap?: number;
  maintMarginRatio?: number;
  cum?: number;
  raw?: any;
}

export interface FuturesLeverageBracketsData {
  symbol: string;
  maxLeverage: number;
  brackets: FuturesLeverageBracket[];
  raw?: any;
}

export interface FuturesLeverageBracketsResponse {
  status?: string;
  message?: string;
  data: FuturesLeverageBracketsData;
  raw: any;
}

export type SpotDepositAssetSymbol = 'INR' | 'USDT';

export const SPOT_DEPOSIT_ASSETS: Record<
  SpotDepositAssetSymbol,
  { assetId: number; symbol: SpotDepositAssetSymbol; name: string; sign: string }
> = {
  INR: { assetId: 1, symbol: 'INR', name: 'Indian Rupee', sign: '₹' },
  USDT: { assetId: 2, symbol: 'USDT', name: 'Tether USD', sign: '$' },
};

export interface SpotWalletDepositRequest {
  assetId: number;
  amount: string;
}

export interface SpotWalletDepositResponse {
  status?: string;
  message?: string;
  data: any;
  idempotencyKey: string;
  raw: any;
}

export interface FuturesDepositRequest {
  amount: number;
  marginAsset: FuturesMarginAsset;
}

export interface FuturesDepositResponse {
  status?: string;
  message?: string;
  data: any;
  idempotencyKey: string;
  raw: any;
}

export type FuturesOrderSide = 'BUY' | 'SELL';
export type FuturesOrderType = 'MARKET' | 'LIMIT' | 'STOP_MARKET' | 'STOP_LIMIT';
export type FuturesOrderPlaceType = 'ORDER_FORM' | 'POSITION';

export interface PlaceFuturesOrderRequest {
  symbol: string;
  side: FuturesOrderSide;
  type: FuturesOrderType;
  quantity?: number;
  price?: number;
  stopPrice?: number;
  takeProfitPrice?: number;
  stopLossPrice?: number;
  positionSide?: FuturesPositionSide;
  reduceOnly?: boolean;
  positionId?: string;
  placeType?: FuturesOrderPlaceType;
  marginAsset?: FuturesMarginAsset;
}

export interface PlaceFuturesOrderResponse {
  status?: string;
  message?: string;
  data: any;
  clientOrderId: string;
  idempotencyKey: string;
  raw: any;
}

export interface GetFuturesOpenOrdersParams {
  symbol?: string;
  marginAsset?: FuturesMarginAsset;
  pageSize?: number;
  sortOrder?: 'asc' | 'desc';
  startTimestamp?: number;
  endTimestamp?: number;
}

export interface FuturesOpenOrderItem {
  orderId?: string;
  clientOrderId?: string;
  symbol: string;
  baseAsset?: string;
  quoteAsset?: string;
  contractType?: string;
  side: FuturesOrderSide | string;
  type: FuturesOrderType | string;
  subType?: string;
  linkType?: string;
  placeType?: string;
  status?: string;
  quantity?: number;
  executedQty?: number;
  price?: number;
  limitPrice?: number;
  stopPrice?: number;
  takeProfitPrice?: number;
  stopLossPrice?: number;
  lockedMargin?: number;
  lockedMarginInMarginAsset?: number;
  leverage?: number;
  isIsolated?: boolean;
  reduceOnly?: boolean;
  positionSide?: FuturesPositionSide | string;
  marginAsset?: FuturesMarginAsset | string;
  createdAt?: string | number;
  raw?: any;
}

export interface FuturesOpenOrdersResponse {
  status?: string;
  message?: string;
  data: FuturesOpenOrderItem[];
  raw: any;
}

export interface CancelAllFuturesOrdersResponse {
  status?: string;
  message?: string;
  data: FuturesOpenOrderItem[];
  raw: any;
}

export interface CancelSingleFuturesOrderResponse {
  status?: string;
  message?: string;
  data: any;
  raw: any;
}

export interface GetFuturesOpenPositionsParams {
  symbol?: string;
  marginAsset?: FuturesMarginAsset;
  pageSize?: number;
}

export interface FuturesOpenPositionItem {
  positionId?: string;
  symbol: string;
  baseAsset?: string;
  quoteAsset?: string;
  contractType?: string;
  side: FuturesPositionSide;
  positionSide?: FuturesPositionSide;
  quantity: number;
  positionSize?: number;
  entryPrice?: number;
  markPrice?: number;
  liquidationPrice?: number;
  unrealizedPnl?: number;
  pnlPercent?: number;
  realizedProfit?: number;
  realizedProfitInMarginAsset?: number;
  margin?: number;
  marginInMarginAsset?: number;
  leverage?: number;
  marginMode?: FuturesMarginMode;
  marginAsset?: FuturesMarginAsset;
  autoTopUp?: boolean;
  takeProfitPrice?: number;
  stopLossPrice?: number;
  raw?: any;
}

export interface FuturesOpenPositionsResponse {
  status?: string;
  message?: string;
  data: FuturesOpenPositionItem[];
  raw: any;
}

export interface FuturesPositionDetailsResponse {
  status?: string;
  message?: string;
  data: FuturesOpenPositionItem | null;
  raw: any;
}

export interface CloseAllFuturesPositionsResponse {
  status?: string;
  message?: string;
  data: any;
  raw: any;
}

export interface FuturesPositionMarginResponse {
  status?: string;
  message?: string;
  data: any;
  idempotencyKey: string;
  raw: any;
}

export interface FuturesAutoTopUpResponse {
  status?: string;
  message?: string;
  enabled: boolean;
  data: any;
  raw: any;
}

export interface FuturesTpSlLeg {
  quantity: number;
  price: number;
}

export interface PlaceFuturesPositionTpSlRequest {
  takeProfit?: FuturesTpSlLeg[];
  stopLoss?: FuturesTpSlLeg[];
}

export interface PlaceFuturesPositionTpSlResponse {
  status?: string;
  message?: string;
  data: any;
  idempotencyKey: string;
  raw: any;
}

export function generateUuidV4(): string {
  const cryptoObj = (globalThis as any)?.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function validateFuturesSymbol(symbol: string): string {
  const normalized = String(symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{2,20}$/.test(normalized)) {
    throw new Error('Invalid symbol');
  }
  return normalized;
}

export function validateFuturesMarginMode(mode: string): FuturesMarginMode {
  if (mode !== 'ISOLATED' && mode !== 'CROSS') {
    throw new Error('marginMode must be ISOLATED or CROSS');
  }
  return mode;
}

export function validateFuturesPositionSide(side: string): FuturesPositionSide {
  if (side !== 'LONG' && side !== 'SHORT') {
    throw new Error('positionSide must be LONG or SHORT');
  }
  return side;
}

export function validateFuturesLeverage(leverage: number, maxLeverage?: number): number {
  if (typeof leverage !== 'number' || !Number.isInteger(leverage) || leverage < 1) {
    throw new Error('Leverage must be a whole number of at least 1');
  }
  if (typeof maxLeverage === 'number' && maxLeverage >= 1 && leverage > maxLeverage) {
    throw new Error(`Leverage must be a whole number from 1 to ${maxLeverage}`);
  }
  return leverage;
}

function assertGatewaySuccess<TResponse>(body: any, _apiLabel?: string): TResponse {
  if (
    body &&
    typeof body === 'object' &&
    body.status !== undefined &&
    String(body.status) !== '1'
  ) {
    const apiStatus = String(body.status);
    const msg =
      typeof body.message === 'string' && body.message.trim().length > 0
        ? body.message.trim()
        : 'Request failed. Please try again.';
    const syntheticError: any = new Error(msg);
    syntheticError.response = {
      status: apiStatus === '3' ? 401 : 400,
      data: body,
    };
    throw syntheticError;
  }
  return body as TResponse;
}

function logAndTagGatewayError(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  apiLabel: string,
  endpoint: string,
  error: any,
  payload?: Record<string, any> | null,
) {
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  if (error && typeof error === 'object') {
    error._gatewayContext = {
      apiLabel,
      method,
      endpoint,
      url: fullUrl,
      payload: payload ?? null,
    };
  }
}

async function loggedGatewayGet<TResponse>(
  apiLabel: string,
  endpoint: string,
  headers?: Record<string, string>,
): Promise<TResponse> {
  try {
    const res = await gatewayClient.get<TResponse>(endpoint, headers ? { headers } : undefined);
    return assertGatewaySuccess<TResponse>(res.data, apiLabel);
  } catch (error: any) {
    logAndTagGatewayError('GET', apiLabel, endpoint, error, null);
    throw error;
  }
}

async function loggedGatewayDelete<TResponse>(
  apiLabel: string,
  endpoint: string,
  headers?: Record<string, string>,
): Promise<TResponse> {
  try {
    const res = await gatewayClient.delete<TResponse>(endpoint, headers ? { headers } : undefined);
    return assertGatewaySuccess<TResponse>(res.data, apiLabel);
  } catch (error: any) {
    logAndTagGatewayError('DELETE', apiLabel, endpoint, error, null);
    throw error;
  }
}

async function loggedGatewayMutation<TResponse>(
  method: 'post' | 'put' | 'patch',
  apiLabel: string,
  endpoint: string,
  payload: Record<string, any>,
  headers?: Record<string, string>,
): Promise<TResponse> {
  try {
    const res =
      method === 'put'
        ? await gatewayClient.put<TResponse>(endpoint, payload, headers ? { headers } : undefined)
        : method === 'patch'
          ? await gatewayClient.patch<TResponse>(endpoint, payload, headers ? { headers } : undefined)
          : await gatewayClient.post<TResponse>(endpoint, payload, headers ? { headers } : undefined);
    return assertGatewaySuccess<TResponse>(res.data, apiLabel);
  } catch (error: any) {
    logAndTagGatewayError(
      method === 'put' ? 'PUT' : method === 'patch' ? 'PATCH' : 'POST',
      apiLabel,
      endpoint,
      error,
      payload,
    );
    throw error;
  }
}

async function loggedGatewayPost<TResponse>(
  apiLabel: string,
  endpoint: string,
  payload: Record<string, any>,
  headers?: Record<string, string>,
): Promise<TResponse> {
  return loggedGatewayMutation<TResponse>('post', apiLabel, endpoint, payload, headers);
}

async function loggedGatewayPut<TResponse>(
  apiLabel: string,
  endpoint: string,
  payload: Record<string, any>,
  headers?: Record<string, string>,
): Promise<TResponse> {
  return loggedGatewayMutation<TResponse>('put', apiLabel, endpoint, payload, headers);
}

async function loggedGatewayPatch<TResponse>(
  apiLabel: string,
  endpoint: string,
  payload: Record<string, any>,
  headers?: Record<string, string>,
): Promise<TResponse> {
  return loggedGatewayMutation<TResponse>('patch', apiLabel, endpoint, payload, headers);
}

export async function signupStep1(payload: SignupStep1Request): Promise<SignupStep1Response> {
  return loggedGatewayPost<SignupStep1Response>(
    '1. SIGNUP STEP 1 (/user/signup)',
    '/user/signup',
    payload,
  );
}

export async function signupStep2(payload: SignupStep2Request): Promise<SignupStep2Response> {
  return loggedGatewayPost<SignupStep2Response>(
    '2. SIGNUP STEP 2 (/user/signup)',
    '/user/signup',
    payload,
  );
}

export async function loginStep1(payload: LoginStep1Request): Promise<LoginStep1Response> {
  return loggedGatewayPost<LoginStep1Response>(
    '3. LOGIN STEP 1 (/user/login)',
    '/user/login',
    payload,
  );
}

export async function loginStep2(payload: LoginStep2Request): Promise<LoginStep2Response> {
  return loggedGatewayPost<LoginStep2Response>(
    '4. LOGIN STEP 2 (/user/login)',
    '/user/login',
    payload,
  );
}

export async function forgotMpinStep1(
  payload: ForgotMpinStep1Request,
): Promise<ForgotMpinStep1Response> {
  return loggedGatewayPost<ForgotMpinStep1Response>(
    '5. FORGOT MPIN STEP 1 - SEND OTP (/user/forgot-mpin)',
    '/user/forgot-mpin',
    payload,
  );
}

export async function forgotMpinStep2(
  payload: ForgotMpinStep2Request,
): Promise<ForgotMpinStep2Response> {
  return loggedGatewayPost<ForgotMpinStep2Response>(
    '6. FORGOT MPIN STEP 2 - VERIFY OTP (/user/forgot-mpin)',
    '/user/forgot-mpin',
    payload,
  );
}

export async function forgotMpinStep3(
  payload: ForgotMpinStep3Request,
): Promise<ForgotMpinStep3Response> {
  return loggedGatewayPost<ForgotMpinStep3Response>(
    '7. FORGOT MPIN STEP 3 - SET NEW MPIN (/user/forgot-mpin)',
    '/user/forgot-mpin',
    payload,
  );
}

export const forgotPasswordStep1 = forgotMpinStep1;
export const forgotPasswordStep2 = forgotMpinStep2;
export const forgotPasswordStep3 = forgotMpinStep3;

export async function sendOtp(
  payload: SendOtpRequest,
  bearerToken?: string | null,
): Promise<SendOtpResponse> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<SendOtpResponse>(
    '8. RESEND OTP (/user/send-otp)',
    '/user/send-otp',
    payload,
    headers,
  );
}

export async function changeEmailStep1(
  payload: ChangeEmailStep1Request,
  bearerToken?: string | null,
): Promise<ChangeEmailStep1Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<ChangeEmailStep1Response>(
    '11. CHANGE EMAIL STEP 1 (/user/change-email)',
    '/user/change-email',
    payload,
    headers,
  );
}

export async function changeEmailStep2(
  payload: ChangeEmailStep2Request,
  bearerToken?: string | null,
): Promise<ChangeEmailStep2Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<ChangeEmailStep2Response>(
    '12. CHANGE EMAIL STEP 2 (/user/change-email)',
    '/user/change-email',
    payload,
    headers,
  );
}

export async function logoutUser(payload: LogoutRequest, bearerToken?: string | null): Promise<LogoutResponse> {
  const normalizedPayload: LogoutRequest = {
    all_devices: Boolean(payload.all_devices),
    device_type: payload.device_type,
    device_info: payload.device_info,
  };
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<LogoutResponse>(
    '8. LOGOUT (/user/logout)',
    '/user/logout',
    normalizedPayload,
    headers,
  );
}

export async function getProfileUser(bearerToken?: string | null): Promise<GetProfileResponse> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayGet<GetProfileResponse>(
    '9. GET PROFILE (/user/profile)',
    '/user/profile',
    headers,
  );
}

export async function getSecurityActivityUser(
  params?: GetSecurityActivityParams,
  bearerToken?: string | null,
): Promise<GetSecurityActivityResponse> {
  const queryParts: string[] = [];
  if (params?.page !== undefined) {
    const p = Math.max(1, Math.min(999999999, Math.floor(params.page)));
    queryParts.push(`page=${p}`);
  }
  if (params?.limit !== undefined) {
    const l = Math.max(1, Math.min(50, Math.floor(params.limit)));
    queryParts.push(`limit=${l}`);
  }
  if (params?.type) {
    queryParts.push(`type=${encodeURIComponent(params.type)}`);
  }

  const endpoint = queryParts.length > 0 ? `/user/activity?${queryParts.join('&')}` : '/user/activity';
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayGet<GetSecurityActivityResponse>(
    '10. SECURITY ACTIVITY (/user/activity)',
    endpoint,
    headers,
  );
}

export async function setup2FaUser(
  payload: Setup2FaRequest,
  bearerToken?: string | null,
): Promise<Setup2FaResponse> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<Setup2FaResponse>(
    '13. 2FA SETUP (/user/2fa/setup)',
    '/user/2fa/setup',
    payload,
    headers,
  );
}

export async function enable2FaUser(
  payload: Enable2FaRequest,
  bearerToken?: string | null,
): Promise<Enable2FaResponse> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<Enable2FaResponse>(
    '14. 2FA ENABLE (/user/2fa/enable)',
    '/user/2fa/enable',
    payload,
    headers,
  );
}

export async function disable2FaStep1(
  payload: Disable2FaStep1Request,
  bearerToken?: string | null,
): Promise<Disable2FaStep1Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<Disable2FaStep1Response>(
    '15. 2FA DISABLE STEP 1 (/user/2fa/disable)',
    '/user/2fa/disable',
    payload,
    headers,
  );
}

export async function disable2FaStep2(
  payload: Disable2FaStep2Request,
  bearerToken?: string | null,
): Promise<Disable2FaStep2Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<Disable2FaStep2Response>(
    '16. 2FA DISABLE STEP 2 (/user/2fa/disable)',
    '/user/2fa/disable',
    payload,
    headers,
  );
}

export async function regenerate2FaBackupCodesUser(
  payload: RegenerateBackupCodesRequest,
  bearerToken?: string | null,
): Promise<RegenerateBackupCodesResponse> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<RegenerateBackupCodesResponse>(
    '17. 2FA BACKUP CODES (/user/2fa/backup-codes)',
    '/user/2fa/backup-codes',
    payload,
    headers,
  );
}

export async function changeMpinStep1(
  payload: ChangeMpinStep1Request,
  bearerToken?: string | null,
): Promise<ChangeMpinStep1Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<ChangeMpinStep1Response>(
    '18. CHANGE MPIN STEP 1 (/user/change-mpin)',
    '/user/change-mpin',
    payload,
    headers,
  );
}

export async function changeMpinStep2(
  payload: ChangeMpinStep2Request,
  bearerToken?: string | null,
): Promise<ChangeMpinStep2Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<ChangeMpinStep2Response>(
    '19. CHANGE MPIN STEP 2 (/user/change-mpin)',
    '/user/change-mpin',
    payload,
    headers,
  );
}

export async function changePasswordStep1(
  payload: ChangePasswordStep1Request,
  bearerToken?: string | null,
): Promise<ChangePasswordStep1Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<ChangePasswordStep1Response>(
    '18. CHANGE PASSWORD STEP 1 (/user/change-password)',
    '/user/change-password',
    payload,
    headers,
  );
}

export async function changePasswordStep2(
  payload: ChangePasswordStep2Request,
  bearerToken?: string | null,
): Promise<ChangePasswordStep2Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<ChangePasswordStep2Response>(
    '19. CHANGE PASSWORD STEP 2 (/user/change-password)',
    '/user/change-password',
    payload,
    headers,
  );
}

export async function changeMobileStep1(
  payload: ChangeMobileStep1Request,
  bearerToken?: string | null,
): Promise<ChangeMobileStep1Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<ChangeMobileStep1Response>(
    '22. CHANGE MOBILE STEP 1 (/user/change-mobile)',
    '/user/change-mobile',
    payload,
    headers,
  );
}

export async function changeMobileStep2(
  payload: ChangeMobileStep2Request,
  bearerToken?: string | null,
): Promise<ChangeMobileStep2Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<ChangeMobileStep2Response>(
    '23. CHANGE MOBILE STEP 2 (/user/change-mobile)',
    '/user/change-mobile',
    payload,
    headers,
  );
}

export async function updateProfileNameUser(
  payload: UpdateProfileNameRequest,
  bearerToken?: string | null,
): Promise<UpdateProfileNameResponse> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPut<UpdateProfileNameResponse>(
    '24. UPDATE PROFILE NAME (/user/profile)',
    '/user/profile',
    payload,
    headers,
  );
}

export async function setAntiPhishingStep1(
  payload: AntiPhishingStep1Request,
  bearerToken?: string | null,
): Promise<AntiPhishingStep1Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<AntiPhishingStep1Response>(
    '25. ANTI-PHISHING STEP 1 (/user/anti-phishing-code)',
    '/user/anti-phishing-code',
    payload,
    headers,
  );
}

export async function setAntiPhishingStep2(
  payload: AntiPhishingStep2Request,
  bearerToken?: string | null,
): Promise<AntiPhishingStep2Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<AntiPhishingStep2Response>(
    '26. ANTI-PHISHING STEP 2 (/user/anti-phishing-code)',
    '/user/anti-phishing-code',
    payload,
    headers,
  );
}

export async function setWithdrawalPasswordStep1(
  payload: WithdrawalPasswordStep1Request,
  bearerToken?: string | null,
): Promise<WithdrawalPasswordStep1Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<WithdrawalPasswordStep1Response>(
    '27. WITHDRAWAL PASSWORD STEP 1 (/user/withdrawal-password)',
    '/user/withdrawal-password',
    payload,
    headers,
  );
}

export async function setWithdrawalPasswordStep2(
  payload: WithdrawalPasswordStep2Request,
  bearerToken?: string | null,
): Promise<WithdrawalPasswordStep2Response> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayPost<WithdrawalPasswordStep2Response>(
    '28. WITHDRAWAL PASSWORD STEP 2 (/user/withdrawal-password)',
    '/user/withdrawal-password',
    payload,
    headers,
  );
}

function formatSessionDeviceLabel(raw: any): string {
  if (typeof raw?.device === 'string' && raw.device.trim().length > 0) {
    return raw.device.trim();
  }
  const info = raw?.device_info && typeof raw.device_info === 'object' ? raw.device_info : null;
  if (info) {
    const parts = [
      info.browser || info.model || info.device_name || info.name,
      info.os || info.platform,
    ].filter((v) => typeof v === 'string' && v.trim().length > 0);
    if (parts.length > 0) return parts.join(' · ');
  }
  if (typeof raw?.device_name === 'string' && raw.device_name.trim().length > 0) {
    return raw.device_name.trim();
  }
  if (typeof raw?.device_type === 'string' && raw.device_type.trim().length > 0) {
    const t = raw.device_type.trim();
    return t.charAt(0).toUpperCase() + t.slice(1) + ' device';
  }
  return 'Active session';
}

function normalizeUserSession(raw: any): UserSessionItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const sessionId = String(raw.session_id ?? raw.id ?? '').trim();
  if (!sessionId) return null;

  return {
    session_id: sessionId,
    device: formatSessionDeviceLabel(raw),
    device_type: raw.device_type ?? null,
    ip: raw.ip ?? raw.ip_address ?? null,
    location: raw.location ?? null,
    is_current: Boolean(raw.is_current ?? raw.current ?? raw.isCurrent),
    last_active_at:
      raw.last_active_at ??
      raw.last_activity_at ??
      raw.last_used_at ??
      raw.updated_at ??
      raw.created_at ??
      null,
    created_at: raw.created_at ?? null,
  };
}

export async function getUserSessions(
  bearerToken?: string | null,
): Promise<GetSessionsResponse> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  const raw = await loggedGatewayGet<any>(
    '20. LIST LOGGED-IN DEVICES (/user/sessions)',
    '/user/sessions',
    headers,
  );
  const rawList = Array.isArray(raw?.data?.sessions)
    ? raw.data.sessions
    : Array.isArray(raw?.data?.items)
      ? raw.data.items
      : Array.isArray(raw?.data)
        ? raw.data
        : Array.isArray(raw?.sessions)
          ? raw.sessions
          : [];

  const sessions = rawList
    .map(normalizeUserSession)
    .filter((item: UserSessionItem | null): item is UserSessionItem => item !== null)
    .sort((a: UserSessionItem, b: UserSessionItem) => Number(b.is_current) - Number(a.is_current));

  return {
    status: String(raw?.status ?? '1'),
    message: typeof raw?.message === 'string' ? raw.message : undefined,
    sessions,
    raw,
  };
}

export async function revokeSessionUser(
  sessionId: string,
  bearerToken?: string | null,
): Promise<RevokeSessionResponse> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  return loggedGatewayDelete<RevokeSessionResponse>(
    `21. LOG OUT ONE DEVICE (/user/sessions/${sessionId})`,
    `/user/sessions/${encodeURIComponent(sessionId)}`,
    headers,
  );
}

/**
 * Ensures the logged-in user has a futures engine account (creates it on the first call).
 * GET {{base_url}}/futures/account
 * Safe to call any number of times.
 */
export async function setupFuturesAccount(
  bearerToken?: string | null,
): Promise<FuturesAccountResponse> {
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;
  const raw = await loggedGatewayGet<any>(
    '29. SETUP FUTURES ACCOUNT (/futures/account)',
    '/futures/account',
    headers,
  );
  const dataObj =
    raw?.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
      ? raw.data
      : {};
  const ready = Boolean(dataObj?.ready ?? raw?.ready);

  return {
    status: raw?.status != null ? String(raw.status) : undefined,
    message: typeof raw?.message === 'string' ? raw.message : undefined,
    ready,
    data: dataObj,
    raw,
  };
}

function parseFiniteBalance(val: any): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  if (typeof val === 'string') {
    const cleaned = val.replace(/,/g, '').trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function pickFirstFinite(source: Record<string, any> | null | undefined, keys: string[]): number | null {
  if (!source || typeof source !== 'object') return null;
  for (const key of keys) {
    const n = parseFiniteBalance(source[key]);
    if (n !== null) {
      return n;
    }
  }
  return null;
}

function normalizeFuturesWalletPayload(
  raw: any,
  marginAsset: FuturesMarginAsset,
): FuturesWalletData {
  const root =
    raw?.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
      ? raw.data
      : raw && typeof raw === 'object'
        ? raw
        : {};

  const listCandidate = Array.isArray(root?.coins)
    ? root.coins
    : Array.isArray(root?.wallets)
      ? root.wallets
      : Array.isArray(root?.balances)
        ? root.balances
        : Array.isArray(raw?.data)
          ? raw.data
          : null;

  let item: Record<string, any> =
    root?.wallet && typeof root.wallet === 'object'
      ? root.wallet
      : root?.account && typeof root.account === 'object'
        ? root.account
        : root;

  if (listCandidate && listCandidate.length > 0) {
    const matched = listCandidate.find((entry: any) => {
      const entryAsset = String(
        entry?.marginAsset ?? entry?.asset ?? entry?.currency ?? entry?.coin ?? '',
      ).toUpperCase();
      return entryAsset === marginAsset;
    });
    if (matched && typeof matched === 'object') {
      item = matched;
    } else if (listCandidate[0] && typeof listCandidate[0] === 'object') {
      item = listCandidate[0];
    }
  }

  const parsedAvailable = pickFirstFinite(item, [
    'availableBalance',
    'available_balance',
    'available',
    'availableMargin',
    'available_margin',
    'crossAvailableBalance',
    'free',
  ]) ?? pickFirstFinite(root, ['availableBalance', 'available_balance', 'available']);

  const parsedInr = pickFirstFinite(item, [
    'inrBalance',
    'inr_balance',
  ]) ?? pickFirstFinite(root, ['inrBalance', 'inr_balance']);

  const parsedWallet = pickFirstFinite(item, [
    'walletBalance',
    'wallet_balance',
    'inrBalance',
    'balance',
    'totalBalance',
    'total_balance',
    'crossWalletBalance',
    'cross_wallet_balance',
  ]) ?? pickFirstFinite(root, ['walletBalance', 'wallet_balance', 'inrBalance', 'balance', 'totalBalance']);

  const parsedMargin = pickFirstFinite(item, [
    'marginBalance',
    'margin_balance',
    'totalMarginBalance',
    'total_margin_balance',
  ]) ?? pickFirstFinite(root, ['marginBalance', 'margin_balance', 'totalMarginBalance']);

  const parsedLocked = pickFirstFinite(item, [
    'lockedBalance',
    'locked_balance',
    'locked',
    'inOpenPositions',
    'in_open_positions',
    'usedMargin',
    'used_margin',
    'positionMargin',
    'position_margin',
    'marginUsed',
    'orderMargin',
  ]) ?? pickFirstFinite(root, ['lockedBalance', 'locked_balance', 'locked', 'usedMargin']);

  const lockedBalanceIsolated =
    pickFirstFinite(item, ['lockedBalanceIsolated', 'locked_balance_isolated']) ?? 0;
  const lockedBalanceCross =
    pickFirstFinite(item, ['lockedBalanceCross', 'locked_balance_cross']) ?? 0;
  const maintenanceMargin =
    pickFirstFinite(item, ['maintenanceMargin', 'maintenance_margin']) ?? 0;
  const unrealisedPnlCross =
    pickFirstFinite(item, ['unrealisedPnlCross', 'unrealizedPnlCross']) ?? 0;
  const unrealisedPnlIsolated =
    pickFirstFinite(item, ['unrealisedPnlIsolated', 'unrealizedPnlIsolated']) ?? 0;
  const pnlPercentCross = pickFirstFinite(item, ['pnlPercentCross']) ?? 0;
  const pnlPercentIsolated = pickFirstFinite(item, ['pnlPercentIsolated']) ?? 0;

  const parsedWithdrawable = pickFirstFinite(item, [
    'withdrawableBalance',
    'withdrawable_balance',
    'maxWithdrawableBalance',
    'max_withdrawable_balance',
    'withdrawable',
    'maxWithdrawAmount',
    'max_withdraw_amount',
    'availableWithdraw',
  ]) ?? pickFirstFinite(root, ['withdrawableBalance', 'maxWithdrawableBalance', 'withdrawable', 'maxWithdrawAmount']);

  const maxWithdrawableBalance =
    pickFirstFinite(item, ['maxWithdrawableBalance', 'max_withdrawable_balance']) ??
    parsedWithdrawable ??
    0;

  const parsedUnrealized = pickFirstFinite(item, [
    'unrealizedPnl',
    'unrealized_pnl',
    'unrealisedPnl',
    'unRealizedProfit',
    'crossUnPnl',
    'pnl',
  ]) ??
    pickFirstFinite(root, ['unrealizedPnl', 'unrealized_pnl', 'unRealizedProfit']) ??
    unrealisedPnlCross + unrealisedPnlIsolated;

  const walletBalance = parsedWallet ?? parsedInr ?? parsedMargin ?? parsedAvailable ?? 0;
  const inrBalance = parsedInr ?? walletBalance;
  const lockedBalance = parsedLocked ?? 0;
  const availableBalance =
    parsedAvailable ?? Math.max(0, (parsedInr ?? walletBalance) - lockedBalance);
  const marginBalance = parsedMargin ?? walletBalance;
  const withdrawableBalance = parsedWithdrawable ?? availableBalance;

  const resolvedAssetRaw = String(
    item?.marginAsset ?? root?.marginAsset ?? item?.asset ?? item?.currency ?? marginAsset,
  ).trim();
  const resolvedAsset: FuturesMarginAsset =
    resolvedAssetRaw === 'USDT' ? 'USDT' : resolvedAssetRaw === 'INR' ? 'INR' : marginAsset;

  return {
    marginAsset: resolvedAsset,
    availableBalance,
    walletBalance,
    inrBalance,
    marginBalance,
    lockedBalance,
    lockedBalanceIsolated,
    lockedBalanceCross,
    withdrawableBalance,
    maxWithdrawableBalance,
    maintenanceMargin,
    unrealizedPnl: parsedUnrealized,
    unrealisedPnlCross,
    unrealisedPnlIsolated,
    pnlPercentCross,
    pnlPercentIsolated,
    raw,
  };
}

export function formatFuturesWalletAmount(
  amount: number | null | undefined,
  marginAsset: FuturesMarginAsset = 'INR',
): string {
  const safeVal = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  if (marginAsset === 'INR') {
    return `₹${safeVal.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  const hasSubCentDecimals = Math.abs(safeVal * 100 - Math.round(safeVal * 100)) > 0.0001;
  return `$${safeVal.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: hasSubCentDecimals ? 4 : 2,
  })}`;
}

/**
 * Reads the logged-in user's INR futures wallet balances.
 * GET {{base_url}}/futures/wallet
 */
export async function getFuturesWallet(params?: {
  marginAsset?: FuturesMarginAsset;
  bearerToken?: string | null;
}): Promise<FuturesWalletResponse> {
  const asset: FuturesMarginAsset = 'INR';
  const endpoint = '/futures/wallet';
  const apiLabel = '30. FUTURES WALLET INR (/futures/wallet)';
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    params?.bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  const raw = await loggedGatewayGet<any>(apiLabel, endpoint, headers);
  const normalized = normalizeFuturesWalletPayload(raw, asset);
  return {
    status: raw?.status != null ? String(raw.status) : undefined,
    message: typeof raw?.message === 'string' ? raw.message : undefined,
    data: normalized,
    raw,
  };
}

function normalizeFuturesPositionMode(
  raw: any,
  fallbackMode: FuturesPositionMode = 'ONE_WAY',
): FuturesPositionMode {
  const candidate = String(
    raw?.data?.positionMode ??
    raw?.data?.mode ??
    raw?.positionMode ??
    raw?.mode ??
    '',
  )
    .trim()
    .toUpperCase();
  if (candidate === 'HEDGE') return 'HEDGE';
  if (candidate === 'ONE_WAY') return 'ONE_WAY';
  return fallbackMode;
}

async function executePositionModeRequest(
  _method: 'GET' | 'PUT',
  bearerToken: string | null | undefined,
  _payload: { positionMode: FuturesPositionMode } | null,
  runner: (endpoint: string, headers?: Record<string, string>) => Promise<any>,
): Promise<any> {
  const endpoint = '/futures/position-mode';
  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  return runner(endpoint, headers);
}

/**
 * Reads the logged-in user's futures position mode (ONE_WAY or HEDGE).
 * GET {{base_url}}/futures/position-mode
 */
export async function getFuturesPositionMode(
  bearerToken?: string | null,
): Promise<FuturesPositionModeResponse> {
  const raw = await executePositionModeRequest('GET', bearerToken, null, (endpoint, headers) =>
    loggedGatewayGet<any>(
      '32. GET FUTURES POSITION MODE (/futures/position-mode)',
      endpoint,
      headers,
    ),
  );
  const positionMode = normalizeFuturesPositionMode(raw, 'ONE_WAY');
  return {
    status: raw?.status != null ? String(raw.status) : undefined,
    message: typeof raw?.message === 'string' ? raw.message : undefined,
    data: { positionMode },
    raw,
  };
}

/**
 * Switches between ONE_WAY and HEDGE position mode.
 * PUT {{base_url}}/futures/position-mode
 * Body: { positionMode: 'ONE_WAY' | 'HEDGE' } (no other keys allowed)
 */
export async function changeFuturesPositionMode(
  positionMode: FuturesPositionMode,
  bearerToken?: string | null,
): Promise<FuturesPositionModeResponse> {
  const validMode = validateFuturesPositionMode(positionMode);
  const payload = { positionMode: validMode };
  const raw = await executePositionModeRequest('PUT', bearerToken, payload, (endpoint, headers) =>
    loggedGatewayPut<any>(
      '33. CHANGE FUTURES POSITION MODE (/futures/position-mode)',
      endpoint,
      payload,
      headers,
    ),
  );
  const resolvedMode = normalizeFuturesPositionMode(raw, validMode);
  return {
    status: raw?.status != null ? String(raw.status) : undefined,
    message: typeof raw?.message === 'string' ? raw.message : undefined,
    data: { positionMode: resolvedMode },
    raw,
  };
}

function parseOptionalMarginMode(val: any): FuturesMarginMode | undefined {
  const s = String(val ?? '').trim().toUpperCase();
  if (s === 'ISOLATED') return 'ISOLATED';
  if (s === 'CROSS') return 'CROSS';
  return undefined;
}

function parsePositiveInt(val: any): number | undefined {
  const n = typeof val === 'number' ? val : Number(val);
  if (Number.isFinite(n) && n >= 1) {
    return Math.round(n);
  }
  return undefined;
}

function normalizeFuturesPairPreference(
  raw: any,
  fallbackSymbol: string,
  fallbackMarginMode: FuturesMarginMode = 'CROSS',
  fallbackLeverage = 20,
): FuturesPairPreferenceData {
  const root =
    raw?.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
      ? raw.data
      : raw && typeof raw === 'object'
        ? raw
        : {};
  const item =
    root?.preference && typeof root.preference === 'object'
      ? root.preference
      : root?.pairPreference && typeof root.pairPreference === 'object'
        ? root.pairPreference
        : root;

  const list = Array.isArray(root?.preferences)
    ? root.preferences
    : Array.isArray(raw?.data)
      ? raw.data
      : null;

  const longSideObj =
    item?.long && typeof item.long === 'object'
      ? item.long
      : list?.find((x: any) => String(x?.positionSide || '').toUpperCase() === 'LONG');
  const shortSideObj =
    item?.short && typeof item.short === 'object'
      ? item.short
      : list?.find((x: any) => String(x?.positionSide || '').toUpperCase() === 'SHORT');

  const itemPosSide = String(item?.positionSide ?? root?.positionSide ?? '')
    .trim()
    .toUpperCase();
  const longMarginMode = parseOptionalMarginMode(
    item?.longMarginMode ??
      longSideObj?.marginMode ??
      (itemPosSide === 'LONG' || !itemPosSide ? item?.marginMode : undefined),
  );
  const shortMarginMode = parseOptionalMarginMode(
    item?.shortMarginMode ??
      shortSideObj?.marginMode ??
      (itemPosSide === 'SHORT' || !itemPosSide ? item?.marginMode : undefined),
  );
  const longLeverage = parsePositiveInt(
    item?.longLeverage ??
      longSideObj?.leverage ??
      (itemPosSide === 'LONG' || !itemPosSide ? item?.leverage : undefined),
  );
  const shortLeverage = parsePositiveInt(
    item?.shortLeverage ??
      shortSideObj?.leverage ??
      (itemPosSide === 'SHORT' || !itemPosSide ? item?.leverage : undefined),
  );

  const marginMode =
    parseOptionalMarginMode(item?.marginMode ?? root?.marginMode) ??
    longMarginMode ??
    shortMarginMode ??
    fallbackMarginMode;
  const leverage =
    parsePositiveInt(item?.leverage ?? root?.leverage) ??
    longLeverage ??
    shortLeverage ??
    fallbackLeverage;
  const maxLeverage = parsePositiveInt(item?.maxLeverage ?? root?.maxLeverage);

  return {
    symbol: String(item?.symbol ?? root?.symbol ?? fallbackSymbol).toUpperCase(),
    marginMode,
    leverage,
    ...(longMarginMode ? { longMarginMode } : {}),
    ...(longLeverage ? { longLeverage } : {}),
    ...(shortMarginMode ? { shortMarginMode } : {}),
    ...(shortLeverage ? { shortLeverage } : {}),
    ...(maxLeverage ? { maxLeverage } : {}),
    raw,
  };
}

async function executePairPreferenceRequest(options: {
  method: 'GET' | 'PUT';
  endpoint: string;
  apiLabel: string;
  body: SetFuturesPairPreferenceRequest | null;
  bearerToken?: string | null;
}): Promise<any> {
  const fullUrl = `${GATEWAY_BASE_URL}${options.endpoint}`;
  const effectiveToken =
    options.bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;
  const tag = `${options.method} PAIR PREFERENCE`;

  console.log(`➡️ [${tag} REQUEST]`, {
    method: options.method,
    url: fullUrl,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
    body: options.body,
  });

  try {
    const raw =
      options.method === 'PUT'
        ? await loggedGatewayPut<any>(options.apiLabel, options.endpoint, options.body || {}, headers)
        : await loggedGatewayGet<any>(options.apiLabel, options.endpoint, headers);
    return raw;
  } catch (error: any) {
    console.error(`❌ [${tag} ERROR]`, {
      method: options.method,
      url: fullUrl,
      requestBody: options.body,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

/**
 * Reads the logged-in user's margin mode and leverage settings for one pair.
 * GET {{base_url}}/futures/preference?symbol=BTCUSDT
 */
export async function getFuturesPreference(
  symbol: string,
  bearerToken?: string | null,
): Promise<FuturesPairPreferenceResponse> {
  const validSymbol = validateFuturesSymbol(symbol);
  const endpoint = `/futures/preference?symbol=${encodeURIComponent(validSymbol)}`;
  const raw = await executePairPreferenceRequest({
    method: 'GET',
    endpoint,
    apiLabel: `34. GET FUTURES PAIR PREFERENCE (${endpoint})`,
    body: null,
    bearerToken,
  });
  const data = normalizeFuturesPairPreference(raw, validSymbol);
  console.log('✅ [GET PAIR PREFERENCE RESPONSE]', {
    method: 'GET',
    url: `${GATEWAY_BASE_URL}${endpoint}`,
    symbol: validSymbol,
    status: raw?.status,
    message: raw?.message,
    oneWay: {
      marginMode: data.marginMode,
      leverage: data.leverage,
    },
    hedge: {
      long: {
        marginMode: data.longMarginMode ?? data.marginMode,
        leverage: data.longLeverage ?? data.leverage,
      },
      short: {
        marginMode: data.shortMarginMode ?? data.marginMode,
        leverage: data.shortLeverage ?? data.leverage,
      },
    },
    maxLeverage: data.maxLeverage ?? null,
    parsedData: data,
    raw,
  });
  return {
    status: raw?.status != null ? String(raw.status) : undefined,
    message: typeof raw?.message === 'string' ? raw.message : undefined,
    data,
    raw,
  };
}

/**
 * Sets margin mode (ISOLATED or CROSS) for one pair.
 * PUT {{base_url}}/futures/preference
 * Body: { symbol, marginMode }
 */
export async function setFuturesPreference(
  payload: SetFuturesPairPreferenceRequest,
  bearerToken?: string | null,
  fallbackLeverage = 20,
): Promise<FuturesPairPreferenceResponse> {
  const endpoint = '/futures/preference';
  const validSymbol = validateFuturesSymbol(payload.symbol);
  const validMarginMode = validateFuturesMarginMode(payload.marginMode);

  const body: SetFuturesPairPreferenceRequest = {
    symbol: validSymbol,
    marginMode: validMarginMode,
  };

  const raw = await executePairPreferenceRequest({
    method: 'PUT',
    endpoint,
    apiLabel: '35. SET FUTURES PAIR PREFERENCE (/futures/preference)',
    body,
    bearerToken,
  });
  const data = normalizeFuturesPairPreference(raw, validSymbol, validMarginMode, fallbackLeverage);
  console.log('✅ [PUT PAIR PREFERENCE RESPONSE]', {
    method: 'PUT',
    url: `${GATEWAY_BASE_URL}${endpoint}`,
    requestBody: body,
    status: raw?.status,
    message: raw?.message,
    parsedData: data,
    raw,
  });
  return {
    status: raw?.status != null ? String(raw.status) : undefined,
    message: typeof raw?.message === 'string' ? raw.message : undefined,
    data,
    raw,
  };
}

/**
 * Changes only the leverage for one pair (and positionSide in HEDGE mode).
 * PUT {{base_url}}/futures/leverage
 * Body: { symbol, leverage, positionSide? }
 */
export async function setFuturesLeverage(
  payload: SetFuturesLeverageRequest,
  bearerToken?: string | null,
): Promise<FuturesPairPreferenceResponse> {
  const endpoint = '/futures/leverage';
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;
  const validSymbol = validateFuturesSymbol(payload.symbol);
  const validLeverage = validateFuturesLeverage(payload.leverage);
  const validPositionSide = payload.positionSide
    ? validateFuturesPositionSide(payload.positionSide)
    : undefined;

  const body: SetFuturesLeverageRequest = {
    symbol: validSymbol,
    leverage: validLeverage,
    ...(validPositionSide ? { positionSide: validPositionSide } : {}),
  };

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  console.log('➡️ [SET LEVERAGE REQUEST]', {
    method: 'PUT',
    url: fullUrl,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
    body,
  });

  try {
    const raw = await loggedGatewayPut<any>(
      '36. SET FUTURES LEVERAGE (/futures/leverage)',
      endpoint,
      body,
      headers,
    );
    const data = normalizeFuturesPairPreference(raw, validSymbol, 'CROSS', validLeverage);
    console.log('✅ [SET LEVERAGE RESPONSE]', {
      method: 'PUT',
      url: fullUrl,
      requestBody: body,
      status: raw?.status,
      message: raw?.message,
      parsedData: data,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [SET LEVERAGE ERROR]', {
      method: 'PUT',
      url: fullUrl,
      requestBody: body,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

function parseFiniteNumber(val: any): number | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : undefined;
}

function normalizeFuturesLeverageBrackets(
  raw: any,
  fallbackSymbol: string,
): FuturesLeverageBracketsData {
  const root =
    raw?.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
      ? raw.data
      : raw && typeof raw === 'object' && !Array.isArray(raw)
        ? raw
        : {};

  const listCandidate = Array.isArray(raw?.data)
    ? raw.data
    : Array.isArray(root?.brackets)
      ? root.brackets
      : Array.isArray(root?.leverageBrackets)
        ? root.leverageBrackets
        : Array.isArray(root?.tiers)
          ? root.tiers
          : Array.isArray(raw?.brackets)
            ? raw.brackets
            : Array.isArray(raw)
              ? raw
              : [];

  const brackets: FuturesLeverageBracket[] = listCandidate
    .filter((item: any) => item && typeof item === 'object')
    .map((item: any, idx: number): FuturesLeverageBracket => {
      const maxLeverage =
        parsePositiveInt(item?.initialLeverage ?? item?.maxLeverage ?? item?.leverage) ?? 1;
      const bracket = parsePositiveInt(item?.bracket ?? item?.tier ?? item?.id) ?? idx + 1;
      const notionalFloor = parseFiniteNumber(
        item?.notionalFloor ?? item?.minNotional ?? item?.floor ?? item?.notionalMin,
      );
      const notionalCap = parseFiniteNumber(
        item?.notionalCap ?? item?.maxNotional ?? item?.cap ?? item?.notionalMax,
      );
      const maintMarginRatio = parseFiniteNumber(
        item?.maintMarginRatio ??
        item?.maintenanceMarginRatio ??
        item?.maintMarginRate ??
        item?.mmr,
      );
      const cum = parseFiniteNumber(
        item?.cum ?? item?.cumFastMaintAmount ?? item?.maintenanceAmount,
      );

      return {
        bracket,
        maxLeverage,
        ...(notionalFloor !== undefined ? { notionalFloor } : {}),
        ...(notionalCap !== undefined ? { notionalCap } : {}),
        ...(maintMarginRatio !== undefined ? { maintMarginRatio } : {}),
        ...(cum !== undefined ? { cum } : {}),
        raw: item,
      };
    });

  const highestFromBrackets = brackets.reduce(
    (max, item) => (item.maxLeverage > max ? item.maxLeverage : max),
    0,
  );
  const maxLeverage =
    (highestFromBrackets >= 1 ? highestFromBrackets : undefined) ??
    parsePositiveInt(root?.maxLeverage ?? raw?.maxLeverage) ??
    100;

  return {
    symbol: String(root?.symbol ?? fallbackSymbol).toUpperCase(),
    maxLeverage,
    brackets,
    raw,
  };
}

/**
 * Fetches a pair's leverage brackets (highest leverage per notional range and maintenance margin ratio).
 * GET {{base_url}}/futures/symbols/:symbol/leverage-brackets
 * Auth: None (public)
 */
export async function getFuturesLeverageBrackets(
  symbol: string,
): Promise<FuturesLeverageBracketsResponse> {
  const validSymbol = validateFuturesSymbol(symbol);
  const apiLabel = `37. GET FUTURES LEVERAGE BRACKETS (/futures/symbols/${validSymbol}/leverage-brackets)`;
  const endpoint = `/futures/symbols/${encodeURIComponent(validSymbol)}/leverage-brackets`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  console.log('➡️ [GET LEVERAGE BRACKETS REQUEST]', {
    method: 'GET',
    url: fullUrl,
    symbol: validSymbol,
    auth: 'none (public)',
  });

  try {
    const res = await publicGatewayClient.get<any>(endpoint);
    const raw = assertGatewaySuccess<any>(res.data, apiLabel);
    const data = normalizeFuturesLeverageBrackets(raw, validSymbol);

    console.log('✅ [GET LEVERAGE BRACKETS RESPONSE]', {
      method: 'GET',
      url: fullUrl,
      symbol: data.symbol,
      status: raw?.status,
      message: raw?.message,
      maxLeverage: data.maxLeverage,
      bracketsCount: data.brackets.length,
      brackets: data.brackets,
      raw,
    });

    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data,
      raw,
    };
  } catch (error: any) {
    logAndTagGatewayError('GET', apiLabel, endpoint, error, null);
    console.error('❌ [GET LEVERAGE BRACKETS ERROR]', {
      method: 'GET',
      url: fullUrl,
      symbol: validSymbol,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

async function executeIdempotentDepositPost<TResponse extends { idempotencyKey: string }>(
  options: {
    endpoint: string;
    apiLabel: string;
    logTag: string;
    enableInfoLogs?: boolean;
    body: Record<string, any>;
    idempotencyKey?: string;
    bearerToken?: string | null;
  },
): Promise<{
  status?: string;
  message?: string;
  data: any;
  idempotencyKey: string;
  raw: any;
}> {
  const idempotencyKey = (options.idempotencyKey || generateUuidV4()).trim();
  const effectiveToken =
    options.bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers: Record<string, string> = {
    'Idempotency-Key': idempotencyKey,
    'Content-Type': 'application/json',
    ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
  };

  const raw = await loggedGatewayPost<any>(options.apiLabel, options.endpoint, options.body, headers);
  return {
    status: raw?.status != null ? String(raw.status) : undefined,
    message: typeof raw?.message === 'string' ? raw.message : undefined,
    data: raw?.data ?? raw,
    idempotencyKey,
    raw,
  };
}

/**
 * Credits the user's spot wallet via deposit.
 * POST {{base_url}}/futures/spot-wallet/deposit
 * Requires Idempotency-Key header (UUID v4) + Authorization: Bearer <token>
 * Body: { assetId, amount }
 */
export async function spotWalletDeposit(
  params: {
    assetId: number;
    amount: string;
    idempotencyKey?: string;
  },
  bearerToken?: string | null,
): Promise<SpotWalletDepositResponse> {
  if (!Number.isInteger(params.assetId) || params.assetId < 1) {
    throw new Error('Invalid assetId');
  }
  const numericAmount = Number(String(params.amount || '').replace(/,/g, '').trim());
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error('Amount must be greater than 0');
  }

  return executeIdempotentDepositPost<SpotWalletDepositResponse>({
    endpoint: '/futures/spot-wallet/deposit',
    apiLabel: '38. SPOT WALLET DEPOSIT (/futures/spot-wallet/deposit)',
    logTag: 'SPOT WALLET DEPOSIT',
    body: {
      assetId: params.assetId,
      amount: numericAmount.toFixed(2),
    },
    idempotencyKey: params.idempotencyKey,
    bearerToken,
  });
}

/**
 * Transfers balance from Spot Wallet to Futures Wallet.
 * POST {{base_url}}/futures/deposit
 * Requires Idempotency-Key header (UUID v4) + Authorization: Bearer <token>
 * Body: { amount: number, marginAsset: 'INR' | 'USDT' }
 */
export async function futuresDeposit(
  params: {
    amount: number;
    marginAsset: FuturesMarginAsset;
    idempotencyKey?: string;
  },
  bearerToken?: string | null,
): Promise<FuturesDepositResponse> {
  const validAsset = validateFuturesMarginAsset(params.marginAsset);
  const numericAmount = typeof params.amount === 'number' ? params.amount : Number(params.amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error('Amount must be greater than 0');
  }

  return executeIdempotentDepositPost<FuturesDepositResponse>({
    endpoint: '/futures/deposit',
    apiLabel: '39. FUTURES DEPOSIT (/futures/deposit)',
    logTag: 'FUTURES DEPOSIT',
    enableInfoLogs: true,
    body: {
      amount: Number(numericAmount.toFixed(2)),
      marginAsset: validAsset,
    },
    idempotencyKey: params.idempotencyKey,
    bearerToken,
  });
}

function validatePositiveOrderNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 1e15) {
    throw new Error(`${fieldName} must be a positive number`);
  }
  const str = value.toString();
  const expMatch = str.match(/[eE]([+-]?\d+)$/);
  if (expMatch) {
    const exp = parseInt(expMatch[1], 10);
    if (exp < -30 || exp > 30) {
      throw new Error(`${fieldName} must be a positive number`);
    }
  }
  return value;
}

function validateOrderSide(side: string): FuturesOrderSide {
  if (side !== 'BUY' && side !== 'SELL') {
    throw new Error('side must be BUY or SELL');
  }
  return side;
}

function validateOrderType(type: string): FuturesOrderType {
  if (
    type !== 'MARKET' &&
    type !== 'LIMIT' &&
    type !== 'STOP_MARKET' &&
    type !== 'STOP_LIMIT'
  ) {
    throw new Error('type must be MARKET, LIMIT, STOP_MARKET or STOP_LIMIT');
  }
  return type;
}

function validateOrderPlaceType(placeType: string): FuturesOrderPlaceType {
  if (placeType !== 'ORDER_FORM' && placeType !== 'POSITION') {
    throw new Error('placeType must be ORDER_FORM or POSITION');
  }
  return placeType;
}

/**
 * Places a futures order (MARKET, LIMIT, STOP_MARKET or STOP_LIMIT).
 * POST {{base_url}}/futures/orders (empty query string)
 * Idempotency-Key header becomes the order's clientOrderId (never retried automatically).
 */
export async function placeFuturesOrder(
  payload: PlaceFuturesOrderRequest,
  options?: { idempotencyKey?: string },
  bearerToken?: string | null,
): Promise<PlaceFuturesOrderResponse> {
  const endpoint = '/futures/orders';
  const apiLabel = '40. PLACE FUTURES ORDER (/futures/orders)';
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid request body');
  }

  const validSymbol = validateFuturesSymbol(payload.symbol);
  const validSide = validateOrderSide(payload.side);
  const validType = validateOrderType(payload.type);
  const validPlaceType =
    payload.placeType !== undefined ? validateOrderPlaceType(payload.placeType) : undefined;

  if (payload.reduceOnly !== undefined && typeof payload.reduceOnly !== 'boolean') {
    throw new Error('reduceOnly must be true or false');
  }
  if (validPlaceType === 'POSITION' && payload.reduceOnly === false) {
    throw new Error('placeType POSITION always reduces a position, so reduceOnly cannot be false');
  }

  const isReducing = payload.reduceOnly === true || validPlaceType === 'POSITION';
  if (isReducing && validType !== 'MARKET' && validType !== 'LIMIT') {
    throw new Error('An order that only reduces a position must be MARKET or LIMIT');
  }

  let validQuantity: number | undefined;
  if (payload.quantity !== undefined) {
    validQuantity = validatePositiveOrderNumber(payload.quantity, 'quantity');
  } else if (!isReducing) {
    throw new Error('quantity is required unless the order only reduces a position');
  }

  let validPrice: number | undefined;
  if (validType === 'LIMIT' || validType === 'STOP_LIMIT') {
    if (payload.price === undefined) {
      throw new Error('price is required for LIMIT and STOP_LIMIT orders');
    }
    validPrice = validatePositiveOrderNumber(payload.price, 'price');
  } else if (payload.price !== undefined) {
    throw new Error('price can only be set on LIMIT and STOP_LIMIT orders');
  }

  let validStopPrice: number | undefined;
  if (validType === 'STOP_MARKET' || validType === 'STOP_LIMIT') {
    if (payload.stopPrice === undefined) {
      throw new Error('stopPrice is required for STOP_MARKET and STOP_LIMIT orders');
    }
    validStopPrice = validatePositiveOrderNumber(payload.stopPrice, 'stopPrice');
  } else if (payload.stopPrice !== undefined) {
    throw new Error('stopPrice can only be set on STOP_MARKET and STOP_LIMIT orders');
  }

  if (
    isReducing &&
    (payload.takeProfitPrice !== undefined || payload.stopLossPrice !== undefined)
  ) {
    throw new Error('takeProfitPrice and stopLossPrice cannot be set on an order that only reduces a position');
  }
  const validTakeProfit =
    payload.takeProfitPrice !== undefined
      ? validatePositiveOrderNumber(payload.takeProfitPrice, 'takeProfitPrice')
      : undefined;
  const validStopLoss =
    payload.stopLossPrice !== undefined
      ? validatePositiveOrderNumber(payload.stopLossPrice, 'stopLossPrice')
      : undefined;

  const validPositionSide =
    payload.positionSide !== undefined
      ? validateFuturesPositionSide(payload.positionSide)
      : undefined;

  let validPositionId: string | undefined;
  if (payload.positionId !== undefined) {
    if (!isReducing) {
      throw new Error('positionId can only be set on an order that reduces a position');
    }
    if (
      typeof payload.positionId !== 'string' ||
      !/^[A-Za-z0-9-]{1,64}$/.test(payload.positionId)
    ) {
      throw new Error('Invalid positionId');
    }
    validPositionId = payload.positionId;
  }

  const validMarginAsset =
    payload.marginAsset !== undefined
      ? validateFuturesMarginAsset(payload.marginAsset)
      : undefined;

  const body: PlaceFuturesOrderRequest = {
    symbol: validSymbol,
    side: validSide,
    type: validType,
    ...(validQuantity !== undefined ? { quantity: validQuantity } : {}),
    ...(validPrice !== undefined ? { price: validPrice } : {}),
    ...(validStopPrice !== undefined ? { stopPrice: validStopPrice } : {}),
    ...(validTakeProfit !== undefined ? { takeProfitPrice: validTakeProfit } : {}),
    ...(validStopLoss !== undefined ? { stopLossPrice: validStopLoss } : {}),
    ...(validPositionSide ? { positionSide: validPositionSide } : {}),
    ...(payload.reduceOnly !== undefined ? { reduceOnly: payload.reduceOnly } : {}),
    ...(validPositionId ? { positionId: validPositionId } : {}),
    ...(validPlaceType ? { placeType: validPlaceType } : {}),
    ...(validMarginAsset ? { marginAsset: validMarginAsset } : {}),
  };

  const idempotencyKey = (options?.idempotencyKey || generateUuidV4()).trim().toLowerCase();
  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers: Record<string, string> = {
    'Idempotency-Key': idempotencyKey,
    'Content-Type': 'application/json',
    ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
  };

  console.log('➡️ [PLACE ORDER REQUEST]', {
    method: 'POST',
    url: fullUrl,
    headers: {
      'Idempotency-Key': idempotencyKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body,
  });

  try {
    const raw = await loggedGatewayPost<any>(apiLabel, endpoint, body, headers);
    console.log('✅ [PLACE ORDER RESPONSE]', {
      method: 'POST',
      url: fullUrl,
      idempotencyKey,
      requestBody: body,
      status: raw?.status,
      message: raw?.message,
      data: raw?.data ?? null,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data: raw?.data ?? raw,
      clientOrderId: raw?.data?.clientOrderId || raw?.data?.order?.clientOrderId || idempotencyKey,
      idempotencyKey,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [PLACE ORDER ERROR]', {
      method: 'POST',
      url: fullUrl,
      idempotencyKey,
      requestBody: body,
      httpStatus: error?.response?.status ?? 'NETWORK',
      apiStatus: error?.response?.data?.status ?? 'N/A',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

function normalizeOpenOrdersList(raw: any): FuturesOpenOrderItem[] {
  const candidates = Array.isArray(raw?.data)
    ? raw.data
    : Array.isArray(raw?.data?.orders)
      ? raw.data.orders
      : Array.isArray(raw?.data?.openOrders)
        ? raw.data.openOrders
        : Array.isArray(raw?.orders)
          ? raw.orders
          : Array.isArray(raw)
            ? raw
            : [];

  return candidates
    .filter((item: any) => item && typeof item === 'object')
    .map((item: any): FuturesOpenOrderItem => ({
      orderId:
        item?.orderId != null
          ? String(item.orderId)
          : item?.id != null
            ? String(item.id)
            : undefined,
      clientOrderId: item?.clientOrderId != null ? String(item.clientOrderId) : undefined,
      symbol: String(item?.symbol ?? '').toUpperCase(),
      ...(item?.baseAsset ? { baseAsset: String(item.baseAsset).toUpperCase() } : {}),
      ...(item?.quoteAsset ? { quoteAsset: String(item.quoteAsset).toUpperCase() } : {}),
      ...(item?.contractType ? { contractType: String(item.contractType).toUpperCase() } : {}),
      side: String(item?.side ?? '').toUpperCase(),
      type: String(item?.type ?? '').toUpperCase(),
      ...(item?.subType ? { subType: String(item.subType).toUpperCase() } : {}),
      ...(item?.linkType ? { linkType: String(item.linkType).toUpperCase() } : {}),
      ...(item?.placeType ? { placeType: String(item.placeType).toUpperCase() } : {}),
      status: item?.status != null ? String(item.status) : undefined,
      quantity: parseFiniteNumber(item?.quantity ?? item?.origQty ?? item?.qty),
      executedQty: parseFiniteNumber(
        item?.executedQty ?? item?.filledQty ?? item?.filledQuantity,
      ),
      price: parseFiniteNumber(item?.price),
      limitPrice: parseFiniteNumber(item?.limitPrice),
      stopPrice: parseFiniteNumber(item?.stopPrice ?? item?.triggerPrice),
      takeProfitPrice: parseFiniteNumber(item?.takeProfitPrice),
      stopLossPrice: parseFiniteNumber(item?.stopLossPrice),
      lockedMargin: parseFiniteNumber(item?.lockedMargin),
      lockedMarginInMarginAsset: parseFiniteNumber(item?.lockedMarginInMarginAsset),
      leverage: parsePositiveInt(item?.leverage),
      ...(typeof item?.isIsolated === 'boolean' ? { isIsolated: item.isIsolated } : {}),
      reduceOnly: typeof item?.reduceOnly === 'boolean' ? item.reduceOnly : undefined,
      positionSide: item?.positionSide != null ? String(item.positionSide).toUpperCase() : undefined,
      marginAsset: item?.marginAsset != null ? String(item.marginAsset).toUpperCase() : undefined,
      createdAt: item?.createdTime ?? item?.createdAt ?? item?.time ?? item?.updateTime,
      raw: item,
    }));
}

/**
 * Lists the user's open futures orders with optional filters.
 * GET {{base_url}}/futures/open-orders
 */
export async function getFuturesOpenOrders(
  params?: GetFuturesOpenOrdersParams,
  bearerToken?: string | null,
): Promise<FuturesOpenOrdersResponse> {
  const queryEntries: string[] = [];

  if (params?.symbol !== undefined) {
    const validSym = validateFuturesSymbol(params.symbol);
    queryEntries.push(`symbol=${encodeURIComponent(validSym)}`);
  }
  if (params?.marginAsset !== undefined) {
    const validAsset = validateFuturesMarginAsset(params.marginAsset);
    queryEntries.push(`marginAsset=${encodeURIComponent(validAsset)}`);
  }
  if (params?.pageSize !== undefined) {
    if (
      !Number.isInteger(params.pageSize) ||
      params.pageSize < 1 ||
      params.pageSize > 500 ||
      !/^[1-9]\d{0,2}$/.test(String(params.pageSize))
    ) {
      throw new Error('pageSize must be a whole number from 1 to 500');
    }
    queryEntries.push(`pageSize=${params.pageSize}`);
  }
  if (params?.sortOrder !== undefined) {
    if (params.sortOrder !== 'asc' && params.sortOrder !== 'desc') {
      throw new Error('sortOrder must be asc or desc');
    }
    queryEntries.push(`sortOrder=${params.sortOrder}`);
  }
  if (params?.startTimestamp !== undefined) {
    if (
      !Number.isSafeInteger(params.startTimestamp) ||
      !/^\d{1,15}$/.test(String(params.startTimestamp))
    ) {
      throw new Error('startTimestamp and endTimestamp must be times in epoch milliseconds');
    }
    if (
      params?.endTimestamp !== undefined &&
      params.startTimestamp > params.endTimestamp
    ) {
      throw new Error('startTimestamp cannot be after endTimestamp');
    }
    queryEntries.push(`startTimestamp=${params.startTimestamp}`);
  }
  if (params?.endTimestamp !== undefined) {
    if (
      !Number.isSafeInteger(params.endTimestamp) ||
      !/^\d{1,15}$/.test(String(params.endTimestamp))
    ) {
      throw new Error('startTimestamp and endTimestamp must be times in epoch milliseconds');
    }
    queryEntries.push(`endTimestamp=${params.endTimestamp}`);
  }

  const endpoint =
    queryEntries.length > 0 ? `/futures/open-orders?${queryEntries.join('&')}` : '/futures/open-orders';
  const apiLabel = `41. GET OPEN ORDERS (${endpoint})`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  console.log('➡️ [GET OPEN ORDERS REQUEST]', {
    method: 'GET',
    url: fullUrl,
    params: params ?? null,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
  });

  try {
    const raw = await loggedGatewayGet<any>(apiLabel, endpoint, headers);
    const data = normalizeOpenOrdersList(raw);
    console.log('✅ [GET OPEN ORDERS RESPONSE]', {
      method: 'GET',
      url: fullUrl,
      status: raw?.status,
      message: raw?.message,
      ordersCount: data.length,
      orders: data,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [GET OPEN ORDERS ERROR]', {
      method: 'GET',
      url: fullUrl,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

/**
 * Cancels all open orders (optionally filtered by marginAsset).
 * DELETE {{base_url}}/futures/open-orders
 * Only marginAsset is accepted in the query; no body; one DELETE, never retried.
 */
export async function cancelAllFuturesOpenOrders(
  params?: { marginAsset?: FuturesMarginAsset },
  bearerToken?: string | null,
): Promise<CancelAllFuturesOrdersResponse> {
  const queryEntries: string[] = [];
  if (params?.marginAsset !== undefined) {
    const validAsset = validateFuturesMarginAsset(params.marginAsset);
    queryEntries.push(`marginAsset=${encodeURIComponent(validAsset)}`);
  }

  const endpoint =
    queryEntries.length > 0
      ? `/futures/open-orders?${queryEntries.join('&')}`
      : '/futures/open-orders';
  const apiLabel = `45. CANCEL ALL OPEN ORDERS (${endpoint})`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  console.log('➡️ [CANCEL ALL OPEN ORDERS REQUEST]', {
    method: 'DELETE',
    url: fullUrl,
    params: params ?? null,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
  });

  try {
    const raw = await loggedGatewayDelete<any>(apiLabel, endpoint, headers);
    const data = normalizeOpenOrdersList(raw);
    console.log('✅ [CANCEL ALL OPEN ORDERS RESPONSE]', {
      method: 'DELETE',
      url: fullUrl,
      status: raw?.status,
      message: raw?.message,
      cancelledCount: data.length,
      cancelledOrders: data,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [CANCEL ALL OPEN ORDERS ERROR]', {
      method: 'DELETE',
      url: fullUrl,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

/**
 * Cancels one open order by clientOrderId.
 * DELETE {{base_url}}/futures/orders/{clientOrderId}
 * Empty query; no body; one DELETE, never retried.
 */
export async function cancelFuturesOrderByClientId(
  clientOrderId: string,
  bearerToken?: string | null,
): Promise<CancelSingleFuturesOrderResponse> {
  const cleanId = String(clientOrderId || '').trim();
  if (!/^[A-Za-z0-9_.:@-]{1,128}$/.test(cleanId)) {
    throw new Error('Invalid clientOrderId');
  }

  const endpoint = `/futures/orders/${encodeURIComponent(cleanId)}`;
  const apiLabel = `49. CANCEL ORDER (${endpoint})`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  console.log('➡️ [CANCEL ORDER REQUEST]', {
    method: 'DELETE',
    url: fullUrl,
    clientOrderId: cleanId,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
  });

  try {
    const raw = await loggedGatewayDelete<any>(apiLabel, endpoint, headers);
    console.log('✅ [CANCEL ORDER RESPONSE]', {
      method: 'DELETE',
      url: fullUrl,
      clientOrderId: cleanId,
      status: raw?.status,
      message: raw?.message,
      data: raw?.data ?? null,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data: raw?.data ?? raw,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [CANCEL ORDER ERROR]', {
      method: 'DELETE',
      url: fullUrl,
      clientOrderId: cleanId,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

export interface EditFuturesOrderRequest {
  quantity?: number;
  price?: number;
  stopPrice?: number;
}

export interface EditFuturesOrderResponse {
  status?: string;
  message?: string;
  data?: any;
  raw?: any;
}

/**
 * Edits quantity, price and/or stopPrice of an open order.
 * PATCH {{base_url}}/futures/orders/{clientOrderId}
 * One PATCH to the engine, never retried.
 */
export async function editFuturesOrderByClientId(
  clientOrderId: string,
  payload: EditFuturesOrderRequest,
  bearerToken?: string | null,
): Promise<EditFuturesOrderResponse> {
  const cleanId = String(clientOrderId || '').trim();
  if (!/^[A-Za-z0-9_.:@-]{1,128}$/.test(cleanId)) {
    throw new Error('Invalid clientOrderId');
  }

  const body: EditFuturesOrderRequest = {};
  if (payload.quantity !== undefined) {
    const q = Number(payload.quantity);
    if (!Number.isFinite(q) || q <= 0 || q > 1e15) {
      throw new Error('quantity must be a positive number');
    }
    body.quantity = q;
  }
  if (payload.price !== undefined) {
    const p = Number(payload.price);
    if (!Number.isFinite(p) || p <= 0 || p > 1e15) {
      throw new Error('price must be a positive number');
    }
    body.price = p;
  }
  if (payload.stopPrice !== undefined) {
    const sp = Number(payload.stopPrice);
    if (!Number.isFinite(sp) || sp <= 0 || sp > 1e15) {
      throw new Error('stopPrice must be a positive number');
    }
    body.stopPrice = sp;
  }

  if (body.quantity === undefined && body.price === undefined && body.stopPrice === undefined) {
    throw new Error('Send at least one of quantity, price or stopPrice');
  }

  const endpoint = `/futures/orders/${encodeURIComponent(cleanId)}`;
  const apiLabel = `48. EDIT ORDER (${endpoint})`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  console.log('➡️ [EDIT ORDER REQUEST]', {
    method: 'PATCH',
    url: fullUrl,
    clientOrderId: cleanId,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
    body,
  });

  try {
    const raw = await loggedGatewayPatch<any>(apiLabel, endpoint, body, headers);
    console.log('✅ [EDIT ORDER RESPONSE]', {
      method: 'PATCH',
      url: fullUrl,
      clientOrderId: cleanId,
      status: raw?.status,
      message: raw?.message,
      data: raw?.data ?? null,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data: raw?.data ?? raw,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [EDIT ORDER ERROR]', {
      method: 'PATCH',
      url: fullUrl,
      clientOrderId: cleanId,
      requestBody: body,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

export interface LookupFuturesOrdersResponse {
  status?: string;
  message?: string;
  orders: any[];
  notFound: string[];
  data?: any;
  raw?: any;
}

/**
 * Reads up to 50 of the user's orders by clientOrderId in one call.
 * POST {{base_url}}/futures/orders/lookup
 */
export async function lookupFuturesOrders(
  clientOrderIds: string[],
  bearerToken?: string | null,
): Promise<LookupFuturesOrdersResponse> {
  if (!Array.isArray(clientOrderIds) || clientOrderIds.length < 1 || clientOrderIds.length > 50) {
    throw new Error('clientOrderIds must be a list of 1 to 50 order ids');
  }

  const cleanedIds = clientOrderIds.map((id) => {
    const s = String(id || '').trim();
    if (!/^[A-Za-z0-9_.:@-]{1,128}$/.test(s)) {
      throw new Error('clientOrderIds must be a list of 1 to 50 order ids');
    }
    return s;
  });

  const endpoint = '/futures/orders/lookup';
  const apiLabel = '49b. LOOKUP ORDERS (/futures/orders/lookup)';
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;
  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;
  const body = { clientOrderIds: cleanedIds };

  console.log('➡️ [LOOKUP ORDERS REQUEST]', {
    method: 'POST',
    url: fullUrl,
    count: cleanedIds.length,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
    body,
  });

  try {
    const raw = await loggedGatewayPost<any>(apiLabel, endpoint, body, headers);
    const dataObj = raw?.data ?? raw;
    const orders: any[] = Array.isArray(dataObj?.orders)
      ? dataObj.orders
      : Array.isArray(dataObj)
        ? dataObj
        : [];
    const notFound: string[] = Array.isArray(dataObj?.notFound)
      ? dataObj.notFound.map((x: any) => String(x))
      : [];

    console.log('✅ [LOOKUP ORDERS RESPONSE]', {
      method: 'POST',
      url: fullUrl,
      status: raw?.status,
      message: raw?.message,
      foundCount: orders.length,
      notFoundCount: notFound.length,
      orders,
      notFound,
      raw,
    });

    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      orders,
      notFound,
      data: dataObj,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [LOOKUP ORDERS ERROR]', {
      method: 'POST',
      url: fullUrl,
      requestBody: body,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

function normalizePositionItem(item: any): FuturesOpenPositionItem {
  const rawSide = String(item?.positionSide ?? item?.side ?? 'LONG')
    .trim()
    .toUpperCase();
  const side: FuturesPositionSide =
    rawSide === 'SHORT' || rawSide === 'SELL' ? 'SHORT' : 'LONG';

  const rawAsset = String(item?.marginAsset ?? 'INR')
    .trim()
    .toUpperCase();
  const marginAsset: FuturesMarginAsset = rawAsset === 'USDT' ? 'USDT' : 'INR';

  const rawMarginMode = String(item?.marginMode ?? item?.marginType ?? '').trim().toUpperCase();
  const marginMode: FuturesMarginMode | undefined =
    rawMarginMode === 'ISOLATED'
      ? 'ISOLATED'
      : rawMarginMode === 'CROSS'
        ? 'CROSS'
        : undefined;

  return {
    positionId:
      item?.positionId != null
        ? String(item.positionId)
        : item?.id != null
          ? String(item.id)
          : undefined,
    symbol: String(item?.symbol ?? '').toUpperCase(),
    ...(item?.baseAsset ? { baseAsset: String(item.baseAsset).toUpperCase() } : {}),
    ...(item?.quoteAsset ? { quoteAsset: String(item.quoteAsset).toUpperCase() } : {}),
    ...(item?.contractType ? { contractType: String(item.contractType).toUpperCase() } : {}),
    side,
    ...(item?.positionSide
      ? { positionSide: String(item.positionSide).toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG' }
      : {}),
    quantity:
      parseFiniteNumber(
        item?.quantity ??
          item?.positionAmount ??
          item?.positionAmt ??
          item?.size ??
          item?.qty ??
          item?.contracts,
      ) ?? 0,
    positionSize: parseFiniteNumber(item?.positionSize),
    entryPrice: parseFiniteNumber(item?.entryPrice ?? item?.avgEntryPrice ?? item?.openPrice),
    markPrice: parseFiniteNumber(item?.markPrice ?? item?.lastPrice ?? item?.currentPrice),
    liquidationPrice: parseFiniteNumber(item?.liquidationPrice ?? item?.liqPrice),
    unrealizedPnl: parseFiniteNumber(
      item?.unrealizedPnl ?? item?.unrealisedPnl ?? item?.unRealizedProfit ?? item?.pnl,
    ),
    pnlPercent: parseFiniteNumber(item?.pnlPercent ?? item?.roe ?? item?.roePercent),
    realizedProfit: parseFiniteNumber(item?.realizedProfit),
    realizedProfitInMarginAsset: parseFiniteNumber(item?.realizedProfitInMarginAsset),
    margin: parseFiniteNumber(item?.margin ?? item?.isolatedMargin ?? item?.initialMargin),
    marginInMarginAsset: parseFiniteNumber(item?.marginInMarginAsset),
    leverage: parsePositiveInt(item?.leverage),
    ...(marginMode ? { marginMode } : {}),
    marginAsset,
    ...(typeof item?.autoTopUp === 'boolean' ? { autoTopUp: item.autoTopUp } : {}),
    takeProfitPrice: parseFiniteNumber(item?.takeProfitPrice ?? item?.tpPrice),
    stopLossPrice: parseFiniteNumber(item?.stopLossPrice ?? item?.slPrice),
    raw: item,
  };
}

function normalizeOpenPositionsList(raw: any): FuturesOpenPositionItem[] {
  const candidates = Array.isArray(raw?.data)
    ? raw.data
    : Array.isArray(raw?.data?.positions)
      ? raw.data.positions
      : Array.isArray(raw?.data?.openPositions)
        ? raw.data.openPositions
        : Array.isArray(raw?.positions)
          ? raw.positions
          : Array.isArray(raw)
            ? raw
            : [];

  return candidates
    .filter((item: any) => item && typeof item === 'object')
    .map(normalizePositionItem);
}

/**
 * Lists the user's open positions, optionally filtered by symbol, marginAsset and pageSize.
 * GET {{base_url}}/futures/open-positions
 */
export async function getFuturesOpenPositions(
  params?: GetFuturesOpenPositionsParams,
  bearerToken?: string | null,
): Promise<FuturesOpenPositionsResponse> {
  const queryEntries: string[] = [];

  if (params?.symbol !== undefined) {
    const validSym = validateFuturesSymbol(params.symbol);
    queryEntries.push(`symbol=${encodeURIComponent(validSym)}`);
  }
  if (params?.marginAsset !== undefined) {
    const validAsset = validateFuturesMarginAsset(params.marginAsset);
    queryEntries.push(`marginAsset=${encodeURIComponent(validAsset)}`);
  }
  if (params?.pageSize !== undefined) {
    if (
      !Number.isInteger(params.pageSize) ||
      params.pageSize < 1 ||
      params.pageSize > 500 ||
      !/^[1-9]\d{0,2}$/.test(String(params.pageSize))
    ) {
      throw new Error('pageSize must be a whole number from 1 to 500');
    }
    queryEntries.push(`pageSize=${params.pageSize}`);
  }

  const endpoint =
    queryEntries.length > 0
      ? `/futures/open-positions?${queryEntries.join('&')}`
      : '/futures/open-positions';
  const apiLabel = `42. GET OPEN POSITIONS (${endpoint})`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  console.log('➡️ [GET OPEN POSITIONS REQUEST]', {
    method: 'GET',
    url: fullUrl,
    params: params ?? null,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
  });

  try {
    const raw = await loggedGatewayGet<any>(apiLabel, endpoint, headers);
    const data = normalizeOpenPositionsList(raw);
    console.log('✅ [GET OPEN POSITIONS RESPONSE]', {
      method: 'GET',
      url: fullUrl,
      status: raw?.status,
      message: raw?.message,
      positionsCount: data.length,
      positions: data,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [GET OPEN POSITIONS ERROR]', {
      method: 'GET',
      url: fullUrl,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

/**
 * Closes all open positions (optionally filtered by marginAsset).
 * DELETE {{base_url}}/futures/open-positions
 * One DELETE to the engine, never retried; no body.
 */
export async function closeAllFuturesPositions(
  params?: { marginAsset?: FuturesMarginAsset },
  bearerToken?: string | null,
): Promise<CloseAllFuturesPositionsResponse> {
  const queryEntries: string[] = [];
  if (params?.marginAsset !== undefined) {
    const validAsset = validateFuturesMarginAsset(params.marginAsset);
    queryEntries.push(`marginAsset=${encodeURIComponent(validAsset)}`);
  }

  const endpoint =
    queryEntries.length > 0
      ? `/futures/open-positions?${queryEntries.join('&')}`
      : '/futures/open-positions';
  const apiLabel = `43. CLOSE ALL OPEN POSITIONS (${endpoint})`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  console.log('➡️ [CLOSE ALL POSITIONS REQUEST]', {
    method: 'DELETE',
    url: fullUrl,
    params: params ?? null,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
  });

  try {
    const raw = await loggedGatewayDelete<any>(apiLabel, endpoint, headers);
    console.log('✅ [CLOSE ALL POSITIONS RESPONSE]', {
      method: 'DELETE',
      url: fullUrl,
      status: raw?.status,
      message: raw?.message,
      data: raw?.data ?? null,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data: raw?.data ?? raw,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [CLOSE ALL POSITIONS ERROR]', {
      method: 'DELETE',
      url: fullUrl,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

/**
 * Returns one of the user's open positions by positionId.
 * GET {{base_url}}/futures/positions/{positionId}
 */
export async function getFuturesPositionById(
  positionId: string,
  bearerToken?: string | null,
): Promise<FuturesPositionDetailsResponse> {
  const cleanId = String(positionId || '').trim();
  if (!/^[A-Za-z0-9-]{1,64}$/.test(cleanId)) {
    throw new Error('Invalid positionId');
  }

  const endpoint = `/futures/positions/${encodeURIComponent(cleanId)}`;
  const apiLabel = `44. GET POSITION DETAILS (${endpoint})`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;

  console.log('➡️ [GET POSITION DETAILS REQUEST]', {
    method: 'GET',
    url: fullUrl,
    positionId: cleanId,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
  });

  try {
    const raw = await loggedGatewayGet<any>(apiLabel, endpoint, headers);
    const posObj =
      raw?.data?.position && typeof raw.data.position === 'object'
        ? raw.data.position
        : raw?.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
          ? raw.data
          : null;
    const data = posObj ? normalizePositionItem(posObj) : null;
    console.log('✅ [GET POSITION DETAILS RESPONSE]', {
      method: 'GET',
      url: fullUrl,
      positionId: cleanId,
      status: raw?.status,
      message: raw?.message,
      position: data,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [GET POSITION DETAILS ERROR]', {
      method: 'GET',
      url: fullUrl,
      positionId: cleanId,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

function validatePositionMarginAmount(amount: number): number {
  if (
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 1_000_000_000
  ) {
    throw new Error('amount must be a positive number up to 1,000,000,000 with at most 8 decimals');
  }
  const fixedCheck = amount.toFixed(10).replace(/0+$/, '');
  const decimalPart = fixedCheck.includes('.') ? fixedCheck.split('.')[1] : '';
  if (decimalPart.length > 8) {
    throw new Error('amount must be a positive number up to 1,000,000,000 with at most 8 decimals');
  }
  return amount;
}

async function postFuturesPositionMarginChange(
  action: 'add-margin' | 'reduce-margin',
  positionId: string,
  amount: number,
  options?: { idempotencyKey?: string },
  bearerToken?: string | null,
): Promise<FuturesPositionMarginResponse> {
  const cleanId = String(positionId || '').trim();
  if (!/^[A-Za-z0-9-]{1,64}$/.test(cleanId)) {
    throw new Error('Invalid positionId');
  }
  const validAmount = validatePositionMarginAmount(amount);

  const idempotencyKey = (options?.idempotencyKey || generateUuidV4()).toLowerCase();
  const endpoint = `/futures/positions/${encodeURIComponent(cleanId)}/${action}`;
  const isAdd = action === 'add-margin';
  const apiLabel = isAdd
    ? `46. ADD MARGIN (${endpoint})`
    : `47. REDUCE MARGIN (${endpoint})`;
  const logTag = isAdd ? 'ADD MARGIN' : 'REDUCE MARGIN';
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers: Record<string, string> = {
    'Idempotency-Key': idempotencyKey,
    ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
  };
  const body = { amount: validAmount };

  console.log(`➡️ [${logTag} REQUEST]`, {
    method: 'POST',
    url: fullUrl,
    positionId: cleanId,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    body,
  });

  try {
    const raw = await loggedGatewayPost<any>(apiLabel, endpoint, body, headers);
    console.log(`✅ [${logTag} RESPONSE]`, {
      method: 'POST',
      url: fullUrl,
      positionId: cleanId,
      idempotencyKey,
      status: raw?.status,
      message: raw?.message,
      data: raw?.data ?? null,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data: raw?.data ?? raw,
      idempotencyKey,
      raw,
    };
  } catch (error: any) {
    console.error(`❌ [${logTag} ERROR]`, {
      method: 'POST',
      url: fullUrl,
      positionId: cleanId,
      idempotencyKey,
      requestBody: body,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

/**
 * Adds margin (in the pair's quote asset, e.g. USDT) to an isolated position.
 * POST {{base_url}}/futures/positions/{positionId}/add-margin
 */
export async function addFuturesPositionMargin(
  positionId: string,
  amount: number,
  options?: { idempotencyKey?: string },
  bearerToken?: string | null,
): Promise<FuturesPositionMarginResponse> {
  return postFuturesPositionMarginChange('add-margin', positionId, amount, options, bearerToken);
}

/**
 * Removes margin (in the pair's quote asset, e.g. USDT) from an isolated position.
 * POST {{base_url}}/futures/positions/{positionId}/reduce-margin
 */
export async function reduceFuturesPositionMargin(
  positionId: string,
  amount: number,
  options?: { idempotencyKey?: string },
  bearerToken?: string | null,
): Promise<FuturesPositionMarginResponse> {
  return postFuturesPositionMarginChange('reduce-margin', positionId, amount, options, bearerToken);
}

/**
 * Turns automatic margin top-up on or off for one position.
 * PUT {{base_url}}/futures/positions/{positionId}/auto-topup
 */
export async function setFuturesPositionAutoTopUp(
  positionId: string,
  enabled: boolean,
  bearerToken?: string | null,
): Promise<FuturesAutoTopUpResponse> {
  const cleanId = String(positionId || '').trim();
  if (!/^[A-Za-z0-9-]{1,64}$/.test(cleanId)) {
    throw new Error('Invalid positionId');
  }
  if (typeof enabled !== 'boolean') {
    throw new Error('enabled must be true or false');
  }

  const endpoint = `/futures/positions/${encodeURIComponent(cleanId)}/auto-topup`;
  const apiLabel = `48. AUTO TOP-UP (${endpoint})`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers = effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : undefined;
  const body = { enabled };

  console.log('➡️ [AUTO TOP-UP REQUEST]', {
    method: 'PUT',
    url: fullUrl,
    positionId: cleanId,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers ?? {}),
    },
    body,
  });

  try {
    const raw = await loggedGatewayPut<any>(apiLabel, endpoint, body, headers);
    console.log('✅ [AUTO TOP-UP RESPONSE]', {
      method: 'PUT',
      url: fullUrl,
      positionId: cleanId,
      enabled,
      status: raw?.status,
      message: raw?.message,
      data: raw?.data ?? null,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      enabled,
      data: raw?.data ?? raw,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [AUTO TOP-UP ERROR]', {
      method: 'PUT',
      url: fullUrl,
      positionId: cleanId,
      requestBody: body,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

function normalizeTpSlLegs(
  legs: FuturesTpSlLeg[] | undefined,
): FuturesTpSlLeg[] | undefined {
  if (!legs || legs.length === 0) return undefined;
  if (legs.length > 10) {
    throw new Error(
      'takeProfit and stopLoss must each be a list of up to 10 legs, each { quantity, price } with positive numbers',
    );
  }
  return legs.map((leg) => {
    const qty = Number(leg?.quantity);
    const pr = Number(leg?.price);
    if (
      !Number.isFinite(qty) ||
      qty <= 0 ||
      qty > 1e15 ||
      !Number.isFinite(pr) ||
      pr <= 0 ||
      pr > 1e15
    ) {
      throw new Error(
        'takeProfit and stopLoss must each be a list of up to 10 legs, each { quantity, price } with positive numbers',
      );
    }
    return { quantity: qty, price: pr };
  });
}

/**
 * Places up to 10 take-profit and up to 10 stop-loss legs on an open position.
 * POST {{base_url}}/futures/positions/{positionId}/tp-sl
 * Idempotency-Key required; never retried.
 */
export async function placeFuturesPositionTpSl(
  positionId: string,
  payload: PlaceFuturesPositionTpSlRequest,
  options?: { idempotencyKey?: string },
  bearerToken?: string | null,
): Promise<PlaceFuturesPositionTpSlResponse> {
  const cleanId = String(positionId || '').trim();
  if (!/^[A-Za-z0-9-]{1,64}$/.test(cleanId)) {
    throw new Error('Invalid positionId');
  }

  const takeProfit = normalizeTpSlLegs(payload?.takeProfit);
  const stopLoss = normalizeTpSlLegs(payload?.stopLoss);

  const body: PlaceFuturesPositionTpSlRequest = {
    ...(takeProfit && takeProfit.length > 0 ? { takeProfit } : {}),
    ...(stopLoss && stopLoss.length > 0 ? { stopLoss } : {}),
  };

  const idempotencyKey = (options?.idempotencyKey || generateUuidV4()).toLowerCase();
  const endpoint = `/futures/positions/${encodeURIComponent(cleanId)}/tp-sl`;
  const apiLabel = `50. POSITION TP/SL (${endpoint})`;
  const fullUrl = `${GATEWAY_BASE_URL}${endpoint}`;

  const effectiveToken =
    bearerToken || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
  const headers: Record<string, string> = {
    'Idempotency-Key': idempotencyKey,
    ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
  };

  console.log('➡️ [POSITION TP/SL REQUEST]', {
    method: 'POST',
    url: fullUrl,
    positionId: cleanId,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    body,
  });

  try {
    const raw = await loggedGatewayPost<any>(apiLabel, endpoint, body, headers);
    console.log('✅ [POSITION TP/SL RESPONSE]', {
      method: 'POST',
      url: fullUrl,
      positionId: cleanId,
      idempotencyKey,
      status: raw?.status,
      message: raw?.message,
      data: raw?.data ?? null,
      raw,
    });
    return {
      status: raw?.status != null ? String(raw.status) : undefined,
      message: typeof raw?.message === 'string' ? raw.message : undefined,
      data: raw?.data ?? raw,
      idempotencyKey,
      raw,
    };
  } catch (error: any) {
    console.error('❌ [POSITION TP/SL ERROR]', {
      method: 'POST',
      url: fullUrl,
      positionId: cleanId,
      idempotencyKey,
      requestBody: body,
      httpStatus: error?.response?.status ?? 'NETWORK',
      responseData: error?.response?.data ?? null,
      message: error?.message,
    });
    throw error;
  }
}

const IST_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseIsoTimestampMs(iso?: string | null): number | null {
  if (!iso || typeof iso !== 'string') return null;

  const trimmed = iso.trim();
  const match = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):?(\d{2}))?$/i,
  );
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    const utcBase = Date.UTC(year, month, day, hour, minute, second);

    if (!match[7] || match[7].toUpperCase() === 'Z') {
      return utcBase;
    }
    const sign = match[8] === '-' ? -1 : 1;
    const offH = Number(match[9] || 0);
    const offM = Number(match[10] || 0);
    const offsetMs = sign * (offH * 60 + offM) * 60 * 1000;
    return utcBase - offsetMs;
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatIstDateTime(iso?: string | null): string | null {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!match) return iso;

  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = match[3];
  const hour24 = Number(match[4]);
  const minute = match[5];
  const ampm = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const hh = hour12 < 10 ? `0${hour12}` : String(hour12);

  return `${day} ${IST_MONTHS[monthIdx] || match[2]} ${year} · ${hh}:${minute} ${ampm} IST`;
}

export function isWithdrawLockActive(withdrawLockedUntil?: string | null): boolean {
  const targetMs = parseIsoTimestampMs(withdrawLockedUntil);
  if (!targetMs) return false;
  return targetMs > Date.now();
}

export interface ParsedGatewayError {
  httpStatus: number | null;
  apiStatus: string | null;
  message: string;
  data: Record<string, any>;
  isNetworkError: boolean;
  isOtpSessionExpired: boolean;
  isAuthExpired: boolean;
}

export function parseGatewayError(error: any): ParsedGatewayError {
  if (!error?.response) {
    return {
      httpStatus: null,
      apiStatus: null,
      message: 'Network error. Please try again.',
      data: {},
      isNetworkError: true,
      isOtpSessionExpired: false,
      isAuthExpired: false,
    };
  }

  const httpStatus = error.response.status as number;
  const body = error.response.data || {};
  const apiStatus = body.status != null ? String(body.status) : null;
  const message =
    typeof body.message === 'string' && body.message.trim().length > 0
      ? body.message.trim()
      : 'Something went wrong. Please try again.';
  const data = body.data && typeof body.data === 'object' ? body.data : {};

  return {
    httpStatus,
    apiStatus,
    message,
    data,
    isNetworkError: false,
    isOtpSessionExpired: httpStatus === 410 || (apiStatus === '3' && httpStatus === 410),
    isAuthExpired:
      (apiStatus === '3' &&
        (httpStatus === 401 ||
          message === 'You are not authorized' ||
          message === 'Session expired, Please login again.' ||
          message === 'Session expired, please login again')) ||
      (httpStatus === 401 && message.toLowerCase().includes('session expired')),
  };
}

