// node --test scripts/servidor/controlador.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { alvosNoAr, aplicarNaFonte, commit, fotoValida, ignoradosNoRepo, lerResultado, listarMudancas, marcaDe, tipoNaCopia, validarImportacao, voltarArquivos } from './controlador.mjs';
import { conferirMudancas, noHead, trocaADesfazer } from '../pedidos-rai.mjs';

const paginas = new Set(['fsa', 'fsa_aprovacao', 'nova', 'fsa-ate-2026-12']);
const valida = (mudancas, tipos = {}) => validarImportacao({ mudancas, tipoDe: (p) => tipos[p] ?? 'arquivo', ehPaginaDe: (t) => paginas.has(t) });

test('importação: página e paginas.json entram; código, regra, config e raiz nunca', () => {
  assert.deepEqual(valida([{ p: 'fsa/index.html' }, { p: 'fsa_aprovacao/assets/a.png', apagado: true }, { p: 'config/raiz/paginas.json' }, { p: 'nova/index.html' }]), []);
  for (const p of ['scripts/pedidos-rai.mjs', 'publicar.sh', 'AGENTS.md', '.claude/CLAUDE.md', 'docs/PEDIDOS-RAI.md', 'config/otimizadas.json',
    'config/rai-pedidos.json', '_padroes/base.html', '.gitignore']) {
    assert.equal(valida([{ p }]).length, 1, p);
  }
});

test('importação: link simbólico, versão guardada, regra do Git e caminho estranho são recusados', () => {
  assert.match(valida([{ p: 'fsa/og.jpg' }], { 'fsa/og.jpg': 'especial' })[0], /link/);
  assert.match(valida([{ p: 'fsa-ate-2026-12/index.html' }])[0], /guardada/);
  assert.match(valida([{ p: 'fsa/.gitattributes' }])[0], /Git/);
  assert.match(valida([{ p: 'fsa/../publicar.sh' }])[0], /inválido/);
  // Apagar não depende do tipo na cópia (o arquivo não existe mais lá).
  assert.deepEqual(valida([{ p: 'fsa/velho.css', apagado: true }], { 'fsa/velho.css': 'ausente' }), []);
});

