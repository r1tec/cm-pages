// node --test scripts/servidor/rotinas.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { aprovado, elegivel, igualNoAr, juntar, rodar as rodarDesign } from './design.mjs';
import { campeaParaNova, conferir, enfileirar, processar } from './desafiante.mjs';
import { brasilia, medicao, naHora, painelNaIa, pesosDe, rodar as rodarLider } from './lider.mjs';

const tmp = (n) => mkdtempSync(join(tmpdir(), n));

// ---------------------------------------------------------------- designer
const pr = (extra = {}) => ({ number: 7, state: 'open', draft: false, base: { ref: 'main' }, user: { login: 'doisnos' }, author_association: 'COLLABORATOR',
  head: { ref: 'design/fsa-x', sha: 'a'.repeat(40), repo: { full_name: 'r1tec/cm-pages' } }, ...extra });

test('só entra PR de design/* do próprio repositório, de colaborador que não é o dono', () => {
  assert.equal(elegivel(pr()), true);
  assert.equal(elegivel(pr({ user: { login: 'r1tec' } })), false);
  assert.equal(elegivel(pr({ author_association: 'NONE' })), false);
  assert.equal(elegivel(pr({ head: { ref: 'design/x', sha: 'a', repo: { full_name: 'alguem/cm-pages' } } })), false);
  assert.equal(elegivel(pr({ head: { ref: 'outra', sha: 'a', repo: { full_name: 'r1tec/cm-pages' } } })), false);
});

test('aprovação: a última posição do dono, no topo exato', () => {
  const rv = (state, commit_id = 'x', login = 'r1tec') => ({ state, commit_id, user: { login } });
  assert.equal(aprovado([rv('APPROVED'), rv('COMMENTED')], 'x'), true);
  assert.equal(aprovado([rv('APPROVED', 'velho')], 'x'), false);
  assert.equal(aprovado([rv('APPROVED'), rv('CHANGES_REQUESTED')], 'x'), false);
  assert.equal(aprovado([rv('APPROVED', 'x', 'doisnos')], 'x'), false);
});

// Repositório de verdade com origem local: aprovação junta o topo exato e envia; topo mudado não junta.
function cenario() {
  const dir = tmp('design-');
  const origem = join(dir, 'origem.git');
  const repo = join(dir, 'repo');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origem]);
  execFileSync('git', ['clone', '-q', origem, repo], { stdio: 'pipe' });
  const g = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: 'pipe' }).trim();
  g('config', 'user.email', 'paginas@raiz1.com.br'); g('config', 'user.name', 'exec'); g('symbolic-ref', 'HEAD', 'refs/heads/main');
  mkdirSync(join(repo, 'fsa'));
  writeFileSync(join(repo, 'fsa', 'index.html'), '<p>Texto antigo.</p> https://pay.contemmagia.com.br/c/fsa');
  g('add', '-A'); g('commit', '-qm', 'base'); g('push', '-q', 'origin', 'main');
  g('checkout', '-qb', 'design/fsa-x');
  writeFileSync(join(repo, 'fsa', 'index.html'), '<p>Texto novo.</p> https://pay.contemmagia.com.br/c/fsa');
  g('commit', '-qam', 'design'); const sha = g('rev-parse', 'HEAD');
  g('push', '-q', 'origin', `HEAD:refs/pull/7/head`); g('checkout', '-q', 'main'); g('branch', '-qD', 'design/fsa-x');
  return { dir, repo, g, sha };
}

