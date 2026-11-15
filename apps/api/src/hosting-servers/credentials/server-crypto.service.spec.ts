// apps/api/src/hosting-servers/credentials/server-crypto.service.spec.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ServerCryptoService } from './server-crypto.service.js';

describe('ServerCryptoService', () => {
  let service: ServerCryptoService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServerCryptoService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'SERVER_CREDENTIALS_ENCRYPTION_KEY'
                ? 'test_32_bytes_super_secure_key_1234'
                : null,
          },
        },
      ],
    }).compile();

    service = module.get<ServerCryptoService>(ServerCryptoService);
  });

  it('should encrypt and successfully decrypt credentials', () => {
    const secret = 'HESTIA_API_SECRET_987654321';
    const encrypted = service.encrypt(secret);
    expect(encrypted).not.toEqual(secret);
    expect(encrypted.split(':').length).toBe(3);

    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toEqual(secret);
  });

  it('should throw error when tampered payload is supplied', () => {
    const encrypted = service.encrypt('sensitive_value');
    const parts = encrypted.split(':');
    const tampered = `${parts[0]}:${parts[1]}:badciphertext`;
    expect(() => service.decrypt(tampered)).toThrow();
  });
});