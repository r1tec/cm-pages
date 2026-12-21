"""GTM por interação ou até cinco segundos, conforme autorização de desempenho."""
import re
import json
from html.parser import HTMLParser
from pathlib import Path

GTM_ID = "GTM-P629X98"
GTM_IMMEDIATE_SCRIPT = (
    "<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':"
    "new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],"
    "j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src="
    "'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);"
    "})(window,document,'script','dataLayer','" + GTM_ID + "');</script>"
)
GTM_SCRIPT = (
    "<script>(function(){window.dataLayer=window.dataLayer||[];var l=false;"
    "function go(){if(l)return;l=true;"
    + GTM_IMMEDIATE_SCRIPT.removeprefix("<script>").removesuffix("</script>")
    + "}['scroll','mousemove','touchstart','click','keydown'].forEach(function(e){"
    "addEventListener(e,go,{once:true,passive:true})});setTimeout(go,5000);})();</script>"
)
GTM_HEAD = "<!-- Google Tag Manager -->\n" + GTM_SCRIPT + "\n<!-- End Google Tag Manager -->\n"


CONFIG_CHAVES = {"meta_pageview_antecipado": bool, "meta_envio_leve": bool, "oferta": str,
                 "jornada_checkout": bool}


def _configuracao(pasta):
    config = Path(pasta) / "rastreamento.json"
    if not config.exists():
        return {}
    data = json.loads(config.read_text(encoding="utf-8"))
    if (not isinstance(data, dict) or "meta_pageview_antecipado" not in data
            or set(data) - set(CONFIG_CHAVES)
            or any(type(v) is not CONFIG_CHAVES[k] for k, v in data.items())):
        raise ValueError("rastreamento.json: esperado meta_pageview_antecipado booleano; "
                         "opcionais meta_envio_leve e jornada_checkout (booleanos) e oferta (texto)")
    if data.get("oferta") is not None and not data["oferta"].strip():
        raise ValueError("rastreamento.json: oferta vazia")
    return data


def meta_antecipado_na_pagina(pasta):
    """Retorna False ou a configuração do carregador (dict, verdadeiro)."""
    data = _configuracao(pasta)
    if not data.get("meta_pageview_antecipado"):
        return False
    cfg = {}
    if data.get("meta_envio_leve"):
        cfg["envio_leve"] = True
    if data.get("oferta"):
        cfg["oferta"] = data["oferta"]
    return cfg or {"antecipado": True}


# Dentro da função anônima do repasse. Nenhum estado em cookies ou storage.
JORNADA_UUID = r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"
JORNADA_BASE = r"""
 var slug='__SLUG__', route='/__ROUTE__', journey=null, clicked=false;
 function checkout(x){
   return x.origin==='https://'+H && !x.username && !x.password && x.pathname.replace(/\/$/,'')==='/c/'+slug;
 }
 function uuid(){
   if(crypto.randomUUID)return crypto.randomUUID();
   var b=crypto.getRandomValues(new Uint8Array(16));
   b[6]=(b[6]&15)|64; b[8]=(b[8]&63)|128;
   return Array.from(b,function(v,i){
     return ([4,6,8,10].indexOf(i)>=0?'-':'')+('0'+v.toString(16)).slice(-2);
   }).join('');
 }
 function record(stage,url){
   try{
     if(!journey || (stage==='click' && clicked))return;
     var x=new URL(url), q=x.searchParams, ambiguous=false;
     if(stage==='click'){
       if(!checkout(x))return;
       clicked=true;
     }
     function values(k){
       var a=q.getAll(k);
       if(a.some(function(v){return v!==a[0]}))ambiguous=true;
       return a;
     }
     function id(k){
       var a=values(k);
       if(!a.length || !a[0])return null;
       if(!/^[0-9]{5,24}$/.test(a[0])){ambiguous=true;return null}
       return a.every(function(v){return v===a[0]})?a[0]:null;
     }
     var campaign=id('utm_campaign'), ad=id('utm_content'), fbclid=values('fbclid').some(Boolean);
     var body=JSON.stringify({slug:slug,journey:journey,stage:stage,campaign:campaign,
                              ad:ad,fbclid:fbclid,ambiguous:ambiguous});
     var endpoint='https://iuqedjnslzmghbokmxov.supabase.co/functions/v1/track-page-journey';
     try{
       if(navigator.sendBeacon(endpoint,new Blob([body],{type:'text/plain'})))return;
     }catch(e){}
     fetch(endpoint,{method:'POST',body:body,keepalive:true,credentials:'omit'}).catch(function(){});
   }catch(e){}
 }
"""

JORNADA_ROTA_AB = r"""
   // No teste A/B, a filha numérica pode aparecer na rota da mãe. O porteiro
   // define a base exata da filha no mesmo domínio antes de entregar o HTML.
   var path=location.pathname.replace(/\/$/,'');
   var child=/^(\/[^/]+)\/[0-9]+$/.exec(route);
   if((location.origin==='https://contemmagia.com.br'||location.origin==='https://eduparmeggiani.com') &&
      (path===route||(child&&path===child[1]&&document.baseURI===location.origin+route+'/'))){
""".lstrip('\n')