function acesso(c, extra = {}) {
  const avisos = [];
  const publicados = [];
  let topo = c.sha;
  const main = () => readFileSync(join(c.repo, 'fsa', 'index.html'), 'utf8');
  let noAr = main();
  const a = {
    repo: c.repo, avisos, publicados,
    mudarTopo: (s) => { topo = s; },
    avisar: (t) => avisos.push(t),
    revisar: () => ({ ok: true, sha: topo, arvore: topo, slugs: ['fsa'], novas: [], url: 'https://github.com/r1tec/cm-pages/pull/7', titulo: 't',
      problemas: [], arquivos: ['fsa/index.html'], paginas: [{ slug: 'fsa', precos: [['R$10'], ['R$10']], compras: [['a'], ['a']] }] }),
    montar: main,
    baixar: async () => ({ status: 200, html: noAr }),
    textoDe: (rev) => (rev === 'origin/main' ? '<p>Texto antigo.</p>' : '<p>Texto novo.</p>'),
    publicar: (slugs) => { publicados.push(...slugs); noAr = main(); },
    github: async (p) => (p.startsWith('pulls?') ? [pr({ head: { ...pr().head, sha: topo } })]
      : p.includes('/reviews') ? (extra.reviews?.() ?? []) : pr({ head: { ...pr().head, sha: topo } })),
    ...extra,
  };
  return a;
}

