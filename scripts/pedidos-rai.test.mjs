// node --test scripts/pedidos-rai.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conferirMudancas, ehPagina } from './pedidos-rai.mjs';

const paginas = (extra) => JSON.stringify({ grupos: [{ titulo: 'A', paginas: [{ slug: 'drb', nome: 'D' }, ...extra] }] });
const caso = (nivel, depois, arquivos = {}, antigos = {}) => conferirMudancas({
  slug: 'bce', nivel, head: 'x', antes: ['docs/alheio.png'], depois: ['docs/alheio.png', ...depois],
  ler: (p) => arquivos[p] ?? null, lerAntes: (p) => antigos[p] ?? null,
});

test('nível página: só a pasta da página e a _aprovacao dela', () => {
  const r = caso('pagina', ['bce/index.html', 'bce_aprovacao/index.html', 'publicar.sh', '.htaccess', 'config/contemmagia-raiz.htaccess', 'drb/index.html']);
  assert.deepEqual(r.fora, ['publicar.sh', '.htaccess', 'config/contemmagia-raiz.htaccess', 'drb/index.html']);
  assert.deepEqual(r.segura, []);
});

test('nível dono: tudo passa', () => {
  assert.deepEqual(caso('dono', ['publicar.sh', 'estatico.py']).fora, []);
});

test('mudança alheia que já existia não conta', () => {
  assert.deepEqual(caso('pagina', []).fora, []);
});

test('paginas.json: só a entrada da página pode mudar', () => {
  const antes = paginas([{ slug: 'bce', nome: 'B' }]);
  assert.deepEqual(caso('pagina', ['config/raiz/paginas.json'], { 'config/raiz/paginas.json': paginas([]) }, { 'config/raiz/paginas.json': antes }).fora, []);
  const outra = JSON.stringify({ grupos: [{ titulo: 'A', paginas: [{ slug: 'bce', nome: 'B' }] }] });
  assert.equal(caso('pagina', ['config/raiz/paginas.json'], { 'config/raiz/paginas.json': outra }, { 'config/raiz/paginas.json': antes }).fora.length, 1);
});

test('link de checkout ou rastreamento mudado segura para o dono', () => {
  const html = (l) => `<a href="https://pay.contemmagia.com.br/c/${l}">Comprar</a>`;
  const r = caso('pagina', ['bce/index.html', 'bce/rastreamento.json'], { 'bce/index.html': html('outro'), 'bce/rastreamento.json': '{}' }, { 'bce/index.html': html('bce') });
  assert.equal(r.fora.length, 0);
  assert.equal(r.segura.length, 2);
  // Texto mudado com o mesmo link passa.
  assert.deepEqual(caso('pagina', ['bce/index.html'], { 'bce/index.html': `<h1>novo</h1>${html('bce')}` }, { 'bce/index.html': html('bce') }).segura, []);
  // Promoção: a _aprovacao é comparada com a principal de antes.
  assert.deepEqual(caso('pagina', ['bce/index.html'], { 'bce/index.html': html('bce') }, { 'bce/index.html': html('bce'), 'bce_aprovacao/index.html': html('bce') }).segura, []);
});

test('pasta do sistema nunca é página; arquivo executável na pasta da página é fora', () => {
  for (const raiz of ['scripts', 'config', 'docs', 'tests', '_padroes', '.github']) assert.equal(ehPagina(raiz, false, false), false, raiz);
  assert.equal(ehPagina('scripts', true, false), false);
  assert.equal(ehPagina('bce', true, true), true);
  assert.equal(ehPagina('nova-pagina', false, false), true);
  const r = conferirMudancas({ slug: 'scripts', nivel: 'pagina', head: 'x', antes: [], depois: ['scripts/pedidos-rai.mjs'], ler: () => null, lerAntes: () => null, pagina: false });
  assert.equal(r.fora.length, 1);
  const novos = { 'bce/x.php': '<?php', 'bce/.htaccess': 'Deny', 'bce/a.py': 'x', 'bce/img.webp': 'w' };
  assert.equal(caso('pagina', Object.keys(novos), novos).fora.length, 3);
  // Promoção: .htaccess igual ao da aprovação passa; apagar o da aprovação passa.
  assert.deepEqual(caso('pagina', ['bce/.htaccess', 'bce_aprovacao/.htaccess'], { 'bce/.htaccess': 'A' }, { 'bce/.htaccess': 'B', 'bce_aprovacao/.htaccess': 'A' }).fora, []);
});
