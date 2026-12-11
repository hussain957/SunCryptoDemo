import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import ApiResponseHandler from '../components/ApiResponseHandler';
import AntiPhishingModal from '../components/AntiPhishingModal';
import WithdrawalPasswordModal from '../components/WithdrawalPasswordModal';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ChangeEmailModal from '../components/ChangeEmailModal';
import ChangeMobileModal from '../components/ChangeMobileModal';
import ChangeNameModal from '../components/ChangeNameModal';
import ChangePasswordModal from '../components/ChangePasswordModal';
import LoggedInDevicesModal from '../components/LoggedInDevicesModal';
import TwoFactorModal from '../components/TwoFactorModal';
import WithdrawalLockModal from '../components/WithdrawalLockModal';
import {
  AUTH_STORAGE_KEYS,
  getProfileUser,
  getSecurityActivityUser,
  getUserSessions,
  parseGatewayError,
  revokeSessionUser,
  SecurityActivityItem,
  SecurityActivityType,
  UserProfileData,
  UserSessionItem,
} from '../services/authApiService';
import Svg, { Path, Defs, LinearGradient, Stop, Polygon, Polyline } from 'react-native-svg';
import {
  ArrowLeft,
  LayoutDashboard,
  Zap,
  Users,
  ShieldCheck,
  ChevronRight,
  Info,
  Bot,
  LayoutGrid,
  Repeat,
  Clock,
  Scale,
  User,
  CheckCircle2,
  Building2,
  SlidersHorizontal,
  ChevronDown,
  Check,
  X,
  Shield,
  Copy,
  Terminal,
  ShieldAlert,
  FileText,
  Receipt,
  Landmark,
  HeartHandshake,
  HeartPulse,
  RefreshCw,
} from 'lucide-react-native';

const TABS = [
  { id: 'Overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'Positions', label: 'Positions', icon: Zap },
  { id: 'Sub accounts', label: 'Sub accounts', icon: Users },
  { id: 'Trading bots', label: 'Trading bots', icon: Bot },
  { id: 'Profile', label: 'Profile', icon: User },
  { id: 'Preferences', label: 'Preferences', icon: SlidersHorizontal },
  { id: 'Security', label: 'Security', icon: Shield },
  { id: 'API keys', label: 'API keys', icon: Terminal },
  { id: 'Transaction logs', label: 'Transaction logs', icon: FileText },
  { id: 'Tax & TDS', label: 'Tax & TDS', icon: Receipt },
  { id: 'FIU compliance', label: 'FIU compliance', icon: Landmark },
  { id: 'Proof of reserves', label: 'Proof of reserves', icon: Scale },
  { id: 'Responsible trading', label: 'Responsible trading', icon: HeartHandshake },
];

const RISK_KPIS = [
  { label: "Today's loss vs limit", val: '₹2,140 / ₹25,000', sub: '9% used', isPos: true },
  { label: 'Max leverage', val: '25×', sub: 'Your cap (platform 100×)' },
  { label: 'Time trading today', val: '1h 12m', sub: 'Reminder every 2h' },
];

const RISK_LIMITS_DATA = [
  { label: 'Daily loss limit', val: '₹25,000' },
  { label: 'Weekly loss limit', val: '₹75,000' },
  { label: 'Max position size', val: '₹10,00,000' },
  { label: 'Max leverage', val: '25×' },
];

const BREAK_OPTIONS = ['24 hours', '7 days', '30 days', 'Self-exclude 6 months'];

const POR_KPIS = [
  { label: 'Total reserve ratio', val: '103.4%', sub: 'Assets ÷ user liabilities', isPos: true },
  { label: 'Last attestation', val: '01 Oct 2026', sub: 'Monthly · independent auditor' },
  { label: 'Cold storage', val: '94%', sub: 'Multi-sig, India-based custody' },
  { label: 'Insurance fund', val: '₹42.6 Cr', sub: 'Covers ADL shortfalls' },
];

const POR_MERKLE_DATA = [
  { label: 'Your leaf hash', val: '7c4e…a91f', isMono: true },
  { label: 'Merkle root (Oct)', val: '0x9b21…44de', isMono: true },
  { label: 'Included balances', val: 'INR, BTC, ETH, USDT, SOL' },
];

const POR_ASSETS_DATA = [
  { asset: 'BTC', userBal: '1,284.2', reserves: '1,341.0', ratio: '104.4%', status: 'Fully backed' },
  { asset: 'ETH', userBal: '18,904', reserves: '19,320', ratio: '102.2%', status: 'Fully backed' },
  { asset: 'USDT', userBal: '62.1 M', reserves: '63.0 M', ratio: '101.4%', status: 'Fully backed' },
  { asset: 'SOL', userBal: '214,880', reserves: '221,500', ratio: '103.1%', status: 'Fully backed' },
  { asset: 'INR', userBal: '₹412 Cr', reserves: '₹418 Cr', ratio: '101.5%', status: 'Escrow bank' },
];

const FIU_COMPLIANCE_STATUS = [
  { label: 'KYC level', value: 'Full · PAN + Aadhaar + liveness', tone: 'pos' },
  { label: 'Customer risk category', value: 'Low' },
  { label: 'Next periodic re-KYC', value: 'Mar 2027' },
  {
    label: 'Source of funds declaration',
    value: 'Salary · submitted 12 Mar 2024',
    action: 'Update',
  },
  { label: 'Linked bank accounts in your name', value: '2 verified (penny-drop)' },
  { label: 'Daily withdrawal limit', value: '₹1 Cr', isMono: true },
];

const FIU_WHAT_THIS_MEANS = [
  {
    title: 'Your identity is verified once, for every product',
    sub: 'Spot, futures, options and bots share one KYC.',
  },
  {
    title: 'Deposits only from your own bank account',
    sub: 'Third-party payments are returned within 24h — no freeze.',
  },
  {
    title: 'Records kept for 5 years as PMLA requires',
    sub: 'Trades, KYC and transfers. Encrypted, stored in India.',
  },
  {
    title: 'Suspicious activity is reported to FIU-IND, not shared elsewhere',
    sub: 'We never sell or share your data with advertisers.',
  },
];

const FIU_BENEFICIARIES_DATA = [
  {
    name: 'Self — Ledger',
    wallet: 'Self-custody',
    address: 'bc1q…9x4k',
    status: 'Verified',
    statusType: 'ok',
  },
  {
    name: 'Self — Binance',
    wallet: 'Exchange (VASP)',
    address: '0x71…c03E',
    status: 'Verified',
    statusType: 'ok',
  },
  {
    name: 'Amit Verma',
    wallet: 'Exchange (VASP)',
    address: 'TQ2…hP8',
    status: '24h cooling',
    statusType: 'wait',
  },
];

const FIU_GRIEVANCE_DATA = [
  { label: 'Grievance officer', value: 'Ananya Rao' },
  { label: 'Email', value: 'grievance@moonexchange.in' },
  { label: 'Response time', value: 'Within 7 days (SLA)', tone: 'pos' },
  { label: 'Open tickets', value: '0', isMono: true, action: 'Raise ticket' },
];

const FIU_DOCS_DATA = [
  { label: 'Anti-money laundering (AML) & KYC policy', sub: 'Updated Aug 2026' },
  { label: 'Privacy policy (DPDP Act 2023)', sub: 'How we store and process your data' },
  { label: 'Risk disclosure for VDA derivatives', sub: 'Read before trading futures & options' },
  { label: 'Terms of use' },
  { label: 'Grievance redressal policy' },
];

const TAX_FY_LIST = ['FY 2026-27', 'FY 2025-26', 'FY 2024-25'];

interface QuarterCertificate {
  quarter: string;
  period: string;
  tds: string;
  filed: string;
  status: 'In 26AS' | 'Filing' | 'Upcoming';
  statusType: 'ok' | 'wait' | 'neutral';
  hasForm16A: boolean;
}

interface TaxFyData {
  tdsDeducted: string;
  sellTurnover: string;
  netVdaGains: string;
  estTax: string;
  monthlyTds: { month: string; amount: number; formatted: string }[];
  maxMonthlyTds: number;
  taxableVdaIncome: string;
  taxAt30: string;
  cess4: string;
  tdsAlreadyDeducted: string;
  payableOrRefund: string;
  quarterlyCertificates: QuarterCertificate[];
  reconciliation: {
    inOurRecords: string;
    inYour26AS: string;
    mismatch: string;
  };
}

const TAX_DATA: Record<string, TaxFyData> = {
  'FY 2026-27': {
    tdsDeducted: '₹13,887',
    sellTurnover: '₹13.89 L',
    netVdaGains: '+₹1,24,600',
    estTax: '₹38,875',
    monthlyTds: [
      { month: 'Apr', amount: 800, formatted: '₹800' },
      { month: 'May', amount: 2230, formatted: '₹2,230' },
      { month: 'Jun', amount: 1797, formatted: '₹1,797' },
      { month: 'Jul', amount: 944, formatted: '₹944' },
      { month: 'Aug', amount: 3553, formatted: '₹3,553' },
      { month: 'Sep', amount: 2107, formatted: '₹2,107' },
      { month: 'Oct', amount: 2456, formatted: '₹2,456' },
      { month: 'Nov', amount: 0, formatted: '₹0' },
      { month: 'Dec', amount: 0, formatted: '₹0' },
      { month: 'Jan', amount: 0, formatted: '₹0' },
      { month: 'Feb', amount: 0, formatted: '₹0' },
      { month: 'Mar', amount: 0, formatted: '₹0' },
    ],
    maxMonthlyTds: 3553,
    taxableVdaIncome: '₹1,24,600',
    taxAt30: '₹37,380',
    cess4: '₹1,495',
    tdsAlreadyDeducted: '−₹13,887',
    payableOrRefund: '₹24,988',
    quarterlyCertificates: [
      {
        quarter: 'Q1',
        period: 'Apr – Jun',
        tds: '₹4,827',
        filed: '31 Jul',
        status: 'In 26AS',
        statusType: 'ok',
        hasForm16A: true,
      },
      {
        quarter: 'Q2',
        period: 'Jul – Sep',
        tds: '₹6,604',
        filed: '31 Oct',
        status: 'Filing',
        statusType: 'wait',
        hasForm16A: true,
      },
      {
        quarter: 'Q3',
        period: 'Oct – Dec',
        tds: '₹2,456',
        filed: '31 Jan',
        status: 'Upcoming',
        statusType: 'neutral',
        hasForm16A: false,
      },
      {
        quarter: 'Q4',
        period: 'Jan – Mar',
        tds: '₹0',
        filed: '31 May',
        status: 'Upcoming',
        statusType: 'neutral',
        hasForm16A: false,
      },
    ],
    reconciliation: {
      inOurRecords: '₹4,827',
      inYour26AS: '₹4,827',
      mismatch: 'None',
    },
  },
  'FY 2025-26': {
    tdsDeducted: '₹22,668',
    sellTurnover: '₹22.67 L',
    netVdaGains: '+₹2,08,150',
    estTax: '₹64,943',
    monthlyTds: [
      { month: 'Apr', amount: 800, formatted: '₹800' },
      { month: 'May', amount: 2651, formatted: '₹2,651' },
      { month: 'Jun', amount: 1015, formatted: '₹1,015' },
      { month: 'Jul', amount: 2412, formatted: '₹2,412' },
      { month: 'Aug', amount: 2058, formatted: '₹2,058' },
      { month: 'Sep', amount: 2808, formatted: '₹2,808' },
      { month: 'Oct', amount: 2607, formatted: '₹2,607' },
      { month: 'Nov', amount: 1268, formatted: '₹1,268' },
      { month: 'Dec', amount: 1285, formatted: '₹1,285' },
      { month: 'Jan', amount: 1492, formatted: '₹1,492' },
      { month: 'Feb', amount: 2726, formatted: '₹2,726' },
      { month: 'Mar', amount: 1546, formatted: '₹1,546' },
    ],
    maxMonthlyTds: 2808,
    taxableVdaIncome: '₹2,08,150',
    taxAt30: '₹62,445',
    cess4: '₹2,498',
    tdsAlreadyDeducted: '−₹22,668',
    payableOrRefund: '₹42,275',
    quarterlyCertificates: [
      {
        quarter: 'Q1',
        period: 'Apr – Jun',
        tds: '₹4,466',
        filed: '31 Jul',
        status: 'In 26AS',
        statusType: 'ok',
        hasForm16A: true,
      },
      {
        quarter: 'Q2',
        period: 'Jul – Sep',
        tds: '₹7,278',
        filed: '31 Oct',
        status: 'In 26AS',
        statusType: 'ok',
        hasForm16A: true,
      },
      {
        quarter: 'Q3',
        period: 'Oct – Dec',
        tds: '₹5,160',
        filed: '31 Jan',
        status: 'In 26AS',
        statusType: 'ok',
        hasForm16A: true,
      },
      {
        quarter: 'Q4',
        period: 'Jan – Mar',
        tds: '₹5,764',
        filed: '31 May',
        status: 'In 26AS',
        statusType: 'ok',
        hasForm16A: true,
      },
    ],
    reconciliation: {
      inOurRecords: '₹22,668',
      inYour26AS: '₹22,668',
      mismatch: 'None',
    },
  },
  'FY 2024-25': {
    tdsDeducted: '₹22,668',
    sellTurnover: '₹22.67 L',
    netVdaGains: '+₹2,08,150',
    estTax: '₹64,943',
    monthlyTds: [
      { month: 'Apr', amount: 800, formatted: '₹800' },
      { month: 'May', amount: 2651, formatted: '₹2,651' },
      { month: 'Jun', amount: 1015, formatted: '₹1,015' },
      { month: 'Jul', amount: 2412, formatted: '₹2,412' },
      { month: 'Aug', amount: 2058, formatted: '₹2,058' },
      { month: 'Sep', amount: 2808, formatted: '₹2,808' },
      { month: 'Oct', amount: 2607, formatted: '₹2,607' },
      { month: 'Nov', amount: 1268, formatted: '₹1,268' },
      { month: 'Dec', amount: 1285, formatted: '₹1,285' },
      { month: 'Jan', amount: 1492, formatted: '₹1,492' },
      { month: 'Feb', amount: 2726, formatted: '₹2,726' },
      { month: 'Mar', amount: 1546, formatted: '₹1,546' },
    ],
    maxMonthlyTds: 2808,
    taxableVdaIncome: '₹2,08,150',
    taxAt30: '₹62,445',
    cess4: '₹2,498',
    tdsAlreadyDeducted: '−₹22,668',
    payableOrRefund: '₹42,275',
    quarterlyCertificates: [
      {
        quarter: 'Q1',
        period: 'Apr – Jun',
        tds: '₹4,466',
        filed: '31 Jul',
        status: 'In 26AS',
        statusType: 'ok',
        hasForm16A: true,
      },
      {
        quarter: 'Q2',
        period: 'Jul – Sep',
        tds: '₹7,278',
        filed: '31 Oct',
        status: 'In 26AS',
        statusType: 'ok',
        hasForm16A: true,
      },
      {
        quarter: 'Q3',
        period: 'Oct – Dec',
        tds: '₹5,160',
        filed: '31 Jan',
        status: 'In 26AS',
        statusType: 'ok',
        hasForm16A: true,
      },
      {
        quarter: 'Q4',
        period: 'Jan – Mar',
        tds: '₹5,764',
        filed: '31 May',
        status: 'In 26AS',
        statusType: 'ok',
        hasForm16A: true,
      },
    ],
    reconciliation: {
      inOurRecords: '₹22,668',
      inYour26AS: '₹22,668',
      mismatch: 'None',
    },
  },
};

const LOG_FILTERS = ['All', 'Deposit', 'Withdrawal', 'Transfer', 'Reward', 'Trade fee', 'Funding', 'TDS'];

const TRANSACTION_LOGS_DATA = [
  {
    id: '1',
    date: '14 Oct 2026, 09:12',
    type: 'Withdrawal',
    details: 'IMPS → HDFC ••4321',
    amount: '−₹20,000',
    amountType: 'neg',
    status: 'Processing',
    statusType: 'wait',
    reference: 'UTR shown once sent',
  },
  {
    id: '2',
    date: '13 Oct 2026, 00:00',
    type: 'TDS',
    details: '1% TDS u/s 194S · Sep trades',
    amount: '−₹3,412',
    amountType: 'neg',
    status: 'Deducted',
    statusType: 'ok',
    reference: 'Challan 28102',
  },
  {
    id: '3',
    date: '12 Oct 2026, 16:00',
    type: 'Funding',
    details: 'BTCUSD perpetual',
    amount: '−₹212',
    amountType: 'neg',
    status: 'Done',
    statusType: 'ok',
    reference: 'FND-88213',
  },
  {
    id: '4',
    date: '12 Oct 2026, 09:41',
    type: 'Trade fee',
    details: 'ETHUSD · taker 0.05% + 18% GST',
    amount: '−₹486',
    amountType: 'neg',
    status: 'Done',
    statusType: 'ok',
    reference: 'FEE-55102',
  },
  {
    id: '5',
    date: '10 Oct 2026, 18:22',
    type: 'Deposit',
    details: 'UPI · rahul@okhdfc',
    amount: '+₹50,000',
    amountType: 'pos',
    status: 'Credited',
    statusType: 'ok',
    reference: 'UTR 428318220519',
  },
  {
    id: '6',
    date: '08 Oct 2026, 12:40',
    type: 'Transfer',
    details: 'Rewards wallet → Futures',
    amount: '₹1,000',
    amountType: 'neutral',
    status: 'Done',
    statusType: 'ok',
    reference: 'TRF-20931',
  },
  {
    id: '7',
    date: '05 Oct 2026, 21:00',
    type: 'Reward',
    details: 'Weekly competition prize',
    amount: '+₹2,500',
    amountType: 'pos',
    status: 'Credited',
    statusType: 'ok',
    reference: 'CMP-7781',
  },
  {
    id: '8',
    date: '22 Sep 2026, 16:05',
    type: 'Withdrawal',
    details: 'IMPS → SBI ••1103',
    amount: '−₹1,50,000',
    amountType: 'neg',
    status: 'Sent',
    statusType: 'ok',
    reference: 'UTR 426519337402',
  },
  {
    id: '9',
    date: '18 Sep 2026, 10:31',
    type: 'Deposit',
    details: 'UPI · 98••••10@ybl',
    amount: '+₹15,000',
    amountType: 'pos',
    status: 'Returned',
    statusType: 'bad',
    reference: 'Paid from an unregistered account',
  },
];

// Legacy static mock kept commented out — now powered by GET /user/activity
// const LOGIN_HISTORY_DATA = [ ... ];

const ACTIVITY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatActivityTimestamp(iso?: string | null): string {
  if (!iso || typeof iso !== 'string') return '—';
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return iso;

  const [, y, m, d, hh, mm] = match;
  const now = new Date();
  const istNowMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  const istNow = new Date(istNowMs);
  const todayStr = `${istNow.getUTCFullYear()}-${String(istNow.getUTCMonth() + 1).padStart(2, '0')}-${String(istNow.getUTCDate()).padStart(2, '0')}`;
  const istYesterday = new Date(istNowMs - 24 * 60 * 60 * 1000);
  const yesterdayStr = `${istYesterday.getUTCFullYear()}-${String(istYesterday.getUTCMonth() + 1).padStart(2, '0')}-${String(istYesterday.getUTCDate()).padStart(2, '0')}`;

  const dateStr = `${y}-${m}-${d}`;
  const timeStr = `${hh}:${mm}`;

  if (dateStr === todayStr) return `Today, ${timeStr}`;
  if (dateStr === yesterdayStr) return `Yesterday, ${timeStr}`;
  const monthLabel = ACTIVITY_MONTHS[Number(m) - 1] || m;
  return `${d} ${monthLabel}, ${timeStr}`;
}

function getActivityStatusMeta(type: string): { label: string; isBad: boolean } {
  switch (type) {
    case 'login':
      return { label: 'Success', isBad: false };
    case 'login_failed':
      return { label: 'Failed attempt', isBad: true };
    case 'account_locked':
      return { label: 'Account locked', isBad: true };
    case 'session_revoked':
      return { label: 'Session revoked', isBad: true };
    case '2fa_disabled':
      return { label: '2FA disabled', isBad: true };
    case 'logout':
      return { label: 'Logged out', isBad: false };
    case 'signup':
      return { label: 'Signed up', isBad: false };
    case 'profile_update':
      return { label: 'Profile updated', isBad: false };
    case 'mpin_reset':
    case 'password_reset':
      return { label: 'MPIN reset', isBad: false };
    case 'mpin_change':
    case 'password_change':
      return { label: 'MPIN changed', isBad: false };
    case '2fa_enabled':
      return { label: '2FA enabled', isBad: false };
    case 'account_unlocked':
      return { label: 'Account unlocked', isBad: false };
    default:
      return {
        label: type
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase()),
        isBad: false,
      };
  }
}

function formatMemberSinceDate(iso?: string | null): string {
  if (!iso || typeof iso !== 'string') return '—';
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return iso;
  const [, y, m, d] = match;
  const monthLabel = ACTIVITY_MONTHS[Number(m) - 1] || m;
  return `${d} ${monthLabel} ${y}`;
}

function formatKycStatusLabel(status?: string | null): string {
  switch (status) {
    case 'approved':
      return 'Verified';
    case 'pending':
      return 'Pending review';
    case 'rejected':
      return 'Rejected';
    case 'resubmission_required':
      return 'Resubmission required';
    case 'not_started':
    default:
      return 'Not started';
  }
}

interface BotItem {
  id: string;
  name: string;
  contract: string;
  settings: string;
  runtime: string;
  pnl: string;
  isProfit: boolean;
  status: 'Running' | 'Paused';
}

const INITIAL_BOTS_DATA: BotItem[] = [
  {
    id: '1',
    name: 'Grid · neutral',
    contract: 'BTCUSD',
    settings: '78k–88k · 40 grids',
    runtime: '18d 4h',
    pnl: '+₹19,620',
    isProfit: true,
    status: 'Running',
  },
  {
    id: '2',
    name: 'DCA · weekly',
    contract: 'ETHUSD',
    settings: '₹5,000 every Mon',
    runtime: '64d',
    pnl: '+₹8,910',
    isProfit: true,
    status: 'Running',
  },
  {
    id: '3',
    name: 'Funding arbitrage',
    contract: 'SOLUSD',
    settings: 'Spot long + perp short',
    runtime: '9d 11h',
    pnl: '+₹4,870',
    isProfit: true,
    status: 'Running',
  },
  {
    id: '4',
    name: 'TWAP sell',
    contract: 'XRPUSD',
    settings: '2,000 XRP over 6h',
    runtime: '—',
    pnl: '-₹1,940',
    isProfit: false,
    status: 'Paused',
  },
];