test('revisa e avisa uma vez; aprovado no topo, junta, envia, publica e avisa', async () => {
  const c = cenario();
  try {
    let ok = false;
    const a = acesso(c, { reviews: () => (ok ? [{ state: 'APPROVED', commit_id: c.sha, user: { login: 'r1tec' } }] : []) });
    const estado = join(c.dir, 'design.json');
    await rodarDesign(a, estado);
    await rodarDesign(a, estado);
    assert.equal(a.avisos.length, 1);
    assert.match(a.avisos[0], /entrou: Texto novo/);
    assert.equal(a.publicados.length, 0);
    ok = true;
    await rodarDesign(a, estado);
    assert.deepEqual(a.publicados, ['fsa']);
    assert.match(a.avisos.at(-1), /PR #7 publicado/);
    assert.equal(c.g('rev-parse', 'origin/main'), c.g('rev-parse', 'HEAD'));
    assert.equal(c.g('rev-parse', 'HEAD^2'), c.sha);
    await rodarDesign(a, estado);
    assert.equal(a.publicados.length, 1);
  } finally { rmSync(c.dir, { recursive: true, force: true }); }
});

test('não junta: topo mudou depois da aprovação, ou o ar não bate com a main', async () => {
  const c = cenario();
  try {
    const antes = c.g('rev-parse', 'HEAD');
    const item = { sha: c.sha, slugs: ['fsa'], novas: [] };
    const a = acesso(c);
    a.mudarTopo('b'.repeat(40));
    assert.match(await juntar(7, item, a), /mudou depois/);
    const b = acesso(c, { baixar: async () => ({ status: 200, html: '<p>Editado direto no servidor.</p>' }) });
    assert.match(await juntar(7, item, b), /não bate/);
    assert.equal(c.g('rev-parse', 'HEAD'), antes);
  } finally { rmSync(c.dir, { recursive: true, force: true }); }
});

test('no ar × montada: e-mail escondido pelo Cloudflare não é diferença; link de compra é', () => {
  assert.equal(igualNoAr('<p>a@b.com</p>', '<p><a>[email&#160;protected]</a></p>'), true);
  assert.equal(igualNoAr('<a href="https://pay.contemmagia.com.br/c/a">x</a>', '<a href="https://pay.contemmagia.com.br/c/b">x</a>'), false);
});

// ---------------------------------------------------------------- IA líder
const ID = '11111111-1111-4111-8111-111111111111';
const dossie = () => ({ today: '2026-12-22', champion_key: 'aaaaaaaa', daily: undefined, decisions: [],
  pages: [{ key: 'aaaaaaaa', label: 'Original', path: '/gdp/', weight: 50 }, { key: 'bbbbbbbb', label: 'Página 2', path: '/gdp/2/', weight: 50 }],
  since_entry: { bbbbbbbb: { days: 11, visitors: 735, sales: 12 } } });
const gat = (action, rule, panel = false) => ({ challengers: { bbbbbbbb: { weight: 50, chance: 0.23, days: 11, lift_interval_80: [-0.4, 0.1], expected: { action, rule, panel } } } });

test('terça a partir das 08h de Brasília', () => {
  assert.equal(naHora(brasilia(new Date('2026-12-15T11:00:00Z'))), true);
  assert.equal(naHora(brasilia(new Date('2026-12-15T10:59:00Z'))), false);
  assert.equal(naHora(brasilia(new Date('2026-12-16T12:00:00Z'))), false);
});

test('pesos pelos degraus, com a campeã ficando com o que sobra', () => {
  const d = dossie();
  assert.deepEqual(pesosDe('lower', d, 'bbbbbbbb'), { aaaaaaaa: 65, bbbbbbbb: 35 });
  assert.deepEqual(pesosDe('retire', d, 'bbbbbbbb'), { aaaaaaaa: 100, bbbbbbbb: 0 });
  assert.deepEqual(pesosDe('promote', d, 'bbbbbbbb'), { aaaaaaaa: 20, bbbbbbbb: 80 });
  d.pages[0].weight = 90; d.pages[1].weight = 10;
  assert.deepEqual(pesosDe('raise', d, 'bbbbbbbb'), { aaaaaaaa: 80, bbbbbbbb: 20 });
  assert.equal(pesosDe('hold', d, 'bbbbbbbb'), null);
});

function lider(g, extra = {}) {
  const avisos = [], aplicados = [];
  return { avisos, aplicados,
    api: (op, corpo) => {
      if (op === 'tests_ai') return { tests: [{ id: ID, entry_host: 'contemmagia.com.br', entry_path: '/gdp/' }] };
      if (op === 'test_dossier') return { dossie: dossie(), gatilhos: g };
      aplicados.push(corpo);
      return extra.apply ?? { ok: true, id: 'x' };
    },
    paginas: async () => [{ key: 'aaaaaaaa', sha256: 'h1' }, { key: 'bbbbbbbb', sha256: 'h2' }],
    painel: () => ({ panel: ['numbers', 'copy', 'funnel'].map((angle) => ({ angle, model: 'm', action: 'hold', reasoning: 'r' })),
      judge: { model: 'm', action: 'hold', reasoning: 'r', reverse_if: 'se', next_date: '2026-12-29', prediction: {} } }),
    avisar: (t) => avisos.push(t),
  };
}
const terca = new Date('2026-12-22T12:00:00Z');

test('sem painel: aplica a ação da regra, resume uma vez e não decide de novo', async () => {
  const dir = tmp('lider-');
  try {
    const a = lider(gat('lower', 'chance_10_30'));
    await rodarLider(a, dir, terca);
    await rodarLider(a, dir, terca);
    assert.equal(a.aplicados.length, 1);
    assert.deepEqual(a.aplicados[0].weights, { aaaaaaaa: 65, bbbbbbbb: 35 });
    assert.equal(a.aplicados[0].decision.action, 'lower');
    assert.equal(a.aplicados[0].decision.prediction.check_at, '2026-12-29');
    assert.equal(a.avisos.length, 1);
    assert.match(a.avisos[0], /desce 50% → 35%/);
    assert.match(a.avisos[0], /Medição da IA/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('com painel: vai o painel, o juiz e o hash das páginas; recusa da porta aparece no resumo', async () => {
  const dir = tmp('lider-');
  try {
    const a = lider(gat(null, 'contradiction', true), { apply: { ok: false, motivo: 'o banco recusou' } });
    await rodarLider(a, dir, terca);
    const d = a.aplicados[0].decision;
    assert.equal(d.panel.length, 3);
    assert.equal(d.judge.weights, null);
    assert.deepEqual(d.copy, { aaaaaaaa: 'h1', bbbbbbbb: 'h2' });
    assert.match(a.avisos[0], /NADA mudou/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('painel na IA: grava os pedidos, lê as respostas, recusa ação inventada e limpa a entrada', () => {
  const dir = tmp('painel-');
  try {
    mkdirSync(join(dir, 'entrada')); mkdirSync(join(dir, 'trabalho', 'painel'), { recursive: true });
    const responder = (juiz) => () => {
      for (const a of ['numbers', 'copy', 'funnel']) writeFileSync(join(dir, 'trabalho', 'painel', `${a}.json`), '```json\n{"action":"hold","reasoning":"ok"}\n```');
      writeFileSync(join(dir, 'trabalho', 'painel', 'juiz.json'), juiz);
      writeFileSync(join(dir, 'trabalho', 'painel', 'test_id.json'), ID);
    };
    const bom = '{"action":"hold","reasoning":"r","reverse_if":"x","next_date":"2026-12-29"}';
    const limpo = () => null;
    assert.equal(painelNaIa(ID, { numbers: 'p' }, dir, responder(bom), limpo).judge.action, 'hold');
    assert.throws(() => painelNaIa(ID, { numbers: 'p' }, dir, responder(bom.replace('hold', 'apagar')), limpo), /fora da lista/);
    assert.throws(() => painelNaIa(ID, { numbers: 'p' }, dir, responder(bom), () => 'A IA tentou pôr o login dela'), /login/, 'sem "limpo" do root, a resposta da IA não é lida');
    assert.throws(() => readFileSync(join(dir, 'entrada', 'painel.json')), /ENOENT/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('medição: erro das chances e acerto do intervalo, só com previsão vencida', () => {
  assert.match(medicao([{ decisions: [] }]), /ainda não há/);
  const m = medicao([{ decisions: [{ before: { a: 80, b: 20 }, prediction: { p_challenger_wins: 0.25, lift_interval_80: [-0.5, 0] },
    outcome: { a: { rpv_cents: 100 }, b: { rpv_cents: 80 } } }] }]);
  assert.match(m, /1 previsões.*0,06.*1 de 1/);
});

// ---------------------------------------------------------------- página desafiante
const HTML = (blocos) => `<!doctype html><html><head><title>T</title><style>.p{color:red}</style></head><body>${blocos.join('')}<script src="a.js"></script></body></html>`;
const BLOCOS = ['<section><h1>Título</h1><p>Texto com <strong class="g">grifo</strong>.</p></section>', '<section><h2>Depoimento</h2><p>Gostei muito.</p></section>',
  '<section><p><s>De R$ 97</s> <b>R$ 47</b></p><a href="https://pay.contemmagia.com.br/c/gdp">Comprar</a></section>', '<section><p>Restam poucas vagas</p></section>'];
const MOVIDA = [BLOCOS[2], BLOCOS[0], BLOCOS[1], BLOCOS[3]];

function problemas(nova) {
  const dir = tmp('conf-');
  try {
    writeFileSync(join(dir, 'c.html'), HTML(BLOCOS));
    return conferir(join(dir, 'c.html'), nova).problemas.join(' | ');
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('desafiante: mudar a ordem passa; qualquer diferença recusa a página inteira', () => {
  assert.equal(problemas(HTML(MOVIDA)), '');
  // Um link solto dentro do bloco principal não transforma a página inteira num bloco só (página real, 15/12).
  const solta = (b) => ['<main><a class="volta" href="/">Voltar</a>', ...b, '</main>'];
  const dir = tmp('conf-');
  writeFileSync(join(dir, 'c.html'), HTML(solta(BLOCOS)));
  assert.deepEqual(conferir(join(dir, 'c.html'), HTML(solta([`<div class="abertura">${BLOCOS[2]}</div>`, BLOCOS[0], BLOCOS[1], BLOCOS[3]]))).problemas, []);
  rmSync(dir, { recursive: true, force: true });
  const troca = (a, b) => problemas(HTML(MOVIDA).replace(a, b));
  assert.match(troca('/c/gdp', '/c/outro'), /link/);
  assert.match(troca('R$ 47', 'R$ 37'), /preço/);
  assert.match(troca('De R$ 97', 'De R$ 197'), /preço/);
  assert.match(troca('<strong class="g">grifo</strong>', 'grifo'), /grifo/);
  assert.match(troca('Gostei muito.', 'Gostei muito. Recomendo!'), /texto/);
  assert.match(troca('<p>Restam poucas vagas</p>', ''), /escassez/);
  assert.match(troca('.p{color:red}', '.p::after{content:"só hoje"}'), /escreve texto/);
  assert.match(troca('.p{color:red}', '.p{display:none}'), /esconde/);
  assert.match(troca('<script src="a.js">', '<script src="b.js">'), /script|link/);
  assert.match(problemas(HTML(BLOCOS)), /nenhum bloco mudou/);
  assert.match(troca('<section><h1>', '<details><section><h1>'), /atributo/);
  assert.match(troca('<section><h1>', '<section id="x"><h1>'), /atributo/);
});

test('desafiante: monta, publica fora do Google, abre a tarefa; recusa não publica; uma pendente por teste', async () => {
  const c = cenario();
  try {
    mkdirSync(join(c.repo, 'gdp', '2'), { recursive: true });
    writeFileSync(join(c.repo, 'gdp', 'index.html'), HTML(BLOCOS));
    writeFileSync(join(c.repo, 'gdp', 'seo.json'), '{}');
    writeFileSync(join(c.repo, 'gdp', '2', 'index.html'), 'x');
    c.g('add', '-A'); c.g('commit', '-qm', 'gdp');
    const fila = join(c.dir, 'fila.json');
    const teste = { id: ID, entry_host: 'contemmagia.com.br' };
    const d = { champion_key: 'a', pages: [{ key: 'a', path: '/gdp/' }] };
    assert.equal(campeaParaNova({ dossie: d, decisao: { rule: 'no_challenger' } }), '/gdp/');
    assert.equal(campeaParaNova({ dossie: d, linha: 'já decidido nesta semana' }), null);
    assert.equal(campeaParaNova({ dossie: d, decisao: { rule: 'x', action: 'hold' }, gravado: true }), null);
    assert.equal(enfileirar(fila, { teste, dossie: d, campeaPath: '/gdp/', repo: c.repo }), true);
    assert.equal(enfileirar(fila, { teste, dossie: d, campeaPath: '/gdp/', repo: c.repo }), false);

    const publicadas = [], tarefas = [];
    let link = '/c/outro';
    const a = { repo: c.repo, conferir, avisar: () => {},
      ia: () => ({ html: HTML(MOVIDA).replace('/c/gdp', link), mudou: 'oferta no topo', porque: 'ver o preço cedo' }),
      baixar: async () => (publicadas.length ? { status: 200, html: readFileSync(join(c.repo, 'gdp/3/index.html'), 'utf8') } : { status: 404, html: '' }),
      publicar: (p) => publicadas.push(p),
      api: (op, corpo) => { tarefas.push([op, corpo]); return { ok: true }; } };
    assert.match((await processar(a, fila)).erro, /recusada.*link/);
    assert.deepEqual([publicadas, tarefas], [[], []]);
    link = '/c/gdp';
    const feito = await processar(a, fila);
    assert.equal(feito.fase, 'pronta', feito.erro);
    assert.deepEqual(publicadas, ['gdp/3']);
    assert.equal(tarefas[0][0], 'designer_task');
    assert.deepEqual(tarefas[0][1], { test_id: ID, path: '/gdp/3/', what_changed: 'oferta no topo', why: 'ver o preço cedo' });
    const pagina = readFileSync(join(c.repo, 'gdp/3/index.html'), 'utf8');
    assert.match(pagina, /noindex/);
    assert.throws(() => readFileSync(join(c.repo, 'gdp/3/seo.json')), /ENOENT/);
    assert.throws(() => readFileSync(join(c.repo, 'gdp/3/2/index.html')), /ENOENT/);
    assert.equal(await processar(a, fila), null);
  } finally { rmSync(c.dir, { recursive: true, force: true }); }
});
