import type { Instrumentation } from 'next';
import { reportRequestError } from './lib/request-errors';

/** Plantages côté serveur remontés vers Sentry, sans donnée personnelle (L7). */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  await reportRequestError(error, request, context);
};
