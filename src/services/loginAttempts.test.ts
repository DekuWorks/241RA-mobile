import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { LoginTimeoutError, runLoginAttempts, withDeadline } from './loginAttempts';
import { ApiRequestError, getLoginErrorMessage, isRetryableLoginError } from '../types/api';

type Attempt<T> = (signal: AbortSignal) => Promise<T>;

const never = () => new Promise<never>(() => undefined);

describe('withDeadline', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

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
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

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
      .fn<Attempt<string>>()
      .mockRejectedValueOnce(new ApiRequestError(503, 'Something went wrong'))
      .mockResolvedValueOnce('token-response');
    await expect(runLoginAttempts(attempt, options)).resolves.toBe('token-response');
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('retries at most once, then surfaces the second failure', async () => {
    const attempt = jest
      .fn<Attempt<string>>()
      .mockRejectedValueOnce(new ApiRequestError(503, 'first'))
      .mockRejectedValueOnce(new ApiRequestError(502, 'second'));
    await expect(runLoginAttempts(attempt, options)).rejects.toMatchObject({ status: 502 });
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 4xx validation error', async () => {
    const attempt = jest.fn<Attempt<string>>().mockRejectedValue(new ApiRequestError(400, 'bad'));
    await expect(runLoginAttempts(attempt, options)).rejects.toMatchObject({ status: 400 });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('skips the retry when too little of the budget is left', async () => {
    let clock = 0;
    const onRetrying = jest.fn();
    const attempt = jest.fn<Attempt<string>>().mockImplementation(async () => {
      clock = 70000;
      throw new ApiRequestError(503, 'late failure');
    });
    await expect(
      runLoginAttempts(attempt, { ...options, onRetrying, now: () => clock })
    ).rejects.toMatchObject({ status: 503 });
    expect(attempt).toHaveBeenCalledTimes(1);
    expect(onRetrying).not.toHaveBeenCalled();
  });

  it('caps the retry at the remaining budget, not a full attempt timeout', async () => {
    const attempt = jest.fn<Attempt<string>>(never);
    const result = runLoginAttempts(attempt, options);
    let settled = false;
    result
      .catch(() => undefined)
      .finally(() => {
        settled = true;
      });
    const assertion = expect(result).rejects.toBeInstanceOf(LoginTimeoutError);

    await jest.advanceTimersByTimeAsync(40000);
    expect(attempt).toHaveBeenCalledTimes(2);

    await jest.advanceTimersByTimeAsync(34999);
    expect(settled).toBe(false);

    await jest.advanceTimersByTimeAsync(1);
    await assertion;
    expect(settled).toBe(true);
  });

  it('does not fire the slow notice when login answers quickly', async () => {
    const onSlow = jest.fn();
    await expect(
      runLoginAttempts(() => Promise.resolve('ok'), { ...options, onSlow })
    ).resolves.toBe('ok');
    await jest.advanceTimersByTimeAsync(10000);
    expect(onSlow).not.toHaveBeenCalled();
  });

  it('retries once after a network error', async () => {
    const attempt = jest
      .fn<Attempt<string>>()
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
