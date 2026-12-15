#!/usr/bin/env node
// Aprovação das mudanças do designer (usuário `paginas`, chamado pelo executor.sh quando a fila de pedidos está vazia e
// ROTINA_DESIGN=1). Sem IA: o texto do PR e da página é dado, nunca instrução, e nada do PR roda antes da aprovação.
//   1. lê pela API pública os PRs abertos de branch `design/*` do próprio repositório, de colaborador que não é o dono;
//   2. a cada topo novo, scripts/revisar-pr.py --sem-previa e aviso ao dono (porta: owner_notify);
//   3. com a aprovação do r1tec no topo exato revisado: confere, junta na main, envia, publica só as páginas do PR,
//      confere no ar e avisa. Topo mudou = revisão nova.
//   node scripts/servidor/design.mjs                 roda uma vez
//   node scripts/servidor/design.mjs revisar <n>     só a revisão e o aviso do PR n (prova; não publica, não filtra autor)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONF, RAIZ, api, gitEm, linksDe, textoVisivel } from '../pedidos-rai.mjs';
import { commit, semEmail } from './controlador.mjs';

export const REPO = 'r1tec/cm-pages';
export const DONO = 'r1tec';
const MAX = 256 * 1024 * 1024;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const TENTATIVAS = 3;
const log = (t) => console.log(`${new Date().toISOString()} design: ${t}`);

// ---------------------------------------------------------------- regras puras
export const elegivel = (pr) => pr?.state === 'open' && !pr.draft && pr.base?.ref === 'main'
  && /^design\/[A-Za-z0-9._/-]+$/.test(pr.head?.ref ?? '') && pr.head?.repo?.full_name === REPO
  && pr.user?.login !== DONO && ['COLLABORATOR', 'MEMBER'].includes(pr.author_association);

// Vale só a última posição do dono (comentário não muda nada), dada no topo exato que foi revisado.
export function aprovado(reviews, sha) {
  const ultima = (reviews ?? []).filter((r) => r.user?.login === DONO && ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(r.state)).at(-1);
  return ultima?.state === 'APPROVED' && ultima.commit_id === sha;
}

const frases = (html) => textoVisivel(html).split(/(?<=[.!?])\s+/).map((f) => f.trim()).filter((f) => f.length > 2);
export function mudancaDeTexto(antes, depois, n = 3) {
  const a = new Set(frases(antes));
  const d = new Set(frases(depois));
  const corta = (f) => (f.length > 140 ? `${f.slice(0, 140)}…` : f);
  return { saiu: [...a].filter((f) => !d.has(f)).slice(0, n).map(corta), entrou: [...d].filter((f) => !a.has(f)).slice(0, n).map(corta) };
}

const antesDepois = ([a, d], nome) => (a.join(' ') === d.join(' ')
  ? `${nome}: sem mudança (${d.join(', ') || 'nenhum'})`
  : `${nome}: ${a.join(', ') || 'nenhum'} → ${d.join(', ') || 'nenhum'}`);
export function textoAviso(n, r, texto = {}) {
  const l = [r.ok ? `Designer: mudança para você aprovar (PR #${n})` : `Designer: PR #${n} não passou na conferência (volta para o designer)`,
    `«${r.titulo.slice(0, 120)}»`];
  for (const p of r.problemas.slice(0, 5)) l.push(`- ${p}`);
  for (const p of r.paginas) {
    l.push('', `Página ${p.slug}${r.novas.includes(p.slug) ? ' (nova)' : ''}`, antesDepois(p.precos, 'Preço'), antesDepois(p.compras, 'Link de compra'));
    const t = texto[p.slug];
    for (const f of t?.saiu ?? []) l.push(`saiu: ${f}`);
    for (const f of t?.entrou ?? []) l.push(`entrou: ${f}`);
  }
  l.push('', `${r.arquivos.length} arquivo(s): ${r.arquivos.slice(0, 6).join(', ')}${r.arquivos.length > 6 ? '…' : ''}`, r.url);
  if (r.ok) l.push('Para publicar: abra o link, Files changed → Review changes → Approve.');
  return l.join('\n').slice(0, 3000);
}

