/**
 * Pure utility for distinguishing transient offline / network Firestore errors
 * from actual permission, authentication, or validation failures.
 */
export function isOfflineOrNetworkFirestoreError(error: unknown): boolean {
  if (!error) return false;

  let code = '';
  let msg = '';

  if (typeof error === 'object' && error !== null) {
    if ('code' in error && typeof (error as { code?: unknown }).code === 'string') {
      code = (error as { code: string }).code.toLowerCase();
    }
    if (error instanceof Error) {
      msg = error.message;
    } else if ('message' in error && typeof (error as { message?: unknown }).message === 'string') {
      msg = (error as { message: string }).message;
    } else {
      msg = String(error);
    }
  } else {
    msg = String(error);
  }

  let unwrappedMsg = msg;
  const trimmed = msg.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: unknown; code?: unknown };
      if (typeof parsed.error === 'string') {
        unwrappedMsg = parsed.error;
      }
      if (!code && typeof parsed.code === 'string') {
        code = parsed.code.toLowerCase();
      }
    } catch {
      // Keep raw message if not JSON
    }
  }

  const lowerMsg = unwrappedMsg.toLowerCase();

  // Never misclassify security-rule or authentication errors as offline
  if (
    code.includes('permission-denied') ||
    code.includes('unauthenticated') ||
    lowerMsg.includes('missing or insufficient permissions') ||
    lowerMsg.includes('permission-denied') ||
    lowerMsg.includes('permission denied')
  ) {
    return false;
  }

  if (code === 'unavailable' || code === 'firestore/unavailable') {
    return true;
  }

  return (
    lowerMsg.includes('client is offline') ||
    lowerMsg.includes('failed to get document because the client is offline') ||
    lowerMsg.includes('could not reach cloud firestore backend') ||
    lowerMsg.includes('client does not have a network connection') ||
    lowerMsg.includes('network error') ||
    lowerMsg.includes('network request failed') ||
    lowerMsg.includes('failed to fetch') ||
    lowerMsg.includes('sedang offline') ||
    /\bunavailable\b/.test(lowerMsg)
  );
}
