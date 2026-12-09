/**
 * Mobile camerounais saisi librement (« 6 77 12 34 56 », « +237677123456 ») au format de
 * l'API ; '' si rien n'est saisi, null s'il n'est pas valable.
 */
export function cameroonMobile(input: string): string | null {
  if (input.trim() === '') return '';
  const digits = input.replace(/\D/g, '').replace(/^(00)?237(?=\d{9}$)/, '');
  return /^6\d{8}$/.test(digits) ? `+237${digits}` : null;
}