// ---------------------------------------------------------------- acesso real (injetável nos testes)
// Sem as chaves do site: é o que os filhos que só leem o PR ou montam a página da main recebem.
const envSemChave = () => ({ PATH: process.env.PATH, HOME: process.env.HOME, LANG: process.env.LANG ?? 'C.UTF-8' });
export async function github(caminho) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${caminho}`, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'cm-pages-executor' }, signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status} em ${caminho}`);
  return r.json();
}
// Código 2 = reprovado (o resumo sai igual); só o 1 é erro da ferramenta.
export function revisar(repo, n, extra = []) {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-design-'));
  let codigo = 0;
  try {
    const arq = join(tmp, 'resumo.json');
    try {
      execFileSync('python3', ['scripts/revisar-pr.py', String(n), '--sem-previa', '--resumo', arq, ...extra],
        { cwd: repo, env: envSemChave(), stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: MAX, timeout: 300000 });
    } catch (x) { codigo = x.status; if (codigo !== 2) throw new Error(`revisar-pr falhou: ${String(x.stderr ?? x.message).trim().slice(0, 300)}`); }
    // --so-escopo sai antes de gravar o resumo: vale o código de saída.
    return existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : { ok: codigo === 0 };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
const montar = (repo, slug) => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-montada-'));
  try {
    const saida = join(tmp, slug);
    execFileSync('python3', ['preparar.py', slug, '--saida', saida], { cwd: repo, env: envSemChave(), stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: MAX, timeout: 600000 });
    return readFileSync(join(saida, 'index.html'), 'utf8');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
};
async function baixar(slug) {
  const r = await fetch(`${CONF.dominio}/${slug}/?v=${Date.now()}`, { redirect: 'manual', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
  return { status: r.status, html: r.status === 200 ? await r.text() : '' };
}
// Mesma leitura dos dois lados: texto visível (e-mail escondido pelo Cloudflare é e-mail) e links de compra.
export const igualNoAr = (montada, doAr) => semEmail(textoVisivel(montada)) === semEmail(textoVisivel(doAr))
  && linksDe(montada).sort().join(' ') === linksDe(doAr).sort().join(' ');

export const acessoReal = (repo = RAIZ) => ({
  repo,
  github,
  avisar: (texto) => { const r = api('owner_notify', { text: texto }); if (!r.ok) throw new Error(`aviso não saiu: ${r.motivo ?? ''}`); },
  revisar: (n, extra) => revisar(repo, n, extra),
  montar: (slug) => montar(repo, slug),
  baixar,
  textoDe: (rev, slug) => { try { return gitEm(repo, 'show', `${rev}:${slug}/index.html`); } catch { return ''; } },
  publicar: (slugs, novas) => {
    const roda = (cmd, args) => execFileSync(cmd, args, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: MAX, timeout: 900000 });
    roda('./publicar.sh', slugs);
    if (novas.length) roda('python3', ['raiz.py', '--publicar']);
  },
});

// ---------------------------------------------------------------- um PR
const lerEstado = (arq) => { try { return JSON.parse(readFileSync(arq, 'utf8')); } catch { return {}; } };
const salvarEstado = (arq, e) => { mkdirSync(dirname(arq), { recursive: true }); writeFileSync(arq, `${JSON.stringify(e, null, 2)}\n`); };

export async function revisarEAvisar(n, a) {
  const r = a.revisar(n);
  const texto = {};
  for (const p of r.paginas) texto[p.slug] = mudancaDeTexto(a.textoDe('origin/main', p.slug), a.textoDe(r.arvore, p.slug));
  a.avisar(textoAviso(n, r, texto));
  return { sha: r.sha, ok: r.ok, slugs: r.slugs, novas: r.novas, url: r.url };
}

// Junta o topo aprovado na main e envia. Devolve o motivo de não ter juntado, ou null.
export async function juntar(n, item, a) {
  const g = (...x) => gitEm(a.repo, ...x);
  if (g('symbolic-ref', '--short', 'HEAD').trim() !== 'main') return 'o executor não está na main';
  if (g('status', '--porcelain').trim()) return 'o executor tem mudança sem commit';
  const r = a.revisar(n, ['--so-escopo', '--sha', item.sha]);
  if (r.ok === false) return 'a conferência de escopo reprovou';
  const pr = await a.github(`pulls/${n}`);
  if (!elegivel(pr) || pr.head.sha !== item.sha) return 'o PR mudou depois da aprovação';
  // Não passar por cima do que está no ar: o que a main monta hoje tem de ser o que o site mostra (página nova: 404).
  for (const slug of item.slugs) {
    const ar = await a.baixar(slug);
    if (item.novas.includes(slug)) { if (ar.status !== 404) return `o endereço /${slug}/ já responde no site (${ar.status})`; continue; }
    if (ar.status !== 200) return `/${slug}/ não respondeu no site (${ar.status})`;
    if (!igualNoAr(a.montar(slug), ar.html)) return `o /${slug}/ no ar não bate com a main (publicar apagaria o que está lá)`;
  }
  const antes = g('rev-parse', 'HEAD').trim();
  try {
    g('fetch', '--quiet', 'origin', `pull/${n}/head`);
    g('merge', '--no-ff', '-q', '-m', `Merge pull request #${n} (design aprovado pelo dono em ${item.sha.slice(0, 9)})`, item.sha);
    g('push', '-q', 'origin', 'HEAD:main');
  } catch (x) {
    try { g('merge', '--abort'); } catch {}
    g('reset', '-q', '--hard', antes);
    return `não consegui juntar na main: ${String(x.stderr ?? x.message).trim().slice(0, 200)}`;
  }
  return null;
}

// Envia as páginas já juntadas e confere. Falha: fica para a próxima rodada, sem reverter.
export async function publicarItem(n, item, a) {
  item.tentativas = (item.tentativas ?? 0) + 1;
  try {
    a.publicar(item.slugs, item.novas);
    for (const slug of item.slugs) {
      const ar = await a.baixar(slug);
      if (ar.status !== 200) throw new Error(`/${slug}/ respondeu ${ar.status}`);
      if (!igualNoAr(a.montar(slug), ar.html)) throw new Error(`/${slug}/ no ar ainda não mostra o aprovado (pode ser o cache)`);
    }
    if (existsSync(join(a.repo, '.git')) && commit(['.htaccess'], `.htaccess da publicação do PR #${n}`, a.repo)) gitEm(a.repo, 'push', '-q', 'origin', 'HEAD:main');
    item.publicado = true;
    a.avisar(`Designer: PR #${n} publicado.\n${item.slugs.map((s) => `${CONF.dominio}/${s}/`).join('\n')}`);
  } catch (x) {
    const msg = String(x.stderr ?? x.message).trim().replace(/\s+/g, ' ').slice(0, 300);
    log(`PR #${n}: publicação falhou (${item.tentativas}/${TENTATIVAS}): ${msg}`);
    if (item.tentativas >= TENTATIVAS) a.avisar(`Designer: PR #${n} foi juntado na main, mas não consegui publicar: ${msg}. Peça ao Claude no Mac.`);
  }
}

export async function rodar(a, arqEstado) {
  const estado = lerEstado(arqEstado);
  const guardar = () => salvarEstado(arqEstado, estado);
  // Juntado e ainda não publicado (o PR já fechou, então não aparece na lista).
  for (const [n, item] of Object.entries(estado)) {
    if (item.juntado && !item.publicado && (item.tentativas ?? 0) < TENTATIVAS) { await publicarItem(n, item, a); guardar(); }
  }
  const abertos = (await a.github('pulls?state=open&base=main&per_page=50')).filter(elegivel);
  for (const pr of abertos) {
    const n = pr.number;
    try {
      let item = estado[n];
      if (item?.sha !== pr.head.sha) {
        item = await revisarEAvisar(n, a);
        estado[n] = item;
        guardar();
        continue; // a aprovação é lida na próxima rodada, depois que o dono recebeu este resumo
      }
      if (!item.ok || item.juntado || !aprovado(await a.github(`pulls/${n}/reviews?per_page=100`), item.sha)) continue;
      const motivo = await juntar(n, item, a);
      if (motivo) {
        log(`PR #${n}: não juntei: ${motivo}`);
        if (item.motivo !== motivo) { a.avisar(`Designer: PR #${n} aprovado, mas não publiquei: ${motivo}.\n${item.url}`); item.motivo = motivo; guardar(); }
        continue;
      }
      item.juntado = true;
      guardar();
      await publicarItem(n, item, a);
      guardar();
    } catch (x) { log(`PR #${n}: ${String(x.stderr ?? x.message).trim().slice(0, 300)}`); }
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const [cmd, n] = process.argv.slice(2);
  try {
    if (cmd === 'revisar' && /^\d+$/.test(n ?? '')) log(JSON.stringify(await revisarEAvisar(Number(n), acessoReal())));
    else if (!cmd) await rodar(acessoReal(), join(homedir(), 'logs', 'rotinas', 'design.json'));
    else { console.error('uso: design.mjs [revisar <n>]'); process.exit(64); }
  } catch (x) {
    console.error(`FALHOU: ${String(x.stderr ?? x.message).trim()}`);
    process.exit(1);
  }
}
