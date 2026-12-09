# B4 — Piloto de páginas de perguntas sobre Exu (texto para aprovação)

Item 81, plano `PLANO-seo-geo-2026-12-09.md`. **Texto aprovado pelo Raphael em 09/12/2026 ("sim") e publicado.** Fonte das páginas: as pastas `exu-e-do-mal/`, `quem-e-exu/`, `como-agradar-exu/`, `exu-em-casa/`; mudança de texto se faz no `index.html` delas.

## Em linguagem simples

São 4 páginas curtas que respondem às perguntas que mais aparecem no Google sobre Exu, escritas na voz do Edu. Cada uma termina com um convite para o Guia de Magias com Exu. A página de venda não ganha link para elas; elas entram na home, no mapa do site e no llms.txt. Para aprovar: ler as 4 e responder "sim" ou dizer o que muda.

## Por que Exu (MCE)

- Produto mais vendido nos últimos 90 dias: 12.171 vendas (MPG 7.257, DRB 6.823, BCE 5.286), banco de produção, consulta de 09/12/2026.
- Muita pergunta no Google (sugestões reais, `scripts/palavras_chave.py`, 09/12): "quem é exu", "quem é exu na umbanda", "exu é do mal", "exu é do mal ou do bem", "como agradar exu", "como agradar exu em casa", "oferenda para exu".
- Toda afirmação vem do guia do produto (`guia-mce-1.md`, PDF Magias com Exu Ed.1, Notion, 27/03/2026) e das regras de marca (`marca-identidade-e-valores.md`). Nenhum passo a passo, receita de padê, ponto riscado ou oração das magias do guia aparece (regra do produto).

## Linha de base (antes de publicar)

- Search Console: sem acesso nesta sessão (conta operacoes@raiz1.com.br). Fica pendente puxar antes de publicar: cliques e consultas de 90 dias do domínio.
- Banco (do plano, 09/12): desde 19/10, 16 vendas orgânicas (13 Google, 3 Bing); IA desde 01/06: 2 vendas com `utm_source=chatgpt.com`. MCE nos últimos 90 dias: 3 vendas com rótulo orgânico ou IA.
- Meta do plano: orgânico + IA acima de ~5 vendas/mês em 3–6 meses; medir 90 dias.

## Decisões a confirmar (com recomendação)

1. **Endereços.** Recomendo `contemmagia.com.br/exu-e-do-mal/`, `/quem-e-exu/`, `/como-agradar-exu/`, `/exu-em-casa/`: são as palavras que as pessoas buscam (o motor só aceita endereço de um nível).
2. **Assinatura.** Recomendo "Edu Parmeggiani, Sacerdote de Culto Ancestral", como no guia.
3. **Grupo na home.** Recomendo um grupo novo "Perguntas sobre Exu", abaixo dos produtos.

## Ajustes técnicos para depois do sim (não mudam o texto)

- O `seo.py` hoje marca toda página com `seo.json` como produto à venda (`Product`) e exige o campo `produto`. Página de pergunta precisa de marcação de artigo (`Article`, autor Edu) sem `Product`: ajuste pequeno no `seo.py`.
- O link da página de pergunta para `/mce/` tem que levar junto a origem da visita (`utm_source`/`utm_medium`); sem isso o rótulo orgânico/IA se perde no clique e a medição de 90 dias não enxerga nada.
- Visual: mesma identidade do site (home/sobre), escuro e terroso, sem botão de compra direto (o convite leva à página de venda, que tem o checkout).

---

## Página 1 — /exu-e-do-mal/

**Título no Google:** Exu é do mal? A verdade que te esconderam sobre Exu
**Descrição:** Te ensinaram a ter medo de Exu. Entenda de onde veio a ideia de que Exu é do mal, o que ele é de verdade e por que ele cobra postura, não medo.

# Exu é do mal?

Não. E eu sei que talvez você tenha crescido ouvindo o contrário.

Muita gente foi ensinada a sentir medo de Exu. Disseram que ele era o "diabo", o "oposto de Deus", a sombra que deveria ser evitada. Esse medo criou um abismo entre você e a força mais vital e necessária do universo: o Movimento.

## O Diabo é um personagem de outra história

O Diabo é um personagem da mitologia cristã. Nas teologias africanas, de onde vem o nome Exu, não existe essa briga de "Deus contra o Diabo", de "Bem Absoluto contra Mal Absoluto". O universo é entendido a partir de equilíbrio e movimento.

