// Rode python3 preparar.py para mpg, bce, bce/2 e gdp/2 antes de node scripts/testar-jornada.mjs.
// Executa o script final isolado, sem carregar pixels nem abrir o checkout.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const endpoint = 'https://iuqedjnslzmghbokmxov.supabase.co/functions/v1/track-page-journey';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const cm = 'https://contemmagia.com.br';
const edu = 'https://eduparmeggiani.com';
const pay = 'https://pay.contemmagia.com.br';

async function visita(script, entrada, links, modo = 'beacon', crypto = webcrypto, baseURI = entrada) {
  const botoes = links.map(href => ({
    href, getAttribute(k) { return this[k]; }, setAttribute(k, v) { this[k] = v; },
    closest() { return this; },
  }));
  const abertos = [], tentativas = [], envios = [], listeners = {};
  const location = new URL(entrada), state = {teste:'variante'}, trocas = [];
  runInNewContext(script, {
    location, crypto, URL, URLSearchParams, Blob,
    history: {state, replaceState(estado, titulo, url) {
      assert.equal(estado, state);
      assert.equal(titulo, '');
      trocas.push(url);
      location.href = new URL(url,location).href;
    }},
    document: { readyState: 'complete', baseURI, querySelectorAll: () => botoes },
    addEventListener(k, fn) { listeners[k] = fn; },
    open(...args) { abertos.push(args); },
    navigator: { sendBeacon(url, blob) {
      tentativas.push([url, blob.type]);
      if (modo === 'bloqueado') throw Error('bloqueado');
      if (modo === 'recusa') return false;
      envios.push(blob.text());
      return true;
    } },
    fetch(url, options) {
      envios.push({url, ...options});
      if (modo === 'bloqueado') throw Error('bloqueado');
      return Promise.reject(Error('sem conexão'));
    },
  });
  for (const target of botoes) {
    let cancelado = false;
    listeners.click({target, preventDefault() { cancelado = true; }});
    assert.ok(cancelado);
    assert.deepEqual(abertos.at(-1), [target.href, '_blank', 'noopener']);
  }
  assert.equal(abertos.length, links.length);
  assert.deepEqual(tentativas, envios.map(() => [endpoint, 'text/plain']));
  const eventos = (await Promise.all(envios)).map(envio => {
    if (typeof envio === 'string') return JSON.parse(envio);
    const {body, ...opcoes} = envio;
    assert.deepEqual(opcoes, {url: endpoint, method: 'POST', credentials: 'omit', keepalive: true});
    return JSON.parse(body);
  });
  return {eventos, urls: abertos.map(([url]) => new URL(url)), copiavel:location.href, trocas};
}

