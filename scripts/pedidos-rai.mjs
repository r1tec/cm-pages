#!/usr/bin/env node
// Pedidos de página do Raí: a equipe pede no Slack (Raí da produção, ação `pedir_pagina` da edge team-agent, que confere a
// permissão e grava o pedido na Auditoria); o laboratório (o servidor, usuário `paginas`; o Mac é a volta) executa. Quem pediu
// e o nível vêm sempre do banco, nunca do texto do pedido. O banco se alcança só pela porta `site-pages-executor`, com a
// chave da máquina (PAGINAS_EXECUTOR_KEY no .env), nunca com token pessoal. Uso:
//   node scripts/pedidos-rai.mjs pendentes        sai 0 se há pedido na fila (precheck da automação do Orca), 1 se não
//   node scripts/pedidos-rai.mjs pegar            reserva o mais antigo, reconfere quem pediu e imprime o pedido (JSON)
//   node scripts/pedidos-rai.mjs conferir <id>    o que mudou no repositório cabe no nível de quem pediu? (0 ok, 2 segura, 1 fora)
//   node scripts/pedidos-rai.mjs antes <id>       (trocar) prepara a versão nova ANTES de otimizar, para comparar
//   node scripts/pedidos-rai.mjs otimizada <id>   (trocar) compara depois de otimizar e registra em config/otimizadas.json
//   node scripts/pedidos-rai.mjs guardar <id>     (trocar) copia a página antiga para <pagina>-ate-AAAA-MM (fora do ar)
//   (desfazer: volta a última troca ou publicação da prévia da página, sem a IA: o controlador desfaz o commit, confere e publica)
//   (publicar: a prévia privada que a pessoa viu no app vai ao ar, sem a IA: controlador.mjs publicar <id>)
// Conteúdo novo num endereço do ar (publicar, trocar, mover) só com o clique em Publicar na prévia do app: o pedido vem
// com `via = painel`, que só a rota do app grava (docs/BRIEF-previa-livre-2026-12-14.md). promover não existe mais, e
// mudança em página que já está no site é pela prévia (o `alterar` daqui só cria página nova).
//   node scripts/pedidos-rai.mjs destino <slug>   o endereço que vira oficial está sem noindex e com canonical/og:url dele?
//   node scripts/pedidos-rai.mjs publicar <id>    confere e, só se passar, publica pelo publicar.sh
//   node scripts/pedidos-rai.mjs concluir <id> <publicado|recusado|falhou|aguardando_dono> "<detalhe>" [url]
// Nível "dono" (dono da plataforma): tudo. Nível "pagina" (traffic.edit na empresa): só a pasta da página (e a
// `_aprovacao` dela; no `mover` e no `trocar`, apagar a pasta de origem; no `trocar`, a cópia da antiga) e as entradas delas em config/raiz/paginas.json,
// rastreamento incluído. Link de compra novo só passa se for do checkout da empresa com funil e oferta ativos.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CONF = JSON.parse(readFileSync(join(RAIZ, 'config', 'rai-pedidos.json'), 'utf8'));
const EMPRESA = CONF.empresa;
const TIPOS = ['alterar', 'arquivar', 'promover', 'mover', 'trocar', 'restaurar', 'estrutura', 'desfazer', 'publicar'];
const DO_PAINEL = ['publicar', 'trocar', 'mover'];
// Saída grande: a página empacotada tem quase 3 MB e o padrão do Node (1 MB) estoura com ENOBUFS.
const MAX = 256 * 1024 * 1024;
const ESTADOS = ['publicado', 'recusado', 'falhou', 'aguardando_dono'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9][a-z0-9_-]{0,59}$/;
const ESTADO_DIR = join(RAIZ, '.build', 'pedidos-rai');
export const PAGINAS_JSON = 'config/raiz/paginas.json';
// A página inicial do site (o endereço sem nome) não tem pasta própria: o raiz.py a monta desta página.
// 15/12/2026, dono: "o benicio é admin, e deve conseguir editar qualquer coisa em qualquer pagina". Publicar a central
// atualiza a central e a página inicial, nessa ordem de conferência: primeiro o raiz.py monta e confere, depois envia.
export const FONTE_DA_INICIAL = 'central';
export const mudaAInicial = (pastas, mudou) => mudou.includes(PAGINAS_JSON) || pastas.includes(FONTE_DA_INICIAL);
// Páginas que o raiz.py também monta: a central (vira a inicial) e a sobre (ganha a lista de páginas). Publicar uma
// delas confere e reenvia a montagem do raiz.py; tirá-las do ar quebraria essa montagem.
export const MONTADAS_PELA_RAIZ = [FONTE_DA_INICIAL, 'sobre'];
export const mudaARaiz = (pastas, mudou) => mudaAInicial(pastas, mudou) || pastas.some((p) => MONTADAS_PELA_RAIZ.includes(p));
export const OTIMIZADAS = 'config/otimizadas.json';
// Versão antiga guardada por uma troca: fica no Git, nunca vai ao ar (o publicar.sh também recusa).
export const GUARDADA = /-ate-\d{4}-\d{2}(-\d+)?$/;
const NOINDEX = '<meta name="robots" content="noindex">\n';
// Como o navegador lê: `\` vale `/`, e `https:\\pay…`, `//pay…` e `https:pay…` também levam ao checkout.
const CHECKOUT_URL = /(?:https?:[\\/]*|[\\/]{2,})pay\.[^\s"'<>)\\]+/gi;
if (!UUID.test(EMPRESA)) throw new Error('config/rai-pedidos.json: empresa inválida');

// ---------------------------------------------------------------- banco (porta site-pages-executor, chave da máquina)
// A chave vem do ambiente ou do .env do repositório (fora do Git, modo 600). Vai ao curl pela entrada, nunca na linha de comando.
function chave() {
  if (process.env.PAGINAS_EXECUTOR_KEY) return process.env.PAGINAS_EXECUTOR_KEY;
  const f = join(RAIZ, '.env');
  const linha = existsSync(f) ? readFileSync(f, 'utf8').split('\n').find((l) => l.startsWith('PAGINAS_EXECUTOR_KEY=')) : null;
  const k = linha?.slice('PAGINAS_EXECUTOR_KEY='.length).trim().replace(/^["']|["']$/g, '');
  if (!k) throw new Error('falta PAGINAS_EXECUTOR_KEY no .env (chave da máquina do executor de páginas)');
  return k;
}
const PORTA = `https://${CONF.projeto}.supabase.co/functions/v1/site-pages-executor`;
const cfg = (v) => `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
export function api(op, corpo = {}) {
  const config = [`url = ${cfg(PORTA)}`, `header = ${cfg(`x-executor-key: ${chave()}`)}`, 'header = "content-type: application/json"',
    `data = ${cfg(JSON.stringify({ op, ...corpo }))}`, 'write-out = "\\n%{http_code}"'].join('\n');
  const out = execFileSync('curl', ['-sS', '--max-time', '60', '-K', '-'], { input: config, encoding: 'utf8', maxBuffer: MAX, stdio: ['pipe', 'pipe', 'pipe'] });
  const i = out.lastIndexOf('\n');
  const status = Number(out.slice(i + 1));
  let j;
  try { j = JSON.parse(out.slice(0, i)); } catch { throw new Error(`porta do executor respondeu ${status} sem JSON`); }
  if (status !== 200) throw new Error(`porta do executor (${op}) respondeu ${status}: ${j?.error ?? ''}`);
  return j;
}

// A linha da etapa copia quem pediu e a empresa da linha do pedido (na porta); só grava se o pedido existe nesta empresa.
// `em_execucao` só pega pedido ainda sem etapa nenhuma.
const etapa = (id, estado, dados) => api('stage', { pedido_id: id, estado, dados }).ok === true;

// ---------------------------------------------------------------- repositório
export const gitEm = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: MAX, stdio: ['ignore', 'pipe', 'pipe'] });
const git = (...a) => gitEm(RAIZ, ...a);
const mudados = () => git('status', '--porcelain', '--no-renames', '-uall', '-z').split('\0').filter(Boolean).map((l) => l.slice(3));
// Mudança alheia de antes do pedido: guardada com o conteúdo, para que mexer nela depois também conte.
// Pasta não versionada (ex.: outro repositório dentro deste) aparece inteira como "pasta/" e não se lê como arquivo.
const marca = (p) => {
  const f = join(RAIZ, p);
  if (!existsSync(f)) return 'apagado';
  if (statSync(f).isDirectory()) return 'pasta';
  return createHash('sha1').update(readFileSync(f)).digest('hex');
};
const fotografia = () => Object.fromEntries(mudados().map((p) => [p, marca(p)]));
// null só quando o arquivo não existe naquele commit; erro de leitura sobe (nunca vira "não é página").
export const noHead = (sha, p, cwd = RAIZ) => (gitEm(cwd, 'ls-tree', '--name-only', sha, '--', p).trim() ? gitEm(cwd, 'show', `${sha}:${p}`) : null);
export const base = (slug) => slug.replace(/_aprovacao$/, '');
// O que o envio publica. alterar e restaurar: a pasta que o pedido mudou, a principal ou a `_aprovacao` dela (pedido
// numa `_aprovacao` publica a `_aprovacao`, nunca a principal); sem pasta mudada, o endereço do pedido. Os outros tipos: a principal.
export function pastasAPublicar(e, mudou, existe = (s) => existsSync(join(RAIZ, s, 'index.html'))) {
  const raiz = base(e.pagina);
  // Desfazer: a antiga volta ao endereço oficial e a nova volta para onde estava antes da troca (a origem).
  if (e.tipo === 'desfazer') return [raiz, ...(e.origem && !e.origemFica && existe(e.origem) ? [e.origem] : [])];
  if (e.tipo !== 'alterar' && e.tipo !== 'restaurar') return [raiz];
  if (e.pagina !== raiz) return [e.pagina];
  const pastas = [raiz, `${raiz}_aprovacao`].filter((s) => mudou.some((p) => p.startsWith(`${s}/`)) && existe(s));
  return pastas.length ? pastas : [e.pagina];
}

function semPaginas(json, slugs) {
  const o = JSON.parse(json);
  for (const g of o.grupos ?? []) g.paginas = (g.paginas ?? []).filter((p) => !slugs.includes(p.slug));
  return JSON.stringify(o);
}

// Pasta que é página: já tem index.html no repositório, ou ainda não existe (página nova) e não é nome do sistema.
const SISTEMA = new Set(['scripts', 'config', 'docs', 'tests', 'link', 'node_modules']);
export const ehPagina = (raiz, existe, temIndex) => (existe ? temIndex : !SISTEMA.has(raiz) && !/^[_.]/.test(raiz));
const EXECUTAVEL = /(^|\/)\.ht|\.(php\d?|phtml|phar|cgi|pl|py|pyc|pyo|pyd|so|pth|sh|asp|aspx|jsp)$/i;
const paginaNoRepo = (raiz) => ehPagina(raiz, existsSync(join(RAIZ, raiz)), existsSync(join(RAIZ, raiz, 'index.html')));

export const linksDe = (t) => [...new Set(((t ?? '').match(CHECKOUT_URL) ?? [])
  .map((l) => l.replace(/^(?:(https?):[\\/]*|[\\/]{2,})/i, (_, esquema) => `${(esquema ?? 'https').toLowerCase()}://`))
  .map((l) => l.replace(/&amp;/g, '&').replace(/[.,;]+$/, '')))];

// Link de compra no formato do checkout da empresa: { slug, alternativa }; qualquer outra coisa é null.
export function lerLinkCompra(link, host = CONF.checkout) {
  let u;
  try { u = new URL(link); } catch { return null; }
  const m = u.pathname.match(/^\/c\/([a-z0-9][a-z0-9_-]*)\/?$/);
  if (u.protocol !== 'https:' || u.host !== host || u.username || u.password || !m) return null;
  let alternativa = false;
  for (const [k, v] of u.searchParams) {
    if (k === 'offer' && v === 'alt') alternativa = true;
    else if (!/^utm_[a-z]+$/.test(k)) return null;
  }
  return { slug: m[1], alternativa };
}

// A máquina confere no banco: funil ligado, desta empresa, com a oferta (principal ou alternativa) ativa.
export function linkAtivo(link) {
  const l = lerLinkCompra(link);
  if (!l) return false;
  return api('link_active', { slug: l.slug, alternativa: l.alternativa }).ok === true;
}

const semChaves = (json, chaves) => JSON.stringify(Object.entries(JSON.parse(json ?? '{}')).filter(([k]) => !chaves.includes(k)).sort());
export const comNoindex = (html) => (/<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => `${h}\n${NOINDEX}`) : NOINDEX + html);
export const shaDe = (t) => createHash('sha256').update(t).digest('hex');
// Otimização completa feita = o registro bate com o index.html atual. Mudou a página, otimiza de novo.
export const jaOtimizada = (registro, slug, index) => index !== null && JSON.parse(registro ?? '{}')[slug] === shaDe(index);

