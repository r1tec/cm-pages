# Cookie `r1_origem` — origem paga guardada 7 dias (04/12/2026)

Ordem do dono (04/12/2026): "Pode construir entregar e publicar". Plano no Raiz1: `docs/PLANO-rastreio-origem.md` (build 4).

**Para que serve:** quem chega por anúncio e só compra depois (pelo chat, pelo WhatsApp, pela recuperação ou em outra aba) continua com a venda ligada ao anúncio. O checkout do Raiz1 lê o cookie quando a URL do checkout não traz campanha paga.

**Contrato** (lado da página em `estatico.py`, `ORIGEM_JS`, acrescentado a toda página com link do checkout por `estatico.com_origem` na saída do `otimizar.py`):
- Grava quando a URL traz `fbclid`, `utm_campaign` ou `utm_content`. A volta por `bio_edu` ou `ig/social/link_in_bio` só substitui a origem se trouxer um novo par numérico de campanha e anúncio. O clique na bio não reinicia os sete dias. O botão continua levando a marca da bio ao checkout.
- Nas páginas espelhadas de eduparmeggiani.com, uma entrada com os dois IDs numéricos vai por 302 para a mesma rota em contemmagia.com.br, com a consulta intacta. Assim a página e o checkout compartilham o domínio do cookie mesmo se a cliente sair antes de abrir o checkout. A regra fica no bloco do Edu (`python3 raiz.py --publicar-edu`), com cópia anterior.
- Valor: `encodeURIComponent` de uma query string com as chaves de origem presentes (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `fbclid`, `trk_src`), mais `ts` (hora em ms) e `p` (caminhos dos links do checkout da página, separados por vírgula, ex.: `/c/mpg`). Nenhum dado pessoal.
- Domínio raiz (`.contemmagia.com.br`, mesma regra de rótulos do PageView antecipado), `path=/`, `max-age=604800`, `SameSite=Lax`, `Secure`.
- É um bloco separado do repasse de parâmetros (`CHECKOUT_JS` ou o script embutido na página): o repasse não muda.

**Teste:** `node scripts/testar-origem.cjs`.
**Volta:** retirar `com_origem` do `otimizar.py` e republicar as páginas.
