/* Chrome real, perfil descartável e CDP em pipes locais. Toda requisição é
 * recusada, exceto o documento sintético. O proxy fechado também cobre popups
 * e serviços fora do alvo do DevTools. Nunca remover o sandbox do Chrome. */
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';

const {entrada, rota, marca, links, bio, html} = JSON.parse(readFileSync(0, 'utf8'));
// A mesma sonda também acompanha espelhos com o observador anterior.
const urlCopiavel = !bio && html.includes('function publishJourney(){');
const [chrome, perfil] = process.argv.slice(2);
const browser = spawn(chrome, [
  '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--disable-component-update', '--disable-extensions',
  '--proxy-server=http://127.0.0.1:0', '--proxy-bypass-list=<-loopback>',
  '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-quic',
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
  '--user-data-dir=' + perfil, '--remote-debugging-pipe', 'about:blank',
], {stdio: ['ignore','ignore','ignore','pipe','pipe']});
let seq = 0, sessionId, carga, esperado, buffer = '';
const pendentes = new Map();
function enviar(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pendentes.set(id, {resolve,reject});
    browser.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
  });
}
const body = Buffer.from(html).toString('base64');
const responseHeaders = [
  {name:'Content-Type', value:'text/html; charset=utf-8'},
  {name:'Content-Security-Policy', value:"sandbox allow-scripts allow-same-origin; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'"},
  {name:'Cache-Control', value:'no-store'},
];
browser.stdio[4].setEncoding('utf8').on('data', trecho => {
  buffer += trecho;
  let i;
  while ((i = buffer.indexOf('\0')) !== -1) {
    const {id, result, error, method, params} = JSON.parse(buffer.slice(0,i));
    buffer = buffer.slice(i+1);
    if (id) {
      const p = pendentes.get(id);
      if (error) p.reject(Error(error.message)); else p.resolve(result);
      pendentes.delete(id);
    } else if (method === 'Fetch.requestPaused') {
      const {requestId,resourceType,request} = params;
      if (resourceType === 'Document' && request.url === esperado) {
        esperado = null;
        enviar('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders,body});
      } else enviar('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
    } else if (method === 'Page.loadEventFired') carga?.();
  }
});

// Executado no documento antes do primeiro script da página.
function instalar(bloqueado) {
  const eventos = [], aberturas = [];
  window.open = url => { aberturas.push(String(url)); };
  navigator.sendBeacon = (url,blob) => {
    if (bloqueado) throw Error('coleta bloqueada');
    eventos.push(blob.text().then(body => ({url,body})));
    return true;
  };
  window.fetch = async (url,opts) => {
    if (bloqueado) throw Error('coleta bloqueada');
    eventos.push({url,body:opts.body});
    return new Response();
  };
  const provarClique = async indice => {
    const links = [...document.querySelectorAll('a[href]')].filter(
      a => a.href.startsWith('https://pay.contemmagia.com.br/'));
    const a = links[indice];
    let nativo;
    window.addEventListener('click', e => {
      if (!e.defaultPrevented) nativo = a.href;
      e.preventDefault(); // evita a navegação real depois dos handlers da página
    }, {once:true});
    if (a) a.click();
    return {total:links.length, entrada:location.href, base:document.baseURI, eventos:await Promise.all(eventos),
      destinos:nativo ? [...aberturas,nativo] : aberturas};
  };
  Object.defineProperty(window,'provarClique',{value:provarClique});
}
const ids = new Set();
const endpoint = 'https://iuqedjnslzmghbokmxov.supabase.co/functions/v1/track-page-journey';
function exigir(ok, erro) { if (!ok) throw Error(erro); }

async function provar(indice, campanha, bloqueado, transportado = null) {
  const url = new URL(entrada);
  url.search = campanha;
  esperado = url.href;
  const carregou = new Promise(resolve => { carga = resolve; });
  const nav = await enviar('Page.navigate',{url:esperado});
  exigir(!nav.errorText, 'carregamento recusado');
  await carregou;
  exigir(esperado === null, 'documento não interceptado');
  const {result} = await enviar('Runtime.evaluate', {
    expression:'window.provarClique('+indice+')', awaitPromise:true,returnByValue:true,
  });
  const r = result.value;
  exigir(r, 'página sem resposta ao clique');
  exigir(r.total === links.length, 'botões mudaram ao carregar');
  if (url.pathname.replace(/\/$/, '') !== '/'+rota)
    exigir(r.base === url.origin+'/'+rota+'/', 'base da variante incorreta');
  exigir(r.destinos.length === 1, 'o clique precisa navegar uma vez');
  const destino = new URL(r.destinos[0]), original = new URL(links[indice]);
  const q = destino.searchParams, id = q.get('r1j');
  exigir(q.getAll('r1j').length === 1 && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(id)
    && (transportado ? id === transportado : !ids.has(id)), 'r1j ausente, inválido ou repetido');
  ids.add(id);
  const copiavel = new URL(r.entrada);
  if (!urlCopiavel) {
    exigir(copiavel.href === url.href, 'entrada do clique divergente');
  } else {
    exigir(copiavel.searchParams.getAll('r1j').length === 1 && copiavel.searchParams.get('r1j') === id,
      'r1j ausente na URL copiável');
    url.searchParams.set('r1j',id);
    copiavel.searchParams.sort();
    url.searchParams.sort();
    exigir(copiavel.href === url.href, 'URL copiável alterou a rota, a campanha ou o fragmento');
  }
  const esperadoQ = original.searchParams;
  if (bio && campanha) {
    esperadoQ.delete('utm_source');
    esperadoQ.delete('utm_medium');
  }
  for (const [k,v] of url.searchParams)
    if (k !== 'r1j' && !esperadoQ.has(k)) esperadoQ.set(k,v);
  esperadoQ.set('r1j',id);
  if (marca !== null) esperadoQ.set('trk_src',marca);
  q.sort();
  esperadoQ.sort();
  exigir(destino.href === original.href, 'destino, oferta, fragmento ou parâmetros divergiram');
  if (bloqueado) return;
  const etapas = transportado ? ['click'] : ['page','click'];
  exigir(r.eventos.length === etapas.length, 'esperados os eventos '+etapas.join(' e '));
  for (const [i,stage] of etapas.entries()) {
    const params = stage === 'click' ? q : url.searchParams;
    const {url:alvo,body} = r.eventos[i];
    const evento = {slug:original.pathname.slice(3).replace(/\/$/,''),journey:id,stage,
      campaign:params.get('utm_campaign'),ad:params.get('utm_content'),
      fbclid:!!params.get('fbclid'),ambiguous:false};
    exigir(alvo === endpoint && isDeepStrictEqual(JSON.parse(body),evento), 'evento '+stage+' incorreto');
  }
}

let caso = 'inicialização';
let encerrando = false;
browser.on('exit', () => {
  if (!encerrando) {
    console.error(rota, caso, 'Chrome encerrou antes da prova');
    process.exitCode = 1;
    clearTimeout(timer);
  }
});
const timer = setTimeout(() => {
  console.error(rota, caso, 'tempo excedido');
  browser.kill('SIGKILL');
  process.exitCode = 1;
}, 45000);
try {
  const {targetId} = await enviar('Target.createTarget',{url:'about:blank'});
  ({sessionId} = await enviar('Target.attachToTarget',{targetId,flatten:true}));
  await enviar('Page.enable');
  await enviar('Fetch.enable');
  const paga = 'utm_source=ig&utm_medium=cpc&utm_campaign=123456&utm_content=987654&utm_term=a%20b&fbclid=teste&r1j=antigo';
  for (const bloqueado of [false,true]) {
    const source = '('+instalar.toString()+')('+bloqueado+')';
    const {identifier} = await enviar('Page.addScriptToEvaluateOnNewDocument',{source});
    for (const [canal,campanha] of Object.entries(bloqueado ? {bloqueio:paga} : {
      anuncio:paga,direta:'',busca:'utm_source=google&utm_medium=organic',
      bio:'utm_source=bio_edu&utm_medium=organico',whatsapp:'utm_source=whatsapp',email:'utm_medium=email'
    })) {
      const mobile = ['anuncio','whatsapp','bio'].includes(canal);
      await enviar('Emulation.setDeviceMetricsOverride', {
        mobile, width:mobile ? 390 : 1440, height:mobile ? 844 : 900, deviceScaleFactor:1,
      });
      for (let i=0; i<links.length; i++) {
        caso = canal+', botão '+(i+1);
        await provar(i,campanha,bloqueado);
      }
    }
    if (!bloqueado && urlCopiavel) {
      caso = 'retorno pela URL copiada';
      const transportado = [...ids][0];
      const retorno = new URLSearchParams(paga);
      retorno.set('r1j',transportado);
      await provar(0,retorno.toString(),false,transportado);
    }
    await enviar('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  }
  console.log(rota, links.length, 'botões OK em', ids.size, 'percursos isolados');
} catch (e) {
  console.error(rota,caso,e.message);
  process.exitCode = 1;
} finally {
  encerrando = true;
  clearTimeout(timer);
  browser.kill();
}
