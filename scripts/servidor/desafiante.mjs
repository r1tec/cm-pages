// Gerador de página desafiante (item 122). Teste com ai_policy.auto_pages que ficou sem desafiante na rodada de terça:
// a IA isolada remonta só o FORMATO da campeã (devolve um index.html), o conferir_desafiante.py recusa a página inteira se
// algo diferir, e aqui se copia a pasta da campeã para <funil>/<N>/, publica sem tráfego e fora do Google e abre a tarefa
// (porta: designer_task). Uma página pendente por teste: enquanto a criada não entrar no teste, não se cria outra.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { api, CONF, RAIZ } from '../pedidos-rai.mjs';
import { commit, lerDaCopia } from './controlador.mjs';
import { conferir as conferirLogin } from './sem-login.mjs';

const TROCA = process.env.TROCA || '/var/lib/cm-pages';
const CONFERIR = fileURLToPath(new URL('./conferir_desafiante.py', import.meta.url));
const TENTATIVAS = 3;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const log = (t) => console.log(`${new Date().toISOString()} desafiante: ${t}`);
const erro = (x) => String(x.stderr ?? x.message).trim().replace(/\s+/g, ' ').slice(0, 400);

export const pastaDe = (path) => {
  const p = String(path ?? '').replace(/^\/+|\/+$/g, '');
  return /^[a-z0-9_-]+(\/\d+)?$/.test(p) ? p : null;
};

// Página-base da nova desafiante, ou null se o teste não ficou sem desafiante nesta rodada.
export function campeaParaNova({ dossie, pesos, decisao, gravado }) {
  const caminho = (k) => dossie.pages.find((p) => p.key === k)?.path ?? null;
  if (!decisao) return null; // já decidido nesta semana: nada aconteceu nesta rodada
  if (decisao.rule === 'no_challenger') return caminho(dossie.champion_key);
  if (!gravado) return null;
  if (decisao.action === 'promote') return caminho(decisao.new_champion_key);
  if (decisao.action === 'retire' && Object.entries(pesos ?? {}).every(([k, v]) => k === dossie.champion_key || v === 0)) return caminho(dossie.champion_key);
  return null;
}

const lerFila = (arq) => { try { return JSON.parse(readFileSync(arq, 'utf8')); } catch { return {}; } };
const salvar = (arq, e) => { mkdirSync(dirname(arq), { recursive: true }); writeFileSync(arq, `${JSON.stringify(e, null, 2)}\n`); };

// Próximo número livre do funil: <funil>/2, /3…
export function proximaPasta(repo, campea) {
  const funil = campea.split('/')[0];
  const usados = readdirSync(join(repo, funil), { withFileTypes: true }).filter((d) => d.isDirectory() && /^\d+$/.test(d.name)).map((d) => Number(d.name));
  return `${funil}/${Math.max(1, ...usados) + 1}`;
}

export function enfileirar(arq, { teste, dossie, campeaPath, repo = RAIZ }) {
  const campea = pastaDe(campeaPath);
  if (!campea || !existsSync(join(repo, campea, 'index.html'))) return false;
  const fila = lerFila(arq);
  const item = fila[teste.id];
  // Já há uma pendente. A que falhou 3 vezes sem nem chegar a existir não segura o teste para sempre.
  const desistida = item?.fase === 'montar' && item.tentativas >= TENTATIVAS;
  if (item && !desistida && !dossie.pages.some((p) => pastaDe(p.path) === item.nova)) return false;
  fila[teste.id] = { campea, nova: proximaPasta(repo, campea), host: teste.entry_host, fase: 'montar', tentativas: 0 };
  salvar(arq, fila);
  return true;
}

