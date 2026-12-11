import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AUTH_STORAGE_KEYS,
  changeFuturesPositionMode,
  formatFuturesWalletAmount,
  FuturesAccountResponse,
  FuturesMarginAsset,
  FuturesPositionMode,
  FuturesPositionModeResponse,
  FuturesWalletData,
  getFuturesPositionMode,
  getFuturesWallet,
  parseGatewayError,
  setupFuturesAccount,
  UserProfileData,
} from '../services/authApiService';

export interface AuthSessionUser {
  name: string;
  email: string;
  phone: string;
  uid: string;
  initials: string;
  balance: string;
  marginMode: string;
}

export interface SetAuthSessionParams {
  token: string;
  userId: string;
  name?: string;
  email?: string;
  phone?: string;
}

interface AuthContextType {
  isLoggedIn: boolean;
  isAuthLoading: boolean;
  token: string | null;
  profileData: UserProfileData | null;
  withdrawLockedUntil: string | null;
  futuresAccountReady: boolean;
  futuresAccountLoading: boolean;
  futuresAccountError: string | null;
  futuresWallets: Partial<Record<FuturesMarginAsset, FuturesWalletData>>;
  futuresWalletLoading: boolean;
  futuresPositionMode: FuturesPositionMode;
  futuresPositionModeLoading: boolean;
  futuresPositionModeUpdating: boolean;
  setIsLoggedIn: (val: boolean) => void;
  hideBalance: boolean;
  setHideBalance: React.Dispatch<React.SetStateAction<boolean>>;
  user: AuthSessionUser;
  login: () => void;
  setAuthenticatedSession: (params: SetAuthSessionParams) => Promise<void>;
  updateAuthToken: (nextToken: string, nextWithdrawLockedUntil?: string | null) => Promise<void>;
  setWithdrawLock: (nextWithdrawLockedUntil?: string | null) => Promise<void>;
  updateProfileFromApi: (data: UserProfileData) => Promise<void>;
  ensureFuturesAccount: (options?: {
    force?: boolean;
    tokenOverride?: string | null;
  }) => Promise<FuturesAccountResponse | null>;
  fetchFuturesWallet: (options?: {
    marginAsset?: FuturesMarginAsset;
    tokenOverride?: string | null;
  }) => Promise<FuturesWalletData | null>;
  fetchFuturesPositionMode: (options?: {
    tokenOverride?: string | null;
  }) => Promise<FuturesPositionMode | null>;
  updateFuturesPositionMode: (
    positionMode: FuturesPositionMode,
    options?: { tokenOverride?: string | null },
  ) => Promise<FuturesPositionModeResponse | null>;
  logout: () => Promise<void>;
}

const DEFAULT_USER: AuthSessionUser = {
  name: 'Trader',
  email: 'trader@email.com',
  phone: '',
  uid: '391790',
  initials: 'TR',
  balance: '₹32,16,000',
  marginMode: 'Cross',
};