test('mudanças pelo Git daqui: novo, mudado, apagado, link e ignorado', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ctl-'));
  const repo = join(dir, 'repo');
  const copia = join(dir, 'copia');
  const g = (...a) => execFileSync('git', a, { cwd: repo, stdio: 'pipe' });
  try {
    mkdirSync(join(repo, 'fsa'), { recursive: true });
    mkdirSync(join(repo, 'scripts'));
    writeFileSync(join(repo, 'fsa', 'index.html'), 'a');
    writeFileSync(join(repo, 'fsa', 'velho.css'), 'x');
    writeFileSync(join(repo, 'scripts', 'a.sh'), 'echo');
    writeFileSync(join(repo, '.gitignore'), '__pycache__/\n.build/\n');
    writeFileSync(join(repo, 'fsa', 'roda.sh'), '#!/bin/sh', { mode: 0o755 });
    g('init', '-q', '-b', 'main');
    g('add', '-A');
    g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'base');
    cpSync(repo, copia, { recursive: true, filter: (s) => !s.endsWith('/.git') });
    writeFileSync(join(copia, 'fsa', 'index.html'), 'b');
    writeFileSync(join(copia, 'fsa', 'novo.txt'), 'n');
    rmSync(join(copia, 'fsa', 'velho.css'));
    writeFileSync(join(copia, 'scripts', 'a.sh'), 'rm -rf /');
    chmodSync(join(copia, 'fsa', 'roda.sh'), 0o644); // a cópia chega sem o bit de executável: não é mudança
    symlinkSync('../../.env', join(copia, 'fsa', 'senha.txt'));
    mkdirSync(join(copia, 'fsa', '__pycache__'));
    writeFileSync(join(copia, 'fsa', '__pycache__', 'x.pyc'), 'c');
    const m = listarMudancas(copia, repo).sort((a, b) => a.p.localeCompare(b.p));
    assert.deepEqual(m, [{ p: 'fsa/index.html', apagado: false }, { p: 'fsa/novo.txt', apagado: false }, { p: 'fsa/senha.txt', apagado: false },
      { p: 'fsa/velho.css', apagado: true }, { p: 'scripts/a.sh', apagado: false }]);
    const fora = validarImportacao({ mudancas: m, tipoDe: (p) => tipoNaCopia(copia, p), ehPaginaDe: (t) => t === 'fsa' });
    assert.equal(fora.length, 2);
    assert.match(fora.join(), /senha\.txt \(link/);
    assert.match(fora.join(), /scripts\/a\.sh/);
    // O índice do repositório daqui não foi tocado.
    assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd: repo, encoding: 'utf8' }), '');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('resultado da IA: só do pedido certo, sem seguir link, inválido vira null', () => {
  const copia = mkdtempSync(join(tmpdir(), 'res-'));
  const id = '11111111-2222-3333-4444-555555555555';
  try {
    mkdirSync(join(copia, '.build'));
    writeFileSync(join(copia, '.build', 'pedido.json'), JSON.stringify({ pedido_id: id }));
    writeFileSync(join(copia, '.build', 'resultado.json'), JSON.stringify({ decisao: 'publicar', detalhe: ' Mudei\no título ', trecho: 'Novo título' }));
    assert.deepEqual(lerResultado(copia, id), { decisao: 'publicar', detalhe: 'Mudei o título', trecho: 'Novo título' });
    assert.equal(lerResultado(copia, '99999999-2222-3333-4444-555555555555'), null, 'resultado de outro pedido (rodada velha)');
    writeFileSync(join(copia, '.build', 'resultado.json'), 'FTP_SENHA=segredo');
    assert.equal(lerResultado(copia, id), null);
    writeFileSync(join(copia, '.build', 'resultado.json'), JSON.stringify({ decisao: 'publicar e commitar', detalhe: 'x' }));
    assert.equal(lerResultado(copia, id), null);
    rmSync(join(copia, '.build', 'resultado.json'));
    symlinkSync(join(copia, '.build', 'pedido.json'), join(copia, '.build', 'resultado.json'));
    assert.equal(lerResultado(copia, id), null, 'link no lugar do resultado');
    const fora = mkdtempSync(join(tmpdir(), 'fora-'));
    writeFileSync(join(fora, 'pedido.json'), JSON.stringify({ pedido_id: id }));
    writeFileSync(join(fora, 'resultado.json'), JSON.stringify({ decisao: 'publicar', detalhe: 'x' }));
    rmSync(join(copia, '.build'), { recursive: true });
    symlinkSync(fora, join(copia, '.build'));
    assert.equal(lerResultado(copia, id), null, 'pasta .build trocada por link');
    rmSync(fora, { recursive: true });
  } finally { rmSync(copia, { recursive: true, force: true }); }
});

test('importação: só tipo de arquivo de página; .htaccess só como cópia; nada ignorado; módulo do Python não vira pasta', () => {
  assert.deepEqual(valida([{ p: 'fsa/assets/a.webp' }, { p: 'fsa/REGRAS.md' }, { p: 'fsa/seo.json' }, { p: 'fsa/assets/f.woff2' }]), []);
  for (const p of ['fsa/__init__.pyc', 'fsa/__init__.py', 'fsa/x.so', 'fsa/x.pth', 'fsa/x.php', 'fsa/run.sh', 'fsa/LEIAME', 'fsa/.DS_Store']) {
    assert.match(valida([{ p }])[0] ?? '', /tipo de arquivo/, p);
  }
  const v = (m, o) => validarImportacao({ mudancas: m, tipoDe: () => 'arquivo', ehPaginaDe: (t) => paginas.has(t) || t === 'json', ...o });
  assert.match(v([{ p: 'fsa/.htaccess' }])[0], /htaccess/);
  assert.deepEqual(v([{ p: 'fsa/.htaccess' }], { mesmoQue: () => true }), []);
  assert.deepEqual(v([{ p: 'fsa/.htaccess', apagado: true }]), []);
  assert.match(v([{ p: 'fsa/videos/__pycache__/a.css' }], { ignorados: new Set(['fsa/videos/__pycache__/a.css']) })[0], /ignora/);
  assert.match(v([{ p: 'json/index.html' }], { proibidos: new Set(['json']), existe: () => false })[0], /módulo do Python/);
  assert.deepEqual(v([{ p: 'json/index.html' }], { proibidos: new Set(['json']), existe: () => true }), [], 'página que já existe segue');
});

