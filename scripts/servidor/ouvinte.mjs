#!/usr/bin/env node
// Ouvinte do aviso de pedido de página (docs/BRIEF-previa-livre-2026-12-14.md, build 4). Usuário `paginas`, unidade
// cm-pages-ouvinte.service. Mantém uma ligação de SAÍDA com o Realtime do Supabase (nenhuma porta de entrada no servidor)
// no canal `site-pages:<empresa>`; a edge do Raí emite ali um aviso vazio quando um pedido entra na fila. A cada aviso, e ao
// (re)ligar, dá a partida no executor (`systemctl start`, liberado pela regra 50-cm-pages-ia.rules). O executor esvazia a
// fila; o relógio de 30 min fica como rede de segurança.
// O aviso não traz dado e não é confiável por si: qualquer um com a chave publicável poderia emitir um. Por isso ele só
// ACORDA o executor (que confere a fila pela porta com a chave da máquina), e no máximo uma partida a cada 10 s.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';

const CONF = JSON.parse(readFileSync(new URL('../../config/rai-pedidos.json', import.meta.url), 'utf8'));
const TOPICO = `realtime:site-pages:${CONF.empresa}`;
const ENDERECO = `wss://${CONF.projeto}.supabase.co/realtime/v1/websocket?apikey=${encodeURIComponent(CONF.chave_publica)}&vsn=1.0.0`;
export const INTERVALO_MS = 10_000;
const log = (t) => console.log(`${new Date().toISOString()} ${t}`);

// Rajada de avisos vira uma partida; o que chega dentro do intervalo agenda uma só, no fim dele.
export function partida(iniciar, agora = () => Date.now(), agendar = setTimeout) {
  let ultima = -Infinity;
  let agendada = null;
  return function acordar(motivo) {
    const falta = ultima + INTERVALO_MS - agora();
    if (falta > 0) {
      agendada ??= agendar(() => { agendada = null; acordar(motivo); }, falta);
      return false;
    }
    ultima = agora();
    iniciar(motivo);
    return true;
  };
}

const acordar = partida((motivo) => execFile('systemctl', ['start', '--no-block', 'cm-pages-executor.service'],
  (e) => log(e ? `partida do executor falhou: ${e.message}` : `executor acordado (${motivo})`)));

let espera = 1000;
function ligar() {
  const ws = new WebSocket(ENDERECO);
  let ref = 1;
  let batida = null;
  let ouvindo = false;
  const enviar = (topic, event, payload = {}) => ws.send(JSON.stringify({ topic, event, payload, ref: String(ref++) }));
  ws.onopen = () => {
    enviar(TOPICO, 'phx_join', { config: { broadcast: { self: false }, presence: { key: '' }, private: false } });
    batida = setInterval(() => enviar('phoenix', 'heartbeat'), 25_000);
  };
  ws.onmessage = (m) => {
    let d;
    try { d = JSON.parse(m.data); } catch { log('mensagem do canal sem JSON (ignorada)'); return; }
    if (d.topic !== TOPICO) return;
    if (d.event === 'phx_reply' && d.payload?.status === 'ok' && !ouvindo) {
      ouvindo = true;
      espera = 1000;
      log(`ouvindo ${TOPICO}`);
      acordar('ligou'); // o que entrou na fila enquanto a ligação estava caída
    } else if (d.event === 'broadcast') {
      acordar('pedido');
    } else if (d.event === 'phx_error' || d.event === 'phx_close' || (d.event === 'phx_reply' && d.payload?.status === 'error')) {
      log(`canal fechou: ${JSON.stringify(d.payload ?? {}).slice(0, 200)}`);
      ws.close();
    }
  };
  ws.onerror = (e) => log(`erro na ligação: ${e?.message ?? 'sem detalhe'}`);
  ws.onclose = () => {
    clearInterval(batida);
    log(`ligação caiu; religo em ${espera / 1000} s`);
    setTimeout(ligar, espera);
    espera = Math.min(espera * 2, 60_000);
  };
}

const isMain = process.argv[1] && new URL(import.meta.url).pathname === process.argv[1];
if (isMain) {
  if (!CONF.chave_publica) { console.error('config/rai-pedidos.json sem chave_publica'); process.exit(1); }
  ligar();
}
