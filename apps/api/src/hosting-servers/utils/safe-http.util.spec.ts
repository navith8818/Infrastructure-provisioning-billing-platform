import { describe, it, expect, afterEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import {
  assertSafeHost,
  assertSafeBaseUrl,
  mapNetworkErrorMessage,
} from './safe-http.util.js';

describe('safe-http.util (SSRF & URL validation)', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('blocks cloud metadata endpoints', () => {
    for (const target of [
      '169.254.169.254',
      'metadata.google.internal',
      'metadata.goog',
      '100.100.100.200',
      'fd00:ec2::254',
    ]) {
      expect(() => assertSafeHost(target)).toThrow(BadRequestException);
    }
  });

  it('rejects hosts with embedded schemes, paths, whitespace, or credentials', () => {
    for (const bad of [
      'https://node1.example.com',
      'user:pass@node1.example.com',
      'node1.example.com/api',
      'node1.example.com?x=1',
      'node1.example.com #comment',
    ]) {
      expect(() => assertSafeHost(bad)).toThrow(BadRequestException);
    }
  });

  it('blocks loopback targets in production mode', () => {
    process.env.NODE_ENV = 'production';
    expect(() => assertSafeHost('localhost')).toThrow(BadRequestException);
    expect(() => assertSafeHost('127.0.0.1')).toThrow(BadRequestException);
    expect(() => assertSafeHost('::1')).toThrow(BadRequestException);
  });

  it('accepts valid FQDNs and IPv4 addresses', () => {
    expect(assertSafeHost(' s1.serversalad.com ')).toBe('s1.serversalad.com');
    expect(assertSafeHost('203.0.113.10')).toBe('203.0.113.10');
  });

  it('normalizes valid base URLs and rejects embedded credentials or metadata hosts', () => {
    expect(assertSafeBaseUrl('203.0.113.10:8006')).toBe('https://203.0.113.10:8006');
    expect(() => assertSafeBaseUrl('https://admin:secret@203.0.113.10:8006')).toThrow(
      BadRequestException,
    );
    expect(() => assertSafeBaseUrl('http://169.254.169.254/latest/meta-data')).toThrow(
      BadRequestException,
    );
  });

  it('maps socket and TLS errors without leaking raw URLs or secrets', () => {
    expect(mapNetworkErrorMessage({ code: 'ECONNREFUSED' }, 'WHM')).toMatch(/Connection refused/);
    expect(mapNetworkErrorMessage({ code: 'ETIMEDOUT' }, 'Proxmox')).toMatch(/timed out/);
    expect(mapNetworkErrorMessage({ code: 'DEPTH_ZERO_SELF_SIGNED_CERT' }, 'Hestia')).toMatch(
      /TLS certificate verification failed/,
    );
  });
});