// apps/api/src/hosting-servers/credentials/server-crypto.service.spec.ts
import { describe, it, expect } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { ServerCryptoService } from './server-crypto.service.js';

describe('ServerCryptoService', () => {
  const createService = (env: Record<string, string | undefined>) =>
    new ServerCryptoService({
      get: (key: string) => env[key],
    } as ConfigService);

  it('encrypts and decrypts secrets round-trip with random IVs', () => {
    const svc = createService({
      NODE_ENV: 'test',
      SERVER_CREDENTIALS_ENCRYPTION_KEY: 'a'.repeat(40),
    });
    const cipher1 = svc.encrypt('super_secret_token_123');
    const cipher2 = svc.encrypt('super_secret_token_123');

    expect(cipher1).not.toBe(cipher2);
    expect(cipher1).not.toContain('super_secret_token_123');
    expect(svc.decrypt(cipher1)).toBe('super_secret_token_123');
  });

  it('fails closed in production when encryption key is missing or too short', () => {
    expect(() =>
      createService({ NODE_ENV: 'production', SERVER_CREDENTIALS_ENCRYPTION_KEY: 'short' }),
    ).toThrow(/SERVER_CREDENTIALS_ENCRYPTION_KEY/);
  });

  it('masks identifiers without exposing full values', () => {
    const svc = createService({ NODE_ENV: 'test' });
    expect(svc.maskIdentifier('monitor@pve!serversalad')).toBe('moni••••');
    expect(svc.maskIdentifier('abc')).toBe('••••');
    expect(svc.maskIdentifier(null)).toBeNull();
  });
});