// Texto que a pessoa lê (sem script, estilo e marcação), para comparar o build antes e depois da otimização.
export const textoVisivel = (html) => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export function compararBuilds(antes, depois) {
  const quebras = [];
  const a = textoVisivel(antes);
  const d = textoVisivel(depois);
  if (a !== d) {
    let i = 0;
    while (i < a.length && a[i] === d[i]) i++;
    quebras.push(`texto visível mudou perto de "${a.slice(Math.max(0, i - 40), i + 40)}" → "${d.slice(Math.max(0, i - 40), i + 40)}"`);
  }
  if (linksDe(antes).sort().join(' ') !== linksDe(depois).sort().join(' ')) quebras.push(`links de compra mudaram: ${linksDe(antes).join(' ')} → ${linksDe(depois).join(' ')}`);
  return quebras;
}

// Troca: a antiga tem de estar guardada por inteiro e igual (só sem seo.json, que apagaria o noindex, e com o noindex
// no index.html), e o endereço provisório tem de ter saído. `antigos` e `guardados`: { arquivo: hash do conteúdo }.
export function conferirTroca({ origem, ate, antigos, guardados, indexAntigo, indexGuardado, origemExiste }) {
  const fora = [];
  if (origemExiste) fora.push(`${origem}/ ainda está no Git (git rm -r ${origem})`);
  if (!Object.keys(guardados).length) return [...fora, `falta guardar a versão antiga em ${ate}/ (guardar <id>)`];
  for (const f of new Set([...Object.keys(antigos), ...Object.keys(guardados)])) {
    if (f === 'seo.json' && !(f in guardados)) continue;
    const igual = f === 'index.html' ? indexGuardado === indexAntigo || indexGuardado === comNoindex(indexAntigo ?? '') : antigos[f] === guardados[f];
    if (!igual || !(f in guardados) || !(f in antigos)) fora.push(`${ate}/${f} não é a cópia exata da antiga`);
  }
  if ('seo.json' in guardados) fora.push(`${ate}/seo.json apagaria o noindex`);
  return fora;
}

