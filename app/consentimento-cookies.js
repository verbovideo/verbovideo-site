// Consentimento de cookies (LGPD).
//
// Os três medidores do site (Google Analytics, Pixel da Meta e pixel da OpenAI)
// vão na página como <script type="text/plain" data-cookies="marketing">: o
// navegador não executa scripts desse tipo. O script abaixo, colocado logo
// depois deles no <head>, só os executa quando o visitante clica em "Aceitar"
// (ou se já tinha aceitado antes). Quem recusa navega sem nenhum medidor.
//
// A escolha fica no próprio navegador (localStorage). O aviso visual está em
// aviso-cookies.tsx e conversa com este script por window.verbovideoCookies.

export const COOKIES_STORAGE_KEY = "verbovideo_cookies";
export const COOKIES_ACEITO = "aceito";
export const COOKIES_RECUSADO = "recusado";
export const COOKIES_EVENTO_ABRIR = "verbovideo:cookies";

/** Atributos que bloqueiam um script de medição até o visitante aceitar. */
export const SCRIPT_BLOQUEADO = { type: "text/plain", "data-cookies": "marketing" };

export function createConsentLoaderScript() {
  const chave = JSON.stringify(COOKIES_STORAGE_KEY);
  const aceito = JSON.stringify(COOKIES_ACEITO);
  const recusado = JSON.stringify(COOKIES_RECUSADO);
  const evento = JSON.stringify(COOKIES_EVENTO_ABRIR);

  return `
!function(w,d){
  if(w.verbovideoCookies)return;
  var ligados=false;
  function ler(){
    try{return w.localStorage.getItem(${chave})}catch(_e){return null}
  }
  function gravar(valor){
    try{w.localStorage.setItem(${chave},valor)}catch(_e){}
  }
  function ligar(){
    if(ligados)return;
    ligados=true;
    var bloqueados=d.querySelectorAll('script[type="text/plain"][data-cookies="marketing"]');
    for(var i=0;i<bloqueados.length;i++){
      var script=d.createElement("script");
      script.text=bloqueados[i].text;
      (d.head||d.documentElement).appendChild(script);
    }
  }
  w.verbovideoCookies={
    escolha:ler,
    aceitar:function(){gravar(${aceito});ligar()},
    recusar:function(){
      var jaLigados=ligados;
      gravar(${recusado});
      // Medidores que já estavam rodando só param recarregando a página.
      if(jaLigados)w.location.reload();
    },
    abrir:function(){w.dispatchEvent(new Event(${evento}))}
  };
  if(ler()===${aceito})ligar();
}(window,document);
`;
}
