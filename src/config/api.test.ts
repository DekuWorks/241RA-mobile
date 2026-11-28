import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { RENDER_API_URL, resolveApiBaseUrl } from './api';

const repoRoot = join(__dirname, '..', '..');

describe('resolveApiBaseUrl', () => {
  it('falls back to Render when the value is missing or blank', () => {
    expect(resolveApiBaseUrl(undefined)).toBe(RENDER_API_URL);
    expect(resolveApiBaseUrl('')).toBe(RENDER_API_URL);
    expect(resolveApiBaseUrl('   ')).toBe(RENDER_API_URL);
  });

  it('keeps an explicit host and drops trailing slashes', () => {
    expect(resolveApiBaseUrl('http://127.0.0.1:5051/')).toBe('http://127.0.0.1:5051');
    expect(resolveApiBaseUrl(' https://two41runners-api.onrender.com// ')).toBe(RENDER_API_URL);
  });
});

describe('API_BASE and ENV.API_URL', () => {
  const original = process.env.EXPO_PUBLIC_API_URL;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = original;
    }
  });

  const load = () => {
    let result = { apiBase: '', envUrl: '' };
    jest.isolateModules(() => {
      const api = jest.requireActual<typeof import('./api')>('./api');
      const env = jest.requireActual<typeof import('./env')>('./env');
      result = { apiBase: api.API_BASE, envUrl: env.ENV.API_URL };
    });
    return result;
  };

  it('both resolve to Render when EXPO_PUBLIC_API_URL is unset', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(load()).toEqual({ apiBase: RENDER_API_URL, envUrl: RENDER_API_URL });
  });

  it('both resolve to Render when EXPO_PUBLIC_API_URL is empty', () => {
    process.env.EXPO_PUBLIC_API_URL = '';
    expect(load()).toEqual({ apiBase: RENDER_API_URL, envUrl: RENDER_API_URL });
  });

  it('both honour an explicit host', () => {
    process.env.EXPO_PUBLIC_API_URL = 'https://staging.example.test/';
    expect(load()).toEqual({
      apiBase: 'https://staging.example.test',
      envUrl: 'https://staging.example.test',
    });
  });
});

describe('build configuration', () => {
  const eas = JSON.parse(readFileSync(join(repoRoot, 'eas.json'), 'utf8'));

  it.each(['preview', 'production'])('%s profile points at Render on the sdk-54 iOS image', p => {
    const profile = eas.build[p];
    expect(profile.env.EXPO_PUBLIC_API_URL).toBe(RENDER_API_URL);
    expect(profile.ios.image).toBe('sdk-54');
  });

  it('no GitHub workflow overrides the API URL or targets Azure', () => {
    const dir = join(repoRoot, '.github', 'workflows');
    for (const file of readdirSync(dir)) {
      const text = readFileSync(join(dir, file), 'utf8');
      expect({ file, azure: text.includes('azurewebsites.net') }).toEqual({ file, azure: false });
      expect({ file, override: /^\s*EXPO_PUBLIC_API_URL:/m.test(text) }).toEqual({
        file,
        override: false,
      });
    }
  });
});