// Endereço oficial depois de trocar, mover ou promover: visível no Google e apontando para ele mesmo. Com seo.json o
// build escreve canonical e og:url do próprio endereço (seo.py); sem ele valem os do index.html.
export function conferirDestino(slug, index, temSeo, dominio = CONF.dominio) {
  if (index === null) return [`${slug}/index.html não existe`];
  const url = `${dominio}/${slug}/`;
  // As barras são do HTML empacotado (aspas escapadas dentro do template).
  const tags = index.replace(/<!--[\s\S]*?-->/g, '').replace(/\\(["'])/g, '$1').match(/<(meta|link)\b[^>]*>/gi) ?? [];
  const attr = (t, a) => t.match(new RegExp(`\\s${a}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i'))?.slice(1).find((v) => v !== undefined);
  const fora = [];
  if (tags.some((t) => attr(t, 'name')?.toLowerCase() === 'robots' && /noindex|none/i.test(attr(t, 'content') ?? ''))) fora.push(`${slug}/index.html está com noindex (a página oficial sumiria do Google)`);
  if (temSeo) return fora;
  const canonical = tags.filter((t) => attr(t, 'rel')?.toLowerCase() === 'canonical').map((t) => attr(t, 'href'));
  const og = tags.filter((t) => attr(t, 'property')?.toLowerCase() === 'og:url').map((t) => attr(t, 'content'));
  for (const [nome, v] of [['canonical', canonical], ['og:url', og]]) {
    if (!v.length || v.some((x) => x !== url)) fora.push(`${slug}/index.html: ${nome} tem de ser ${url} (está ${v.join(', ') || 'sem'})`);
  }
  return fora;
}

export function conferirMudancas({ slug, tipo, origem, ate, nivel: n, head, antes, depois, ler, lerAntes, lerPai = () => null, pagina = true, ativo = () => false }) {
  const fora = [];
  const segura = [];
  const raiz = base(slug);
  const deOrigem = ['mover', 'trocar', 'desfazer'].includes(tipo) ? origem : null;
  if (n !== 'dono' && !pagina) return { fora: [`${raiz}/ não é pasta de página do site`], segura, head };
  const validos = new Map();
  const vale = (l) => { if (!validos.has(l)) validos.set(l, ativo(l)); return validos.get(l); };
  // Pedido na cópia de aprovação só muda a cópia, em qualquer nível (inclusive dono): a oficial só muda por trocar,
  // promover ou pedido na própria oficial ("direto no ar").
  const soNaCopia = slug !== raiz && ['alterar', 'restaurar', 'arquivar'].includes(tipo);
  for (const p of depois.filter((x) => !antes.includes(x))) {
    if (soNaCopia && !p.startsWith(`${slug}/`)) { fora.push(`${p} (pedido na ${slug} só muda arquivos de ${slug}/)`); continue; }
    if (n === 'dono') continue;
    // A cópia guardada se confere inteira em conferirTroca.
    if (tipo === 'trocar' && p.startsWith(`${ate}/`)) continue;
    if (tipo === 'trocar' && p === OTIMIZADAS) {
      const chaves = [raiz, origem];
      if (ler(p) === null || semChaves(lerAntes(p), chaves) !== semChaves(ler(p), chaves)) fora.push(`${p} (só a entrada de ${chaves.join(' e ')} pode mudar)`);
      continue;
    }
    const naPasta = p.startsWith(`${raiz}/`) || p.startsWith(`${raiz}_aprovacao/`);
    // Desfazer só devolve, igual, o que a troca mudou (lerPai: antes da troca): a página, a origem e a cópia guardada.
    if (tipo === 'desfazer' && p !== PAGINAS_JSON) {
      const daTroca = [raiz, origem, ate].some((s) => s && p.startsWith(`${s}/`));
      if (!daTroca || ler(p) !== lerPai(p)) { fora.push(`${p} (desfazer só volta o que a troca mudou, igual a antes dela)`); continue; }
      if (ler(p) === null) continue;
      if (/\.(html?|json|js)$/.test(p)) conferirLinks(p, ler(p), lerAntes(p.replace(`${origem}/`, `${raiz}/`)) ?? lerAntes(p));
      continue;
    }
    if (p === PAGINAS_JSON) {
      const a = lerAntes(p);
      const d = ler(p);
      const slugs = [raiz, ...(deOrigem ? [deOrigem] : [])];
      if (a === null || d === null || semPaginas(a, slugs) !== semPaginas(d, slugs)) fora.push(`${p} (só a entrada de ${slugs.join(' e ')} pode mudar)`);
      continue;
    }
    if (!naPasta) {
      // Mover: a origem só pode sair (apagar); mudar o conteúdo dela é outro pedido.
      if (!(deOrigem && p.startsWith(`${deOrigem}/`) && ler(p) === null)) fora.push(p);
      continue;
    }
    if (EXECUTAVEL.test(p)) {
      // Apagar é livre; criar ou mudar só se é a cópia exata da versão em aprovação (promoção) ou da origem (mover).
      const atual = ler(p);
      const copias = [p.replace(`${raiz}/`, `${raiz}_aprovacao/`), ...(deOrigem ? [p.replace(`${raiz}/`, `${deOrigem}/`)] : [])];
      if (atual !== null && atual !== lerAntes(p) && !copias.some((c) => atual === lerAntes(c))) fora.push(`${p} (arquivo que o servidor executa)`);
      continue;
    }
    if (/\.(html?|json|js)$/.test(p)) {
      const atual = ler(p);
      if (atual === null) continue;
      // Referência: a versão principal antes do pedido. Página voltando ao ar não tem referência: confere tudo.
      const principal = p.replace(`${raiz}_aprovacao/`, `${raiz}/`);
      conferirLinks(p, atual, tipo === 'restaurar' ? null : lerAntes(principal) ?? lerAntes(p));
    }
  }
  return { fora, segura, head };
  // Link de compra que não estava na referência só passa com funil e oferta ativos; página que perdeu todos segura.
  function conferirLinks(p, atual, referencia) {
    const ref = linksDe(referencia);
    const links = linksDe(atual);
    for (const l of links.filter((x) => !ref.includes(x))) {
      if (!vale(l)) segura.push(`${p}: link de compra sem funil e oferta ativos da empresa (${l})`);
    }
    if (ref.length && !links.length) segura.push(`${p}: a página ficou sem link de compra`);
  }
}

// Endereço que ainda não é página do repositório só vira página se estiver livre no site (404). O envio espelha a pasta
// com --delete: uma pasta que já existe lá fora do Git (WordPress da raiz, pasta antiga) seria apagada sem volta.
export function statusNoSite(slug, dominio = CONF.dominio) {
  try {
    return execFileSync('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '20', '-A', 'Mozilla/5.0 (cm-pages)',
      `${dominio}/${slug}/?v=${Date.now()}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch { return null; }
}
export function destinoOcupado(slugs, temPagina, status, dominio = CONF.dominio) {
  for (const s of [...new Set(slugs)].filter((x) => !temPagina(x))) {
    const st = status(s);
    if (st !== '404') return `${dominio}/${s}/ ${st && st !== '000' ? `já responde no site (${st})` : 'não pôde ser conferido no site'} e não é página do repositório; publicar ali apagaria o que existe lá. Só pelo Mac, com o Raphael.`;
  }
  return null;
}

// Desfazer: a última mudança da página tem de ser a troca do executor (commit "… (pedido do Raí <id>: trocar <slug>)"),
// que só mexe na página, na cópia guardada que ela criou (<slug>-ate-…), na origem que ela apagou e no paginas.json; e a
// guardada não mudou depois. Origem recriada depois (uma prévia nova da página): a oficial volta e a prévia fica como
// está (origemFica). Devolve { troca, origem, ate, origemFica? } ou { recusa }.
export function trocaADesfazer(slug, repo = RAIZ) {
  const g = (...a) => gitEm(repo, ...a);
  const ultima = g('log', '-n', '1', '--format=%H%x09%s', '--', `${slug}/`).trim();
  if (!ultima) return { recusa: `${slug} não tem histórico no site` };
  const [troca, assunto] = ultima.split('\t');
  // Publicação da prévia (botão Publicar): o commit só mexe na pasta da página; volta ela inteira ao de antes.
  if (assunto.endsWith(`: publicar ${slug})`)) {
    const fora = g('show', '--name-only', '--no-renames', '--format=', troca).split('\n').filter((p) => p && !p.startsWith(`${slug}/`));
    if (fora.length) return { recusa: `a publicação ${troca.slice(0, 7)} da ${slug} mexeu fora da página; peça ao Raphael` };
    return { troca, publicacao: true };
  }
  if (!assunto.endsWith(`: trocar ${slug})`)) return { recusa: `a última mudança da ${slug} não foi uma troca de versão nem a publicação da prévia (foi: «${assunto.slice(0, 120)}»); diga o que mudar na página` };
  const mudou = g('show', '--name-status', '--no-renames', '--format=', troca).split('\n').filter(Boolean)
    .map((l) => { const [st, p] = l.split('\t'); return { st, p, topo: p.split('/')[0] }; });
  const ates = [...new Set(mudou.filter((m) => m.topo !== slug && GUARDADA.test(m.topo)).map((m) => m.topo))];
  const origens = [...new Set(mudou.filter((m) => m.p !== PAGINAS_JSON && m.topo !== slug && !GUARDADA.test(m.topo)).map((m) => m.topo))];
  const [ate] = ates;
  const [origem] = origens;
  if (ates.length !== 1 || !ate.startsWith(`${slug}-ate-`) || origens.length !== 1 || !SLUG.test(origem)
    || mudou.some((m) => (m.topo === ate && m.st !== 'A') || (m.topo === origem && m.st !== 'D'))) {
    return { recusa: `a troca ${troca.slice(0, 7)} da ${slug} não tem o formato que o executor sabe voltar; peça ao Raphael` };
  }
  const depois = (p) => g('log', '-n', '1', '--format=%H', `${troca}..HEAD`, '--', `${p}/`).trim() !== '';
  if (depois(ate)) return { recusa: `a cópia guardada (${ate}) mudou depois da troca; não dá para voltar sozinho, peça ao Raphael` };
  return { troca, origem, ate, ...(depois(origem) ? { origemFica: true } : {}) };
}

// ---------------------------------------------------------------- comandos
function pegar() {
  for (;;) {
    // O nível de quem pediu vem da porta, decidido no banco pela linha do pedido.
    const r = api('next');
    if (r.vazio) return { vazio: true };
    const d = r.entity_data ?? {};
    const id = r.pedido_id;
    const slug = String(d.pagina ?? '');
    const n = r.nivel;
    const temPagina = (s) => SLUG.test(s) && existsSync(join(RAIZ, s, 'index.html'));
    const volta = d.tipo === 'desfazer' && SLUG.test(slug) && !GUARDADA.test(slug) && temPagina(slug) ? trocaADesfazer(slug) : null;
    const origem = d.tipo === 'mover' ? String(d.origem ?? '') : d.tipo === 'trocar' ? String(d.origem || `${slug}_aprovacao`) : volta?.origem;
    let recusa = null;
    if (!SLUG.test(slug)) recusa = 'slug inválida';
    else if (base(slug) === 'index') recusa = `a página inicial do site é montada da página ${FONTE_DA_INICIAL}: peça a mudança na ${FONTE_DA_INICIAL}; ao publicar, a página inicial muda junto`;
    else if ((d.tipo === 'arquivar' && MONTADAS_PELA_RAIZ.includes(slug)) || (d.tipo === 'mover' && MONTADAS_PELA_RAIZ.includes(origem))) recusa = `a ${d.tipo === 'mover' ? origem : slug} é montada pelo site junto com a página inicial e a lista de páginas: tirá-la do ar ou movê-la quebraria essa montagem. Mude o conteúdo dela pela prévia; trocar essa montagem é estrutura do site`;
    else if (!TIPOS.includes(d.tipo)) recusa = `tipo de pedido desconhecido: ${String(d.tipo).slice(0, 40)}`;
    else if (GUARDADA.test(slug) || GUARDADA.test(origem ?? '')) recusa = 'versão guardada de uma troca não vai ao ar nem é editada';
    else if (d.tipo === 'promover') recusa = 'publicar uma prévia é só pelo botão Publicar dela, no app (a pessoa confere e clica)';
    else if (DO_PAINEL.includes(d.tipo) && r.via !== 'painel') recusa = 'conteúdo novo no endereço oficial só vai ao ar pelo clique em Publicar na prévia do app';
    else if (d.tipo === 'publicar' && (slug.endsWith('_aprovacao') || !temPagina(slug) || !Number.isInteger(d.versao) || d.versao < 2)) recusa = `publicar precisa da página oficial (${slug}) no site e da versão da prévia`;
    else if (d.tipo === 'alterar' && (temPagina(slug) || temPagina(base(slug)))) recusa = `a ${base(slug)} já está no site: mudança nela é pela prévia do app (o Raí ajusta a prévia, a pessoa clica Publicar)`;
    else if (d.tipo === 'mover' && (origem === slug || !temPagina(origem))) recusa = 'mover precisa de uma página de origem existente, diferente do destino';
    else if (d.tipo === 'trocar' && (slug.endsWith('_aprovacao') || origem === slug || !temPagina(slug) || !temPagina(origem))) recusa = `trocar precisa do endereço oficial (${slug}) e da versão nova (${origem}) já existentes e diferentes`;
    else if (d.tipo === 'desfazer' && !volta) recusa = `desfazer precisa da página oficial (${slug}) no site`;
    else if (volta?.recusa) recusa = volta.recusa;
    else if (!n) recusa = 'quem pediu não tem mais permissão de tráfego nesta empresa';
    else if (d.tipo === 'estrutura' && n !== 'dono') recusa = 'estrutura do site é só com o dono';
    else if (n !== 'dono' && !paginaNoRepo(base(slug))) recusa = `${base(slug)} não é página do site (pasta do sistema)`;
    else if (n !== 'dono' && d.tipo === 'trocar' && !paginaNoRepo(origem)) recusa = `${origem} não é página do site (pasta do sistema)`;
    else if (['arquivar', 'restaurar'].includes(d.tipo) && !temPagina(base(slug))) recusa = `${base(slug)} não é página do repositório (arquivar e voltar ao ar só valem para página que está nele)`;
    else if (['alterar', 'promover', 'mover'].includes(d.tipo)) recusa = destinoOcupado([slug, base(slug)], temPagina, statusNoSite);
    // A origem que volta é publicada espelhada (apaga o que não está na pasta): o endereço tem de estar livre no site.
    else if (d.tipo === 'desfazer' && volta.origem && !volta.origemFica) recusa = destinoOcupado([volta.origem], temPagina, statusNoSite);
    if (recusa) { etapa(id, 'recusado', { detalhe: recusa }); continue; }
    // Fotografia antes de reservar: se ela falhar, o pedido continua na fila em vez de ficar preso "em execução".
    const estado = { pedido_id: id, tipo: d.tipo, pagina: slug, origem, pedido: d.pedido, nivel: n, quem: r.user_email, pedido_em: r.created_at, pego_em: new Date().toISOString(),
      head: git('rev-parse', 'HEAD').trim(), antes: fotografia(), dominio: CONF.dominio };
    if (d.tipo === 'trocar') {
      const mes = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()).slice(0, 7);
      let ate = `${slug}-ate-${mes}`;
      for (let i = 2; existsSync(join(RAIZ, ate)); i++) ate = `${slug}-ate-${mes}-${i}`;
      const index = ler(`${origem}/index.html`);
      const feita = jaOtimizada(ler(OTIMIZADAS), origem, index);
      Object.assign(estado, { ate, otimizar: !feita, ...(feita ? { otimizada: shaDe(index) } : {}) });
    }
    if (volta) Object.assign(estado, { troca: volta.troca, ate: volta.ate, ...(volta.origemFica ? { origemFica: true } : {}), ...(volta.publicacao ? { publicacao: true } : {}) });
    if (d.tipo === 'publicar') estado.versao = d.versao;
    if (!etapa(id, 'em_execucao', { nivel: n })) continue; // outra execução já pegou
    mkdirSync(ESTADO_DIR, { recursive: true });
    writeFileSync(join(ESTADO_DIR, `${id}.json`), JSON.stringify(estado, null, 2));
    return estado;
  }
}

export const estadoDe = (id) => {
  const f = join(ESTADO_DIR, `${id}.json`);
  if (!UUID.test(id) || !existsSync(f)) throw new Error(`pedido ${id} não foi pego nesta máquina (só o pegar abre um pedido)`);
  return JSON.parse(readFileSync(f, 'utf8'));
};
export const gravarEstado = (e) => writeFileSync(join(ESTADO_DIR, `${e.pedido_id}.json`), JSON.stringify(e, null, 2));

// Rodada do executor do servidor: pedidos pegos desde `desde` (ms) e, deles, os que ninguém concluiu (a IA estourou o
// tempo, perdeu a cota ou parou antes do `concluir`). O executor devolve esses como falhou, para não ficarem
// "em execução" para sempre.
export function rodadaDesde(estados, desde) {
  const pegos = estados.filter((e) => Date.parse(e.pego_em ?? '') >= desde);
  return { pegos: pegos.map((e) => e.pedido_id), abertos: pegos.filter((e) => !e.concluido).map((e) => e.pedido_id) };
}
const estadosLocais = () => (existsSync(ESTADO_DIR) ? readdirSync(ESTADO_DIR) : [])
  .filter((f) => /^[0-9a-f-]{36}\.json$/.test(f))
  .map((f) => { try { return JSON.parse(readFileSync(join(ESTADO_DIR, f), 'utf8')); } catch { return null; } })
  .filter(Boolean);
const rodar = (cmd, args) => execFileSync(cmd, args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: MAX, stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 });

const daTroca = (id) => {
  const e = estadoDe(id);
  if (e.tipo !== 'trocar') throw new Error(`pedido ${id} não é de troca`);
  return e;
};
const preparar = (e, fase, extra = []) => {
  const saida = join(ESTADO_DIR, `${e.pedido_id}-${fase}`);
  try { rodar('python3', ['preparar.py', e.origem, '--saida', saida, ...extra]); }
  catch (x) { if (!(extra.includes('--conferir') && x.status === 2)) throw x; return { saida, avisos: x.stdout.trim().split('\n').slice(-15).join('\n') }; }
  return { saida };
};
export function antes(id) { return preparar(daTroca(id), 'antes'); }
// Só registra se o build depois da otimização tem o mesmo texto visível e os mesmos links de compra de antes.
export function otimizada(id) {
  const e = daTroca(id);
  const a = join(ESTADO_DIR, `${id}-antes`, 'index.html');
  if (!existsSync(a)) throw new Error('rode `antes <id>` antes de otimizar');
  const d = preparar(e, 'depois', ['--conferir']);
  const quebras = compararBuilds(readFileSync(a, 'utf8'), readFileSync(join(d.saida, 'index.html'), 'utf8'));
  if (quebras.length) return { ok: false, quebras };
  const sha = shaDe(ler(`${e.origem}/index.html`));
  const registro = JSON.parse(ler(OTIMIZADAS) ?? '{}');
  writeFileSync(join(RAIZ, OTIMIZADAS), `${JSON.stringify({ ...registro, [e.origem]: sha }, null, 2)}\n`);
  gravarEstado({ ...e, otimizada: sha });
  return { ok: true, build: d.saida, avisos: d.avisos };
}
export function copiarGuardada(raizRepo, pagina, ate) {
  const destino = join(raizRepo, ate);
  if (existsSync(destino)) throw new Error(`${ate}/ já existe`);
  // Só o que está no Git: arquivo solto na pasta não entra na cópia.
  for (const p of gitEm(raizRepo, 'ls-files', '-z', '--', pagina).split('\0').filter(Boolean)) {
    const rel = p.slice(pagina.length + 1);
    if (rel === 'seo.json') continue;
    mkdirSync(dirname(join(destino, rel)), { recursive: true });
    if (rel === 'index.html') writeFileSync(join(destino, rel), comNoindex(readFileSync(join(raizRepo, p), 'utf8')));
    else copyFileSync(join(raizRepo, p), join(destino, rel));
  }
  return destino;
}
export function guardar(id) {
  const e = daTroca(id);
  if (git('diff', '--name-only', e.head, '--', e.pagina).trim()) throw new Error(`guarde ANTES de mexer em ${e.pagina}/`);
  copiarGuardada(RAIZ, e.pagina, e.ate);
  return { guardada: e.ate };
}

function trocaPronta(e) {
  const arvore = git('ls-tree', '-r', '-z', e.head, '--', e.pagina).split('\0').filter(Boolean);
  const antigos = Object.fromEntries(arvore.map((l) => { const [meta, p] = l.split('\t'); return [p.slice(e.pagina.length + 1), meta.split(' ')[2]]; }));
  // Rastreados e novos não ignorados: o que o commit do pedido leva.
  const arquivos = git('ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', e.ate).split('\0').filter((p) => p && existsSync(join(RAIZ, p)));
  const guardados = Object.fromEntries(arquivos.map((p) => [p.slice(e.ate.length + 1), git('hash-object', '--', p).trim()]));
  return conferirTroca({ origem: e.origem, ate: e.ate, antigos, guardados, indexAntigo: noHead(e.head, `${e.pagina}/index.html`),
    indexGuardado: ler(`${e.ate}/index.html`), origemExiste: existsSync(join(RAIZ, e.origem, 'index.html')) });
}

// Publica pelo único caminho do site, depois da conferência (quem não é o dono não publica sem ela passar).
export function publicar(id) {
  const e = estadoDe(id);
  recusarCancelado(id);
  const c = conferir(id);
  if (e.tipo === 'trocar' && !['HEAD', e.head].some((r) => e.otimizada && shaDe(noHead(r, `${e.origem}/index.html`) ?? '') === e.otimizada)) {
    c.fora.push(`${e.origem}: a versão nova não passou pela otimização completa (antes/otimizada <id>, com commit)`);
  }
  if (c.fora.length || c.segura.length) return { publicado: false, ...c };
  const raiz = base(e.pagina);
  const saida = [];
  const pastas = e.tipo === 'arquivar' ? [] : pastasAPublicar(e, c.mudou);
  const inicial = mudaARaiz(pastas, c.mudou);
  // Página inicial: monta e confere (h1, catálogo, CNPJ) antes de qualquer envio; se o raiz.py barrar, nada sai.
  if (inicial) saida.push(rodar('python3', ['raiz.py']));
  const raizDoSite = () => { if (inicial) saida.push(rodar('python3', ['raiz.py', '--publicar'])); };
  const despublicar = (s) => saida.push(rodar('./publicar.sh', ['--despublicar', '--aplicar', s]));
  if (e.tipo === 'arquivar') {
    raizDoSite();
    // Arquivar a cópia de aprovação tira do ar só a cópia; a oficial só sai com pedido nela.
    despublicar(e.pagina);
  } else {
    for (const s of pastas) saida.push(rodar('./publicar.sh', [s]));
    raizDoSite();
    if (e.tipo === 'promover') despublicar(`${raiz}_aprovacao`);
    if (e.tipo === 'trocar') despublicar(e.origem);
    // Origem apagada do repositório = o pedido mandou tirá-la do ar.
    if (e.tipo === 'mover' && !existsSync(join(RAIZ, e.origem, 'index.html'))) despublicar(e.origem);
  }
  gravarEstado({ ...e, publicado_em: new Date().toISOString() });
  return { publicado: true, ...c, saida: saida.map((t) => t.trim().split('\n').slice(-3).join(' | ')) };
}

export const cancelado = (id) => api('canceled', { pedido_id: id }).canceled === true;
function recusarCancelado(id) {
  if (cancelado(id)) throw new Error(`pedido ${id} foi cancelado: não publique nem conclua`);
}

const ler = (p) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), 'utf8') : null);