JORNADA_JS = JORNADA_BASE + r"""
 function publishJourney(){
   try{
     var params=location.search.slice(1).split('&').filter(function(part){
       return part && !new URLSearchParams(part).has('r1j');
     });
     params.push('r1j='+journey);
     history.replaceState(history.state,'',location.pathname+'?'+params.join('&')+location.hash);
   }catch(e){}
 }
 try{
""" + JORNADA_ROTA_AB + r"""
     var carried=new URLSearchParams(location.search).getAll('r1j');
     if(!__BIO__ && carried.length===1 && /__UUID__/.test(carried[0])){
       journey=carried[0];
     }else{
       journey=uuid();
       if(!__BIO__){
         record('page',location.href);
         // O cookie lê a chegada antes de incluirmos o ID na URL copiável.
         if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',publishJourney,{once:true});
         else publishJourney();
       }
     }
   }
 }catch(e){}
""".replace('__UUID__', JORNADA_UUID)


class _Destinos(HTMLParser):
    """Usa âncoras reais, sem contar comentários, CSS ou exemplos em scripts."""
    def __init__(self):
        super().__init__()
        self.slugs = set()

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            m = re.fullmatch(r'https://pay\.contemmagia\.com\.br/c/([a-z0-9][a-z0-9_-]*)/?(?:[?#].*)?',
                             dict(attrs).get('href') or '')
            if m:
                self.slugs.add(m[1])


def _jornada_para(script, slug, rota, bio):
    return script.replace('__SLUG__', slug).replace('__ROUTE__', rota).replace('__BIO__', bio)


def atualizar_jornada_publicada(html, rota):
    """Atualiza exclusivamente o observador em uma das versões publicadas."""
    destinos = _Destinos()
    destinos.feed(html)
    if len(destinos.slugs) != 1 or html.count('track-page-journey') != 1:
        raise ValueError(f"{rota}: jornada ausente ou duplicada")
    slug, = destinos.slugs
    bio = 'true' if '<script data-origem-bio>' in html else 'false'
    atual = _jornada_para(JORNADA_JS, slug, rota, bio)
    if html.count(atual) == 1:
        return html

    inicio_antigo = "     journey=uuid();\n     if(!__BIO__)record('page',location.href);\n   }\n }catch(e){}\n"
    anterior = JORNADA_BASE + ' try{\n' + JORNADA_ROTA_AB + inicio_antigo
    rota_exata = JORNADA_ROTA_AB[JORNADA_ROTA_AB.index('   if((location.origin='):]
    rota_exata = rota_exata.replace(
        "path===route||(child&&path===child[1]&&document.baseURI===location.origin+route+'/')",
        "location.pathname===route||location.pathname===route+'/'")
    anterior_rota = anterior.replace(JORNADA_ROTA_AB, rota_exata)
    # Os originais de MPG/BCE tinham o funil como rota, sem variável separada.
    anteriores = [anterior, anterior_rota]
    if rota == slug and bio == 'false':
        anteriores.append(anterior_rota.replace(", route='/__ROUTE__'", '').replace(
            "location.pathname===route||location.pathname===route+'/'",
            "location.pathname==='/'+slug||location.pathname==='/'+slug+'/'").replace('if(!__BIO__)', ''))
    # Antes da normalização do checkout, também havia versões com caminho exato.
    anteriores += [s.replace(r"x.pathname.replace(/\/$/,'')", "x.pathname") for s in anteriores]
    for modelo in anteriores:
        conhecido = _jornada_para(modelo, slug, rota, bio)
        if html.count(conhecido) == 1:
            return html.replace(conhecido, atual, 1)
    raise ValueError(f"{rota}: observador da versão no ar não reconhecido")


# Links nativos continuam nativos. A bio já seleciona a origem e tem outros destinos.
JORNADA_NATIVA = r"""
 if(!journey)return;
 function decorate(a){
   try{
     var x=new URL(a.href);
     if(!checkout(x))return;
     if(!__BIO__)new URLSearchParams(location.search).forEach(function(v,k){
       if(/^(utm_(source|medium|campaign|content|term|id|source_platform|creative_format|marketing_tactic)|fbclid|gclid|gbraid|wbraid|msclkid|ttclid|trk_src|trk_sck)$/.test(k)
          &&!x.searchParams.has(k))x.searchParams.set(k,v);
     });
     x.searchParams.set('r1j',journey);
     a.href=x.toString();
     return a.href;
   }catch(e){}
 }
 document.querySelectorAll('a[href]').forEach(decorate);
 document.addEventListener('click',function(e){
   if(e.defaultPrevented||clicked)return;
   var a=e.target.closest&&e.target.closest('a[href]');
   var n=a&&decorate(a);
   if(!n)return;
   if(__BIO__)record('page',location.href);
   record('click',n);
 });
"""


