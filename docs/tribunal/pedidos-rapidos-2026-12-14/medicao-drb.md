# Medição real — pedido 49413196 (alterar drb_aprovacao), 14/12/2026, horário de Brasília

Fontes: tabela `public.team_agent_message` e `public.user_audit_log` (Supabase), log do executor
`/home/paginas/logs/20261214-180606.log` no servidor, sessão do Codex da IA
`/home/paginas-ia/.codex/sessions/2026/12/14/rollout-2026-12-14T18-06-09-01a27660-....jsonl` (lida pelo coordenador;
servidor não acessível a você).

| Hora | O que aconteceu | Fonte |
|---|---|---|
| 18:05:36 | Dono escreve no chat do app: "trocar a frase VEJA O QUE VOCÊ TERÁ NAS MÃOS: por Veja o que você terá EM mãos" | team_agent_message (role user) |
| 18:05:43 | Raí grava o pedido (tipo alterar, página drb_aprovacao) | user_audit_log action team_agent.run.pedir_pagina |
| 18:05:48 | Raí responde "está na fila, só na cópia de aprovação" | team_agent_message (role assistant) |
| 18:06:06 | Relógio do executor roda (a cada 2 min, minutos pares), acha 1 pedido | log do executor |
| 18:06:07 | Pedido marcado em execução; entrada pronta para a IA | user_audit_log team_agent.pagina.em_execucao; log |
| 18:06:10–18:06:27 | IA lê AGENTS.md, .claude/CLAUDE.md, docs/PEDIDOS-RAI.md, a página (75.692 bytes), acha e troca a frase | sessão Codex |
| 18:06:32–18:06:59 | IA monta uma cópia local do site com `preparar.py` | sessão Codex |
| 18:07:00–18:07:41 | IA escreve um script de prévia, tira fotos a 390 px de largura e olha as fotos (duas rodadas) | sessão Codex |
| 18:07:48–18:07:50 | IA confere hash e termina | sessão Codex |
| 18:07:51 | IA saiu com 0; controlador importa 1 arquivo (drb_aprovacao/index.html) | log do executor |
| 18:07:57 | Publicado por FTP, push feito, concluído | log; user_audit_log team_agent.pagina.publicado |

Total da mensagem ao "publicado": 2 min 21 s. Consumo da IA nesse pedido: 647 mil tokens de entrada (616 mil em cache),
3.730 de saída. A IA roda como `codex` com modelo gpt-6.2-sol, esforço medium (unidade cm-pages-ia.service).

O painel de prévia do app consulta o andamento a cada 5 s enquanto há pedido em curso
(`src/components/team-agent/andamentoDaPagina.ts` INTERVALO_DO_ANDAMENTO_MS = 5000, em origin/main do Raiz1).

Outros pedidos do mesmo dia (de "em execução" a "publicado"): 15:20:07→15:21:33 (criar página, 86 s); 15:24:07→15:25:13
(criar cópia de aprovação, 66 s); 15:44:07→15:45:52 (trocar, 105 s); 15:48:07→15:48:14 (desfazer, roda sem IA, 7 s);
15:54:07→15:54:49 (criar página, 42 s); 16:06:07→16:07:00 (alterar cópia de aprovação, 53 s).
