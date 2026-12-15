import { existsSync, readFileSync } from 'node:fs';
// node --test scripts/pedidos-rai.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { linksDe, compararBuilds, destinoOcupado, pastasAPublicar, rodadaDesde, comNoindex, conferirDestino, conferirMudancas, conferirTroca, ehPagina, GUARDADA, jaOtimizada, lerLinkCompra, noHead, shaDe, trocaADesfazer, FONTE_DA_INICIAL, mudaAInicial, mudaARaiz, PAGINAS_JSON } from './pedidos-rai.mjs';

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

const html = (...l) => l.map((x) => `<a href="https://pay.contemmagia.com.br/c/${x}">Comprar</a>`).join('');
const ativos = ['https://pay.contemmagia.com.br/c/bce', 'https://pay.contemmagia.com.br/c/novo'];
const compra = (depois, antigos, extra = {}) => conferirMudancas({ slug: 'bce', nivel: 'pagina', head: 'x', antes: [], depois: Object.keys(depois),
  ler: (p) => depois[p] ?? null, lerAntes: (p) => antigos[p] ?? null, ativo: (l) => ativos.includes(l), ...extra });

test('link de compra novo: ativo passa, o resto segura; sem link nenhum segura', () => {
  const antes = { 'bce/index.html': html('bce') };
  assert.deepEqual(compra({ 'bce/index.html': html('novo') }, antes).segura, []);
  assert.equal(compra({ 'bce/index.html': html('desligado') }, antes).segura.length, 1);
  assert.equal(compra({ 'bce/index.html': '<h1>sem compra</h1>' }, antes).segura.length, 1);
  assert.equal(compra({ 'bce/index.html': html('desligado') }, {}).segura.length, 1); // página nova
  assert.deepEqual(compra({ 'bce/index.html': `<h1>novo</h1>${html('x')}` }, { 'bce/index.html': html('x') }).segura, []);
  // Voltar ao ar não tem referência: link que já estava lá também é conferido.
  assert.equal(compra({ 'bce/index.html': html('x') }, { 'bce/index.html': html('x') }, { tipo: 'restaurar' }).segura.length, 1);
});

test('formato do link de compra', () => {
  const l = (u) => lerLinkCompra(u, 'pay.contemmagia.com.br');
  assert.deepEqual(l('https://pay.contemmagia.com.br/c/fsa?offer=alt&utm_source=a'), { slug: 'fsa', alternativa: true });
  for (const u of ['http://pay.contemmagia.com.br/c/fsa', 'https://pay.outro.com/c/fsa', 'https://pay.contemmagia.com.br/c/fsa/upsell',
    'https://pay.contemmagia.com.br/c/fsa?offer=zzz', 'https://pay.contemmagia.com.br/c/', 'https://pay.contemmagia.com.br@mal.com/c/fsa']) assert.equal(l(u), null, u);
});

test('rastreamento é livre para quem tem traffic.edit', () => {
  assert.deepEqual(compra({ 'bce/rastreamento.json': '{"a":1}' }, { 'bce/rastreamento.json': '{}' }), { fora: [], segura: [], head: 'x' });
});

test('mover: destino muda, origem só pode ser apagada', () => {
  const mover = { tipo: 'mover', origem: 'bce2' };
  assert.deepEqual(compra({ 'bce/index.html': html('bce'), 'bce2/index.html': null }, { 'bce/index.html': html('bce') }, mover).fora, []);
  assert.deepEqual(compra({ 'bce2/index.html': 'x', 'drb/index.html': null }, {}, mover).fora, ['bce2/index.html', 'drb/index.html']);
  assert.deepEqual(compra({ 'bce/.htaccess': 'A' }, { 'bce2/.htaccess': 'A' }, mover).fora, []);
});