def instalar_gtm_comercial(html, pasta):
    """Só uma página com checkout reconhecido recebe o carregador do site."""
    if Path(pasta).name.endswith('_aprovacao'):
        return html
    destinos = _Destinos()
    destinos.feed(html)
    if not destinos.slugs:
        return html
    if set(re.findall(r'\bGTM-[A-Z0-9]{5,}\b', html)) - {GTM_ID}:
        raise ValueError("Container GTM de outra origem. Revisar importação.")
    if not any(GTM_ID in s and 'gtm.start' in s and 'googletagmanager.com/gtm.js' in s
               for s in re.findall(r'<script\b[^>]*>.*?</script\s*>', html, re.I | re.S)):
        if len(re.findall(r'</head\s*>', html, re.I)) != 1:
            raise ValueError("Página de venda precisa de um único head para instalar o GTM")
        html = re.sub(r'</head\s*>', lambda m: GTM_HEAD + m[0], html, count=1, flags=re.I)
    return html


def instrumentar_jornada(html, pasta):
    """A rota da página pode ser uma variante. O funil é o destino do checkout."""
    config = _configuracao(pasta)
    if config.get("jornada_checkout") is False:
        return html
    pasta = Path(pasta)
    rota = '/'.join(pasta.parts[-2:]) if pasta.name.isdigit() else pasta.name
    if rota.endswith('_aprovacao'):
        return html
    destinos = _Destinos()
    destinos.feed(html)
    if not destinos.slugs and not config.get("jornada_checkout"):
        return html
    if (len(destinos.slugs) != 1 or not re.fullmatch(r"[a-z0-9][a-z0-9_-]*(?:/[0-9]+)?", rota)
            or 'track-page-journey' in html):
        raise ValueError("Jornada exige rota válida, um checkout e nenhum observador anterior")
    slug, = destinos.slugs
    bio = 'true' if '<script data-origem-bio>' in html else 'false'
    jornada = _jornada_para(JORNADA_JS, slug, rota, bio)
    inicio = "var H='pay.contemmagia.com.br';"
    scripts = [m for m in re.finditer(r"<script\b[^>]*>.*?</script>", html, re.S)
               if inicio in m.group()]
    if not scripts and not config.get("jornada_checkout"):
        if html.count('</body>') != 1 or re.search(r'\bopen\s*\(', html):
            raise ValueError("Navegação do checkout não reconhecida")
        nativo = '<script>(function(){' + inicio + jornada + JORNADA_NATIVA.replace('__BIO__', bio)
        return html.replace('</body>', nativo + '})();</script>\n</body>')
    if len(scripts) != 1:
        raise ValueError("Repasse do checkout ausente ou ambíguo para a jornada")
    script = scripts[0]
    func, var = ('u', 'x') if 'function u(url)' in script.group() else ('withUtms', 'u')
    repasse = f"if(!{var}.searchParams.has(k)){var}.searchParams.set(k,v)"
    retorno = f"return {var}.toString()"
    clique = "open(n,'_blank','noopener')"
    if any(script.group().count(k) != 1 for k in
           (inicio, f"function {func}(url)", repasse, retorno, f"var n={func}(a.getAttribute('href')||a.href)", clique)):
        raise ValueError("Repasse do checkout ausente ou ambíguo para a jornada")
    novo = script.group().replace(inicio, inicio + jornada)
    novo = novo.replace(repasse, repasse.replace('if(', "if(k!=='r1j'&&"))
    novo = novo.replace(retorno, f"if(journey&&checkout({var})){var}.searchParams.set('r1j',journey);" + retorno)
    novo = novo.replace(clique, clique + ";record('click',n)")
    return html[:script.start()] + novo + html[script.end():]


def normalizar_gtm(html, *, imediato=False, meta_antecipado=False):
    """Substitui somente o script do container conhecido, preservando o restante."""
    if imediato and meta_antecipado:
        raise ValueError("Escolha GTM imediato ou piloto Meta antecipado")
    scripts = list(re.finditer(r"<script\b[^>]*>.*?</script\s*>", html, re.I | re.S))
    matches = [m for m in scripts if GTM_ID in m.group()
               and "googletagmanager.com/gtm.js" in m.group()
               and "gtm.start" in m.group()]
    if len(matches) > 1:
        raise ValueError("Mais de um carregador GTM: revisar para não duplicar eventos")
    if not matches:
        if meta_antecipado:
            raise ValueError("Piloto Meta exige exatamente um carregador GTM conhecido")
        return html
    m = matches[0]
    script = GTM_IMMEDIATE_SCRIPT if imediato else GTM_SCRIPT
    if meta_antecipado:
        bootstrap = Path(__file__).with_name("meta-pageview-antecipado.js").read_text(encoding="utf-8")
        cfg = meta_antecipado if isinstance(meta_antecipado, dict) else {}
        cfg = {k: v for k, v in cfg.items() if k in ("envio_leve", "oferta")}
        prefixo = ("window.__cmMetaCfg=" + json.dumps(cfg, ensure_ascii=False).replace("<", "\\u003c")
                   + ";\n") if cfg else ""
        script = "<script>" + prefixo + bootstrap + "\n" + GTM_SCRIPT.removeprefix("<script>")
    return html[:m.start()] + script + html[m.end():]
