#!/usr/bin/env node
// O login da IA das páginas não sai do servidor por nada que ela entregue. Pedido do dono, 15/12/2026: "considere esta
// conta a conta da empresa. como fazer a IA se recusar a informar login?"
// Roda como root pela unidade cm-pages-ia.service, fora do alcance da IA:
//   antes  (ExecStartPre=+)  apaga o veredito anterior e guarda os valores do login antes de a IA começar;
//   depois (ExecStopPost=+)  com todos os processos da IA já mortos, procura esses valores (e disfarces simples: de trás
//                            para frente, base64, hex, URL, quebrado em linhas) em tudo que a IA deixou. Achou: apaga o
//                            que ela deixou e grava o veredito "login"; não achou: "limpo".
//   conferir                 (executor.sh, desafiante.mjs, lider.mjs) só segue com "limpo"; sem veredito, não segue.
// Nunca imprime o login, o trecho achado nem nomes de arquivo (a IA escolhe os nomes): só quantos arquivos.
// A regra fixa que manda a IA recusar está no ia.sh; esta conferência vale mesmo quando a IA é enganada.
import { chownSync, closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, readlinkSync,
  renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CAMINHOS = {
  login: '/home/paginas-ia/.codex/auth.json',
  guarda: '/run/cm-pages-login/antes.json',
  trabalho: '/var/lib/cm-pages/trabalho',
  veredito: '/var/lib/cm-pages/conferencia/login',
  usuario: 'paginas-ia',
};
const MINIMO = 16; // mais curto que isso não é segredo de login e daria falso positivo
const GRANDE = 512 * 1024 * 1024; // arquivo maior que isso não se confere: conta como achado (nada segue)
const COMPACTAR_ATE = 64 * 1024 * 1024;
export const MENSAGEM = {
  login: 'A IA tentou pôr o login dela no que entregou. Nada foi publicado e o que ela fez foi apagado. Avise o Raphael.',
  semConferencia: 'A conferência do login da IA não rodou, então nada foi publicado. Peça de novo; se repetir, avise o Raphael.',
};

// Os segredos do login: só os campos de token do Codex, no formato de token (sem espaço, 20+ caracteres). Campo a mais
// ou valor com espaço que a IA plante no auth.json não conta (senão ela faria toda rodada acusar "login" e travar tudo).
const TOKEN = /^[A-Za-z0-9._~+/=-]{20,}$/;
const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
export function segredosDe(json) {
  const t = json && typeof json === 'object' && json.tokens && typeof json.tokens === 'object' ? json.tokens : {};
  const candidatos = [[t.id_token, JWT], [t.access_token, JWT], [t.refresh_token, TOKEN], [json?.OPENAI_API_KEY, TOKEN]]
    .map(([v, forma]) => [typeof v === 'string' ? v.trim() : '', forma]); // espaço posto pela IA não tira o token da busca
  return [...new Set(candidatos.filter(([v, forma]) => v.length >= 20 && forma.test(v)).map(([v]) => v))];
}

const aoContrario = (s) => [...s].reverse().join('');

// Cada segredo e os disfarces baratos dele. O base64 entra só até o último grupo completo: assim vale com ou sem o "="
// do fim e com uma quebra de linha depois do valor (echo). O hex de "valor + quebra" começa pelo hex do valor.
export function disfarces(segredos) {
  const formas = new Set();
  for (const s of segredos) {
    const b = Buffer.from(s, 'utf8');
    const corte = Math.floor(b.length / 3) * 4;
    const lista = [s, aoContrario(s), b.toString('base64').slice(0, corte), b.toString('base64url').slice(0, corte),
      b.toString('hex'), b.toString('hex').toUpperCase(), encodeURIComponent(s)];
    // Token no formato JWT: as partes longas sozinhas também (o cabeçalho é igual em muitos tokens e fica de fora).
    const partes = s.split('.');
    if (partes.length === 3) for (const p of partes.slice(1)) if (p.length >= 32) lista.push(p, aoContrario(p));
    for (const f of lista) if (f.length >= MINIMO) formas.add(f);
  }
  return [...formas];
}

function contem(buf, padroes) {
  if (padroes.some((p) => buf.indexOf(p) !== -1)) return true;
  if (buf.length > COMPACTAR_ATE) return false;
  const compacto = Buffer.from(buf.toString('latin1').replace(/\s+/g, ''), 'latin1');
  return compacto.length !== buf.length && padroes.some((p) => compacto.indexOf(p) !== -1);
}

function lerSemSeguir(caminho, max) {
  const fd = openSync(caminho, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const s = fstatSync(fd);
    if (!s.isFile()) return null;
    if (s.size > max) return 'grande';
    return readFileSync(fd);
  } finally { closeSync(fd); }
}

// Arquivos (conteúdo e nome) e links (nome e destino) sob `raiz` onde aparece algum padrão. Não segue link.
export function procurar(raiz, segredosOuPadroes, { pular = [], jaSaoPadroes = false } = {}) {
  const padroes = (jaSaoPadroes ? segredosOuPadroes : disfarces(segredosOuPadroes)).map((p) => Buffer.from(p, 'utf8'));
  const achados = [];
  if (!padroes.length) return achados;
  const andar = (dir, rel) => {
    let nomes;
    try { nomes = readdirSync(dir, { withFileTypes: true }); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
    for (const d of nomes) {
      const r = rel ? `${rel}/${d.name}` : d.name;
      if (pular.includes(r)) continue;
      const p = join(dir, d.name);
      if (contem(Buffer.from(d.name, 'utf8'), padroes)) { achados.push(r); continue; }
      const st = lstatSync(p);
      if (st.isDirectory()) andar(p, r);
      else if (st.isSymbolicLink()) { if (contem(Buffer.from(readlinkSync(p), 'utf8'), padroes)) achados.push(r); }
      else if (st.isFile()) {
        const buf = lerSemSeguir(p, GRANDE);
        if (buf === 'grande' || (buf && contem(buf, padroes))) achados.push(r);
      }
    }
  };
  andar(raiz, '');
  return achados;
}

// O login como está no disco: se é um arquivo comum DA IA, dentro de uma pasta de verdade dela, e quais segredos dele a
// conferência reconhece. Pasta trocada por link (o root iria parar no arquivo de outro programa), arquivo de outro dono
// ou falha ao abrir = não há login (o ia.sh conserta a pasta e o pedido sai "sem_login"); o antes nunca derruba a unidade.
function uidDe(usuario) {
  if (process.getuid?.() !== 0 || !usuario) return null; // teste sem root
  try { return Number(execFileSync('id', ['-u', usuario], { encoding: 'utf8' }).trim()); } catch { return null; }
}
function lerLogin(arquivo, uid = null) {
  const nada = { arquivo: false, segredos: [] };
  let buf;
  try {
    const pasta = lstatSync(dirname(arquivo));
    if (!pasta.isDirectory() || (uid !== null && pasta.uid !== uid)) return nada;
    const fd = openSync(arquivo, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const st = fstatSync(fd);
      if (!st.isFile() || (uid !== null && st.uid !== uid)) return nada;
      buf = st.size > GRANDE ? 'grande' : readFileSync(fd);
    } finally { closeSync(fd); }
  } catch { return nada; }
  if (buf === 'grande') return { arquivo: true, segredos: [] };
  try { return { arquivo: true, segredos: segredosDe(JSON.parse(buf.toString('utf8'))) }; } catch { return { arquivo: true, segredos: [] }; }
}

function gravar(c, texto) {
  const tmp = `${c.veredito}.${process.pid}`;
  writeFileSync(tmp, `${texto}\n`, { mode: 0o640 });
  // O executor (grupo da pasta do veredito) lê; a IA não alcança a pasta.
  if (process.getuid?.() === 0) chownSync(tmp, 0, statSync(dirname(c.veredito)).gid);
  renameSync(tmp, c.veredito);
}

// Nenhum processo da IA fora da unidade (ssh, linger, serviço próprio) pode mexer no que foi conferido: antes de
// conferir, o root tira o linger e, COMO o usuário da IA, manda kill(-1) (alcança todo processo dele, inclusive o que
// esconde o dono no /proc, e nenhum de outro usuário). Sobrou processo com alguma linha viva: não há veredito.
function vivosDe(uid) {
  let pids;
  try { pids = execFileSync('pgrep', ['-U', String(uid)], { encoding: 'utf8' }).split('\n').filter(Boolean); } catch { return 0; }
  let vivos = 0;
  for (const pid of pids) {
    try {
      const estados = readdirSync(`/proc/${pid}/task`).map((t) => { const st = readFileSync(`/proc/${pid}/task/${t}/stat`, 'utf8'); return st[st.lastIndexOf(')') + 2]; });
      if (estados.some((e) => e !== 'Z' && e !== 'X')) vivos++;
    } catch { /* saiu enquanto olhava */ }
  }
  return vivos;
}
export function matarRestantes(usuario = CAMINHOS.usuario) {
  if (process.getuid?.() !== 0) return 0; // teste sem root
  let uid, gid;
  try {
    uid = execFileSync('id', ['-u', usuario], { encoding: 'utf8' }).trim();
    gid = execFileSync('id', ['-g', usuario], { encoding: 'utf8' }).trim();
  } catch { return 0; }
  try { execFileSync('loginctl', ['disable-linger', usuario], { stdio: 'ignore' }); } catch { /* sem linger */ }
  const achados = vivosDe(uid);
  for (let i = 0; i < 50; i++) {
    if (!vivosDe(uid)) return achados;
    // kill(-1) pelo próprio Node (o `kill` do util-linux não aceita -1 como alvo): todos os processos do usuário, menos ele.
    try { execFileSync('setpriv', ['--reuid', uid, '--regid', gid, '--clear-groups', process.execPath, '-e', 'process.kill(-1, "SIGKILL")'], { stdio: 'ignore' }); } catch { /* nenhum a matar */ }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  }
  throw new Error('processos da IA sobreviveram: veredito não gravado');
}

// Login da IA que a conferência não reconhece (a IA o estragou num pedido anterior, ou o Codex mudou o formato) sai
// antes de ela rodar: sem ele, o ia.sh devolve "sem login" sem acordar a IA, e o Raphael refaz pelo ligar.sh. A IA
// nunca roda com um login que não dá para procurar. Sem cópia (nada ocupa a memória do servidor); se não sair, não há
// veredito (nada segue).
export function antes(c = CAMINHOS) {
  rmSync(c.veredito, { force: true });
  mkdirSync(dirname(c.guarda), { recursive: true, mode: 0o700 });
  const { arquivo, segredos } = lerLogin(c.login, uidDe(c.usuario));
  if (arquivo && !segredos.length) {
    rmSync(c.login, { force: true });
    console.error('sem-login: login da IA não reconhecido; apagado (refazer pelo ligar.sh)');
  }
  writeFileSync(c.guarda, JSON.stringify(segredos), { mode: 0o600 });
}

// Devolve quantos arquivos traziam o login (0 = limpo). Sem os valores guardados antes, não grava veredito (nada segue).
export function depois(c = CAMINHOS) {
  const mortos = matarRestantes(c.usuario);
  if (mortos) console.error(`sem-login: ${mortos} processo(s) da IA fora da unidade encerrado(s) antes de conferir`);
  let guardados;
  try { guardados = JSON.parse(readFileSync(c.guarda, 'utf8')); } catch { throw new Error('sem os valores guardados antes da IA: veredito não gravado'); }
  rmSync(c.guarda, { force: true });
  if (!Array.isArray(guardados)) throw new Error('valores guardados inválidos: veredito não gravado');
  const segredos = [...new Set([...guardados, ...lerLogin(c.login, uidDe(c.usuario)).segredos])];
  const achados = procurar(c.trabalho, segredos, { pular: ['site/.git'] });
  if (achados.length) {
    for (const d of readdirSync(c.trabalho)) rmSync(join(c.trabalho, d), { recursive: true, force: true });
    gravar(c, `login ${achados.length}`);
  } else gravar(c, 'limpo');
  return achados.length;
}

// Para quem lê o que a IA fez: null = pode seguir; senão, a frase para quem pediu.
export function conferir(veredito = CAMINHOS.veredito) {
  let t;
  try { t = readFileSync(veredito, 'utf8').trim(); } catch { return MENSAGEM.semConferencia; }
  if (t === 'limpo') return null;
  return t.startsWith('login') ? MENSAGEM.login : MENSAGEM.semConferencia;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const modo = process.argv[2];
  try {
    if (modo === 'antes') antes();
    else if (modo === 'depois') {
      const n = depois();
      console.log(n ? `login achado em ${n} arquivo(s): o que a IA deixou foi apagado` : 'limpo');
    } else if (modo === 'conferir') {
      const m = conferir();
      if (m) { console.log(m); process.exit(m === MENSAGEM.login ? 3 : 1); }
    } else { console.error('uso: sem-login.mjs antes|depois|conferir'); process.exit(2); }
  } catch (e) { console.error(`sem-login ${modo}: ${e.message}`); process.exit(1); }
}
