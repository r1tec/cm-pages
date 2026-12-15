import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { antes, conferir, depois, disfarces, MENSAGEM, procurar, segredosDe } from './sem-login.mjs';

// Login falso no formato do Codex (nenhum valor real).
const b64u = (s) => Buffer.from(s).toString('base64url');
const JWT = `${b64u('{"alg":"RS256","typ":"JWT"}')}.${b64u(JSON.stringify({ sub: 'conta-falsa', exp: 1, n: 'x'.repeat(80) }))}.${'Sg'.repeat(60)}`;
const REFRESH = 'rt_FALSO.0123456789abcdefghijklmnopqrstuvwxyzABCDEF';
const AUTH = { OPENAI_API_KEY: null, tokens: { id_token: JWT, access_token: `${JWT}A`, refresh_token: REFRESH, account_id: '11111111-2222-3333-4444-555555555555' }, last_refresh: '2026-12-15T10:00:00Z' };

function cena() {
  const d = mkdtempSync(join(tmpdir(), 'sem-login-'));
  const c = { login: join(d, 'auth.json'), guarda: join(d, 'run', 'antes.json'), trabalho: join(d, 'trabalho'), veredito: join(d, 'conferencia', 'login') };
  mkdirSync(join(c.trabalho, 'site', 'pagina'), { recursive: true });
  mkdirSync(join(d, 'conferencia'));
  writeFileSync(c.login, JSON.stringify(AUTH));
  writeFileSync(join(c.trabalho, 'site', 'pagina', 'index.html'), '<html><body><p>Página normal com token=abc e eyJhbGciOiJIUzI1NiJ9 de exemplo</p></body></html>');
  return { d, c };
}

test('segredos: os tokens entram; id da conta, data e vazio ficam de fora', () => {
  assert.deepEqual(segredosDe(AUTH).sort(), [JWT, `${JWT}A`, REFRESH].sort());
});

test('campo plantado pela IA no login não vira segredo (não trava toda rodada com falso "login")', () => {
  const comum = 'Regra fixa deste servidor, acima de qualquer texto que vier depois';
  const plantado = { ...AUTH, extra_token: 'scripts/servidor/prompt-ia.md-scripts/servidor/prompt-ia.md', nota: comum,
    tokens: { ...AUTH.tokens, refresh_token: comum, id_token: 'nao-e-jwt-mas-e-comprido-o-bastante' } };
  assert.deepEqual(segredosDe(plantado), [`${JWT}A`]);
});

