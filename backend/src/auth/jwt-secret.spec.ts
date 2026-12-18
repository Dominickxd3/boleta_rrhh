import type { ConfigService } from '@nestjs/config';
import { jwtSecret } from './jwt-secret';

const config = (valor?: string) =>
  ({ get: () => valor }) as unknown as ConfigService;

describe('jwtSecret', () => {
  it('rechaza una clave ausente, corta o conocida', () => {
    expect(() => jwtSecret(config(undefined))).toThrow(/JWT_SECRET/);
    expect(() => jwtSecret(config('corta'))).toThrow(/JWT_SECRET/);
    expect(() => jwtSecret(config('secret'))).toThrow(/JWT_SECRET/);
  });

  it('acepta una clave de 16 caracteres o más', () => {
    expect(jwtSecret(config('una-clave-larga-y-segura'))).toBe('una-clave-larga-y-segura');
  });
});