export const pedidoIa = ({ campea, nova }, recusa) => `Passagem automática (automação): não há ninguém no chat; não faça perguntas.

Você está numa cópia do site. O arquivo \`${nova}/index.html\` é uma cópia da página campeã \`${campea}/index.html\`.
Remonte o FORMATO dela para um teste A/B: mude a ordem das seções, leve a oferta para antes ou para depois, mude o layout.
Só vale mudança grande, que possa mexer 15% ou mais na venda. Ajuste de cor, espaço ou fonte não serve.

Edite SÓ \`${nova}/index.html\`. A conferência é automática e recusa a página inteira se algo diferir da campeã:
- nenhum texto novo, apagado, repetido ou reescrito (nem preço, preço "de", escassez, contador ou grifo);
- cada parágrafo, título, botão e par de preços vai inteiro, com as mesmas classes e estilos;
- mesmos links, imagens, formulários, atributos data-* e scripts, na mesma quantidade;
- CSS novo só de layout: sem \`content\`, sem \`url()\`, sem esconder nem riscar nada.

Ao terminar, grave \`.build/porque.json\`: {"mudou": "até 3 frases em português simples", "porque": "até 3 frases"}.
${recusa ? `\nA tentativa anterior foi recusada: ${recusa}\n` : ''}`;

export function iaReal(item, recusa, troca = TROCA, repo = RAIZ) {
  const entrada = join(troca, 'entrada');
  const limpar = () => { for (const f of readdirSync(entrada)) if (/^(painel|desafiante)|^pedido\.json$|^repo\.bundle$|^psi\.env$/.test(f)) rmSync(join(entrada, f), { force: true }); };
  limpar();
  try {
    execFileSync('git', ['bundle', 'create', join(entrada, 'repo.bundle'), 'main'], { cwd: repo, stdio: 'pipe' });
    writeFileSync(join(entrada, 'desafiante.md'), pedidoIa(item, recusa), { mode: 0o640 });
    writeFileSync(join(entrada, 'desafiante.json'), JSON.stringify({ campea: item.campea, nova: item.nova }), { mode: 0o640 });
    execFileSync('systemctl', ['start', 'cm-pages-ia.service'], { stdio: 'pipe', timeout: 22 * 60000 });
    const semLogin = conferirLogin(); // o root conferiu o que a IA deixou; só "limpo" segue
    if (semLogin) throw new Error(semLogin);
    const copia = join(troca, 'trabalho', 'site');
    const html = lerDaCopia(copia, `${item.nova}/index.html`, 4 * 1024 * 1024).toString('utf8');
    const j = JSON.parse(lerDaCopia(copia, '.build/porque.json', 64 * 1024).toString('utf8'));
    return { html, mudou: String(j.mudou ?? '').trim().slice(0, 600), porque: String(j.porque ?? '').trim().slice(0, 600) };
  } finally { limpar(); }
}

export function conferir(campeaHtml, html) {
  const nova = join(tmpdir(), `desafiante-${process.pid}.html`);
  writeFileSync(nova, html);
  try { return JSON.parse(execFileSync('python3', ['-I', CONFERIR, campeaHtml, nova], { encoding: 'utf8', timeout: 120000 })); }
  finally { rmSync(nova, { force: true }); }
}