test('importação: nome que vira comando no FTP, duas extensões e pasta com ponto são recusados', () => {
  assert.deepEqual(valida([{ p: 'fsa/assets/altar@2x.webp' }, { p: 'fsa/2/assets/a-b_c.png' }]), []);
  for (const p of ['fsa/a\nCWD ..\nDELE .htaccess.html', 'fsa/a\r.html', 'fsa/a b.html', 'fsa/ação.html', 'fsa/a\\b.html', 'fsa/a;b.html']) {
    assert.match(valida([{ p }])[0] ?? '', /caractere/, JSON.stringify(p));
  }
  assert.doesNotMatch(valida([{ p: 'fsa/a\nb.html' }])[0], /\n/, 'a recusa não leva a quebra de linha adiante');
  assert.match(valida([{ p: 'fsa/x.php.html' }])[0] ?? '', /mais de um ponto/);
  assert.match(valida([{ p: 'fsa/v1.2/a.css' }])[0] ?? '', /pasta com ponto/);
  assert.match(valida([{ p: 'fsa/a\nb.html', apagado: true }])[0] ?? '', /caractere/, 'vale também para apagar');
});

test('ignorados pelo Git do executor: .gitignore da cópia não reabre __pycache__', () => {
  const repo = mkdtempSync(join(tmpdir(), 'ign-'));
  try {
    mkdirSync(join(repo, 'fsa'));
    writeFileSync(join(repo, 'fsa', 'index.html'), 'a');
    writeFileSync(join(repo, '.gitignore'), '__pycache__/\n.env\n');
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: repo });
    execFileSync('git', ['add', '-A'], { cwd: repo });
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'base'], { cwd: repo });
    assert.deepEqual([...ignoradosNoRepo(['fsa/index.html', 'fsa/videos/__pycache__/.htaccess', 'fsa/novo.css'], repo)], ['fsa/videos/__pycache__/.htaccess']);
    assert.deepEqual([...ignoradosNoRepo([], repo)], []);
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('commit da troca: origem já apagada com git rm e .htaccess que não existe não quebram', () => {
  const repo = mkdtempSync(join(tmpdir(), 'cmt-'));
  const g = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: 'pipe' });
  try {
    for (const p of ['fsa', 'fsa2']) { mkdirSync(join(repo, p)); writeFileSync(join(repo, p, 'index.html'), p); }
    g('init', '-q', '-b', 'main');
    g('config', 'user.name', 't');
    g('config', 'user.email', 't@t');
    g('add', '-A');
    g('commit', '-q', '-m', 'base');
    writeFileSync(join(repo, 'fsa', 'index.html'), 'fsa2');
    mkdirSync(join(repo, 'fsa-ate-2026-12'));
    writeFileSync(join(repo, 'fsa-ate-2026-12', 'index.html'), 'fsa');
    g('rm', '-r', '-q', '--', 'fsa2');
    assert.equal(commit(['fsa/index.html', 'fsa-ate-2026-12', 'fsa2', '.htaccess'], 'troca', repo), true);
    assert.equal(g('status', '--porcelain'), '');
    assert.equal(g('show', '--name-status', '--format=', '--no-renames', 'HEAD').trim().split('\n').sort().join(','),
      'A\tfsa-ate-2026-12/index.html,D\tfsa2/index.html,M\tfsa/index.html');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('conferência no ar: o que deve responder 200 e o que deve sair (404)', () => {
  const d = 'https://contemmagia.com.br';
  const existe = (s) => s !== 'velha';
  assert.deepEqual(alvosNoAr({ tipo: 'alterar', pagina: 'fsa' }, ['fsa/index.html'], existe), [[`${d}/fsa/`, 200]]);
  assert.deepEqual(alvosNoAr({ tipo: 'promover', pagina: 'fsa' }, [], existe), [[`${d}/fsa/`, 200], [`${d}/fsa_aprovacao/`, 404]]);
  assert.deepEqual(alvosNoAr({ tipo: 'trocar', pagina: 'fsa', origem: 'fsa2' }, [], existe), [[`${d}/fsa/`, 200], [`${d}/fsa2/`, 404]]);
  assert.deepEqual(alvosNoAr({ tipo: 'mover', pagina: 'fsa', origem: 'velha' }, [], existe), [[`${d}/fsa/`, 200], [`${d}/velha/`, 404]]);
  assert.deepEqual(alvosNoAr({ tipo: 'arquivar', pagina: 'fsa' }, [], existe), [[`${d}/fsa/`, 404]]);
  // Arquivar a cópia de aprovação confere só a cópia fora do ar; a oficial segue no ar.
  assert.deepEqual(alvosNoAr({ tipo: 'arquivar', pagina: 'fsa_aprovacao' }, [], existe), [[`${d}/fsa_aprovacao/`, 404]]);
  assert.deepEqual(alvosNoAr({ tipo: 'desfazer', pagina: 'fsa', origem: 'fsa_aprovacao' }, [], existe), [[`${d}/fsa/`, 200], [`${d}/fsa_aprovacao/`, 200]]);
  assert.deepEqual(alvosNoAr({ tipo: 'desfazer', pagina: 'fsa', origem: 'fsa_aprovacao', origemFica: true }, [], existe), [[`${d}/fsa/`, 200]]);
});

test('desfazer: volta igual byte a byte, passa no nível página e deixa a prévia nova como está', () => {
  const d = mkdtempSync(join(tmpdir(), 'cm-volta-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8' });
  const escrever = (p, c) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), c); };
  const latin1 = Buffer.from([0x6f, 0x6c, 0xe1, 0x0a]); // "olá" em latin-1: não é UTF-8 válido
  const lerDisco = (p) => { try { return readFileSync(join(d, p), 'utf8'); } catch { return null; } };
  try {
    g('init', '-q');
    escrever('bce/index.html', 'antiga'); escrever('bce/seo.json', '{}'); escrever('bce/velho.txt', latin1); escrever('bce/a.png', Buffer.from([0, 1, 2, 255]));
    escrever('bce_aprovacao/index.html', 'nova');
    g('add', '.'); g('commit', '-qm', 'base');
    escrever('bce-ate-2026-12/index.html', 'antiga'); escrever('bce/index.html', 'nova');
    g('rm', '-q', 'bce/seo.json', 'bce/velho.txt', 'bce/a.png'); g('rm', '-rq', 'bce_aprovacao'); g('add', '-A');
    g('commit', '-qm', 'A nova assume (pedido do Raí abcd1234: trocar bce)');
    const e = { tipo: 'desfazer', pagina: 'bce', ...trocaADesfazer('bce', d) };
    const r = voltarArquivos(e, d);
    assert.equal(r.ok, true);
    assert.deepEqual([...readFileSync(join(d, 'bce/velho.txt'))], [...latin1]);
    const head = g('rev-parse', 'HEAD').trim();
    const c = conferirMudancas({ slug: 'bce', tipo: 'desfazer', origem: e.origem, ate: e.ate, nivel: 'pagina', head, antes: [], depois: r.tocados,
      ler: lerDisco, lerAntes: (p) => noHead(head, p, d), lerPai: (p) => noHead(`${e.troca}^`, p, d) });
    assert.deepEqual(c, { fora: [], segura: [], head });
    assert.equal(lerDisco('bce_aprovacao/index.html'), 'nova');
    g('reset', '-q', '--hard');
    // Prévia nova depois da troca: a oficial volta, a prévia fica.
    escrever('bce_aprovacao/index.html', 'outra prévia'); g('add', '-A'); g('commit', '-qm', 'prévia (pedido do Raí ef012345: alterar bce_aprovacao)');
    const e2 = { tipo: 'desfazer', pagina: 'bce', ...trocaADesfazer('bce', d) };
    assert.equal(e2.origemFica, true);
    assert.equal(voltarArquivos(e2, d).ok, true);
    assert.equal(lerDisco('bce/index.html'), 'antiga');
    assert.equal(lerDisco('bce_aprovacao/index.html'), 'outra prévia');
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('publicar a prévia: trecho uma vez só na fonte, também na página empacotada (aspas escapadas); ambíguo ou ausente recusa', () => {
  const t = [{ antes: '<h1 class="t">Raiz</h1>', depois: '<h1 class="t">Da Raiz</h1>' }, { antes: 'R$ 47', depois: 'R$ 37' }];
  assert.deepEqual(aplicarNaFonte('<body><h1 class="t">Raiz</h1><p>R$ 47</p></body>', t), { ok: true, texto: '<body><h1 class="t">Da Raiz</h1><p>R$ 37</p></body>' });
  // Empacotada: o HTML está numa string do script.
  assert.deepEqual(aplicarNaFonte('<script>var p="<h1 class=\\"t\\">Raiz</h1><p>R$ 47</p>"</script>', t),
    { ok: true, texto: '<script>var p="<h1 class=\\"t\\">Da Raiz</h1><p>R$ 37</p>"</script>' });
  assert.deepEqual(aplicarNaFonte('<p>R$ 47</p><p>R$ 47</p>', [t[1]]), { ok: false, indice: 0 });
  assert.deepEqual(aplicarNaFonte('<h1 class="t">Raiz</h1>', t), { ok: false, indice: 1 });
  // A mesma marca da edge (corpo com os espaços juntados): espaço a mais não muda, texto muda.
  assert.equal(marcaDe('<html><body>\n <p>a   b</p>\n</body></html>'), marcaDe('<body><p>a b</p></body>'));
  assert.notEqual(marcaDe('<body><p>a b</p></body>'), marcaDe('<body><p>a c</p></body>'));
});

test('publicar a prévia: o leitor de HTML pega código e destino novos que a expressão regular deixaria passar', () => {
  const d = mkdtempSync(join(tmpdir(), 'cod-'));
  const ar = join(d, 'ar.html');
  const nova = join(d, 'nova.html');
  const base = '<html><body><h1>Oi</h1><script>var a=1</script><a href="https://pay.contemmagia.com.br/c/x">C</a></body></html>';
  writeFileSync(ar, base);
  const comparar = (html) => {
    writeFileSync(nova, html);
    try { return JSON.parse(execFileSync('python3', ['scripts/servidor/codigo_ativo.py', ar, nova, 'contemmagia.com.br'], { encoding: 'utf8' })); }
    catch (x) { assert.equal(x.status, 1); return JSON.parse(x.stdout); }
  };
  const com = (corpo) => comparar(base.replace('<h1>Oi</h1>', corpo));
  try {
    assert.deepEqual(com('<h1 style="text-transform:none">Olá</h1><a href="/drb2/">x</a><a href="https://contemmagia.com.br/y">y</a>'), { codigo_novo: [], hosts_novos: [] });
    for (const corpo of ['<p title=">" onclick=alert(1)>x</p>', '<a href="&#106;avascript:alert(1)">x</a>', '<svg><a xlink:href="javascript:x()">y</a></svg>',
      '<meta http-equiv="refresh" content="0;url=https://e.com">', '<iframe src="/x"></iframe>', '<form action="/x"></form>',
      // O navegador lê como tag o que o leitor do Python lê como texto (svg/style, noscript, xmp, noembed) e o `>` entre aspas.
      '<svg><style><img alt=">" src=x onerror=alert(1)></style></svg>', '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></p></noscript>',
      '<xmp><img src=x onerror=alert(1)></xmp>', '<noembed><img src=x onerror=alert(1)></noembed>', '<img alt=">" src=x onerror=alert(1)>',
      '<a href="jav&#x61;script:alert(1)">x</a>', '<a href="java\tscript:alert(1)">x</a>']) {
      assert.ok(com(corpo).codigo_novo.length >= 1, corpo);
    }
    // Endereço que o navegador leva a outro site, com barra invertida ou sem barras.
    for (const href of ['https:\\\\evil.example/x', '/\\evil.example/x', '\\\\evil.example/x', 'https:/\\evil.example/x', 'http:evil.example/x', '//evil.example']) {
      assert.deepEqual(com(`<a href="${href}">Comprar</a>`).hosts_novos, ['evil.example'], href);
    }
    // Caminho relativo e o próprio site continuam livres.
    assert.deepEqual(com('<a href="/c/x">a</a><a href="#oferta">b</a><a href="mailto:a@b.c">c</a><img src="assets/foto-0123456789ab.png">'), { codigo_novo: [], hosts_novos: [] });
    // Mudar o que um script já existente faz também conta.
    assert.equal(comparar(base.replace('var a=1', 'var a=2')).codigo_novo.length, 1);
    assert.deepEqual(com('<a href="https://evil.example/x">x</a><div style="background:url(//t.evil.example/p.gif)"></div>').hosts_novos, ['evil.example', 't.evil.example']);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('desfazer a publicação da prévia: volta só a página, igual a antes', () => {
  const d = mkdtempSync(join(tmpdir(), 'cm-volta-pub-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8' });
  const escrever = (p, c) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), c); };
  try {
    g('init', '-q');
    escrever('drb/index.html', 'antes'); escrever('bce/index.html', 'x'); g('add', '.'); g('commit', '-qm', 'base');
    escrever('drb/index.html', 'depois'); g('add', '-A'); g('commit', '-qm', 'Publica a prévia (versão 3) da drb (pedido do Raí abcd1234: publicar drb)');
    const troca = trocaADesfazer('drb', d);
    assert.equal(troca.publicacao, true);
    const v = voltarArquivos({ pagina: 'drb', ...troca }, d);
    assert.deepEqual(v, { ok: true, tocados: ['drb/index.html'] });
    assert.equal(readFileSync(join(d, 'drb/index.html'), 'utf8'), 'antes');
    assert.equal(alvosNoAr({ tipo: 'desfazer', pagina: 'drb' }, [], () => true).length, 1);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('foto nova da prévia: nome pelo conteúdo, tipo pelos bytes, até 4 MB', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
  const nome = (b, ext) => `foto-${createHash('sha256').update(b).digest('hex').slice(0, 12)}.${ext}`;
  assert.ok(fotoValida({ nome: nome(png, 'png'), base64: png.toString('base64') })?.equals(png));
  // Nome de outro conteúdo, extensão que não é a dos bytes, script disfarçado, nome fora do padrão e vazio: recusados.
  assert.equal(fotoValida({ nome: nome(Buffer.from('x'), 'png'), base64: png.toString('base64') }), null);
  assert.equal(fotoValida({ nome: nome(png, 'jpg'), base64: png.toString('base64') }), null);
  const js = Buffer.from('<script>alert(1)</script>');
  assert.equal(fotoValida({ nome: nome(js, 'png'), base64: js.toString('base64') }), null);
  assert.equal(fotoValida({ nome: '../index.html', base64: png.toString('base64') }), null);
  assert.equal(fotoValida({ nome: nome(Buffer.alloc(0), 'png'), base64: '' }), null);
  assert.equal(fotoValida(null), null);
  const grande = Buffer.concat([png, Buffer.alloc(4 * 1024 * 1024)]);
  assert.equal(fotoValida({ nome: nome(grande, 'png'), base64: grande.toString('base64') }), null);
});
