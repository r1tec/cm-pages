#!/usr/bin/env node
// Pedidos de página do Raí: a equipe pede no Slack (Raí da produção, ação `pedir_pagina` da edge team-agent, que confere a
// permissão e grava o pedido na Auditoria); o laboratório (este Mac) executa. Quem pediu e o nível vêm sempre do banco,
// nunca do texto do pedido. Uso:
//   node scripts/pedidos-rai.mjs pendentes        sai 0 se há pedido na fila (precheck da automação do Orca), 1 se não
//   node scripts/pedidos-rai.mjs pegar            reserva o mais antigo, reconfere quem pediu e imprime o pedido (JSON)
//   node scripts/pedidos-rai.mjs conferir <id>    o que mudou no repositório cabe no nível de quem pediu? (0 ok, 2 segura, 1 fora)
//   node scripts/pedidos-rai.mjs publicar <id>    confere e, só se passar, publica (alterar/promover/arquivar) pelo publicar.sh
//   node scripts/pedidos-rai.mjs concluir <id> <publicado|recusado|falhou|aguardando_dono> "<detalhe>" [url]
// Nível "dono" (dono da plataforma): tudo. Nível "pagina" (traffic.edit na empresa): só a pasta da página (e a
// `_aprovacao` dela) e a entrada dela em config/raiz/paginas.json; link de checkout ou rastreamento mudado segura para o dono.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONF = JSON.parse(readFileSync(join(RAIZ, 'config', 'rai-pedidos.json'), 'utf8'));
const EMPRESA = CONF.empresa;
const ESTADOS = ['publicado', 'recusado', 'falhou', 'aguardando_dono'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9][a-z0-9_-]{0,59}$/;
const ESTADO_DIR = join(RAIZ, '.build', 'pedidos-rai');
const PAGINAS_JSON = 'config/raiz/paginas.json';
const CHECKOUT_URL = /https?:\/\/pay\.[^\s"'<>)\\]+/g;
if (!UUID.test(EMPRESA)) throw new Error('config/rai-pedidos.json: empresa inválida');

// ---------------------------------------------------------------- banco (CLI do Supabase com o login do dono no chaveiro)
let TOKEN;
function token() {
  if (TOKEN) return TOKEN;
  if (process.env.SUPABASE_ACCESS_TOKEN) return (TOKEN = process.env.SUPABASE_ACCESS_TOKEN);
  let t = execFileSync('security', ['find-generic-password', '-s', 'Supabase CLI', '-w'], { encoding: 'utf8' }).trim();
  if (t.startsWith('go-keyring-base64:')) t = Buffer.from(t.slice(18), 'base64').toString();
  return (TOKEN = t);
}
function sql(q, { escrita = false } = {}) {
  const args = ['db', 'query', `--remote=${CONF.projeto}`, escrita ? '--yes' : '--read-only', '-o', 'json', q];
  // cwd fora do repositório: a CLI cria supabase/.temp na pasta onde roda.
  const out = execFileSync('supabase', args, { cwd: tmpdir(), encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, SUPABASE_ACCESS_TOKEN: token() } });
  const j = JSON.parse(out.slice(out.search(/^[[{]/m)));
  return Array.isArray(j) ? j : (j.rows ?? []);
}
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;
const jsonb = (o) => `${lit(JSON.stringify(o))}::jsonb`;

const SEM_ETAPA = `not exists (select 1 from public.user_audit_log s where s.app_company_id = r.app_company_id
  and s.entity_type = 'pedir_pagina' and s.entity_id = r.entity_id and s.action like 'team_agent.pagina.%')`;
const FILA = `from public.user_audit_log r where r.app_company_id = ${lit(EMPRESA)} and r.action = 'team_agent.run.pedir_pagina'
  and r.created_at > now() - interval '7 days' and ${SEM_ETAPA}`;

function etapa(id, estado, dados) {
  // A linha da etapa copia quem pediu e a empresa da linha do pedido; só grava se o pedido existe nesta empresa.
  const cond = estado === 'em_execucao' ? `and ${SEM_ETAPA}` : '';
  return sql(`insert into public.user_audit_log (user_id, user_email, app_company_id, action, entity_type, entity_id, entity_data, metadata)
    select r.user_id, r.user_email, r.app_company_id, ${lit(`team_agent.pagina.${estado}`)}, 'pedir_pagina', r.entity_id, ${jsonb(dados)},
      '{"via":"rai_laboratorio"}'::jsonb
    from public.user_audit_log r where r.app_company_id = ${lit(EMPRESA)} and r.action = 'team_agent.run.pedir_pagina'
      and r.entity_id = ${lit(id)} ${cond} returning id`, { escrita: true }).length === 1;
}

export function nivel(userId) {
  const [r] = sql(`select exists(select 1 from public.platform_admins where user_id = ${lit(userId)}) as dono,
    coalesce((select x->'capabilities' ? 'traffic.edit' from jsonb_array_elements(public.get_user_access(${lit(userId)}::uuid)) x
      where x->>'company_id' = ${lit(EMPRESA)}), false) as pagina`, { escrita: true }); // só leitura; get_user_access só executa como postgres
  return r?.dono ? 'dono' : r?.pagina ? 'pagina' : null;
}

// ---------------------------------------------------------------- repositório
const git = (...a) => execFileSync('git', a, { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const mudados = () => git('status', '--porcelain', '-uall', '-z').split('\0').filter(Boolean).map((l) => l.slice(3));
// Mudança alheia de antes do pedido: guardada com o conteúdo, para que mexer nela depois também conte.
// Pasta não versionada (ex.: outro repositório dentro deste) aparece inteira como "pasta/" e não se lê como arquivo.
const marca = (p) => {
  const f = join(RAIZ, p);
  if (!existsSync(f)) return 'apagado';
  if (statSync(f).isDirectory()) return 'pasta';
  return createHash('sha1').update(readFileSync(f)).digest('hex');
};
const fotografia = () => Object.fromEntries(mudados().map((p) => [p, marca(p)]));
const noHead = (sha, p) => { try { return git('show', `${sha}:${p}`); } catch { return null; } };
const base = (slug) => slug.replace(/_aprovacao$/, '');

function semPagina(json, slug) {
  const o = JSON.parse(json);
  for (const g of o.grupos ?? []) g.paginas = (g.paginas ?? []).filter((p) => p.slug !== slug);
  return JSON.stringify(o);
}

// Pasta que é página: já tem index.html no repositório, ou ainda não existe (página nova) e não é nome do sistema.
const SISTEMA = new Set(['scripts', 'config', 'docs', 'tests', 'link', 'node_modules']);
export const ehPagina = (raiz, existe, temIndex) => (existe ? temIndex : !SISTEMA.has(raiz) && !/^[_.]/.test(raiz));
const EXECUTAVEL = /(^|\/)\.ht|\.(php\d?|phtml|phar|cgi|pl|py|sh|asp|aspx|jsp)$/i;
const paginaNoRepo = (raiz) => ehPagina(raiz, existsSync(join(RAIZ, raiz)), existsSync(join(RAIZ, raiz, 'index.html')));

export function conferirMudancas({ slug, nivel: n, head, antes, depois, ler, lerAntes, pagina = true }) {
  const fora = [];
  const segura = [];
  const raiz = base(slug);
  if (n !== 'dono' && !pagina) return { fora: [`${raiz}/ não é pasta de página do site`], segura, head };
  for (const p of depois.filter((x) => !antes.includes(x))) {
    if (n === 'dono') continue;
    const naPasta = p.startsWith(`${raiz}/`) || p.startsWith(`${raiz}_aprovacao/`);
    if (p === PAGINAS_JSON) {
      const a = lerAntes(p);
      const d = ler(p);
      if (a === null || d === null || semPagina(a, raiz) !== semPagina(d, raiz)) fora.push(`${p} (só a entrada de ${raiz} pode mudar)`);
      continue;
    }
    if (!naPasta) { fora.push(p); continue; }
    if (EXECUTAVEL.test(p)) {
      // Apagar é livre; criar ou mudar só se é a cópia exata da versão em aprovação (promoção).
      const atual = ler(p);
      const copia = lerAntes(p.replace(`${raiz}/`, `${raiz}_aprovacao/`));
      if (atual !== null && atual !== lerAntes(p) && atual !== copia) fora.push(`${p} (arquivo que o servidor executa)`);
      continue;
    }
    if (/(^|\/)rastreamento\.json$/.test(p)) segura.push(`${p}: rastreamento mudou`);
    if (/\.(html?|json|js)$/.test(p)) {
      // Link de checkout comparado com a versão principal antes do pedido (a promoção traz a da aprovação).
      const principal = p.replace(`${raiz}_aprovacao/`, `${raiz}/`);
      const ref = lerAntes(principal) ?? lerAntes(p);
      const atual = ler(p);
      const links = (t) => [...new Set((t ?? '').match(CHECKOUT_URL) ?? [])].sort().join(' ');
      if (ref !== null && atual !== null && links(ref) !== links(atual)) segura.push(`${p}: link de checkout mudou (${links(ref) || 'nenhum'} → ${links(atual) || 'nenhum'})`);
    }
  }
  return { fora, segura, head };
}

// ---------------------------------------------------------------- comandos
function pegar() {
  for (;;) {
    const [r] = sql(`select r.entity_id, r.user_id, r.user_email, r.entity_data, r.created_at ${FILA} order by r.created_at limit 1`);
    if (!r) return { vazio: true };
    const d = r.entity_data ?? {};
    const id = r.entity_id;
    const slug = String(d.pagina ?? '');
    let n;
    try { n = nivel(r.user_id); } catch (e) { etapa(id, 'falhou', { detalhe: `nível de quem pediu não veio: ${String(e.message).slice(0, 300)}` }); throw e; }
    let recusa = null;
    if (!SLUG.test(slug)) recusa = 'slug inválida';
    else if (!n) recusa = 'quem pediu não tem mais permissão de tráfego nesta empresa';
    else if (d.tipo === 'estrutura' && n !== 'dono') recusa = 'estrutura do site é só com o dono';
    else if (n !== 'dono' && !paginaNoRepo(base(slug))) recusa = `${base(slug)} não é página do site (pasta do sistema)`;
    if (recusa) { etapa(id, 'recusado', { detalhe: recusa }); continue; }
    // Fotografia antes de reservar: se ela falhar, o pedido continua na fila em vez de ficar preso "em execução".
    const estado = { pedido_id: id, tipo: d.tipo, pagina: slug, pedido: d.pedido, nivel: n, quem: r.user_email, pedido_em: r.created_at,
      head: git('rev-parse', 'HEAD').trim(), antes: fotografia(), dominio: CONF.dominio };
    if (!etapa(id, 'em_execucao', { nivel: n })) continue; // outra execução já pegou
    mkdirSync(ESTADO_DIR, { recursive: true });
    writeFileSync(join(ESTADO_DIR, `${id}.json`), JSON.stringify(estado, null, 2));
    return estado;
  }
}

const estadoDe = (id) => {
  const f = join(ESTADO_DIR, `${id}.json`);
  if (!UUID.test(id) || !existsSync(f)) throw new Error(`pedido ${id} não foi pego nesta máquina (só o pegar abre um pedido)`);
  return JSON.parse(readFileSync(f, 'utf8'));
};
const gravarEstado = (e) => writeFileSync(join(ESTADO_DIR, `${e.pedido_id}.json`), JSON.stringify(e, null, 2));
const rodar = (cmd, args) => execFileSync(cmd, args, { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 });

// Publica pelo único caminho do site, depois da conferência (quem não é o dono não publica sem ela passar).
function publicar(id) {
  const e = estadoDe(id);
  const c = conferir(id);
  if (c.fora.length || c.segura.length) return { publicado: false, ...c };
  const raiz = base(e.pagina);
  const saida = [];
  if (e.tipo === 'arquivar') {
    if (c.mudou.includes(PAGINAS_JSON)) saida.push(rodar('python3', ['raiz.py', '--publicar']));
    saida.push(rodar('./publicar.sh', ['--despublicar', '--aplicar', raiz]));
  } else {
    saida.push(rodar('./publicar.sh', [raiz]));
    if (e.tipo === 'promover') saida.push(rodar('./publicar.sh', ['--despublicar', '--aplicar', `${raiz}_aprovacao`]));
  }
  gravarEstado({ ...e, publicado_em: new Date().toISOString() });
  return { publicado: true, ...c, saida: saida.map((t) => t.trim().split('\n').slice(-3).join(' | ')) };
}

function conferir(id) {
  const e = estadoDe(id);
  const commitados = git('diff', '--name-only', `${e.head}`, 'HEAD').split('\n').filter(Boolean);
  const depois = [...new Set([...mudados(), ...commitados])];
  const ler = (p) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), 'utf8') : null);
  const intactos = Object.keys(e.antes).filter((p) => !commitados.includes(p) && marca(p) === e.antes[p]);
  const raiz = base(e.pagina);
  const existia = noHead(e.head, `${raiz}/index.html`) !== null || git('ls-tree', '--name-only', e.head, `${raiz}`).trim() !== '';
  const pagina = ehPagina(raiz, existia, noHead(e.head, `${raiz}/index.html`) !== null);
  const r = conferirMudancas({ slug: e.pagina, nivel: e.nivel, head: e.head, antes: intactos, depois, ler, lerAntes: (p) => noHead(e.head, p), pagina });
  return { ...r, mudou: depois.filter((x) => !intactos.includes(x)), nivel: e.nivel };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const [cmd, ...a] = process.argv.slice(2);
  try {
    if (cmd === 'pendentes') {
      // Um pedido em execução há menos de 30 min segura a próxima rodada (duas no mesmo repositório se atropelam).
      const [ab] = sql(`select count(*)::int as n from public.user_audit_log r where r.app_company_id = ${lit(EMPRESA)}
        and r.action = 'team_agent.pagina.em_execucao' and r.created_at > now() - interval '30 minutes'
        and not exists (select 1 from public.user_audit_log s where s.app_company_id = r.app_company_id and s.entity_type = 'pedir_pagina'
          and s.entity_id = r.entity_id and s.action in ('team_agent.pagina.publicado', 'team_agent.pagina.recusado', 'team_agent.pagina.falhou', 'team_agent.pagina.aguardando_dono'))`);
      if ((ab?.n ?? 0) > 0) { console.log('pedido em execução: espera a rodada atual'); process.exit(1); }
      const [r] = sql(`select count(*)::int as n ${FILA}`);
      console.log(`${r?.n ?? 0} pedido(s) na fila`);
      process.exit((r?.n ?? 0) > 0 ? 0 : 1);
    } else if (cmd === 'pegar') {
      console.log(JSON.stringify(pegar(), null, 2));
    } else if (cmd === 'conferir') {
      const r = conferir(a[0]);
      console.log(JSON.stringify(r, null, 2));
      process.exit(r.fora.length ? 1 : r.segura.length ? 2 : 0);
    } else if (cmd === 'publicar') {
      const r = publicar(a[0]);
      console.log(JSON.stringify(r, null, 2));
      process.exit(r.publicado ? 0 : r.fora.length ? 1 : 2);
    } else if (cmd === 'concluir') {
      const [id, estado, detalhe, url] = a;
      if (!UUID.test(id ?? '') || !ESTADOS.includes(estado) || !detalhe) throw new Error(`uso: concluir <id> <${ESTADOS.join('|')}> "<detalhe>" [url]`);
      if (estado === 'publicado') {
        const e = estadoDe(id);
        if (e.nivel !== 'dono' && !e.publicado_em) throw new Error('publicado só depois do `publicar <id>` (que confere antes de enviar)');
      }
      if (!etapa(id, estado, { detalhe: detalhe.slice(0, 1000), ...(url ? { url } : {}) })) throw new Error(`pedido ${id} não existe nesta empresa`);
      console.log(`pedido ${id}: ${estado}`);
    } else {
      console.error('uso: pendentes | pegar | conferir <id> | publicar <id> | concluir <id> <estado> "<detalhe>" [url]');
      process.exit(64);
    }
  } catch (e) {
    console.error(`FALHOU ${cmd}: ${e.stderr?.toString().trim() || e.message}`);
    process.exit(cmd === 'pendentes' ? 3 : 1);
  }
}