for (const slug of ['mpg', 'bce']) {
  const html = readFileSync(new URL('../.build/' + slug + '/index.html', import.meta.url), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(m => m[1]).filter(s => s.includes(endpoint));
  assert.equal(scripts.length, 1);
  const [script] = scripts, checkout = pay + '/c/' + slug;
  const links = [...html.matchAll(/<a\b[^>]* href="(https:\/\/pay\.contemmagia\.com\.br[^"]*)"/g)].map(m => m[1]);
  assert.ok(links.length > 0 && links.every(href => href === checkout));
  const entrada = '/' + slug + '?utm_campaign=123456&utm_content=987654&fbclid=privado&r1j=velho&utm_term=a%20b#oferta';
  const ids = new Set();
  for (const origem of [cm, edu]) {
    for (const modo of ['beacon', 'recusa', 'bloqueado']) {
      const {eventos, urls, copiavel, trocas} = await visita(script, origem + entrada, links, modo);
      const journey = eventos[0].journey;
      assert.match(journey, uuid);
      assert.ok(!ids.has(journey));
      ids.add(journey);
      assert.equal(copiavel, origem + entrada.replace('&r1j=velho','').replace('#oferta','&r1j='+journey+'#oferta'));
      assert.equal(trocas.length, 1);
      assert.deepEqual(eventos, ['page', 'click'].map(stage => ({
        slug, journey, stage, campaign:'123456', ad:'987654', fbclid:true, ambiguous:false,
      })));
      for (const url of urls) {
        assert.deepEqual(url.searchParams.getAll('r1j'), [journey]);
        url.searchParams.delete('r1j');
        assert.equal(url.href, checkout + '?utm_campaign=123456&utm_content=987654&fbclid=privado&utm_term=a+b');
      }
      const retorno = await visita(script, copiavel, links, modo);
      assert.deepEqual(retorno.trocas, []);
      assert.deepEqual(retorno.eventos, [eventos[1]]);
      assert.ok(retorno.urls.every(url => url.searchParams.get('r1j') === journey));
    }
  }
  const novaCampanha = await visita(script, cm + '/' + slug + '?utm_campaign=654321&utm_content=123456', links);
  assert.equal(novaCampanha.eventos[0].campaign, '654321');
  assert.ok(!ids.has(novaCampanha.eventos[0].journey));
  const repetida = await visita(script, cm + entrada.replace('r1j=velho', 'r1j='+[...ids][0]+'&r1j='+[...ids][0]), links);
  assert.equal(repetida.eventos[0].stage, 'page');
  assert.ok(!ids.has(repetida.eventos[0].journey));
  assert.deepEqual(new URL(repetida.copiavel).searchParams.getAll('r1j'), [repetida.eventos[0].journey]);
  const {eventos, urls} = await visita(script, cm + '/' + slug +
    '/?utm_campaign=12345&utm_campaign=67890&utm_content=texto&fbclid=',
    [checkout + '?utm_campaign=99999&utm_campaign=99999&utm_content=12345&r1j=antigo#final'],
    'beacon', {getRandomValues: webcrypto.getRandomValues.bind(webcrypto)});
  const journey = eventos[0].journey;
  assert.match(journey, uuid);
  assert.deepEqual(eventos, [
    {slug, journey, stage:'page', campaign:null, ad:null, fbclid:false, ambiguous:true},
    {slug, journey, stage:'click', campaign:'99999', ad:'12345', fbclid:false, ambiguous:false},
  ]);
  assert.equal(urls[0].hash, '#final');
  assert.deepEqual(urls[0].searchParams.getAll('r1j'), [journey]);
  for (const origem of [cm + '/' + slug + '/2', 'https://lp.eduparmeggiani.com/' + slug,
                         'https://contemmagia.com.br.invalid/' + slug]) {
    const teste = await visita(script, origem, links);
    assert.equal(teste.eventos.length, 0);
    assert.equal(teste.urls[0].href, checkout);
  }
  const outros = await visita(script, cm + entrada, [checkout + '/extra', pay + '/c/outro',
    checkout.replace('https:', 'http:'), checkout.replace('.br/', '.br.invalid/'),
    checkout.replace('.br/', '.br:444/'), checkout.replace('//', '//user@')]);
  assert.equal(outros.eventos.length, 1);
  assert.ok(outros.urls.every(url => !url.searchParams.has('r1j')));
  const semCrypto = await visita(script, cm + entrada, links, 'beacon', {});
  assert.equal(semCrypto.eventos.length, 0);
  assert.equal(semCrypto.urls[0].searchParams.get('utm_campaign'), '123456');
  console.log(slug, links.length, 'botões OK nos dois domínios, com e sem telemetria');
}

// O teste A/B entrega a filha no endereço da original, com <base href="/slug/2/">.
for (const slug of ['gdp', 'bce']) {
  const html = readFileSync(new URL('../.build/_filhas/' + slug + '/2/index.html', import.meta.url), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(m => m[1]).filter(s => s.includes(endpoint));
  assert.equal(scripts.length, 1);
  const links = [...html.matchAll(/<a\b[^>]* href="(https:\/\/pay\.contemmagia\.com\.br[^"]*)"/g)]
    .map(m => {
      const url = new URL(m[1]);
      url.searchParams.set('trk_src', 'pt-teste123');
      return url.href;
    });
  assert.ok(links.length);
  const pai = cm + '/' + slug, filha = pai + '/2/';
  for (const entrada of [pai, pai + '/', filha]) {
    const {eventos, urls, copiavel} = await visita(scripts[0], entrada + '?utm_campaign=123456&utm_content=987654&fbclid=teste#comprar',
      links, 'beacon', webcrypto, filha);
    assert.deepEqual(eventos.map(e => e.stage), ['page', 'click'], entrada);
    assert.match(eventos[0].journey, uuid);
    assert.equal(eventos[0].journey, eventos[1].journey);
    const retorno = await visita(scripts[0], copiavel, links, 'beacon', webcrypto, filha);
    assert.deepEqual(retorno.eventos, [eventos[1]]);
    assert.deepEqual(retorno.trocas, []);
    assert.equal(new URL(copiavel).hash, '#comprar');
    for (const u of urls) {
      assert.deepEqual(u.searchParams.getAll('r1j'), [eventos[0].journey]);
      assert.equal(u.searchParams.get('trk_src'), 'pt-teste123');
      assert.equal(u.searchParams.get('utm_campaign'), '123456');
      assert.equal(u.searchParams.get('utm_content'), '987654');
      assert.equal(u.searchParams.get('fbclid'), 'teste');
    }
  }
  for (const [entrada, base] of [[pai, pai], [pai, pai + '/3/'], [pai, filha.replace(cm, edu)],
                                [cm + '/fora/', filha], [pai + '/3/', filha]]) {
    const {eventos, urls} = await visita(scripts[0], entrada, links, 'beacon', webcrypto, base);
    assert.equal(eventos.length, 0);
    assert.ok(urls.every(u => !u.searchParams.has('r1j')));
  }
  console.log(slug, links.length, 'botões OK na filha e na entrada do teste A/B');
}
