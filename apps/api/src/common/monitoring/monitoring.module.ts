import { Global, Module } from '@nestjs/common';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { ErrorReporter } from './error-report.js';
import { FailureStreaks } from './failure-streaks.js';

export const ERROR_REPORTER = Symbol('ERROR_REPORTER');

export function buildErrorReporter(env: Env): ErrorReporter {
  return new ErrorReporter({
    dsn: env.SENTRY_DSN,
    service: 'api',
    environment: env.NODE_ENV,
    ...(env.APP_RELEASE ? { release: env.APP_RELEASE } : {}),
  });
}

/** Remontée des plantages et alertes en série (L7). */
@Global()
@Module({
  providers: [
    { provide: ERROR_REPORTER, inject: [ENV], useFactory: buildErrorReporter },
    FailureStreaks,
  ],
  exports: [ERROR_REPORTER, FailureStreaks],
})
export class MonitoringModule {}