export function conferirEstado(e, { ativo = linkAtivo } = {}) {
  const commitados = git('diff', '--name-only', '--no-renames', e.head, 'HEAD').split('\n').filter(Boolean);
  const depois = [...new Set([...mudados(), ...commitados])];
  const intactos = Object.keys(e.antes).filter((p) => !commitados.includes(p) && marca(p) === e.antes[p]);
  const raiz = base(e.pagina);
  const existia = git('ls-tree', '--name-only', e.head, '--', raiz).trim() !== '';
  const pagina = ehPagina(raiz, existia, noHead(e.head, `${raiz}/index.html`) !== null);
  // Página voltando ao ar sem mudança nenhuma também tem os links conferidos.
  const voltando = e.tipo === 'restaurar' ? git('ls-files', '--', raiz).split('\n').filter(Boolean) : [];
  const r = conferirMudancas({ slug: e.pagina, tipo: e.tipo, origem: e.origem, ate: e.ate, nivel: e.nivel, head: e.head, antes: intactos,
    depois: [...new Set([...depois, ...voltando])], ler, lerAntes: (p) => noHead(e.head, p), lerPai: (p) => (e.troca ? noHead(`${e.troca}^`, p) : null), pagina, ativo });
  if (e.tipo === 'trocar') r.fora.push(...trocaPronta(e));
  if (['trocar', 'mover', 'promover'].includes(e.tipo)) r.fora.push(...conferirDestino(raiz, ler(`${raiz}/index.html`), existsSync(join(RAIZ, raiz, 'seo.json'))));
  return { ...r, mudou: depois.filter((x) => !intactos.includes(x)), nivel: e.nivel };
}
const conferir = (id) => conferirEstado(estadoDe(id));

