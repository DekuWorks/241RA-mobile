import { LoginTimeoutError, runLoginAttempts, withDeadline } from './loginAttempts';
import { ApiRequestError, getLoginErrorMessage, isRetryableLoginError } from '../types/api';

const never = () => new Promise<never>(() => undefined);

describe('withDeadline', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('rejects and aborts when the request never settles', async () => {
    let signal: AbortSignal | undefined;
    const result = withDeadline(s => {
      signal = s;
      return never();
    }, 1000);

    jest.advanceTimersByTime(1000);

    await expect(result).rejects.toBeInstanceOf(LoginTimeoutError);
    expect(signal?.aborted).toBe(true);
  });

  it('resolves normally when the request finishes in time', async () => {
    const result = withDeadline(() => Promise.resolve('ok'), 1000);
    await expect(result).resolves.toBe('ok');
  });
});

describe('runLoginAttempts', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const options = {
    isRetryable: isRetryableLoginError,
    attemptTimeoutMs: 40000,
    totalBudgetMs: 75000,
    slowNoticeMs: 6000,
    minRetryWindowMs: 10000,
  };

  it('settles within the total budget when the server never answers', async () => {
    const onSlow = jest.fn();
    const onRetrying = jest.fn();
    const attempt = jest.fn(never);

    const result = runLoginAttempts(attempt, { ...options, onSlow, onRetrying, now: Date.now });
    const assertion = expect(result).rejects.toBeInstanceOf(LoginTimeoutError);

    await jest.advanceTimersByTimeAsync(6000);
    expect(onSlow).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(34000);
    expect(onRetrying).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(35000);
    await assertion;
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 401', async () => {
    const attempt = jest.fn(() =>
      Promise.reject(new ApiRequestError(401, 'Invalid email or password'))
    );
    await expect(runLoginAttempts(attempt, options)).rejects.toMatchObject({ status: 401 });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('retries once after a 503 and returns the second result', async () => {
    const attempt = jest
      .fn()
      .mockRejectedValueOnce(new ApiRequestError(503, 'Something went wrong'))
      .mockResolvedValueOnce('token-response');
    await expect(runLoginAttempts(attempt, options)).resolves.toBe('token-response');
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('retries once after a network error', async () => {
    const attempt = jest
      .fn()
      .mockRejectedValueOnce(new Error('Network error. Please check your connection.'))
      .mockResolvedValueOnce('ok');
    await expect(runLoginAttempts(attempt, options)).resolves.toBe('ok');
  });
});

describe('getLoginErrorMessage', () => {
  it('gives on-screen copy for 401, 5xx, timeout and network failures', () => {
    expect(getLoginErrorMessage(new ApiRequestError(401, 'x'))).toBe('Invalid email or password');
    expect(getLoginErrorMessage(new ApiRequestError(503, 'x'))).toMatch(/temporarily unavailable/);
    expect(getLoginErrorMessage(new LoginTimeoutError())).toMatch(/waking up/);
    expect(getLoginErrorMessage(new Error('Network error. Please check your connection.'))).toMatch(
      /Network error/
    );
  });
});