## Então de onde veio a fama?

Quando os colonizadores chegaram à África e viram o culto a Exu, não entenderam nada. Viram uma energia que lidava com sexo (fertilidade), que não aceitava desaforo (justiça), que era irreverente e livre. Para uma mente reprimida, tudo o que era livre, sexual e poderoso só podia ser "coisa do demônio".

Foi aí que demonizaram Exu. Colocaram chifres, rabo e tridente. O tridente, aliás, é símbolo de poder e direção (é o tridente de Netuno e de Shiva), e na África Exu nunca usou tridente.

## Exu é neutro, como a eletricidade

Exu não é "mau". Exu é neutro, assim como a eletricidade. Ela pode iluminar a sua casa ou te dar um choque. A energia é a mesma; o que muda é o fundamento de quem mexe no fio.

Exu cobra quem deve. Paga quem merece. E abre caminho para quem tem coragem. Isso não é maldade. Isso é Lei.

## Exu é justiça, e isso pede ética

Trabalhar com Exu pede responsabilidade, clareza de intenção e respeito. Ele pode defender os inocentes e cobrar os injustos, mas sempre pelas Leis que governam o todo. Por isso eu ensino: alinhe seu pedido a princípios éticos e esteja disposto a aceitar o resultado mais justo, que nem sempre é o que o seu ego quer.

## Medo ou respeito?

Exu não respeita quem tem medo dele. Exu respeita quem tem postura. Ele não quer a sua submissão; ele quer a sua parceria. Não tenha medo de Exu, mas também não seja imprudente: trabalhe com confiança respeitosa e sinceridade.

## Perguntas rápidas

**Exu é o mesmo que o Diabo?** Não. O Diabo é da mitologia cristã; Exu vem das teologias africanas, onde não existe a guerra entre bem e mal absolutos.

**Exu faz mal às pessoas?** Exu é justiça e equilíbrio. Ele cobra quem deve e defende quem merece. O que cada um faz com essa força depende do fundamento e da ética de quem pede.

**Preciso ter medo de Exu?** Não. Precisa ter postura e respeito.

---

**Quer aprender a trabalhar com Exu com segurança e fundamento?** No Guia de Magias com Exu eu explico quem é Exu sem o medo que te ensinaram, os fundamentos da magia ancestral e 8 magias completas, com passo a passo, ética e cuidados. [Conhecer o Guia de Magias com Exu →](/mce/)

*Edu Parmeggiani, Sacerdote de Culto Ancestral. Laroyê!*

---

## Página 2 — /quem-e-exu/

**Título no Google:** Quem é Exu? Orixá e Exu Ancestral, a diferença
**Descrição:** Exu Orixá e Exu de trabalho não são a mesma coisa. Entenda quem é Exu, por que ele é o princípio do movimento e qual Exu pode entrar na sua casa.

# Quem é Exu?

Exu é o princípio do Movimento. Sem Exu, o axé (a energia vital) fica parado. Sem Exu, a semente não rompe a terra, o dinheiro não circula, a ideia não vira projeto, o desejo não vira beijo.

Ele é o Mensageiro que traduz a linguagem dos homens para os ouvidos dos Deuses. E é o Ancestral que te conecta às suas raízes e ao seu poder.

Mas hoje o nome Exu carrega muita informação. Para entender quem é o Exu que se apresenta na sua vida, é preciso separar duas coisas que muita gente confunde.

## Exu Orixá

O Exu Orixá é o princípio cósmico. É a energia primordial da comunicação e do movimento no Universo, uma Potência Divina, a força que mantém os átomos girando.

## Exu Ancestral (Exu de trabalho)

O Exu Ancestral é um espírito que já viveu na Terra. Ele já teve corpo, já teve nome, já sentiu fome, frio, medo, raiva e amor. Ele entende a dor humana porque já foi humano.

Esses espíritos ganharam o "título" de Exu no mundo espiritual. Eles trabalham na vibração de Exu.

## Por que essa diferença muda tudo

O Exu Ancestral é família. Ele não é uma força da natureza distante e intocável: é um antepassado (mesmo que não seja de sangue, é de afinidade espiritual) que escolheu trabalhar perto de você.

É por isso que ele pode entrar na sua casa. Ele entende as regras da convivência humana. Sabe o que é precisar de dinheiro para pagar o aluguel, sofrer por amor, proteger a família. E quer a sua vitória, porque a sua vitória é a evolução dele também.

