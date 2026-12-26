/* Starts the app. Plain old JavaScript, so that it still runs and can say something when the rest does not.
   1. Without a service worker (Bluefy, first visits) the browser may mix files of two versions. So a new version is fetched completely before it starts.
   2. If the app fails, the page shows why instead of staying empty. */
(function(){
  var me=document.currentScript.src,version=(/[?&]v=([\w.-]+)/.exec(me)||[])[1]||'?',KEY='yoga.loaded',shown=false,errors=[];
  var FILES=['style.css','app.js','ui.js','catalog.js','body.js','warmup.js','build.js','builder.js','check.js','session.js','settings.js','connections.js','version.js','player.js','plan.js','rules.js','adapt.js','console.js','store.js','sound.js','sync.js','import.js','bike.js','bikedata.js','ride.js','chart.js','rides.js','training.js','coach.js'];
  var view=function(){return document.getElementById('view')};
  function el(tag,text,cls){var e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
  function refresh(){return Promise.all(FILES.map(function(f){return fetch(f,{cache:'reload'}).then(function(r){if(!r.ok)throw Error(f+' '+r.status)})})).then(function(){try{localStorage.setItem(KEY,version)}catch(e){}})}
  /* Clean start: the saved copy of the app goes, sessions and history stay. */
  function again(){var w=[];if(window.caches)w.push(caches.keys().then(function(k){return Promise.all(k.filter(function(n){return n.indexOf('cooltrane-')===0}).map(function(n){return caches.delete(n)}))}));
    if(navigator.serviceWorker)w.push(navigator.serviceWorker.getRegistrations().then(function(l){return Promise.all(l.filter(function(r){return r.scope===new URL('./',location.href).href}).map(function(r){return r.unregister()}))}));
    Promise.all(w).then(refresh).catch(function(){}).then(function(){location.reload()})}
  function trouble(e){var t=e?(e.name||'Error')+': '+(e.message||e)+(e.stack?'\n'+String(e.stack).slice(0,600):''):'The app did not start in time.';
    if(errors.indexOf(t)<0)errors.push(t);shown=true;
    var text='Cooltrane '+version+' '+location.hash+'\n'+navigator.userAgent+'\n'+errors.join('\n'),b=el('div'),n=el('div','This page could not be shown. ','note'),p=el('pre',text),l=el('button','Load the app again','btn main');
    l.type='button';l.onclick=function(){l.disabled=true;if(navigator.onLine===false){l.textContent='You are offline';l.disabled=false;return}again()};
    n.appendChild(document.createTextNode('Your sessions and history are safe. If loading it again does not help, copy the text below.'));
    b.appendChild(el('h1','Something went wrong'));b.appendChild(n);b.appendChild(p);b.appendChild(l);view().innerHTML='';view().appendChild(b)}
  window.trouble=trouble;
  function start(){return import('./app.js').then(function(){if(!view().children.length)trouble()})}
  var known;try{known=localStorage.getItem(KEY)}catch(e){}
  var ready=(navigator.serviceWorker&&navigator.serviceWorker.controller)||known===version?Promise.resolve():refresh().catch(function(){});
  ready.then(start).catch(trouble);
  setTimeout(function(){if(!shown&&!view().children.length)trouble()},15000);
})();
