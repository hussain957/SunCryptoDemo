import AsyncStorage from '@react-native-async-storage/async-storage';
import { AUTH_STORAGE_KEYS } from '../services/authApiService';

export interface ApiResponseHandlerParams {
  error: any;
  navigation?: {
    reset?: (state: { index: number; routes: Array<{ name: string; params?: any }> }) => void;
  };
  showToast?: (message: string) => void;
  onAuthExpired?: () => void | Promise<void>;
}

const clearAuthStorageAndRedirect = async (
  expiredMsg: string,
  navigation?: ApiResponseHandlerParams['navigation'],
  onAuthExpired?: ApiResponseHandlerParams['onAuthExpired'],
) => {
  try {
    if (onAuthExpired) {
      await onAuthExpired();
    } else {
      await Promise.all(
        Object.values(AUTH_STORAGE_KEYS).map((key) => AsyncStorage.removeItem(key)),
      );
    }
  } catch {
    // Non-fatal
  }

  navigation?.reset?.({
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
};

const ApiResponseHandler = ({
  error,
  navigation,
  showToast,
  onAuthExpired,
}: ApiResponseHandlerParams) => {
  const notify = typeof showToast === 'function' ? showToast : (_msg: string) => {};

  if (!error?.response) {
    notify('Network error. Please try again.');
    return;
  }

  const { status, data } = error.response;
  const apiStatus = data?.status != null ? String(data.status) : null;
  const serverMessage =
    typeof data?.message === 'string' && data.message.trim().length > 0
      ? data.message.trim()
      : null;

  const lowerMsg = (serverMessage || '').toLowerCase();
  const isAuthExpiredPayload =
    (apiStatus === '3' &&
      (!serverMessage ||
        lowerMsg.includes('session expired') ||
        lowerMsg.includes('not authorized') ||
        status === 401)) ||
    (status === 401 &&
      (lowerMsg.includes('session expired') ||
        lowerMsg.includes('login again') ||
        lowerMsg.includes('not authorized')));

  if (isAuthExpiredPayload) {
    const expiredMsg = serverMessage || 'Session expired, please login again';
    notify(expiredMsg);
    clearAuthStorageAndRedirect(expiredMsg, navigation, onAuthExpired);
    return;
  }

  switch (status) {
    case 400:
      notify(serverMessage || (apiStatus === '3' ? 'Something went wrong.' : 'Invalid request.'));
      break;

    case 401: {
      const extra =
        data?.data?.remaining_attempts != null
          ? ` (${data.data.remaining_attempts} attempts left)`
          : '';
      notify(`${serverMessage || 'Unauthorized request.'}${extra}`);
      break;
    }

    case 403:
      notify(serverMessage || 'Access denied. Please contact support.');
      break;

    case 404:
      notify(serverMessage || 'Requested item not found.');
      break;

    case 409:
      notify(serverMessage || 'Conflict error. Please check your details.');
      break;

    case 410:
      notify(serverMessage || 'Session expired. Please start again.');
      break;

    case 415:
      notify(serverMessage || 'Send the request body as JSON (Content-Type: application/json)');
      break;

    case 423:
      notify(serverMessage || 'Account temporarily locked. Please try again later.');
      break;

    case 429:
      notify(serverMessage || 'Too many requests. Please try again later.');
      break;

    case 500:
      notify(serverMessage || 'Internal server error. Please try again later.');
      break;

    case 502:
      notify(serverMessage || 'Service unavailable. Please try again.');
      break;

    case 503:
      notify(serverMessage || 'Service temporarily unavailable. Please try again.');
      break;

    default:
      notify(serverMessage || 'Something went wrong. Please try again.');
      break;
  }
};

export default ApiResponseHandler;
