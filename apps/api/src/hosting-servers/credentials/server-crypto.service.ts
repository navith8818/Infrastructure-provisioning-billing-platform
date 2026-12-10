// apps/api/src/hosting-servers/credentials/server-crypto.service.ts
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class ServerCryptoService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;

  constructor(private configService: ConfigService) {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    const configuredKey = this.configService.get<string>(
      'SERVER_CREDENTIALS_ENCRYPTION_KEY',
    );

    if (isProd && (!configuredKey || configuredKey.trim().length < 32)) {
      throw new Error(
        'SERVER_CREDENTIALS_ENCRYPTION_KEY must be set (>= 32 chars) in production',
      );
    }

    const secret =
      configuredKey ||
      this.configService.get<string>('JWT_ACCESS_SECRET') ||
      'serversalad_local_dev_only_key_change_in_prod_32b';

    this.key = crypto.createHash('sha256').update(secret).digest();
  }

  encrypt(plainText: string): string {
    if (!plainText) return '';
    try {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
      let encrypted = cipher.update(plainText, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      const authTag = cipher.getAuthTag().toString('hex');
      return `${iv.toString('hex')}:${authTag}:${encrypted}`;
    } catch {
      throw new InternalServerErrorException(
        'Failed to encrypt provider credentials',
      );
    }
  }

  decrypt(cipherText: string): string {
    if (!cipherText) return '';
    try {
      const parts = cipherText.split(':');
      if (parts.length !== 3) {
        throw new Error('Malformed encrypted payload');
      }
      const [ivHex, authTagHex, encryptedHex] = parts;
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');
      const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
      decipher.setAuthTag(authTag);
      let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted;
    } catch {
      throw new InternalServerErrorException(
        'Failed to decrypt provider credentials',
      );
    }
  }

  /**
   * Produces a non-sensitive masked preview of a key identifier (never reveals secrets).
   */
  maskIdentifier(value?: string | null): string | null {
    if (!value) return null;
    const trimmed = value.trim();
    if (trimmed.length <= 4) return '••••';
    return `${trimmed.slice(0, 4)}••••`;
  }
}