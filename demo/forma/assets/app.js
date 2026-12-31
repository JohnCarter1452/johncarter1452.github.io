(() => {
 'use strict';
 const el = (sel, parent = document) => parent.querySelector(sel);
 const all = (sel, parent = document) => [...parent.querySelectorAll(sel)];
 const ru = document.documentElement.lang === 'ru';
 const t = (en, other) => ru ? other : en;
 const pad = n => String(n).padStart(2,'0');
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const query = () => new URLSearchParams(location.search);
 const setQuery = (key, value, replace = false) => {
   const url = new URL(location.href);
   if (value) url.searchParams.set(key,value);
   else url.searchParams.delete(key);
   try { history[replace ? 'replaceState' : 'pushState'](null,'',url.href); } catch {/* local archive */}
   syncLanguage();
 };
 function syncLanguage(){
   all('.language-box a,.switch-lang').forEach(link => {
     const target = new URL(link.href);
     target.search = location.search;
     target.hash = location.hash;
     link.href = target.href;
   });
 }
 syncLanguage();
 window.addEventListener('hashchange', syncLanguage);
 const language = el('.language');
 document.addEventListener('click', e => {
   if (!language.contains(e.target)) language.open = false;
 });
 language.addEventListener('keydown', e => {
   if(e.key === 'Escape'){ language.open = false; el('summary',language).focus(); }
 });
 language.addEventListener('focusout', e => {
   if(!language.contains(e.relatedTarget)) language.open=false;
 });
 const menu=el('#menu');
 el('[data-open-menu]').addEventListener('click', () => menu.showModal());
 all('[data-close]').forEach(btn=>btn.addEventListener('click',()=>btn.closest('dialog').close()));
 window.addEventListener('pageshow',()=>{if(menu.open) menu.close()});
 // Leave content visible for search engines and without scripting.
 const revealNodes=all('[data-reveal]');
 if (!reduced.matches && 'IntersectionObserver' in window){
   const observer=new IntersectionObserver(entries=>{
     for(const item of entries){
       if(!item.isIntersecting)continue;
       item.target.classList.replace('reveal-ready','reveal-done');
       observer.unobserve(item.target);
     }
   },{rootMargin:'0px 0px 10px',threshold:.025});
   revealNodes.forEach(node=>{
     if(node.getBoundingClientRect().top > innerHeight){
       node.classList.add('reveal-ready');
       observer.observe(node);
     }
   });
 }
 function directionKeys(e,move){
   if(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
   if (e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
   e.preventDefault();
   move(e.key==='ArrowLeft'?-1:1);
 }
 function carousel(root,stage,move){
   all('[data-dir]',root).forEach(button=>button.addEventListener('click',()=>move(+button.dataset.dir)));
   let start=null;
   stage.addEventListener('touchstart',e=>{
     start=e.touches.length===1&&!e.target.closest('a,button') ? e.touches[0] : null;
   },{passive:true});
   stage.addEventListener('touchend',e=>{
     if(!start)return;
     const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
     if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.7) move(dx<0?1:-1);
     start=null;
   },{passive:true});
 }
 const hero=el('[data-hero]');
 if(hero){
   const scenes=all('.scene',hero), captions=all('.scene-info',hero);
   let current=0;
   const load=(i)=>{
     const img=el('img',scenes[i]);
     if(img.dataset.src){
       img.loading='eager';
       img.srcset=img.dataset.srcset;
       img.src=img.dataset.src;
       delete img.dataset.src;
     }
     return img;
   };
   const move=dir=>{
     current=(current+dir+scenes.length)%scenes.length;
     const index=current;
     const incoming=load(index);
     function swap(){
       if(index!==current)return;
       scenes.forEach((scene,i)=>{
         scene.classList.toggle('show',i===index);
         captions[i].hidden=i!==index;
       });
       el('[data-number]',hero).textContent=pad(index+1);
       el('.track i',hero).style.transform='translateX('+100*index+'%)';
     }
     if(incoming.complete)swap();
     else incoming.addEventListener('load',swap,{once:true});
   };
   carousel(hero,hero,move);
   document.addEventListener('keydown',e=>{
     if(!el('dialog[open]')&&!language.open&&hero.getBoundingClientRect().bottom>innerHeight*.35) directionKeys(e,move);
   });
   el('.car-controls',hero).addEventListener('pointerenter',()=>{
     load((current+1)%scenes.length);
     load((current+scenes.length-1)%scenes.length);
   },{once:true});
   let queued=false;
   function shift(){
     queued=false;
     if(!reduced.matches && scrollY<hero.offsetHeight+60)
       hero.style.setProperty('--travel',Math.round(Math.max(0,scrollY)*.137)+'px');
   }
   window.addEventListener('scroll',()=>{
     if(!queued&&!reduced.matches){queued=true;requestAnimationFrame(shift)}
   },{passive:true});
   shift();
 }
 const grid=el('.catalog-grid');
 if(grid){
   const category=el('#category');
   const filters=all('[data-filter]'), layouts=all('[data-layout]'), cards=all('[data-category]');
   const apply=()=>{
     let type=query().get('type');
     if(!filters.some(f=>f.dataset.filter===type)) type='all';
     category.value=type;
     const layout=query().get('view')==='list'?'list':'grid';
     let total=0;
     cards.forEach(card=>{
       card.hidden=!(type==='all'||card.dataset.category.split(' ').includes(type));
       if(!card.hidden)total++;
     });
     filters.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.filter===type)));
     layouts.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.layout===layout)));
     grid.dataset.mode=layout;
     el('#matches').textContent=pad(total);
     syncLanguage();
   };
   category.addEventListener('change',()=>{
     setQuery('type',category.value==='all'?'':category.value);
     apply();
   });
   [...filters,...layouts].forEach(btn=>btn.addEventListener('click',()=>{
     if(btn.getAttribute('aria-pressed')==='true')return;
     const {filter,layout}=btn.dataset;
     if(filter) setQuery('type',filter==='all'?'':filter);
     if(layout) setQuery('view',layout==='grid'?'':layout,true);
     apply();
     grid.classList.remove('filtered');
     void grid.offsetWidth;
     grid.classList.add('filtered');
   }));
   window.addEventListener('popstate',apply);
   apply();
 }
 const viewer=el('#viewer');
 if(viewer){
   const sources=all('[data-photo]'),stage=el('.image-stage',viewer),big=el('img',stage);
   let current=0;
   function select(index){
     current=(index+sources.length)%sources.length;
     const src=el('img',sources[current]);
     big.alt=src.alt;
     big.src=src.src;
     el('.view-count',viewer).textContent=pad(current+1)+' / '+pad(sources.length);
     el('.view-desc',viewer).textContent=src.alt;
     if(!reduced.matches)big.animate([{opacity:.28,transform:'scale(.987)'},{opacity:1,transform:'none'}],{duration:420,easing:'ease-out'});
   }
   function open(i){select(i);viewer.showModal()}
   sources.forEach((btn,i)=>btn.addEventListener('click',()=>open(i)));
   el('[data-gallery]').addEventListener('click',()=>open(0));
   carousel(viewer,stage,step=>select(current+step));
   viewer.addEventListener('keydown',e=>directionKeys(e,step=>select(current+step)));
   stage.addEventListener('click',e=>{if(e.target===stage)viewer.close()});
   all('[data-drawing]').forEach(btn=>{
     btn.addEventListener('click',()=>{
       all('[data-drawing]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
       all('[data-sheet]').forEach(sheet=>{
         sheet.hidden=sheet.dataset.sheet!==btn.dataset.drawing;
         if(!sheet.hidden&&!reduced.matches)sheet.animate([{opacity:.1},{opacity:1}],280);
       });
     });
   });
 }
 const form=el('#brief');
 if(form){
   const answer=el('#prepared'), preview=el('#preview'), info=el('#info');
   const f=form.elements;
   const reference=query().get('reference');
   if(reference && [...f.reference.options].some(o=>o.value===reference)){
     f.reference.value=reference;
     f.type.value=f.reference.selectedOptions[0].dataset.type;
   }
   f.reference.addEventListener('change',()=>{
     if(!f.type.value && f.reference.value)f.type.value=f.reference.selectedOptions[0].dataset.type;
   });
   let contents='', downloadUrl;
   const title=t('FORMA — Project enquiry','FORMA — Заявка на проект');
   const inbox=form.dataset.inbox;
   const send=el('[data-mail]'), share=el('[data-share]');
   const copy=async(text,success,target)=>{
     try{
       await navigator.clipboard.writeText(text);
       target.textContent=success;
     }catch{
       const node=target===info?preview:el('.inbox');
       const select=getSelection(),range=document.createRange();
       range.selectNodeContents(node); select.removeAllRanges();select.addRange(range);
       target.textContent=t('Text selected. Use Copy on your device.','Текст выделен. Используйте команду «Копировать».');
     }
   };
   if(inbox){
     const btn=el('[data-copy-email]');
     btn.addEventListener('click',()=>copy(inbox,t('Email copied','Адрес скопирован'),btn));
   }
   [f.namedItem('name'),f.message].forEach(input=>input.addEventListener('input',()=>{
     input.setCustomValidity(input.value&&!input.value.trim()?t('Please enter some text.','Введите текст.'):'');
   }));
   form.addEventListener('submit',e=>{
     e.preventDefault();
     if(!form.reportValidity()) return;
     const rows=[
       [t('Name','Имя'),f.namedItem('name').value],
       ['Email',f.email.value],
       [t('Project type','Тип проекта'),f.type.selectedOptions[0].text],
       [t('Location','Место'),f.place.value],
       [t('Reference','Ориентир'),f.reference.value?f.reference.selectedOptions[0].text:'']
     ];
     contents=title+'\n\n'+rows.filter(([,v])=>v.trim()).map(([label,v])=>label+': '+v.trim()).join('\n')+'\n\n'+f.message.value.trim();
     preview.textContent=contents;
     if(downloadUrl)URL.revokeObjectURL(downloadUrl);
     downloadUrl=URL.createObjectURL(new Blob(['\ufeff',contents],{type:'text/plain;charset=utf-8'}));
     el('[data-download]').href=downloadUrl;
     send.href='mailto:'+inbox+'?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(contents);
     share.hidden=typeof navigator.share!=='function';
     info.textContent='';
     form.hidden=true;answer.hidden=false;
     el('h2',answer).focus();
   });
   el('[data-copy]').addEventListener('click',()=>copy(contents,t('Brief copied.','Заявка скопирована.'),info));
   share.addEventListener('click',async()=>{
     try {await navigator.share({title,text:contents})}
     catch(err){if(err.name!=='AbortError')info.textContent=t('Sharing is unavailable. Copy or download the brief.','Используйте копирование или скачивание.')}
   });
   el('[data-edit]').addEventListener('click',()=>{
     answer.hidden=true;form.hidden=false;
     f.namedItem('name').focus();
   });
 }
})();


// Interior index. Native button and link semantics stay available on touch and keyboard.
(() => {
 const controls = [...document.querySelectorAll('[data-room]')];
 if(!controls.length) return;
 function show(index) {
   controls.forEach((b,i)=>{
     b.setAttribute('aria-pressed', String(i===index));
     document.getElementById(b.getAttribute('aria-controls')).hidden = i!==index;
   });
 }
 controls.forEach((b,i)=>{
   b.addEventListener('click',()=>show(i));
   b.addEventListener('keydown',e=>{
     const names={ArrowRight:i+1,ArrowDown:i+1,ArrowLeft:i-1,ArrowUp:i-1,Home:0,End:controls.length-1};
     if(!(e.key in names))return;
     e.preventDefault();
     const idx=(controls.length+names[e.key])%controls.length;
     show(idx);
     controls[idx].focus();
   });
 });
})();
