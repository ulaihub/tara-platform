import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { RedactingLogger } from './common/logging/redacting-logger.js';
import type { ErrorReporter } from './common/monitoring/error-report.js';
import { ERROR_REPORTER } from './common/monitoring/monitoring.module.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';
import { setupOpenApiUi } from './openapi/openapi.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Corps brut conservé pour vérifier la signature des webhooks (WhatsApp, paiements).
    rawBody: true,
    // Journaux JSON en production (collecte), lisibles en développement ; données masquées.
    logger: new RedactingLogger({ json: process.env['NODE_ENV'] === 'production' }),
  });
  app.enableShutdownHooks();
  configureApp(app);

  const env = app.get<Env>(ENV);
  // Plantages hors requête (tâches planifiées, files, promesses oubliées) : remontés (L7).
  const reporter = app.get<ErrorReporter>(ERROR_REPORTER);
  const logger = new Logger('Process');
  process.on('unhandledRejection', (reason) => {
    logger.error(
      'Promesse rejetée sans traitement',
      reason instanceof Error ? reason.stack : String(reason),
    );
    void reporter.capture(reason, { tags: { origin: 'unhandledRejection' } });
  });
  process.on('uncaughtException', (error) => {
    logger.error('Exception non rattrapée', error.stack);
    void reporter
      .capture(error, { level: 'fatal', tags: { origin: 'uncaughtException' } })
      .finally(() => process.exit(1));
  });
  if (env.NODE_ENV !== 'production') setupOpenApiUi(app);

  await app.listen(env.PORT);
  new Logger('Bootstrap').log(`API Tara démarrée sur le port ${env.PORT} (${env.NODE_ENV})`);
}

await bootstrap();