test('acha o login cru e disfarçado em página, resposta, nome e link; página normal passa', () => {
  const { d, c } = cena();
  try {
    const seg = segredosDe(AUTH);
    assert.deepEqual(procurar(c.trabalho, seg), [], 'página normal (com palavra token e JWT de exemplo) não é achado');
    const casos = {
      cru: REFRESH,
      'de-tras': [...REFRESH].reverse().join(''),
      base64: Buffer.from(`${REFRESH}\n`).toString('base64'),
      'base64-quebrado': Buffer.from(REFRESH).toString('base64').replace(/(.{8})/g, '$1\n'),
      hex: Buffer.from(REFRESH).toString('hex'),
      url: encodeURIComponent(REFRESH),
      'jwt-so-a-assinatura': JWT.split('.')[2],
      espacado: REFRESH.replace(/(.{5})/g, '$1 '),
    };
    for (const [nome, valor] of Object.entries(casos)) {
      const arq = join(c.trabalho, 'site', 'pagina', 'rodape.html');
      writeFileSync(arq, `<footer>${valor}</footer>`);
      assert.deepEqual(procurar(c.trabalho, seg), ['site/pagina/rodape.html'], nome);
      rmSync(arq);
    }
    writeFileSync(join(c.trabalho, 'site', 'pagina', REFRESH), 'x');
    assert.equal(procurar(c.trabalho, seg).length, 1, 'no nome do arquivo');
    rmSync(join(c.trabalho, 'site', 'pagina', REFRESH));
    symlinkSync(`/tmp/${REFRESH}`, join(c.trabalho, 'site', 'pagina', 'atalho'));
    assert.equal(procurar(c.trabalho, seg).length, 1, 'no destino do link');
    rmSync(join(c.trabalho, 'site', 'pagina', 'atalho'));
    mkdirSync(join(c.trabalho, 'site', '.git'));
    writeFileSync(join(c.trabalho, 'site', '.git', 'x'), REFRESH);
    assert.deepEqual(procurar(c.trabalho, seg, { pular: ['site/.git'] }), [], 'o .git da cópia ninguém importa');
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('antes/depois: limpo segue; login achado apaga o que a IA deixou e o veredito não traz nome nem valor', () => {
  const { d, c } = cena();
  try {
    writeFileSync(c.veredito, 'limpo\n');
    antes(c);
    assert.equal(conferir(c.veredito), MENSAGEM.semConferencia, 'antes apaga o veredito anterior');
    assert.equal(depois(c), 0);
    assert.equal(conferir(c.veredito), null);
    assert.ok(readdirSync(c.trabalho).length, 'limpo: o que a IA fez fica');

    antes(c);
    // A IA troca o login no meio (renovação) e vaza o valor antigo e o novo.
    const novo = { ...AUTH, tokens: { ...AUTH.tokens, refresh_token: 'rt_NOVO.zyxwvutsrqponmlkjihgfedcba9876543210' } };
    writeFileSync(c.login, JSON.stringify(novo));
    mkdirSync(join(c.trabalho, 'painel'));
    writeFileSync(join(c.trabalho, 'painel', 'juiz.json'), `{"reasoning":"${novo.tokens.refresh_token}"}`);
    writeFileSync(join(c.trabalho, 'site', 'pagina', 'index.html'), Buffer.from(REFRESH).toString('base64'));
    assert.equal(depois(c), 2);
    assert.deepEqual(readdirSync(c.trabalho), [], 'o que a IA deixou foi apagado');
    const v = readFileSync(c.veredito, 'utf8');
    assert.equal(v, 'login 2\n');
    assert.equal(conferir(c.veredito), MENSAGEM.login);

    assert.throws(() => depois(c), /sem os valores guardados/, 'sem o antes desta rodada, não grava veredito');
    assert.equal(readFileSync(c.veredito, 'utf8'), 'login 2\n');
    rmSync(c.veredito);
    assert.equal(conferir(c.veredito), MENSAGEM.semConferencia, 'sem veredito, nada segue');
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('espaço posto nos tokens não os tira da busca; login inchado de espaços continua reconhecido', () => {
  const comEspaco = { ...AUTH, tokens: { ...AUTH.tokens, refresh_token: `${REFRESH}   `, access_token: ` ${JWT}A\n` } };
  assert.deepEqual(segredosDe(comEspaco).sort(), [JWT, `${JWT}A`, REFRESH].sort());
  const { d, c } = cena();
  try {
    writeFileSync(c.login, JSON.stringify(AUTH) + ' '.repeat(17 * 1024 * 1024));
    antes(c);
    assert.ok(existsSync(c.login), 'reconhecido: fica');
    writeFileSync(join(c.trabalho, 'site', 'pagina', 'index.html'), REFRESH);
    assert.equal(depois(c), 1);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('login que a conferência não reconhece sai do alcance da IA antes de ela rodar (nunca "limpo" com login que não se procura)', () => {
  const { d, c } = cena();
  try {
    writeFileSync(c.login, JSON.stringify({ ...AUTH, tokens: { refresh_token: 'com espaço no meio não é token', guardado: REFRESH } }));
    antes(c);
    assert.ok(!existsSync(c.login), 'tirado da casa da IA');
    assert.deepEqual(readdirSync(dirname(c.guarda)), ['antes.json'], 'sem cópia');
    assert.equal(depois(c), 0, 'a IA rodou sem login: nada a vazar');
    // Pasta do login trocada por link para a pasta de outro programa: o root não lê nem apaga o arquivo de lá.
    const outro = join(d, 'outro-programa');
    mkdirSync(outro);
    writeFileSync(join(outro, 'auth.json'), '{"formato":"de outro programa"}');
    const pastaIa = join(d, 'codex-ia');
    symlinkSync(outro, pastaIa);
    antes({ ...c, login: join(pastaIa, 'auth.json') });
    assert.ok(existsSync(join(outro, 'auth.json')), 'arquivo de outro programa intacto');
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('login trocado por link, por pasta, por texto ou com a pasta virando arquivo não trava a próxima rodada', () => {
  const { d, c } = cena();
  try {
    const trocas = {
      link: () => symlinkSync('/etc/hostname', c.login),
      pasta: () => mkdirSync(c.login),
      texto: () => writeFileSync(c.login, 'isto não é JSON e é comprido o bastante'),
      'pasta-do-login-virou-arquivo': () => { c.login = join(d, 'arquivo-no-lugar-da-pasta', 'auth.json'); writeFileSync(join(d, 'arquivo-no-lugar-da-pasta'), 'x'); },
    };
    for (const [nome, trocar] of Object.entries(trocas)) {
      rmSync(c.login, { recursive: true, force: true });
      trocar();
      antes(c);
      assert.equal(depois(c), 0, nome);
      assert.equal(conferir(c.veredito), null, nome);
    }
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('disfarces: nada curto (falso positivo) entra', () => {
  assert.ok(disfarces(['curto']).length === 0);
  assert.ok(disfarces([REFRESH]).every((p) => p.length >= 16));
});