const NEW_BOT_TEMPLATES = [
  {
    id: 'grid',
    title: 'Grid',
    icon: LayoutGrid,
    desc: 'Buy low, sell high in a range. Best in sideways markets.',
  },
  {
    id: 'dca',
    title: 'DCA',
    icon: Repeat,
    desc: 'Invest a fixed amount on a schedule. Rupee-cost averaging.',
  },
  {
    id: 'twap',
    title: 'TWAP',
    icon: Clock,
    desc: 'Split a large order over time to avoid slippage.',
  },
  {
    id: 'arbitrage',
    title: 'Funding arbitrage',
    icon: Scale,
    desc: 'Earn funding with a hedged, market-neutral position.',
  },
];

interface ActivityItem {
  date: string;
  type: string;
  amount: string;
  status: string;
  statusType: 'processing' | 'done' | 'deducted';
}

const RECENT_ACTIVITIES: ActivityItem[] = [
  {
    date: '14 Oct 2026',
    type: 'Withdrawal',
    amount: '-₹20,000',
    status: 'Processing',
    statusType: 'processing',
  },
  {
    date: '13 Oct 2026',
    type: 'TDS',
    amount: '-₹3,412',
    status: 'Deducted',
    statusType: 'deducted',
  },
  {
    date: '12 Oct 2026',
    type: 'Funding',
    amount: '-₹212',
    status: 'Done',
    statusType: 'done',
  },
  {
    date: '12 Oct 2026',
    type: 'Trade fee',
    amount: '-₹486',
    status: 'Done',
    statusType: 'done',
  },
];

interface PositionItem {
  symbol: string;
  side: 'Long' | 'Short';
  size: string;
  entry: string;
  mark: string;
  liq: string;
  lev: string;
  upnl: string;
  isProfit: boolean;
}

const POSITIONS_DATA: PositionItem[] = [
  {
    symbol: 'BTCUSD',
    side: 'Long',
    size: '0.40 BTC',
    entry: '81,950.0',
    mark: '82,774.3',
    liq: '74,910.0',
    lev: '10×',
    upnl: '+₹27,612',
    isProfit: true,
  },
  {
    symbol: 'ETHUSD',
    side: 'Long',
    size: '4.00 ETH',
    entry: '2,455.10',
    mark: '2,492.33',
    liq: '2,231.40',
    lev: '10×',
    upnl: '+₹12,472',
    isProfit: true,
  },
  {
    symbol: 'SOLUSD',
    side: 'Short',
    size: '120 SOL',
    entry: '172.40',
    mark: '176.88',
    liq: '183.90',
    lev: '20×',
    upnl: '-₹21,844',
    isProfit: false,
  },
];

const INITIAL_SIMPLE_FEATURES: Record<string, boolean> = {
  stats: false,
  ob: false,
  wl: true,
  draw: false,
  tpsl: true,
  chips: true,
  adv: false,
  oneclick: false,
  reduce: false,
  pos: true,
  acct: true,
  mkt: true,
};

const SIMPLE_GROUPS = [
  {
    title: 'CHART',
    items: [
      { id: 'stats', label: 'Market stats in chart header', sub: '24h high / low, volume, open interest' },
      { id: 'ob', label: 'Order book', sub: 'Live bids and asks beside the chart' },
      { id: 'wl', label: 'Markets list', sub: 'Watchlist on the left' },
      { id: 'draw', label: 'Drawing tools', sub: 'Trend lines, shapes and text' },
    ],
  },
  {
    title: 'ORDER FORM',
    items: [
      { id: 'tpsl', label: 'Take profit / stop loss', sub: 'Recommended — protects every trade' },
      { id: 'chips', label: 'Quick amount buttons', sub: '₹1K · ₹5K · ₹25K · Max' },
      { id: 'adv', label: 'Advanced order types', sub: 'Stop, trailing stop, maker only' },
      { id: 'oneclick', label: 'One-click trading', sub: 'Skips the order review step' },
      { id: 'reduce', label: 'Reduce-only switch', sub: 'Only lets an order shrink a position' },
    ],
  },
  {
    title: 'SIDE PANELS',
    items: [
      { id: 'pos', label: 'Your position card', sub: 'PnL, close and TP / SL for this coin' },
      { id: 'acct', label: 'Account card', sub: 'Equity, today’s PnL, margin used' },
      { id: 'mkt', label: 'Today’s market card', sub: 'Day range, funding, volume' },
    ],
  },
];

const INITIAL_NOTIFICATION_MATRIX = [
  {
    id: 'adl',
    title: 'ADL',
    sub: 'Auto-deleveraging of a position',
    push: true,
    pushLocked: true,
    email: true,
    emailLocked: true,
    sms: true,
    smsLocked: false,
    telegram: true,
    telegramLocked: false,
  },
  {
    id: 'liq',
    title: 'Liquidation',
    sub: 'Warnings at 80% margin and on liquidation',
    push: true,
    pushLocked: true,
    email: true,
    emailLocked: true,
    sms: true,
    smsLocked: false,
    telegram: true,
    telegramLocked: false,
  },
  {
    id: 'fill',
    title: 'Order fill',
    sub: '',
    push: true,
    pushLocked: false,
    email: false,
    emailLocked: false,
    sms: false,
    smsLocked: false,
    telegram: false,
    telegramLocked: false,
  },
  {
    id: 'stop',
    title: 'Stop order trigger',
    sub: '',
    push: true,
    pushLocked: false,
    email: false,
    emailLocked: false,
    sms: false,
    smsLocked: false,
    telegram: true,
    telegramLocked: false,
  },
  {
    id: 'price',
    title: 'Price alerts',
    sub: '',
    push: true,
    pushLocked: false,
    email: false,
    emailLocked: false,
    sms: false,
    smsLocked: false,
    telegram: true,
    telegramLocked: false,
  },
  {
    id: 'fund',
    title: 'Funding payments',
    sub: 'Above ₹500 per payment',
    push: false,
    pushLocked: false,
    email: false,
    emailLocked: false,
    sms: false,
    smsLocked: false,
    telegram: false,
    telegramLocked: false,
  },
  {
    id: 'dw',
    title: 'Deposits & withdrawals',
    sub: 'Always emailed for your security',
    push: true,
    pushLocked: false,
    email: true,
    emailLocked: true,
    sms: true,
    smsLocked: false,
    telegram: false,
    telegramLocked: false,
  },
  {
    id: 'tds',
    title: 'TDS deducted',
    sub: 'Monthly summary of 1% TDS',
    push: false,
    pushLocked: false,
    email: true,
    emailLocked: false,
    sms: false,
    smsLocked: false,
    telegram: false,
    telegramLocked: false,
  },
  {
    id: 'login',
    title: 'New device login',
    sub: '',
    push: true,
    pushLocked: true,
    email: true,
    emailLocked: true,
    sms: true,
    smsLocked: false,
    telegram: false,
    telegramLocked: false,
  },
  {
    id: 'mkt',
    title: 'Marketing & offers',
    sub: '',
    push: true,
    pushLocked: false,
    email: false,
    emailLocked: false,
    sms: false,
    smsLocked: false,
    telegram: false,
    telegramLocked: false,
  },
];

