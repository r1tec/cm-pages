#!/usr/bin/env node
// Controlador do executor de páginas no servidor (usuário `paginas`, que tem as chaves: `.env` do site, chave do GitHub
// e a porta do banco). A IA roda à parte (usuário `paginas-ia`, unidade cm-pages-ia.service) numa cópia descartável do
// site, sem chave nenhuma e sem o estado do pedido: só edita. Este script entrega a cópia e, depois que a IA termina,
// importa só o que cabe no pedido, confere, publica, faz commit e push e conclui. Nunca roda git, node nem python
// dentro da cópia da IA (a configuração dela rodaria com as chaves): compara pelo Git DESTE repositório.
//   node scripts/servidor/controlador.mjs entregar <id> <pasta de entrada>
//   node scripts/servidor/controlador.mjs finalizar <id> <cópia da IA> [código de saída da IA]
//   node scripts/servidor/controlador.mjs voltar <id>     (desfazer: sem a IA, desfaz o commit da troca, confere e publica)
//   node scripts/servidor/controlador.mjs publicar <id>   (publicar a prévia do app: sem a IA, aplica, monta, confere e publica)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, constants, existsSync, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONF, GUARDADA, OTIMIZADAS, PAGINAS_JSON, RAIZ, antes, api, base, cancelado, concluir, ehPagina, estadoDe, gitEm, guardar,
  linkAtivo, linksDe, mudaAInicial, mudaARaiz, noHead, otimizada, pastasAPublicar, publicar, textoVisivel } from '../pedidos-rai.mjs';

const MAX = 256 * 1024 * 1024;
const DECISOES = ['publicar', 'recusado', 'falhou', 'sem_login'];
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const git = (...a) => gitEm(RAIZ, ...a);
const log = (t) => console.log(`${new Date().toISOString()} ${t}`);

// ---------------------------------------------------------------- leitura da cópia da IA (nunca segue link)
// Cada pedaço do caminho tem de ser pasta de verdade; o último, arquivo comum. Link simbólico em qualquer ponto é
// 'especial' (um link para o .env publicaria a senha).
export function tipoNaCopia(copia, rel) {
  const partes = rel.split('/');
  let atual = copia;
  for (let i = 0; i < partes.length; i++) {
    atual = join(atual, partes[i]);
    let s;
    try { s = lstatSync(atual); } catch { return 'ausente'; }
    if (i < partes.length - 1) { if (!s.isDirectory()) return 'especial'; continue; }
    return s.isFile() ? 'arquivo' : s.isDirectory() ? 'pasta' : 'especial';
  }
  return 'ausente';
}
export function lerDaCopia(copia, rel, max = 64 * 1024 * 1024) {
  if (tipoNaCopia(copia, rel) !== 'arquivo') throw new Error(`${rel} não é arquivo comum na cópia da IA`);
  const fd = openSync(join(copia, rel), constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const s = fstatSync(fd);
    if (!s.isFile() || s.size > max) throw new Error(`${rel}: grande demais ou especial`);
    return readFileSync(fd);
  } finally { closeSync(fd); }
}

// O que a IA decidiu, em .build/resultado.json. Inválido = null; o erro nunca leva o conteúdo (que pode ser qualquer coisa).
export function lerResultado(copia, id) {
  try {
    if (JSON.parse(lerDaCopia(copia, '.build/pedido.json', 1024 * 1024).toString('utf8')).pedido_id !== id) return null;
    const r = JSON.parse(lerDaCopia(copia, '.build/resultado.json', 64 * 1024).toString('utf8'));
    if (!DECISOES.includes(r?.decisao) || typeof r.detalhe !== 'string' || !r.detalhe.trim()) return null;
    const limpo = (t, n) => String(t).replace(/\s+/g, ' ').trim().slice(0, n);
    return { decisao: r.decisao, detalhe: limpo(r.detalhe, 900), ...(typeof r.trecho === 'string' && r.trecho.trim() ? { trecho: limpo(r.trecho, 200) } : {}) };
  } catch { return null; }
}