Essa é a base do trabalho com Exu dentro do Culto aos Ancestrais, que é o caminho que eu ensino: não dogmático, que não exige que você abandone a sua religião nem a sua identidade.

## Exu Tranca-Ruas, Exu Veludo, Exu 7 Cadeados…

Cada Exu tem seu nome, sua forma de trabalhar e seu ponto riscado, que funciona como a "assinatura" dele no astral. Ao chamar um Exu, diga a saudação e chame pelo nome, se souber: "Laroyê Exu Tranca-Ruas, Mojubá!".

## Perguntas rápidas

**Exu é Orixá?** Existe o Exu Orixá, princípio cósmico do movimento, e o Exu Ancestral, espírito que já viveu na Terra e trabalha na vibração de Exu.

**Qual é a saudação de Exu?** "Laroyê Exu!". Na Umbanda, responde-se "Exu é Mojubá!".

**Exu é de qual religião?** O nome vem das teologias africanas. Na Escola, eu ensino o trabalho com Exu pelo Culto aos Ancestrais, que não é exclusivo de nenhuma religião.

---

**Quer conhecer o seu Exu Ancestral e trabalhar com ele em casa?** O Guia de Magias com Exu explica a diferença entre Orixá e Ancestral, os fundamentos e 8 magias completas para proteção, abertura de caminhos, prosperidade e mais. [Conhecer o Guia de Magias com Exu →](/mce/)

*Edu Parmeggiani, Sacerdote de Culto Ancestral. Laroyê!*

---

## Página 3 — /como-agradar-exu/

**Título no Google:** Como agradar Exu: oferendas, velas e saudação
**Descrição:** Cachaça, padê, vela vermelha e preta: o que Exu gosta, o que cada elemento significa e os cuidados de quem entrega uma oferenda com respeito.

# Como agradar Exu

Antes de qualquer coisa: você não faz as coisas só porque alguém mandou. Você faz entendendo os porquês. Exu é famoso por apreciar oferendas fartas, mas cada elemento tem um fundamento.

## Velas: vermelho e preto

A vela representa a luz e o elemento fogo de Exu, e é um ponto de concentração de energia. As cores tradicionais são o vermelho e o preto, muitas vezes numa vela de duas cores.

O vermelho é a energia dinâmica, o calor, a vitalidade de Exu. O preto é o mistério, o poder de transmutação e de quebrar demandas nocivas. Numa vela de duas cores, a energia segue a ordem da queima: a cor de cima queima primeiro.

Não achou vela colorida? Use vela branca. Ao acender, mentalize o pedido, chame Exu e peça licença: "Laroyê Exu!". A chama é um farol no astral.

## Padê: a comida de Exu

O padê é uma oferenda feita de farinha (geralmente de mandioca) com azeite de dendê, e normalmente pimenta. A farinha representa o axé da terra e o nosso próprio corpo. O dendê traz calor, vitalidade e movimento. A pimenta acelera, esquenta o que está parado e corta inveja e mau-olhado.

Tradicionalmente, todo trabalho para Exu começa "dando um padê", nem que seja um pouquinho de farofa de dendê no chão.

## Bebida e fumo

A bebida mais clássica é a cachaça, a predileta de Exu: ela esquenta a oferenda e traz alegria. Alguns Exus apreciam vinho tinto, champanhe ou conhaque, conforme a orientação da espiritualidade. A bebida é para Exu, não para você: ofereça no copo ou despeje no solo.

Charuto, cigarrilha ou cigarro de boa qualidade também agradam. A fumaça comunica e purifica. Não fuma? Deixe o charuto aceso perto da oferenda.

## Outros elementos

Mel (para prosperidade e adoçar caminhos), ovo (vida nova), pimentas frescas, cebola roxa e alho (limpeza), chaves, cadeados e fitas vermelhas. Não precisa usar tudo de uma vez: escolha conforme a finalidade. Imagem de Exu também não é obrigatória; eu mesmo não tenho imagens no meu altar.

## Os cuidados de quem entrega

- **Prepare-se antes:** tome um banho de ervas de proteção ou faça uma defumação.
- **Dia e hora:** tradicionalmente, a segunda-feira e a noite. Mas não se limite: Exu responde em outro dia também.
- **Na rua, não olhe para trás** depois de entregar. Olhar para trás é dúvida e enfraquece a magia.
- **Descarte direito** o que sobrar e não reaproveite material orgânico de um trabalho para outro.
- **Guarde segredo** dos seus trabalhos: a discrição protege a energia.
- **Fale de coração.** Exu valoriza a fala sincera e espontânea.