export default function AccountCenter({ navigation, route }: any) {
  const { colors, isDark, toggleTheme } = useTheme();
  const { token, user, profileData, updateProfileFromApi, logout } = useAuth();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState(route?.params?.initialTab || 'Overview');
  const [bots, setBots] = useState<BotItem[]>(INITIAL_BOTS_DATA);
  const [acNomineeAdded, setAcNomineeAdded] = useState(false);

  // Preferences State
  const [prefTheme, setPrefTheme] = useState<'Light' | 'Dark' | 'System'>(isDark ? 'Dark' : 'Light');
  const [prefLang, setPrefLang] = useState('English');
  const [prefCurrency, setPrefCurrency] = useState('₹ INR');
  const [prefTimezone, setPrefTimezone] = useState('IST · UTC+5:30');

  // Trade Settings State
  const [tradeLayout, setTradeLayout] = useState<'Simple' | 'Pro'>('Pro');
  const [tradeLeverage, setTradeLeverage] = useState('10×');
  const [tradeMarginMode, setTradeMarginMode] = useState('Cross');
  const [confirmOrder, setConfirmOrder] = useState(true);
  const [suggestStopLoss, setSuggestStopLoss] = useState(true);
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(true);
  const [bracketOrders, setBracketOrders] = useState(false);
  const [reduceOnlyClose, setReduceOnlyClose] = useState(true);

  // Responsible Trading State
  const [realityCheck, setRealityCheck] = useState(true);
  const [blockNight, setBlockNight] = useState(false);
  const [cooldownLosses, setCooldownLosses] = useState(false);
  const [selectedBreak, setSelectedBreak] = useState<string | null>(null);
  const [limitsData, setLimitsData] = useState(RISK_LIMITS_DATA);
  const [editLimitsModalVisible, setEditLimitsModalVisible] = useState(false);
  const [tempLimits, setTempLimits] = useState({
    daily: '₹25,000',
    weekly: '₹75,000',
    posSize: '₹10,00,000',
    leverage: '25×',
  });

  const handleSelectBreak = (breakItem: string) => {
    setSelectedBreak(breakItem);
    showToast(`Break set: ${breakItem}. You can still withdraw.`);
  };

  // Notification State
  const [notifSound, setNotifSound] = useState(false);
  const [notifQuiet, setNotifQuiet] = useState(true);
  const [notifMatrix, setNotifMatrix] = useState(INITIAL_NOTIFICATION_MATRIX);

  const toggleMatrixCell = (eventId: string, channel: 'push' | 'email' | 'sms' | 'telegram') => {
    setNotifMatrix((prev) =>
      prev.map((row) => {
        if (row.id !== eventId) return row;
        const lockKey = `${channel}Locked` as keyof typeof row;
        if (row[lockKey]) return row; // locked channels cannot be toggled
        return {
          ...row,
          [channel]: !row[channel],
        };
      })
    );
  };

  // Simple Mode Features State
  const [simpleFeatures, setSimpleFeatures] = useState<Record<string, boolean>>(INITIAL_SIMPLE_FEATURES);

  const toggleSimpleFeature = (id: string) => {
    setSimpleFeatures((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetSimpleFeatures = () => {
    setSimpleFeatures(INITIAL_SIMPLE_FEATURES);
  };

  const simpleCount = Object.values(simpleFeatures).filter(Boolean).length;

  // Security State
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [antiPhishingModalVisible, setAntiPhishingModalVisible] = useState(false);
  const [withdrawalPinModalVisible, setWithdrawalPinModalVisible] = useState(false);
  const [whitelistEnabled, setWhitelistEnabled] = useState(false);
  const [passkeyEnabled, setPasskeyEnabled] = useState(false);
  const [emailLoginEnabled, setEmailLoginEnabled] = useState(true);

  // Security Modals & Feedback
  const [twoFaModalVisible, setTwoFaModalVisible] = useState(false);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaError, setTwoFaError] = useState<string | null>(null);
  const [setupKeyCopied, setSetupKeyCopied] = useState(false);

  const [pwModalVisible, setPwModalVisible] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [cfPw, setCfPw] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);

  const [devicesModalVisible, setDevicesModalVisible] = useState(false);
  const [devicesList, setDevicesList] = useState<UserSessionItem[]>([]);
  const [revokingOtherDevices, setRevokingOtherDevices] = useState(false);
  const sessionsLoadedRef = useRef(false);
  const sessionsFetchingRef = useRef(false);

  // Profile State (GET /user/profile)
  const [profile, setProfile] = useState<UserProfileData | null>(profileData);
  const [profileLoading, setProfileLoading] = useState(false);
  const [changeEmailModalVisible, setChangeEmailModalVisible] = useState(false);
  const [changeMobileModalVisible, setChangeMobileModalVisible] = useState(false);
  const [changeNameModalVisible, setChangeNameModalVisible] = useState(false);
  const [withdrawLockModal, setWithdrawLockModal] = useState<{
    visible: boolean;
    lockedUntil: string | null;
    message?: string;
  }>({ visible: false, lockedUntil: null });
  const profileFetchingRef = useRef(false);

  // Security Activity Log State (GET /user/activity)
  const [activityFilter, setActivityFilter] = useState<'login' | 'all' | 'login_failed'>('login');
  const [activityItems, setActivityItems] = useState<SecurityActivityItem[]>([]);
  const [activityPage, setActivityPage] = useState(1);
  const [activityTotal, setActivityTotal] = useState(0);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityLoadingMore, setActivityLoadingMore] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const activityFetchingRef = useRef(false);

  // API Keys State
  const [apiKeysList, setApiKeysList] = useState([
    {
      id: '1',
      label: 'TradingView',
      key: 'mx_7Hq2…f91A',
      permissions: 'Read · Trade',
      ip: '13.233.•.•',
      created: '02 Sep 2026',
      lastUsed: '2 min ago',
      warning: false,
    },
    {
      id: '2',
      label: 'Python bot',
      key: 'mx_Pp81…0cZe',
      permissions: 'Read · Trade',
      ip: 'Not bound · 41d left',
      created: '11 Sep 2026',
      lastUsed: '3 days ago',
      warning: true,
    },
  ]);

  // Transaction Logs State
  const [selectedLogFilter, setSelectedLogFilter] = useState('All');
  const logFilterScrollRef = useRef<any>(null);
  const logFilterLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});

  const scrollToLogFilter = (filterName: string) => {
    const layout = logFilterLayouts.current[filterName];
    if (layout && logFilterScrollRef.current) {
      const screenWidth = Dimensions.get('window').width;
      const targetX = Math.max(0, layout.x - screenWidth / 2 + layout.width / 2);
      logFilterScrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToLogFilter(selectedLogFilter);
    }, 60);
    return () => clearTimeout(timer);
  }, [selectedLogFilter]);

  // Tax & TDS State
  const [selectedTaxFy, setSelectedTaxFy] = useState('FY 2026-27');
  const [selectedTdsBarIndex, setSelectedTdsBarIndex] = useState<number | null>(null);
  const taxFyScrollRef = useRef<any>(null);
  const taxFyLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});

  const scrollToTaxFy = (fy: string) => {
    const layout = taxFyLayouts.current[fy];
    if (layout && taxFyScrollRef.current) {
      const screenWidth = Dimensions.get('window').width;
      const targetX = Math.max(0, layout.x - screenWidth / 2 + layout.width / 2);
      taxFyScrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToTaxFy(selectedTaxFy);
    }, 60);
    return () => clearTimeout(timer);
  }, [selectedTaxFy]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('success');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string, variant: ToastVariant = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastVariant(variant);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const loadSecurityActivity = useCallback(
    async (
      pageToLoad = 1,
      filter: 'login' | 'all' | 'login_failed' = activityFilter,
      append = false,
    ) => {
      if (activityFetchingRef.current) return;
      activityFetchingRef.current = true;

      if (append) {
        setActivityLoadingMore(true);
      } else {
        setActivityLoading(true);
        setActivityError(null);
      }

      try {
        const activeToken =
          token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));

        if (!activeToken) {
          setActivityItems([]);
          setActivityTotal(0);
          setActivityError('Please log in to view your security activity.');
          return;
        }

        const typeParam: SecurityActivityType | undefined =
          filter === 'all' ? undefined : filter;

        const res = await getSecurityActivityUser(
          {
            page: pageToLoad,
            limit: 10,
            ...(typeParam ? { type: typeParam } : {}),
          },
          activeToken,
        );

        const nextItems = Array.isArray(res?.data?.items) ? res.data.items : [];
        const total = typeof res?.data?.total === 'number' ? res.data.total : nextItems.length;
        const page = typeof res?.data?.page === 'number' ? res.data.page : pageToLoad;

        setActivityItems((prev) => (append ? [...prev, ...nextItems] : nextItems));
        setActivityPage(page);
        setActivityTotal(total);
        setActivityError(null);
      } catch (error: any) {
        const parsed = parseGatewayError(error);
        if (parsed.isAuthExpired || parsed.httpStatus === 401) {
          const expiredMsg = parsed.message || 'Session expired, please login again';
          await logout();
          navigation.reset({
            index: 1,
            routes: [
              { name: 'Welcome' },
              {
                name: 'Login',
                params: {
                  initialMessage: expiredMsg,
                  initialMessageVariant: 'error',
                },
              },
            ],
          });
          return;
        }

        setActivityError(parsed.message);
        if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
          ApiResponseHandler({
            error,
            navigation,
            onAuthExpired: logout,
            showToast: (msg) => showToast(msg, 'error'),
          });
        } else {
          showToast(parsed.message, 'error');
        }
      } finally {
        activityFetchingRef.current = false;
        setActivityLoading(false);
        setActivityLoadingMore(false);
      }
    },
    [activityFilter, token, logout, navigation, showToast],
  );

  const loadUserProfile = useCallback(async () => {
    if (profileFetchingRef.current) return;
    profileFetchingRef.current = true;
    setProfileLoading(true);

    try {
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) return;

      const res = await getProfileUser(activeToken);
      if (res?.data) {
        setProfile(res.data);
        await updateProfileFromApi(res.data);
      }
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired || parsed.httpStatus === 401) {
        const expiredMsg = parsed.message || 'Session expired, please login again';
        await logout();
        navigation.reset({
          index: 1,
          routes: [
            { name: 'Welcome' },
            {
              name: 'Login',
              params: {
                initialMessage: expiredMsg,
                initialMessageVariant: 'error',
              },
            },
          ],
        });
        return;
      }
      if (parsed.httpStatus === 403) {
        showToast(
          parsed.message || 'Your account has been suspended. Please contact support.',
          'error',
        );
        return;
      }
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => showToast(msg, 'error'),
        });
      } else {
        showToast(parsed.message, 'error');
      }
    } finally {
      profileFetchingRef.current = false;
      setProfileLoading(false);
    }
  }, [token, updateProfileFromApi, logout, navigation, showToast]);

  useEffect(() => {
    if (profileData) {
      setProfile(profileData);
      if (typeof profileData.two_fa_enabled === 'boolean') {
        setTwoFaEnabled(profileData.two_fa_enabled);
      }
    }
  }, [profileData]);

  useEffect(() => {
    if (activeTab === 'Profile' || activeTab === 'Overview' || activeTab === 'Security') {
      loadUserProfile();
    }
  }, [activeTab, loadUserProfile]);

  const loadUserSessions = useCallback(async (force = false) => {
    if (sessionsFetchingRef.current) return;
    if (!force && sessionsLoadedRef.current) return;
    sessionsFetchingRef.current = true;
    try {
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) return;
      const res = await getUserSessions(activeToken);
      sessionsLoadedRef.current = true;
      setDevicesList(res.sessions);
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired || parsed.httpStatus === 401) {
        const expiredMsg = parsed.message || 'Session expired, please login again';
        await logout();
        navigation.reset({
          index: 1,
          routes: [
            { name: 'Welcome' },
            {
              name: 'Login',
              params: {
                initialMessage: expiredMsg,
                initialMessageVariant: 'error',
              },
            },
          ],
        });
      }
    } finally {
      sessionsFetchingRef.current = false;
    }
  }, [token, logout, navigation]);

  const handleLogoutAllOtherDevices = useCallback(async () => {
    if (revokingOtherDevices) return;
    try {
      setRevokingOtherDevices(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) return;

      const latest = await getUserSessions(activeToken);
      const otherSessions = latest.sessions.filter((s) => !s.is_current);
      if (otherSessions.length === 0) {
        setDevicesList(latest.sessions);
        showToast('No other active devices found');
        return;
      }

      const results = await Promise.allSettled(
        otherSessions.map((s) => revokeSessionUser(s.session_id, activeToken)),
      );
      for (const r of results) {
        if (r.status === 'rejected') {
          const parsed = parseGatewayError(r.reason);
          if (parsed.isAuthExpired || parsed.httpStatus === 401) {
            await logout();
            navigation.reset({
              index: 1,
              routes: [
                { name: 'Welcome' },
                {
                  name: 'Login',
                  params: {
                    initialMessage: parsed.message || 'Session expired, please login again',
                    initialMessageVariant: 'error',
                  },
                },
              ],
            });
            return;
          }
        }
      }

      const refreshed = await getUserSessions(activeToken);
      setDevicesList(refreshed.sessions);
      showToast('All other devices logged out', 'success');
      loadSecurityActivity(1, activityFilter, false);
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500 || parsed.isAuthExpired) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => showToast(msg, 'error'),
        });
      } else {
        showToast(parsed.message || 'Could not log out other devices', 'error');
      }
    } finally {
      setRevokingOtherDevices(false);
    }
  }, [
    revokingOtherDevices,
    token,
    logout,
    navigation,
    showToast,
    loadSecurityActivity,
    activityFilter,
  ]);

  useEffect(() => {
    if (activeTab === 'Security') {
      loadSecurityActivity(1, activityFilter, false);
    }
  }, [activeTab, activityFilter, loadSecurityActivity]);

  useEffect(() => {
    if (activeTab === 'Security') {
      loadUserSessions(false);
    }
  }, [activeTab, loadUserSessions]);

  // Selection Modal
  const [pickerModal, setPickerModal] = useState<{
    visible: boolean;
    title: string;
    options: string[];
    selected: string;
    onSelect: (val: string) => void;
  }>({
    visible: false,
    title: '',
    options: [],
    selected: '',
    onSelect: () => { },
  });

  const tabScrollRef = useRef<any>(null);
  const tabLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});

  const scrollToTab = (tabId: string) => {
    const layout = tabLayouts.current[tabId];
    if (layout && tabScrollRef.current) {
      const screenWidth = Dimensions.get('window').width;
      const targetX = Math.max(0, layout.x - screenWidth / 2 + layout.width / 2);
      tabScrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  };

  useEffect(() => {
    if (route?.params?.initialTab) {
      setActiveTab(route.params.initialTab);
    }
  }, [route?.params?.initialTab]);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToTab(activeTab);
    }, 60);
    return () => clearTimeout(timer);
  }, [activeTab]);

  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF') } as any)}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
          <ArrowLeft size={20} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Account center</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 + insets.bottom }]}>

        {/* Horizontal Navigation Tabs */}
        <ScrollView
          ref={tabScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}>
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <TouchableOpacity
                key={tab.id}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  tabLayouts.current[tab.id] = { x, width };
                  if (activeTab === tab.id) {
                    scrollToTab(tab.id);
                  }
                }}
                style={[styles.tabPill, isSelected && styles.tabPillSelected]}
                activeOpacity={0.8}
                onPress={() => {
                  setActiveTab(tab.id);
                  scrollToTab(tab.id);
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Icon
                  size={15}
                  color={
                    isSelected
                      ? isDark
                        ? '#0D0E10'
                        : '#FFFFFF'
                      : isDark
                        ? '#A2A6B0'
                        : '#71747A'
                  }
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[styles.tabPillText, isSelected && styles.tabPillTextSelected]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'Overview' && (
          <>
            {/* Overview Header Text */}
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>Account overview</Text>
              <Text style={styles.overviewSub}>
                Your balance, health and compliance at a glance.
              </Text>
            </View>

            {/* FIU-IND Compliance Card */}
            <View style={styles.complianceCard}>
              <View style={styles.complianceTopRow}>
                <View style={styles.complianceIconBox}>
                  <ShieldCheck size={20} color="#3E63DD" />
                </View>
                <Text style={styles.complianceTitle}>
                  FIU-IND registered reporting entity
                </Text>
              </View>
              <Text style={styles.complianceDesc}>
                Your account is fully KYC-verified under PMLA 2002. TDS (1%, Sec 194S) is deducted and filed against your PAN every quarter.
              </Text>
              <TouchableOpacity
                style={styles.complianceBtn}
                activeOpacity={0.75}
                onPress={() => {
                  setActiveTab('Tax & TDS');
                  scrollToTab('Tax & TDS');
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.complianceBtnText}>View compliance</Text>
              </TouchableOpacity>
            </View>

            {/* Stats 2x2 Grid */}
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Account value</Text>
                <Text style={styles.statValue}>₹8,52,340</Text>
                <Text style={styles.statSub}>= $10,148</Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statLabel}>30-day PnL</Text>
                <Text style={styles.statValue}>+₹51,752</Text>
                <Text style={[styles.statSub, { color: '#10B981' }]}>
                  6.4% · beats 71% of traders
                </Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Available to withdraw</Text>
                <Text style={styles.statValue}>₹3,18,900</Text>
                <Text style={styles.statSub}>Instant IMPS, 24×7</Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Fee tier</Text>
                <Text style={styles.statValue}>VIP 1</Text>
                <Text style={styles.statSub}>Maker 0.018% · Taker 0.045%</Text>
              </View>
            </View>

            {/* Equity Chart Card */}
            <View style={styles.card}>
              <View style={styles.equityTopRow}>
                <Text style={styles.cardSectionTitle}>Equity · last 30 days</Text>
                <Text style={styles.equityPnlText}>+₹51,752</Text>
              </View>

              <View style={styles.chartWrapper}>
                <Svg width="100%" height={120} viewBox="0 0 320 120">
                  <Defs>
                    <LinearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor="#3E63DD" stopOpacity="0.35" />
                      <Stop offset="1" stopColor="#3E63DD" stopOpacity="0.0" />
                    </LinearGradient>
                  </Defs>
                  <Path
                    d="M 10 100 Q 60 90 90 95 T 140 70 T 200 65 T 250 40 T 310 15 L 310 120 L 10 120 Z"
                    fill="url(#equityGrad)"
                  />
                  <Path
                    d="M 10 100 Q 60 90 90 95 T 140 70 T 200 65 T 250 40 T 310 15"
                    fill="none"
                    stroke="#3E63DD"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>

              <View style={styles.chartDatesRow}>
                <Text style={styles.chartDateText}>19 Oct</Text>
                <Text style={styles.chartDateText}>Today</Text>
              </View>
            </View>

            {/* Account Health Card */}
            <View style={styles.card}>
              <View style={styles.healthTopRow}>
                <Text style={styles.cardSectionTitle}>Account health</Text>
                <Text style={styles.healthStatusText}>Needs attention</Text>
              </View>

              <View style={styles.healthScoreRow}>
                <Text style={styles.healthScoreBig}>35</Text>
                <Text style={styles.healthScoreTotal}>/100</Text>
              </View>

              <View style={styles.healthTrack}>
                <View style={styles.healthFill} />
              </View>

              <TouchableOpacity style={styles.healthItemRow} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.healthItemTitle}>Turn on two-factor authentication</Text>
                  <Text style={styles.healthItemSub}>+25 points</Text>
                </View>
                <View style={styles.todoBadge}>
                  <Text style={styles.todoBadgeText}>TO DO</Text>
                  <ChevronRight size={13} color="#F59E0B" />
                </View>
              </TouchableOpacity>

              <View style={styles.innerDivider} />

              <TouchableOpacity style={styles.healthItemRow} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.healthItemTitle}>Set an anti-phishing code</Text>
                  <Text style={styles.healthItemSub}>+15 points</Text>
                </View>
                <View style={styles.todoBadge}>
                  <Text style={styles.todoBadgeText}>TO DO</Text>
                  <ChevronRight size={13} color="#F59E0B" />
                </View>
              </TouchableOpacity>

              <View style={styles.innerDivider} />

              <TouchableOpacity style={styles.healthItemRow} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.healthItemTitle}>Turn on withdrawal whitelist</Text>
                  <Text style={styles.healthItemSub}>+15 points</Text>
                </View>
                <View style={styles.todoBadge}>
                  <Text style={styles.todoBadgeText}>TO DO</Text>
                  <ChevronRight size={13} color="#F59E0B" />
                </View>
              </TouchableOpacity>
            </View>

            {/* Recent Activity Card */}
            <View style={styles.activityHeaderRow}>
              <Text style={styles.activityHeading}>Recent activity</Text>
              <TouchableOpacity style={styles.allLogsBtn} activeOpacity={0.7} onPress={() => { }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.allLogsBtnText}>All logs</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              {RECENT_ACTIVITIES.map((act, index) => (
                <React.Fragment key={index}>
                  <View style={styles.activityItemBox}>
                    <Text style={styles.activityDate}>{act.date}</Text>

                    <View style={styles.activityFieldRow}>
                      <Text style={styles.activityFieldLabel}>Type</Text>
                      <Text style={styles.activityFieldValue}>{act.type}</Text>
                    </View>

                    <View style={styles.activityFieldRow}>
                      <Text style={styles.activityFieldLabel}>Amount</Text>
                      <Text style={[styles.activityFieldValue, { color: '#F43F5E', fontWeight: '700' }]}>
                        {act.amount}
                      </Text>
                    </View>

                    <View style={styles.activityFieldRow}>
                      <Text style={styles.activityFieldLabel}>Status</Text>
                      <View
                        style={[
                          styles.statusPill,
                          act.statusType === 'processing'
                            ? styles.statusProcessing
                            : styles.statusDone,
                        ]}>
                        <Text
                          style={[
                            styles.statusPillText,
                            act.statusType === 'processing'
                              ? styles.statusTextProcessing
                              : styles.statusTextDone,
                          ]}>
                          {act.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                  {index < RECENT_ACTIVITIES.length - 1 && <View style={styles.innerDivider} />}
                </React.Fragment>
              ))}
            </View>
          </>
        )}

        {/* TAB 2: POSITIONS */}
        {activeTab === 'Positions' && (
          <>
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>Positions</Text>
              <Text style={styles.overviewSub}>
                Every open position across your accounts, with risk.
              </Text>
            </View>

            {/* Stats 2x2 Grid */}
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Unrealised PnL</Text>
                <Text style={styles.statValue}>+₹18,240</Text>
                <Text style={[styles.statSub, { color: '#10B981' }]}>3 positions</Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Margin used</Text>
                <Text style={styles.statValue}>₹1,12,400</Text>
                <Text style={styles.statSub}>13.2% of equity</Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Margin ratio</Text>
                <Text style={styles.statValue}>14.6%</Text>
                <Text style={[styles.statSub, { color: '#10B981' }]}>
                  Safe · liquidation at 100%
                </Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Funding (24h)</Text>
                <Text style={styles.statValue}>-₹412</Text>
                <Text style={styles.statSub}>Next in 02:14:09</Text>
              </View>
            </View>

            {/* Open Positions Section Header */}
            <View style={styles.positionsActionRow}>
              <Text style={styles.openPositionsTitle}>Open positions</Text>
              <View style={styles.positionsBtnGroup}>
                <TouchableOpacity style={styles.closeAllBtn} activeOpacity={0.8} onPress={() => { }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.closeAllBtnText}>Close all</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.goTradeBtn}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('MainTabs', { screen: 'Trade' })}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.goTradeBtnText}>Go to trading</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Position Cards */}
            {POSITIONS_DATA.map((pos) => (
              <View key={pos.symbol} style={styles.card}>
                <View style={styles.posCardHeader}>
                  <Text style={styles.posSymbol}>{pos.symbol}</Text>
                  <View
                    style={[
                      styles.posBadge,
                      pos.side === 'Long' ? styles.posBadgeLong : styles.posBadgeShort,
                    ]}>
                    <Text
                      style={[
                        styles.posBadgeText,
                        pos.side === 'Long' ? styles.posBadgeTextLong : styles.posBadgeTextShort,
                      ]}>
                      {pos.side}
                    </Text>
                  </View>
                </View>

                <View style={styles.posFieldRow}>
                  <Text style={styles.posFieldLabel}>Side</Text>
                  <Text
                    style={[
                      styles.posFieldValue,
                      { color: pos.side === 'Long' ? '#10B981' : '#F43F5E' },
                    ]}>
                    {pos.side}
                  </Text>
                </View>

                <View style={styles.posFieldRow}>
                  <Text style={styles.posFieldLabel}>Size</Text>
                  <Text style={styles.posFieldValue}>{pos.size}</Text>
                </View>

                <View style={styles.posFieldRow}>
                  <Text style={styles.posFieldLabel}>Entry</Text>
                  <Text style={styles.posFieldValue}>{pos.entry}</Text>
                </View>

                <View style={styles.posFieldRow}>
                  <Text style={styles.posFieldLabel}>Mark</Text>
                  <Text style={styles.posFieldValue}>{pos.mark}</Text>
                </View>

                <View style={styles.posFieldRow}>
                  <Text style={styles.posFieldLabel}>Liq. price</Text>
                  <Text style={styles.posFieldValue}>{pos.liq}</Text>
                </View>

                <View style={styles.posFieldRow}>
                  <Text style={styles.posFieldLabel}>Lev.</Text>
                  <Text style={styles.posFieldValue}>{pos.lev}</Text>
                </View>

                <View style={styles.posFieldRow}>
                  <Text style={styles.posFieldLabel}>uPnL</Text>
                  <Text
                    style={[
                      styles.posFieldValue,
                      { color: pos.isProfit ? '#10B981' : '#F43F5E', fontWeight: '700' },
                    ]}>
                    {pos.upnl}
                  </Text>
                </View>

                <TouchableOpacity style={styles.posCloseBtn} activeOpacity={0.8} onPress={() => { }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.posCloseBtnText}>Close</Text>
                </TouchableOpacity>
              </View>
            ))}

            {/* Margin Usage by Position Card */}
            <View style={styles.card}>
              <Text style={[styles.cardSectionTitle, { marginBottom: 14 }]}>
                Margin usage by position
              </Text>

              <View style={styles.barItemRow}>
                <Text style={styles.barItemLabel}>BTCUSD</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFillBlue, { width: '60%' }]} />
                </View>
                <Text style={styles.barItemValue}>₹65,190</Text>
              </View>

              <View style={styles.barItemRow}>
                <Text style={styles.barItemLabel}>ETHUSD</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFillBlue, { width: '30%' }]} />
                </View>
                <Text style={styles.barItemValue}>₹32,600</Text>
              </View>

              <View style={styles.barItemRow}>
                <Text style={styles.barItemLabel}>SOLUSD</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFillBlue, { width: '14%' }]} />
                </View>
                <Text style={styles.barItemValue}>₹14,610</Text>
              </View>
            </View>

            {/* Liquidation Distance Card */}
            <View style={styles.card}>
              <Text style={[styles.cardSectionTitle, { marginBottom: 14 }]}>
                Liquidation distance
              </Text>

              <View style={styles.barItemRow}>
                <Text style={styles.barItemLabel}>BTCUSD</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFillGreen, { width: '48%' }]} />
                </View>
                <Text style={[styles.barItemValue, { color: '#10B981' }]}>9.5%</Text>
              </View>

              <View style={styles.barItemRow}>
                <Text style={styles.barItemLabel}>ETHUSD</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFillGreen, { width: '52%' }]} />
                </View>
                <Text style={[styles.barItemValue, { color: '#10B981' }]}>10.5%</Text>
              </View>

              <View style={styles.barItemRow}>
                <Text style={styles.barItemLabel}>SOLUSD</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFillRed, { width: '20%' }]} />
                </View>
                <Text style={[styles.barItemValue, { color: '#F43F5E' }]}>3.9%</Text>
              </View>

              <Text style={styles.liqNoticeText}>
                Distance from mark price to liquidation. Below 5% you get an alert on every channel, even in quiet hours.
              </Text>
            </View>
          </>
        )}


        {/* TAB 3: SUB ACCOUNTS */}
        {activeTab === 'Sub accounts' && (
          <>
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>Sub accounts</Text>
              <Text style={styles.overviewSub}>
                Separate strategies, bots and margin — one KYC.
              </Text>
            </View>

            {/* Top Stats Grid */}
            <View style={styles.subStatsGrid}>
              <View style={styles.subStatsRow}>
                <View style={styles.subStatCard}>
                  <Text style={styles.statLabel}>Sub accounts</Text>
                  <Text style={styles.statValue}>3 of 10</Text>
                </View>
                <View style={styles.subStatCard}>
                  <Text style={styles.statLabel}>Combined equity</Text>
                  <Text style={styles.statValue}>₹12,74,900</Text>
                  <Text style={styles.statSub}>incl. main</Text>
                </View>
              </View>

              <View style={styles.subStatCardFull}>
                <Text style={styles.statLabel}>Best performer (30d)</Text>
                <Text style={styles.statValue}>Grid bots</Text>
                <Text style={[styles.statSub, { color: '#10B981', fontWeight: '700' }]}>
                  +8.9%
                </Text>
              </View>
            </View>

            {/* Sub accounts Header Row & Create button */}
            <View style={styles.subAccountsHeaderRow}>
              <Text style={styles.subAccountsSectionTitle}>Sub accounts</Text>
              <TouchableOpacity style={styles.createSubBtn} activeOpacity={0.8} onPress={() => { }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.createSubBtnText}>+ Create sub account</Text>
              </TouchableOpacity>
            </View>

            {/* Card 1: Main account */}
            <View style={styles.card}>
              <View style={styles.subAccountHeader}>
                <Text style={styles.subAccountTitle}>Main account</Text>
                <View style={styles.mainBadge}>
                  <Text style={styles.mainBadgeText}>Main</Text>
                </View>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>Type</Text>
                <Text style={styles.subAccountValue}></Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>Equity</Text>
                <Text style={styles.subAccountValue}>₹8,52,340</Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>30d PnL</Text>
                <Text style={[styles.subAccountValue, { color: '#10B981' }]}>+₹42,180</Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>API keys</Text>
                <Text style={styles.subAccountValue}>2</Text>
              </View>

              <TouchableOpacity style={styles.subAccountActionBtn} activeOpacity={0.8} onPress={() => { }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.subAccountActionBtnText}>Transfer</Text>
              </TouchableOpacity>
            </View>

            {/* Card 2: Grid bots */}
            <View style={styles.card}>
              <View style={styles.subAccountHeader}>
                <Text style={styles.subAccountTitle}>Grid bots</Text>
                <View style={styles.tradingBadge}>
                  <Text style={styles.tradingBadgeText}>Bots</Text>
                </View>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>Type</Text>
                <Text style={styles.subAccountValue}></Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>Equity</Text>
                <Text style={styles.subAccountValue}>₹2,40,000</Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>30d PnL</Text>
                <Text style={[styles.subAccountValue, { color: '#10B981' }]}>+₹19,620</Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>API keys</Text>
                <Text style={styles.subAccountValue}>0</Text>
              </View>

              <TouchableOpacity style={styles.subAccountActionBtn} activeOpacity={0.8} onPress={() => { }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.subAccountActionBtnText}>Transfer</Text>
              </TouchableOpacity>
            </View>

            {/* Card 3: Hedge — options */}
            <View style={styles.card}>
              <View style={styles.subAccountHeader}>
                <Text style={styles.subAccountTitle}>Hedge — options</Text>
                <View style={styles.tradingBadge}>
                  <Text style={styles.tradingBadgeText}>Trading</Text>
                </View>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>Type</Text>
                <Text style={styles.subAccountValue}></Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>Equity</Text>
                <Text style={styles.subAccountValue}>₹1,32,560</Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>30d PnL</Text>
                <Text style={[styles.subAccountValue, { color: '#F43F5E' }]}>-₹3,940</Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>API keys</Text>
                <Text style={styles.subAccountValue}>1</Text>
              </View>

              <TouchableOpacity style={styles.subAccountActionBtn} activeOpacity={0.8} onPress={() => { }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.subAccountActionBtnText}>Transfer</Text>
              </TouchableOpacity>
            </View>

            {/* Card 4: Copy trading */}
            <View style={styles.card}>
              <View style={styles.subAccountHeader}>
                <Text style={styles.subAccountTitle}>Copy trading</Text>
                <View style={styles.tradingBadge}>
                  <Text style={styles.tradingBadgeText}>Copy</Text>
                </View>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>Type</Text>
                <Text style={styles.subAccountValue}></Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>Equity</Text>
                <Text style={styles.subAccountValue}>₹50,000</Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>30d PnL</Text>
                <Text style={[styles.subAccountValue, { color: '#10B981' }]}>+₹1,210</Text>
              </View>

              <View style={styles.subAccountFieldRow}>
                <Text style={styles.subAccountLabel}>API keys</Text>
                <Text style={styles.subAccountValue}>0</Text>
              </View>

              <TouchableOpacity style={styles.subAccountActionBtn} activeOpacity={0.8} onPress={() => { }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.subAccountActionBtnText}>Switch</Text>
              </TouchableOpacity>
            </View>

            {/* Info Box */}
            <View style={styles.subAccountInfoCard}>
              <Info size={16} color={colors.text3 || '#71747A'} style={{ marginRight: 8, marginTop: 2 }} />
              <Text style={styles.subAccountInfoText}>
                Up to 10 sub accounts. They share your KYC and PAN, so TDS from every sub account is reported on one Form 16A. Transfers between your own accounts are instant and free.
              </Text>
            </View>
          </>
        )}


        {/* TAB 4: TRADING BOTS */}
        {activeTab === 'Trading bots' && (
          <>
            {/* Header Text */}
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>Trading bots</Text>
              <Text style={styles.overviewSub}>
                Automated strategies that run 24×7 on our servers.
              </Text>
            </View>

            {/* Stats Grid */}
            <View style={styles.subStatsGrid}>
              <View style={styles.subStatsRow}>
                <View style={styles.subStatCard}>
                  <Text style={styles.statLabel}>Running bots</Text>
                  <Text style={styles.statValue}>3</Text>
                  <Text style={styles.statSub}>1 paused</Text>
                </View>

                <View style={styles.subStatCard}>
                  <Text style={styles.statLabel}>Bot PnL (all time)</Text>
                  <Text style={styles.statValue}>+₹31,460</Text>
                  <Text style={[styles.statSub, { color: '#10B981', fontWeight: '700' }]}>
                    +13.1%
                  </Text>
                </View>
              </View>

              <View style={styles.subStatCardFull}>
                <Text style={styles.statLabel}>Capital in bots</Text>
                <Text style={styles.statValue}>₹2,40,000</Text>
                <Text style={styles.statSub}>in "Grid bots" sub account</Text>
              </View>
            </View>

            {/* Your bots section */}
            <Text style={styles.botSectionHeading}>Your bots</Text>

            {bots.map((bot) => (
              <View key={bot.id} style={styles.card}>
                <View style={styles.botCardHeader}>
                  <Text style={styles.botCardTitle}>{bot.name}</Text>
                  <View
                    style={[
                      styles.botStatusBadge,
                      bot.status === 'Running' ? styles.botStatusRunning : styles.botStatusPaused,
                    ]}>
                    <Text
                      style={[
                        styles.botStatusText,
                        bot.status === 'Running'
                          ? styles.botStatusTextRunning
                          : styles.botStatusTextPaused,
                      ]}>
                      {bot.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.subAccountFieldRow}>
                  <Text style={styles.subAccountLabel}>Contract</Text>
                  <Text style={styles.subAccountValue}>{bot.contract}</Text>
                </View>

                <View style={styles.subAccountFieldRow}>
                  <Text style={styles.subAccountLabel}>Settings</Text>
                  <Text style={styles.subAccountValue}>{bot.settings}</Text>
                </View>

                <View style={styles.subAccountFieldRow}>
                  <Text style={styles.subAccountLabel}>Runtime</Text>
                  <Text style={styles.subAccountValue}>{bot.runtime}</Text>
                </View>

                <View style={styles.subAccountFieldRow}>
                  <Text style={styles.subAccountLabel}>PnL</Text>
                  <Text
                    style={[
                      styles.subAccountValue,
                      { color: bot.isProfit ? '#10B981' : '#F43F5E', fontWeight: '700' },
                    ]}>
                    {bot.pnl}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.subAccountActionBtn}
                  activeOpacity={0.8}
                  onPress={() => {
                    setBots((prev) =>
                      prev.map((b) =>
                        b.id === bot.id
                          ? { ...b, status: b.status === 'Running' ? 'Paused' : 'Running' }
                          : b
                      )
                    );
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.subAccountActionBtnText}>
                    {bot.status === 'Running' ? 'Pause' : 'Resume'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}

            {/* Start a new bot section */}
            <Text style={styles.botSectionHeading}>Start a new bot</Text>

            <View style={styles.templateGrid}>
              {NEW_BOT_TEMPLATES.map((tmpl) => {
                const IconComponent = tmpl.icon;
                return (
                  <View key={tmpl.id} style={styles.templateCard}>
                    <View style={styles.templateIconBox}>
                      <IconComponent size={18} color="#3E63DD" />
                    </View>
                    <Text style={styles.templateTitle}>{tmpl.title}</Text>
                    <Text style={styles.templateDesc}>{tmpl.desc}</Text>
                    <TouchableOpacity
                      style={styles.templateCreateBtn}
                      activeOpacity={0.8}
                      onPress={() => { }}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.templateCreateBtnText}>Create</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </>
        )}


        {/* TAB 5: PROFILE */}
        {activeTab === 'Profile' && (
          <>
            {/* Header Text */}
            <View style={styles.titleSection}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.overviewHeading}>Profile</Text>
                <TouchableOpacity
                  style={styles.secActivityRefreshBtn}
                  activeOpacity={0.7}
                  disabled={profileLoading}
                  onPress={loadUserProfile}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {profileLoading ? (
                    <ActivityIndicator size="small" color={colors.accent || '#3E63DD'} />
                  ) : (
                    <RefreshCw size={14} color={colors.text2 || '#A1A5B0'} />
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.overviewSub}>
                Personal details & verification status.
              </Text>
            </View>

            {/* CARD 1: PERSONAL DETAILS */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Personal details</Text>

              <View style={styles.profileRowsList}>
                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>Full name</Text>
                  <View style={styles.profileValueWithBtn}>
                    <Text style={styles.profileValue}>
                      {profile?.name || (user.name && user.name !== 'Trader' ? user.name : '—')}
                    </Text>
                    <TouchableOpacity
                      style={styles.profileSmallBtn}
                      activeOpacity={0.8}
                      onPress={() => setChangeNameModalVisible(true)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.profileSmallBtnText}>Change</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>UID</Text>
                  <Text style={[styles.profileValue, styles.monoText]}>
                    {profile?.user_id || user.uid || '—'}
                  </Text>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>Email</Text>
                  <View style={styles.profileValueWithBtn}>
                    <Text style={styles.profileValue}>
                      {profile?.email || user.email || '—'}
                    </Text>
                    <TouchableOpacity
                      style={styles.profileSmallBtn}
                      activeOpacity={0.8}
                      onPress={() => setChangeEmailModalVisible(true)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.profileSmallBtnText}>Change</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>Mobile</Text>
                  <View style={styles.profileValueWithBtn}>
                    <Text style={styles.profileValue}>
                      {profile?.mobile || user.phone || '—'}
                    </Text>
                    <TouchableOpacity
                      style={styles.profileSmallBtn}
                      activeOpacity={0.8}
                      onPress={() => setChangeMobileModalVisible(true)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.profileSmallBtnText}>Change</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>Account status</Text>
                  <View
                    style={[
                      styles.profileStatusPill,
                      {
                        backgroundColor:
                          profile?.account_status === 'active'
                            ? isDark
                              ? 'rgba(0,189,132,0.14)'
                              : 'rgba(0,135,95,0.10)'
                            : isDark
                              ? 'rgba(245,165,36,0.14)'
                              : 'rgba(178,107,0,0.12)',
                      },
                    ]}>
                    <View
                      style={[
                        styles.profileStatusDot,
                        {
                          backgroundColor:
                            profile?.account_status === 'active'
                              ? isDark
                                ? '#00BD84'
                                : '#00875F'
                              : isDark
                                ? '#F5A524'
                                : '#B26B00',
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.profileStatusPillText,
                        {
                          color:
                            profile?.account_status === 'active'
                              ? isDark
                                ? '#00BD84'
                                : '#00875F'
                              : isDark
                                ? '#F5A524'
                                : '#B26B00',
                        },
                      ]}>
                      {profile?.account_status
                        ? profile.account_status.charAt(0).toUpperCase() +
                        profile.account_status.slice(1)
                        : '—'}
                    </Text>
                  </View>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>Referral code</Text>
                  <Text style={[styles.profileValue, styles.monoText]}>
                    {profile?.referral_code || '—'}
                  </Text>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>Last login</Text>
                  <Text style={styles.profileValue}>
                    {profile?.last_login_at
                      ? formatActivityTimestamp(profile.last_login_at)
                      : '—'}
                  </Text>
                </View>

                <View style={[styles.profileRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.profileLabel}>Member since</Text>
                  <Text style={styles.profileValue}>
                    {formatMemberSinceDate(profile?.created_at)}
                  </Text>
                </View>

                {/* Commented out — fields not available in GET /user/profile yet
                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>PAN</Text>
                  <Text style={[styles.profileValue, styles.monoText]}>ABCPS••••K</Text>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>Date of birth</Text>
                  <Text style={styles.profileValue}>••/••/1994</Text>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>Address</Text>
                  <Text style={styles.profileValue}>Bengaluru, Karnataka</Text>
                </View>

                <View style={[styles.profileRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.profileLabel}>Telegram</Text>
                  <View style={styles.profileValueWithBtn}>
                    <Text style={[styles.profileValue, { color: colors.text3 || '#71747A' }]}>Not linked</Text>
                    <TouchableOpacity
                      style={styles.profileSmallBtn}
                      activeOpacity={0.8}
                      onPress={() => navigation.navigate('PersonalProfile')}>
                      <Text style={styles.profileSmallBtnText}>Link</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                */}
              </View>
            </View>

            {/* CARD 2: VERIFICATION (Dynamic from GET /user/profile) */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Verification & security status</Text>

              <View style={styles.profileStepList}>
                <View style={styles.profileStepItem}>
                  <View
                    style={[
                      styles.profileIconDot,
                      {
                        backgroundColor: profile?.email_verified
                          ? isDark
                            ? 'rgba(0,189,132,0.14)'
                            : 'rgba(0,135,95,0.10)'
                          : isDark
                            ? 'rgba(245,165,36,0.14)'
                            : 'rgba(178,107,0,0.12)',
                      },
                    ]}>
                    {profile?.email_verified ? (
                      <CheckCircle2 size={14} color={isDark ? '#00BD84' : '#00875F'} />
                    ) : (
                      <Clock size={14} color={isDark ? '#F5A524' : '#B26B00'} />
                    )}
                  </View>
                  <View style={styles.profileStepTextCol}>
                    <Text style={styles.profileStepTitle}>Email verification</Text>
                    <Text style={styles.profileStepSub}>
                      {profile?.email_verified ? 'Verified' : 'Not verified'}
                    </Text>
                  </View>
                </View>

                <View style={styles.profileStepItem}>
                  <View
                    style={[
                      styles.profileIconDot,
                      {
                        backgroundColor: profile?.mobile_verified
                          ? isDark
                            ? 'rgba(0,189,132,0.14)'
                            : 'rgba(0,135,95,0.10)'
                          : isDark
                            ? 'rgba(245,165,36,0.14)'
                            : 'rgba(178,107,0,0.12)',
                      },
                    ]}>
                    {profile?.mobile_verified ? (
                      <CheckCircle2 size={14} color={isDark ? '#00BD84' : '#00875F'} />
                    ) : (
                      <Clock size={14} color={isDark ? '#F5A524' : '#B26B00'} />
                    )}
                  </View>
                  <View style={styles.profileStepTextCol}>
                    <Text style={styles.profileStepTitle}>Mobile verification</Text>
                    <Text style={styles.profileStepSub}>
                      {profile?.mobile_verified ? 'Verified' : 'Not verified'}
                    </Text>
                  </View>
                </View>

                <View style={styles.profileStepItem}>
                  <View
                    style={[
                      styles.profileIconDot,
                      {
                        backgroundColor:
                          profile?.kyc_status === 'approved'
                            ? isDark
                              ? 'rgba(0,189,132,0.14)'
                              : 'rgba(0,135,95,0.10)'
                            : isDark
                              ? 'rgba(245,165,36,0.14)'
                              : 'rgba(178,107,0,0.12)',
                      },
                    ]}>
                    {profile?.kyc_status === 'approved' ? (
                      <CheckCircle2 size={14} color={isDark ? '#00BD84' : '#00875F'} />
                    ) : (
                      <Clock size={14} color={isDark ? '#F5A524' : '#B26B00'} />
                    )}
                  </View>
                  <View style={styles.profileStepTextCol}>
                    <Text style={styles.profileStepTitle}>KYC verification</Text>
                    <Text style={styles.profileStepSub}>
                      {formatKycStatusLabel(profile?.kyc_status)}
                    </Text>
                  </View>
                </View>

                <View style={[styles.profileStepItem, { borderBottomWidth: 0 }]}>
                  <View
                    style={[
                      styles.profileIconDot,
                      {
                        backgroundColor: profile?.two_fa_enabled
                          ? isDark
                            ? 'rgba(0,189,132,0.14)'
                            : 'rgba(0,135,95,0.10)'
                          : isDark
                            ? 'rgba(245,165,36,0.14)'
                            : 'rgba(178,107,0,0.12)',
                      },
                    ]}>
                    {profile?.two_fa_enabled ? (
                      <CheckCircle2 size={14} color={isDark ? '#00BD84' : '#00875F'} />
                    ) : (
                      <Clock size={14} color={isDark ? '#F5A524' : '#B26B00'} />
                    )}
                  </View>
                  <View style={styles.profileStepTextCol}>
                    <Text style={styles.profileStepTitle}>Two-factor authentication (2FA)</Text>
                    <Text style={styles.profileStepSub}>
                      {profile?.two_fa_enabled ? 'Enabled' : 'Disabled'}
                      {profile?.withdrawal_password_set
                        ? ' · Withdrawal password set'
                        : ' · Withdrawal password not set'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Commented out — static mock PAN/Aadhaar/Liveness, Nominee & Linked bank accounts (APIs not integrated yet)
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Verification</Text>
              ...
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Nominee</Text>
              ...
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Linked bank accounts</Text>
              ...
            </View>
            */}
          </>
        )}


        {/* TAB 6: PREFERENCES */}
        {activeTab === 'Preferences' && (
          <>
            {/* Header Text */}
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>Preferences</Text>
              <Text style={styles.overviewSub}>
                Display, trading and notification settings.
              </Text>
            </View>

            {/* CARD 1: DISPLAY */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Display</Text>

              {/* Theme */}
              <View style={styles.fieldBox}>
                <Text style={styles.fieldLabel}>Theme</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Select Theme',
                      options: ['Dark', 'Light', 'System'],
                      selected: isDark ? 'Dark' : 'Light',
                      onSelect: (val) => {
                        setPrefTheme(val as any);
                        if ((val === 'Light' && isDark) || (val === 'Dark' && !isDark)) {
                          toggleTheme();
                        }
                      },
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValue}>{isDark ? 'Dark' : 'Light'}</Text>
                  <ChevronDown size={16} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>

              {/* Language */}
              <View style={styles.fieldBox}>
                <Text style={styles.fieldLabel}>Language</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Select Language',
                      options: ['English', 'हिन्दी', 'Español', 'Deutsch'],
                      selected: prefLang,
                      onSelect: (val) => setPrefLang(val),
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValue}>{prefLang}</Text>
                  <ChevronDown size={16} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>

              {/* Show values in */}
              <View style={styles.fieldBox}>
                <Text style={styles.fieldLabel}>Show values in</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Show values in',
                      options: ['₹ INR', '$ USD'],
                      selected: prefCurrency,
                      onSelect: (val) => setPrefCurrency(val),
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValue}>{prefCurrency}</Text>
                  <ChevronDown size={16} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>

              {/* Timezone */}
              <View style={[styles.fieldBox, { marginBottom: 0 }]}>
                <Text style={styles.fieldLabel}>Timezone</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Select Timezone',
                      options: [
                        'IST · UTC+5:30',
                        'UTC · UTC+0:00',
                        'EST · UTC-5:00',
                        'SGT · UTC+8:00',
                        'JST · UTC+9:00',
                      ],
                      selected: prefTimezone,
                      onSelect: (val) => setPrefTimezone(val),
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValue}>{prefTimezone}</Text>
                  <ChevronDown size={16} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>
            </View>

            {/* CARD 2: TRADE SETTINGS */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Trade settings</Text>

              {/* Layout Switch Row */}
              <View style={styles.prefRow}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Layout</Text>
                  <Text style={styles.prefSub}>Simple hides advanced order types and the depth chart</Text>
                </View>
                <View style={styles.segmentedContainer}>
                  <TouchableOpacity
                    style={[
                      styles.segmentedBtn,
                      tradeLayout === 'Simple' && styles.segmentedBtnActive,
                    ]}
                    activeOpacity={0.8}
                    onPress={() => setTradeLayout('Simple')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text
                      style={[
                        styles.segmentedBtnText,
                        tradeLayout === 'Simple' && styles.segmentedBtnTextActive,
                      ]}>
                      Simple
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.segmentedBtn,
                      tradeLayout === 'Pro' && styles.segmentedBtnActive,
                    ]}
                    activeOpacity={0.8}
                    onPress={() => setTradeLayout('Pro')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text
                      style={[
                        styles.segmentedBtnText,
                        tradeLayout === 'Pro' && styles.segmentedBtnTextActive,
                      ]}>
                      Pro
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Default Leverage */}
              <View style={styles.fieldBox}>
                <Text style={styles.fieldLabel}>Default leverage</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Default Leverage',
                      options: ['1×', '2×', '5×', '10×', '20×', '25×', '50×', '100×'],
                      selected: tradeLeverage,
                      onSelect: (val) => setTradeLeverage(val),
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValue}>{tradeLeverage}</Text>
                  <ChevronDown size={16} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>

              {/* Default Margin Mode */}
              <View style={styles.fieldBox}>
                <Text style={styles.fieldLabel}>Default margin mode</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Default Margin Mode',
                      options: ['Cross', 'Isolated'],
                      selected: tradeMarginMode,
                      onSelect: (val) => setTradeMarginMode(val),
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValue}>{tradeMarginMode}</Text>
                  <ChevronDown size={16} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>

              {/* Trade Toggles */}
              <View style={styles.prefToggleRow}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Confirm before placing orders</Text>
                  <Text style={styles.prefSub}>Shows a review step before every order</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.toggleTrack,
                    confirmOrder && styles.toggleTrackActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setConfirmOrder(!confirmOrder)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.toggleKnob,
                      confirmOrder && styles.toggleKnobActive,
                    ]}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.prefToggleRow}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Suggest stop-loss on new orders</Text>
                  <Text style={styles.prefSub}>Shows the “suggested” tag in the order panel</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.toggleTrack,
                    suggestStopLoss && styles.toggleTrackActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setSuggestStopLoss(!suggestStopLoss)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.toggleKnob,
                      suggestStopLoss && styles.toggleKnobActive,
                    ]}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.prefToggleRow}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Keyboard shortcuts (B / S / Ctrl K)</Text>
                  <Text style={styles.prefSub}>B buys, S sells, Ctrl K opens search</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.toggleTrack,
                    keyboardShortcuts && styles.toggleTrackActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setKeyboardShortcuts(!keyboardShortcuts)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.toggleKnob,
                      keyboardShortcuts && styles.toggleKnobActive,
                    ]}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.prefToggleRow}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Market bracket orders for options</Text>
                  <Text style={styles.prefSub}>Allow market take-profit and stop-loss on options</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.toggleTrack,
                    bracketOrders && styles.toggleTrackActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setBracketOrders(!bracketOrders)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.toggleKnob,
                      bracketOrders && styles.toggleKnobActive,
                    ]}
                  />
                </TouchableOpacity>
              </View>

              <View style={[styles.prefToggleRow, { borderBottomWidth: 0 }]}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Reduce-only by default on close</Text>
                  <Text style={styles.prefSub}>Prevents accidentally flipping a position</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.toggleTrack,
                    reduceOnlyClose && styles.toggleTrackActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setReduceOnlyClose(!reduceOnlyClose)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.toggleKnob,
                      reduceOnlyClose && styles.toggleKnobActive,
                    ]}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* CARD 3: SIMPLE MODE — WHAT STAYS ON SCREEN */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Simple mode — what stays on screen</Text>

              <View style={styles.simpleModeBtnRow}>
                <TouchableOpacity
                  style={styles.simpleModeBtn}
                  activeOpacity={0.7}
                  onPress={() => setTradeLayout(tradeLayout === 'Simple' ? 'Pro' : 'Simple')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.simpleModeBtnText}>
                    {tradeLayout === 'Simple' ? 'Switch to Pro' : 'Switch to Simple'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.simpleModeBtn}
                  activeOpacity={0.7}
                  onPress={resetSimpleFeatures}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.simpleModeBtnText}>Reset to recommended</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.cardSubText}>
                Simple keeps the screen calm. Choose exactly which tools stay visible in Simple — Pro always shows everything. {simpleCount} of 12 shown.
              </Text>

              {SIMPLE_GROUPS.map((grp) => (
                <View key={grp.title} style={styles.sfGroup}>
                  <Text style={styles.sfGroupTitle}>{grp.title}</Text>
                  {grp.items.map((item, idx) => {
                    const isFeatureOn = !!simpleFeatures[item.id];
                    return (
                      <View
                        key={item.id}
                        style={[
                          styles.prefToggleRow,
                          idx === grp.items.length - 1 && styles.prefToggleRowNoBorder,
                        ]}>
                        <View style={styles.prefTextCol}>
                          <Text style={styles.prefLabel}>{item.label}</Text>
                          {!!item.sub && <Text style={styles.prefSub}>{item.sub}</Text>}
                        </View>
                        <TouchableOpacity
                          style={[
                            styles.toggleTrack,
                            isFeatureOn && styles.toggleTrackActive,
                          ]}
                          activeOpacity={0.8}
                          onPress={() => toggleSimpleFeature(item.id)}
                          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                          <View
                            style={[
                              styles.toggleKnob,
                              isFeatureOn && styles.toggleKnobActive,
                            ]}
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* CARD 4: NOTIFICATIONS */}
            <View style={styles.card}>
              <View style={styles.cardHeaderCol}>
                <Text style={styles.cardTitle}>Notifications</Text>
                <Text style={styles.cardSubText}>
                  Liquidation and security alerts can’t be fully turned off
                </Text>
              </View>

              {/* Table / Matrix Header */}
              <View style={styles.matrixHeaderRow}>
                <Text style={styles.matrixColHeaderEvent}>Event</Text>
                <Text style={styles.matrixColHeaderChannel}>Push</Text>
                <Text style={styles.matrixColHeaderChannel}>Email</Text>
                <Text style={styles.matrixColHeaderChannel}>SMS</Text>
                <Text style={styles.matrixColHeaderChannel}>Telegram</Text>
              </View>

              {/* Table / Matrix Rows */}
              {notifMatrix.map((row) => (
                <View key={row.id} style={styles.matrixRow}>
                  <View style={styles.matrixEventCol}>
                    <Text style={styles.matrixEventTitle}>{row.title}</Text>
                    {!!row.sub && <Text style={styles.matrixEventSub}>{row.sub}</Text>}
                  </View>

                  {/* Push */}
                  <View style={styles.matrixChannelCol}>
                    <TouchableOpacity
                      style={[
                        styles.matrixCheckbox,
                        row.push && (row.pushLocked ? styles.matrixCheckboxLocked : styles.matrixCheckboxActive),
                      ]}
                      activeOpacity={row.pushLocked ? 1 : 0.7}
                      onPress={() => toggleMatrixCell(row.id, 'push')}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {row.push && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                    </TouchableOpacity>
                  </View>

                  {/* Email */}
                  <View style={styles.matrixChannelCol}>
                    <TouchableOpacity
                      style={[
                        styles.matrixCheckbox,
                        row.email && (row.emailLocked ? styles.matrixCheckboxLocked : styles.matrixCheckboxActive),
                      ]}
                      activeOpacity={row.emailLocked ? 1 : 0.7}
                      onPress={() => toggleMatrixCell(row.id, 'email')}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {row.email && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                    </TouchableOpacity>
                  </View>

                  {/* SMS */}
                  <View style={styles.matrixChannelCol}>
                    <TouchableOpacity
                      style={[
                        styles.matrixCheckbox,
                        row.sms && (row.smsLocked ? styles.matrixCheckboxLocked : styles.matrixCheckboxActive),
                      ]}
                      activeOpacity={row.smsLocked ? 1 : 0.7}
                      onPress={() => toggleMatrixCell(row.id, 'sms')}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {row.sms && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                    </TouchableOpacity>
                  </View>

                  {/* Telegram */}
                  <View style={styles.matrixChannelCol}>
                    <TouchableOpacity
                      style={[
                        styles.matrixCheckbox,
                        row.telegram && (row.telegramLocked ? styles.matrixCheckboxLocked : styles.matrixCheckboxActive),
                      ]}
                      activeOpacity={row.telegramLocked ? 1 : 0.7}
                      onPress={() => toggleMatrixCell(row.id, 'telegram')}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {row.telegram && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {/* Matrix bottom toggles: Sound & Quiet Hours */}
              <View style={[styles.prefToggleRow, { marginTop: 10 }]}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Sound</Text>
                  <Text style={styles.prefSub}>Play a tone for alerts</Text>
                </View>
                <TouchableOpacity
                  style={[styles.toggleTrack, notifSound && styles.toggleTrackActive]}
                  activeOpacity={0.8}
                  onPress={() => setNotifSound(!notifSound)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, notifSound && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>

              <View style={[styles.prefToggleRow, styles.prefToggleRowNoBorder]}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Quiet hours (23:00–07:00 IST)</Text>
                  <Text style={styles.prefSub}>Mute everything except liquidation and security alerts</Text>
                </View>
                <TouchableOpacity
                  style={[styles.toggleTrack, notifQuiet && styles.toggleTrackActive]}
                  activeOpacity={0.8}
                  onPress={() => setNotifQuiet(!notifQuiet)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, notifQuiet && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}


        {/* ============================================================== */}
        {/* TAB 7: SECURITY */}
        {/* ============================================================== */}
        {activeTab === 'Security' && (
          <>
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>Security</Text>
              <Text style={styles.overviewSub}>Protect your account and your withdrawals.</Text>
            </View>

            {/* CARD 1: SECURITY SCORE */}
            <View style={styles.card}>
              <View style={styles.cardHeaderCol}>
                <Text style={styles.cardTitle}>Security score</Text>
              </View>

              <View style={styles.secScoreTopRow}>
                <Text style={styles.secScoreNumber}>
                  {twoFaEnabled ? '100' : '35'}
                  <Text style={styles.secScoreMax}>/100</Text>
                </Text>
                <Text style={[styles.secScoreStatus, twoFaEnabled && styles.secScoreStatusGood]}>
                  {twoFaEnabled ? 'Strong' : 'Needs attention'}
                </Text>
              </View>

              {/* Progress meter */}
              <View style={styles.secMeterTrack}>
                <View
                  style={[
                    styles.secMeterFill,
                    {
                      width: twoFaEnabled ? '100%' : '35%',
                      backgroundColor: twoFaEnabled ? '#00BD84' : '#EF4444',
                    },
                  ]}
                />
              </View>

              {/* 1. Two-factor authentication */}
              <TouchableOpacity
                style={styles.secActionRow}
                activeOpacity={0.7}
                onPress={() => {
                  setTwoFaError(null);
                  setTwoFaCode('');
                  setTwoFaModalVisible(true);
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowLabel}>Two-factor authentication</Text>
                <View style={styles.secRowRightCol}>
                  <View
                    style={[
                      styles.secBadge,
                      twoFaEnabled ? styles.secBadgeGood : styles.secBadgeBad,
                    ]}>
                    <Text
                      style={[
                        styles.secBadgeText,
                        twoFaEnabled ? styles.secBadgeTextGood : styles.secBadgeTextBad,
                      ]}>
                      {twoFaEnabled ? 'ON' : 'OFF · ENABLE'}
                    </Text>
                  </View>
                  <ChevronRight size={15} color={colors.text3 || '#71747A'} />
                </View>
              </TouchableOpacity>

              {/* 2. Change MPIN */}
              <TouchableOpacity
                style={styles.secActionRow}
                activeOpacity={0.7}
                onPress={() => {
                  setPwError(null);
                  setCurPw('');
                  setNewPw('');
                  setCfPw('');
                  setPwModalVisible(true);
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowLabel}>Change MPIN</Text>
                <ChevronRight size={15} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>

              {/* 3. Logged-in devices */}
              <TouchableOpacity
                style={styles.secActionRow}
                activeOpacity={0.7}
                onPress={() => setDevicesModalVisible(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowLabel}>Logged-in devices ({devicesList.length})</Text>
                <ChevronRight size={15} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>

              {/* 4. API keys */}
              <TouchableOpacity
                style={[styles.secActionRow, styles.secActionRowNoBorder]}
                activeOpacity={0.7}
                onPress={() => setActiveTab('API keys')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowLabel}>API keys</Text>
                <ChevronRight size={15} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>
            </View>

            {/* CARD 2: WITHDRAWAL PROTECTION */}
            <View style={styles.card}>
              <View style={styles.cardHeaderCol}>
                <Text style={styles.cardTitle}>Withdrawal protection</Text>
              </View>

              {/* Withdrawal password (PIN) */}
              <TouchableOpacity
                style={styles.prefToggleRow}
                activeOpacity={0.75}
                onPress={() => setWithdrawalPinModalVisible(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Withdrawal password</Text>
                  <Text style={styles.prefSub}>
                    {profile?.withdrawal_password_set
                      ? '6-digit PIN enabled · Protects every withdrawal'
                      : 'Set a 6-digit PIN to secure your withdrawals'}
                  </Text>
                </View>
                <View style={styles.secRowRightCol}>
                  <View
                    style={[
                      styles.secBadge,
                      profile?.withdrawal_password_set ? styles.secBadgeGood : styles.secBadgeBad,
                    ]}>
                    <Text
                      style={[
                        styles.secBadgeText,
                        profile?.withdrawal_password_set
                          ? styles.secBadgeTextGood
                          : styles.secBadgeTextBad,
                      ]}>
                      {profile?.withdrawal_password_set ? 'SET · CHANGE' : 'OFF · SET PIN'}
                    </Text>
                  </View>
                  <ChevronRight size={15} color={colors.text3 || '#71747A'} />
                </View>
              </TouchableOpacity>

              {/* Anti-phishing code */}
              <TouchableOpacity
                style={styles.prefToggleRow}
                activeOpacity={0.75}
                onPress={() => setAntiPhishingModalVisible(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Anti-phishing code</Text>
                  <Text style={styles.prefSub}>
                    {profile?.anti_phishing_code
                      ? `Code: ${profile.anti_phishing_code} · Shown in every real email`
                      : 'Shown in every real email from us'}
                  </Text>
                </View>
                <View style={styles.secRowRightCol}>
                  <View
                    style={[
                      styles.secBadge,
                      profile?.anti_phishing_code ? styles.secBadgeGood : styles.secBadgeBad,
                    ]}>
                    <Text
                      style={[
                        styles.secBadgeText,
                        profile?.anti_phishing_code ? styles.secBadgeTextGood : styles.secBadgeTextBad,
                      ]}>
                      {profile?.anti_phishing_code ? 'SET · CHANGE' : 'OFF · SET'}
                    </Text>
                  </View>
                  <ChevronRight size={15} color={colors.text3 || '#71747A'} />
                </View>
              </TouchableOpacity>

              {/* Withdrawal address whitelist */}
              <View style={styles.prefToggleRow}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Withdrawal address whitelist</Text>
                  <Text style={styles.prefSub}>Only withdraw to saved, verified addresses</Text>
                </View>
                <TouchableOpacity
                  style={[styles.toggleTrack, whitelistEnabled && styles.toggleTrackActive]}
                  activeOpacity={0.8}
                  onPress={() => {
                    const next = !whitelistEnabled;
                    setWhitelistEnabled(next);
                    showToast(next ? 'Address whitelist enabled' : 'Address whitelist turned off');
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, whitelistEnabled && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>

              {/* 24h withdrawal lock after security change (Always ON) */}
              <View style={styles.prefToggleRow}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>24h withdrawal lock after security change</Text>
                  <Text style={styles.prefSub}>After password / 2FA / phone change</Text>
                </View>
                <TouchableOpacity
                  style={[styles.toggleTrack, styles.toggleTrackActive]}
                  activeOpacity={0.8}
                  onPress={() => showToast('This lock is always on for your safety')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>

              {/* Passkey sign-in */}
              <View style={styles.prefToggleRow}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Passkey sign-in</Text>
                  <Text style={styles.prefSub}>Face ID, fingerprint or Windows Hello</Text>
                </View>
                <TouchableOpacity
                  style={[styles.toggleTrack, passkeyEnabled && styles.toggleTrackActive]}
                  activeOpacity={0.8}
                  onPress={() => {
                    const next = !passkeyEnabled;
                    setPasskeyEnabled(next);
                    showToast(next ? 'Passkey sign-in enabled' : 'Passkey turned off');
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, passkeyEnabled && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>

              {/* Email on every login */}
              <View style={[styles.prefToggleRow, styles.prefToggleRowNoBorder]}>
                <View style={styles.prefTextCol}>
                  <Text style={styles.prefLabel}>Email on every login</Text>
                </View>
                <TouchableOpacity
                  style={[styles.toggleTrack, emailLoginEnabled && styles.toggleTrackActive]}
                  activeOpacity={0.8}
                  onPress={() => {
                    const next = !emailLoginEnabled;
                    setEmailLoginEnabled(next);
                    showToast(next ? 'Email notifications enabled' : 'Email notifications turned off');
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, emailLoginEnabled && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>
            </View>

            {/* CARD 3: LOGIN HISTORY / SECURITY ACTIVITY */}
            <View style={styles.card}>
              <View style={styles.secLoginHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.cardTitle}>Login history</Text>
                  <TouchableOpacity
                    style={styles.secActivityRefreshBtn}
                    activeOpacity={0.7}
                    disabled={activityLoading}
                    onPress={() => loadSecurityActivity(1, activityFilter, false)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <RefreshCw size={13} color={colors.text2 || '#A1A5B0'} />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={styles.secLogoutAllBtn}
                  activeOpacity={0.7}
                  disabled={revokingOtherDevices}
                  onPress={handleLogoutAllOtherDevices}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.secLogoutAllBtnText}>
                    {revokingOtherDevices ? 'Logging out...' : 'Log out all other devices'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.secActivityFilterRow}>
                {[
                  { id: 'login' as const, label: 'Logins' },
                  { id: 'all' as const, label: 'All activity' },
                  { id: 'login_failed' as const, label: 'Failed' },
                ].map((chip) => {
                  const active = activityFilter === chip.id;
                  return (
                    <TouchableOpacity
                      key={chip.id}
                      style={[
                        styles.secActivityFilterChip,
                        active && styles.secActivityFilterChipActive,
                      ]}
                      activeOpacity={0.75}
                      onPress={() => setActivityFilter(chip.id)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text
                        style={[
                          styles.secActivityFilterText,
                          active && styles.secActivityFilterTextActive,
                        ]}>
                        {chip.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {activityLoading && activityItems.length === 0 ? (
                <View style={styles.secActivityStateBox}>
                  <ActivityIndicator size="small" color={colors.accent || '#3E63DD'} />
                  <Text style={styles.secActivityStateText}>Loading security activity...</Text>
                </View>
              ) : activityError && activityItems.length === 0 ? (
                <View style={styles.secActivityStateBox}>
                  <Text style={styles.secActivityStateText}>{activityError}</Text>
                  <TouchableOpacity
                    style={styles.secLoadMoreBtn}
                    activeOpacity={0.75}
                    onPress={() => loadSecurityActivity(1, activityFilter, false)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.secLoadMoreText}>Retry</Text>
                  </TouchableOpacity>
                </View>
              ) : activityItems.length === 0 ? (
                <View style={styles.secActivityStateBox}>
                  <Text style={styles.secActivityStateText}>No security activity found.</Text>
                </View>
              ) : (
                <>
                  {activityItems.map((item, index) => {
                    const statusMeta = getActivityStatusMeta(item.type);
                    return (
                      <View
                        key={`${item.created_at}-${item.type}-${index}`}
                        style={[
                          styles.secLoginItem,
                          index === activityItems.length - 1 &&
                          activityItems.length >= activityTotal &&
                          styles.secLoginItemNoBorder,
                        ]}>
                        <Text style={styles.secLoginTime}>
                          {formatActivityTimestamp(item.created_at)}
                        </Text>

                        <View style={styles.secLoginDetailRow}>
                          <Text style={styles.secLoginDetailLabel}>Device</Text>
                          <Text style={styles.secLoginDetailVal}>
                            {item.device || 'Unknown device'}
                          </Text>
                        </View>

                        <View style={styles.secLoginDetailRow}>
                          <Text style={styles.secLoginDetailLabel}>IP</Text>
                          <Text style={[styles.secLoginDetailVal, styles.monoText]}>
                            {item.ip || '—'}
                          </Text>
                        </View>

                        <View style={styles.secLoginDetailRow}>
                          <Text style={styles.secLoginDetailLabel}>Location</Text>
                          <Text style={styles.secLoginDetailVal}>
                            {item.location || '—'}
                          </Text>
                        </View>

                        <View style={styles.secLoginDetailRow}>
                          <Text style={styles.secLoginDetailLabel}>Status</Text>
                          <View
                            style={[
                              styles.secBadge,
                              statusMeta.isBad ? styles.secBadgeBad : styles.secBadgeGood,
                            ]}>
                            <Text
                              style={[
                                styles.secBadgeText,
                                statusMeta.isBad
                                  ? styles.secBadgeTextBad
                                  : styles.secBadgeTextGood,
                              ]}>
                              {statusMeta.label}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}

                  {activityItems.length < activityTotal && (
                    <TouchableOpacity
                      style={styles.secLoadMoreBtn}
                      activeOpacity={0.75}
                      disabled={activityLoadingMore}
                      onPress={() =>
                        loadSecurityActivity(activityPage + 1, activityFilter, true)
                      }
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {activityLoadingMore ? (
                        <ActivityIndicator size="small" color={colors.accent || '#3E63DD'} />
                      ) : (
                        <Text style={styles.secLoadMoreText}>
                          Load more ({activityItems.length} of {activityTotal})
                        </Text>
                      )}
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>
          </>
        )}


        {/* ============================================================== */}
        {/* TAB 8: API KEYS */}
        {/* ============================================================== */}
        {activeTab === 'API keys' && (
          <>
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>API keys</Text>
              <Text style={styles.overviewSub}>Programmatic access for your own tools.</Text>
            </View>

            {/* Note banner */}
            <View style={styles.apiAlertNote}>
              <ShieldAlert size={16} color={isDark ? '#F5A524' : '#B26B00'} style={{ marginTop: 2, marginRight: 10, flexShrink: 0 }} />
              <Text style={styles.apiAlertText}>
                API keys can read and trade, but can never withdraw. Bind every key to an IP address — unbound keys expire after 90 days.
              </Text>
            </View>

            {/* CARD 1: API KEYS LIST */}
            <View style={styles.card}>
              <View style={styles.secLoginHeaderRow}>
                <Text style={styles.cardTitle}>API keys</Text>
                <TouchableOpacity
                  style={styles.apiCreateKeyBtn}
                  activeOpacity={0.7}
                  onPress={() => {
                    if (twoFaEnabled) {
                      const newId = String(Date.now());
                      setApiKeysList([
                        ...apiKeysList,
                        {
                          id: newId,
                          label: 'Custom Bot',
                          key: 'mx_K91z…7b2Q',
                          permissions: 'Read · Trade',
                          ip: '103.21.•.•',
                          created: 'Today',
                          lastUsed: 'Just now',
                          warning: false,
                        },
                      ]);
                      showToast('New key created · copy the secret now, it’s shown once');
                    } else {
                      setTwoFaModalVisible(true);
                      showToast('Turn on 2FA to create API keys');
                    }
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.apiCreateKeyBtnText}>+ Create API key</Text>
                </TouchableOpacity>
              </View>

              {apiKeysList.map((item, index) => (
                <View
                  key={item.id}
                  style={[
                    styles.apiKeyItem,
                    index > 0 && styles.apiKeyItemBorderTop,
                  ]}>
                  <Text style={styles.apiKeyLabel}>{item.label}</Text>

                  <View style={styles.apiDetailRow}>
                    <Text style={styles.apiDetailLabel}>API key</Text>
                    <Text style={[styles.apiDetailVal, styles.monoText]}>{item.key}</Text>
                  </View>

                  <View style={styles.apiDetailRow}>
                    <Text style={styles.apiDetailLabel}>Permissions</Text>
                    <Text style={styles.apiDetailVal}>{item.permissions}</Text>
                  </View>

                  <View style={styles.apiDetailRow}>
                    <Text style={styles.apiDetailLabel}>IP whitelist</Text>
                    {item.warning ? (
                      <View style={styles.apiWarningBadge}>
                        <Text style={styles.apiWarningBadgeText}>{item.ip}</Text>
                      </View>
                    ) : (
                      <Text style={[styles.apiDetailVal, styles.monoText]}>{item.ip}</Text>
                    )}
                  </View>

                  <View style={styles.apiDetailRow}>
                    <Text style={styles.apiDetailLabel}>Created</Text>
                    <Text style={styles.apiDetailVal}>{item.created}</Text>
                  </View>

                  <View style={styles.apiDetailRow}>
                    <Text style={styles.apiDetailLabel}>Last used</Text>
                    <Text style={styles.apiDetailVal}>{item.lastUsed}</Text>
                  </View>

                  <View style={styles.apiKeyDeleteRow}>
                    <TouchableOpacity
                      style={styles.apiKeyDeleteBtn}
                      activeOpacity={0.7}
                      onPress={() => {
                        setApiKeysList(apiKeysList.filter(k => k.id !== item.id));
                        showToast('Key deleted');
                      }}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.apiKeyDeleteBtnText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>

            {/* CARD 2: RATE LIMITS */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Rate limits</Text>

              <View style={styles.apiDetailRow}>
                <Text style={styles.apiDetailLabel}>REST</Text>
                <Text style={[styles.apiDetailVal, styles.monoText]}>50 requests / sec</Text>
              </View>

              <View style={[styles.apiDetailRow, { marginTop: 4 }]}>
                <Text style={styles.apiDetailLabel}>WebSocket</Text>
                <Text style={[styles.apiDetailVal, styles.monoText]}>150 subscriptions</Text>
              </View>

              <View style={[styles.apiDetailRow, { marginTop: 4 }]}>
                <Text style={styles.apiDetailLabel}>Order placement</Text>
                <Text style={[styles.apiDetailVal, styles.monoText]}>100 / 10 sec per contract</Text>
              </View>
            </View>

            {/* CARD 3: DEVELOPER RESOURCES */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Developer resources</Text>

              {/* Row 1: REST & WebSocket docs */}
              <View style={styles.apiResourceRow}>
                <View>
                  <Text style={styles.apiResourceTitle}>REST & WebSocket docs</Text>
                  <Text style={styles.apiResourceSub}>docs.moonexchange.in</Text>
                </View>
                <TouchableOpacity
                  style={styles.apiOpenBtn}
                  activeOpacity={0.7}
                  onPress={() => showToast('Opening docs')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.apiOpenBtnText}>Open</Text>
                </TouchableOpacity>
              </View>

              {/* Row 2: Python & Node SDKs */}
              <View style={styles.apiResourceRow}>
                <Text style={styles.apiResourceTitle}>Python & Node SDKs</Text>
                <TouchableOpacity
                  style={styles.apiCodeBadge}
                  activeOpacity={0.7}
                  onPress={() => showToast('Copied: pip install moonx')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.apiCodeText}>pip install moonx</Text>
                </TouchableOpacity>
              </View>

              {/* Row 3: Testnet */}
              <View style={[styles.apiResourceRow, styles.secActionRowNoBorder]}>
                <View>
                  <Text style={styles.apiResourceTitle}>Testnet</Text>
                  <Text style={styles.apiResourceSub}>Free ₹10L demo balance</Text>
                </View>
                <TouchableOpacity
                  style={styles.apiOpenBtn}
                  activeOpacity={0.7}
                  onPress={() => showToast('Opening testnet')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.apiOpenBtnText}>Open</Text>
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}

        {/* ============================================================== */}
        {/* TAB 9: TRANSACTION LOGS */}
        {/* ============================================================== */}
        {activeTab === 'Transaction logs' && (
          <>
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>Transaction logs</Text>
              <Text style={styles.overviewSub}>Deposits, withdrawals, transfers, fees, funding and TDS.</Text>
            </View>

            {/* Filter Pills & Download Statement */}
            <View style={styles.logFiltersContainer}>
              <ScrollView
                ref={logFilterScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.logFiltersScroll}>
                {LOG_FILTERS.map(f => {
                  const isActive = selectedLogFilter === f;
                  return (
                    <TouchableOpacity
                      key={f}
                      onLayout={(e) => {
                        const { x, width } = e.nativeEvent.layout;
                        logFilterLayouts.current[f] = { x, width };
                        if (selectedLogFilter === f) {
                          scrollToLogFilter(f);
                        }
                      }}
                      style={[
                        styles.logFilterPill,
                        isActive && styles.logFilterPillActive,
                      ]}
                      activeOpacity={0.7}
                      onPress={() => {
                        setSelectedLogFilter(f);
                        scrollToLogFilter(f);
                      }}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text
                        style={[
                          styles.logFilterText,
                          isActive && styles.logFilterTextActive,
                        ]}>
                        {f}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TouchableOpacity
                style={styles.downloadStatementBtn}
                activeOpacity={0.7}
                onPress={() => showToast('Statement downloaded (CSV)')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.downloadStatementBtnText}>Download statement</Text>
              </TouchableOpacity>
            </View>

            {/* TRANSACTIONS CARD */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Transactions</Text>

              {TRANSACTION_LOGS_DATA.filter(x => selectedLogFilter === 'All' || x.type === selectedLogFilter).map((item, index) => {
                const isPositive = item.amountType === 'pos';
                const isNegative = item.amountType === 'neg';

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.apiKeyItem,
                      index > 0 && styles.apiKeyItemBorderTop,
                    ]}>
                    {/* Header: Date */}
                    <Text style={styles.apiKeyLabel}>{item.date}</Text>

                    {/* Row 1: Type */}
                    <View style={styles.apiDetailRow}>
                      <Text style={styles.apiDetailLabel}>Type</Text>
                      <Text style={styles.apiDetailVal}>{item.type}</Text>
                    </View>

                    {/* Row 2: Details */}
                    <View style={styles.apiDetailRow}>
                      <Text style={styles.apiDetailLabel}>Details</Text>
                      <Text style={styles.apiDetailVal}>{item.details}</Text>
                    </View>

                    {/* Row 3: Amount */}
                    <View style={styles.apiDetailRow}>
                      <Text style={styles.apiDetailLabel}>Amount</Text>
                      <Text
                        style={[
                          styles.apiDetailVal,
                          styles.monoText,
                          isNegative && styles.logAmountNeg,
                          isPositive && styles.logAmountPos,
                        ]}>
                        {item.amount}
                      </Text>
                    </View>

                    {/* Row 4: Status */}
                    <View style={styles.apiDetailRow}>
                      <Text style={styles.apiDetailLabel}>Status</Text>
                      <View
                        style={[
                          styles.logStatusChip,
                          item.statusType === 'ok' && styles.logStatusChipOk,
                          item.statusType === 'wait' && styles.logStatusChipWait,
                          item.statusType === 'bad' && styles.logStatusChipBad,
                        ]}>
                        <Text
                          style={[
                            styles.logStatusChipText,
                            item.statusType === 'ok' && styles.logStatusChipTextOk,
                            item.statusType === 'wait' && styles.logStatusChipTextWait,
                            item.statusType === 'bad' && styles.logStatusChipTextBad,
                          ]}>
                          {item.status}
                        </Text>
                      </View>
                    </View>

                    {/* Row 5: Reference */}
                    <View style={styles.apiDetailRow}>
                      <Text style={styles.apiDetailLabel}>Reference</Text>
                      <Text style={[styles.apiDetailVal, styles.monoText]}>{item.reference}</Text>
                    </View>
                  </View>
                );
              })}

              {TRANSACTION_LOGS_DATA.filter(x => selectedLogFilter === 'All' || x.type === selectedLogFilter).length === 0 && (
                <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, color: colors.text3 || '#71747A' }}>
                    No transactions found for {selectedLogFilter}
                  </Text>
                </View>
              )}
            </View>
          </>
        )}

        {/* ============================================================== */}
        {/* TAB 10: TAX & TDS */}
        {/* ============================================================== */}
        {activeTab === 'Tax & TDS' && (() => {
          const curTax = TAX_DATA[selectedTaxFy] || TAX_DATA['FY 2026-27'];
          return (
            <>
              <View style={styles.titleSection}>
                <Text style={styles.overviewHeading}>Tax & TDS</Text>
                <Text style={styles.overviewSub}>Everything you need to file ITR for crypto in India.</Text>
              </View>

              {/* FY Selector & Action Buttons */}
              <View style={styles.logFiltersContainer}>
                <ScrollView
                  ref={taxFyScrollRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.logFiltersScroll}>
                  {TAX_FY_LIST.map(fy => {
                    const isActive = selectedTaxFy === fy;
                    return (
                      <TouchableOpacity
                        key={fy}
                        onLayout={e => {
                          const { x, width } = e.nativeEvent.layout;
                          taxFyLayouts.current[fy] = { x, width };
                          if (selectedTaxFy === fy) {
                            scrollToTaxFy(fy);
                          }
                        }}
                        style={[
                          styles.logFilterPill,
                          isActive && styles.logFilterPillActive,
                        ]}
                        activeOpacity={0.7}
                        onPress={() => {
                          setSelectedTaxFy(fy);
                          scrollToTaxFy(fy);
                        }}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text
                          style={[
                            styles.logFilterText,
                            isActive && styles.logFilterTextActive,
                          ]}>
                          {fy}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={styles.taxActionBtnsCol}>
                  <TouchableOpacity
                    style={styles.downloadStatementBtn}
                    activeOpacity={0.7}
                    onPress={() => showToast('All Form 16A certificates emailed')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.downloadStatementBtnText}>Form 16A (all quarters)</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.taxPrimaryActionBtn}
                    activeOpacity={0.7}
                    onPress={() => showToast('Schedule VDA (ITR-2/3) CSV downloaded')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.taxPrimaryActionBtnText}>Download ITR Schedule VDA</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* 4 Summary Stat Cards (2x2 Grid) */}
              <View style={styles.statsGrid}>
                {/* 1. TDS deducted */}
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>TDS deducted</Text>
                  <Text style={[styles.statValue, styles.monoText]}>{curTax.tdsDeducted}</Text>
                  <Text style={styles.statSub}>1% u/s 194S · claim in ITR</Text>
                </View>

                {/* 2. Sell turnover */}
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>Sell turnover</Text>
                  <Text style={[styles.statValue, styles.monoText]}>{curTax.sellTurnover}</Text>
                  <Text style={styles.statSub}>TDS base</Text>
                </View>

                {/* 3. Net VDA gains */}
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>Net VDA gains</Text>
                  <Text style={[styles.statValue, styles.monoText, styles.logAmountPos]}>
                    {curTax.netVdaGains}
                  </Text>
                  <Text style={styles.statSub}>futures & spot</Text>
                </View>

                {/* 4. Est. tax @ 30% + 4% cess */}
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>Est. tax @ 30% + 4% cess</Text>
                  <Text style={[styles.statValue, styles.monoText, { color: isDark ? '#F5A524' : '#B26B00' }]}>
                    {curTax.estTax}
                  </Text>
                  <Text style={styles.statSub}>before TDS credit</Text>
                </View>
              </View>

              {/* TDS DEDUCTED PER MONTH BAR CHART CARD */}
              <View style={styles.card}>
                <View style={styles.chartHeaderRow}>
                  <Text style={styles.cardTitle}>TDS deducted per month (1% · Sec 194S)</Text>
                  {selectedTdsBarIndex !== null && (
                    <Text style={styles.chartTooltipText}>
                      {curTax.monthlyTds[selectedTdsBarIndex].month}: {curTax.monthlyTds[selectedTdsBarIndex].formatted}
                    </Text>
                  )}
                </View>

                {/* Bars Area with baseline */}
                <View style={styles.barsContainer}>
                  {curTax.monthlyTds.map((m, idx) => {
                    const isSelected = selectedTdsBarIndex === idx;
                    const barHeightPct = curTax.maxMonthlyTds > 0 && m.amount > 0
                      ? Math.max(8, Math.round((m.amount / curTax.maxMonthlyTds) * 100))
                      : 0;
                    const hasValue = m.amount > 0;

                    return (
                      <TouchableOpacity
                        key={m.month}
                        style={styles.taxBarCol}
                        activeOpacity={0.8}
                        onPress={() => setSelectedTdsBarIndex(isSelected ? null : idx)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <View style={styles.taxBarTrack}>
                          {hasValue && (
                            <View
                              style={[
                                styles.taxBarFill,
                                { height: `${barHeightPct}%` },
                                isSelected && styles.taxBarFillSelected,
                              ]}
                            />
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Range labels: Apr and Mar only */}
                <View style={styles.chartFooterRow}>
                  <Text style={styles.chartRangeLabel}>Apr</Text>
                  <Text style={styles.chartRangeLabel}>Mar</Text>
                </View>
              </View>

              {/* TAX ESTIMATE CARD */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Tax estimate</Text>

                <View style={styles.taxEstimateRow}>
                  <Text style={styles.taxEstimateLabel}>Taxable VDA income</Text>
                  <Text style={[styles.taxEstimateVal, styles.monoText]}>{curTax.taxableVdaIncome}</Text>
                </View>

                <View style={styles.taxEstimateRow}>
                  <Text style={styles.taxEstimateLabel}>Tax @ 30%</Text>
                  <Text style={[styles.taxEstimateVal, styles.monoText]}>{curTax.taxAt30}</Text>
                </View>

                <View style={styles.taxEstimateRow}>
                  <Text style={styles.taxEstimateLabel}>Health & education cess 4%</Text>
                  <Text style={[styles.taxEstimateVal, styles.monoText]}>{curTax.cess4}</Text>
                </View>

                <View style={styles.taxEstimateRow}>
                  <Text style={styles.taxEstimateLabel}>Less: TDS already deducted</Text>
                  <Text style={[styles.taxEstimateVal, styles.monoText, styles.logAmountPos]}>
                    {curTax.tdsAlreadyDeducted}
                  </Text>
                </View>

                <View style={[styles.taxEstimateRow, { borderBottomWidth: 0 }]}>
                  <Text style={[styles.taxEstimateLabel, { fontWeight: '700', color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B') }]}>
                    Payable / (refund)
                  </Text>
                  <Text style={[styles.taxEstimateVal, styles.monoText, { fontWeight: '700', fontSize: 14 }]}>
                    {curTax.payableOrRefund}
                  </Text>
                </View>

                <Text style={styles.taxDisclaimerText}>
                  Estimate only, not tax advice. VDA losses can’t be set off against other income or carried forward (Sec 115BBH).
                </Text>
              </View>

              {/* QUARTERLY TDS CERTIFICATES CARD */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Quarterly TDS certificates</Text>

                {curTax.quarterlyCertificates.map((cert, index) => (
                  <View
                    key={cert.quarter}
                    style={[
                      styles.certBlock,
                      index > 0 && styles.certBlockBorderTop,
                    ]}>
                    {/* Header: Quarter Title (Q1, Q2, etc.) */}
                    <Text style={styles.certBlockTitle}>{cert.quarter}</Text>

                    {/* Row 1: Period */}
                    <View style={styles.certRow}>
                      <Text style={styles.certLabel}>Period</Text>
                      <Text style={styles.certVal}>{cert.period}</Text>
                    </View>

                    {/* Row 2: TDS */}
                    <View style={styles.certRow}>
                      <Text style={styles.certLabel}>TDS</Text>
                      <Text style={[styles.certVal, styles.monoText]}>{cert.tds}</Text>
                    </View>

                    {/* Row 3: Filed (24Q/26QE) */}
                    <View style={styles.certRow}>
                      <Text style={styles.certLabel}>Filed (24Q/26QE)</Text>
                      <Text style={styles.certVal}>{cert.filed}</Text>
                    </View>

                    {/* Row 4: Status */}
                    <View style={styles.certRow}>
                      <Text style={styles.certLabel}>Status</Text>
                      <View
                        style={[
                          styles.logStatusChip,
                          cert.statusType === 'ok' && styles.logStatusChipOk,
                          cert.statusType === 'wait' && styles.logStatusChipWait,
                          cert.statusType === 'neutral' && styles.certStatusChipNeutral,
                        ]}>
                        <Text
                          style={[
                            styles.logStatusChipText,
                            cert.statusType === 'ok' && styles.logStatusChipTextOk,
                            cert.statusType === 'wait' && styles.logStatusChipTextWait,
                            cert.statusType === 'neutral' && styles.certStatusChipTextNeutral,
                          ]}>
                          {cert.status}
                        </Text>
                      </View>
                    </View>

                    {/* Row 5: Action Button (Right aligned) */}
                    {cert.hasForm16A && (
                      <View style={styles.certBtnContainer}>
                        <TouchableOpacity
                          style={styles.certDownloadBtn}
                          activeOpacity={0.7}
                          onPress={() => showToast(`Downloading Form 16A ${cert.quarter}`)}
                          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                          <Text style={styles.certDownloadBtnText}>Form 16A</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))}
              </View>

              {/* 26AS RECONCILIATION CARD */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>26AS reconciliation</Text>
                <Text style={styles.reconSubText}>
                  We match your TDS with Form 26AS / AIS on the Income Tax portal every quarter.
                </Text>

                <View style={styles.taxEstimateRow}>
                  <Text style={styles.taxEstimateLabel}>TDS in our records</Text>
                  <Text style={[styles.taxEstimateVal, styles.monoText]}>{curTax.reconciliation.inOurRecords}</Text>
                </View>

                <View style={styles.taxEstimateRow}>
                  <Text style={styles.taxEstimateLabel}>TDS in your 26AS</Text>
                  <Text style={[styles.taxEstimateVal, styles.monoText]}>{curTax.reconciliation.inYour26AS}</Text>
                </View>

                <View style={[styles.taxEstimateRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.taxEstimateLabel}>Mismatch</Text>
                  <Text style={[styles.taxEstimateVal, styles.logAmountPos, { fontWeight: '600' }]}>
                    {curTax.reconciliation.mismatch}
                  </Text>
                </View>
              </View>
            </>
          );
        })()}

        {/* TAB 7: FIU COMPLIANCE */}
        {activeTab === 'FIU compliance' && (
          <>
            {/* FIU Compliance Header */}
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>FIU compliance</Text>
              <Text style={styles.overviewSub}>
                How we keep your account and the platform compliant.
              </Text>
            </View>

            {/* FIU-IND Registered Reporting Entity Banner Card */}
            <View style={styles.fiuBannerCard}>
              <View style={styles.fiuBannerTop}>
                <View style={styles.fiuBannerIconCircle}>
                  <Landmark size={22} color="#FFFFFF" strokeWidth={2} />
                </View>
                <View style={styles.fiuBannerTextCol}>
                  <Text style={styles.fiuBannerTitle}>
                    Registered with FIU-IND as a reporting entity
                  </Text>
                  <Text style={styles.fiuBannerDesc}>
                    Moon Exchange follows the Prevention of Money Laundering Act, 2002 and FIU-IND guidelines for Virtual Digital Asset service providers.
                  </Text>
                </View>
              </View>
              <View style={styles.fiuActiveBadge}>
                <View style={styles.fiuActiveDot} />
                <Text style={styles.fiuActiveText}>ACTIVE</Text>
              </View>
            </View>

            {/* 1. YOUR COMPLIANCE STATUS CARD */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Your compliance status</Text>

              <View style={styles.fiuPlainRow}>
                <Text style={styles.fiuStatusLabel}>KYC level</Text>
                <Text style={[styles.fiuStatusVal, styles.fiuPosVal]}>
                  Full · PAN + Aadhaar + liveness
                </Text>
              </View>

              <View style={styles.fiuPlainRow}>
                <Text style={styles.fiuStatusLabel}>Customer risk category</Text>
                <Text style={styles.fiuStatusVal}>Low</Text>
              </View>

              <View style={styles.fiuPlainRow}>
                <Text style={styles.fiuStatusLabel}>Next periodic re-KYC</Text>
                <Text style={styles.fiuStatusVal}>Mar 2027</Text>
              </View>

              <View style={styles.fiuFundsRow}>
                <View style={styles.fiuFundsLeft}>
                  <Text style={styles.fiuStatusLabel}>Source of funds declaration</Text>
                  <TouchableOpacity
                    style={styles.fiuPillBtn}
                    activeOpacity={0.7}
                    onPress={() => showToast('Declaration form opened')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.fiuPillBtnText}>Update</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.fiuStatusVal}>Salary · submitted 12 Mar 2024</Text>
              </View>

              <View style={styles.fiuPlainRow}>
                <Text style={styles.fiuStatusLabel}>Linked bank accounts in your name</Text>
                <Text style={styles.fiuStatusVal}>2 verified (penny-drop)</Text>
              </View>

              <View style={styles.fiuPlainRow}>
                <Text style={styles.fiuStatusLabel}>Daily withdrawal limit</Text>
                <Text style={[styles.fiuStatusVal, styles.monoText]}>₹1 Cr</Text>
              </View>
            </View>

            {/* 2. WHAT THIS MEANS FOR YOU CARD */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>What this means for you</Text>
              {FIU_WHAT_THIS_MEANS.map((item) => (
                <View key={item.title} style={styles.fiuStepRow}>
                  <View style={styles.fiuCheckCircle}>
                    <Check
                      size={12}
                      color={colors.pos || (isDark ? '#00BD84' : '#00875F')}
                      strokeWidth={2.5}
                    />
                  </View>
                  <View style={styles.fiuStepTextCol}>
                    <Text style={styles.fiuStepTitle}>{item.title}</Text>
                    <Text style={styles.fiuStepSub}>{item.sub}</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* 3. TRAVEL RULE · SAVED BENEFICIARIES CARD */}
            <View style={styles.card}>
              <View style={styles.cardHeaderWithBtn}>
                <Text style={styles.cardTitle}>Travel rule · saved beneficiaries</Text>
                <TouchableOpacity
                  style={styles.fiuHeaderAddBtn}
                  activeOpacity={0.7}
                  onPress={() => showToast('Add beneficiary: name, relationship and wallet type are required by the travel rule')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.fiuHeaderAddBtnText}>+ Add</Text>
                </TouchableOpacity>
              </View>

              {FIU_BENEFICIARIES_DATA.map((ben, idx) => (
                <View
                  key={ben.name + idx}
                  style={[
                    styles.fiuBenSection,
                    idx > 0 && styles.fiuBenDivider,
                  ]}>
                  <Text style={styles.fiuBenTitle}>{ben.name}</Text>

                  <View style={styles.fiuBenRow}>
                    <Text style={styles.fiuBenLabel}>Wallet</Text>
                    <Text style={styles.fiuBenVal}>{ben.wallet}</Text>
                  </View>

                  <View style={styles.fiuBenRow}>
                    <Text style={styles.fiuBenLabel}>Address</Text>
                    <Text style={[styles.fiuBenVal, styles.monoText]}>{ben.address}</Text>
                  </View>

                  <View style={styles.fiuBenRow}>
                    <Text style={styles.fiuBenLabel}>Status</Text>
                    <View
                      style={[
                        styles.fiuStatusChip,
                        ben.statusType === 'ok'
                          ? styles.fiuStatusChipOk
                          : styles.fiuStatusChipWait,
                      ]}>
                      <Text
                        style={[
                          styles.fiuStatusChipText,
                          ben.statusType === 'ok'
                            ? styles.fiuStatusChipTextOk
                            : styles.fiuStatusChipTextWait,
                        ]}>
                        {ben.status}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>

            {/* 4. GRIEVANCE REDRESSAL CARD */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Grievance redressal</Text>

              <View style={styles.fiuPlainRow}>
                <Text style={styles.fiuStatusLabel}>Grievance officer</Text>
                <Text style={styles.fiuStatusVal}>Ananya Rao</Text>
              </View>

              <View style={styles.fiuPlainRow}>
                <Text style={styles.fiuStatusLabel}>Email</Text>
                <Text style={styles.fiuStatusVal}>grievance@moonexchange.in</Text>
              </View>

              <View style={styles.fiuPlainRow}>
                <Text style={styles.fiuStatusLabel}>Response time</Text>
                <Text style={[styles.fiuStatusVal, styles.fiuPosVal]}>Within 7 days (SLA)</Text>
              </View>

              <View style={styles.fiuFundsRow}>
                <View style={styles.fiuFundsLeft}>
                  <Text style={styles.fiuStatusLabel}>Open tickets</Text>
                  <TouchableOpacity
                    style={styles.fiuPillBtn}
                    activeOpacity={0.7}
                    onPress={() => showToast('Raise ticket')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.fiuPillBtnText}>Raise ticket</Text>
                  </TouchableOpacity>
                </View>
                <Text style={[styles.fiuStatusVal, styles.monoText]}>0</Text>
              </View>
            </View>

            {/* 5. POLICIES & DISCLOSURES CARD */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Policies & disclosures</Text>
              {FIU_DOCS_DATA.map((doc, idx) => (
                <TouchableOpacity
                  key={doc.label}
                  style={[
                    styles.fiuDocRow,
                    idx > 0 && styles.fiuDocDivider,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => showToast(`Opening ${doc.label}`)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={styles.fiuDocTextCol}>
                    <Text style={styles.fiuDocLabel}>{doc.label}</Text>
                    {!!doc.sub && <Text style={styles.fiuDocSub}>{doc.sub}</Text>}
                  </View>
                  <ChevronRight size={18} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* TAB 8: PROOF OF RESERVES */}
        {activeTab === 'Proof of reserves' && (
          <>
            {/* Proof of Reserves Header */}
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>Proof of reserves</Text>
              <Text style={styles.overviewSub}>
                Every rupee and coin you hold is backed 1:1 or more.
              </Text>
            </View>

            {/* Top 4 KPIs Grid (2x2) */}
            <View style={styles.porKpiGrid}>
              {POR_KPIS.map((kpi) => (
                <View key={kpi.label} style={styles.porKpiCard}>
                  <Text style={styles.porKpiLabel}>{kpi.label}</Text>
                  <Text style={styles.porKpiVal}>{kpi.val}</Text>
                  <Text style={[styles.porKpiSub, kpi.isPos && styles.porKpiSubPos]}>
                    {kpi.sub}
                  </Text>
                </View>
              ))}
            </View>

            {/* Reserve ratio over time Chart Card */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Reserve ratio over time</Text>
              <View style={styles.porChartBox}>
                <Svg viewBox="0 0 600 150" style={{ width: '100%', height: 130 }}>
                  <Defs>
                    <LinearGradient id="porGradient" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0%" stopColor="#1F69FF" stopOpacity={isDark ? 0.35 : 0.18} />
                      <Stop offset="100%" stopColor="#1F69FF" stopOpacity={0.0} />
                    </LinearGradient>
                  </Defs>
                  <Polygon
                    points="0,150 0.0,136.0 120.0,97.2 240.0,69.5 360.0,86.1 480.0,36.2 600.0,14.0 600,150"
                    fill="url(#porGradient)"
                  />
                  <Polyline
                    points="0.0,136.0 120.0,97.2 240.0,69.5 360.0,86.1 480.0,36.2 600.0,14.0"
                    fill="none"
                    stroke="#1F69FF"
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                  />
                </Svg>
                <View style={styles.porChartDatesRow}>
                  <Text style={styles.porChartDateText}>May 2026</Text>
                  <Text style={styles.porChartDateText}>Oct 2026</Text>
                </View>
              </View>
            </View>

            {/* Verify your balance Card */}
            <View style={styles.card}>
              <View style={styles.cardHeaderWithBtn}>
                <Text style={styles.cardTitle}>Verify your balance</Text>
                <TouchableOpacity
                  style={styles.porVerifyBtn}
                  activeOpacity={0.7}
                  onPress={() => showToast('✓ Your balance is included in the 01 Oct 2026 Merkle root')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.porVerifyBtnText}>Verify now</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.porMerkleSub}>
                Your balance is a leaf in the Merkle tree published with each attestation. Check it yourself — no trust needed.
              </Text>

              {POR_MERKLE_DATA.map((item) => (
                <View key={item.label} style={styles.fiuPlainRow}>
                  <Text style={styles.fiuStatusLabel}>{item.label}</Text>
                  <Text style={[styles.fiuStatusVal, item.isMono && styles.monoText]}>
                    {item.val}
                  </Text>
                </View>
              ))}
            </View>

            {/* Reserves by asset Card */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Reserves by asset</Text>

              {POR_ASSETS_DATA.map((row, idx) => (
                <View
                  key={row.asset}
                  style={[
                    styles.porAssetBlock,
                    idx > 0 && styles.porAssetDivider,
                  ]}>
                  <Text style={styles.porAssetTitle}>{row.asset}</Text>

                  <View style={styles.porAssetRow}>
                    <Text style={styles.porAssetLabel}>User balances</Text>
                    <Text style={[styles.porAssetVal, styles.monoText]}>{row.userBal}</Text>
                  </View>

                  <View style={styles.porAssetRow}>
                    <Text style={styles.porAssetLabel}>Reserves</Text>
                    <Text style={[styles.porAssetVal, styles.monoText]}>{row.reserves}</Text>
                  </View>

                  <View style={styles.porAssetRow}>
                    <Text style={styles.porAssetLabel}>Ratio</Text>
                    <Text style={[styles.porAssetVal, styles.fiuPosVal, styles.monoText]}>
                      {row.ratio}
                    </Text>
                  </View>

                  <View style={styles.porAssetRow}>
                    <Text style={styles.porAssetLabel}>Status</Text>
                    <View style={styles.fiuStatusChipOk}>
                      <Text style={styles.fiuStatusChipTextOk}>{row.status}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </>
        )}

        {/* ========================================================================= */}
        {/* RESPONSIBLE TRADING TAB */}
        {/* ========================================================================= */}
        {activeTab === 'Responsible trading' && (
          <>
            <View style={styles.titleSection}>
              <Text style={styles.overviewHeading}>Responsible trading</Text>
              <Text style={styles.overviewSub}>
                Limits and breaks that keep you in control.
              </Text>
            </View>

            {/* Top Warning/Notice Box */}
            <View style={styles.riskNoticeBox}>
              <HeartPulse size={16} color={colors.primary || '#1F69FF'} style={{ marginTop: 2, flexShrink: 0 }} />
              <Text style={styles.riskNoticeText}>
                Futures are high risk. 9 out of 10 new traders lose money in their first 3 months. These limits help you stay in control — lowering a limit applies instantly; raising it takes 24 hours.
              </Text>
            </View>

            {/* Top 3 KPIs Grid */}
            <View style={styles.porKpiGrid}>
              {RISK_KPIS.map((kpi) => (
                <View key={kpi.label} style={styles.porKpiCard}>
                  <Text style={styles.porKpiLabel}>{kpi.label}</Text>
                  <Text style={styles.porKpiVal}>{kpi.val}</Text>
                  <Text style={[styles.porKpiSub, (kpi.isPos || (kpi as any).tone === 'pos') && styles.porKpiSubPos]}>
                    {kpi.sub}
                  </Text>
                </View>
              ))}
            </View>

            {/* Card 1: Limits */}
            <View style={styles.card}>
              <View style={styles.riskCardHeader}>
                <Text style={styles.cardTitle}>Limits</Text>
                <TouchableOpacity
                  style={styles.riskEditBtn}
                  activeOpacity={0.7}
                  onPress={() => {
                    setTempLimits({
                      daily: limitsData.find(x => x.label === 'Daily loss limit')?.val || '₹25,000',
                      weekly: limitsData.find(x => x.label === 'Weekly loss limit')?.val || '₹75,000',
                      posSize: limitsData.find(x => x.label === 'Max position size')?.val || '₹10,00,000',
                      leverage: limitsData.find(x => x.label === 'Max leverage')?.val || '25×',
                    });
                    setEditLimitsModalVisible(true);
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.riskEditBtnText}>Edit limits</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.riskLimitsList}>
                {limitsData.map((row, idx) => (
                  <View
                    key={row.label}
                    style={[
                      styles.riskLimitRow,
                      idx > 0 && styles.riskLimitRowBorder,
                    ]}>
                    <Text style={styles.riskLimitLabel}>{row.label}</Text>
                    <Text style={styles.riskLimitVal}>{row.val}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Card 2: Session controls */}
            <View style={styles.card}>
              <Text style={[styles.cardTitle, { marginBottom: 12 }]}>Session controls</Text>

              <View style={styles.riskToggleRow}>
                <View style={styles.riskToggleTextCol}>
                  <Text style={styles.riskToggleTitle}>Reality check every 2 hours</Text>
                  <Text style={styles.riskToggleSub}>Shows time spent and PnL for the session</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setRealityCheck(!realityCheck)}
                  style={[styles.toggleTrack, realityCheck && styles.toggleTrackActive]}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, realityCheck && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>

              <View style={[styles.riskToggleRow, styles.riskToggleRowBorder]}>
                <View style={styles.riskToggleTextCol}>
                  <Text style={styles.riskToggleTitle}>Block trading 01:00–06:00 IST</Text>
                  <Text style={styles.riskToggleSub}>Your worst-performing hours</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setBlockNight(!blockNight)}
                  style={[styles.toggleTrack, blockNight && styles.toggleTrackActive]}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, blockNight && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>

              <View style={[styles.riskToggleRow, styles.riskToggleRowBorder]}>
                <View style={styles.riskToggleTextCol}>
                  <Text style={styles.riskToggleTitle}>Cool-down after 3 losing trades in a row</Text>
                  <Text style={styles.riskToggleSub}>Pauses new orders for 30 minutes</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setCooldownLosses(!cooldownLosses)}
                  style={[styles.toggleTrack, cooldownLosses && styles.toggleTrackActive]}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, cooldownLosses && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Card 3: Take a break */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Take a break</Text>
              <Text style={styles.riskBreakSub}>
                Pause trading. You can still withdraw funds during a break.
              </Text>

              <View style={styles.breakPillsGrid}>
                {BREAK_OPTIONS.map((opt) => {
                  const isSelected = selectedBreak === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[
                        styles.breakPillBtn,
                        isSelected && styles.breakPillBtnActive,
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleSelectBreak(opt)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text
                        style={[
                          styles.breakPillText,
                          isSelected && styles.breakPillTextActive,
                        ]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {selectedBreak && (
                <View style={styles.breakActiveNotice}>
                  <CheckCircle2 size={14} color={colors.pos || '#00C087'} />
                  <Text style={styles.breakActiveNoticeText}>
                    Active break: <Text style={{ fontWeight: '700' }}>{selectedBreak}</Text>. You can still withdraw.
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Dropdown Options Modal */}
      <Modal
        visible={pickerModal.visible}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerModal({ ...pickerModal, visible: false })}>
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setPickerModal({ ...pickerModal, visible: false })}
          />
          <View style={[styles.modalCard, { paddingBottom: Math.max(28, insets.bottom + 14) }]}>
            <View style={styles.modalDragHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{pickerModal.title}</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setPickerModal({ ...pickerModal, visible: false })}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={18} color={colors.text2 || '#555A65'} />
              </TouchableOpacity>
            </View>

            {pickerModal.options.map((opt) => {
              const isSelected = opt === pickerModal.selected;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[styles.modalOption, isSelected && styles.modalOptionSelected]}
                  activeOpacity={0.7}
                  onPress={() => {
                    pickerModal.onSelect(opt);
                    setPickerModal({ ...pickerModal, visible: false });
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextSelected]}>
                    {opt}
                  </Text>
                  {isSelected && <Check size={16} color={isDark ? '#00BD84' : '#00875F'} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Edit Limits Modal */}
      <Modal
        visible={editLimitsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditLimitsModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setEditLimitsModalVisible(false)}
          />
          <View style={[styles.modalCard, { paddingBottom: Math.max(28, insets.bottom + 14) }]}>
            <View style={styles.modalDragHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit limits</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setEditLimitsModalVisible(false)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={18} color={colors.text2 || '#555A65'} />
              </TouchableOpacity>
            </View>
            <Text style={styles.riskModalSub}>
              Lowering a limit applies instantly; raising it takes 24 hours.
            </Text>

            <View style={styles.riskInputGroup}>
              <Text style={styles.riskInputLabel}>Daily loss limit (₹)</Text>
              <TextInput
                style={styles.riskTextInput}
                value={tempLimits.daily}
                onChangeText={(t) => setTempLimits({ ...tempLimits, daily: t })}
                placeholder="₹25,000"
                placeholderTextColor={colors.text3 || '#71747A'}
              />
            </View>

            <View style={styles.riskInputGroup}>
              <Text style={styles.riskInputLabel}>Weekly loss limit (₹)</Text>
              <TextInput
                style={styles.riskTextInput}
                value={tempLimits.weekly}
                onChangeText={(t) => setTempLimits({ ...tempLimits, weekly: t })}
                placeholder="₹75,000"
                placeholderTextColor={colors.text3 || '#71747A'}
              />
            </View>

            <View style={styles.riskInputGroup}>
              <Text style={styles.riskInputLabel}>Max position size (₹)</Text>
              <TextInput
                style={styles.riskTextInput}
                value={tempLimits.posSize}
                onChangeText={(t) => setTempLimits({ ...tempLimits, posSize: t })}
                placeholder="₹10,00,000"
                placeholderTextColor={colors.text3 || '#71747A'}
              />
            </View>

            <View style={styles.riskInputGroup}>
              <Text style={styles.riskInputLabel}>Max leverage</Text>
              <TextInput
                style={styles.riskTextInput}
                value={tempLimits.leverage}
                onChangeText={(t) => setTempLimits({ ...tempLimits, leverage: t })}
                placeholder="25×"
                placeholderTextColor={colors.text3 || '#71747A'}
              />
            </View>

            <TouchableOpacity
              style={styles.riskSaveBtn}
              activeOpacity={0.8}
              onPress={() => {
                setLimitsData([
                  { label: 'Daily loss limit', val: tempLimits.daily },
                  { label: 'Weekly loss limit', val: tempLimits.weekly },
                  { label: 'Max position size', val: tempLimits.posSize },
                  { label: 'Max leverage', val: tempLimits.leverage },
                ]);
                setEditLimitsModalVisible(false);
                showToast('Limits updated successfully');
              }}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.riskSaveBtnText}>Save limits</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 2FA Setup / Enable / Disable / Backup Codes Modal */}
      <TwoFactorModal
        visible={twoFaModalVisible}
        twoFaEnabled={twoFaEnabled}
        navigation={navigation}
        onClose={() => setTwoFaModalVisible(false)}
        onStatusChanged={(enabled, msg, withdrawLockedUntil) => {
          setTwoFaEnabled(enabled);
          setProfile((prev) =>
            prev
              ? {
                ...prev,
                two_fa_enabled: enabled,
                ...(withdrawLockedUntil ? { withdraw_locked_until: withdrawLockedUntil } : {}),
              }
              : prev,
          );
          if (!enabled && withdrawLockedUntil) {
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message: msg,
            });
          } else {
            showToast(msg);
          }
        }}
      />

      {/* Change Password Modal (2-step /user/change-password) */}
      <ChangePasswordModal
        visible={pwModalVisible}
        twoFaEnabled={twoFaEnabled}
        navigation={navigation}
        onClose={() => setPwModalVisible(false)}
        onSuccess={({ message, withdrawLockedUntil }) => {
          if (withdrawLockedUntil) {
            setProfile((prev) =>
              prev ? { ...prev, withdraw_locked_until: withdrawLockedUntil } : prev,
            );
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message,
            });
          } else {
            showToast(message || 'MPIN updated');
          }
        }}
      />

      {/* Logged-in Devices Modal (GET /user/sessions & DELETE /user/sessions/:session_id) */}
      <LoggedInDevicesModal
        visible={devicesModalVisible}
        initialSessions={devicesList}
        navigation={navigation}
        onClose={() => setDevicesModalVisible(false)}
        onSessionsChange={(nextSessions) => {
          sessionsLoadedRef.current = true;
          setDevicesList(nextSessions);
        }}
        onShowToast={showToast}
      />

      {/* Change Email Modal (2-step /user/change-email) */}
      <ChangeEmailModal
        visible={changeEmailModalVisible}
        currentEmail={profile?.email || user.email}
        navigation={navigation}
        onClose={() => setChangeEmailModalVisible(false)}
        onSuccess={({ email, message, withdrawLockedUntil }) => {
          setProfile((prev) =>
            prev
              ? {
                ...prev,
                email,
                email_verified: true,
                ...(withdrawLockedUntil ? { withdraw_locked_until: withdrawLockedUntil } : {}),
              }
              : prev,
          );
          if (withdrawLockedUntil) {
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message,
            });
          } else {
            showToast(message || 'Email changed successfully');
          }
        }}
      />

      {/* Change Mobile Modal (2-step /user/change-mobile) */}
      <ChangeMobileModal
        visible={changeMobileModalVisible}
        currentMobile={profile?.mobile || user.phone}
        navigation={navigation}
        onClose={() => setChangeMobileModalVisible(false)}
        onSuccess={({ mobile, message, withdrawLockedUntil }) => {
          setProfile((prev) =>
            prev
              ? {
                ...prev,
                mobile,
                mobile_verified: true,
                ...(withdrawLockedUntil ? { withdraw_locked_until: withdrawLockedUntil } : {}),
              }
              : prev,
          );
          if (withdrawLockedUntil) {
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message,
            });
          } else {
            showToast(message || 'Mobile number changed successfully');
          }
        }}
      />

      {/* Update Profile Name Modal (PUT /user/profile) */}
      <ChangeNameModal
        visible={changeNameModalVisible}
        currentName={profile?.name || (user.name && user.name !== 'Trader' ? user.name : '')}
        kycStatus={profile?.kyc_status}
        navigation={navigation}
        onClose={() => setChangeNameModalVisible(false)}
        onSuccess={({ name, message }) => {
          setProfile((prev) => (prev ? { ...prev, name } : prev));
          showToast(message || 'Profile name updated successfully', 'success');
        }}
      />

      {/* Set Anti-Phishing Code Modal (POST /user/anti-phishing-code) */}
      <AntiPhishingModal
        visible={antiPhishingModalVisible}
        currentCode={profile?.anti_phishing_code}
        twoFaEnabled={twoFaEnabled}
        navigation={navigation}
        onClose={() => setAntiPhishingModalVisible(false)}
        onSuccess={({ antiPhishingCode, message }) => {
          setProfile((prev) =>
            prev ? { ...prev, anti_phishing_code: antiPhishingCode } : prev,
          );
          showToast(message || 'Anti-phishing code saved successfully', 'success');
        }}
      />

      {/* Set / Change Withdrawal Password (PIN) Modal (POST /user/withdrawal-password) */}
      <WithdrawalPasswordModal
        visible={withdrawalPinModalVisible}
        withdrawalPasswordSet={Boolean(profile?.withdrawal_password_set)}
        twoFaEnabled={twoFaEnabled}
        navigation={navigation}
        onClose={() => setWithdrawalPinModalVisible(false)}
        onSuccess={({ message, withdrawLockedUntil }) => {
          setProfile((prev) =>
            prev
              ? {
                ...prev,
                withdrawal_password_set: true,
                ...(withdrawLockedUntil ? { withdraw_locked_until: withdrawLockedUntil } : {}),
              }
              : prev,
          );
          if (withdrawLockedUntil) {
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message:
                message ||
                'Withdrawal password changed successfully. Withdrawals are locked for 24 hours for your protection.',
            });
          } else {
            showToast(message || 'Withdrawal password saved successfully', 'success');
          }
        }}
      />

      {/* 24h Withdrawals Disabled Countdown Popup */}
      <WithdrawalLockModal
        visible={withdrawLockModal.visible}
        withdrawLockedUntil={withdrawLockModal.lockedUntil}
        message={withdrawLockModal.message}
        onClose={() => setWithdrawLockModal({ visible: false, lockedUntil: null })}
      />

      {/* Styled Top Toast Notification (Success green / Error red) */}
      <AuthToast message={toastMessage} variant={toastVariant} />
    </SafeAreaView>
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF'),
    },
    header: {
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22, 23, 27, 0.06)',
    },
    backBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.10)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    headerTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 18,
      fontWeight: '700',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 14,
    },

    // Horizontal Tabs
    tabsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 16,
    },
    tabPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    tabPillSelected: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      borderColor: isDark ? '#FFFFFF' : '#16171B',
    },
    tabPillText: {
      color: colors.text2 || (isDark ? '#D0D3DB' : '#71747A'),
      fontSize: 12,
      fontWeight: '600',
    },
    tabPillTextSelected: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontWeight: '800',
    },

    // Section title
    titleSection: {
      marginBottom: 12,
      paddingHorizontal: 2,
    },
    overviewHeading: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
      marginBottom: 3,
    },
    overviewSub: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
    },

    // Compliance Card
    complianceCard: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 16,
      marginBottom: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    complianceTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    complianceIconBox: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: 'rgba(62, 99, 221, 0.15)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    complianceTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13,
      fontWeight: '700',
      flex: 1,
    },
    complianceDesc: {
      color: colors.text2 || (isDark ? '#C8CAD0' : '#71747A'),
      fontSize: 12,
      lineHeight: 17,
      marginBottom: 12,
    },
    complianceBtn: {
      backgroundColor: isDark ? '#26252A' : '#F1F1F2',
      borderRadius: 10,
      borderWidth: 0,
      paddingVertical: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    complianceBtnText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
    },

    // Stats Grid
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginBottom: 12,
    },
    statCard: {
      width: '48%',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    statLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '500',
    },
    statValue: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 17,
      fontWeight: '800',
      marginTop: 4,
      marginBottom: 2,
    },
    statSub: {
      color: colors.text3 || '#71747A',
      fontSize: 10.5,
      fontWeight: '500',
    },

    // Card general
    card: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 16,
      marginBottom: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    cardSectionTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    cardTitle: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
      marginBottom: 12,
    },
    cardHeaderWithBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    monoText: {
      fontVariant: ['tabular-nums'],
    },

    // Equity
    equityTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    equityPnlText: {
      color: '#10B981',
      fontSize: 13,
      fontWeight: '700',
    },
    chartWrapper: {
      marginTop: 8,
      marginBottom: 4,
    },
    chartDatesRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 4,
    },
    chartDateText: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
    },

    // Health
    healthTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    healthStatusText: {
      color: '#F43F5E',
      fontSize: 11,
      fontWeight: '700',
    },
    healthScoreRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginBottom: 8,
    },
    healthScoreBig: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 28,
      fontWeight: '800',
    },
    healthScoreTotal: {
      color: colors.text3 || '#71747A',
      fontSize: 14,
      fontWeight: '500',
      marginLeft: 2,
    },
    healthTrack: {
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(22, 23, 27, 0.08)',
      overflow: 'hidden',
      marginBottom: 16,
    },
    healthFill: {
      width: '35%',
      height: '100%',
      backgroundColor: '#F43F5E',
      borderRadius: 2,
    },
    healthItemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
    },
    healthItemTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13,
      fontWeight: '600',
    },
    healthItemSub: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      marginTop: 2,
    },
    todoBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(245, 158, 11, 0.12)',
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
      gap: 3,
    },
    todoBadgeText: {
      color: '#F59E0B',
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    innerDivider: {
      height: 1,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(22, 23, 27, 0.06)',
      marginVertical: 4,
    },

    // Recent Activity
    activityHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 6,
      marginBottom: 10,
      paddingHorizontal: 2,
    },
    activityHeading: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    allLogsBtn: {
      backgroundColor: isDark ? '#26252A' : '#F1F1F2',
      borderWidth: 0,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    allLogsBtnText: {
      color: colors.text2 || (isDark ? '#D0D3DB' : '#71747A'),
      fontSize: 11,
      fontWeight: '600',
    },
    activityItemBox: {
      paddingVertical: 8,
    },
    activityDate: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13,
      fontWeight: '700',
      marginBottom: 6,
    },
    activityFieldRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 3,
    },
    activityFieldLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
    },
    activityFieldValue: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '500',
    },
    statusPill: {
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    statusProcessing: {
      backgroundColor: 'rgba(245, 158, 11, 0.15)',
    },
    statusDone: {
      backgroundColor: 'rgba(16, 185, 129, 0.15)',
    },
    statusPillText: {
      fontSize: 11,
      fontWeight: '700',
    },
    statusTextProcessing: {
      color: '#F59E0B',
    },
    statusTextDone: {
      color: '#10B981',
    },

    // Positions tab styles
    positionsActionRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 6,
      marginBottom: 12,
      paddingHorizontal: 2,
    },
    openPositionsTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    positionsBtnGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    closeAllBtn: {
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(22, 23, 27, 0.12)',
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 7,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    closeAllBtnText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
    },
    goTradeBtn: {
      backgroundColor: '#3E63DD',
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 7,
    },
    goTradeBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },

    posCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    posSymbol: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    posBadge: {
      borderRadius: 4,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    posBadgeLong: {
      backgroundColor: 'rgba(16, 185, 129, 0.15)',
    },
    posBadgeShort: {
      backgroundColor: 'rgba(244, 63, 94, 0.15)',
    },
    posBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    posBadgeTextLong: {
      color: '#10B981',
    },
    posBadgeTextShort: {
      color: '#F43F5E',
    },
    posFieldRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 3,
    },
    posFieldLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
    },
    posFieldValue: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '500',
    },
    posCloseBtn: {
      alignSelf: 'flex-end',
      backgroundColor: isDark ? (colors.bg2 || '#1F2026') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(22, 23, 27, 0.12)',
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 6,
      marginTop: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    posCloseBtnText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
    },

    // Horizontal Bar Rows
    barItemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 10,
    },
    barItemLabel: {
      width: 70,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      fontSize: 12,
      fontWeight: '500',
    },
    barTrack: {
      flex: 1,
      height: 6,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 3,
      marginHorizontal: 10,
      overflow: 'hidden',
    },
    barFillBlue: {
      height: '100%',
      backgroundColor: '#3E63DD',
      borderRadius: 3,
    },
    barFillGreen: {
      height: '100%',
      backgroundColor: '#10B981',
      borderRadius: 3,
    },
    barFillRed: {
      height: '100%',
      backgroundColor: '#F43F5E',
      borderRadius: 3,
    },
    barItemValue: {
      width: 60,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
      textAlign: 'right',
    },
    liqNoticeText: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      lineHeight: 16,
      marginTop: 6,
    },

    // Sub Accounts tab styles
    subStatsGrid: {
      marginBottom: 16,
    },
    subStatsRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 10,
    },
    subStatCard: {
      flex: 1,
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    subStatCardFull: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    subAccountsHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
      paddingHorizontal: 2,
    },
    subAccountsSectionTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    createSubBtn: {
      backgroundColor: '#3E63DD',
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    createSubBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    mainBadge: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.06)',
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    mainBadgeText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      fontSize: 11,
      fontWeight: '700',
    },
    subAccountHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    subAccountTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    tradingBadge: {
      backgroundColor: isDark ? (colors.bg2 || '#1F2026') : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    tradingBadgeText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      fontSize: 11,
      fontWeight: '600',
    },
    subAccountFieldRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 3,
    },
    subAccountLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
    },
    subAccountValue: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
    },
    subAccountActionBtn: {
      alignSelf: 'flex-end',
      backgroundColor: isDark ? '#26252A' : '#F1F1F2',
      borderWidth: 0,
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 6,
      marginTop: 10,
    },
    subAccountActionBtnText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
    },
    subAccountInfoCard: {
      flexDirection: 'row',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 16,
      marginTop: 2,
      marginBottom: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    subAccountInfoText: {
      flex: 1,
      color: colors.text3 || (isDark ? '#8E929B' : '#71747A'),
      fontSize: 12,
      lineHeight: 18,
    },

    // Trading bots tab styles
    botSectionHeading: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
      marginTop: 20,
      marginBottom: 12,
      paddingHorizontal: 2,
    },
    botCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    botCardTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    botStatusBadge: {
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    botStatusRunning: {
      backgroundColor: 'rgba(16, 185, 129, 0.12)',
    },
    botStatusPaused: {
      backgroundColor: 'rgba(245, 158, 11, 0.12)',
    },
    botStatusText: {
      fontSize: 11,
      fontWeight: '600',
    },
    botStatusTextRunning: {
      color: '#10B981',
    },
    botStatusTextPaused: {
      color: '#F59E0B',
    },
    templateGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 12,
      marginBottom: 20,
    },
    templateCard: {
      width: '48.2%',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      justifyContent: 'space-between',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    templateIconBox: {
      width: 36,
      height: 36,
      borderRadius: 9,
      backgroundColor: 'rgba(62, 99, 221, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    templateTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 6,
    },
    templateDesc: {
      color: colors.text3 || (isDark ? '#8E929B' : '#71747A'),
      fontSize: 11.5,
      lineHeight: 16,
      marginBottom: 14,
      minHeight: 48,
    },
    templateCreateBtn: {
      backgroundColor: isDark ? (colors.bg2 || '#1F2026') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(22, 23, 27, 0.12)',
      borderRadius: 8,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
      width: '100%',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    templateCreateBtnText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
    },

    // Profile tab styles
    profileRowsList: {
      width: '100%',
    },
    profileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.08)',
    },
    profileLabel: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      fontSize: 13.5,
      fontWeight: '500',
    },
    profileValue: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13.5,
      fontWeight: '600',
      textAlign: 'right',
    },
    profileValueWithBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    profileSmallBtn: {
      height: 28,
      paddingHorizontal: 10,
      borderRadius: 8,
      backgroundColor: isDark ? '#26252A' : '#F1F1F2',
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileSmallBtnText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
    },
    profileStepList: {
      width: '100%',
    },
    profileStepItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.08)',
    },
    profileIconDot: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    profileStepTextCol: {
      flex: 1,
    },
    profileStepTitle: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13.5,
      fontWeight: '600',
    },
    profileStepSub: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 2,
    },
    nomineeDesc: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      fontSize: 13,
      lineHeight: 18,
    },
    nomineeBox: {
      borderRadius: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22,23,27,0.08)',
      padding: 12,
    },
    nomineeRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    nomineeName: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13.5,
      fontWeight: '600',
    },
    nomineeRel: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 2,
    },
    bankNameCol: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    profileStatusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    profileStatusDot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      marginRight: 5,
    },
    profileStatusPillText: {
      fontSize: 11.5,
      fontWeight: '600',
    },

    // Preference Fields
    fieldBox: {
      marginBottom: 14,
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      marginBottom: 6,
    },
    dropdownBtn: {
      height: 44,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: isDark ? '#16171B' : '#F6F7F9',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
    },
    dropdownValue: {
      fontSize: 13.5,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },

    // Segmented Control
    prefRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.08)',
      marginBottom: 12,
    },
    prefTextCol: {
      flex: 1,
      paddingRight: 14,
    },
    prefLabel: {
      fontSize: 13.5,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    prefSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      marginTop: 2,
    },
    segmentedContainer: {
      flexDirection: 'row',
      backgroundColor: isDark ? '#26252A' : '#EAEBEE',
      borderRadius: 8,
      padding: 3,
      gap: 3,
    },
    segmentedBtn: {
      height: 28,
      paddingHorizontal: 14,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentedBtnActive: {
      backgroundColor: isDark ? '#3E3F45' : '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 1,
      elevation: 1,
    },
    segmentedBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    segmentedBtnTextActive: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontWeight: '700',
    },

    // Toggles
    prefToggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.08)',
    },
    prefToggleRowNoBorder: {
      borderBottomWidth: 0,
    },
    toggleTrack: {
      width: 38,
      height: 22,
      borderRadius: 11,
      backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#D1D5DB',
      padding: 2,
      justifyContent: 'center',
    },
    toggleTrackActive: {
      backgroundColor: '#0040e9',
    },
    toggleKnob: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: '#FFFFFF',
      alignSelf: 'flex-start',
    },
    toggleKnobActive: {
      backgroundColor: '#FFFFFF',
      alignSelf: 'flex-end',
    },

    // Simple Mode & Matrix Additions
    cardHeaderCol: {
      marginBottom: 6,
    },
    cardSubText: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      marginTop: 3,
      lineHeight: 17,
    },
    simpleModeBtnRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 12,
      marginBottom: 10,
    },
    simpleModeBtn: {
      flex: 1,
      height: 38,
      borderRadius: 8,
      backgroundColor: isDark ? '#26252A' : '#F1F1F2',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    simpleModeBtnText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    cardActionBtns: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    sfGroup: {
      marginTop: 16,
    },
    sfGroupTitle: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.text3 || '#71747A',
      letterSpacing: 0.8,
      marginBottom: 4,
    },
    matrixHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22,23,27,0.08)',
      marginTop: 8,
    },
    matrixColHeaderEvent: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: colors.text3 || '#71747A',
    },
    matrixColHeaderChannel: {
      width: 44,
      textAlign: 'center',
      fontSize: 12,
      fontWeight: '600',
      color: colors.text3 || '#71747A',
    },
    matrixRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.06)',
    },
    matrixEventCol: {
      flex: 1,
      paddingRight: 8,
    },
    matrixEventTitle: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    matrixEventSub: {
      fontSize: 11.5,
      color: colors.text3 || '#71747A',
      marginTop: 2,
    },
    matrixChannelCol: {
      width: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    matrixCheckbox: {
      width: 20,
      height: 20,
      borderRadius: 5,
      borderWidth: 1.5,
      borderColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(22,23,27,0.22)',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
    },
    matrixCheckboxActive: {
      backgroundColor: '#0040e9',
      borderColor: '#0040e9',
    },
    matrixCheckboxLocked: {
      backgroundColor: isDark ? '#4B5563' : '#64748B',
      borderColor: isDark ? '#4B5563' : '#64748B',
    },

    // Modal
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    modalCard: {
      width: '100%',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderWidth: 1,
      borderBottomWidth: 0,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(22,23,27,0.10)',
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    modalDragHandle: {
      width: 36,
      height: 4.5,
      borderRadius: 2.5,
      backgroundColor: isDark ? 'rgba(255,255,255,0.22)' : '#D1D5DB',
      alignSelf: 'center',
      marginBottom: 16,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.08)',
    },
    modalTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    modalCloseBtn: {
      padding: 4,
    },
    modalOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 11,
      paddingHorizontal: 12,
      borderRadius: 8,
    },
    modalOptionSelected: {
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.04)',
    },
    modalOptionText: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    modalOptionTextSelected: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontWeight: '700',
    },

    // Security Styles
    secScoreTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginBottom: 10,
    },
    secScoreNumber: {
      fontSize: 28,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontVariant: ['tabular-nums'],
    },
    secScoreMax: {
      fontSize: 14,
      fontWeight: '400',
      color: colors.text3 || '#71747A',
    },
    secScoreStatus: {
      fontSize: 13,
      fontWeight: '600',
      color: '#EF4444',
    },
    secScoreStatusGood: {
      color: '#00BD84',
    },
    secMeterTrack: {
      height: 6,
      borderRadius: 3,
      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22,23,27,0.06)',
      marginBottom: 12,
      overflow: 'hidden',
    },
    secMeterFill: {
      height: '100%',
      borderRadius: 3,
    },
    secActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.08)',
    },
    secActionRowNoBorder: {
      borderBottomWidth: 0,
      paddingBottom: 2,
    },
    secRowLabel: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    secRowRightCol: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    secBadge: {
      paddingVertical: 3,
      paddingHorizontal: 8,
      borderRadius: 6,
    },
    secBadgeGood: {
      backgroundColor: 'rgba(0, 189, 132, 0.12)',
    },
    secBadgeBad: {
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
    },
    secBadgeText: {
      fontSize: 11.5,
      fontWeight: '700',
    },
    secBadgeTextGood: {
      color: '#00BD84',
    },
    secBadgeTextBad: {
      color: '#EF4444',
    },
    secLoginHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    secLogoutAllBtn: {
      paddingVertical: 5,
      paddingHorizontal: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(22,23,27,0.15)',
    },
    secLogoutAllBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    secLoginItem: {
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.08)',
    },
    secLoginItemNoBorder: {
      borderBottomWidth: 0,
      paddingBottom: 0,
    },
    secLoginTime: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      marginBottom: 8,
    },
    secLoginDetailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 3,
    },
    secLoginDetailLabel: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
    },
    secLoginDetailVal: {
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#E5E7EB' : '#1F2937'),
    },
    secActivityRefreshBtn: {
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.06)',
    },
    secActivityFilterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 8,
    },
    secActivityFilterChip: {
      paddingVertical: 5,
      paddingHorizontal: 11,
      borderRadius: 16,
      backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(22,23,27,0.05)',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22,23,27,0.08)',
    },
    secActivityFilterChipActive: {
      backgroundColor: isDark ? 'rgba(62, 99, 221, 0.18)' : 'rgba(62, 99, 221, 0.12)',
      borderColor: colors.accent || '#3E63DD',
    },
    secActivityFilterText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.text3 || '#71747A',
    },
    secActivityFilterTextActive: {
      color: colors.accent || '#3E63DD',
    },
    secActivityStateBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 20,
      gap: 10,
    },
    secActivityStateText: {
      fontSize: 12.5,
      color: colors.text3 || '#71747A',
      textAlign: 'center',
    },
    secLoadMoreBtn: {
      marginTop: 12,
      paddingVertical: 9,
      paddingHorizontal: 16,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(22,23,27,0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    secLoadMoreText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.accent || '#3E63DD',
    },
    secKeyBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F9FAFB',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22,23,27,0.08)',
      borderRadius: 8,
      padding: 10,
      marginVertical: 12,
    },
    secKeyLabel: {
      fontSize: 11,
      color: colors.text3 || '#71747A',
    },
    secKeyValue: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontVariant: ['tabular-nums'],
      marginTop: 2,
    },
    secKeyCopyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingVertical: 5,
      paddingHorizontal: 10,
      borderRadius: 6,
      backgroundColor: 'rgba(0, 64, 233, 0.08)',
    },
    secKeyCopyText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#0040e9',
    },
    modalDesc: {
      fontSize: 12.5,
      color: colors.text3 || '#71747A',
      lineHeight: 18,
      marginBottom: 12,
    },
    modalInputGroup: {
      marginBottom: 12,
    },
    modalInputLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text2 || '#555A65',
      marginBottom: 5,
    },
    modalInput: {
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(22,23,27,0.12)',
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 9,
      fontSize: 14,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      backgroundColor: isDark ? '#1C1D22' : '#F1F2F6',
    },
    modalErrorText: {
      fontSize: 11,
      color: '#EF4444',
      marginTop: 4,
    },
    modalActionsRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 14,
    },
    modalCancelBtn: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(22,23,27,0.15)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalCancelBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    modalPrimaryBtn: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: 8,
      backgroundColor: '#0040e9',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalPrimaryBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    secDeviceItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.08)',
    },
    secDeviceTextCol: {
      flex: 1,
      marginRight: 8,
    },
    secDeviceName: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    secDeviceSub: {
      fontSize: 11.5,
      color: colors.text3 || '#71747A',
      marginTop: 2,
    },
    secDeviceLogoutBtn: {
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.4)',
    },
    secDeviceLogoutBtnText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: '#EF4444',
    },
    secCurrentBadge: {
      paddingVertical: 3,
      paddingHorizontal: 7,
      borderRadius: 6,
      backgroundColor: 'rgba(0, 189, 132, 0.12)',
    },
    secCurrentBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#00BD84',
    },
    toastContainer: {
      position: 'absolute',
      bottom: 35,
      alignSelf: 'center',
      backgroundColor: isDark ? '#26282E' : '#16171B',
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 22,
      zIndex: 9999,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 6,
      elevation: 8,
    },
    toastText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '600',
    },

    modalHeaderTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 14,
    },
    modalHeaderLeft: {
      flex: 1,
      paddingRight: 8,
    },
    modalCloseCircle: {
      width: 28,
      height: 28,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(22,23,27,0.10)',
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.04)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalSetupKeyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(11,11,18,0.10)',
      borderRadius: 10,
      paddingVertical: 12,
      paddingHorizontal: 14,
      marginBottom: 12,
      backgroundColor: isDark ? '#1C1D22' : '#F1F2F6',
    },
    modalSetupKeyLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    modalSetupKeyValue: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontVariant: ['tabular-nums'],
    },
    modalAffixInput: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 44,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(11,11,18,0.12)',
      borderRadius: 8,
      paddingHorizontal: 12,
      marginBottom: 12,
      backgroundColor: isDark ? '#1C1D22' : '#F1F2F6',
    },
    modalAffixText: {
      fontSize: 13.5,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#9E9FA6' : '#555A65'),
      marginRight: 10,
    },
    modalAffixField: {
      flex: 1,
      fontSize: 14,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      padding: 0,
    },
    modalPlainInput: {
      height: 44,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(11,11,18,0.12)',
      borderRadius: 8,
      paddingHorizontal: 14,
      marginBottom: 10,
      fontSize: 14,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      backgroundColor: isDark ? '#1C1D22' : '#F1F2F6',
    },
    modalBtnsRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 4,
    },
    modalCtaBtn: {
      flex: 1,
      height: 44,
      borderRadius: 8,
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalCtaBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: isDark ? '#16171B' : '#FFFFFF',
    },
    modalFullDoneBtn: {
      width: '100%',
      height: 44,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(22,23,27,0.15)',
      backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 14,
    },
    modalFullDoneBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    modalDevicesBox: {
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(22,23,27,0.08)',
      borderRadius: 10,
      overflow: 'hidden',
      paddingHorizontal: 14,
    },
    apiAlertNote: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: isDark ? '#26252A' : '#F1F1F2',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      marginBottom: 12,
    },
    apiAlertText: {
      flex: 1,
      fontSize: 13,
      lineHeight: 18.5,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    apiCreateKeyBtn: {
      backgroundColor: '#0040e9',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
    },
    apiCreateKeyBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    apiKeyItem: {
      paddingVertical: 14,
    },
    apiKeyItemBorderTop: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(11,11,18,0.07)',
      marginTop: 14,
      paddingTop: 14,
    },
    apiKeyLabel: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      marginBottom: 8,
    },
    apiDetailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 4,
    },
    apiDetailLabel: {
      fontSize: 13.5,
      color: colors.text3 || '#71747A',
    },
    apiDetailVal: {
      fontSize: 13.5,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    apiKeyDeleteRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      marginTop: 10,
    },
    apiKeyDeleteBtn: {
      height: 28,
      paddingHorizontal: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(11,11,18,0.14)',
      backgroundColor: 'transparent',
      justifyContent: 'center',
      alignItems: 'center',
    },
    apiKeyDeleteBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    apiWarningBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 5,
      backgroundColor: isDark ? 'rgba(245, 165, 36, 0.14)' : 'rgba(178, 107, 0, 0.12)',
    },
    apiWarningBadgeText: {
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? '#F5A524' : '#B26B00',
    },
    apiResourceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.08)',
    },
    apiResourceTitle: {
      fontSize: 13.5,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    apiResourceSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      marginTop: 2,
    },
    apiOpenBtn: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(22,23,27,0.15)',
    },
    apiOpenBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    apiCodeBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F3F4F6',
    },
    apiCodeText: {
      fontSize: 12,
      fontFamily: 'monospace',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontWeight: '600',
    },
    logFiltersContainer: {
      gap: 10,
      marginBottom: 12,
    },
    logFiltersScroll: {
      flexDirection: 'row',
      gap: 8,
      paddingVertical: 2,
    },
    logFilterPill: {
      paddingHorizontal: 14,
      height: 32,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(22,23,27,0.12)',
      backgroundColor: colors.bg1 || (isDark ? '#1C1D21' : '#FFFFFF'),
      alignItems: 'center',
      justifyContent: 'center',
    },
    logFilterPillActive: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      borderColor: isDark ? '#FFFFFF' : '#16171B',
    },
    logFilterText: {
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    logFilterTextActive: {
      color: isDark ? '#16171B' : '#FFFFFF',
      fontWeight: '700',
    },
    downloadStatementBtn: {
      height: 36,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(22,23,27,0.14)',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    downloadStatementBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    logAmountNeg: {
      color: isDark ? '#F24E53' : '#D6343A',
      fontWeight: '600',
    },
    logAmountPos: {
      color: isDark ? '#00BD84' : '#00875F',
      fontWeight: '600',
    },
    logStatusChip: {
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      borderRadius: 5,
    },
    logStatusChipOk: {
      backgroundColor: isDark ? 'rgba(0, 189, 132, 0.14)' : 'rgba(0, 135, 95, 0.10)',
    },
    logStatusChipWait: {
      backgroundColor: isDark ? 'rgba(245, 165, 36, 0.14)' : 'rgba(178, 107, 0, 0.12)',
    },
    logStatusChipBad: {
      backgroundColor: isDark ? 'rgba(242, 78, 83, 0.14)' : 'rgba(214, 52, 58, 0.09)',
    },
    logStatusChipText: {
      fontSize: 12,
      fontWeight: '600',
    },
    logStatusChipTextOk: {
      color: isDark ? '#00BD84' : '#00875F',
    },
    logStatusChipTextWait: {
      color: isDark ? '#F5A524' : '#B26B00',
    },
    logStatusChipTextBad: {
      color: isDark ? '#F24E53' : '#D6343A',
    },

    // Tax & TDS Styles
    taxActionBtnsCol: {
      gap: 8,
      marginTop: 4,
    },
    taxPrimaryActionBtn: {
      height: 38,
      borderRadius: 8,
      backgroundColor: isDark ? '#3888FF' : '#1F69FF',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    taxPrimaryActionBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    chartHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    chartTooltipText: {
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? '#3888FF' : '#1F69FF',
    },
    barsContainer: {
      height: 160,
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      paddingHorizontal: 2,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22,23,27,0.08)',
    },
    taxBarCol: {
      flex: 1,
      marginHorizontal: 1.5,
      height: '100%',
      justifyContent: 'flex-end',
    },
    taxBarTrack: {
      width: '100%',
      height: '100%',
      justifyContent: 'flex-end',
    },
    taxBarFill: {
      width: '100%',
      borderTopLeftRadius: 3,
      borderTopRightRadius: 3,
      backgroundColor: isDark ? '#3888FF' : '#1F69FF',
    },
    taxBarFillSelected: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
    },
    chartFooterRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 8,
      paddingHorizontal: 2,
    },
    chartRangeLabel: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
    },
    taxEstimateRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.06)',
    },
    taxEstimateLabel: {
      fontSize: 14,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    taxEstimateVal: {
      fontSize: 14,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    taxDisclaimerText: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.text3 || '#71747A',
      marginTop: 10,
    },

    // Quarterly Certificates Mobile Block Styles
    certBlock: {
      paddingVertical: 14,
      gap: 7,
    },
    certBlockBorderTop: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    certBlockTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      marginBottom: 2,
    },
    certRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    certLabel: {
      fontSize: 14,
      color: colors.text3 || '#71747A',
    },
    certVal: {
      fontSize: 14,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    certBtnContainer: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      marginTop: 4,
    },
    certStatusChipNeutral: {
      backgroundColor: isDark ? '#26252A' : '#EBECEF',
    },
    certStatusChipTextNeutral: {
      color: isDark ? '#A2A6B0' : '#555A65',
    },
    certDownloadBtn: {
      height: 32,
      paddingHorizontal: 16,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      alignItems: 'center',
      justifyContent: 'center',
    },
    certDownloadBtnText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    reconSubText: {
      fontSize: 12,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      marginBottom: 10,
      lineHeight: 17,
    },
    // FIU Compliance Styles
    fiuBannerCard: {
      backgroundColor: isDark ? 'rgba(31, 105, 255, 0.08)' : '#F0F5FF',
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(56, 136, 255, 0.25)' : 'rgba(31, 105, 255, 0.18)',
      padding: 16,
      marginBottom: 12,
    },
    fiuBannerTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 14,
    },
    fiuBannerIconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#1F69FF',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    fiuBannerTextCol: {
      flex: 1,
    },
    fiuBannerTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      lineHeight: 21,
      marginBottom: 4,
    },
    fiuBannerDesc: {
      fontSize: 12,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      lineHeight: 18,
    },
    fiuActiveBadge: {
      marginTop: 12,
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? 'rgba(0, 189, 132, 0.16)' : 'rgba(0, 135, 95, 0.1)',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      gap: 5,
    },
    fiuActiveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: isDark ? '#00BD84' : '#00875F',
    },
    fiuActiveText: {
      fontSize: 11,
      fontWeight: '700',
      color: isDark ? '#00BD84' : '#00875F',
      letterSpacing: 0.5,
    },
    fiuPlainRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 10,
    },
    fiuFundsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      paddingVertical: 10,
    },
    fiuFundsLeft: {
      flex: 1,
      paddingRight: 12,
    },
    fiuStatusLabel: {
      fontSize: 14,
      color: colors.text3 || '#71747A',
    },
    fiuStatusVal: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      textAlign: 'right',
    },
    fiuPosVal: {
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
      fontWeight: '600',
    },
    fiuPillBtn: {
      marginTop: 8,
      alignSelf: 'flex-start',
      paddingHorizontal: 14,
      height: 28,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: isDark ? '#23252B' : '#F0F1F3',
      justifyContent: 'center',
      alignItems: 'center',
    },
    fiuPillBtnText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    fiuStepRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingVertical: 8,
    },
    fiuCheckCircle: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: isDark ? 'rgba(0, 189, 132, 0.15)' : 'rgba(0, 135, 95, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    fiuStepTextCol: {
      flex: 1,
    },
    fiuStepTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      marginBottom: 2,
    },
    fiuStepSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      lineHeight: 17,
    },
    fiuHeaderAddBtn: {
      height: 28,
      paddingHorizontal: 12,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: isDark ? '#23252B' : '#F0F1F3',
      justifyContent: 'center',
      alignItems: 'center',
    },
    fiuHeaderAddBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    fiuBenSection: {
      paddingVertical: 10,
      gap: 7,
    },
    fiuBenDivider: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(22, 23, 27, 0.08)',
      marginTop: 4,
      paddingTop: 12,
    },
    fiuBenTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      marginBottom: 2,
    },
    fiuBenRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    fiuBenLabel: {
      fontSize: 13,
      color: colors.text3 || '#71747A',
    },
    fiuBenVal: {
      fontSize: 13,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    fiuStatusChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    fiuStatusChipOk: {
      backgroundColor: isDark ? 'rgba(0, 189, 132, 0.14)' : 'rgba(0, 135, 95, 0.1)',
    },
    fiuStatusChipWait: {
      backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(217, 119, 6, 0.12)',
    },
    fiuStatusChipText: {
      fontSize: 11,
      fontWeight: '600',
    },
    fiuStatusChipTextOk: {
      color: isDark ? '#00BD84' : '#00875F',
    },
    fiuStatusChipTextWait: {
      color: isDark ? '#F59E0B' : '#B45309',
    },
    fiuDocRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
    },
    fiuDocDivider: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(22, 23, 27, 0.08)',
    },
    fiuDocTextCol: {
      flex: 1,
      paddingRight: 8,
    },
    fiuDocLabel: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    fiuDocSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      marginTop: 2,
    },
    // Proof of Reserves Styles
    porKpiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginBottom: 12,
    },
    porKpiCard: {
      width: '48.5%',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      gap: 4,
    },
    porKpiLabel: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
    },
    porKpiVal: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      marginVertical: 2,
    },
    porKpiSub: {
      fontSize: 11,
      color: colors.text3 || '#71747A',
    },
    porKpiSubPos: {
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
      fontWeight: '600',
    },
    porChartBox: {
      marginTop: 4,
      marginBottom: 6,
    },
    porChartDatesRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 6,
    },
    porChartDateText: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
    },
    porVerifyBtn: {
      height: 30,
      paddingHorizontal: 14,
      borderRadius: 8,
      backgroundColor: '#1F69FF',
      justifyContent: 'center',
      alignItems: 'center',
    },
    porVerifyBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    porMerkleSub: {
      fontSize: 12,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      lineHeight: 18,
      marginBottom: 12,
    },
    porAssetBlock: {
      paddingVertical: 10,
      gap: 7,
    },
    porAssetDivider: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(22, 23, 27, 0.08)',
      marginTop: 4,
      paddingTop: 12,
    },
    porAssetTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      marginBottom: 2,
    },
    porAssetRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    porAssetLabel: {
      fontSize: 13,
      color: colors.text3 || '#71747A',
    },
    porAssetVal: {
      fontSize: 13,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },

    // Responsible Trading Styles
    riskNoticeBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 12,
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: isDark ? 'rgba(31, 105, 255, 0.08)' : '#F0F5FF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(31, 105, 255, 0.2)' : 'rgba(31, 105, 255, 0.15)',
      marginBottom: 14,
    },
    riskNoticeText: {
      flex: 1,
      fontSize: 12.5,
      lineHeight: 18,
      color: colors.text2 || (isDark ? '#C2C6D0' : '#4E525C'),
    },
    riskCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    riskEditBtn: {
      height: 28,
      paddingHorizontal: 12,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(22, 23, 27, 0.16)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#FFFFFF',
      justifyContent: 'center',
      alignItems: 'center',
    },
    riskEditBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    riskLimitsList: {
      gap: 0,
    },
    riskLimitRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 10,
    },
    riskLimitRowBorder: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(22, 23, 27, 0.06)',
    },
    riskLimitLabel: {
      fontSize: 13,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    riskLimitVal: {
      fontSize: 13,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    riskToggleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      gap: 12,
    },
    riskToggleRowBorder: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(22, 23, 27, 0.06)',
    },
    riskToggleTextCol: {
      flex: 1,
      gap: 3,
    },
    riskToggleTitle: {
      fontSize: 13.5,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    riskToggleSub: {
      fontSize: 11.5,
      color: colors.text3 || '#71747A',
      lineHeight: 16,
    },
    riskBreakSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      marginTop: 2,
      marginBottom: 12,
    },
    breakPillsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    breakPillBtn: {
      width: '48.5%',
      height: 38,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F5F6F8',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 8,
    },
    breakPillBtnActive: {
      borderColor: '#1F69FF',
      backgroundColor: isDark ? 'rgba(31, 105, 255, 0.16)' : 'rgba(31, 105, 255, 0.08)',
    },
    breakPillText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    breakPillTextActive: {
      color: '#1F69FF',
      fontWeight: '700',
    },
    breakActiveNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 12,
      padding: 10,
      borderRadius: 8,
      backgroundColor: isDark ? 'rgba(0, 192, 135, 0.12)' : 'rgba(0, 192, 135, 0.08)',
    },
    breakActiveNoticeText: {
      fontSize: 12,
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
    },
    riskModalSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      marginBottom: 16,
    },
    riskInputGroup: {
      marginBottom: 12,
      gap: 6,
    },
    riskInputLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    riskTextInput: {
      height: 42,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#FFFFFF',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      paddingHorizontal: 12,
      fontSize: 14,
    },
    riskSaveBtn: {
      height: 44,
      borderRadius: 10,
      backgroundColor: '#1F69FF',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 8,
    },
    riskSaveBtnText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
  });