// Pedido segurado não pode deixar mudança no repositório (o próximo a tomaria como alheia e publicaria):
// vira um .patch em .build/ e os arquivos voltam ao que eram.
export function guardarMudanca(e, opcoes) {
  const troca = e.tipo === 'trocar';
  const ref = troca ? 'HEAD' : e.head;
  const meus = (troca ? mudados() : conferirEstado(e, opcoes).mudou).filter((p) => !(p in e.antes));
  if (!meus.length) return null;
  // Já apagado com `git rm` não casa mais com nada: o add falha e o índice já está certo.
  for (const p of meus) try { git('add', '-A', '--', p); } catch {}
  mkdirSync(ESTADO_DIR, { recursive: true });
  const patch = join(ESTADO_DIR, `${e.pedido_id}.patch`);
  writeFileSync(patch, git('diff', '--cached', '--binary', '--no-renames', ref, '--', ...meus));
  git('reset', '-q', ref, '--', ...meus);
  for (const p of meus) {
    if (git('ls-tree', '--name-only', ref, '--', p).trim()) git('checkout', '-q', ref, '--', p);
    else rmSync(join(RAIZ, p), { force: true });
  }
  return patch;
}

// Fecha o pedido: segurado vira .patch e sai do repositório; publicado só depois do `publicar` (salvo o dono).
export function concluir(id, estado, detalhe, url) {
  if (!UUID.test(id ?? '') || !ESTADOS.includes(estado) || !detalhe) throw new Error(`uso: concluir <id> <${ESTADOS.join('|')}> "<detalhe>" [url]`);
  recusarCancelado(id);
  const patch = estado === 'aguardando_dono' ? guardarMudanca(estadoDe(id)) : null;
  if (estado === 'publicado') {
    const e = estadoDe(id);
    if (e.nivel !== 'dono' && !e.publicado_em) throw new Error('publicado só depois do `publicar <id>` (que confere antes de enviar)');
  }
  if (!etapa(id, estado, { detalhe: detalhe.slice(0, 1000), ...(url ? { url } : {}) })) throw new Error(`pedido ${id} não existe nesta empresa`);
  if (existsSync(join(ESTADO_DIR, `${id}.json`))) gravarEstado({ ...estadoDe(id), concluido: estado, concluido_em: new Date().toISOString() });
  return { patch };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const [cmd, ...a] = process.argv.slice(2);
  try {
    if (cmd === 'pendentes') {
      // Um pedido em execução há menos de 30 min segura a próxima rodada (duas no mesmo repositório se atropelam).
      const p = api('pending');
      if (p.running > 0) { console.log('pedido em execução: espera a rodada atual'); process.exit(1); }
      console.log(`${p.queued} pedido(s) na fila`);
      process.exit(p.queued > 0 ? 0 : 1);
    } else if (cmd === 'pegar') {
      console.log(JSON.stringify(pegar(), null, 2));
    } else if (cmd === 'conferir') {
      const r = conferir(a[0]);
      console.log(JSON.stringify(r, null, 2));
      process.exit(r.fora.length ? 1 : r.segura.length ? 2 : 0);
    } else if (cmd === 'antes' || cmd === 'guardar') {
      console.log(JSON.stringify((cmd === 'antes' ? antes : guardar)(a[0]), null, 2));
    } else if (cmd === 'otimizada') {
      const r = otimizada(a[0]);
      console.log(JSON.stringify(r, null, 2));
      process.exit(r.ok ? 0 : 1);
    } else if (cmd === 'publicar') {
      const r = publicar(a[0]);
      console.log(JSON.stringify(r, null, 2));
      process.exit(r.publicado ? 0 : r.fora.length ? 1 : 2);
    } else if (cmd === 'concluir') {
      const [id, estado, detalhe, url] = a;
      const { patch } = concluir(id, estado, detalhe, url);
      if (patch) console.log(`mudança guardada em ${patch} (aplicar: git apply --index)`);
      console.log(`pedido ${id}: ${estado}`);
    } else if (cmd === 'destino') {
      // Endereço que vira oficial (promover, mover, trocar): sem noindex, canonical e og:url dele. A IA do servidor confere aqui.
      const slug = a[0] ?? '';
      if (!SLUG.test(slug)) throw new Error('uso: destino <slug>');
      const problemas = conferirDestino(slug, ler(`${slug}/index.html`), existsSync(join(RAIZ, slug, 'seo.json')));
      console.log(problemas.length ? problemas.join('\n') : 'ok');
      process.exit(problemas.length ? 1 : 0);
    } else if (cmd === 'abertos' || cmd === 'pegos') {
      const desde = Number(a[0]);
      if (!Number.isFinite(desde)) throw new Error(`uso: ${cmd} <desde, em ms>`);
      const r = rodadaDesde(estadosLocais(), desde);
      console.log(cmd === 'pegos' ? String(r.pegos.length) : r.abertos.join('\n'));
    } else {
      console.error('uso: pendentes | pegar | antes <id> | otimizada <id> | guardar <id> | conferir <id> | destino <slug> | publicar <id> | concluir <id> <estado> "<detalhe>" [url] | abertos <desde-ms> | pegos <desde-ms>');
      process.exit(64);
    }
  } catch (e) {
    console.error(`FALHOU ${cmd}: ${e.stderr?.toString().trim() || e.message}`);
    process.exit(cmd === 'pendentes' ? 3 : 1);
  }
}