test('arquivo maior que 1 MB no commit é lido; inexistente é null', () => {
  const d = mkdtempSync(join(tmpdir(), 'rai-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d });
  try {
    g('init', '-q'); writeFileSync(join(d, 'index.html'), 'a'.repeat(3_000_000)); g('add', '.'); g('commit', '-qm', 't');
    assert.equal(noHead('HEAD', 'index.html', d).length, 3_000_000);
    assert.equal(noHead('HEAD', 'nada.html', d), null);
    assert.throws(() => noHead('inexistente', 'index.html', d));
  } finally { rmSync(d, { recursive: true, force: true }); }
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

test('trocar: origem só sai, cópia guardada à parte, registro de otimização só das duas', () => {
  const troca = { tipo: 'trocar', origem: 'bce_aprovacao', ate: 'bce-ate-2026-12' };
  const antes = { 'bce/index.html': html('bce'), 'config/otimizadas.json': '{"drb":"1"}' };
  const depois = { 'bce/index.html': html('novo'), 'bce-ate-2026-12/index.html': html('bce'), 'config/otimizadas.json': '{"drb":"1","bce_aprovacao":"2"}', 'bce_aprovacao/index.html': null };
  assert.deepEqual(compra(depois, antes, troca), { fora: [], segura: [], head: 'x' });
  assert.equal(compra({ 'config/otimizadas.json': '{"drb":"9"}', 'drb-ate-2026-12/index.html': 'x' }, antes, troca).fora.length, 2);
  assert.equal(compra({ 'bce/index.html': html('desligado') }, antes, troca).segura.length, 1);
  // Origem fora do padrão _aprovacao (fsa2 → fsa): também só pode sair.
  const outra = { ...troca, origem: 'bce2' };
  assert.deepEqual(compra({ 'bce/index.html': html('novo'), 'bce2/index.html': null }, antes, outra).fora, []);
  assert.deepEqual(compra({ 'bce2/index.html': 'x' }, antes, outra).fora, ['bce2/index.html']);
});

test('trocar: antiga guardada exata (noindex, sem seo.json) e provisório fora do Git', () => {
  const antigo = '<html><head><title>a</title></head></html>';
  const ok = { origem: 'bce_aprovacao', ate: 'bce-ate-2026-12', antigos: { 'index.html': 'h', 'seo.json': 's', 'assets/a.webp': 'w' },
    guardados: { 'index.html': 'h2', 'assets/a.webp': 'w' }, indexAntigo: antigo, indexGuardado: comNoindex(antigo), origemExiste: false };
  assert.deepEqual(conferirTroca(ok), []);
  assert.equal(conferirTroca({ ...ok, guardados: {} }).length, 1);
  assert.equal(conferirTroca({ ...ok, origemExiste: true }).length, 1);
  assert.equal(conferirTroca({ ...ok, indexGuardado: antigo.replace('a</', 'b</') }).length, 1);
  assert.equal(conferirTroca({ ...ok, guardados: { 'index.html': 'h2' } }).length, 1); // faltou arquivo
  assert.equal(conferirTroca({ ...ok, guardados: { ...ok.guardados, 'x.php': 'p' } }).length, 1); // sobrou arquivo
});

test('otimização: registro vale só para o conteúdo registrado; build comparado por texto e links', () => {
  const reg = JSON.stringify({ a: shaDe('oi') });
  assert.equal(jaOtimizada(reg, 'a', 'oi'), true);
  assert.equal(jaOtimizada(reg, 'a', 'oi!'), false);
  assert.equal(jaOtimizada(null, 'a', 'oi'), false);
  assert.deepEqual(compararBuilds(`<style>a</style><p>Olá  mundo</p>${html('x')}`, `<p>Olá mundo</p> ${html('x')}<script>1</script>`), []);
  assert.equal(compararBuilds(`<p>Olá</p>${html('x')}`, `<p>Oi</p>${html('y')}`).length, 2);
});

test('guardada nunca vai ao ar: o publicar.sh recusa o nome', () => {
  assert.equal(GUARDADA.test('fsa-ate-2026-12'), true);
  assert.equal(GUARDADA.test('fsa-ate-2026-12-2'), true);
  assert.equal(GUARDADA.test('fsa'), false);
});

test('destino oficial: sem noindex, canonical e og:url do próprio endereço', () => {
  const pag = (extra, c = 'fsa', o = 'fsa') => `<head>${extra}<link rel="canonical" href="https://contemmagia.com.br/${c}/"><meta property="og:url" content="https://contemmagia.com.br/${o}/"></head>`;
  const ver = (html, seo = false) => conferirDestino('fsa', html, seo, 'https://contemmagia.com.br');
  assert.deepEqual(ver(pag('<meta name="robots" content="max-image-preview:large">')), []);
  assert.equal(ver(pag('<meta name="robots" content="noindex">')).length, 1);
  assert.equal(ver(pag("<meta content='noindex,nofollow' name='robots'>"), true).length, 1);
  assert.equal(ver(pag('', 'fsa', 'fsa2')).length, 1);
  assert.equal(ver('<head></head>').length, 2);
  assert.deepEqual(ver('<head></head>', true), []);
});

test('pedido na cópia de aprovação só muda a cópia, até no nível dono', () => {
  const conf = (slug, tipo, nivel, depois) => conferirMudancas({ slug, tipo, nivel, head: 'x', antes: [], depois, ler: () => null, lerAntes: () => null }).fora;
  const so = (p) => `${p} (pedido na bce_aprovacao só muda arquivos de bce_aprovacao/)`;
  assert.deepEqual(conf('bce_aprovacao', 'alterar', 'dono', ['bce/index.html', 'bce_aprovacao/index.html', 'config/raiz/paginas.json']), [so('bce/index.html'), so('config/raiz/paginas.json')]);
  assert.deepEqual(conf('bce_aprovacao', 'arquivar', 'dono', ['config/raiz/paginas.json']), [so('config/raiz/paginas.json')]);
  assert.deepEqual(conf('bce_aprovacao', 'alterar', 'pagina', ['bce/index.html']), [so('bce/index.html')]);
  assert.deepEqual(conf('bce_aprovacao', 'alterar', 'dono', ['bce_aprovacao/index.html']), []);
  assert.deepEqual(conf('bce', 'alterar', 'dono', ['bce/index.html', 'bce_aprovacao/index.html']), []);
});

test('envio: alterar publica a pasta mudada; pedido na _aprovacao nunca publica a principal', () => {
  const existe = () => true;
  assert.deepEqual(pastasAPublicar({ tipo: 'alterar', pagina: 'x_aprovacao' }, ['x_aprovacao/index.html'], existe), ['x_aprovacao']);
  assert.deepEqual(pastasAPublicar({ tipo: 'alterar', pagina: 'x' }, ['x/index.html'], existe), ['x']);
  assert.deepEqual(pastasAPublicar({ tipo: 'alterar', pagina: 'x' }, ['x_aprovacao/a.css', 'x/index.html'], existe), ['x', 'x_aprovacao']);
  assert.deepEqual(pastasAPublicar({ tipo: 'alterar', pagina: 'x_aprovacao' }, ['x_aprovacao/index.html'], (s) => s !== 'x'), ['x_aprovacao']);
  assert.deepEqual(pastasAPublicar({ tipo: 'alterar', pagina: 'x_aprovacao' }, ['x/index.html', 'x_aprovacao/index.html'], existe), ['x_aprovacao']);
  assert.deepEqual(pastasAPublicar({ tipo: 'restaurar', pagina: 'x' }, ['config/raiz/paginas.json'], existe), ['x']);
  assert.deepEqual(pastasAPublicar({ tipo: 'promover', pagina: 'x' }, ['x/index.html'], existe), ['x']);
});

test('rodada do servidor: pedido pego e não concluído volta como aberto; o de antes da rodada não conta', () => {
  const desde = Date.parse('2026-12-14T13:00:00Z');
  const estados = [
    { pedido_id: 'a', pego_em: '2026-12-14T12:59:59Z' }, // rodada anterior: não é desta
    { pedido_id: 'b', pego_em: '2026-12-14T13:00:05Z', concluido: 'publicado' },
    { pedido_id: 'c', pego_em: '2026-12-14T13:01:00Z' }, // a IA parou no meio
    { pedido_id: 'd' }, // estado antigo, sem pego_em
  ];
  assert.deepEqual(rodadaDesde(estados, desde), { pegos: ['b', 'c'], abertos: ['c'] });
  assert.deepEqual(rodadaDesde([], desde), { pegos: [], abertos: [] });
});

test('página nova só sobre endereço livre no site: pasta antiga ou do WordPress não é apagada pelo envio', () => {
  const repo = new Set(['fsa', 'bce_aprovacao']);
  const tem = (s) => repo.has(s);
  const site = { 'wp-admin': '410', 'wp-content': '406', antiga: '200', nova: '404', nova_aprovacao: '404', bce: '404', fora: null };
  const st = (s) => (s in site ? site[s] : '404');
  assert.equal(destinoOcupado(['fsa', 'fsa'], tem, () => { throw new Error('página do repo não se consulta'); }), null);
  assert.equal(destinoOcupado(['nova_aprovacao', 'nova'], tem, st), null);
  assert.equal(destinoOcupado(['bce_aprovacao', 'bce'], tem, st), null, 'promover para endereço livre segue');
  assert.match(destinoOcupado(['wp-admin', 'wp-admin'], tem, st, 'https://x'), /^https:\/\/x\/wp-admin\/ já responde no site \(410\)/);
  assert.match(destinoOcupado(['wp-content'], tem, st), /406/);
  assert.match(destinoOcupado(['antiga_aprovacao', 'antiga'], tem, st), /antiga\/ já responde/);
  assert.match(destinoOcupado(['fora'], tem, st), /não pôde ser conferido/);
});

test('desfazer: só volta, igual a antes da troca, a página, a origem e a cópia guardada', () => {
  const volta = { tipo: 'desfazer', origem: 'bce_aprovacao', ate: 'bce-ate-2026-12' };
  const pai = { 'bce/index.html': html('bce'), 'bce_aprovacao/index.html': html('novo'), 'bce/seo.json': '{"t":1}' };
  const lerPai = (p) => pai[p] ?? null;
  const antes = { 'bce/index.html': html('novo'), 'bce-ate-2026-12/index.html': html('bce') };
  const certo = { 'bce/index.html': html('bce'), 'bce/seo.json': '{"t":1}', 'bce_aprovacao/index.html': html('novo'), 'bce-ate-2026-12/index.html': null };
  assert.deepEqual(compra(certo, antes, { ...volta, lerPai }), { fora: [], segura: [], head: 'x' });
  // Conteúdo diferente do de antes da troca, ou fora das três pastas: fora.
  assert.deepEqual(compra({ 'bce/index.html': html('outro'), 'drb/index.html': 'x' }, antes, { ...volta, lerPai }).fora.map((f) => f.split(' ')[0]), ['bce/index.html', 'drb/index.html']);
  // A versão que volta com link de funil desligado segura (o dono confere).
  const desligado = { 'bce/index.html': html('desligado') };
  assert.equal(compra(desligado, antes, { ...volta, lerPai: (p) => desligado[p] ?? null }).segura.length, 1);
});

test('desfazer: acha a última troca, recusa o que mudou depois e volta igual (binário incluso)', () => {
  const d = mkdtempSync(join(tmpdir(), 'rai-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8' });
  const escrever = (p, c) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), c); };
  try {
    g('init', '-q');
    escrever('bce/index.html', 'antiga'); escrever('bce/seo.json', '{}'); escrever('bce/a.png', Buffer.from([0, 1, 2, 255]));
    escrever('bce_aprovacao/index.html', 'nova'); escrever('bce_aprovacao/b.png', Buffer.from([9, 0, 9]));
    g('add', '.'); g('commit', '-qm', 'base');
    assert.match(trocaADesfazer('bce', d).recusa, /não foi uma troca/);
    // A troca do executor: a nova assume, a antiga fica guardada, a origem sai.
    escrever('bce-ate-2026-12/index.html', 'antiga'); escrever('bce-ate-2026-12/a.png', Buffer.from([0, 1, 2, 255]));
    escrever('bce/index.html', 'nova'); g('rm', '-q', 'bce/seo.json', 'bce/a.png'); escrever('bce/b.png', Buffer.from([9, 0, 9]));
    g('rm', '-rq', 'bce_aprovacao'); g('add', '-A'); g('commit', '-qm', 'A nova assume (pedido do Raí abcd1234: trocar bce)');
    const troca = g('rev-parse', 'HEAD').trim();
    assert.deepEqual(trocaADesfazer('bce', d), { troca, origem: 'bce_aprovacao', ate: 'bce-ate-2026-12' });
    // Origem recriada depois (prévia nova): a oficial ainda volta, a prévia fica. Página mudada depois: não volta sozinho.
    escrever('bce_aprovacao/index.html', 'outra prévia'); g('add', '-A'); g('commit', '-qm', 'prévia nova (pedido do Raí ef012345: alterar bce_aprovacao)');
    assert.deepEqual(trocaADesfazer('bce', d), { troca, origem: 'bce_aprovacao', ate: 'bce-ate-2026-12', origemFica: true });
    escrever('bce/index.html', 'nova 2'); g('add', '-A'); g('commit', '-qm', 'título (pedido do Raí 99999999: alterar bce)');
    assert.match(trocaADesfazer('bce', d).recusa, /não foi uma troca/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('desfazer: a publicação da prévia é reconhecida; publicação que mexeu fora da página não volta sozinha', () => {
  const d = mkdtempSync(join(tmpdir(), 'rai-pub-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8' });
  const escrever = (p, c) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), c); };
  try {
    g('init', '-q');
    escrever('drb/index.html', 'antes'); escrever('bce/index.html', 'x'); g('add', '.'); g('commit', '-qm', 'base');
    escrever('drb/index.html', 'depois'); g('add', '-A'); g('commit', '-qm', 'Publica a prévia (versão 3) da drb (pedido do Raí abcd1234: publicar drb)');
    assert.deepEqual(trocaADesfazer('drb', d), { troca: g('rev-parse', 'HEAD').trim(), publicacao: true });
    escrever('drb/index.html', 'outra'); escrever('bce/index.html', 'y'); g('add', '-A'); g('commit', '-qm', 'Publica a prévia (versão 4) da drb (pedido do Raí ef012345: publicar drb)');
    assert.match(trocaADesfazer('drb', d).recusa, /mexeu fora da página/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('desfazer: publica a oficial e a origem que voltou', () => {
  const existe = (s) => ['bce', 'bce_aprovacao'].includes(s);
  assert.deepEqual(pastasAPublicar({ tipo: 'desfazer', pagina: 'bce', origem: 'bce_aprovacao' }, [], existe), ['bce', 'bce_aprovacao']);
});

test('link de compra: lido como o navegador lê (barra invertida, sem barras, // e maiúsculas)', () => {
  const de = (h) => linksDe(`<a href="${h}">C</a>`);
  assert.deepEqual(de('https://pay.contemmagia.com.br/c/drb?offer=alt&amp;utm_source=x'), ['https://pay.contemmagia.com.br/c/drb?offer=alt&utm_source=x']);
  for (const h of ['https:\\\\pay.contemmagia.com.br/c/x', '//pay.contemmagia.com.br/c/x', 'https:pay.contemmagia.com.br/c/x', 'HTTPS://pay.contemmagia.com.br/c/x', '\\\\pay.contemmagia.com.br/c/x']) {
    assert.deepEqual(de(h), ['https://pay.contemmagia.com.br/c/x'], h);
  }
  // Caminho com barra invertida vira o endereço sem caminho: nunca um link de oferta ativa.
  assert.deepEqual(de('https:\\\\pay.contemmagia.com.br\\c\\x'), ['https://pay.contemmagia.com.br']);
  assert.deepEqual(de('/drb/'), []);
});

test('página inicial: a central a monta, e publicar a central a atualiza', () => {
  // O raiz.py monta a página inicial a partir da FONTE_DA_INICIAL; se ele mudar de fonte, este teste avisa.
  const raiz = readFileSync(new URL('../raiz.py', import.meta.url), 'utf8');
  assert.ok(raiz.includes(`'preparar.py'), '${FONTE_DA_INICIAL}'`), 'raiz.py não monta mais a inicial da FONTE_DA_INICIAL');
  assert.equal(mudaAInicial(['central'], ['central/index.html']), true);
  assert.equal(mudaAInicial(['central_aprovacao'], ['central_aprovacao/index.html']), false);
  assert.equal(mudaAInicial(['fsa'], ['fsa/index.html']), false);
  assert.equal(mudaAInicial([], [PAGINAS_JSON]), true);
});

test('página sobre: a pasta é dela, e publicar a sobre renova a lista pelo raiz.py', () => {
  assert.ok(existsSync(new URL('../sobre/index.html', import.meta.url)), 'sobre/index.html sumiu');
  assert.equal(mudaARaiz(['sobre'], ['sobre/index.html']), true);
  assert.equal(mudaARaiz(['central'], []), true);
  assert.equal(mudaARaiz(['bce'], ['bce/index.html']), false);
  assert.equal(mudaAInicial(['sobre'], ['sobre/index.html']), false);
});
