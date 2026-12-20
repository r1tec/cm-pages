"""GTM por interação ou até cinco segundos, conforme autorização de desempenho."""
import re
import json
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


# Dentro da mesma função anônima do repasse. Nenhum estado em cookies ou storage.
JORNADA_JS = r"""
 var slug='__SLUG__', journey=null, clicked=false;
 function checkout(x){
   return x.origin==='https://'+H && !x.username && !x.password && x.pathname==='/c/'+slug;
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
 try{
   if((location.origin==='https://contemmagia.com.br'||location.origin==='https://eduparmeggiani.com') &&
      (location.pathname==='/'+slug||location.pathname==='/'+slug+'/')){
     journey=uuid();
     record('page',location.href);
   }
 }catch(e){}
"""


def instrumentar_jornada(html, pasta):
    """Exige o repasse real em um único script e registra a URL entregue a open."""
    if not _configuracao(pasta).get("jornada_checkout"):
        return html
    slug = Path(pasta).name
    if slug not in ("mpg", "bce") or f'href="https://pay.contemmagia.com.br/c/{slug}"' not in html:
        raise ValueError("Jornada sem página e checkout correspondentes")
    inicio = "<script>(function(){var H='pay.contemmagia.com.br';"
    scripts = [m for m in re.finditer(r"<script\b[^>]*>.*?</script>", html, re.S)
               if m.group().startswith(inicio)]
    repasse = "if(!x.searchParams.has(k))x.searchParams.set(k,v)"
    retorno = "return x.toString()"
    clique = "open(n,'_blank','noopener')"
    if len(scripts) != 1 or any(scripts[0].group().count(k) != 1 for k in
                                ("function u(url)", repasse, retorno, "var n=u(a.getAttribute('href')||a.href)", clique)):
        raise ValueError("Repasse do checkout ausente ou ambíguo para a jornada")
    script = scripts[0]
    novo = script.group().replace(inicio, inicio + JORNADA_JS.replace("__SLUG__", slug))
    novo = novo.replace(repasse, "if(k!=='r1j'&&!x.searchParams.has(k))x.searchParams.set(k,v)")
    novo = novo.replace(retorno, "if(journey&&checkout(x))x.searchParams.set('r1j',journey);" + retorno)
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
