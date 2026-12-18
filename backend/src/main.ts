import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compression from 'compression';
import { json, urlencoded, type Request } from 'express';
import { ipCliente } from './common/ip-cliente';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.setGlobalPrefix('api');
  const vistaLocal = process.env.LOCAL_READ_ONLY === 'true';

  // Gzip de las respuestas JSON (las listas de boletas bajan ~8 veces menos).
  // El canal de tiempo real (SSE) se excluye: comprimirlo retiene los eventos.
  app.use(
    compression({
      filter: (req: Request, res) =>
        !req.path.startsWith('/api/realtime') && compression.filter(req, res),
    }),
  );

  // Permitir bodies JSON grandes (ej. firma en base64 o imagen del representante).
  // Por defecto el límite es 100KB y la firma puede superarlo (PayloadTooLargeError).
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ extended: true, limit: '10mb' }));

  const corsOrigin = process.env.CORS_ORIGIN;
  const origin = corsOrigin
    ? corsOrigin
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : true;
  app.enableCors({ origin, credentials: true });
  if (vistaLocal) {
    app.use((req: { method: string; path: string }, res: { status: (code: number) => { json: (body: object) => void } }, next: () => void) => {
      const consulta = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
      const sesion = req.method === 'POST' && ['/api/auth/login', '/api/auth/logout'].includes(req.path);
      const enlace = req.method === 'POST' && /^\/api\/boletas\/\d+\/copiar-link$/.test(req.path);
      const firmaPrueba = req.method === 'POST' && /^\/api\/firma\/firma\/[A-Za-z0-9._-]+(?:\/casilla)?$/.test(req.path);
      if (consulta || sesion || enlace || firmaPrueba) return next();
      return res.status(403).json({ message: 'Vista local de consulta. Las modificaciones y envíos están desactivados.' });
    });
  }
  // Para capturar la IP real del cliente detrás de un proxy/balanceador
  app.getHttpAdapter().getInstance().set('trust proxy', true);
  // req.ip sin puerto y prefiriendo la IP pública (IIS envía "ip:puerto").
  app.use((req: Request, _res: unknown, next: () => void) => {
    const ip = ipCliente(req.headers, req.socket?.remoteAddress);
    Object.defineProperty(req, 'ip', { value: ip ?? undefined, configurable: true });
    next();
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const config = new DocumentBuilder()
    .setTitle('Boleta RRHH API')
    .setDescription('API para boletas de pago y firma de trabajadores')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.PORT ?? 3001);
  const host = vistaLocal ? '127.0.0.1' : (process.env.HOST ?? '0.0.0.0');
  await app.listen(port, host);
  console.log(`API corriendo en http://${host}:${port}/api`);
}
bootstrap();
