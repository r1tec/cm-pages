# Rotinas do servidor de páginas

Item 122 (14/12/2026). Mesmo modelo dos pedidos do Raí (`PEDIDOS-RAI.md`): o usuário `paginas` tem as chaves, confere e
grava; a IA (`paginas-ia`) não tem chave nenhuma. O `executor.sh` chama as duas quando a fila de pedidos está vazia.

| Rotina | Programa | Liga com (em `/etc/cm-pages/executor.env`) |
|---|---|---|
| Aprovação das mudanças do designer | `scripts/servidor/design.mjs` | `ROTINA_DESIGN=1` |
| Decisão de terça (08h) da IA líder de teste | `scripts/servidor/lider.mjs` | `ROTINA_LIDER=1` |

As duas nascem desligadas. **Nunca ligue aqui com a automação igual do Mac ligada.**

- Registro: `/home/paginas/logs/rotinas.log`; estado em `/home/paginas/logs/rotinas/`.
- Ver a decisão de um teste sem gravar: `node scripts/servidor/lider.mjs simular <test_id>`.
- Rodar já um teste só (grava e avisa): `node scripts/servidor/lider.mjs --agora <test_id>`.
- Revisar e avisar um PR na mão (não publica): `node scripts/servidor/design.mjs revisar <número>`.
- `ia.sh` e `provar-fronteira.sh` só mudam no servidor reinstalando (`scripts/servidor/instalar.sh`).

## Página desafiante nova (`desafiante.mjs`)

Roda dentro da rotina da IA líder. Teste com `ai_policy.auto_pages` que ficou sem desafiante entra na fila
(`logs/rotinas/desafiantes.json`); a IA remonta só o formato do `index.html` da campeã, o `conferir_desafiante.py`
recusa a página inteira se algo diferir, e o executor publica em `<funil>/<N>/` com noindex e abre a tarefa
(`designer_task`). Uma pendente por teste. Três tentativas; depois avisa o dono.

## Limites conhecidos

- Desafiante no piso (10%) com ordem de descer: a porta recusa e nada muda; o resumo diz isso.
- A medição mensal cobre só as chances e o intervalo; aderência, dinheiro e LTV não.
- Enquanto uma rotina roda, um pedido de página novo espera (até 45 min numa terça com painel).
- Na página nova, a conferência não enxerga mudança de cor ou tamanho que só atrapalhe a leitura: quem aprova olha a página.
- O "15% ou mais" é orientação para a IA e para quem aprova; a conferência só exige que algum bloco mude de lugar.
- Também não enxerga um invólucro que use uma classe da campeã que esconde.