// Fora do Google e sem concorrer com a campeã: noindex e canonical dela, postos pelo código.
export function foraDoGoogle(html, canonical) {
  const limpo = html.replace(/<meta\b[^>]*\bname\s*=\s*["']?robots["']?[^>]*>/gi, '').replace(/<link\b[^>]*\brel\s*=\s*["']?canonical["']?[^>]*>/gi, '');
  if (!/<head\b[^>]*>/i.test(limpo)) throw new Error('a página não tem <head>');
  return limpo.replace(/<head\b[^>]*>/i, (m) => `${m}\n<meta name="robots" content="noindex, nofollow">\n<link rel="canonical" href="${canonical}">`);
}

export function montarPasta(repo, { campea, nova }, html) {
  const de = join(repo, campea);
  // Item a item (a nova fica dentro da campeã): sem as outras variações numeradas e sem o seo.json.
  mkdirSync(join(repo, nova));
  for (const f of readdirSync(de)) {
    if (!/^\d+$/.test(f) && f !== 'seo.json') cpSync(join(de, f), join(repo, nova, f), { recursive: true });
  }
  writeFileSync(join(repo, nova, 'index.html'), foraDoGoogle(html, `${CONF.dominio}/${campea}/`));
}

export const acessoReal = (repo = RAIZ) => ({
  repo,
  api,
  ia: (item, recusa) => iaReal(item, recusa, TROCA, repo),
  conferir,
  baixar: async (pasta) => {
    const r = await fetch(`${CONF.dominio}/${pasta}/?v=${Date.now()}`, { redirect: 'manual', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
    return { status: r.status, html: r.status === 200 ? await r.text() : '' };
  },
  publicar: (pasta) => {
    const roda = (cmd, args) => execFileSync(cmd, args, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, timeout: 600000 });
    const push = () => roda('git', ['push', '-q', 'origin', 'HEAD:main']);
    commit([pasta], `${pasta}: página desafiante montada pela IA (sem tráfego, noindex)`, repo);
    push();
    roda('./publicar.sh', [pasta]);
    if (commit(['.htaccess'], `.htaccess da publicação de ${pasta}`, repo)) push();
  },
  avisar: (text) => { const r = api('owner_notify', { text }); if (!r.ok) throw new Error(`aviso não saiu: ${r.motivo}`); },
});

// Anda UM item da fila por rodada: montar → publicar → tarefa. Falha repete na próxima rodada, até 3 vezes.
export async function processar(a, arq) {
  const fila = lerFila(arq);
  const achado = Object.entries(fila).find(([, i]) => i.fase !== 'pronta' && i.tentativas < TENTATIVAS);
  if (!achado) return null;
  const [testId, item] = achado;
  item.tentativas++;
  salvar(arq, fila);
  try {
    if (item.fase === 'montar') {
      const git = (...x) => execFileSync('git', x, { cwd: a.repo, encoding: 'utf8' }).trim();
      if (git('symbolic-ref', '--short', 'HEAD') !== 'main' || git('status', '--porcelain')) throw new Error('o executor não está limpo na main');
      if (!existsSync(join(a.repo, item.nova))) {
        if ((await a.baixar(item.nova)).status !== 404) throw new Error(`o endereço /${item.nova}/ já responde no site`);
        const r = a.ia(item, item.recusa);
        const c = a.conferir(join(a.repo, item.campea, 'index.html'), r.html);
        if (c.problemas.length) { item.recusa = c.problemas.join('; ').slice(0, 600); throw new Error(`página recusada: ${item.recusa}`); }
        if (!r.mudou || !r.porque) throw new Error('a IA não explicou o que mudou e por quê');
        Object.assign(item, { mudou: r.mudou, porque: r.porque });
        salvar(arq, fila); // interrompido depois do commit, a tarefa ainda tem o que dizer
        try { montarPasta(a.repo, item, r.html); } catch (x) { rmSync(join(a.repo, item.nova), { recursive: true, force: true }); throw x; }
      }
      a.publicar(item.nova);
      const ar = await a.baixar(item.nova);
      if (ar.status !== 200 || !/noindex/i.test(ar.html)) throw new Error(`/${item.nova}/ respondeu ${ar.status} ou sem noindex`);
      Object.assign(item, { fase: 'tarefa', tentativas: 0 });
      salvar(arq, fila);
    }
    const r = a.api('designer_task', { test_id: testId, path: `/${item.nova}/`, what_changed: item.mudou, why: item.porque });
    if (!r.ok) throw new Error(`a tarefa não foi criada: ${r.motivo}`);
    item.fase = 'pronta';
    item.tarefa = r.task_id ?? r.id ?? null;
    log(`/${item.nova}/ publicada e com tarefa`);
  } catch (x) {
    item.erro = erro(x);
    log(`/${item.nova}/ (${item.tentativas}/${TENTATIVAS}): ${item.erro}`);
    if (item.tentativas >= TENTATIVAS) {
      a.avisar(`Teste de página: não consegui ${item.fase === 'tarefa' ? 'abrir a tarefa da' : 'criar a'} página nova /${item.nova}/: ${item.erro}. Peça ao Claude no Mac.`);
    }
  }
  salvar(arq, fila);
  return item;
}
