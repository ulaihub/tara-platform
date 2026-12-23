import { existsSync, readFileSync } from 'node:fs';

/**
 * Textes juridiques affichés : politique de confidentialité (L12) et « À savoir pour le
 * destinataire ». Une seule source, `docs/juridique/`.
 * Copiée dans `dist/juridique/` à la construction (image Docker) ; en développement et en test,
 * lue directement dans `docs/`.
 */
function loadLegalText(file: string): string {
  const found = [
    new URL(`./juridique/${file}`, import.meta.url),
    new URL(`../../../docs/juridique/${file}`, import.meta.url),
  ].find((u) => existsSync(u));
  if (!found) throw new Error(`${file} introuvable (copié par « pnpm build »)`);
  return markdownToHtml(readFileSync(found, 'utf8'));
}

export const loadPrivacyPolicy = () => loadLegalText('politique-confidentialite.md');
export const loadRecipientNotice = () => loadLegalText('conditions-destinataires.md');

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Gras, italique, code et blancs « [À COMPLÉTER…] » surlignés ; tout le reste est échappé. */
function inline(s: string): string {
  return escape(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_(.+?)_(?=[\s.,;:)]|$)/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[À COMPLÉTER[^\]]*\]/g, '<mark>$&</mark>');
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => inline(c.trim()));

/**
 * Convertisseur réduit aux formes du texte juridique : titres, paragraphes, listes (puces ou
 * numéros, avec lignes de suite et sous-liste de puces), tableaux. Pas de HTML brut, pas de liens externes.
 */
export function markdownToHtml(md: string): string {
  const out: string[] = [];
  const lines = md.replace(/\r/g, '').split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (!line.trim()) {
      i++;
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const n = heading[1]!.length;
      out.push(`<h${n}>${inline(heading[2]!)}</h${n}>`);
      i++;
    } else if (line.trimStart().startsWith('|')) {
      const rows: string[] = [];
      while (i < lines.length && lines[i]!.trimStart().startsWith('|')) rows.push(lines[i++]!);
      const [head, , ...body] = rows;
      out.push(
        `<div class="scroll"><table><thead><tr>${cells(head!)
          .map((c) => `<th>${c}</th>`)
          .join('')}</tr></thead><tbody>` +
          body
            .map(
              (r) =>
                `<tr>${cells(r)
                  .map((c) => `<td>${c}</td>`)
                  .join('')}</tr>`,
            )
            .join('') +
          '</tbody></table></div>',
      );
    } else if (/^\s*([-*]|\d+\.)\s/.test(line)) {
      const tag = /^\s*\d+\./.test(line) ? 'ol' : 'ul';
      const indent = line.search(/\S/);
      const items: { text: string; sub: string[] }[] = [];
      while (i < lines.length && lines[i]!.trim()) {
        const l = lines[i++]!;
        const item = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(l);
        const last = items[items.length - 1];
        // Puce plus en retrait : elle appartient au point en cours, sans décaler les numéros.
        if (item && last && l.search(/\S/) > indent) last.sub.push(item[1]!);
        else if (item) items.push({ text: item[1]!, sub: [] });
        else if (last?.sub.length) last.sub[last.sub.length - 1] += ` ${l.trim()}`;
        else if (last) last.text += ` ${l.trim()}`;
      }
      const li = (text: string, sub: string[] = []): string =>
        `<li>${inline(text)}${sub.length ? `<ul>${sub.map((s) => li(s)).join('')}</ul>` : ''}</li>`;
      out.push(`<${tag}>${items.map((it) => li(it.text, it.sub)).join('')}</${tag}>`);
    } else {
      const para: string[] = [];
      while (
        i < lines.length &&
        lines[i]!.trim() &&
        !/^(#|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i]!)
      )
        para.push(lines[i++]!.trim());
      out.push(`<p>${inline(para.join(' '))}</p>`);
    }
  }
  return out.join('');
}

export const PRIVACY_CSS =
  '.legal{line-height:1.55}.legal h1{font-size:24px;margin:4px 0 8px}.legal h2{font-size:18px;margin:22px 0 6px}' +
  '.legal h3{font-size:16px;margin:16px 0 4px}.legal p,.legal li{color:var(--muted)}.legal strong{color:var(--text)}' +
  '.legal ul,.legal ol{padding-left:20px}.legal li{margin:4px 0}' +
  '.legal .scroll{overflow-x:auto;margin:10px 0}.legal table{border-collapse:collapse;font-size:13px;min-width:100%}' +
  '.legal th,.legal td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}' +
  '.legal mark{background:#FFE58A;color:#16120E;border-radius:4px;padding:0 3px}';
