// Contrato do cookie r1_origem (ORIGEM_JS do estatico.py, lido pelo checkout Raiz1), junto do repasse (CHECKOUT_JS).
// Sem rede: document/location simulados. Rodar: node scripts/testar-origem.cjs
const {readFileSync} = require('node:fs');
const {execFileSync} = require('node:child_process');
const {join} = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const py = readFileSync(join(__dirname, '..', 'estatico.py'), 'utf8');
const bloco = nome => py.match(new RegExp(nome + ' = """<script[^>]*>([\\s\\S]*?)<\\/script>'))[1];
const origem = execFileSync('python3', ['-c', 'from estatico import ORIGEM_JS; print(ORIGEM_JS)'],
  {cwd: join(__dirname, '..'), encoding: 'utf8'});
const js = bloco('CHECKOUT_JS') + '\n' + origem.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];

function run({host = 'contemmagia.com.br', search = '', cookie = '', hrefs = ['https://pay.contemmagia.com.br/c/mpg']} = {}) {
  const sets = [];
  const links = hrefs.map(h => { const at = {href: h}; return {getAttribute: k => at[k], setAttribute: (k, v) => { at[k] = v; }, at}; });
  const document = {
    readyState: 'complete', get cookie() { return cookie; },
    set cookie(v) { sets.push(v); },
    querySelectorAll: () => links, addEventListener() {},
  };
  const location = {search, hostname: host, href: `https://${host}/mpg/${search}`};
  vm.runInNewContext(js, {document, location, window: {open() {}}, URL, URLSearchParams, String, Date});
  return {sets, links};
}
function parse(set) {
  const [pair, ...attrs] = set.split(';');
  const value = decodeURIComponent(pair.slice('r1_origem='.length));
  return {q: new URLSearchParams(value), attrs};
}

// 1) campanha paga grava o cookie no formato do contrato
{
  const {sets, links} = run({search: '?utm_source=FB&utm_medium=pago&utm_campaign=MPG_B&utm_content=ad1&fbclid=XYZ&nome=Maria'});
  assert.equal(sets.length, 1);
  const {q, attrs} = parse(sets[0]);
  assert.equal(q.get('utm_campaign'), 'MPG_B');
  assert.equal(q.get('utm_content'), 'ad1');
  assert.equal(q.get('fbclid'), 'XYZ');
  assert.equal(q.get('p'), '/c/mpg');
  assert.ok(Math.abs(Number(q.get('ts')) - Date.now()) < 5000);
  assert.equal(q.get('nome'), null, 'só chaves de origem, nada pessoal');
  for (const a of ['max-age=604800', 'path=/', 'domain=.contemmagia.com.br', 'SameSite=Lax', 'Secure']) assert.ok(attrs.includes(a), a);
  // repasse para o botão continua igual (todos os parâmetros, sem sobrescrever os do link)
  assert.match(links[0].at.href, /utm_campaign=MPG_B/);
  assert.match(links[0].at.href, /nome=Maria/);
  assert.equal(links[0].at.target, '_blank');
}
// 2) só fbclid já conta como campanha paga
assert.equal(run({search: '?fbclid=ABC'}).sets.length, 1);
// 3) visita sem campanha paga não mexe no cookie (UTM de atendimento, orgânico, sem nada)
assert.equal(run({search: '?utm_source=chat_site&utm_medium=ia_atendimento'}).sets.length, 0);
assert.equal(run({search: ''}).sets.length, 0);
assert.equal(run({search: '?trk_src=teste_a'}).sets.length, 0);
// 4) vários botões: caminhos sem repetir; link fora do checkout fica de fora
{
  const {sets} = run({search: '?utm_campaign=X', hrefs: ['https://pay.contemmagia.com.br/c/mpg', 'https://pay.contemmagia.com.br/c/mpg?x=1', 'https://pay.contemmagia.com.br/c/mpg50']});
  assert.equal(parse(sets[0]).q.get('p'), '/c/mpg,/c/mpg50');
}
// 5) domínio .com.br de três rótulos e subdomínio
assert.ok(run({host: 'www.contemmagia.com.br', search: '?utm_content=a'}).sets[0].includes('domain=.contemmagia.com.br'));
// 6) Voltar pela bio repassa o canal ao botão sem substituir ou renovar o cookie.
for (const search of ['?utm_source=ig&utm_medium=social&utm_content=link_in_bio&fbclid=novo',
  '?utm_source=ig&utm_medium=social&utm_content=link_in_bio&utm_campaign=123456',
  '?utm_source=bio_edu&fbclid=novo','?utm_source=bio_edu&utm_medium=organico']) {
  const {sets,links} = run({search});
  assert.deepEqual(sets, []);
  assert.equal(new URL(links[0].at.href).search, search);
}
assert.equal(run({search:'?utm_source=bio_edu&utm_campaign=123456&utm_content=789012'}).sets.length,1);
assert.deepEqual(run({search:'?fbclid=novo',hrefs:[]}).sets, []);
// 7) O link copiado mantém o cookie existente. Em outro navegador, pode guardar
// o par explícito que chegou na URL e continuar a usar os mesmos botões.
const r1j = '0e52cdef-334f-4016-8f60-c332ac2eb763';
const paga = '?utm_campaign=123456&utm_content=789012';
const copiada = paga + '&r1j=' + r1j;
assert.equal(run({search:copiada, cookie:'outro=1; r1_origem=anterior'}).sets.length,0);
assert.equal(run({search:copiada}).sets.length,1);
assert.equal(run({search:'?fbclid=novo&r1j='+r1j}).sets.length,0);
assert.equal(run({search:paga, cookie:'r1_origem=anterior'}).sets.length,1);
console.log('ok testar-origem: 7 casos');
