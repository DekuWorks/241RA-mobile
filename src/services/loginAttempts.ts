/**
 * Bounded login attempts.
 *
 * React Native's iOS networking maps the axios `timeout` to NSURLRequest.timeoutInterval,
 * which is an idle timer, not a total deadline. A cold Render host can hold the
 * connection open long enough that the spinner never clears, so every attempt here
 * is raced against a JS timer and aborted when it expires.
 */

/** Render free tier cold starts measured at ~30s; DB wake-up can add more. */
export const LOGIN_ATTEMPT_TIMEOUT_MS = 40000;
export const LOGIN_TOTAL_BUDGET_MS = 75000;
export const LOGIN_SLOW_NOTICE_MS = 6000;
/** Don't start a retry that has less than this left in the total budget. */
export const LOGIN_MIN_RETRY_WINDOW_MS = 10000;

export class LoginTimeoutError extends Error {
  readonly code = 'ECONNABORTED';

  constructor(message = 'Login request timed out') {
    super(message);
    this.name = 'LoginTimeoutError';
  }
}

export function withDeadline<T>(
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new LoginTimeoutError());
    }, timeoutMs);
  });

  return Promise.race([run(controller.signal), deadline]).finally(() => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  });
}

export interface LoginAttemptOptions {
  isRetryable: (error: unknown) => boolean;
  onSlow?: () => void;
  onRetrying?: () => void;
  attemptTimeoutMs?: number;
  totalBudgetMs?: number;
  slowNoticeMs?: number;
  minRetryWindowMs?: number;
  now?: () => number;
}

/** One attempt plus at most one retry, never exceeding the total budget. */
export async function runLoginAttempts<T>(
  attempt: (signal: AbortSignal) => Promise<T>,
  options: LoginAttemptOptions
): Promise<T> {
  const {
    isRetryable,
    onSlow,
    onRetrying,
    attemptTimeoutMs = LOGIN_ATTEMPT_TIMEOUT_MS,
    totalBudgetMs = LOGIN_TOTAL_BUDGET_MS,
    slowNoticeMs = LOGIN_SLOW_NOTICE_MS,
    minRetryWindowMs = LOGIN_MIN_RETRY_WINDOW_MS,
    now = Date.now,
  } = options;

  const startedAt = now();
  const slowTimer = setTimeout(() => onSlow?.(), slowNoticeMs);

  try {
    try {
      return await withDeadline(attempt, Math.min(attemptTimeoutMs, totalBudgetMs));
    } catch (error: unknown) {
      const remaining = totalBudgetMs - (now() - startedAt);
      if (!isRetryable(error) || remaining < minRetryWindowMs) {
        throw error;
      }
      onRetrying?.();
      return await withDeadline(attempt, Math.min(attemptTimeoutMs, remaining));
    }
  } finally {
    clearTimeout(slowTimer);
  }
}
