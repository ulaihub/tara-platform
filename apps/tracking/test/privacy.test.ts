import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { markdownToHtml } from '../src/privacy.js';
import { FakeApi, NOW, TOKEN, tracking } from './fixtures.js';

const app = createApp({ api: new FakeApi(), now: () => NOW });
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('politique de confidentialité (L12, page publique pour Google Play)', () => {
  it('/confidentialite affiche le texte du fichier juridique, sans appel à l’API', async () => {
    const api = new FakeApi();
    const res = await createApp({ api, now: () => NOW }).request('/confidentialite');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<h1>Politique de confidentialité de Tara</h1>');
    expect(html).toContain('<h2>Vos droits</h2>');
    expect(html).toContain('<table>');
    expect(text(html)).toContain('Hostinger (hébergement)');
    expect(html).toContain('<strong>masquées 30 jours</strong>');
    expect(html).toContain('<title>Politique de confidentialité · Tara</title>');
    // Page publique : Google doit pouvoir la lire (pas de « noindex »).
    expect(html).not.toContain('noindex');
    expect(res.headers.get('cache-control')).toContain('public');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('un blanc [À COMPLÉTER] ressortirait surligné ; le texte publié n’en a plus', async () => {
    expect(markdownToHtml('Société : **[À COMPLÉTER : RCCM]**')).toMatch(
      /<mark>\[À COMPLÉTER[^<]*\]<\/mark>/,
    );
    const html = await (await app.request('/confidentialite')).text();
    expect(html).not.toContain('À COMPLÉTER');
  });

  it('aucune donnée personnelle ni script', async () => {
    const html = await (await app.request('/confidentialite?lang=en')).text();
    expect(html).not.toMatch(/\+237\s?6\d{8}/);
    expect(html).not.toContain('<script');
    // Pas de traduction anglaise fournie : le texte français reste affiché.
    expect(html).toContain('Politique de confidentialité de Tara');
  });

  it('le convertisseur échappe le HTML du texte', () => {
    expect(markdownToHtml('a <b>x</b> & **gras**')).toBe(
      '<p>a &lt;b&gt;x&lt;/b&gt; &amp; <strong>gras</strong></p>',
    );
    expect(markdownToHtml('- un\n  suite\n- deux')).toBe('<ul><li>un suite</li><li>deux</li></ul>');
    expect(markdownToHtml('| A | B |\n| - | - |\n| 1 | 2 |')).toBe(
      '<div class="scroll"><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table></div>',
    );
  });
});

describe('« À savoir pour le destinataire »', () => {
  it('/a-savoir affiche le texte juridique, six points numérotés, sans appel à l’API ni script', async () => {
    const res = await app.request('/a-savoir');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>À savoir pour le destinataire · Tara</title>');
    expect(text(html)).toContain('Tara ne tranche pas les réclamations');
    // Les deux puces du point 2 restent dans le point 2 : les numéros ne sont pas décalés.
    const list = /<ol>(.*)<\/ol>/s.exec(html)![1]!;
    expect(list.replace(/<ul>.*?<\/ul>/gs, '').match(/<li>/g)).toHaveLength(6);
    expect(/<ul>(.*?)<\/ul>/s.exec(list)![1]!.match(/<li>/g)).toHaveLength(2);
    expect(html).not.toContain('<script');
    expect(html).toContain('noindex');
  });

  it('le lien est en bas de la page de suivi, même une fois le colis livré', async () => {
    for (const status of ['IN_DELIVERY', 'DELIVERED'] as const) {
      const site = createApp({ api: new FakeApi(tracking(status)), now: () => NOW });
      const html = await (await site.request(`/t/${TOKEN}`)).text();
      expect(html).toMatch(/<a href="\/a-savoir[^"]*">À savoir quand vous recevez un colis<\/a>/);
    }
  });

  it('le convertisseur garde une sous-liste dans son point', () => {
    expect(markdownToHtml('1. un\n   - a\n     suite\n   - b\n2. deux')).toBe(
      '<ol><li>un<ul><li>a suite</li><li>b</li></ul></li><li>deux</li></ol>',
    );
  });
});