// ---------------------------------------------------------------- o que mudou e o que pode entrar
// Diferença entre o HEAD deste repositório e a cópia, pelo Git daqui (índice temporário: o daqui não é tocado).
// Só o conteúdo conta: a cópia chega sem o bit de executável (o importar mantém o modo do arquivo daqui).
export function listarMudancas(copia, repo = RAIZ) {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-indice-'));
  const g = (...a) => execFileSync('git', ['--git-dir', join(repo, '.git'), '--work-tree', copia, '-c', 'core.fsmonitor=false', '-c', 'core.fileMode=false',
    '-c', 'core.untrackedCache=false', '-c', 'core.hooksPath=/dev/null', '-c', 'core.excludesFile=/dev/null', ...a],
  { cwd: repo, env: { ...process.env, GIT_INDEX_FILE: join(tmp, 'index') }, encoding: 'utf8', maxBuffer: MAX, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    g('read-tree', 'HEAD');
    return g('status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames', '--ignore-submodules=all')
      .split('\0').filter(Boolean).map((l) => ({ p: l.slice(3), apagado: l.slice(0, 2).includes('D') }));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

// Tipos de arquivo de página (cobrem tudo o que as páginas têm hoje). Código (.py, .pyc, .so, .sh…), arquivo oculto e
// arquivo sem extensão nunca vêm da IA: o executor roda Python na raiz do repositório, e uma pasta com __init__.pyc
// viraria código dele.
const PAGINA_EXT = new Set(['html', 'htm', 'css', 'js', 'json', 'webp', 'jpg', 'jpeg', 'png', 'gif', 'svg', 'avif', 'ico',
  'woff', 'woff2', 'ttf', 'otf', 'mp4', 'webm', 'pdf', 'md', 'txt']);
// Nomes que as páginas usam hoje (624 páginas conferidas em 14/12): caminho só com estes caracteres, pasta sem ponto,
// arquivo com um ponto só.
const CARACTERES_OK = /^[A-Za-z0-9@_./-]+$/;
const PASTA_OK = /^[A-Za-z0-9@_-]+$/;
const NOME_OK = /^[A-Za-z0-9@_-]+\.[A-Za-z0-9]+$/;
// No servidor a IA só muda páginas (e o paginas.json); código, regras, config e arquivos da raiz nunca vêm dela,
// em nenhum nível (é o que roda com as chaves ou orienta a próxima rodada). Devolve os motivos de recusa.
//   ignorados: caminhos que o Git DO EXECUTOR ignora (um .gitignore da cópia não pode reabrir __pycache__/, .env…);
//   proibidos: nomes de módulo do Python, recusados como pasta nova; existe: a pasta já existe no executor;
//   mesmoQue: o .htaccess é cópia exata do da _aprovacao ou da origem (promover, mover, trocar).
export function validarImportacao({ mudancas, tipoDe, ehPaginaDe, ignorados = new Set(), proibidos = new Set(), existe = () => true, mesmoQue = () => false }) {
  const fora = [];
  for (const { p, apagado } of mudancas) {
    const partes = p.split('/');
    const nome = partes.at(-1);
    // O nome segue até o FTP (lftp), que é protocolo de texto: quebra de linha ou outro caractere viraria comando lá.
    if (!CARACTERES_OK.test(p)) { fora.push(`${JSON.stringify(p)} (nome com caractere fora de letra sem acento, número, @, _, - e ponto)`); continue; }
    if (p.startsWith('/') || partes.some((s) => s === '' || s === '.' || s === '..' || s === '.git')) { fora.push(`${p} (caminho inválido)`); continue; }
    if (!apagado && tipoDe(p) !== 'arquivo') { fora.push(`${p} (link ou arquivo especial)`); continue; }
    if (p === PAGINAS_JSON) continue;
    if (partes.length < 2 || !ehPaginaDe(partes[0])) { fora.push(`${p} (código, regra ou configuração do site)`); continue; }
    if (GUARDADA.test(partes[0])) { fora.push(`${p} (versão guardada de uma troca: só o executor cria)`); continue; }
    if (/^\.git/.test(nome)) { fora.push(`${p} (regra do Git)`); continue; }
    if (apagado) continue;
    if (ignorados.has(p)) { fora.push(`${p} (caminho que o Git do executor ignora)`); continue; }
    if (!existe(partes[0]) && proibidos.has(partes[0])) { fora.push(`${p} (pasta nova com nome de módulo do Python)`); continue; }
    if (!partes.slice(0, -1).every((s) => PASTA_OK.test(s))) { fora.push(`${p} (pasta com ponto no nome)`); continue; }
    if (nome === '.htaccess') { if (!mesmoQue(p)) fora.push(`${p} (.htaccess novo ou mudado: o servidor do site executa; só pelo Mac)`); continue; }
    // Um ponto só: "x.php.html" rodaria como PHP numa hospedagem com AddHandler.
    if (!NOME_OK.test(nome) || !PAGINA_EXT.has(nome.split('.').pop().toLowerCase())) fora.push(`${p} (tipo de arquivo que não é de página, oculto ou com mais de um ponto)`);
  }
  return fora;
}
// Dos caminhos novos da cópia, os que o Git deste repositório ignoraria (rastreado nunca conta como ignorado).
export function ignoradosNoRepo(caminhos, repo = RAIZ) {
  if (!caminhos.length) return new Set();
  try {
    return new Set(execFileSync('git', ['-C', repo, '-c', 'core.excludesFile=/dev/null', 'check-ignore', '--stdin', '-z'],
      { input: caminhos.join('\0'), encoding: 'utf8', maxBuffer: MAX, stdio: ['pipe', 'pipe', 'pipe'] }).split('\0').filter(Boolean));
  } catch (x) { if (x.status === 1) return new Set(); throw x; }
}
// Nomes que o Python do executor importaria de uma pasta na raiz: a biblioteca padrão e os scripts .py da raiz.
function nomesDeModulo() {
  const nomes = new Set(execFileSync('python3', ['-I', '-c', 'import sys, pkgutil; n = getattr(sys, "stdlib_module_names", None) or {m.name for m in pkgutil.iter_modules()} | set(sys.builtin_module_names); print("\\n".join(n))'], { encoding: 'utf8' }).split('\n').filter(Boolean));
  for (const f of readdirSync(RAIZ)) if (f.endsWith('.py')) nomes.add(f.slice(0, -3));
  return nomes;
}
const ehPaginaDe = (topo) => ehPagina(topo, existsSync(join(RAIZ, topo)), existsSync(join(RAIZ, topo, 'index.html')));

// Copia para cá só arquivos comuns já validados; apagado na cópia é apagado aqui.
function importar(copia, mudancas) {
  for (const { p, apagado } of mudancas) {
    const destino = join(RAIZ, p);
    let atual = null;
    try { atual = lstatSync(destino); } catch {}
    if (apagado || atual?.isSymbolicLink()) rmSync(destino, { force: true });
    if (apagado) { tirarPastasVazias(dirname(destino)); continue; }
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, lerDaCopia(copia, p), { mode: 0o644 });
  }
}

// Pasta que ficou vazia sai (o Git não guarda pasta; vazia, deixaria de ser página e confundiria o próximo pedido).
function tirarPastasVazias(pasta) {
  for (let p = pasta; p.startsWith(`${RAIZ}/`); p = dirname(p)) {
    try { if (readdirSync(p).length) return; rmdirSync(p); } catch { return; }
  }
}

// A rodada começa com a árvore limpa (o executor.sh guarda a sobra antes): desfazer é voltar ao commit do começo da
// rodada (na troca, o commit da otimização sai junto se a conferência recusar).
function desfazer(ref = 'HEAD') {
  git('reset', '-q', '--hard', ref);
  git('clean', '-fdq');
}
// Leva ao commit os caminhos do pedido. Caminho que não está nem na árvore nem no índice (já apagado com `git rm`, ou que
// nunca existiu, como o .htaccess) fica de fora do `add`: a remoção já está no índice.
export function commit(caminhos, mensagem, repo = RAIZ) {
  const g = (...a) => gitEm(repo, ...a);
  const existe = (p) => existsSync(join(repo, p)) || g('ls-files', '--', p).trim() !== '';
  const lista = [...new Set(caminhos)].filter(existe);
  if (lista.length) g('add', '-A', '--', ...lista);
  try { g('diff', '--cached', '--quiet'); return false; } catch {}
  g('commit', '-q', '-m', mensagem);
  return true;
}
function subir() {
  try { git('push', '-q', 'origin', 'HEAD:main'); log('push feito'); }
  catch (x) { log(`push falhou (a próxima rodada sobe): ${String(x.stderr ?? x.message).trim().slice(0, 300)}`); }
}

// ---------------------------------------------------------------- conferência no ar
export function alvosNoAr(e, mudou, existe = (s) => existsSync(join(RAIZ, s, 'index.html'))) {
  const d = CONF.dominio;
  const raiz = base(e.pagina);
  if (e.tipo === 'arquivar') return [[`${d}/${e.pagina}/`, 404]];
  const pastas = pastasAPublicar(e, mudou, existe);
  const alvos = pastas.map((s) => [`${d}/${s}/`, 200]);
  // A central monta a página inicial: ela também precisa responder depois do envio.
  if (mudaAInicial(pastas, mudou)) alvos.push([`${d}/`, 200]);
  if (e.tipo === 'promover') alvos.push([`${d}/${raiz}_aprovacao/`, 404]);
  if (e.tipo === 'trocar') alvos.push([`${d}/${e.origem}/`, 404]);
  if (e.tipo === 'desfazer' && e.origem && !existe(e.origem)) alvos.push([`${d}/${e.origem}/`, 404]);
  if (e.tipo === 'mover' && !existe(e.origem)) alvos.push([`${d}/${e.origem}/`, 404]);
  return alvos;
}
const normal = (t) => textoVisivel(String(t)).replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').toLowerCase();
async function noAr(alvos, trecho) {
  let problemas = [];
  let semTrecho = Boolean(trecho);
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    if (tentativa) await new Promise((r) => setTimeout(r, 15000));
    problemas = [];
    for (const [url, esperado] of alvos) {
      try {
        const r = await fetch(`${url}?v=${Date.now()}`, { redirect: 'manual', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
        const corpo = r.status === 200 ? await r.text() : '';
        if (r.status !== esperado) problemas.push(`${url} respondeu ${r.status} (esperado ${esperado})`);
        if (trecho && esperado === 200 && url === alvos[0][0] && normal(corpo).includes(normal(trecho))) semTrecho = false;
      } catch (x) { problemas.push(`${url} não respondeu (${x.name})`); }
    }
    if (!problemas.length && !semTrecho) break;
  }
  return { problemas, semTrecho };
}

// ---------------------------------------------------------------- comandos
function lerEnv(nome) {
  if (process.env[nome]) return process.env[nome];
  const f = join(RAIZ, '.env');
  const linha = existsSync(f) ? readFileSync(f, 'utf8').split('\n').find((l) => l.startsWith(`${nome}=`)) : null;
  return linha?.slice(nome.length + 1).trim().replace(/^["']|["']$/g, '') || null;
}

// Prepara a entrada da IA: o pedido (sem a fotografia do repositório), o repositório inteiro num pacote do Git e, para
// medir desempenho, só a chave do PageSpeed. Na troca com otimização, o build "antes" sai aqui, antes de a IA mexer.
function entregar(id, dir) {
  const e = estadoDe(id);
  if (git('symbolic-ref', '--short', 'HEAD').trim() !== 'main') throw new Error('o executor não está na main');
  // painel*/desafiante*: sobra de uma rotina faria a IA rodar a rotina em vez do pedido.
  for (const f of readdirSync(dir)) if (/^(painel|desafiante)|^pedido\.json$|^repo\.bundle$|^psi\.env$/.test(f)) rmSync(join(dir, f), { force: true });
  if (e.tipo === 'trocar' && e.otimizar) antes(id);
  git('bundle', 'create', join(dir, 'repo.bundle'), 'main');
  const { antes: _fotografia, ...pedido } = e;
  writeFileSync(join(dir, 'pedido.json'), `${JSON.stringify(pedido, null, 2)}\n`, { mode: 0o640 });
  const psi = lerEnv('PSI_API_KEY');
  if (psi) writeFileSync(join(dir, 'psi.env'), `PSI_API_KEY="${psi}"\n`, { mode: 0o640 });
  log(`entrada pronta para ${id} (${e.tipo} ${e.pagina})`);
}

async function finalizar(id, copia, rcIa) {
  const e = estadoDe(id);
  const fechar = (estado, detalhe, url) => { concluir(id, estado, detalhe, url); log(`concluído ${estado}: ${detalhe}`); };
  if (cancelado(id)) { log(`pedido ${id} cancelado enquanto a IA trabalhava: nada importado`); return; }
  const r = lerResultado(copia, id);
  log(`resultado da IA: ${r ? `${r.decisao}: ${r.detalhe}` : 'nenhum'}`);
  if (!r) return fechar('falhou', `A IA do servidor parou antes de terminar este pedido (código ${rcIa}). Peça de novo.`);
  if (r.decisao === 'sem_login') return fechar('falhou', 'O executor de páginas do servidor está sem o login da IA. Avise o Raphael: ele roda bash scripts/servidor/ligar.sh no Mac.');
  if (r.decisao !== 'publicar') return fechar(r.decisao, r.detalhe);

  const inicio = git('rev-parse', 'HEAD').trim();
  const mudancas = listarMudancas(copia);
  log(`a IA mudou ${mudancas.length} arquivo(s): ${mudancas.slice(0, 20).map((m) => `${m.apagado ? '-' : ''}${m.p}`).join(' ')}`);
  const mesmoQue = (p) => {
    const [topo, ...resto] = p.split('/');
    const raiz = base(topo);
    const candidatos = [...(topo === raiz ? [`${raiz}_aprovacao`] : []), ...(e.origem ? [e.origem] : [])].map((t) => [t, ...resto].join('/'));
    const atual = lerDaCopia(copia, p).toString('utf8');
    return candidatos.some((c) => noHead('HEAD', c) === atual);
  };
  const fora = validarImportacao({ mudancas, tipoDe: (p) => tipoNaCopia(copia, p), ehPaginaDe,
    ignorados: ignoradosNoRepo(mudancas.filter((m) => !m.apagado).map((m) => m.p)), proibidos: nomesDeModulo(),
    existe: (t) => existsSync(join(RAIZ, t)), mesmoQue });
  if (fora.length) {
    return fechar('recusado', `No servidor a IA só muda a página e o paginas.json, e mexeu em ${fora.slice(0, 5).join('; ')}. Código e regras do site ficam com o Raphael.`);
  }
  const tocados = mudancas.map((m) => m.p);
  let fase = 'aplicar';
  try {
    if (e.tipo === 'trocar') {
      const daOrigem = (m) => m.p.startsWith(`${e.origem}/`);
      importar(copia, mudancas.filter(daOrigem));
      if (e.otimizar) {
        const o = otimizada(id);
        if (!o.ok) { desfazer(inicio); return fechar('falhou', `A otimização da versão nova quebrou o texto ou os links: ${o.quebras.slice(0, 3).join('; ')}`); }
        commit([e.origem, OTIMIZADAS], `Otimiza ${e.origem} para a troca de ${e.pagina} (pedido do Raí ${id.slice(0, 8)})`);
      }
      guardar(id);
      importar(copia, mudancas.filter((m) => !daOrigem(m)));
      git('rm', '-r', '-q', '--ignore-unmatch', '--', e.origem);
      tocados.push(e.ate, e.origem);
    } else importar(copia, mudancas);

    fase = 'enviar';
    let c;
    try { c = publicar(id); } catch (x) { log(`envio falhou, tento de novo: ${String(x.stderr ?? x.message).trim().slice(0, 300)}`); c = publicar(id); }
    if (!c.publicado) {
      if (c.fora.length) { desfazer(inicio); return fechar('recusado', `Pediu mexer em ${c.fora.slice(0, 5).join('; ')}, que não cabe neste pedido.`); }
      return fechar('aguardando_dono', `Precisa do Raphael: ${c.segura.slice(0, 5).join('; ')}`);
    }
    fase = 'enviado';
    const alvos = alvosNoAr(e, c.mudou);
    const { problemas, semTrecho } = await noAr(alvos, r.trecho);
    commit([...tocados, '.htaccess'], `${r.detalhe.slice(0, 120)} (pedido do Raí ${id.slice(0, 8)}: ${e.tipo} ${e.pagina})`);
    subir();
    if (problemas.length) return fechar('falhou', `Enviado, mas ${problemas.join('; ')}. Confira a página.`);
    const aviso = semTrecho ? ' (o texto novo ainda não aparece no ar; pode ser o cache, confira em alguns minutos)' : '';
    return fechar('publicado', `${r.detalhe}${aviso}`, e.tipo === 'arquivar' ? undefined : alvos[0][0]);
  } catch (x) {
    const msg = String(x.stderr ?? x.message).trim().replace(/\s+/g, ' ').slice(0, 300);
    log(`erro: ${msg}`);
    if (fase === 'aplicar') desfazer(inicio);
    const motivo = { aplicar: 'O executor não conseguiu aplicar a mudança', enviar: 'O envio falhou duas vezes',
      enviado: 'A página foi enviada, mas o registro no Git falhou (avise o Raphael)' }[fase];
    return fechar('falhou', `${motivo}: ${msg}`);
  }
}

// Aplica ao contrário, no índice e na árvore, o commit da troca: a página e a cópia guardada sempre; a origem só se
// ninguém a recriou depois (a prévia nova fica como está). Lido como bytes (texto fora de UTF-8 volta igual) e conferido
// byte a byte com o de antes da troca. { ok, tocados } ou { ok: false, conflito, erro }.
export function voltarArquivos(e, repo = RAIZ) {
  // Publicação da prévia: só a página (não há cópia guardada nem origem).
  const pastas = [e.pagina, e.ate, ...(e.origemFica ? [] : [e.origem])].filter(Boolean).map((p) => `${p}/`);
  const patch = execFileSync('git', ['show', '--binary', '--no-renames', '--format=', e.troca, '--', ...pastas, PAGINAS_JSON],
    { cwd: repo, maxBuffer: MAX, stdio: ['ignore', 'pipe', 'pipe'] });
  try { execFileSync('git', ['apply', '-R', '--index', '--whitespace=nowarn'], { cwd: repo, input: patch, maxBuffer: MAX, stdio: ['pipe', 'pipe', 'pipe'] }); }
  catch (x) { return { ok: false, conflito: true, erro: String(x.stderr ?? x.message).trim().slice(0, 300) }; }
  try { execFileSync('git', ['diff', '--cached', '--quiet', `${e.troca}^`, '--', ...pastas], { cwd: repo, stdio: 'ignore' }); }
  catch { return { ok: false, conflito: false, erro: 'o que voltou não é igual ao de antes da troca' }; }
  return { ok: true, tocados: gitEm(repo, 'diff', '--cached', '--name-only', '--no-renames', 'HEAD').split('\n').filter(Boolean) };
}

// Desfazer a última troca ("volta como estava"): nada a editar, então sem a IA. Aplica ao contrário o commit da troca
// (a antiga volta ao endereço oficial com o seo.json dela, a nova volta para a origem e a cópia guardada sai), e daí
// segue como os outros pedidos: conferência pelo nível de quem pediu, envio, conferência no ar, commit e push.
async function voltar(id) {
  const e = estadoDe(id);
  if (e.tipo !== 'desfazer' || !e.troca) throw new Error(`pedido ${id} não é de desfazer`);
  if (git('symbolic-ref', '--short', 'HEAD').trim() !== 'main') throw new Error('o executor não está na main');
  const fechar = (estado, detalhe, url) => { concluir(id, estado, detalhe, url); log(`concluído ${estado}: ${detalhe}`); };
  if (cancelado(id)) { log(`pedido ${id} cancelado antes de voltar: nada feito`); return; }
  // Árvore rastreada limpa (no servidor sempre; na reserva do Mac pode não estar): voltar ao início só desfaz o que
  // este pedido pôs no índice, sem o `clean` do repositório inteiro, que apagaria arquivo solto de outro trabalho.
  if (git('status', '--porcelain', '--untracked-files=no').trim()) {
    return fechar('falhou', 'O executor tem mudança sem commit no repositório e não volta a versão por cima dela. Avise o Raphael.');
  }
  const inicio = git('rev-parse', 'HEAD').trim();
  const aoInicio = () => git('reset', '-q', '--hard', inicio);
  let fase = 'aplicar';
  try {
    const v = voltarArquivos(e);
    if (!v.ok) {
      log(`desfazer ${e.troca.slice(0, 7)} não aplicou: ${v.erro}`);
      aoInicio();
      return v.conflito ? fechar('recusado', `A ${e.pagina} mudou depois da troca no mesmo ponto; não dá para voltar sozinho. Diga o que mudar na página.`)
        : fechar('falhou', `O executor não conseguiu voltar a versão igual à de antes: ${v.erro}. Avise o Raphael.`);
    }
    const { tocados } = v;
    log(`desfazer ${e.troca.slice(0, 7)}: ${tocados.length} arquivo(s) de volta`);
    fase = 'enviar';
    let c;
    try { c = publicar(id); } catch (x) { log(`envio falhou, tento de novo: ${String(x.stderr ?? x.message).trim().slice(0, 300)}`); c = publicar(id); }
    if (!c.publicado) {
      if (c.fora.length) { aoInicio(); return fechar('recusado', `Voltar a versão mexeria em ${c.fora.slice(0, 5).join('; ')}, que não cabe neste pedido.`); }
      return fechar('aguardando_dono', `Precisa do Raphael: ${c.segura.slice(0, 5).join('; ')}`);
    }
    fase = 'enviado';
    const alvos = alvosNoAr(e, c.mudou);
    const { problemas } = await noAr(alvos);
    const oQue = e.publicacao ? 'da publicação da prévia' : 'da troca';
    commit([...tocados, '.htaccess'], `Volta ${e.pagina} à versão de antes ${oQue} ${e.troca.slice(0, 7)} (pedido do Raí ${id.slice(0, 8)}: desfazer ${e.pagina})`);
    subir();
    apagarPrevia(e.pagina); // a página do ar mudou: a prévia que houver ficou velha
    if (problemas.length) return fechar('falhou', `Enviado, mas ${problemas.join('; ')}. Confira a página.`);
    const nova = e.publicacao ? '' : e.origemFica ? ` A prévia ${CONF.dominio}/${e.origem}/ continua como está.` : ` A versão nova voltou para ${CONF.dominio}/${e.origem}/.`;
    return fechar('publicado', `A ${e.pagina} voltou à versão de antes ${oQue}.${nova}`, alvos[0][0]);
  } catch (x) {
    const msg = String(x.stderr ?? x.message).trim().replace(/\s+/g, ' ').slice(0, 300);
    log(`erro: ${msg}`);
    if (fase === 'aplicar') aoInicio();
    const motivo = { aplicar: 'O executor não conseguiu voltar a versão', enviar: 'O envio falhou duas vezes',
      enviado: 'A página foi enviada, mas o registro no Git falhou (avise o Raphael)' }[fase];
    return fechar('falhou', `${motivo}: ${msg}`);
  }
}

// ---------------------------------------------------------------- publicar a prévia do app (sem a IA)
// A prévia é uma cópia da página do ar (guardada no Raiz1) com trechos "antes → depois" aplicados. Publicar aplica os
// MESMOS trechos na fonte, monta e só envia se a página do ar não mudou desde a cópia, todo link de compra novo é de
// funil e oferta ativos (regra de sempre, para qualquer nível) e o texto que a pessoa lê é exatamente o da versão que
// ela viu. Quem decide o conteúdo é quem clica Publicar (dono, 14/12: "se vc ficar dificultando a coisa, vc mais
// atrapalha do que ajuda"); o que deu errado volta com "Voltar como estava".
const BODY = /<body\b[^>]*>([\s\S]*)<\/body>/i;
// Mesma conta da edge (team-agent/previa.ts, marcaDe): o corpo com os espaços juntados.
// O Cloudflare embaralha o e-mail com uma chave nova a cada acesso: esse código sai antes da conta, senão a marca nunca
// bate. A edge do agente da equipe (raiz1 `team-agent/previa.ts`, `marcaDe`) faz a mesma conta ao copiar a página.
export const marcaDe = (html) => createHash('sha256').update((BODY.exec(html)?.[1] ?? html)
  .replace(/(\/cdn-cgi\/l\/email-protection)#[0-9a-f]+/gi, '$1')
  .replace(/(data-cfemail=")[0-9a-f]+"/gi, '$1"')
  .replace(/\s+/g, ' ').trim()).digest('hex');
const ocorrencias = (texto, trecho) => {
  let n = 0;
  for (let i = texto.indexOf(trecho); trecho && i >= 0; i = texto.indexOf(trecho, i + trecho.length)) n++;
  return n;
};
// Página empacotada (o HTML vive dentro de uma string do script, com aspas escapadas): o trecho também vale escapado.
const FORMAS = [(t) => t, (t) => JSON.stringify(t).slice(1, -1), (t) => t.replace(/"/g, '\\"')];
// Cada `antes` tem de aparecer uma vez só na fonte, numa forma só; o `depois` entra na mesma forma.
export function aplicarNaFonte(fonte, trechos) {
  let atual = fonte;
  for (let i = 0; i < trechos.length; i++) {
    const { antes, depois } = trechos[i];
    const achadas = FORMAS.map((f) => [f, ocorrencias(atual, f(antes))]).filter(([, n]) => n > 0);
    const distintas = new Set(achadas.map(([f]) => f(antes)));
    if (achadas.length === 0 || distintas.size !== 1 || achadas[0][1] !== 1) return { ok: false, indice: i };
    const [f] = achadas[0];
    const p = atual.indexOf(f(antes));
    atual = atual.slice(0, p) + f(depois) + atual.slice(p + f(antes).length);
  }
  return { ok: true, texto: atual };
}
function apagarPrevia(pagina) {
  try { log(`prévia apagada: ${api('draft_delete', { pagina }).apagados} arquivo(s)`); }
  catch (x) { log(`não apaguei a prévia de ${pagina} (fica velha; o Publicar dela recusa): ${String(x.message).slice(0, 200)}`); }
}
const diferenca = (a, b) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return `«${a.slice(Math.max(0, i - 40), i + 40)}» × «${b.slice(Math.max(0, i - 40), i + 40)}»`;
};
// O Cloudflare troca o e-mail do ar por "[email protected]": na comparação de texto, e-mail é e-mail dos dois lados.
export const semEmail = (t) => t.replace(/\[email(?:&#160;|&nbsp;|\u00a0| )protected\]/gi, '‹e-mail›').replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '‹e-mail›');
// Foto nova da prévia (mesma regra da edge, team-agent/previa.ts): nome = começo do SHA-256 do conteúdo, tipo pelos
// bytes, até 4 MB. Assim o arquivo publicado é exatamente o que a pessoa viu, e nada que roda entra como "foto".
const FOTO_NOME = /^foto-([0-9a-f]{12})\.(png|jpg|webp)$/;
export function fotoValida(f) {
  const m = typeof f?.nome === 'string' && typeof f?.base64 === 'string' ? FOTO_NOME.exec(f.nome) : null;
  if (!m) return null;
  const b = Buffer.from(f.base64, 'base64');
  if (!b.length || b.length > 4 * 1024 * 1024) return null;
  const tipo = b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG' ? 'png'
    : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg'
    : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;
  if (tipo !== m[2] || createHash('sha256').update(b).digest('hex').slice(0, 12) !== m[1]) return null;
  return b;
}

async function publicarPrevia(id) {
  const e = estadoDe(id);
  if (e.tipo !== 'publicar' || !Number.isInteger(e.versao)) throw new Error(`pedido ${id} não é de publicar a prévia`);
  if (git('symbolic-ref', '--short', 'HEAD').trim() !== 'main') throw new Error('o executor não está na main');
  const fechar = (estado, detalhe, url) => { concluir(id, estado, detalhe, url); log(`concluído ${estado}: ${detalhe}`); };
  if (cancelado(id)) { log(`pedido ${id} cancelado antes de publicar: nada feito`); return; }
  if (git('status', '--porcelain', '--untracked-files=no').trim()) {
    return fechar('falhou', 'O executor tem mudança sem commit no repositório e não publica por cima dela. Avise o Raphael.');
  }
  const pagina = e.pagina;
  const d = api('draft', { pagina, versao: e.versao });
  if (!d.ok) return fechar('recusado', `A prévia da ${pagina} (versão ${e.versao}) não existe mais: foi descartada ou já publicada. Abra a prévia de novo.`);
  const url = `${CONF.dominio}/${pagina}/`;
  const r = await fetch(`${url}?v=${Date.now()}`, { redirect: 'manual', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
  const doAr = r.status === 200 ? await r.text() : null;
  if (doAr === null) return fechar('falhou', `A ${pagina} não respondeu no site (${r.status}); nada foi publicado. Tente de novo.`);
  if (marcaDe(doAr) !== d.origem.marca) {
    return fechar('recusado', `A ${pagina} no ar mudou depois que a prévia foi copiada; publicar agora apagaria essa mudança. Descarte a prévia e peça o ajuste de novo.`);
  }
  // Só o index.html da página e as fotos novas dela mudam (conferido abaixo): voltar ao início é apagar as fotos
  // criadas aqui e o reset do arquivo rastreado.
  const inicio = git('rev-parse', 'HEAD').trim();
  const novas = [];
  const aoInicio = () => {
    for (const c of novas) if (existsSync(join(RAIZ, c))) unlinkSync(join(RAIZ, c));
    git('reset', '-q', '--hard', inicio);
  };
  let fase = 'aplicar';
  try {
    const arquivo = `${pagina}/index.html`;
    const a = aplicarNaFonte(readFileSync(join(RAIZ, arquivo), 'utf8'), d.trechos);
    if (!a.ok) return fechar('recusado', `O ajuste ${a.indice + 1} da prévia não está uma vez só na fonte da ${pagina}; esta página precisa do Raphael para publicar.`);
    for (const f of d.fotos ?? []) {
      const b = fotoValida(f);
      const caminho = `${pagina}/assets/${f?.nome}`;
      const ja = b && existsSync(join(RAIZ, caminho)) ? readFileSync(join(RAIZ, caminho)) : null;
      if (!b || (ja && !ja.equals(b))) { aoInicio(); return fechar('recusado', `Uma foto nova da prévia da ${pagina} não confere com a que foi anexada. Descarte a prévia e mande a foto de novo.`); }
      // Igual e fora do Git: sobra de um envio que falhou; entra como nova (e sai se esta tentativa voltar atrás).
      if (ja) { if (!git('ls-files', '--', caminho).trim()) novas.push(caminho); continue; }
      mkdirSync(join(RAIZ, pagina, 'assets'), { recursive: true });
      writeFileSync(join(RAIZ, caminho), b);
      novas.push(caminho);
    }
    writeFileSync(join(RAIZ, arquivo), a.texto);
    const mudou = git('status', '--porcelain', '--no-renames', '-uall').split('\n').filter(Boolean).map((l) => l.slice(3)).sort();
    if (mudou.join('\n') !== [arquivo, ...novas].sort().join('\n')) { aoInicio(); return fechar('falhou', `Publicar mudaria mais que a página (${mudou.slice(0, 5).join(', ')}). Avise o Raphael.`); }
    execFileSync('python3', ['preparar.py', pagina], { cwd: RAIZ, maxBuffer: MAX, stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 });
    const caminhoMontada = join(RAIZ, '.build', pagina, 'index.html');
    const montada = readFileSync(caminhoMontada, 'utf8');
    // Link de compra novo: funil e oferta ativos desta empresa, em qualquer nível. Página que perde todos não vai.
    const antes = linksDe(doAr);
    const depois = linksDe(montada);
    const ruins = depois.filter((l) => !antes.includes(l) && !linkAtivo(l));
    if (ruins.length || (antes.length && !depois.length)) {
      aoInicio();
      return fechar('recusado', ruins.length ? `Link de compra sem funil e oferta ativos da empresa: ${ruins.slice(0, 3).join(' ')}. Corrija o link na prévia.` : `A ${pagina} ficaria sem link de compra. Corrija na prévia.`);
    }
    // O que a pessoa lê na página montada é exatamente o da versão que ela viu.
    const lido = semEmail(textoVisivel(montada));
    const visto = semEmail(textoVisivel(d.html));
    if (lido !== visto) { aoInicio(); return fechar('recusado', `A página montada não ficou igual à prévia: ${diferenca(visto, lido)}. Peça ao Raphael.`); }
    // A central monta a página inicial: o raiz.py monta e confere a inicial ainda aqui, antes do envio. Se ele barrar
    // (sem título, catálogo ou CNPJ), o repositório volta ao início e nada fica sem commit travando o próximo pedido.
    if (mudaARaiz([pagina], [])) execFileSync('python3', ['raiz.py'], { cwd: RAIZ, maxBuffer: MAX, stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 });

    fase = 'enviar';
    let c;
    try { c = publicar(id); } catch (x) { log(`envio falhou, tento de novo: ${String(x.stderr ?? x.message).trim().slice(0, 300)}`); c = publicar(id); }
    if (!c.publicado) {
      aoInicio();
      return fechar('recusado', `A conferência do site barrou: ${[...c.fora, ...c.segura].slice(0, 5).join('; ')}.`);
    }
    fase = 'enviado';
    const alvos = alvosNoAr(e, c.mudou);
    const trecho = d.trechos.map((t) => textoVisivel(t.depois)).sort((x, y) => y.length - x.length)[0] || undefined;
    const { problemas, semTrecho } = await noAr(alvos, trecho);
    commit([arquivo, ...novas, '.htaccess'], `Publica a prévia (versão ${e.versao}) da ${pagina} (pedido do Raí ${id.slice(0, 8)}: publicar ${pagina})`);
    subir();
    apagarPrevia(pagina);
    if (problemas.length) return fechar('falhou', `Enviado, mas ${problemas.join('; ')}. Confira a página.`);
    const aviso = semTrecho ? ' (o texto novo ainda não aparece no ar; pode ser o cache, confira em alguns minutos)' : '';
    return fechar('publicado', `A prévia (versão ${e.versao}) da ${pagina} está no ar.${aviso}`, alvos[0][0]);
  } catch (x) {
    const msg = String(x.stderr ?? x.message).trim().replace(/\s+/g, ' ').slice(0, 300);
    log(`erro: ${msg}`);
    if (fase === 'aplicar') aoInicio();
    const motivo = { aplicar: 'O executor não conseguiu preparar a página', enviar: 'O envio falhou duas vezes',
      enviado: 'A página foi enviada, mas o registro no Git falhou (avise o Raphael)' }[fase];
    return fechar('falhou', `${motivo}: ${msg}`);
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const [cmd, id, arg, rc] = process.argv.slice(2);
  try {
    if (cmd === 'entregar' && id && arg) entregar(id, arg);
    else if (cmd === 'finalizar' && id && arg) await finalizar(id, arg, rc ?? '?');
    else if (cmd === 'voltar' && id) await voltar(id);
    else if (cmd === 'publicar' && id) await publicarPrevia(id);
    else { console.error('uso: entregar <id> <pasta de entrada> | finalizar <id> <cópia da IA> [código da IA] | voltar <id> | publicar <id>'); process.exit(64); }
  } catch (x) {
    console.error(`FALHOU ${cmd}: ${String(x.stderr ?? x.message).trim()}`);
    process.exit(1);
  }
}