## Perguntas rápidas

**Qual o dia de Exu?** Tradicionalmente a segunda-feira, de preferência à noite. Mas Exu responde em outros dias também.

**Qual a cor da vela de Exu?** Vermelho e preto. Sem vela colorida, use branca.

**Qual a bebida de Exu?** A cachaça é a mais clássica.

---

**Quer as magias completas, com materiais e passo a passo?** No Guia de Magias com Exu estão a firmeza de proteção do lar, padês para abertura de caminhos, emprego, descarrego e prosperidade, e mais, com ética e cuidados. [Conhecer o Guia de Magias com Exu →](/mce/)

*Edu Parmeggiani, Sacerdote de Culto Ancestral. Laroyê!*

---

## Página 4 — /exu-em-casa/

**Título no Google:** Posso ter Exu em casa? Firmeza, assentamento e cuidado
**Descrição:** Dá para cultuar Exu dentro de casa sem medo. Entenda a diferença entre firmeza e assentamento, o gesto mais simples de todos e como cuidar do seu espaço.

# Posso ter Exu em casa?

Pode. E não precisa ter medo de acender uma vela na sua sala.

O Exu com quem você se relaciona em casa é o Exu Ancestral: um espírito que já viveu na Terra, que entende as regras da convivência humana e que escolheu trabalhar perto de você. É por isso que ele pode entrar na sua casa.

## Assentamento não é firmeza

Assentar um Exu é fixar a energia dele num espaço, criando um elo duradouro. O assentamento funciona como morada do Exu e, geralmente, é feito por sacerdotes, com um recipiente de elementos consagrados. Para quem está começando, não é comum fazer assentamento complexo sem orientação.

A firmeza é como um mini-assentamento temporário. Pode ser só uma vela acesa regularmente num lugar, com um copo de bebida e elementos básicos, para firmar a conexão e a proteção de Exu. Um exemplo: acender uma vela vermelha e preta do lado de fora da porta uma vez por semana, com um copo de cachaça ao lado. O gesto diz "Exu, vigia meu lar".

## O gesto mais simples: Omí Tútú

Uma das firmezas mais básicas é o Omí Tútú, de origem iorubá, que quer dizer "água fria". De manhã, você joga um pouco de água fresca no chão da porta, pedindo licença e acalmando as energias de Exu guardião da casa, para "esfriar" e equilibrar o movimento do dia.

## Como cuidar do espaço de Exu

Trate esse lugar com respeito. Não deixe acumular lixo ou bagunça onde você oferta Exu. Mantenha os objetos limpos e, de tempos em tempos, energizados: acendendo velas e rezando ali.

E comece por você. As magias com Exu se praticam primeiro em você e na sua casa; magia para outras pessoas pede preparação e cuidados especiais.

## Postura, não medo

Seus ancestrais não sobreviveram a guerras, fomes e tragédias para que você vivesse uma vida pequena, com medo de acender uma vela na sua sala. Exu não quer a sua submissão; quer a sua parceria. Não tenha medo, mas também não seja imprudente: confiança respeitosa e sinceridade.

## Perguntas rápidas

**Preciso de terreiro para cultuar Exu?** Para uma firmeza simples em casa, não. Assentamento, sim, costuma ser feito por sacerdote.

**Preciso ter imagem de Exu?** Não. Eu mesmo não tenho imagens no meu altar.

**Exu protege a casa?** A firmeza na entrada de casa é justamente o pedido "Exu, vigia meu lar".

---

**Quer firmar Exu em casa do jeito certo?** O Guia de Magias com Exu traz a Magia de Firmeza com Exu para Proteção do Lar, com materiais e passo a passo, e mais 7 magias completas. [Conhecer o Guia de Magias com Exu →](/mce/)

*Edu Parmeggiani, Sacerdote de Culto Ancestral. Laroyê!*

---

## Conferência de marca feita

- Sem "resultado garantido", "vai curar", "macumba", "negativo" (usado "nocivo"). "Diabo/demônio" só para desmontar a demonização (permitido pela regra de marca).
- Nenhum tema de saúde nas 4 páginas; nenhuma promessa de resultado.
- Nenhum preço, data ou bônus no texto (mudam; ficam na página de venda).
