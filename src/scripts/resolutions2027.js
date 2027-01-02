// Behaviour for /personal/2027-resolutions (see src/components/Resolutions2027.astro).
const $=i=>document.getElementById(i),P=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${P(d.getMonth()+1)}-${P(d.getDate())}`;
const D=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c,12)};
const add=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return iso(d)};
const dow=s=>(D(s).getDay()+6)%7, mon=s=>add(s,-dow(s));
const fmt=(s,o)=>D(s).toLocaleDateString('en-US',o);
const DN=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],A='2027-01-01',Z='2027-12-31',W0='2026-12-28';
const clamp=s=>s<A?A:s>Z?Z:s;

/* Tue, Wed, Thu, Sat, Sun miles, plan weeks 4 to 25 */
const RUN=[[0,0,0,6.5,0],[3.5,3,3.5,9.4,0],[4,3,4,10.3,0],[4,4,4,11.3,0],[3,3,3,8.5,0],[4,3.5,4,12.4,2],[4.5,4,4.5,13.6,3],[5,4,5,14.9,3.5],[4,3,4,11,3],[5,4.5,5,16.3,4],[5,5,5,17.9,5],[5.5,5,5.5,19.6,6],[4,4,4,14,4],[5.5,5,5.5,21.5,7],[6,5,6,23.6,9],[6,5,6,25.9,10],[5,4,5,18,5],[5,5,5,28.4,12],[5,4,3,13.1,3],[5,5,5,30,4],[5,4,4,12,4],[4,3,2.5,70,0]];
const SIM=[9,10,11,13,14,15,17,19],RD=[1,2,3,5,6];
const WO={1:'Workout 1, lower',2:'Workout 2, pull',3:'Workout 3, lower',4:'Workout 4, push'};

function week(m){
  const n=Math.round((D(m)-D(W0))/6048e5),s=set.attempt,last=21+s;
  const i=n<=20?n:n<last?20:n===last?21:-1;
  let lifts=i<0?(n===last+1?0:4):i<=4?4:i<=12?3:i<=17?2:i<=20?1:0;
  if(set.lifts==='four')lifts=4;
  if(n===0)lifts=1;
  const runs=i<0?null:RUN[i].map((mi,k)=>mi&&{k,mi,d:RD[k],t:k===3&&i===18?'Indy Mini':k===3&&i===21?'70 attempt':mi+' mi'+(k===3&&SIM.includes(i)?' sim':'')}).filter(Boolean);
  const sched=n===0?{4:4}:lifts===4?{0:2,1:1,3:3,4:4}:lifts===3?{1:1,3:3,4:n%2?2:4}:lifts===2?{1:1,3:3}:lifts===1?{1:3}:{};
  return{n,lifts,runs,sched,dress:n>0,after:n>last};
}

/* state: days, plan settings, goals and monthly reviews */
const S={days:{},plan:{},goals:null,reviews:{}},set={attempt:0,lifts:'taper',clock:false};
let revOn=false,ready=false,canEdit=false,now=iso(new Date()),err='',slow='',send=null;
let sel=clamp(now),view=sel.slice(0,7),rev='';
const esc=t=>String(t).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const get=s=>S.days[s]||{};
const open=s=>ready&&canEdit&&s<=now;
const days=m=>[0,1,2,3,4,5,6].map(i=>add(m,i)).filter(s=>s>=A&&s<=Z);
const BASE=[['walk','15 min walk','daily'],['tea','Tea in the morning','daily'],['meditate','15 min meditation','daily'],['phone','No phone for 15 min before bed','daily'],['lift','Morning lift','weekly'],['run','Runs, 70-mile plan','weekly'],['dress','Dress up one weekday','weekly'],['recap','Write and publish a weekly recap','weekly']].map(([id,name,kind])=>({id,name,kind,from:A}));
const goals=()=>S.goals||BASE;
/* goals carry a start and an end date, so changing them never rescores the past */
const act=(g,s)=>g.from<=s&&(!g.to||s<=g.to);
const daily=s=>goals().filter(g=>g.kind==='daily'&&act(g,s));
const logged=s=>daily(s).some(g=>typeof get(s)[g.id]==='boolean');
const score=s=>daily(s).filter(g=>get(s)[g.id]===true).length;
const full=s=>{const n=daily(s).length;return n>0&&score(s)===n};
const lvl=s=>{if(!logged(s))return -1;const r=score(s)/daily(s).length;return r===0?0:r===1?4:r<=.5?1:2};
const arr=(o,k)=>Array.isArray(o[k])?o[k].filter(Number.isInteger):[];
function tally(m){
  const w=week(m),ds=days(m),by={L:{},R:{},dress:'',recap:''},items=[];
  for(const s of ds){const o=get(s);arr(o,'lifts').forEach(x=>by.L[x]=s);arr(o,'runs').forEach(x=>by.R[x]=s);if(o.dress===true)by.dress=s;if(o.recap===true)by.recap=s}
  for(const g of goals()){if(g.kind!=='weekly'||!act(g,ds[0]))continue;
    let done,need;
    if(g.id==='lift'){done=Object.keys(by.L).length;need=w.lifts}
    else if(g.id==='run'){done=w.runs?w.runs.filter(x=>by.R[x.k]).length:0;need=w.runs?w.runs.length:0}
    else if(g.id==='dress'){done=by.dress?1:0;need=w.dress?1:0}
    else if(g.id==='recap'){done=by.recap?1:0;need=1}
    else{done=ds.filter(s=>get(s)[g.id]===true).length;need=g.times||1}
    items.push({g,done,need})}
  const sc=items.filter(x=>x.need);
  return{...w,by,items,any:items.some(x=>x.done),pct:sc.length?sc.reduce((a,x)=>a+Math.min(1,x.done/x.need),0)/sc.length:0};
}

/* monthly review: opens on the last day of the month and stays open a week */
const last=v=>{const[y,m]=v.split('-').map(Number);return iso(new Date(y,m,0,12))};
const revOpen=v=>now>=last(v)&&now<=add(last(v),7);
const dueMonth=()=>{const v=clamp(now).slice(0,7),p=v>'2027-01'?add(v+'-01',-1).slice(0,7):'';return p&&revOpen(p)&&!(S.reviews[p]||{}).done?p:v};
/* edits start the day after the month ends, or today when the review runs late */
const starts=v=>{const n=add(last(v),1);return n<now?now:n};
function monthStats(v){
  const end=last(v),f=v+'-01',cap=end<now?end:now,out=[];
  const wks=[];for(let m=mon(f);m<=end;m=add(m,7)){const ds=days(m);if(ds.length&&ds[ds.length-1].slice(0,7)===v&&m<=now)wks.push(tally(m))}
  for(const g of goals()){
    let done=0,need=0,unit='days';
    if(g.kind==='daily'){for(let s=f;s<=cap;s=add(s,1))if(act(g,s)){if(get(s)[g.id]===true)done++;if(s<now||typeof get(s)[g.id]==='boolean')need++}}
    else{unit=g.id==='lift'?'lifts':g.id==='run'?'runs':g.times>1?'times':'weeks';for(const t of wks){const x=t.items.find(i=>i.g.id===g.id);if(x){done+=Math.min(x.done,x.need);need+=x.need}}}
    if(need||act(g,cap)||g.from>=f&&g.from<=add(end,8))out.push({g,done,need,unit});
  }
  return out;
}

/* saving: one write at a time per document */
const pend={};
const body=p=>{const[a,b]=p.split('/');return a==='days'?S.days[b]||{}:a==='reviews'?S.reviews[b]||{}:b==='goals'?{list:goals()}:{...set}};
async function save(p){
  if(!send||!canEdit)return;
  if(pend[p]){pend[p]=2;return}
  pend[p]=1;
  try{do{pend[p]=1;await send(p,JSON.parse(JSON.stringify(body(p))))}while(pend[p]===2);err=''}
  catch(e){err=e&&e.locked?'You have been signed out. Enter the password again, then redo that last change.':'That last change did not save. Check your connection and try it again.'}
  delete pend[p];note();
}
function edit(s,f){if(!open(s))return;const o={...get(s)};f(o);S.days[s]=o;save('days/'+s);draw()}
/* fold a fresh copy of the store in, keeping anything still being written */
function take(docs){
  const d={},r={};let g=null,pl={};
  for(const[p,v]of Object.entries(docs)){const[a,b]=p.split('/');if(a==='days')d[b]={...v};else if(a==='reviews')r[b]={...v};else if(b==='goals')g=v;else if(b==='plan')pl=v}
  const f=document.activeElement,hold={...pend};
  if(f===$('where'))hold['days/'+f.dataset.s]=1;if(f===$('rnote'))hold['reviews/'+f.dataset.v]=1;
  for(const p in hold){const[a,b]=p.split('/');if(a==='days')d[b]=S.days[b]||d[b]||{};if(a==='reviews')r[b]=S.reviews[b]||r[b]||{}}
  S.days=d;S.reviews=r;
  if(!hold['settings/goals'])S.goals=g&&Array.isArray(g.list)?g.list.filter(x=>x&&/^[a-z0-9]{1,24}$/.test(x.id)&&typeof x.name==='string'&&typeof x.from==='string'&&(x.kind==='daily'||x.kind==='weekly')):null;
  if(!hold['settings/plan']){set.attempt=[0,1,2].includes(pl.attempt)?pl.attempt:0;set.lifts=pl.lifts==='four'?'four':'taper';set.clock=pl.clock===true}
}

/* icons */
const BM={"meditate": "M12 2.500a2.500 2.500 0 1 1 0 5a2.500 2.500 0 1 1 0-5ZM12 10c-3 0-4 2-4.500 4.500L4 17M12 10c3 0 4 2 4.500 4.500L20 17M9 15.500l-5 3.500c-1 1 0 2.500 2 2h12c2 .5 3-1 2-2l-5-3.500", "walk": "M8 3c4 0 3 6 2 9H6C5 9 4 3 8 3ZM6 15h4c0 5-4 5-4 0ZM16 7c4 0 3 6 2 9h-4c-1-3-2-9 2-9ZM14 19h4c0 4-4 4-4 0Z", "tea": "M3 10h14v4c0 4-3 7-7 7s-7-3-7-7ZM17 11c6-1 5 7-1 6M8 7c-3-2 2-3 0-5M13 7c-3-2 2-3 0-5", "phone": "M7 2h10v20H7ZM10.500 18.500h3M3 4l18 16", "dress": "M8 2v5l2 4L5 22h14l-5-11 2-4V2M8 7c3 2 5 2 8 0M10 11h4", "lift": "M7 12h10M7 5v14M17 5v14M3.500 8v8M20.500 8v8", "run": "M3 8c2 2 5 1 6-3l6 7c2 2 6 1 6 5v2H3ZM3 16h18M11 11l2-2M13.500 13l2-2", "star": "M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8Z", "review": "M5 4h14v17H5ZM9 2v4M15 2v4M8 13l3 3 5-6", "recap": "M4 20l1-5L16 4l4 4L9 19ZM13 7l4 4M13 21h8"};
const ic=(k,z)=>`<svg class="i" aria-hidden="true" width="${z}" height="${z}" viewBox="0 0 24 24"><path d="${BM[k]||BM.star}"/></svg>`;

/* drawing */
function yn(s,g,pre=''){const k=g.id,v=get(s)[k],dis=open(s)?'':'disabled';
  return`<div class="yn" role="group" aria-label="${pre}${esc(g.name)}"><button id="${k}-y-${s}" data-a="day|${k}|1|${s}" aria-pressed="${v===true}" ${dis}>Yes</button><button class="n" id="${k}-n-${s}" data-a="day|${k}|0|${s}" aria-pressed="${v===false}" ${dis}>No</button></div>`}
function panel(){
  const s=sel,m=mon(s),t=tally(m),o=get(s),d=dow(s),dis=open(s)?'':'disabled',y=add(s,-1),today=s===now;
  $('day').textContent=fmt(s,{weekday:'short',month:'short',day:'numeric'});
  $('pd').disabled=s<=A;$('nd').disabled=s>=Z||s>=now;
  let h='';const ph=daily(y).find(g=>g.id==='phone');
  if(canEdit&&today&&y>=A&&ph&&typeof get(y).phone!=='boolean')h+=`<div class="row last">${ic('phone',28)}<p>Last night: no phone for 15 min before bed?</p>${yn(y,ph,'Last night, ')}</div>`;
  for(const g of daily(s))h+=`<div class="row">${ic(g.id,28)}<p>${esc(g.name)}${g.id==='phone'&&canEdit&&today?'<small>Answer this one tomorrow morning</small>':''}</p>${yn(s,g)}</div>`;
  $('daily').innerHTML=h||'<p class="hint">No daily goals right now.</p>';
  const on=b=>b?fmt(b,{weekday:'short'}):'';
  const chip=(a,id,label,by)=>{const mine=by===s,other=by&&!mine;return`<button id="${id}" data-a="${a}" aria-pressed="${mine}" class="${other?'else':''}" ${other?'disabled':dis}>${label}${other?` · ${on(by)}`:''}</button>`};
  const wk=(k,n,c,b)=>`<div class="wk"><div>${ic(k,28)}<p>${esc(n)}</p><b>${c}</b></div>${b}</div>`;
  const has=k=>t.items.some(x=>x.g.id===k),wd=has('lift')&&t.sched[d],rd=has('run')&&t.runs&&t.runs.find(x=>x.d===d);
  let w=`<h3 class="sub"><span>This week</span><span>${Math.round(t.pct*100)}%</span></h3>`;
  if(has('lift')||has('run'))w+=`<p class="meta">On the plan for ${DN[d]}: ${[wd&&WO[wd],rd&&(/ mi( |$)/.test(rd.t)?rd.t+' run':rd.t)].filter(Boolean).join(' + ')||'rest'}.</p>`;
  for(const{g,done,need}of t.items){
    if(g.id==='lift')w+=wk('lift',g.name,need?`${done} of ${need}`:done||'Off',`<div class="chips">${[1,2,3,4].map(x=>chip('lift|'+x,'lift'+x,WO[x],t.by.L[x])).join('')}</div>`
      +(arr(o,'lifts').some(x=>x===1||x===3)&&(d===4||d===5)&&!t.after?`<p class="hint warn">${d===4?'Lower body the day before Saturday’s long run. Swap in an upper workout.':'Lower body on long-run day. Swap it to a weekday.'}</p>`:''));
    else if(g.id==='run')w+=wk('run',g.name,t.runs?`${done} of ${need}`:'No plan',t.runs?`<div class="chips">${t.runs.map(x=>chip('run|'+x.k,'run'+x.k,`${DN[x.d]} ${x.t}`,t.by.R[x.k])).join('')}</div>${canEdit?'<p class="hint">Tap the run you did today, even if you moved it.</p>':''}`:`<div class="chips">${chip('run|9','run9','I ran',arr(o,'runs').includes(9)?s:'')}</div><p class="hint">Not scored until there is a new plan.</p>`);
    else if(g.id==='dress')w+=wk('dress',g.name,need?(done?'Done':'0 of 1'):'Starts Mon',d>4?`<p class="hint">${done?'Done '+on(t.by.dress)+'.':'Weekdays only.'}</p>`:`<div class="chips">${chip('flag|dress','dress1','Dressed up today',t.by.dress)}</div>`);
    else if(g.id==='recap')w+=wk('recap',g.name,done?'Done':'0 of 1',`<div class="chips">${chip('flag|recap','recap1','Published today',t.by.recap)}</div>`);
    else w+=wk(g.id,g.name,`${done} of ${need}`,`<div class="chips">${chip('flag|'+g.id,'f'+g.id,'Did it today',o[g.id]===true?s:'')}</div>`);
  }
  $('weekly').innerHTML=w;
  const q=$('where');q.hidden=!canEdit||o.recap!==true;if(document.activeElement!==q||q.dataset.s!==s)q.value=typeof o.where==='string'?o.where:'';q.dataset.s=s;q.disabled=!open(s);
}
function cal(){
  const[,m]=view.split('-').map(Number),f=`${view}-01`,end=last(view);
  $('mon').textContent=fmt(f,{month:'long',year:'numeric'});$('pm').disabled=m===1;$('nm').disabled=m===12;
  let h=[...DN,'Week'].map(x=>`<span class="h">${x==='Week'?'Wk':x[0]}</span>`).join('');
  const wg=goals().filter(g=>g.kind==='weekly');
  for(let w=mon(f);w<=end;w=add(w,7)){
    for(let i=0;i<7;i++){const s=add(w,i);if(s.slice(0,7)!==view){h+='<span></span>';continue}
      const l=lvl(s),o=get(s),ks=wg.filter(g=>g.id==='lift'?arr(o,'lifts').length:g.id==='run'?arr(o,'runs').length:o[g.id]===true);
      const nm=ks.map(g=>g.name);if(s===end)nm.push('goal review day');
      h+=`<button class="c ${l<0?'none':'l l'+l}${s===sel?' sel':''}" id="c${s}" data-d="${s}" ${s<=now?'':'disabled'} aria-label="${fmt(s,{month:'long',day:'numeric'})}, ${l<0?'not logged':score(s)+' of '+daily(s).length+' daily'}${nm.length?', '+esc(nm.join(', ')):''}"><b>${+s.slice(8)}</b><i>${ks.slice(0,4).map(g=>ic(g.id,12)).join('')}${s===end?ic('review',12):''}</i></button>`}
    const t=tally(w),p=Math.round(t.pct*100),show=ready&&t.items.length&&(t.any||add(w,6)<now);
    h+=show?`<span class="c w l l${Math.round(t.pct*4)}" style="border:2px solid" aria-label="Weekly goals ${p}%"><b>${p}%</b></span>`:'<span class="c w none" style="border:2px dashed;opacity:.5"></span>';
  }
  $('cal').innerHTML=h;
}
function year(){
  $('yr').innerHTML=[...Array(12)].map((_,i)=>{const v=`2027-${P(i+1)}`,n=+last(v).slice(8),off=dow(v+'-01');
    return`<button id="y${v}" data-m="${v}"><h3>${fmt(v+'-01',{month:'long'})}</h3><span class="mm">${'<s></s>'.repeat(off)}${[...Array(n)].map((_,j)=>{const l=lvl(`${v}-${P(j+1)}`);return`<u class="${l<0?'':'on l l'+l}"></u>`}).join('')}</span></button>`}).join('');
}
function stats(){
  let perfect=0;for(let s=A;s<=Z&&s<=now;s=add(s,1))if(full(s))perfect++;
  let k=0,s=clamp(now);
  if(!full(s))s=add(s,-1);
  /* last night's phone answer may still be waiting: don't break the streak over it */
  if(s>=A&&!full(s)){const o=get(s),d=daily(s);if(d.some(g=>g.id==='phone')&&o.phone===undefined&&d.length>1&&score(s)===d.length-1)s=add(s,-1)}
  while(s>=A&&full(s)){k++;s=add(s,-1)}
  $('streak').textContent='Streak '+k;$('perfect').textContent='Perfect days '+perfect;
}
function review(){
  if(!rev)rev=dueMonth();
  const v=rev,name=fmt(v+'-01',{month:'long'}),op=canEdit&&ready&&revOpen(v),ch=op&&v!=='2027-12',st=starts(v),r=S.reviews[v]||{},day=x=>fmt(x,{month:'short',day:'numeric'});
  $('rname').textContent=name+' review';$('rtog').setAttribute('aria-expanded',revOn);$('rbody').hidden=$('pr').hidden=$('nr').hidden=!revOn;$('pr').disabled=v==='2027-01';$('nr').disabled=v>=clamp(now).slice(0,7);
  $('rwhen').textContent=r.done?`Reviewed ${day(r.done)}.`:now<last(v)?`Opens ${fmt(last(v),{weekday:'long',month:'long',day:'numeric'})}. Here is how it’s going so far.`:op?`Open until ${day(add(last(v),7))}. ${ch?`Keep, drop or add goals. Changes start ${day(st)}.`:'That’s the year.'}`:'Not reviewed.';
  $('rlist').innerHTML=monthStats(v).map(({g,done,need,unit})=>{
    const p=need?Math.round(done/need*100):0,isNew=g.from>last(v),gone=g.to&&g.to>=last(v)&&g.to<=add(last(v),7);
    return`<div class="rg${gone?' gone':''}">${ic(g.id,28)}<div><p>${esc(g.name)}</p><div class="rb"><span style="width:${p}%"></span></div><small>${isNew?'New, starts '+day(g.from):gone?(need?`${done} of ${need} ${unit}. `:'')+'Ends '+day(g.to):need?`${done} of ${need} ${unit}`:'Nothing to count yet'}</small></div>${ch?`<button id="rg-${g.id}" data-a="${isNew?'del':gone?'keep':'drop'}|${g.id}">${isNew?'Remove':gone?'Undo':'Drop'}</button>`:''}</div>`}).join('');
  $('radd').hidden=!ch;$('rnw').hidden=!canEdit||now<last(v);$('rdone').hidden=!op;$('rdone').textContent=r.done?'Reviewed':'Finish review';$('rdone').setAttribute('aria-pressed',!!r.done);
  const q=$('rnote');if(document.activeElement!==q||q.dataset.v!==v)q.value=typeof r.note==='string'?r.note:'';q.dataset.v=v;
  $('gtl').hidden=$('gk').value!=='weekly';
}
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
const SH={a:'8,0 48,0 40,9 16,9',b:'56,6 56,44 47,38 47,14',c:'56,52 56,90 47,82 47,58',d:'8,96 48,96 40,87 16,87',e:'0,52 0,90 9,82 9,58',f:'0,6 0,44 9,38 9,14',g:'10,48 16,43 40,43 46,48 40,53 16,53'};
function clock(){
  const n=new Date(),h=n.getHours(),t=String(h%12||12).padStart(2,' ')+P(n.getMinutes()),X=[0,70,164,234];
  $('time').innerHTML=X.map((x,i)=>`<g transform="translate(${x})">${Object.keys(SH).map(k=>`<polygon points="${SH[k]}" class="${(SEG[t[i]]||'').includes(k)?'':'off'}"/>`).join('')}</g>`).join('')+`<g class="col"><rect x="140" y="28" width="10" height="10"/><rect x="140" y="58" width="10" height="10"/></g><g font-weight="800" font-size="18"><text x="300" y="16" class="${h<12?'':'off'}">AM</text><text x="300" y="95" class="${h>11?'':'off'}">PM</text></g>`;
  $('time').setAttribute('aria-label',n.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}));
  $('date').textContent=n.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  const d=iso(n);if(d!==now){const was=sel===clamp(now);now=d;if(was&&document.activeElement!==$('where')){sel=clamp(now);view=sel.slice(0,7)}if(document.activeElement!==$('rnote'))rev='';draw()}
}
function note(){
  const v=dueMonth(),due=ready&&canEdit&&revOpen(v)&&!(S.reviews[v]||{}).done;
  const t=err||(ready?due?`It’s time for your ${fmt(v+'-01',{month:'long'})} goal review.`:'':slow||'Loading the log…');
  $('ntext').textContent=t;$('note').hidden=!t;$('ngo').hidden=!due||!!err;
  const ed=ready&&canEdit;$('set').hidden=ready&&!canEdit;
  for(const i of['quest','lift','att'])$(i).disabled=!ed;
  $('quest').checked=set.clock;$('lift').value=set.lifts;$('att').value=set.attempt;
}
function draw(){const f=document.activeElement&&document.activeElement.id;panel();cal();year();stats();review();note();if(f&&$(f)&&document.activeElement!==$(f))$(f).focus({preventScroll:true})}

/* blossoms, halftone fields, burst */
const PET='M0-8C-6-16-20-26-17-42L-8-38L0-48L8-38L17-42C20-26 6-16 0-8Z';
const sak=(c,w=3,f='none')=>`<g fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${[0,1,2,3,4].map(i=>`<path transform="rotate(${i*72})" d="${PET}"/>`).join('')}${[...Array(10)].map((_,i)=>`<path transform="rotate(${i*36+18})" d="M0-5V${i%2?-16:-22}"/>`).join('')}<circle r="4"/></g>`;
function burst(x,y,n){for(let i=0;i<n;i++){const e=document.createElement('div');e.className='sp';const a=Math.random()*6.3,r=50+Math.random()*(n>20?240:80);
 e.style.cssText=`left:${x}px;top:${y}px;--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r}px`;e.innerHTML=`<svg viewBox="-54 -54 108 108">${sak(['#1c128a','#ff7a1a','#1c128a','#e0007a'][i%4],5,i%2?'#b9ec10':'#fafaf8')}</svg>`;$('res').append(e);setTimeout(()=>e.remove(),1050)}}
function vine(){
  const v=$('vine'),w=v.clientWidth,h=v.clientHeight;if(!w)return;v.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const G='#b9ec10',O='var(--ochre)',L=w>900?w*.47:w*.5;let o='';
  /* main stems run through the gutters, where the panels leave them visible */
  for(const[x,k]of[[10,1],[L,-1],[w-12,-1]]){let p=`M${x} -10`;for(let y=0;y<h;y+=260)p+=`C${x+34*k} ${y+80} ${x-34*k} ${y+170} ${x} ${y+250}`;o+=`<path d="${p}" fill="none" stroke="${G}" stroke-width="9"/><path d="${p}" fill="none" stroke="${O}" stroke-width="5"/>`;
    for(let y=30,i=0;y<h;y+=118,i++){const s=[1.25,.6,.9,.45][i%4],dx=(i%2?16:-14)*k;o+=`<path transform="translate(${x} ${y+55}) rotate(${i%2?40:-130})" d="M0 0C14-16 34-18 52-4C34 8 14 10 0 0Z" fill="${O}" stroke="${G}" stroke-width="2.500"/><g transform="translate(${x+dx} ${y}) rotate(${i*31}) scale(${s})">${sak(G,3/s**.5,i%3===1?O:'var(--mag)')}</g>`}}
  for(let i=0;i<26;i++){const t=i/25;o+=`<circle cx="${w*t}" cy="${h-22-Math.sin(t*3.1)*26}" r="${3+4*Math.sin(t*9)**2}" fill="none" stroke="${G}" stroke-width="2"/>`}
  /* a bigger branch fills the gap under the calendar */
  const yb=$('review').offsetTop+$('review').offsetParent.offsetTop-30;if(w>900)o+=`<path d="M${w-20} ${yb-40}C${w*.85} ${yb-60} ${w*.7} ${yb-250} ${w*.49} ${yb-120}" fill="none" stroke="${G}" stroke-width="10"/><path d="M${w-20} ${yb-40}C${w*.85} ${yb-60} ${w*.7} ${yb-250} ${w*.49} ${yb-120}" fill="none" stroke="${O}" stroke-width="5"/>`+[[.57,175,1.5,0],[.65,120,.8,1],[.72,190,2,0],[.81,110,1.1,1],[.88,150,1.5,0]].map(([a,b,c,d],i)=>`<g transform="translate(${w*a} ${yb-b}) rotate(${i*25}) scale(${c})">${sak(G,2.6,d?O:'var(--mag)')}</g>`).join('');
  v.innerHTML=o;
}
const mq=matchMedia('(prefers-color-scheme: dark)');
const dark=()=>{const c=getComputedStyle($('res')).colorScheme;return c.includes('dark')&&(!c.includes('light')||mq.matches)};
function half(id,mode){
  const nt=dark();
  const c=$(id),W=c.clientWidth,Hh=c.clientHeight;if(!W||!Hh)return;const q=Math.min(2,devicePixelRatio||1);c.width=W*q;c.height=Hh*q;const x=c.getContext('2d');if(!x)return;x.scale(q,q);
  const R=Math.max(W,Hh),blob=(a,b,r,col)=>{const g=x.createRadialGradient(a*W,b*Hh,0,a*W,b*Hh,r*R);g.addColorStop(0,col);g.addColorStop(1,col+'00');x.fillStyle=g;x.fillRect(0,0,W,Hh)};
  x.fillStyle=nt?'#0a0a0a':mode?'#12b3bd':'#f6b6d6';x.fillRect(0,0,W,Hh);
  if(nt)(mode?[[.1,.9,.5,'#7a0a5c'],[.55,.35,.3,'#0a5c63'],[.85,1,.45,'#0b2f9a']]:[[.3,1,.5,'#a3244a'],[1,0,.45,'#12329c'],[.66,.5,.38,'#a3007a'],[.5,.95,.25,'#c2571a']]).forEach(a=>blob(...a));
  else (mode?[[.1,.9,.5,'#ff3d9a'],[.55,.35,.3,'#ff3d9a'],[1,.1,.35,'#ffb3c8'],[.85,1,.4,'#0a5cff']]:[[0,0,.5,'#fafaf8'],[.3,1,.5,'#ff8a3c'],[1,0,.5,'#c79bff'],[.66,.5,.36,'#ff0a8c'],[.5,.9,.25,'#ffe14d']]).forEach(a=>blob(...a));
  const sm=W<640,cx=W*(sm?.62:.7),cy=Hh*(sm?.45:.6),S=sm?210:Math.min(W*.28,Hh*.6),st=sm?5.5:7;
  const cl=(v,a,b)=>Math.min(1,Math.max(0,(v-a)/(b-a)));
  /* darkness 0..1 of the picture at a point: a big five-petal flower, or warped leopard stripes */
  const F=(a,b)=>{
    if(mode){const u=a/95+Math.sin(b/120)*1.3,v=b/95+Math.cos(a/140)*1.3,k=Math.sin(u*2.1)*Math.cos(v*2.3),z=Math.sin(a/26+Math.sin(b/90)*5);return cl(a/W+.15*Math.sin(b/130),.35,.65)*cl(Math.abs(k),.55,.12)*.95+(1-cl(a/W,.3,.6))*cl(z,-.1,1)*.85}
    const dx=a-cx,dy=b-cy,r=Math.hypot(dx,dy)/S,t=Math.atan2(dy,dx)+.35,p=Math.abs(Math.cos(t*2.5)),e=.34+.66*p**.55-.1*cl(p,.965,1);
    if(r>e)return .17*cl(a/W,.1,.9);
    const vein=.5+.5*Math.sin(t*46+r*5),edge=cl(r/e,.86,1),core=1-cl(r,.1,.42);
    return Math.min(1,.3+core*.8+(1-p)*.55+vein*.2*(1-r)+edge*.4)};
  const ca=Math.cos(.5),sa=Math.sin(.5);
  const dots=(col,fn)=>{x.fillStyle=col;x.beginPath();for(let i=-R;i<R*1.3;i+=st)for(let j=-R;j<R*1.3;j+=st){const a=i*ca-j*sa+W/2-R*.05,b=i*sa+j*ca+Hh/2;if(a<-st||b<-st||a>W+st||b>Hh+st)continue;const r=fn(a,b)*st*.66;if(r>.5){x.moveTo(a+r,b);x.arc(a,b,r,0,7)}}x.fill()};
  dots(nt?(mode?'#14b8c4':'#ff5fb4'):mode?'#120b4f':'#1c1aa8',F);
  if(!mode){dots(nt?'#0a0a0a':'#fafaf8',(a,b)=>{const d=Math.hypot(a-cx,b-cy)/S;return d<.3?.75*cl(Math.sin(a/9)*Math.cos(b/8),.55,1):0})}
  const g=x.createLinearGradient(0,0,W,0);g.addColorStop(0,'#fff0');g.addColorStop(.8,nt?'#fff7':'#fffc');g.addColorStop(1,nt?'#fffa':'#fff');x.fillStyle=g;
  for(const[y,t]of mode?[[.2,5]]:[[.46,7],[.1,26]]){x.globalAlpha=t>20?.3:.85;x.beginPath();x.moveTo(0,y*Hh);x.lineTo(W,y*Hh-t);x.lineTo(W,y*Hh+t);x.fill()}
}
let pw='',rt,resized=false;const paint=()=>{if(resized){half('ht1',0);half('ht2',1);resized=false}vine()};
const ro=new ResizeObserver(()=>{const k=innerWidth+'|'+$('vine').clientHeight;if(k===pw)return;if(pw.split('|')[0]!==String(innerWidth))resized=true;pw=k;clearTimeout(rt);rt=setTimeout(paint,80)});ro.observe(document.querySelector('.stage'));

/* repaint the pictures when the theme changes */
let was=dark();const flip=()=>{if(dark()!==was){was=!was;resized=true;paint()}};
const to=new MutationObserver(flip);to.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});mq.addEventListener('change',flip);

/* events */
const go=s=>{sel=clamp(s);if(sel>now)sel=clamp(now);view=sel.slice(0,7);draw()};
const setGoals=f=>{S.goals=f(goals().map(g=>({...g})));save('settings/goals');draw()};
const upd=f=>{const v=rev;S.reviews[v]={...S.reviews[v],...f};save('reviews/'+v)};
$('res').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.d)return go(b.dataset.d);
  if(b.dataset.m){view=b.dataset.m;draw();$('cal').closest('section').scrollIntoView({block:'center'});return}
  if(!b.dataset.a)return;
  const[k,v,x,s]=b.dataset.a.split('|'),bx=b.getBoundingClientRect(),was=b.getAttribute('aria-pressed')==='true',st=starts(rev);
  if(k==='drop')return setGoals(l=>l.map(g=>g.id===v?{...g,to:add(st,-1)}:g));
  if(k==='keep')return setGoals(l=>l.map(g=>{if(g.id===v)delete g.to;return g}));
  if(k==='del')return setGoals(l=>l.filter(g=>g.id!==v));
  if(k==='day')edit(s,o=>{const n=x==='1';if(o[v]===n)delete o[v];else o[v]=n});
  else if(k==='flag')edit(sel,o=>{if(o[v])delete o[v];else o[v]=true});
  else edit(sel,o=>{const f=k+'s',a=arr(o,f),n=+v;o[f]=a.includes(n)?a.filter(y=>y!==n):[...a,n]});
  if(!was&&!(k==='day'&&x==='0'))burst(bx.left+bx.width/2,bx.top+bx.height/2,k==='day'&&full(s)?36:10);
});
$('pd').onclick=()=>go(add(sel,-1));$('nd').onclick=()=>go(add(sel,1));$('td').onclick=()=>go(now);
const mv=n=>{view='2027-'+P(Math.min(12,Math.max(1,+view.slice(5)+n)));draw()};
$('pm').onclick=()=>mv(-1);$('nm').onclick=()=>mv(1);
const rv=n=>{rev='2027-'+P(Math.min(12,Math.max(1,+rev.slice(5)+n)));draw()};
$('pr').onclick=()=>rv(-1);$('nr').onclick=()=>rv(1);
$('rtog').onclick=()=>{revOn=!revOn;draw()};
$('ngo').onclick=()=>{revOn=true;rev=dueMonth();draw();$('review').scrollIntoView({block:'start'})};
$('gk').onchange=()=>{$('gtl').hidden=$('gk').value!=='weekly'};
$('radd').onsubmit=e=>{e.preventDefault();const n=$('gn').value.trim();if(!n||!canEdit||!revOpen(rev))return;
  const g={id:'g'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36),name:n,kind:$('gk').value,from:starts(rev)};if(g.kind==='weekly')g.times=+$('gt').value;
  setGoals(l=>[...l,g]);$('gn').value='';$('gn').focus()};
let wt,nt;
$('where').oninput=e=>{const s=e.target.dataset.s,v=e.target.value;if(!open(s))return;S.days[s]={...get(s),where:v};clearTimeout(wt);wt=setTimeout(()=>save('days/'+s),500)};
$('rnote').oninput=e=>{const v=e.target.dataset.v;if(!canEdit)return;S.reviews[v]={...S.reviews[v],note:e.target.value};clearTimeout(nt);nt=setTimeout(()=>save('reviews/'+v),600)};
$('rdone').onclick=e=>{const b=e.target.getBoundingClientRect(),d=(S.reviews[rev]||{}).done;upd({done:d?'':now});draw();if(!d)burst(b.left+b.width/2,b.top,36)};
$('quest').onchange=e=>{set.clock=e.target.checked;save('settings/plan');note()};
$('lift').onchange=e=>{set.lifts=e.target.value;save('settings/plan');draw()};
$('att').onchange=e=>{set.attempt=+e.target.value;save('settings/plan');draw()};

const API='/api/resolutions';
// nothing is sent until the password is accepted: the page shows its cover and a password box
function gate(){const c=$('res').classList;c.toggle('locked',!canEdit);c.toggle('waiting',!ready&&!canEdit&&!slow);$('lock').hidden=!canEdit;if(canEdit)requestAnimationFrame(()=>{resized=true;paint()})}
const load=async()=>{
  try{const q=await fetch(API,{cache:'no-store'});if(q.status===401){canEdit=false;ready=true;take({})}else{if(!q.ok)throw 0;const j=await q.json();canEdit=ready=true;slow='';take(j.docs)}}
  catch{if(!ready){slow='x';$('pwmsg').textContent='Can’t reach the page right now. Refresh to try again.'}}
  gate();draw()};
send=async(p,data)=>{const q=await fetch(API,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:p,data})});
  if(q.status===401){canEdit=false;$('pwmsg').textContent='You were signed out. Enter the password, then redo that last change.';take({});gate();draw();throw{locked:true}}if(!q.ok)throw 0};
$('unlock').onsubmit=async e=>{e.preventDefault();const i=$('pw'),m=$('pwmsg');if(!i.value)return;m.textContent='';
  const q=await fetch(API+'/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:i.value})}).catch(()=>null);
  i.value='';
  if(q&&q.ok){await load();return}
  m.textContent=!q?'No connection':q.status===401?'Wrong password':q.status===429?'Too many tries. Wait a minute.':'Something went wrong. Try again.'};
$('lock').onclick=async()=>{await fetch(API+'/session',{method:'DELETE'}).catch(()=>null);load()};
$('paste').onsubmit=async e=>{e.preventDefault();const m=$('pasted');let o;try{o=JSON.parse($('log').value)}catch{m.textContent='That isn’t a copied log.';return}
  let n=0;for(const[p,d]of Object.entries(o||{})){try{await send(p,d);n++}catch{}}
  $('log').value='';m.textContent=`Brought over ${n} of ${Object.keys(o||{}).length} entries.`;load()};
clock();draw();setInterval(clock,5000);load();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!Object.keys(pend).length)load()});