function computeInitials(name?: string, email?: string): string {
  const source = (name || email || 'TR').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || 'TR';
}

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: false,
  isAuthLoading: true,
  token: null,
  profileData: null,
  withdrawLockedUntil: null,
  futuresAccountReady: false,
  futuresAccountLoading: false,
  futuresAccountError: null,
  futuresWallets: {},
  futuresWalletLoading: false,
  futuresPositionMode: 'ONE_WAY',
  futuresPositionModeLoading: false,
  futuresPositionModeUpdating: false,
  setIsLoggedIn: () => { },
  hideBalance: false,
  setHideBalance: () => { },
  user: DEFAULT_USER,
  login: () => { },
  setAuthenticatedSession: async () => { },
  updateAuthToken: async () => { },
  setWithdrawLock: async () => { },
  updateProfileFromApi: async () => { },
  ensureFuturesAccount: async () => null,
  fetchFuturesWallet: async () => null,
  fetchFuturesPositionMode: async () => null,
  updateFuturesPositionMode: async () => null,
  logout: async () => { },
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<UserProfileData | null>(null);
  const [withdrawLockedUntil, setWithdrawLockedUntil] = useState<string | null>(null);
  const [futuresAccountReady, setFuturesAccountReady] = useState(false);
  const [futuresAccountLoading, setFuturesAccountLoading] = useState(false);
  const [futuresAccountError, setFuturesAccountError] = useState<string | null>(null);
  const [futuresWallets, setFuturesWallets] = useState<
    Partial<Record<FuturesMarginAsset, FuturesWalletData>>
  >({});
  const [futuresWalletLoading, setFuturesWalletLoading] = useState(false);
  const [futuresPositionMode, setFuturesPositionMode] = useState<FuturesPositionMode>('ONE_WAY');
  const [futuresPositionModeLoading, setFuturesPositionModeLoading] = useState(false);
  const [futuresPositionModeUpdating, setFuturesPositionModeUpdating] = useState(false);
  const futuresPositionModeInFlightRef = useRef<Promise<FuturesPositionMode | null> | null>(null);
  const futuresInFlightRef = useRef<Promise<FuturesAccountResponse | null> | null>(null);
  const futuresWalletInFlightRef = useRef<
    Partial<Record<FuturesMarginAsset, Promise<FuturesWalletData | null>>>
  >({});
  const [hideBalance, setHideBalance] = useState(false);
  const [user, setUser] = useState<AuthSessionUser>(DEFAULT_USER);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [t, uid, name, email, phone, lockedUntil] = await Promise.all([
          AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN),
          AsyncStorage.getItem(AUTH_STORAGE_KEYS.USER_ID),
          AsyncStorage.getItem(AUTH_STORAGE_KEYS.USER_NAME),
          AsyncStorage.getItem(AUTH_STORAGE_KEYS.USER_EMAIL),
          AsyncStorage.getItem(AUTH_STORAGE_KEYS.USER_PHONE),
          AsyncStorage.getItem(AUTH_STORAGE_KEYS.WITHDRAW_LOCKED_UNTIL),
        ]);
        if (!mounted) {
          return;
        }

        if (t) {
          setToken(t);
          setIsLoggedIn(true);
        } else {
          setToken(null);
          setIsLoggedIn(false);
        }
        if (lockedUntil) {
          setWithdrawLockedUntil(lockedUntil);
        }
        if (uid || name || email || phone || t) {
          setUser((prev) => ({
            ...prev,
            uid: uid || prev.uid,
            name: name || prev.name,
            email: email || prev.email,
            phone: phone || prev.phone,
            initials: computeInitials(name || prev.name, email || prev.email),
            balance: t ? '₹0.00' : prev.balance,
          }));
        }
      } catch {
        if (mounted) {
          setToken(null);
          setIsLoggedIn(false);
        }
      } finally {
        if (mounted) {
          setIsAuthLoading(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(() => setIsLoggedIn(true), []);

  const setAuthenticatedSession = useCallback(async ({
    token: nextToken,
    userId,
    name,
    email,
    phone,
  }: SetAuthSessionParams) => {
    futuresInFlightRef.current = null;
    futuresWalletInFlightRef.current = {};
    futuresPositionModeInFlightRef.current = null;
    setFuturesAccountReady(false);
    setFuturesAccountError(null);
    setFuturesAccountLoading(false);
    setFuturesWallets({});
    setFuturesWalletLoading(false);
    setFuturesPositionMode('ONE_WAY');
    setFuturesPositionModeLoading(false);
    setFuturesPositionModeUpdating(false);
    setToken(nextToken);
    setIsLoggedIn(true);
    setUser((prev) => {
      const nextName = name || prev.name;
      const nextEmail = email || prev.email;
      return {
        ...prev,
        uid: userId || prev.uid,
        name: nextName,
        email: nextEmail,
        phone: phone || prev.phone,
        initials: computeInitials(nextName, nextEmail),
        balance: '₹0.00',
      };
    });

    const writes: Array<Promise<void>> = [
      AsyncStorage.setItem(AUTH_STORAGE_KEYS.TOKEN, nextToken),
      AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_ID, userId),
    ];
    if (name) {
      writes.push(AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_NAME, name));
    }
    if (email) {
      writes.push(AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_EMAIL, email));
    }
    if (phone) {
      writes.push(AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_PHONE, phone));
    }
    await Promise.all(writes);
  }, []);

  const setWithdrawLock = useCallback(async (nextWithdrawLockedUntil?: string | null) => {
    const val = nextWithdrawLockedUntil || null;
    setWithdrawLockedUntil(val);
    setProfileData((prev) => (prev ? { ...prev, withdraw_locked_until: val } : prev));
    if (val) {
      await AsyncStorage.setItem(AUTH_STORAGE_KEYS.WITHDRAW_LOCKED_UNTIL, val);
    } else {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEYS.WITHDRAW_LOCKED_UNTIL);
    }
  }, []);

  const updateAuthToken = useCallback(
    async (nextToken: string, nextWithdrawLockedUntil?: string | null) => {
      setToken(nextToken);
      await AsyncStorage.setItem(AUTH_STORAGE_KEYS.TOKEN, nextToken);
      if (nextWithdrawLockedUntil !== undefined) {
        await setWithdrawLock(nextWithdrawLockedUntil);
      }
    },
    [setWithdrawLock],
  );

  const updateProfileFromApi = useCallback(async (data: UserProfileData) => {
    setProfileData(data);
    setWithdrawLockedUntil(data.withdraw_locked_until || null);
    setUser((prev) => {
      const nextName = data.name || prev.name;
      const nextEmail = data.email || prev.email;
      return {
        ...prev,
        uid: data.user_id || prev.uid,
        name: nextName,
        email: nextEmail,
        phone: data.mobile || prev.phone,
        initials: computeInitials(nextName, nextEmail),
      };
    });

    const writes: Array<Promise<void>> = [];
    if (data.user_id) writes.push(AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_ID, data.user_id));
    if (data.name) writes.push(AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_NAME, data.name));
    if (data.email) writes.push(AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_EMAIL, data.email));
    if (data.mobile) writes.push(AsyncStorage.setItem(AUTH_STORAGE_KEYS.USER_PHONE, data.mobile));
    if (data.withdraw_locked_until) {
      writes.push(
        AsyncStorage.setItem(
          AUTH_STORAGE_KEYS.WITHDRAW_LOCKED_UNTIL,
          data.withdraw_locked_until,
        ),
      );
    } else {
      writes.push(AsyncStorage.removeItem(AUTH_STORAGE_KEYS.WITHDRAW_LOCKED_UNTIL));
    }
    await Promise.all(writes);
  }, []);

  const ensureFuturesAccount = useCallback(
    async (options?: {
      force?: boolean;
      tokenOverride?: string | null;
    }): Promise<FuturesAccountResponse | null> => {
      const activeToken =
        options?.tokenOverride ||
        token ||
        (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) {
        return null;
      }
      if (futuresAccountReady && !options?.force) {
        return { ready: true, data: { ready: true } };
      }
      if (futuresInFlightRef.current) {
        return futuresInFlightRef.current;
      }

      setFuturesAccountLoading(true);
      setFuturesAccountError(null);

      const requestPromise = (async (): Promise<FuturesAccountResponse | null> => {
        try {
          const res = await setupFuturesAccount(activeToken);
          setFuturesAccountReady(Boolean(res.ready));
          setFuturesAccountError(null);
          return res;
        } catch (error: any) {
          const parsed = parseGatewayError(error);
          setFuturesAccountError(parsed.message);
          if (parsed.isAuthExpired || parsed.httpStatus === 401) {
            setFuturesAccountReady(false);
          }
          throw error;
        } finally {
          setFuturesAccountLoading(false);
          futuresInFlightRef.current = null;
        }
      })();

      futuresInFlightRef.current = requestPromise;
      return requestPromise;
    },
    [token, futuresAccountReady],
  );

  const fetchFuturesWallet = useCallback(
    async (options?: {
      marginAsset?: FuturesMarginAsset;
      tokenOverride?: string | null;
    }): Promise<FuturesWalletData | null> => {
      const asset: FuturesMarginAsset = 'INR';
      const activeToken =
        options?.tokenOverride ||
        token ||
        (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) {
        return null;
      }

      const existing = futuresWalletInFlightRef.current[asset];
      if (existing) {
        return existing;
      }

      setFuturesWalletLoading(true);
      const requestPromise = (async (): Promise<FuturesWalletData | null> => {
        try {
          const res = await getFuturesWallet({
            marginAsset: asset,
            bearerToken: activeToken,
          });
          setFuturesWallets((prev) => ({
            ...prev,
            [asset]: res.data,
          }));
          const liveInrBalance = res.data.inrBalance ?? res.data.walletBalance;
          const formattedBalance = formatFuturesWalletAmount(liveInrBalance, 'INR');
          setUser((prev) => ({
            ...prev,
            balance: formattedBalance,
          }));
          return res.data;
        } finally {
          setFuturesWalletLoading(false);
          delete futuresWalletInFlightRef.current[asset];
        }
      })();

      futuresWalletInFlightRef.current[asset] = requestPromise;
      return requestPromise;
    },
    [token],
  );

  const fetchFuturesPositionMode = useCallback(
    async (options?: { tokenOverride?: string | null }): Promise<FuturesPositionMode | null> => {
      const activeToken =
        options?.tokenOverride ||
        token ||
        (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) {
        return null;
      }
      if (futuresPositionModeInFlightRef.current) {
        return futuresPositionModeInFlightRef.current;
      }

      setFuturesPositionModeLoading(true);
      const requestPromise = (async (): Promise<FuturesPositionMode | null> => {
        try {
          const res = await getFuturesPositionMode(activeToken);
          setFuturesPositionMode(res.data.positionMode);
          return res.data.positionMode;
        } finally {
          setFuturesPositionModeLoading(false);
          futuresPositionModeInFlightRef.current = null;
        }
      })();

      futuresPositionModeInFlightRef.current = requestPromise;
      return requestPromise;
    },
    [token],
  );

  const updateFuturesPositionMode = useCallback(
    async (
      positionMode: FuturesPositionMode,
      options?: { tokenOverride?: string | null },
    ): Promise<FuturesPositionModeResponse | null> => {
      const activeToken =
        options?.tokenOverride ||
        token ||
        (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) {
        return null;
      }

      setFuturesPositionModeUpdating(true);
      try {
        const res = await changeFuturesPositionMode(positionMode, activeToken);
        setFuturesPositionMode(res.data.positionMode);
        return res;
      } finally {
        setFuturesPositionModeUpdating(false);
      }
    },
    [token],
  );

  const logout = useCallback(async () => {
    futuresInFlightRef.current = null;
    futuresWalletInFlightRef.current = {};
    futuresPositionModeInFlightRef.current = null;
    setFuturesAccountReady(false);
    setFuturesAccountError(null);
    setFuturesAccountLoading(false);
    setFuturesWallets({});
    setFuturesWalletLoading(false);
    setFuturesPositionMode('ONE_WAY');
    setFuturesPositionModeLoading(false);
    setFuturesPositionModeUpdating(false);
    setToken(null);
    setProfileData(null);
    setWithdrawLockedUntil(null);
    setIsLoggedIn(false);
    setUser(DEFAULT_USER);
    await Promise.all([
      AsyncStorage.removeItem(AUTH_STORAGE_KEYS.TOKEN),
      AsyncStorage.removeItem(AUTH_STORAGE_KEYS.USER_ID),
      AsyncStorage.removeItem(AUTH_STORAGE_KEYS.USER_NAME),
      AsyncStorage.removeItem(AUTH_STORAGE_KEYS.USER_EMAIL),
      AsyncStorage.removeItem(AUTH_STORAGE_KEYS.USER_PHONE),
      AsyncStorage.removeItem(AUTH_STORAGE_KEYS.WITHDRAW_LOCKED_UNTIL),
    ]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        isAuthLoading,
        token,
        profileData,
        withdrawLockedUntil,
        futuresAccountReady,
        futuresAccountLoading,
        futuresAccountError,
        futuresWallets,
        futuresWalletLoading,
        futuresPositionMode,
        futuresPositionModeLoading,
        futuresPositionModeUpdating,
        setIsLoggedIn,
        hideBalance,
        setHideBalance,
        user,
        login,
        setAuthenticatedSession,
        updateAuthToken,
        setWithdrawLock,
        updateProfileFromApi,
        ensureFuturesAccount,
        fetchFuturesWallet,
        fetchFuturesPositionMode,
        updateFuturesPositionMode,
        logout,
      }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
