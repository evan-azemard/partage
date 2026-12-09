// Tiré de songe-partage (page_haut, page_attente, page_anime, page_pave) par page_en_ligne.py.
var DOSGL={t:performance.now(),f:[]},DOSS='.feuille,.voile,.dos-puce';function dosRm(){return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)}function dosLes(n){if(n.nodeType!==1)return [];var l=[].slice.call(n.querySelectorAll(DOSS));l.unshift(n);return l.filter(function(e){return e.matches(DOSS)&&!e.closest('.rideau,.dos-fantomes')})}function dosSortie(e){if(!e||e.dosParti)return;e.dosParti=1;if(dosRm())return;var w=document.createElement('div'),c=e.cloneNode(true);w.className='dos-fantomes';w.setAttribute('aria-hidden','true');w.inert=true;[c].concat([].slice.call(c.querySelectorAll('[id]'))).forEach(function(x){x.removeAttribute('id')});c.querySelectorAll('form[data-pave]').forEach(function(x){x.removeAttribute('data-pave');if(x.getAttribute('data-n')!=='0')x.classList.add('js')});c.removeAttribute('role');c.removeAttribute('aria-live');c.classList.remove('dos-entre','dos-change');c.classList.add('dos-sort');w.appendChild(c);document.body.appendChild(w);c.addEventListener('animationend',function(v){if(v.target===c)w.remove()});DOSGL.f.push({w:w,t:performance.now()});dosGlisseArme()}function dosFini(e,c){e.addEventListener('animationend',function f(v){if(v.target!==e&&c!=='dos-change')return;e.classList.remove(c);e.removeEventListener('animationend',f)})}function dosEntree(e){if(e.dosVu||dosRm())return;e.dosVu=1;e.classList.add('dos-entre');e.dosT=performance.now();dosFini(e,'dos-entre');dosGlisseArme()}function dosTitre(e){var h=e.querySelector('h2');return h?h.textContent:''}new MutationObserver(function(l){var s=[],a=[];l.forEach(function(m){m.removedNodes.forEach(function(n){s=s.concat(dosLes(n))});m.addedNodes.forEach(function(n){a=a.concat(dosLes(n))})});a=a.filter(function(e){return e.isConnected});var fs=s.filter(function(e){return e.matches('.feuille')}),fa=a.filter(function(e){return e.matches('.feuille')});if(fs.length&&fa.length){var v=function(e){return !e.matches('.feuille,.voile')};s=s.filter(v);a=a.filter(v);fa[0].dosVu=1;if(!dosRm()&&dosTitre(fs[0])!==dosTitre(fa[0])){fa[0].classList.add('dos-change');fa[0].dosT=performance.now();dosFini(fa[0],'dos-change')}}s.forEach(function(e){dosSortie(e)});a.forEach(dosEntree)}).observe(document.documentElement,{childList:true,subtree:true});function dosQuittePave(){var f=document.querySelector('form[data-pave]'),e=f&&f.closest('.feuille');if(!e||e.dosParti)return;dosSortie(e);e.style.visibility='hidden'}function dosGlisseVeille(){var n=performance.now(),h=document.documentElement,f=document.querySelector('form[data-pave]:not([data-n="0"])'),p=f&&f.querySelector('.pave');if(p&&n-DOSGL.t<3000&&!f.closest('.feuille[style]')&&(!h.classList.contains('dos-js')||getComputedStyle(p).display==='none')){h.classList.add('dos-js');f.classList.add('js');p.style.setProperty('display','grid','important');console.warn('[garde n°10] pavé caché à l\'ouverture : remis')}DOSGL.f=DOSGL.f.filter(function(g){if(!g.w.isConnected)return false;if(n-g.t<900)return true;g.w.remove();console.warn('[garde n°10] départ bloqué : mené à sa fin');return false});document.querySelectorAll('.dos-entre,.dos-change').forEach(function(e){if(n-(e.dosT||0)>900){e.classList.remove('dos-entre','dos-change');console.warn('[garde n°10] entrée bloquée : menée à sa fin')}})}function dosGlisseArme(){if(DOSGL.r)return;DOSGL.r=1;(function tour(){dosGlisseVeille();if(performance.now()-DOSGL.t<3000||DOSGL.f.length||document.querySelector('.dos-entre,.dos-change'))requestAnimationFrame(tour);else DOSGL.r=0})()}dosGlisseArme();try{history.scrollRestoration='manual'}catch(e){}scrollTo(0,0);var DOSH={g:1,t:0};['wheel','touchstart','pointerdown','keydown'].forEach(function(n){addEventListener(n,function(){DOSH.g=1},{passive:true,capture:true})});function dosHautVoit(){document.querySelectorAll('.total-t').forEach(function(e){e.remove();console.warn('[garde n°16] carte « au total » retirée')});if(DOSH.g||performance.now()>DOSH.t)return;var y=scrollY;if(y){scrollTo({top:0,left:0,behavior:'instant'});console.warn('[garde n°16] page ouverte hors du haut (y='+Math.round(y)+') : remise en haut')}}function dosHaut(){try{history.scrollRestoration='manual'}catch(e){}if(scrollY)scrollTo({top:0,left:0,behavior:'instant'});var neuf=DOSH.g||performance.now()>DOSH.t;DOSH.g=0;DOSH.t=performance.now()+4000;dosHautVoit();if(neuf)(function tour(){dosHautVoit();if(!DOSH.g&&performance.now()<DOSH.t)requestAnimationFrame(tour)})()}addEventListener('scroll',function(){if(!DOSH.g&&performance.now()<DOSH.t)dosHautVoit()},{passive:true});addEventListener('pageshow',dosHaut);var DOSA=null,DOS_DELAI=400,DOS_MIN=500;function dosEnCours(){return !!DOSA}function dosVu(e){var r=e.getBoundingClientRect();if(r.width<1||r.bottom<0||r.top>innerHeight)return false;return dosOpa(e)>.05}function dosOpa(e){for(var o=1,x=e;x&&x.nodeType===1;x=x.parentElement){var s=getComputedStyle(x);if(s.display==='none'||s.visibility==='hidden')return 0;o*=+s.opacity}return o}function dosIndique(){var f=document.querySelector('.rideau .feuille');if(document.querySelector('.grille:not(.decor) .carte-t:not(.squelette)')&&(!f||dosOpa(f)<.95))return true;return [].some.call(document.querySelectorAll('.comete'),function(c){return !!c.parentNode.textContent.trim()&&dosVu(c)})}function dosDit(t){document.querySelectorAll('.dos-dit').forEach(function(s){s.textContent=t})}function dosPuce(){var p=document.querySelector('.dos-puce:not(.err):not(.reste)');if(!p){document.body.insertAdjacentHTML('beforeend','<div class="dos-puce" role="status"><i class="comete"></i><span class="dos-dit"></span></div>');dosDit(DOSA.dit)}}function dosVeille(){if(!DOSA||!document.body)return;if(dosIndique()){DOSA.ind=1;return}if(!DOSA.ind&&!document.documentElement.matches('.dos-valide,.dos-tient')&&performance.now()-DOSA.t0<DOS_DELAI)return;if(!DOSA.vu)DOSA.vu=performance.now();dosPuce();console.warn('[garde n°14] écran sans indicateur pendant le chargement : remis')}function dosAttente(t){if(DOSA){if(!DOSA.lent)DOSA.dit=t;return dosDit(DOSA.dit)}DOSA={dit:t,lent:0,t0:performance.now(),vu:0};dosDit(t);DOSA.l=setTimeout(function(){if(DOSA){DOSA.lent=1;DOSA.dit='Toujours en cours…';dosDit(DOSA.dit)}},8000);DOSA.mo=new MutationObserver(dosVeille);DOSA.mo.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});document.addEventListener('animationend',dosVeille);(function tour(){if(!DOSA)return;dosVeille();requestAnimationFrame(tour)})()}function dosAttenteFin(){if(!DOSA)return;clearTimeout(DOSA.l);clearTimeout(DOSA.rate);DOSA.mo.disconnect();document.removeEventListener('animationend',dosVeille);var vu=DOSA.vu;DOSA=null;var r=vu?Math.max(0,DOS_MIN-(performance.now()-vu)):0;document.querySelectorAll('.dos-puce:not(.err):not(.reste)').forEach(function(p){p.classList.add('reste');setTimeout(function(){p.classList.add('part');setTimeout(function(){p.remove()},220)},r)})}function montreAttente(p,t){dosAttente(t||'Chargement…');return Promise.resolve(p).then(function(x){dosAttenteFin();return x},function(e){dosAttenteFin();throw e})}function dosAttenteLeve(){(function t(){if(!DOSA)return;var f=document.querySelector('.rideau .feuille');if(!f||dosOpa(f)<.05||!document.documentElement.classList.contains('dos-valide'))return dosAttenteFin();requestAnimationFrame(t)})()}function dosSquelette(r,t){var f=r.querySelector('form');if(f)f.classList.add('attente');dosAttente(t)}function dosEchec(raison,refaire){dosAttenteFin();var p=document.createElement('div');p.className='dos-puce err';p.setAttribute('role','alert');p.textContent=raison+' ';var b=document.createElement('button');b.type='button';b.className='bt p petit';b.textContent='R\u00e9essayer';b.addEventListener('click',function(){p.remove();refaire()});p.appendChild(b);document.body.appendChild(p)}function dosApercus(){if([].some.call(document.querySelectorAll('img.mini'),function(i){return !i.complete}))dosDit('Préparation des aperçus…')}function dosOk(b){son('deverrouillage');if(!b)return;b.classList.add('ok');setTimeout(function(){b.classList.remove('ok')},1500)}var DOSJ=[],DOSF=null,DOSI={"ok": "<svg viewBox=\"0 0 24 24\"><path class=\"coche\" d=\"M5 12.5l4.5 4.5L19 7.5\"/></svg>", "err": "<svg viewBox=\"0 0 24 24\"><path d=\"M3 9a14 14 0 0 1 4-2.6M21 9a14 14 0 0 0-5-3M6.5 13a8 8 0 0 1 3-1.8M17.5 13a8 8 0 0 0-2.5-1.6M12 18h.01M4 4l16 16\"/></svg>", "pause": "<svg viewBox=\"0 0 24 24\"><path d=\"M9 6v12M15 6v12\"/></svg>", "fin": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 7v5l3 2\"/><circle cx=\"12\" cy=\"12\" r=\"8.5\"/></svg>", "vide": "<svg viewBox=\"0 0 24 24\"><path d=\"M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12\"/></svg>", "cle": "<svg viewBox=\"0 0 24 24\"><circle cx=\"8\" cy=\"14\" r=\"3.5\"/><path d=\"M10.5 11.5L19 3M15 7l2 2\"/></svg>"},DOSG={"ok": "ok", "err": "err", "pause": "at", "fin": "at", "vide": "err", "cle": "err"};function dosNote(x){var d=new Date();DOSJ.push(('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)+':'+('0'+d.getSeconds()).slice(-2)+'  '+x);if(DOSJ.length>40)DOSJ.shift()}function dosFerme(){if(DOSF){DOSF.v.remove();DOSF.f.remove();DOSF=null}}function dosFeuille(ic,titre,texte,gestes,journal){if(!DOSF){var v=document.createElement('div'),f=document.createElement('section');v.className='voile voile-popup';f.className='feuille';f.setAttribute('role','status');f.setAttribute('aria-live','polite');document.body.append(v,f);DOSF={v:v,f:f}}var f=DOSF.f,c=document.createElement('div');c.className='centre';var r=document.createElement('div');if(ic==='tourne'){r.className='rond tourne'}else{r.className='rond '+(DOSG[ic]||'err');r.innerHTML=DOSI[ic]||DOSI.err}var h=document.createElement('h2'),p=document.createElement('p');h.textContent=titre;p.textContent=texte;c.append(r,h,p);(gestes||[]).forEach(function(g){var b=document.createElement('button');b.type='button';b.className='bt'+(g[2]?' p':'');b.style.margin='0 6px';b.textContent=g[0];b.addEventListener('click',g[1]);c.appendChild(b)});if(journal&&DOSJ.length){var d=document.createElement('details'),s=document.createElement('summary'),pr=document.createElement('pre');d.className='details';s.textContent='Détails';pr.textContent=DOSJ.join('\n');d.append(s,pr);c.appendChild(d)}f.replaceChildren(c)}function dosMo(n){n=Math.max(0,n||0);return n<1048576?Math.max(n?1:0,Math.round(n/1024))+' Ko':(n/1048576).toFixed(1).replace('.',',')+' Mo'}function dosEl(x,p){if(typeof x==='string'){p.appendChild(document.createTextNode(x));return}var ns=x[0]==='svg'||x[0]==='path',e=ns?document.createElementNS('http://www.w3.org/2000/svg',x[0]):document.createElement(x[0]);Object.keys(x[1]||{}).forEach(function(k){e.setAttribute(k,x[1][k])});(x[2]||[]).forEach(function(c){dosEl(c,e)});if(p)p.appendChild(e);return e}function dosPanneau(nom,bas){var v=document.createElement('div'),f=document.createElement('section'),bd=document.createElement('button'),P={ouvert:1,pile:0,ignore:0};v.className='voile voile-popup dos-tv';f.className='feuille dos-tele';f.setAttribute('role','dialog');f.setAttribute('aria-label','Téléchargement');[["button", {"class": "croix", "type": "button", "aria-label": "Réduire", "title": "Réduire"}, [["svg", {"viewBox": "0 0 24 24", "aria-hidden": "true"}, [["path", {"d": "M6 6l12 12M18 6L6 18"}]]]]], ["div", {"class": "avance"}, [["div", {"class": "anneau-t"}, [["b", {}, ["0 %"]]]], ["div", {}, [["div", {"class": "q"}], ["div", {"class": "s"}]]]]], ["div", {"class": "avance-bas"}], ["p", {"class": "dos-note", "hidden": ""}], ["div", {"class": "dos-gestes"}]].forEach(function(x){dosEl(x,f)});bd.type='button';bd.className='dos-bande cache';bd.inert=true;[["span", {"class": "anneau-t"}, [["b", {}, ["0 %"]]]], ["span", {"class": "dos-bt"}]].forEach(function(x){dosEl(x,bd)});document.body.append(v,f,bd);var q=function(s){return f.querySelector(s)};q('.q').textContent=nom;function pousse(){try{history.pushState({dosP:1},'');P.pile=1}catch(e){}}function reduit(par){if(!P.ouvert)return;P.ouvert=0;f.classList.add('reduit');v.classList.add('reduit');f.inert=true;bd.classList.remove('cache');bd.inert=false;dosNote('panneau réduit ('+par+')');if(par!=='retour'&&P.pile){P.pile=0;P.ignore=1;history.back()}}function rouvre(){if(P.ouvert)return;P.ouvert=1;f.classList.remove('reduit');v.classList.remove('reduit');f.inert=false;bd.classList.add('cache');bd.inert=true;pousse()}function pop(){if(P.ignore){P.ignore=0;return}if(P.ouvert&&P.pile){P.pile=0;reduit('retour')}}function esc(e){if(e.key!=='Escape'||!P.ouvert)return;e.preventDefault();e.stopImmediatePropagation();reduit('Échap')}addEventListener('popstate',pop);addEventListener('keydown',esc,true);v.addEventListener('click',function(){reduit('hors du panneau')});q('.croix').addEventListener('click',function(){reduit('croix')});bd.addEventListener('click',rouvre);function anneau(e,p){e.style.setProperty('--p',p);e.querySelector('b').textContent=p+' %'}var M={reduit:reduit,rouvre:rouvre,ouvert:function(){return P.ouvert},maj:function(x,y,n,m,bas){var p=y?Math.min(100,Math.floor(x*100/y)):0;anneau(q('.anneau-t'),p);anneau(bd.querySelector('.anneau-t'),p);q('.s').textContent=dosMo(x)+' sur '+dosMo(y);var t='Fichier '+n+' sur '+m;q('.avance-bas').textContent=t+(bas||'');bd.querySelector('.dos-bt').textContent=p+' % · '+t},titre:function(t){q('.q').textContent=t},bande:function(t){bd.querySelector('.dos-bt').textContent=t},note:function(t){var e=q('.dos-note');e.hidden=!t;e.textContent=t||''},gestes:function(l){var g=q('.dos-gestes');g.replaceChildren();(l||[]).forEach(function(x){var b=document.createElement('button');b.type='button';b.className=x[2]==='lien'?'dos-arret':'bt'+(x[2]?' p':'');b.textContent=x[0];b.addEventListener('click',x[1]);g.appendChild(b)})},confirme:function(texte,continuer,arreter){var g=q('.dos-gestes'),p=document.createElement('p');p.className='dos-confirme';p.textContent=texte;M.gestes([['Continuer',continuer,1],['Arrêter',arreter]]);g.prepend(p);var b=g.querySelector('.bt.p');if(b)b.focus({preventScroll:true})},ferme:function(){removeEventListener('popstate',pop);removeEventListener('keydown',esc,true);if(P.pile){P.pile=0;P.ignore=1;history.back()}v.remove();f.remove();bd.remove()}};if(bas)reduit('ouverture');else pousse();return M}function dosFraisRond(){var n='http://www.w3.org/2000/svg',s=document.createElementNS(n,'svg');[['viewBox','0 0 24 24'],['fill','none'],['stroke','currentColor'],['stroke-width','2'],['stroke-linecap','round'],['aria-hidden','true']].forEach(function(a){s.setAttribute(a[0],a[1])});['M20 12a8 8 0 1 1-2.3-5.6','M20 4v5h-5'].forEach(function(d){var q=document.createElementNS(n,'path');q.setAttribute('d',d);s.appendChild(q)});return s}var DOSFR={lu:0,en:null,ecart:120000,relire:null,t:null};function dosFraisDit(t,genre){var l=document.querySelector('.dos-frais');if(!l){l=document.createElement('div');l.className='dos-frais';l.setAttribute('role','status');l.setAttribute('aria-live','polite');document.body.appendChild(l)}l.textContent=t;var a=document.querySelector('.dos-actu');if(a){a.classList.toggle('alerte',genre==='err');a.title=genre==='err'?t+' (appuyez pour relancer)':'Actualiser'}var m0=a&&a.parentNode.querySelector('.dos-nouveaux');if(genre!=='n'&&m0){clearTimeout(DOSFR.t);m0.remove()}if(genre!=='n'||!a)return;var m=a.parentNode.querySelector('.dos-nouveaux');if(!m){m=document.createElement('span');m.className='dos-nouveaux';m.setAttribute('aria-hidden','true');a.before(m)}m.textContent=t;requestAnimationFrame(function(){m.classList.add('vu')});clearTimeout(DOSFR.t);DOSFR.t=setTimeout(function(){m.classList.remove('vu');setTimeout(function(){m.remove()},320)},2600)}function dosFraisCle(c){var b=c.querySelector('button.dl');if(!b)return null;return b.name?b.name+':'+b.value:(b.dataset.n!==undefined?'n:'+b.dataset.n:'d:'+b.dataset.d)}function dosFraisApplique(neuve,pose){var g=document.querySelector('.liste .grille:not(.decor)');if(!g||!neuve)return null;var vieux={},garde={},n=0,r=0,prec=null,boite=g.querySelector('.carte-t');boite=boite?boite.parentNode:(g.querySelector('ul')||g);[].forEach.call(g.querySelectorAll('.carte-t:not(.dos-part)'),function(c){var k=dosFraisCle(c);if(k)vieux[k]=c});[].forEach.call(neuve.querySelectorAll('.carte-t'),function(c){var k=dosFraisCle(c);if(!k)return;if(vieux[k]){garde[k]=1;prec=vieux[k];return}var x=document.importNode(c,true);x.classList.add('dos-arrive');if(prec)prec.after(x);else boite.prepend(x);prec=x;n++;x.addEventListener('animationend',function(){x.classList.remove('dos-arrive')},{once:true});if(pose)pose(x);if(window.dosSelNeuve)dosSelNeuve(x)});Object.keys(vieux).forEach(function(k){if(garde[k])return;var c=vieux[k];r++;if(window.dosSelOublie)dosSelOublie(c);c.classList.add('dos-part');setTimeout(function(){c.remove()},280)});var h=(neuve.getRootNode?neuve.getRootNode():neuve.ownerDocument).querySelector('h1'),h0=document.querySelector('.liste h1');if(n+r&&h&&h0)h0.textContent=h.textContent;return {n:n,r:r}}function dosFraisRelit(force){if(!DOSFR.relire)return Promise.resolve(null);if(DOSFR.en)return DOSFR.en;if(!force&&Date.now()-DOSFR.lu<DOSFR.ecart)return Promise.resolve(null);var a=document.querySelector('.dos-actu');if(a&&force){a.classList.add('tourne');a.classList.remove('alerte')}var fin=function(){DOSFR.en=null;if(a)a.classList.remove('tourne')};DOSFR.en=Promise.resolve().then(function(){return DOSFR.relire(!!force)}).then(function(x){DOSFR.lu=Date.now();fin();dosNote('liste relue : '+(x&&x.n!==undefined?x.n+' ajouté(s), '+x.r+' retiré(s)':x));if(x&&x.n)dosFraisDit(x.n+(x.n>1?' nouveaux':' nouveau'),'n');else if(x==='pas-liste')dosFraisDit('Liste non relue : rouvrez le lien pour la voir à jour','err');else if(force)dosFraisDit(x&&x.r?(x.r>1?x.r+' éléments retirés':'1 élément retiré'):'La liste est à jour');else if(a){a.classList.remove('alerte');a.title='Actualiser'}return x},function(e){fin();dosNote('liste non relue : '+(e&&e.message||e));dosFraisDit('Hors connexion, la liste peut être ancienne','err');return null});return DOSFR.en}function dosFraisBouton(){var g=document.querySelector('.liste .grille:not(.decor)');if(!g)return;var s=document.querySelector('.liste .t-sous'),b=document.querySelector('.dos-actu'),o;if(s){o=s.querySelector('.dos-actu-tete');if(!o){o=document.createElement('div');o.className='dos-actu-tete';s.appendChild(o)}}else{o=g.parentNode.querySelector('.dos-actu-seul');if(!o){o=document.createElement('div');o.className='dos-actu-seul';g.before(o)}}if(b&&b.parentNode===o)return;if(!b){b=document.createElement('button');b.type='button';b.className='dos-actu';b.setAttribute('aria-label','Actualiser');b.title='Actualiser';b.appendChild(dosFraisRond());b.addEventListener('click',function(){dosFraisRelit(true)})}o.appendChild(b)}function dosFraisTire(){var y0=null,d=0,o=null;addEventListener('touchstart',function(e){if(scrollY>0||e.touches.length>1||!document.querySelector('.liste .grille:not(.decor)')||document.querySelector('.feuille.ouverte,.voir'))return;y0=e.touches[0].clientY;d=0},{passive:true});addEventListener('touchmove',function(e){if(y0===null)return;d=e.touches[0].clientY-y0;if(d<=0||scrollY>0){d=0;if(o)o.style.opacity=0;return}if(!o){o=document.createElement('div');o.className='dos-tire';o.appendChild(dosFraisRond());document.body.appendChild(o)}var p=Math.min(1,d/90);o.style.opacity=p;o.style.transform='translateY('+(Math.min(d,90)*.6)+'px) rotate('+(p*270)+'deg)'},{passive:true});addEventListener('touchend',function(){if(y0===null)return;var ok=d>=90;y0=null;d=0;if(!o)return;if(!ok){o.style.opacity=0;o.style.transform='';return}o.style.transform='translateY(54px)';o.classList.add('tourne');dosFraisRelit(true).then(function(){o.classList.remove('tourne');o.style.opacity=0;o.style.transform=''})},{passive:true})}function dosFraisArme(relire,ecart,dernier){DOSFR.relire=relire;if(ecart!==undefined)DOSFR.ecart=ecart;DOSFR.lu=dernier===undefined?Date.now():dernier;dosFraisBouton();if(DOSFR.arme)return;DOSFR.arme=1;document.documentElement.style.overscrollBehaviorY='contain';dosFraisTire();new MutationObserver(dosFraisBouton).observe(document.documentElement,{childList:true,subtree:true});addEventListener('pageshow',function(e){if(e.persisted)dosFraisRelit(false)});document.addEventListener('visibilitychange',function(){if(!document.hidden)dosFraisRelit(false)})}function armePave(rendu){var f=document.querySelector('form[data-pave]');if(!f)return;try{sessionStorage.removeItem('dos-code')}catch(e){}var n=+f.getAttribute('data-n')||0,p=f.querySelector('.points'),c='';function secoue(){p.classList.remove('non');void p.offsetWidth;p.classList.add('non');son('verrouillage');try{if(navigator.vibrate)navigator.vibrate(120)}catch(e){}}if(f.hasAttribute('data-non')&&p)secoue();if(!window.dosSel){window.dosSel=1;document.addEventListener('selectionchange',function(){var s=getSelection(),q=document.querySelector('form[data-pave]'),z=q&&(q.closest('.feuille')||q);if(!z||!s||s.isCollapsed||!s.containsNode(z,true))return;s.removeAllRanges();console.warn('[garde n°13] sélection sur le pavé : effacée')})}if(!n||!p)return;f.classList.add('js');function maj(){for(var k=0;k<p.children.length;k++)p.children[k].className=k<c.length?'p':''}function non(){if(!f.isConnected){var h=document.documentElement;h.classList.remove('dos-valide','dos-intro','dos-tient');try{sessionStorage.removeItem('dos-code')}catch(e){}console.warn('[garde n°662] code refusé page déjà ouverte : refermée');var u=location.href.split('/s/')[0];return window.dosRepave?dosRepave():u===location.href?location.reload():location.replace(u)}c='';maj();f.classList.remove('envoi');secoue();var d=f.parentNode.querySelector('.refus');if(!d){d=document.createElement('div');d.className='refus';d.setAttribute('role','alert');f.parentNode.insertBefore(d,f.nextSibling)}d.textContent=f.getAttribute('data-dit')||''}function envoie(c){rendu(c,non)}function met(d){if(c.length>=n||f.classList.contains('envoi'))return;son('frappe');c+=d;maj();if(c.length===n){f.classList.add('envoi');setTimeout(function(){envoie(c)},180)}}function ote(){if(f.classList.contains('envoi'))return;c=c.slice(0,-1);maj()}f.querySelectorAll('[data-k]').forEach(function(b){function go(){var k=b.getAttribute('data-k');if(k==='del')ote();else met(k)}b.addEventListener('pointerdown',function(e){if(e.button>0)return;e.preventDefault();b.dosT=e.timeStamp;go()});b.addEventListener('click',function(e){if(e.detail&&e.timeStamp-(b.dosT||-1e9)<1500)return;if(e.detail)console.warn('[garde n°21] appui sans pointerdown : chiffre pris au clic');go()})});document.addEventListener('keydown',function(e){if(e.ctrlKey||e.metaKey||e.altKey)return;if(/^[0-9]$/.test(e.key))met(e.key);else if(e.key==='Backspace')ote()})}function dosFin(){var h=document.documentElement,v=h.classList.contains('dos-valide'),i=h.classList.contains('dos-intro');dosHaut();try{if(!h.hasAttribute('data-pave')){sessionStorage.setItem('dos-vu','1');sessionStorage.removeItem('dos-code')}}catch(e){}document.querySelectorAll('.intro').forEach(function(o){o.remove();console.warn('[garde n°662] calque tardif retiré')});if(!v&&!i)return;if(v&&!dosEnCours()){dosAttente('Ouverture des fichiers…');h.setAttribute('data-dos-a','')}if(v)dosApercus();son(v?'deverrouillage':'accueil');var l=function(){if(h.classList.contains('dos-valide')||h.classList.contains('dos-intro')){h.classList.remove('dos-valide','dos-intro')}if(h.hasAttribute('data-dos-a')){h.removeAttribute('data-dos-a');dosAttenteFin()}};var r=document.querySelector('.rideau .feuille');if(r)r.addEventListener('animationend',function(e){if(e.animationName==='r-feuille')l()});setTimeout(function(){var f=r&&getComputedStyle(r);if(f&&f.visibility!=='hidden'&&+f.opacity>0){console.warn('[garde n°662] rideau encore levé après 3,2 s : retiré')}l()},3200)}function dosRideau(c,html){var h=document.documentElement;if(h.classList.contains('dos-valide')||h.classList.contains('dos-intro'))return;if(!document.querySelector('body>.rideau'))document.body.insertAdjacentHTML('beforeend',html);h.classList.add(c,'dos-tient');dosQuittePave();setTimeout(function(){if(h.classList.contains('dos-tient')){console.warn('[garde n°662] rideau tenu plus de 9 s : levé');dosLeve()}},9000)}function dosLeve(){var h=document.documentElement;if(!h.classList.contains('dos-tient'))return;h.classList.remove('dos-tient');if(dosEnCours())dosPuce();dosFin()}function dosPremiere(){try{return !sessionStorage.getItem('dos-vu')&&!matchMedia('(prefers-reduced-motion:reduce)').matches}catch(e){return false}}(function(){if(window.voirTient)return;var f=0;function t(){var m=document.querySelector('main.voir'),b=m&&m.querySelector('.bas');if(!b||document.body.classList.contains('voir-secours'))return;var r=b.getBoundingClientRect(),ko=r.bottom>innerHeight+1||r.top<0||b.scrollHeight>b.clientHeight+1;[].forEach.call(b.children,function(c){var q=c.getBoundingClientRect();if(q.bottom>r.bottom+1||q.top<r.top-1||q.bottom>innerHeight+1)ko=true});if(ko){document.body.classList.add('voir-secours');console.warn('[garde n°662 l.19] barre de la visionneuse hors de l\'écran ou rognée : mise en page de secours')}}function plus(){if(!f){f=1;requestAnimationFrame(function(){f=0;t()})}}window.voirTient=t;addEventListener('resize',plus);document.addEventListener('load',plus,true);new MutationObserver(plus).observe(document.body,{childList:true,subtree:true});t()})();(function(g){
var AXE=10,TAPE=300,DOUBLE=30;
function dosGeste(c0){
  var c={largeur:390,hauteur:700,prec:false,suiv:false,zoome:false},A={},etat='repos',p=null,
      pts={},n=0,ech=[],dernier=null,pince=null;
  function regle(o){for(var k in o)if(Object.prototype.hasOwnProperty.call(c,k))c[k]=o[k]}
  regle(c0||{});
  function seuilV(){return Math.min(120,0.16*c.hauteur)}
  function vitesse(){if(ech.length<2)return {x:0,y:0};var a=ech[0],b=ech[ech.length-1],dt=b.t-a.t;
    return dt<1?{x:0,y:0}:{x:(b.x-a.x)/dt,y:(b.y-a.y)/dt}}
  function note(x,y,t){ech.push({x:x,y:y,t:t});while(ech.length>2&&t-ech[0].t>100)ech.shift()}
  function elastique(d,borne){var s=d<0?-1:1;return s*borne*(1-Math.exp(-Math.abs(d)/borne))}
  function bruts(){var q=pts[p];return q?{dx:q.x-q.x0,dy:q.y-q.y0}:{dx:0,dy:0}}
  function deux(){var k=Object.keys(pts).slice(0,2),a=pts[k[0]],b=pts[k[1]];
    return {d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),mx:(a.x+b.x)/2,my:(a.y+b.y)/2}}
  // Ce que le branchement peint : décalages (avec résistance), rapport du pincement, milieux.
  function vue(){var r=bruts(),o={etat:etat,dx:0,dy:0,ratio:1,mx:0,my:0,m0x:0,m0y:0};
    if(etat==='h'){var voisin=r.dx<0?c.suiv:c.prec;o.dx=voisin?r.dx:elastique(r.dx,0.18*c.largeur)}
    else if(etat==='v'){var sv=seuilV();o.dy=r.dy<-sv?-sv+elastique(r.dy+sv,0.5*sv):r.dy}
    else if(etat==='deplace'){o.dx=r.dx;o.dy=r.dy}
    else if(etat==='pince'&&pince){var m=deux();o.ratio=m.d/pince.d;o.mx=m.mx;o.my=m.my;o.m0x=pince.mx;o.m0y=pince.my}
    return o}
  function pose(id,x,y,t){
    if(pts[id])return null;n++;pts[id]={x:x,y:y,x0:x,y0:y,t0:t};
    if(n===1){p=id;ech=[];note(x,y,t);etat=c.zoome?'deplace':'attente';return {fait:'pose'}}
    if(n===2&&(etat==='attente'||etat==='deplace')){var m=deux();pince={d:m.d,mx:m.mx,my:m.my};etat='pince';
      return {fait:'pince'}}
    return null}
  function bouge(id,x,y,t){var q=pts[id];if(!q)return null;q.x=x;q.y=y;
    if(id===p)note(x,y,t);
    if(etat==='attente'&&id===p){var dx=x-q.x0,dy=y-q.y0;
      if(Math.hypot(dx,dy)>=AXE){etat=Math.abs(dx)>=Math.abs(dy)?'h':'v';return {fait:'axe',axe:etat}}}
    return null}
  function leve(id,x,y,t){var q=pts[id];if(!q)return null;q.x=x;q.y=y;if(id===p)note(x,y,t);
    var e=etat,r=bruts(),v=vitesse(),d=null;delete pts[id];n--;
    if(e==='pince'){etat=n?'fin':'repos';pince=null;d={fait:'pince-fin'}}
    else if(e==='fin'){if(!n)etat='repos';return null}
    else if(id!==p){return null}
    else if(e==='h'){var sens=r.dx<0?1:-1,voisin=sens>0?c.suiv:c.prec;
      var loin=Math.abs(r.dx)>0.25*c.largeur||(Math.abs(v.x)>0.5&&v.x*r.dx>0&&Math.abs(r.dx)>AXE);
      d=voisin&&loin?{fait:'change',sens:sens,vx:v.x}:{fait:'revient'}}
    else if(e==='v'){var sv=seuilV(),vite=Math.abs(v.y)>0.5&&Math.abs(r.dy)>40&&v.y*r.dy>0;
      d=(r.dy<=-sv||(vite&&r.dy<0))?{fait:'telecharge'}:(r.dy>=sv||(vite&&r.dy>0))?{fait:'ferme'}:{fait:'revient'}}
    else if(e==='deplace'){d=Math.hypot(r.dx,r.dy)<AXE&&t-q.t0<TAPE?tape(x,y,t):{fait:'lache',vx:v.x,vy:v.y}}
    else if(e==='attente'){d=t-q.t0<TAPE?tape(x,y,t):{fait:'revient'}}
    if(!n)etat='repos';else if(etat!=='fin')etat='fin';
    return d}
  function tape(x,y,t){var a=dernier;dernier={x:x,y:y,t:t};
    if(a&&t-a.t<TAPE&&Math.hypot(x-a.x,y-a.y)<DOUBLE){dernier=null;return {fait:'double',x:x,y:y}}
    return {fait:'tape',x:x,y:y}}
  function annule(){var e=etat;pts={};n=0;p=null;pince=null;ech=[];etat='repos';
    return e==='repos'?null:{fait:'annule',etait:e}}
  A.pose=pose;A.bouge=bouge;A.leve=leve;A.annule=annule;A.regle=regle;A.vue=vue;
  A.etat=function(){return etat};
  return A}
g.dosGeste=dosGeste})(typeof window!=='undefined'?window:globalThis);
(function(g){
g.dosVoirGeo=function(W,H,nw,nh){var fit=Math.min(W/nw,H/nh),cw=nw*fit,ch=nh*fit;
  return {W:W,H:H,nw:nw,nh:nh,fit:fit,cw:cw,ch:ch,ox:(W-cw)/2,oy:(H-ch)/2}};
g.dosVoirSmax=function(geo){return Math.max(64,16/geo.fit)};
function axe(v,s,o,c,W,mou){var lo,hi;
  if(s*c<=W){lo=hi=W/2-s*(o+c/2)}else{lo=W-s*(o+c);hi=-s*o}
  if(v>=lo&&v<=hi)return v;var b=v<lo?lo:hi;
  return mou?b+(v-b)*0.35:b}
g.dosVoirBorne=function(z,geo,mou){return {s:z.s,x:axe(z.x,z.s,geo.ox,geo.cw,geo.W,mou),
  y:axe(z.y,z.s,geo.oy,geo.ch,geo.H,mou)}};
g.dosVoirAutour=function(z,s1,px,py){var k=s1/z.s;return {s:s1,x:px-(px-z.x)*k,y:py-(py-z.y)*k}};
// Un ressort amorti par clé (léger dépassement), avancé par pas de 1/240 s, au plus 1/30 s par
// image. o : {de:{k:v}, vers:{k:v}, vit:{k:v par s}, raideur, amorti, fin(), pas(valeurs)}.
g.dosVoirRessort=function(o){var v=Object.assign({},o.de),vit=Object.assign({},o.vit||{}),
  K=o.raideur||300,C=o.amorti||2*Math.sqrt(K)*0.8,t=null,fini=false,id=0;
  for(var k in v)if(!(k in vit))vit[k]=0;
  function tour(now){if(fini)return;var dt=t===null?1/120:Math.min((now-t)/1000,1/30);t=now;
    var repos=true;
    for(var r=dt;r>1e-6;r-=1/240){var h=Math.min(r,1/240);
      for(var k in v){var a=-K*(v[k]-o.vers[k])-C*vit[k];vit[k]+=a*h;v[k]+=vit[k]*h}}
    for(var k2 in v){var e=Math.abs(v[k2]-o.vers[k2]),tol=k2==='s'?0.0005:0.3;
      if(e>tol||Math.abs(vit[k2])>tol*20)repos=false}
    if(repos){v=Object.assign({},o.vers);fini=true}
    o.pas(v,fini);if(fini){if(o.fin)o.fin()}else id=requestAnimationFrame(tour)}
  id=requestAnimationFrame(tour);
  return {arrete:function(){fini=true;cancelAnimationFrame(id);return v}}};
})(typeof window!=='undefined'?window:globalThis);
(function(g){
var SEUIL=8,PLEIN=14;
g.dosVoirGrille=function(sc,img,geo,z){var cv=sc.querySelector(':scope>canvas.voir-grille'),
  px=geo.fit*z.s;
  if(px<SEUIL){img.classList.remove('voir-pixel');if(cv&&cv.classList.contains('on')){cv.classList.remove('on');
    cv.getContext('2d').clearRect(0,0,cv.width,cv.height)}return 0}
  img.classList.add('voir-pixel');
  if(img.dataset.original&&px*geo.nw>img.naturalWidth*SEUIL&&!img.dataset.pleine){img.dataset.pleine='1';
    var o=new Image();o.onload=function(){img.src=o.src};o.src=img.dataset.original}
  if(!cv){cv=document.createElement('canvas');cv.className='voir-grille';cv.setAttribute('aria-hidden','true');sc.appendChild(cv)}
  var W=sc.clientWidth,H=sc.clientHeight,d=g.devicePixelRatio||1,cw=Math.round(W*d),ch=Math.round(H*d);
  if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch}
  var c=cv.getContext('2d'),coul=getComputedStyle(sc).color.match(/\d+(\.\d+)?/g)||[242,242,246];
  c.clearRect(0,0,cw,ch);
  c.fillStyle='rgba('+coul[0]+','+coul[1]+','+coul[2]+','+(0.15*Math.min(1,(px-SEUIL)/(PLEIN-SEUIL)+0.25))+')';
  var bx=img.offsetLeft+z.x+z.s*geo.ox,by=img.offsetTop+z.y+z.s*geo.oy,pas=px,
      u0=Math.max(0,Math.floor(-bx/pas)),u1=Math.min(geo.nw,Math.ceil((W-bx)/pas)),
      v0=Math.max(0,Math.floor(-by/pas)),v1=Math.min(geo.nh,Math.ceil((H-by)/pas)),
      x0=Math.max(0,bx),x1=Math.min(W,bx+pas*geo.nw),y0=Math.max(0,by),y1=Math.min(H,by+pas*geo.nh),lignes=0;
  for(var u=u0;u<=u1;u++){c.fillRect(Math.round((bx+u*pas)*d),Math.round(y0*d),1,Math.round((y1-y0)*d));lignes++}
  for(var v=v0;v<=v1;v++){c.fillRect(Math.round(x0*d),Math.round((by+v*pas)*d),Math.round((x1-x0)*d),1);lignes++}
  cv.classList.add('on');cv.dataset.lignes=String(lignes);return lignes};
})(typeof window!=='undefined'?window:globalThis);
(function(g){
function leger(){try{return matchMedia('(prefers-reduced-motion:reduce)').matches||
  (navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=2}catch(e){return false}}
function dessine(cv,mini,flou){var c=cv.getContext('2d'),w=cv.width,h=cv.height;
  if('filter' in c){c.filter='blur('+flou+'px) saturate(1.4)';c.drawImage(mini,-flou,-flou,w+2*flou,h+2*flou);c.filter='none'}
  else{var p=document.createElement('canvas');p.width=12;p.height=Math.max(1,Math.round(12*h/w));
    p.getContext('2d').drawImage(mini,0,0,p.width,p.height);c.imageSmoothingEnabled=true;c.drawImage(p,0,0,w,h)}
  c.globalCompositeOperation='destination-in';c.save();c.translate(w/2,h/2);c.scale(1,h/w);
  var r=c.createRadialGradient(0,0,0,0,0,w/2);r.addColorStop(0,'#000');r.addColorStop(0.55,'#000');
  r.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=r;c.fillRect(-w/2,-w/2,w,w);c.restore();
  c.globalCompositeOperation='source-over';cv.dataset.dessins=String(+(cv.dataset.dessins||0)+1)}
function cadre(sc){var c=sc.querySelector(':scope>.voir-halo-cadre');if(!c){c=document.createElement('div');
  c.className='voir-halo-cadre';c.setAttribute('aria-hidden','true');sc.insertBefore(c,sc.firstChild)}return c}
function garde(sc){if(sc.scrollHeight<=sc.clientHeight+1&&sc.scrollWidth<=sc.clientWidth+1)return;
  var c=cadre(sc),n=0;[].slice.call(sc.querySelectorAll('canvas.voir-halo')).forEach(function(v){if(v.parentNode!==c){c.appendChild(v);n++}});
  if(n)console.warn('[garde n°662 l.24] halo hors de son cadre : la scène défilait, '+n+' remis')}
g.dosVoirHalo=function(sc,media,geo){var src=media.dataset.mini,ancien=[].slice.call(sc.querySelectorAll('canvas.voir-halo'));
  ancien.forEach(function(a){a.classList.remove('on');setTimeout(function(){a.remove()},260)});
  if(!src)return null;
  var cv=document.createElement('canvas'),W=geo.cw*1.15,H=geo.ch*1.15;
  cv.className='voir-halo';cv.setAttribute('aria-hidden','true');
  cv.width=Math.max(8,Math.round(W/4));cv.height=Math.max(8,Math.round(H/4));
  cv.style.width=W+'px';cv.style.height=H+'px';
  cv.style.left=(media.offsetLeft+geo.ox-geo.cw*0.075)+'px';cv.style.top=(media.offsetTop+geo.oy-geo.ch*0.075)+'px';
  cadre(sc).appendChild(cv);garde(sc);
  var mini=new Image();mini.decoding='async';
  mini.onload=function(){if(!cv.isConnected)return;dessine(cv,mini,(leger()?24:48)/4);
    requestAnimationFrame(function(){cv.classList.add('on')})};
  mini.src=src;return cv};
})(typeof window!=='undefined'?window:globalThis);
(function(){if(window.dosVoirDoigt)return;
var D={sc:null,img:null,geo:null,Z:{s:1,x:0,y:0},S:{dx:0,dy:0,r:0,k:1},A:dosGeste({}),anim:null,cartes:{},
  halo:null,Z0:null,f:0,vient:false,tire:null,msg:0,zcle:''},armees=new WeakSet(),vv=window.visualViewport,
  echelle=vv?vv.scale:1,FLECHE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  ASTUCE='dos-voir-astuce';
function q(s){return document.querySelector(s)}
function lien(sens){return q('main.voir .bas a.fleche.'+(sens<0?'prec':'suiv'))}
function fit(){return {s:1,x:0,y:0}}
function seuilV(){return Math.min(120,0.16*D.geo.H)}
function geo(img){return dosVoirGeo(img.clientWidth||1,img.clientHeight||1,img.naturalWidth||1,img.naturalHeight||1)}
function base(){var r=D.sc.getBoundingClientRect();return {x:r.left+D.img.offsetLeft,y:r.top+D.img.offsetTop}}
function garde(dit){console.warn('[garde n°662 l.24] '+dit)}
function stop(){if(D.anim){D.anim.arrete();D.anim=null}}
function marque(){if(!D.f)D.f=requestAnimationFrame(function(){D.f=0;peins()})}
// Une image peinte : la carte (glisser), le zoom, le halo, les voisines, la grille. Transform et opacité seulement.
function peins(){var img=D.img;if(!img)return;var t0=performance.now(),Z=D.Z,S=D.S,g=D.geo;
  if(!(isFinite(Z.s)&&isFinite(Z.x)&&isFinite(Z.y)&&Z.s>=0.4&&Z.s<=dosVoirSmax(g)*1.5&&isFinite(S.dx)&&isFinite(S.dy))){
    garde('zoom hors bornes refusé : ajustement remis');stop();D.Z=Z=fit();D.S=S={dx:0,dy:0,r:0,k:1}}
  var cx=g.W/2,cy=g.H/2,t='translate('+S.dx+'px,'+S.dy+'px)';
  if(S.r||S.k!==1)t+=' translate('+cx+'px,'+cy+'px) rotate('+S.r+'deg) scale('+S.k+') translate('+(-cx)+'px,'+(-cy)+'px)';
  img.style.transform=t+' translate('+Z.x+'px,'+Z.y+'px) scale('+Z.s+')';
  if(D.halo)D.halo.style.transform='translate('+S.dx+'px,'+S.dy+'px)';
  var p=Math.min(1,Math.abs(S.dx)/g.W);
  [-1,1].forEach(function(s){var c=D.cartes[s];if(!c)return;var la=S.dx*s<0&&p>0;
    c.style.opacity=la?String(Math.min(1,p*2.5)):'0';c.style.transform=la?'scale('+(0.94+0.06*p)+')':''});
  var f=S.dy>0?Math.max(0,1-S.dy/(g.H*0.5)):1;
  ['main.voir .voir-haut','main.voir .bas','main.voir a.croix'].forEach(function(s){var e=q(s);if(e)e.style.opacity=f<1?String(f):''});
  tire(S.dy);
  var cle=Z.s.toFixed(4)+','+Z.x.toFixed(1)+','+Z.y.toFixed(1);
  if(cle!==D.zcle){D.zcle=cle;dosVoirGrille(D.sc,img,g,Z)}
  if(window.__dosMesure)(window.__dosVoirCout=window.__dosVoirCout||[]).push(performance.now()-t0)}
function tire(dy){var e=D.tire;if(!e||D.msg)return;var p=dy<0?Math.min(1,-dy/seuilV()):0,pret=p>=1;
  e.style.opacity=p?String(p):'0';if(e.classList.contains('pret')!==pret){e.classList.toggle('pret',pret);
  e.lastChild.textContent=pret?'Relâcher pour télécharger':'Vers le haut pour télécharger'}}
function va(vers,vit,fin,raideur){stop();var de={s:D.Z.s,x:D.Z.x,y:D.Z.y,dx:D.S.dx,dy:D.S.dy,r:D.S.r,k:D.S.k};
  D.anim=dosVoirRessort({de:de,vers:Object.assign({},de,vers),vit:vit||{},raideur:raideur,
    pas:function(v,fini){D.Z={s:v.s,x:v.x,y:v.y};D.S={dx:v.dx,dy:v.dy,r:v.r,k:v.k};peins();if(fini)D.anim=null},fin:fin})}
function repos(vit){va({dx:0,dy:0,r:0,k:1},vit)}
// Les décisions de l'automate, au levé du doigt.
function decide(r){if(!r)return;var g=D.geo,b;
  if(r.fait==='change'){var sens=r.sens,a=lien(sens),parti=false;if(!a)return repos();
    va({dx:-sens*g.W*1.3,r:-sens*10},{dx:r.vx*1000},null,420);
    (function guette(){if(!D.img||parti)return;if(Math.abs(D.S.dx)>g.W*0.9){parti=true;D.vient=true;a.click();return}
      requestAnimationFrame(guette)})()}
  else if(r.fait==='revient')repos();
  else if(r.fait==='telecharge'){telecharge();repos()}
  else if(r.fait==='ferme'){va({dy:g.H*0.7},{},function(){var c=q('main.voir a.croix');if(c)c.click()},500)}
  else if(r.fait==='lache'){b=dosVoirBorne({s:D.Z.s,x:D.Z.x+r.vx*325,y:D.Z.y+r.vy*325},g,false);va(b,{x:r.vx*1000,y:r.vy*1000})}
  else if(r.fait==='pince-fin'){var sm=dosVoirSmax(g),s=Math.min(sm,D.Z.s);
    va(s<=1.0001?fit():dosVoirBorne(dosVoirAutour(D.Z,s,g.W/2,g.H/2),g,false))}
  else if(r.fait==='double'){b=base();va(D.Z.s>1.01?fit():dosVoirBorne(dosVoirAutour(D.Z,2.5,r.x-b.x,r.y-b.y),g,false))}}
function telecharge(){var n=+D.img.dataset.n,bt=q('main.voir .bas form button'),ok=false;
  try{ok=isFinite(n)&&window.dosTelecharger&&window.dosTelecharger([n],bt)}catch(e){ok=false}
  if(!ok&&bt)bt.click();
  var e=D.tire;if(!e)return;clearTimeout(D.msg);e.classList.remove('pret');e.classList.add('fait');
  e.style.opacity='1';e.lastChild.textContent='Enregistré';
  D.msg=setTimeout(function(){D.msg=0;e.classList.remove('fait');e.style.opacity='0';
    e.lastChild.textContent='Vers le haut pour télécharger'},1600)}
// Ce que l'automate dit pendant le geste, peint à la prochaine image.
function suit(){var v=D.A.vue(),g=D.geo;
  if(v.etat==='h'){D.S={dx:v.dx,dy:0,r:v.dx/g.W*8,k:1}}
  else if(v.etat==='v'){D.S={dx:0,dy:v.dy,r:0,k:v.dy>0?1-Math.min(0.12,v.dy/g.H*0.25):1}}
  else if(v.etat==='deplace'){D.Z=dosVoirBorne({s:D.Z0.s,x:D.Z0.x+v.dx,y:D.Z0.y+v.dy},g,true)}
  else if(v.etat==='pince'){var b=base(),sm=dosVoirSmax(g),s=D.Z0.s*v.ratio;
    s=s<1?Math.max(0.6,1-(1-s)*0.5):s>sm?sm+(s-sm)*0.2:s;
    var z=dosVoirAutour(D.Z0,s,v.m0x-b.x,v.m0y-b.y);z.x+=v.mx-v.m0x;z.y+=v.my-v.m0y;
    D.Z=s>=1?dosVoirBorne(z,g,true):z}
  marque()}
function interrompu(dit){var r=D.A.annule();if(!r||!D.img)return;stop();
  garde('geste interrompu ('+dit+') : image recentrée à l\'ajustement');D.Z=fit();D.S={dx:0,dy:0,r:0,k:1};peins()}
function arme(sc){armees.add(sc);
  sc.addEventListener('pointerdown',function(e){if(!D.img||D.sc!==sc||e.button>0||e.target.closest('a,button,.refus'))return;
    var deja=D.A.etat()!=='repos';stop();
    if(!deja)D.A.regle({largeur:D.geo.W,hauteur:D.geo.H,prec:!!lien(-1),suiv:!!lien(1),zoome:D.Z.s>1.01});
    var r=D.A.pose(e.pointerId,e.clientX,e.clientY,e.timeStamp);if(r)D.Z0={s:D.Z.s,x:D.Z.x,y:D.Z.y};
    try{sc.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault()});
  sc.addEventListener('pointermove',function(e){if(D.A.etat()==='repos')return;D.A.bouge(e.pointerId,e.clientX,e.clientY,e.timeStamp);suit()});
  sc.addEventListener('pointerup',function(e){if(D.A.etat()==='repos')return;
    var r=D.A.leve(e.pointerId,e.clientX,e.clientY,e.timeStamp);
    if(r&&r.fait==='pince-fin'&&D.A.etat()==='fin')D.Z0={s:D.Z.s,x:D.Z.x,y:D.Z.y};decide(r)});
  sc.addEventListener('pointercancel',function(){interrompu('pointercancel')});
  sc.addEventListener('wheel',function(e){if(!D.img)return;e.preventDefault();stop();var g=D.geo,b=base(),
    s=Math.min(dosVoirSmax(g),Math.max(1,D.Z.s*Math.exp(-e.deltaY*(e.deltaMode?0.05:0.0022)))),z;
    z=s<=1.0001?fit():dosVoirBorne(dosVoirAutour(D.Z,s,e.clientX-b.x,e.clientY-b.y),g,false);D.Z=z;marque()},{passive:false})}
function cartes(sc,img){[-1,1].forEach(function(s){var a=lien(s);if(!a)return;var c=document.createElement('img'),g=D.geo;
  c.className='voir-carte'+(a.dataset.mini?'':' vide');c.alt='';c.setAttribute('aria-hidden','true');c.draggable=false;
  c.style.left=(img.offsetLeft+g.ox)+'px';c.style.top=(img.offsetTop+g.oy)+'px';c.style.width=g.cw+'px';c.style.height=g.ch+'px';
  if(a.dataset.mini){c.onerror=function(){c.classList.add('vide');c.removeAttribute('src')};c.src=a.dataset.mini}
  sc.insertBefore(c,img);D.cartes[s]=c})}
function astuce(sc){try{if(localStorage.getItem(ASTUCE))return;localStorage.setItem(ASTUCE,'1')}catch(e){return}
  var a=document.createElement('div');a.className='voir-astuce';a.setAttribute('role','status');
  a.textContent='Glissez pour changer, vers le haut pour enregistrer';sc.appendChild(a);
  requestAnimationFrame(function(){requestAnimationFrame(function(){a.classList.add('on')})});
  setTimeout(function(){a.classList.remove('on');setTimeout(function(){a.remove()},300)},4000)}
function quitte(){stop();var sc=D.sc;[-1,1].forEach(function(s){if(D.cartes[s])D.cartes[s].remove()});D.cartes={};
  D.A.annule();D.img=null;D.halo=null;D.zcle='';if(sc&&!sc.querySelector(':scope>img.vue'))sc.classList.remove('voir-doigt')}
function entre(sc,img){D.sc=sc;D.img=img;D.Z=fit();D.S={dx:0,dy:0,r:0,k:1};D.geo=geo(img);
  if(!armees.has(sc))arme(sc);sc.classList.add('voir-doigt');img.draggable=false;img.style.transformOrigin='0 0';
  if(D.vient){D.vient=false;img.classList.remove('entre-g','entre-d')}
  if(!sc.querySelector(':scope>.voir-tire')){sc.insertAdjacentHTML('beforeend','<div class="voir-tire" aria-live="polite">'+FLECHE+'<span>Vers le haut pour télécharger</span></div>')}
  D.tire=sc.querySelector(':scope>.voir-tire');D.halo=dosVoirHalo(sc,img,D.geo);cartes(sc,img);astuce(sc);peins()}
function video(){var v=q('main.voir .scene>video[data-mini]:not(.vient)');if(!v||armees.has(v))return;
  var go=function(){if(armees.has(v)||!v.videoWidth)return;armees.add(v);
    dosVoirHalo(v.parentNode,v,dosVoirGeo(v.clientWidth,v.clientHeight,v.videoWidth,v.videoHeight))};
  if(v.readyState>0)go();else v.addEventListener('loadedmetadata',go,{once:true})}
// Calée sur le viewport VISUEL quand la page est zoomée (n°662 l.24 ajout 1) ; rien sinon.
function cale(){var m=q('main.voir');if(!vv||!m)return;var s=vv.scale,st=m.style;
  if(Math.abs(s-1)<0.01){if(m.dataset.cale){['left','top','right','bottom','width','height','transform','transformOrigin']
    .forEach(function(k){st[k]=''});delete m.dataset.cale}return}
  m.dataset.cale='1';st.left=vv.offsetLeft+'px';st.top=vv.offsetTop+'px';st.right='auto';st.bottom='auto';
  st.width=vv.width*s+'px';st.height=vv.height*s+'px';st.transformOrigin='0 0';st.transform='scale('+1/s+')'}
function sync(){var img=q('main.voir .scene>img.vue:not(.vient)');cale();video();
  if(img===D.img)return;quitte();if(!img)return;
  if(img.complete&&img.naturalWidth)entre(img.parentNode,img);else img.addEventListener('load',plus,{once:true})}
var pf=0;function plus(){if(!pf)pf=requestAnimationFrame(function(){pf=0;sync()})}
new MutationObserver(plus).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
document.addEventListener('touchmove',function(e){if(e.touches.length>1&&D.sc&&D.sc.contains(e.target))e.preventDefault()},{passive:false});
['gesturestart','gesturechange'].forEach(function(t){document.addEventListener(t,function(e){if(D.img)e.preventDefault()},{passive:false})});
document.addEventListener('wheel',function(e){if(e.ctrlKey&&D.img&&e.target.closest&&e.target.closest('main.voir'))e.preventDefault()},{passive:false});
document.addEventListener('visibilitychange',function(){if(document.hidden)interrompu('appli quittée')});
addEventListener('blur',function(){interrompu('fenêtre quittée')});
addEventListener('resize',function(){if(D.img&&D.A.etat()==='repos'){var i=D.img;quitte();entre(i.parentNode,i)}});
if(vv){var vu=function(){if(!q('main.voir'))return;if(Math.abs(vv.scale-echelle)>0.01){
  garde('zoom de la page changé pendant la visionneuse ('+echelle.toFixed(2)+' → '+vv.scale.toFixed(2)+') : scène recalée');echelle=vv.scale}cale()};
  vv.addEventListener('resize',vu);vv.addEventListener('scroll',vu)}
window.dosVoirDoigt={etat:function(){return D.A.etat()},zoom:function(){return Object.assign({},D.Z)},
  geo:function(){return D.geo},glisse:function(){return Object.assign({},D.S)}};
sync()})();
(function(){if(window.dosSelArme)return;window.dosSelArme=1;
var G=null,LF=null,MODE=false,SEL=new Map(),ANCRE=null,LONG=null,AVALE=0,
VUES=['grille','liste'],ICONES={grille:"<svg viewBox='0 0 24 24'><rect x='4' y='4' width='6.5' height='6.5' rx='1.5'/><rect x='13.5' y='4' width='6.5' height='6.5' rx='1.5'/><rect x='4' y='13.5' width='6.5' height='6.5' rx='1.5'/><rect x='13.5' y='13.5' width='6.5' height='6.5' rx='1.5'/></svg>",liste:"<svg viewBox='0 0 24 24'><path d='M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'/></svg>"},COCHE="<svg viewBox='0 0 24 24'><path d='M5 12.5l4.5 4.5L19 7.5'/></svg>";
function vueLue(){var v='grille';try{v=localStorage.getItem('dos-vue')}catch(e){}return VUES.indexOf(v)<0?'grille':v}
function cartes(){return G?[].slice.call(G.querySelectorAll('.carte-t')):[]}
function cle(c){var b=c.querySelector('button.dl');if(!b)return null;
if(b.name==='un')return 'n:'+b.value;if(b.dataset.n!==undefined)return 'n:'+b.dataset.n;
if(b.dataset.d!==undefined)return 'd:'+b.dataset.d;return null}
function tete(){return document.querySelector('.liste .t-tete')}
function page(){return G&&G.closest('.liste')}
function barre(){var t=tete();if(!t)return null;var b=t.querySelector('.sel-barre');if(b)return b;
b=document.createElement('div');b.className='sel-barre';b.innerHTML='<span class="sel-n" role="status" aria-live="polite"></span>'+
'<button type="button"></button><button type="button"></button><button type="button">Annuler</button>';
['bt sel-tout','bt p sel-dl','bt sel-annule'].forEach(function(k,i){b.querySelectorAll('button')[i].className=k});t.appendChild(b);
b.querySelector('.sel-tout').addEventListener('click',function(){var tout=SEL.size<cartes().length;
cartes().forEach(function(c){coche(c,tout)});maj()});
b.querySelector('.sel-annule').addEventListener('click',annule);
b.querySelector('.sel-dl').addEventListener('click',telecharge);return b}
function maj(){var b=barre();if(!b)return;var n=SEL.size,t=cartes().length;
b.querySelector('.sel-n').textContent=n?n+(n>1?' sélectionnés':' sélectionné'):'Cochez au moins un élément';
b.querySelector('.sel-tout').textContent=n<t?'Tout cocher':'Tout décocher';
var d=b.querySelector('.sel-dl');d.textContent='Télécharger ('+n+')';
if(n){d.removeAttribute('aria-disabled');d.removeAttribute('title')}
else{d.setAttribute('aria-disabled','true');d.title='Cochez au moins un élément'}}
function case_(c){var k=c.querySelector('.sel-case');if(!k){k=document.createElement('span');k.className='sel-case';
k.setAttribute('role','checkbox');k.innerHTML=COCHE;c.appendChild(k)}return k}
function coche(c,oui){var k=cle(c);if(!k)return;if(oui)SEL.set(k,c);else SEL.delete(k);
c.classList.toggle('sel-oui',!!oui);case_(c).setAttribute('aria-checked',oui?'true':'false');ANCRE=c}
function entre(){if(MODE)return;MODE=true;var p=page();if(p)p.classList.add('sel-mode');
cartes().forEach(case_);try{history.pushState({dosSel:1},'',location.href)}catch(e){}maj()}
function quitte(){MODE=false;SEL.clear();var p=page();if(p)p.classList.remove('sel-mode');
cartes().forEach(function(c){c.classList.remove('sel-oui')})}
function annule(){if(history.state&&history.state.dosSel)history.back();else quitte()}
function bascule(c,plage){if(plage&&ANCRE&&ANCRE!==c){var t=cartes(),a=t.indexOf(ANCRE),z=t.indexOf(c);
if(a>=0&&z>=0){t.slice(Math.min(a,z),Math.max(a,z)+1).forEach(function(x){coche(x,true)});ANCRE=c;return maj()}}
coche(c,!SEL.has(cle(c)));maj()}
function ids(){var r=[],vu={};SEL.forEach(function(c,k){var l=k.charAt(0)==='n'?[+k.slice(2)]:
(window.dosDeplie?window.dosDeplie(k.slice(2)):[]);l.forEach(function(n){if(!vu[n]){vu[n]=1;r.push(n)}})});return r}
function telecharge(e){var b=e.currentTarget;if(!SEL.size){maj();b.blur();return}
var l=ids();if(!window.dosTelecharger){console.warn('[garde n°22] moteur absent : rien ne part');return}
window.dosTelecharger(l,b)}
function vue(v,anime){if(!G)return;v=VUES.indexOf(v)<0?'grille':v;var avant=null,ancre=null,haut=0;
if(anime&&!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){avant=new Map();
cartes().forEach(function(c){var r=c.getBoundingClientRect();avant.set(c,r);if(!ancre&&r.bottom>0){ancre=c;haut=r.top}})}
G.classList.toggle('vue-liste',v==='liste');try{localStorage.setItem('dos-vue',v)}catch(e){}
lueur(v);
if(!avant)return;if(ancre)window.scrollBy(0,ancre.getBoundingClientRect().top-haut);var h=innerHeight;
avant.forEach(function(a,c){var n=c.getBoundingClientRect();if((n.bottom<-h||n.top>2*h)&&(a.bottom<-h||a.top>2*h))return;
var dx=a.left-n.left,dy=a.top-n.top;if(Math.abs(dx)+Math.abs(dy)<1||!c.animate)return;
c.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)'})})}
function lueur(v){var s=G&&G.parentNode.querySelector('.sel-vues');if(s)s.querySelectorAll('button').forEach(function(b){
var on=b.dataset.vue===v;b.setAttribute('aria-pressed',on?'true':'false');b.classList.toggle('sel-on',on)})}
function toutSel(){entre();cartes().forEach(function(c){coche(c,true)});maj()}
function segment(){var o=document.createElement('div');o.className='sel-outils';var e=document.createElement('button');
e.type='button';e.className='bt sel-entre';e.textContent='Tout sélectionner';e.addEventListener('click',toutSel);
var s=document.createElement('div');s.className='sel-vues';s.setAttribute('role','group');
s.setAttribute('aria-label','Affichage');VUES.forEach(function(v){var b=document.createElement('button');b.type='button';
b.dataset.vue=v;b.innerHTML=ICONES[v]+(v==='grille'?'Grille':'Liste');b.addEventListener('click',function(){vue(v,true)});
s.appendChild(b)});o.appendChild(e);o.appendChild(s);o.style.cssText='justify-content:flex-start;margin-left:0;margin-right:0;padding-left:0';G.parentNode.insertBefore(o,G);dosAligne(o)}
function dosAligne(o){var h=document.querySelector('main h1'),f=o.firstElementChild;if(!h||!f)return;var d=f.getBoundingClientRect().left-h.getBoundingClientRect().left;if(Math.abs(d)<=1)return;o.style.marginLeft=(parseFloat(getComputedStyle(o).marginLeft)||0)-d+'px';console.warn('[garde n°662 l.27] rangée « Tout sélectionner » décalée de '+Math.round(d)+' px du titre : réalignée')}
function carteDe(e){var c=e.target&&e.target.closest&&e.target.closest('.carte-t');return c&&G&&G.contains(c)?c:null}
function arme(g){G=g;g.dosSel=1;segment();vue(vueLue(),false);
if(MODE){var p=page();if(p)p.classList.add('sel-mode');var garde=new Map(),perdus=0;
SEL.forEach(function(c,k){var n=cartes().filter(function(x){return cle(x)===k})[0];if(n)garde.set(k,n);else perdus++});
SEL=new Map();cartes().forEach(case_);garde.forEach(function(n){coche(n,true)});
console.warn('[garde n°22] liste reposée en mode sélection : '+SEL.size+' remis'+(perdus?', '+perdus+' disparus retirés':''));
if(SEL.size)maj();else quitte()}
function longCoche(c){if(LONG){clearTimeout(LONG.t);LONG=null}
entre();bascule(c,false);try{if(navigator.vibrate)navigator.vibrate(15)}catch(_){}}
g.addEventListener('contextmenu',function(e){var c=carteDe(e);if(!c)return;e.preventDefault();if(LF===c){LF=null;return}longCoche(c)});
g.addEventListener('dragstart',function(e){if(carteDe(e))e.preventDefault()});
g.addEventListener('pointerdown',function(e){var c=carteDe(e);if(!c||e.button>0)return;var x=e.clientX,y=e.clientY;
AVALE=0;LF=null;if(LONG)clearTimeout(LONG.t);LONG={x:x,y:y,t:setTimeout(function(){LONG=null;AVALE=1;LF=c;longCoche(c)},450)}});
function lache(e){if(LONG&&(e.type!=='pointermove'||Math.abs(e.clientX-LONG.x)+Math.abs(e.clientY-LONG.y)>10)){clearTimeout(LONG.t);LONG=null}}
['pointermove','pointerup','pointercancel'].forEach(function(t){g.addEventListener(t,lache)});
g.addEventListener('click',function(e){var c=carteDe(e);if(!c)return;
if(AVALE){AVALE=0;e.preventDefault();e.stopPropagation();return}
if(MODE||e.shiftKey){e.preventDefault();e.stopPropagation();entre();bascule(c,e.shiftKey);return}
if(!e.target.closest('a,button')){var a=c.querySelector('a.nm');if(a)a.click()}},true)}
document.addEventListener('keydown',function(e){if(!G||!G.isConnected)return;var t=e.target;
if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;
if((e.ctrlKey||e.metaKey)&&(e.key==='a'||e.key==='A')){e.preventDefault();return toutSel()}
if(e.key===' '){var c=t&&t.closest&&t.closest('.carte-t');if(c&&G.contains(c)){e.preventDefault();entre();bascule(c,e.shiftKey)}return}
if(e.key==='Escape'&&MODE){e.preventDefault();annule()}});
// l.26 : une carte ajoutée ou retirée en place par page_frais garde la sélection juste.
window.dosSelNeuve=function(c){if(MODE)case_(c)};
window.dosSelOublie=function(c){if(SEL.has(cle(c))){coche(c,false);maj()}};
// l.23 : le message de fin d'un téléchargement de sélection (« OK ») vide la sélection et quitte le mode.
window.dosQuitteSelection=function(){var h=history.state&&history.state.dosSel;quitte();if(h)history.back()};
window.addEventListener('popstate',function(){if(MODE&&!(history.state&&history.state.dosSel))quitte()});
function cherche(){var g=document.querySelector('.liste .grille:not(.decor)');if(g&&!g.dosSel&&g.querySelector('.carte-t button.dl'))arme(g)}
new MutationObserver(cherche).observe(document.documentElement,{childList:true,subtree:true});cherche()})();
