# Investigação — por que a mudança de página pedida ao Raí demora, e o jeito mais simples e seguro

Data: 14/12/2026. Método: tribunal (Claude e GPT investigaram cada um do zero, um conferiu o outro no código, juiz
Claude decidiu conferindo no código). Pedido do dono: "Precisamos mesmo de um programa? como eliminar essa burocracia
com segurança?".

## Resposta

- A demora não vem das travas de segurança. Vem de duas esperas: o relógio que só olha a fila a cada 2 minutos
  (espera de 16 a 111 s nos pedidos da tarde, mediana 87 s) e a segunda IA montando o site e tirando fotos para trocar
  uma frase (68 dos 104 s dela no pedido medido).
- O programa que guarda a senha do site precisa ficar: é ele que impede uma conversa qualquer de publicar ou apagar
  página. "O próprio Raí edita e publica" foi derrubado pelos dois modelos.
- "Trocar a frase sem IA" não resolveria o pedido que motivou tudo: no arquivo a frase estava em minúsculas e a página
  a mostrava em maiúsculas por estilo; a IA precisou mexer no estilo também.
- O que os dois sustentam: acordar o executor na hora e dar à IA um roteiro curto na cópia de aprovação (sem ler as
  regras inteiras, montar o site nem fotografar). Tempo esperado da mensagem à prévia: ~45 a 65 s, contra 141 s hoje.
  É estimativa; não foi medido.

## Como funciona hoje

1. A pessoa escreve ao Raí (chat do app ou Slack). O Raí não tem arquivos, terminal nem senha do site: só grava o
   pedido no Raiz1, que confere a permissão de quem pediu (7 s no pedido medido).
2. O executor do servidor (usuário com as senhas do site) olha a fila a cada 2 minutos (23 s de espera no pedido medido).
3. Ele entrega uma cópia do site a uma segunda IA, que roda num usuário sem as senhas. Ela edita só a cópia (104 s:
   17 s lendo regras e trocando a frase, 70 s montando o site e tirando fotos, o resto conferindo).
4. O executor importa só a pasta da página, recusa código e arquivo fora do lugar, publica, confere no ar, guarda a
   versão no Git (6 s).

Peças que ficam e o que cada uma impede: VEREDITO.md seção 3 (permissão no registro do pedido, identidade fora do
texto, porta do banco por empresa, nível decidido no banco, usuário das senhas separado da IA, filtro de importação,
conferência de link de compra, endereço novo só com 404, travas contra rodada dupla, commit por pedido, conferência no
ar). Burocracia sem risco barrado: o relógio de 2 min; a IA ler as regras inteiras, montar o site e fotografar na
cópia de aprovação; o preparo que a IA faz e o executor descarta.

## O que não se sabe

- O tempo real do desenho novo: só cronometrando o mesmo pedido depois das mudanças.
- Se vale tirar a segunda IA de vez (ferramenta estreita) ou só enxugá-la: medir a IA curta primeiro.
- Se a exceção "direto no ar" continua: decisão do dono.
- Se o botão "Publicar esta versão" deve virar chamada direta, sem passar pela conversa: decisão do dono.

## Defeitos vistos de passagem

- **Corrigido em 14/12 (alta):** arquivar a cópia de aprovação tirava do ar a página oficial. Agora tira só a cópia.
- **Corrigido em 14/12 (alta):** pedido na cópia de aprovação podia mudar e publicar a oficial (só a orientação da IA
  segurava). Agora o código recusa qualquer arquivo fora da pasta da cópia, em qualquer nível, inclusive dono.
- Abertos, médios: no nível dono não há conferência de link de compra; o detector de link só vê `pay.*`; `git fetch`
  que falha não para a rodada; o FTP não confere o certificado; pedido de empresa sem executor fica até 7 dias na fila.
- Abertos, baixos: VEREDITO.md seção 4.

## Trilha

docs/tribunal/pedidos-rapidos-2026-12-14/ — ALVO.md, medicao-drb.md, INVESTIGACAO-claude.md, INVESTIGACAO-gpt.md,
CONFERENCIA-claude.md, CONFERENCIA-gpt.md, VEREDITO.md (58 afirmações: 46 provadas pelos dois, 2 por um, 7 contraditas
em parte, 3 em aberto). Conferente GPT rodou como gpt-6-astra, esforço low (recibo do Orca).
