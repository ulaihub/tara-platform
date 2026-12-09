import { NextResponse } from 'next/server';
import { config } from '@/lib/config';
import { requireStaff } from '@/lib/dal';
import { FINANCE_ROLES } from '@/lib/finance';

/**
 * Relevé CSV des virements « Recettes Tara » (H11a). Le fichier passe par le serveur du
 * back-office : le jeton ne quitte jamais le serveur ; l'API trace chaque export.
 */
export async function GET() {
  const session = await requireStaff(FINANCE_ROLES);
  let upstream: Response;
  try {
    upstream = await fetch(`${config.apiUrl}/v1/admin/finance/revenue-sweeps/export.csv`, {
      headers: { authorization: `Bearer ${session.accessToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return NextResponse.json({ error: 'L’API Tara ne répond pas.' }, { status: 502 });
  }
  if (!upstream.ok) {
    return NextResponse.json({ error: 'Export impossible pour le moment.' }, { status: 502 });
  }
  return new NextResponse(upstream.body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="tara-recettes.csv"',
      'cache-control': 'no-store, private',
      'x-content-type-options': 'nosniff',
    },
  });
}
