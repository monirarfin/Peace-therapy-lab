import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
  type ConfirmationResult,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export {
  getRedirectResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
  type ConfirmationResult,
};

/**
 * Normalizes Bangladeshi mobile numbers into strict E.164 format (+8801XXXXXXXXX).
 * Accepts inputs like "01712345678", "1712345678", "8801712345678", "+880 1712-345678".
 */
export function normalizeBdPhone(raw: string): string {
  const cleaned = (raw || '').trim().replace(/[\s\-()]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) {
    const digits = cleaned.slice(1).replace(/\D+/g, '');
    if (digits.startsWith('880') && digits.length === 13) return `+${digits}`;
    return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : '';
  }
  const digits = cleaned.replace(/\D+/g, '');
  if (digits.startsWith('880') && digits.length === 13) return `+${digits}`;
  if (digits.startsWith('01') && digits.length === 11) return `+880${digits.slice(1)}`;
  if (digits.startsWith('1') && digits.length === 10) return `+880${digits}`;
  return '';
}

export function isValidE164Phone(phone: string): boolean {
  return /^\+[1-9][0-9]{9,14}$/.test((phone || '').trim());
}

export function extractAuthErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  const msg = error instanceof Error ? error.message : String(error);
  const match = msg.match(/\((auth\/[a-z0-9\-]+)\)/i);
  return match ? match[1] : '';
}

export function formatAuthError(error: unknown, lang: 'bn' | 'en'): { code: string; message: string } {
  const code = extractAuthErrorCode(error);
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        message:
          lang === 'bn'
            ? `এই ডোমেইনটি (${host}) এখনো Firebase Authorized domains-এ যুক্ত করা হয়নি। Firebase Console → Authentication → Settings → Authorized domains-এ গিয়ে "${host}" যোগ করুন।`
            : `This domain (${host}) is not listed in Firebase Console → Authentication → Settings → Authorized domains. Add "${host}" and try again.`,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          lang === 'bn'
            ? 'এই লগইন পদ্ধতিটি এখনো Firebase Console-এ চালু করা হয়নি। Authentication → Sign-in method থেকে Google ও Phone চালু করুন।'
            : 'This sign-in provider is not enabled yet. Enable Google and Phone in Firebase Console → Authentication → Sign-in method.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message:
          lang === 'bn'
            ? 'ব্রাউজার পপ-আপ ব্লক করেছে। নিচের "Redirect দিয়ে লগইন" বাটনে ট্যাপ করুন।'
            : 'Popup was blocked by your browser. Tap "Sign in with Redirect" below.',
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message:
          lang === 'bn' ? 'সাইন-ইন উইন্ডো বন্ধ করা হয়েছে।' : 'Sign-in window was closed.',
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message:
          lang === 'bn'
            ? 'আরেকটি লগইন প্রক্রিয়া চলছে। অনুগ্রহ করে একটু অপেক্ষা করুন।'
            : 'Another sign-in attempt is already in progress.',
      };
    case 'auth/invalid-phone-number':
      return {
        code,
        message:
          lang === 'bn'
            ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 01712345678)।'
            : 'Please enter a valid mobile number (e.g. 01712345678).',
      };
    case 'auth/invalid-verification-code':
      return {
        code,
        message:
          lang === 'bn'
            ? 'OTP কোডটি মিলছে না। SMS-এর ৬ সংখ্যার কোডটি আবার যাচাই করুন।'
            : 'Incorrect OTP code. Please check the 6-digit SMS code and try again.',
      };
    case 'auth/code-expired':
      return {
        code,
        message:
          lang === 'bn'
            ? 'OTP কোডের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে নতুন কোড পাঠান।'
            : 'OTP code expired. Please request a new code.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message:
          lang === 'bn'
            ? 'অনেকবার চেষ্টা করা হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করুন।'
            : 'Too many attempts. Please wait a few minutes and try again.',
      };
    case 'auth/captcha-check-failed':
      return {
        code,
        message:
          lang === 'bn'
            ? `নিরাপত্তা যাচাই (reCAPTCHA) ব্যর্থ হয়েছে। "${host}" ডোমেইনটি Firebase Authorized domains-এ আছে কি না দেখুন।`
            : `Security check (reCAPTCHA) failed. Verify "${host}" is in Firebase Authorized domains.`,
      };
    case 'auth/billing-not-enabled':
    case 'auth/quota-exceeded':
      return {
        code,
        message:
          lang === 'bn'
            ? 'SMS কোটা সীমা পূর্ণ হয়েছে বা Firebase Billing চালু নেই। Firebase Console → Authentication → Sign-in method → Phone-এ টেস্ট নম্বর অথবা Billing চালু করুন।'
            : 'SMS quota exceeded or billing not enabled. Add test phone numbers or enable Billing in Firebase Console.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message:
          lang === 'bn'
            ? 'ইন্টারনেট সংযোগে সমস্যা হচ্ছে। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
            : 'Network error. Please check your internet connection and retry.',
      };
    default:
      return {
        code: code || 'auth/unknown',
        message:
          lang === 'bn'
            ? `সাইন-ইন সম্পন্ন করা যায়নি${code ? ` (${code})` : ''}। আবার চেষ্টা করুন।`
            : `Could not complete sign-in${code ? ` (${code})` : ''}. Please try again.`,
      };
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
