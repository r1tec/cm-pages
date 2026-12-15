// node --test scripts/servidor/ouvinte.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INTERVALO_MS, partida } from './ouvinte.mjs';

test('ouvinte: rajada de avisos vira uma partida agora e uma só no fim do intervalo', () => {
  let agora = 1_000_000;
  const partidas = [];
  const agendados = [];
  const acordar = partida((m) => partidas.push(m), () => agora, (fn, ms) => { agendados.push({ fn, ms }); return agendados.length; });
  assert.equal(acordar('ligou'), true);
  agora += 1000;
  for (let i = 0; i < 50; i++) assert.equal(acordar('pedido'), false);
  assert.deepEqual(partidas, ['ligou']);
  assert.equal(agendados.length, 1); // 50 avisos dentro do intervalo: uma partida agendada só
  assert.equal(agendados[0].ms, INTERVALO_MS - 1000);
  agora += INTERVALO_MS;
  agendados[0].fn();
  assert.deepEqual(partidas, ['ligou', 'pedido']);
  agora += INTERVALO_MS;
  assert.equal(acordar('pedido'), true);
  assert.equal(partidas.length, 3);
});
