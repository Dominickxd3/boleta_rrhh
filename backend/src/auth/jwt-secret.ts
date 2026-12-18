import type { ConfigService } from '@nestjs/config';

const INSEGUROS = new Set(['secret', 'changeme', 'cambiar', 'jwt_secret']);

/** Clave de sesiones. Sin valor de respaldo: si falta o es débil, la API no arranca. */
export function jwtSecret(config: ConfigService): string {
  const valor = (config.get<string>('JWT_SECRET') ?? '').trim();
  if (valor.length < 16 || INSEGUROS.has(valor.toLowerCase())) {
    throw new Error(
      'JWT_SECRET falta o es demasiado corta (mínimo 16 caracteres). Defínala en backend/.env antes de iniciar la API.',
    );
  }
  return valor;
}
