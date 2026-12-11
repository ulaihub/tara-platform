import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { ErrorReporter } from '../common/monitoring/error-report.js';
import { FailureStreaks, type StreakKind } from '../common/monitoring/failure-streaks.js';
import { ERROR_REPORTER } from '../common/monitoring/monitoring.module.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { NotificationService } from './notification.service.js';

const TEMPLATES = { sms: 'OPS_SMS_FAILURE_STREAK', payment: 'OPS_PAYMENT_FAILURE_STREAK' } as const;

/**
 * Alertes en série (L7) : SMS aux numéros de l'équipe (`OPS_ALERT_PHONES`), bandeau du
 * back-office et évènement dans Sentry quand 5 SMS ou 5 paiements échouent à la suite.
 * Si les SMS eux-mêmes sont en panne, le SMS d'alerte peut ne pas partir : Sentry et le
 * back-office restent alors les témoins.
 */
@Injectable()
export class StreakAlertsListener implements OnModuleInit {
  constructor(
    private readonly streaks: FailureStreaks,
    private readonly notifications: NotificationService,
    private readonly realtime: RealtimeService,
    @Inject(ERROR_REPORTER) private readonly reporter: ErrorReporter,
  ) {}

  onModuleInit(): void {
    this.streaks.onAlert((kind, count) => this.alert(kind, count));
  }

  private async alert(kind: StreakKind, count: number): Promise<void> {
    this.realtime.toOps('ops.failure-streak', { kind, count, at: new Date().toISOString() });
    const error = new Error(`${count} ${kind === 'sms' ? 'SMS' : 'paiements'} échoués à la suite`);
    error.name = 'FailureStreak';
    void this.reporter.capture(error, { level: 'warning', tags: { streak: kind } });
    await this.notifications.toOps(TEMPLATES[kind], { count: String(count) });
  }
}
