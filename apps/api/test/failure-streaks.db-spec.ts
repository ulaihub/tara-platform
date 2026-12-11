import { randomUUID } from 'node:crypto';
import type { Redis } from 'ioredis';
import { FailureStreaks } from '../src/common/monitoring/failure-streaks.js';
import { PaymentsService } from '../src/payments/payments.service.js';
import { REDIS } from '../src/redis/redis.constants.js';
import { createTestApp, type TestContext } from './helpers/app.js';

const OPS_PHONE = '+237690004242';

/** Alertes en série (L7) : 5 paiements ou 5 SMS qui échouent à la suite préviennent l'équipe. */
describe('alertes en série', () => {
  let ctx: TestContext;
  let payments: PaymentsService;
  let streaks: FailureStreaks;
  let redis: Redis;

  beforeAll(async () => {
    ctx = await createTestApp({ OPS_ALERT_PHONES: OPS_PHONE, FAILURE_STREAK_ALERT: '5' });
    payments = ctx.app.get(PaymentsService);
    streaks = ctx.app.get(FailureStreaks);
    redis = ctx.app.get<Redis>(REDIS);
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(async () => {
    await redis.del(
      'alert:streak:payment',
      'alert:streak:payment:sent',
      'alert:streak:sms',
      'alert:streak:sms:sent',
    );
  });

  const opsMessages = () =>
    ctx.sms.outbox.filter((sms) => sms.to === OPS_PHONE).map((sms) => sms.text);

  async function pendingPayment(): Promise<string> {
    const payment = await ctx.prisma.payment.create({
      data: {
        purpose: 'WALLET_TOPUP',
        method: 'MOMO_MTN',
        amount: 1_000,
        provider: 'fake',
        idempotencyKey: `streak-${randomUUID()}`,
      },
    });
    return payment.id;
  }

  async function fail(times: number): Promise<void> {
    for (let i = 0; i < times; i += 1) {
      await payments.applyStatus(await pendingPayment(), 'FAILED', { failureReason: 'Refusé' });
    }
  }

  it('prévient l’équipe par SMS au 5e paiement échoué de suite, une seule fois par heure', async () => {
    const before = opsMessages().length;
    await fail(4);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(opsMessages()).toHaveLength(before);

    await fail(1);
    await vi.waitFor(() => expect(opsMessages()).toHaveLength(before + 1));
    expect(opsMessages().at(-1)).toContain('5 paiements Mobile Money de suite ont echoue');

    // Les échecs continuent : pas de nouveau SMS avant une heure.
    await fail(5);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(opsMessages()).toHaveLength(before + 1);
    expect(await redis.ttl('alert:streak:payment:sent')).toBeGreaterThan(3_500);
  });

  it('un paiement réussi remet le compte à zéro', async () => {
    const before = opsMessages().length;
    await fail(4);
    await streaks.record('payment', true);
    await fail(4);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(opsMessages()).toHaveLength(before);
    expect(await redis.get('alert:streak:payment')).toBe('4');
  });

  it('prévient l’équipe au 5e SMS non envoyé de suite', async () => {
    const before = opsMessages().length;
    for (let i = 0; i < 5; i += 1) await streaks.record('sms', false);
    await vi.waitFor(() => expect(opsMessages()).toHaveLength(before + 1));
    expect(opsMessages().at(-1)).toContain('5 SMS de suite n ont pas pu partir');
  });
});
