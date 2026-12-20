// Depois de python3 preparar.py link. Executa somente o repasse de origem.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync('.build/link/index.html', 'utf8');
const script = html.match(/<script data-origem-bio>([\s\S]*?)<\/script>/)[1];
const hrefs = [...html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)].map(m => m[1].replaceAll('&amp;', '&'));
const bio = 'utm_source=bio_edu&utm_medium=organico';
const venda = u => ['https://contemmagia.com.br', 'https://pay.contemmagia.com.br'].includes(u.origin);
assert.equal(hrefs.filter(h => venda(new URL(h))).length, 8);
assert.ok(hrefs.every(h => !h.includes('/c/ritual-atracao')));
hrefs.push('https://pay.contemmagia.com.br.example.org/c/teste?' + bio);
for (const [search, expected] of [
  ['', bio],
  ['fbclid=exemplo', 'fbclid=exemplo&utm_source=bio_edu'],
  ...['utm_source=stories_edu&utm_medium=organico', 'utm_source=whatsapp&utm_medium=organico',
    'utm_source=ig&utm_medium=social&utm_content=link_in_bio',
    'utm_source=ig&utm_medium=cpc&utm_campaign=123456&utm_content=234567&fbclid=exemplo',
    'utm_source=google&utm_medium=organic'].map(q => [q, q]),
]) {
  const links = hrefs.map(href => ({href}));
  runInNewContext(script, { URL, URLSearchParams, document: { querySelectorAll: () => links },
    location: {search: '?' + search + '&email=privado&r1j=anterior'} });
  links.forEach(({href}, i) => {
    const original = new URL(hrefs[i]);
    if (venda(original)) original.search = expected;
    assert.equal(href, original.href);
  });
}
console.log('Bio, Stories, WhatsApp, visita com identificador, Instagram, anúncio e busca conferidos.');
