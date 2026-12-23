
window.Econ={mount:function(root){
var $=function(s){return root.querySelector(s)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var num=function(x){return Number(x).toLocaleString('en-US')};
var lk=function(u,t){u=String(u||'');return /^https:\/\//.test(u)?'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(t)+'</a>':esc(t)};
var S={},SER={},HIST=[],BOARD=null,loaded=false,TODAY=new Date(),UID=0;
/* ELI5: plain-English lines, shown when the ELI5 switch is on (Kris, Dec 11: "half this shit I don't understand") */
var ELI={
 call:"ZIG means keep doing what you're doing. ZAG means switch lanes. The lane is the way of making money that scores best right now.",
 sec_funnel:"Your job hunt is a pipe. Roles go in the top, offers come out the bottom. Where it gets skinny is where to fix.",
 sec_sweet:"Four ways you could make money. Each one is graded on: does it fit you, do companies want it, how crowded is it, and how fast does it pay.",
 sec_geo:"Is Seattle hiring better or worse than the whole country? Red means Seattle is worse.",
 sec_pulse:"The job market's vital signs. Seattle first, then remote jobs, then the whole US. Green dot means it's getting better for people looking for work.",
 sec_frac:"Fractional means a company rents a senior leader part-time, like a comms chief 2 days a week. These are the hourly rates those people charge.",
 sec_money:"Who is actually earning more this year, and who isn't.",
 sec_lay:"Who is cutting jobs, and whether the company itself said AI was the reason.",
 sec_mix:"How people work now: full-time, part-time, freelance, contract.",
 sec_appdev:"Lots of people started building apps with AI. This checks whether anyone is making money from it.",
 gauge:"The needle sums up the US market. Warming means more jobs and fewer layoffs. Cooling means the opposite.",
 // US numbers
 jolts_open:"How many jobs US companies are trying to fill right now.",
 unemployed:"How many people want a job and don't have one.",
 unrate:"Out of every 100 people working or looking, how many are out of work.",
 u6:"Unemployment plus people stuck part-time who want full-time, plus people who gave up looking. The fuller pain number.",
 hires:"How many people got hired last month.",
 quits:"How many people quit on purpose. People quit when they're sure they'll land something better, so more quits is a good sign.",
 layoffs:"How many people got let go last month.",
 payrolls:"Total jobs on company payrolls. This is the headline jobs number on the news.",
 selfemp:"People who work for themselves with no company behind them. Freelancers and one-person shops.",
 multijob:"Share of workers holding more than one job. Side hustles.",
 temp:"Jobs filled through staffing agencies. Companies hire temps first when they're unsure about the future.",
 ptecon:"People working part-time who want full-time but can't get it.",
 fulltime:"People with full-time jobs.",parttime:"People with part-time jobs.",employed:"Everyone with any job.",
 ahe:"Average pay per hour for people working at private companies.",
 hire_rate:"Hires as a share of all jobs. Higher means companies are adding people faster.",
 quit_rate:"Quits as a share of all jobs. Higher means workers feel confident.",
 layoff_rate:"Layoffs as a share of all jobs.",
 initial_claims:"New people filing for unemployment this week. The fastest warning light there is.",
 openings_per_unemployed:"Open jobs divided by people looking. Above 1 means more jobs than job seekers.",
 wage_yoy:"How much more pay is than a year ago.",
 cpi_yoy:"How much more stuff costs than a year ago. That's inflation.",
 real_wage_yoy:"Pay growth minus price growth. Below zero means your money buys less than last year.",
 indeed_all:"Job ads on Indeed vs February 2020. 100 means the same as right before COVID. 80 means 20% fewer ads.",
 indeed_comms:"Media and comms job ads vs February 2020. Your lane. 66 means about a third fewer ads than before COVID.",
 indeed_mkt:"Marketing job ads vs February 2020. 100 is the pre-COVID level.",
 indeed_mgmt:"Management job ads vs February 2020. 100 is the pre-COVID level.",
 indeed_sw:"Software developer job ads vs February 2020. 100 is the pre-COVID level.",
 indeed_data:"Data and analytics job ads vs February 2020.",
 indeed_arts:"Arts and entertainment job ads vs February 2020.",
 // Seattle
 sea_unrate:"Out of every 100 people working or looking in the Seattle area, how many are out of work.",
 sea_jobs:"Are there more jobs in the Seattle area than a year ago? Plus means yes.",
 sea_info:"Jobs at Seattle tech, media and publishing companies vs a year ago. The closest local count to your world.",
 sea_pbs:"Jobs at Seattle agencies, consultancies and PR firms vs a year ago. Where contract comms work comes from.",
 wa_claims:"New unemployment filings in Washington vs the same weeks last year. Minus means fewer people losing jobs. Good.",
 sea_postings:"Job ads in the Seattle area vs February 2020. 100 means the same as before COVID.",
 // Remote
 remote_share:"Out of every 100 US job ads, how many offer remote or hybrid.",
 remote_media:"Out of every 100 media and comms job ads, how many offer remote or hybrid.",
 remote_mkt:"Out of every 100 marketing job ads, how many offer remote or hybrid.",
 remote_search:"Out of every 100 job searches, how many ask for remote or hybrid. More searches means more competition.",
 remote_crowd:"Above 1 means more people are fighting over each remote job than its fair share. Below 1 means remote jobs are less crowded than you'd think.",
 // Manual items
 challenger:"Challenger is a firm that counts every layoff companies announce each month. It's announcements, not people actually let go yet.",
 techlayoffs:"A running count of tech workers laid off this year, from a site that tracks company announcements.",
 gf_posts:"How many part-time executive jobs got posted each month on one big platform.",
 gf_ratio:"Jobs vs people. 1.0 means one job for every person looking. Higher means companies are fighting for talent.",
 gf_size:"What size companies hire part-time executives. Smaller companies hire them because they can't afford a full-time one.",
 gf_mode:"How many of those part-time executive jobs mix remote and in-office.",
 gf_rates:"What a part-time communications chief charges per hour.",
 gf_how:"How part-time executives find their clients. Mostly people they already know.",
 mbo:"Americans who work for themselves at least part of the time.",
 upwork:"Skilled office-type workers who freelance on the side or full-time.",
 bls_ic:"Of everyone with a job, how many work as independent contractors. The government's count.",
 so_org1:"Developers who work alone, a company of one.",
 as_h1:"How many brand-new apps hit the App Store in the first half of the year.",
 as_q1:"New apps in January to March.",
 as_dl:"How many times people downloaded apps. If apps double and downloads don't, each app gets less.",
 nyt_two:"Two people who built their first apps with AI, and what they actually earned.",
 gh_agents:"Code changes on GitHub that an AI started, not a person.",
 gh_fields:"What jobs new coders have outside of coding.",
 so_ai:"Developers who use an AI helper every day.",
 lovable:"Lovable builds apps from typed instructions. Annualized revenue means this month's sales times 12.",
 replit:"Replit is a website where you build apps, now with AI. This is how many people signed up.",
 claudecode:"Claude Code is the tool building your apps. Annualized revenue means this month's sales times 12.",
 trends:"How often people Google 'vibe coding'. Vibe coding means building an app by telling an AI what you want.",
 cats:"Which kinds of apps people are building most.",
 devs:"New people signing up to sell apps on the App Store.",
 kris:"Your own apps.",
 gf_income:"Part-time executives who make less than they did in their last full-time job.",
 gf_trend:"Did the average hourly rate go up or down since spring?",
 mbo_100k:"People working for themselves who make $100K or more a year.",
 apple_dev:"All the money that flowed through the App Store. Most of it goes to big companies, not solo builders.",
 ai_builders:"What first-time AI app builders actually made.",
 creator:"What creators, gig workers and freelancers earn.",
 // Terms
 t_cited:"Cited AI: the company itself said AI was a reason. Not cited: it gave other reasons. Unclear: it gave none.",
 t_retainer:"A retainer is a flat monthly fee for a set amount of work, instead of billing by the hour.",
 t_rel:"Reliability 5 is a government number. 1 is a guess. Scope says where the number applies: Seattle, the US, or the world.",
 t_lanes:"Fit: are you good at it. Demand: do companies want it. Open field: how crowded it is. Speed: how fast it pays.",
 t_golden:"Your fit score grades each role 0 to 100 on how well it matches you. 72 and up is golden.",
 t_named:"A named contact is a real person at the company you can reach out to. Applications with one get answers way more often.",
 t_bench:"A benchmark is what others charge. It's a yardstick, not a price you have to take."
};
function eli(k){var t=ELI[k];return t?'<div class="eli">'+esc(t)+'</div>':''}
var ELION=false;try{ELION=localStorage.getItem('econ_eli5')==='1'}catch(e){}
function eliSet(on){ELION=on;root.classList.toggle('eli5',on);var b=$('#e-eli');if(b)b.setAttribute('aria-pressed',String(on));try{localStorage.setItem('econ_eli5',on?'1':'0')}catch(e){}}
eliSet(ELION);root.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#e-eli');if(b)eliSet(!ELION)});
$('#e-today').textContent=TODAY.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'});
function days(d){return Math.round((TODAY-new Date(d+'T12:00:00'))/864e5)}
function fmtDate(d){if(!d)return '';var x=new Date(d+'T12:00:00');return isNaN(x)?d:x.toLocaleDateString('en-US',{month:'short',day:'numeric'})}
function fmt(m){var v=m.value,u=m.unit;
  if(u==='%')return (m.signed&&v>0?'+':'')+v.toFixed(1)+'%';
  if(u==='K'){if(v>=1000)return (v/1000).toFixed(v>=100000?1:2)+'M';return v.toFixed(0)+'K'}
  if(u==='$')return '$'+v.toFixed(2);
  if(u==='idx')return v.toFixed(1);
  if(u==='ratio')return v.toFixed(2);
  if(v>=1000)return Math.round(v/1000)+'K';return String(v)}
function rel(n,why){n=Math.round(n);var c=n>=4?'g':n===3?'w':'b',b='';for(var i=1;i<=5;i++)b+='<i class="'+(i<=n?'on '+c:'')+'"></i>';return '<span class="rel" title="'+esc(why||'')+'"><span class="rb">'+b+'</span>Reliability '+n+'/5</span>'}
function sr(o,why){if(!o||(!o.scope&&!o.rel))return '';return '<div class="meta">'+(o.scope?'<span class="chip sc">'+esc(o.scope)+'</span>':'')+(o.rel?rel(o.rel,o.relWhy):'')+'</div>'+(why&&o.relWhy?'<div class="rw">'+esc(o.relWhy)+'</div>':'')}
function chip(t){var m={MEASURED:['m','Measured'],ESTIMATE:['e','Estimate'],PROXY:['p','Proxy'],NOGOOD:['n','No good source'],JUDGMENT:['j','My judgment']};var x=m[t]||['p',t];return '<span class="chip '+x[0]+'">'+x[1]+'</span>'}
function bl(t,max,cls){if(!t)return '';var parts=String(t).replace(/([.!?])\s+(?=[A-Z$0-9“])/g,'$1\u0001').split('\u0001').filter(Boolean);if(max)parts=parts.slice(0,max);return '<ul class="bl'+(cls?' '+cls:'')+'">'+parts.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>'}
function dl(label,d,m){if(!d)return '';var abs=d[0],pct=d[1],use=m.unit==='%'?abs:pct;if(use==null)return '';
  var up=use>0,zero=Math.abs(use)<0.05,c=m.good==='none'||zero?'n':((m.good==='up')===up?'g':'b');
  var t=m.unit==='%'?Math.abs(abs).toFixed(1)+' pt':Math.abs(pct).toFixed(1)+'%';
  return '<span class="dl '+c+'">'+(zero?'–':(up?'▲':'▼'))+' '+t+' <i>'+label+'</i></span>'}
function stale(m){var d=days(m.asof);return m.unit==='idx'||m.id==='initial_claims'?d>12:d>110}
/* ---- graphics ---- */
function spark(id){var s=SER[id];if(!s||!s.points||s.points.length<2)return '';var p=s.points,W=240,H=34,pad=3,g='sg'+(++UID);
  var vs=p.map(function(a){return a[1]}),mn=Math.min.apply(null,vs),mx=Math.max.apply(null,vs),r=(mx-mn)||1;
  var xy=p.map(function(a,i){return [pad+i*(W-2*pad)/(p.length-1),H-pad-(a[1]-mn)/r*(H-2*pad)]});
  var line=xy.map(function(c){return c[0].toFixed(1)+','+c[1].toFixed(1)}).join(' '),last=xy[xy.length-1];
  return '<svg class="spark" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="'+esc(s.label)+' trend"><defs><linearGradient id="'+g+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc-text)" stop-opacity=".35"/><stop offset="1" stop-color="var(--acc-text)" stop-opacity="0"/></linearGradient></defs><polygon points="'+pad+','+(H-pad)+' '+line+' '+last[0].toFixed(1)+','+(H-pad)+'" fill="url(#'+g+')"/><polyline points="'+line+'" fill="none" stroke="var(--fg)" stroke-width="1.8" vector-effect="non-scaling-stroke"/><circle cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="3.2" fill="var(--acc-text)"/></svg>'}
function ring(pct,label,col){var r=26,c=2*Math.PI*r,p=Math.max(0,Math.min(100,pct));col=col||'var(--acc-text)';
  return '<div class="ring"><svg width="68" height="68" viewBox="0 0 68 68" role="img" aria-label="'+esc(label)+' '+p+'%"><circle cx="34" cy="34" r="'+r+'" fill="none" stroke="var(--panel2)" stroke-width="8"/><circle cx="34" cy="34" r="'+r+'" fill="none" stroke="'+col+'" stroke-width="8" stroke-linecap="round" stroke-dasharray="'+(c*p/100).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 34 34)"/><text x="34" y="39" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="17" fill="var(--fg)">'+(Math.round(p*10)/10)+'%</text></svg>'+(label?'<span>'+esc(label)+'</span>':'')+'</div>'}
function donut(parts,center,sub,size){var r=40,c=2*Math.PI*r,tot=parts.reduce(function(a,p){return a+p.v},0),off=0,seg='';size=size||132;
  parts.forEach(function(p){var len=p.v/tot*c;seg+='<circle cx="60" cy="60" r="'+r+'" fill="none" stroke="'+p.c+'" stroke-width="18" stroke-dasharray="'+Math.max(0,len-1.5).toFixed(2)+' '+(c-Math.max(0,len-1.5)).toFixed(2)+'" stroke-dashoffset="'+(-off).toFixed(2)+'" transform="rotate(-90 60 60)"><title>'+esc(p.l+': '+num(p.v))+'</title></circle>';off+=len});
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 120 120" role="img" aria-label="'+esc(parts.map(function(p){return p.l+' '+num(p.v)}).join(', '))+'"><circle cx="60" cy="60" r="'+r+'" fill="none" stroke="var(--panel2)" stroke-width="18"/>'+seg+'<text x="60" y="62" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="22" fill="var(--fg)">'+esc(center)+'</text><text x="60" y="76" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="700" font-size="8" fill="var(--mut)">'+esc(sub||'')+'</text></svg>'}
function legend(parts){return '<div class="legend">'+parts.map(function(p){return '<span><i style="background:'+p.c+'"></i>'+esc(p.l)+' '+esc(p.t!=null?p.t:num(p.v))+'</span>'}).join('')+'</div>'}
function gauge(score,word){var cx=100,cy=92,r=78;function pt(a,rr){var t=a*Math.PI/180;return [cx+rr*Math.cos(t),cy-rr*Math.sin(t)]}
  function arc(a0,a1,col){var p0=pt(a0,r),p1=pt(a1,r);return '<path d="M'+p0[0].toFixed(1)+' '+p0[1].toFixed(1)+' A'+r+' '+r+' 0 0 1 '+p1[0].toFixed(1)+' '+p1[1].toFixed(1)+'" fill="none" stroke="'+col+'" stroke-width="16" stroke-linecap="butt"/>'}
  var ang=180-(Math.max(-1,Math.min(1,score))+1)/2*180,np=pt(ang,r-22);
  return '<svg viewBox="0 0 200 104" role="img" aria-label="Market temperature: '+esc(word)+'">'+arc(180,122,'var(--bad)')+arc(118,62,'var(--warn)')+arc(58,0,'var(--good)')+'<line x1="'+cx+'" y1="'+cy+'" x2="'+np[0].toFixed(1)+'" y2="'+np[1].toFixed(1)+'" stroke="var(--fg)" stroke-width="4" stroke-linecap="round"/><circle cx="'+cx+'" cy="'+cy+'" r="7" fill="var(--fg)"/></svg>'}
function hb(rows){return rows.map(function(r){return '<div class="hb '+(r.c||'')+'"><span>'+esc(r.l)+'</span><div class="t"><i style="width:'+Math.max(1,Math.min(100,r.v/r.max*100)).toFixed(1)+'%"></i></div><b>'+esc(r.t)+'</b></div>'}).join('')}
function cols(vals){var W=300,H=110,pb=18,mx=Math.max.apply(null,vals.map(function(v){return v.v}).concat([1])),bw=W/vals.length,o='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;max-height:9.375rem" role="img" aria-label="Applications by month">';
  vals.forEach(function(v,i){var h=(H-pb-14)*v.v/mx,x=i*bw+bw*.18,w=bw*.64;o+='<rect x="'+x.toFixed(1)+'" y="'+(H-pb-h).toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="4" fill="'+(i===vals.length-1?'var(--fg)':'var(--acc)')+'"/><text x="'+(x+w/2).toFixed(1)+'" y="'+(H-pb-h-4).toFixed(1)+'" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="800" font-size="11" fill="var(--fg)">'+v.v+'</text><text x="'+(x+w/2).toFixed(1)+'" y="'+(H-4)+'" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="700" font-size="10" fill="var(--mut)">'+esc(v.l)+'</text>'});
  return o+'</svg>'}
function divBars(items,span,lowGood,f){return '<div class="dv">'+items.map(function(it){var d=it.us==null?0:it.v-it.us,w=Math.min(50,Math.abs(d)/span*50),good=((d<0)===lowGood),c=(Math.abs(d)<span*.04?'var(--mut)':(good?'var(--good)':'var(--bad)'));
    return '<span class="'+(it.sea?'sea':'')+'">'+esc(it.name)+'</span><div class="tr"><div class="bar" style="background:'+c+';'+(d>=0?'left:50%':'right:50%')+';width:'+w.toFixed(1)+'%"></div></div><div class="vv">'+f(it.v)+'<small>'+(d>0?'+':'')+(Math.abs(d)<0.05?'0.0':d.toFixed(span>10?0:1))+' vs US</small></div>'}).join('')+'</div>'}
function bubbles(rows){var W=320,H=132,t0=new Date('2026-01-01T12:00:00'),t1=new Date('2026-12-31T12:00:00'),L={'CITED AI':26,'NOT CITED':66,'UNCLEAR':106},C={'CITED AI':'var(--warn)','NOT CITED':'var(--good)','UNCLEAR':'var(--mut)'},NM={'CITED AI':'Cited AI','NOT CITED':'Not cited','UNCLEAR':'Unclear'},mx=Math.max.apply(null,rows.map(function(r){return r.n}).concat([1])),o='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;max-height:11.875rem" role="img" aria-label="Layoffs by date, size and what the company said">';
  Object.keys(L).forEach(function(k){o+='<line x1="64" x2="'+W+'" y1="'+L[k]+'" y2="'+L[k]+'" stroke="var(--line)"/><text x="2" y="'+(L[k]+4)+'" font-family="Manrope,sans-serif" font-weight="800" font-size="10" fill="var(--mut)">'+NM[k]+'</text>'});
  ['Jan','Mar','May','Jul','Sep','Nov'].forEach(function(m,i){var x=64+(i*2/11.5)*(W-76);o+='<text x="'+x.toFixed(1)+'" y="'+(H-2)+'" font-family="Manrope,sans-serif" font-weight="700" font-size="9" fill="var(--mut)">'+m+'</text>'});
  rows.forEach(function(r){var x=64+(new Date(r.date+'T12:00:00')-t0)/(t1-t0)*(W-76),rad=Math.max(5,Math.sqrt(r.n/mx)*20);o+='<circle cx="'+x.toFixed(1)+'" cy="'+(L[r.tag]||106)+'" r="'+rad.toFixed(1)+'" fill="'+(C[r.tag]||'var(--mut)')+'" fill-opacity=".75" stroke="var(--fg)" stroke-width="1"><title>'+esc(r.co+', '+num(r.n)+', '+r.date)+'</title></circle>'+(r.n>=300?'<text x="'+x.toFixed(1)+'" y="'+((L[r.tag]||106)-rad-3).toFixed(1)+'" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="800" font-size="9" fill="var(--fg)">'+esc(r.co)+'</text>':'')});
  return o+'</svg>'}
function rangeBars(roles,lo0,hi0){return '<div style="display:flex;flex-direction:column;gap:0.4375rem">'+roles.map(function(r){var a=(r.lo-lo0)/(hi0-lo0)*100,b=(r.hi-lo0)/(hi0-lo0)*100,m=(r.rate-lo0)/(hi0-lo0)*100,me=/Communications/.test(r.role);
  return '<div class="hb" style="grid-template-columns:minmax(6rem,34%) 1fr 2.875rem"><span>'+esc(r.role.replace('Chief ','').replace(' Officer',''))+(/Communications/.test(r.role)?' (CCO)':'')+(/^Chief Mark/.test(r.role)?' (CMO)':'')+'</span><div class="t" style="position:relative;height:0.875rem"><i style="position:absolute;left:'+a.toFixed(1)+'%;width:'+(b-a).toFixed(1)+'%;background:'+(me?'var(--acc)':'var(--mut)')+';opacity:.55"></i><i style="position:absolute;left:'+m.toFixed(1)+'%;width:0.1875rem;background:'+(me?'var(--acc)':'var(--fg)')+';border-radius:0;height:100%"></i></div><b>$'+r.rate+'</b></div>'}).join('')+'</div>'}
/* ---- sections ---- */
var HD={},OPEN={},DEF={funnel:1,sweet:1,geo:1,pulse:1,week:1};try{OPEN=JSON.parse(localStorage.getItem('econ_open')||'{}')||{}}catch(e){OPEN={}}
function head(t,p,b){HD={t:t,b:b||''};return p?'<p class="desc">'+esc(p)+'</p>':''}
function wrapSec(id,h){var o=OPEN[id]!==undefined?OPEN[id]:!!DEF[id];return '<details class="sec" data-sec="'+id+'"'+(o?' open':'')+'><summary><h2>'+esc(HD.t)+'</h2><span class="blurb">'+esc(HD.b)+'</span></summary><div class="secbody">'+eli('sec_'+id)+h+'</div></details>'}
root.addEventListener('toggle',function(e){var d=e.target;if(d&&d.dataset&&d.dataset.sec){OPEN[d.dataset.sec]=d.open;try{localStorage.setItem('econ_open',JSON.stringify(OPEN))}catch(x){}}},true);
function items(block,sub){var m=S.manual;if(!m||!m.items)return [];return m.items.filter(function(i){return i.block===block&&(!sub||i.sub===sub)})}
function metric(m){var st=stale(m);
  return '<div class="card" title="'+esc(m.note)+'"><div class="row"><div class="name">'+esc(m.label)+'</div><span class="dot '+esc(m.light)+'" title="'+esc(({green:'Good move',yellow:'Flat',red:'Bad move',gray:'Context'})[m.light]||'')+' over 90 days"></span></div><div class="val">'+esc(fmt(m))+(m.value_raw?'<small>'+num(m.value_raw)+' a week</small>':'')+'</div>'+eli(m.id)+'<div class="dls">'+dl('30d',m.d30,m)+dl('90d',m.d90,m)+dl('1y',m.dy,m)+'</div>'+spark(m.id)+sr(m)+'<div class="src">'+chip('MEASURED')+' '+lk(m.link,'source')+' · '+esc(fmtDate(m.asof))+(st?' <span class="pill warn">stale</span>':'')+'</div></div>'}
function itemCard(it){var ng=it.tag==='NOGOOD',st=it.stale&&it.asof&&days(it.asof)>it.stale,pm=/^(\d+(\.\d+)?)%$/.exec(it.value||'');
  return '<div class="card'+(ng?' dash':'')+'"><div class="ihead">'+(pm?ring(parseFloat(pm[1]),''):'')+'<div><div class="name">'+esc(it.label)+'</div><div>'+chip(it.tag)+'</div></div></div>'+(it.value&&!pm?'<div class="val" style="font-size:'+(String(it.value).length>9?'24':'30')+'px">'+esc(it.value)+(it.unit?'<small>'+esc(it.unit)+'</small>':'')+'</div>':'')+(pm&&it.unit?'<div class="src">'+esc(it.unit)+'</div>':'')+eli(it.id)+bl(it.note,3)+sr(it,true)+'<div class="src">'+(it.link?lk(it.link,it.src||'source'):esc(it.src||''))+(it.asof?' · '+esc(fmtDate(it.asof)):'')+(st?' <span class="pill warn">stale</span>':'')+'</div></div>'}
function grp(title,ids,P){var cs=ids.map(function(i){return P[i]}).filter(Boolean).map(metric).join('');return cs?'<div class="sub">'+esc(title)+'</div><div class="grid">'+cs+'</div>':''}
function tempOf(P){var key=['jolts_open','openings_per_unemployed','unrate','hires','quits','layoffs','initial_claims','indeed_all','indeed_mgmt'],g=0,r=0;
  key.forEach(function(k){if(P[k]){if(P[k].light==='green')g++;if(P[k].light==='red')r++}});
  var sc=(g-r)/key.length;return {g:g,r:r,n:key.length,score:sc,word:(g-r)>=3?'Warming':((g-r)<=-3?'Cooling':'Flat')}}

var STALE_OPEN=false;
function renderStatus(){var meta=S.meta||{},p=(S.pulse||{}).metrics||{},ns=0,nm=[];
  Object.keys(p).forEach(function(k){if(stale(p[k])){ns++;nm.push(p[k].label+' (to '+fmtDate(p[k].asof)+')')}});
  ((S.manual||{}).items||[]).forEach(function(i){if(i.stale&&i.asof&&days(i.asof)>i.stale){ns++;nm.push(i.label+' (to '+fmtDate(i.asof)+')')}});
  var last=meta.lastRun||(S.pulse||{}).asof,late=last&&days(last)>1;
  $('#e-status').innerHTML='<span class="pill">Updated '+esc(fmtDate(last)||'never')+'</span>'+(ns?'<button type="button" class="pill warn" id="e-stale-b" aria-expanded="'+!!STALE_OPEN+'">'+ns+' old number'+(ns>1?'s':'')+': why?</button>':'<span class="pill">All sources fresh</span>');
  var box=$('#e-stale');if(!box)return;
  box.innerHTML=(late?'<p class="st-late"><b>The automatic refresh has not landed since '+esc(fmtDate(last))+'.</b> It runs every day around 6am Pacific. Nothing to press.</p>':'')
   +(ns&&STALE_OPEN?'<div class="card"><div class="name">Why these are marked old</div><p class="st-p">These are the newest figures the publisher has put out, as of the last refresh. They are older than we like for that kind of number, so they are flagged. They update on their own when a new one comes out.</p><ul class="bl fg">'+nm.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul></div>':'');
  var sb=$('#e-stale-b');if(sb)sb.onclick=function(){STALE_OPEN=!STALE_OPEN;renderStatus()}}

function renderCall(){var c=S.call;if(!c)return;
  var why=(c.why||[]).map(function(x){return '<li>'+esc(x)+'</li>'}).join(''),wk=(c.thisWeek||[]).map(function(x){return '<li>'+esc(x)+'</li>'}).join(''),hd=(c.hedges||[]).map(esc).join(' · ');
  $('#e-call').innerHTML='<div class="call"><div class="row1"><div class="big">'+esc(c.call||'?')+'</div><div><div class="cl">'+esc(c.lane||'')+' · '+esc(c.confidence||'')+' confidence · '+esc(fmtDate(c.asof))+'</div><p>'+esc(c.headline||'')+'</p>'+eli('call')+'</div></div><details class="wk" data-sec="week"'+((OPEN.week!==undefined?OPEN.week:true)?' open':'')+'><summary><h3>This week</h3><span>'+(c.thisWeek||[]).length+' moves</span></summary><ol>'+wk+'</ol></details><details><summary>Why, and what to doubt</summary><ul style="margin-top:0.375rem">'+why+'</ul><div class="small">ZIG = stay the course. ZAG = change lane. Hedges: '+hd+'</div></details></div>'}

function funnelStages(F){var s=F.stages||{},st=[{l:'Roles found',v:s.found,c:'var(--mut)'},{l:'Still live',v:s.live,c:'var(--fg)'},{l:'Packet built or applied',v:s.pursued,c:'var(--info)'},{l:'Applied',v:s.applied,c:'var(--acc)'},{l:'Interviews',v:Math.max(s.replies||0,ivList().length),c:'var(--good)'}],mx=st[0].v||1,prev=null;
  return '<div class="fn">'+st.map(function(x){var w=Math.max(x.v/mx*100,7),pc=prev==null?'start':(prev?Math.round(x.v/prev*100)+'% of the step above':'');prev=x.v;return '<div class="fr2"><div class="fbar" style="width:'+w.toFixed(1)+'%;background:'+x.c+(x.c==='var(--fg)'?';color:var(--bg)':'')+'">'+x.v+'</div><div class="fl">'+esc(x.l)+'<i>'+pc+'</i></div></div>'}).join('')+'</div>'}
function scoreHist(bins){var W=300,H=124,pb=18,pt=16,mx=Math.max.apply(null,bins.map(function(b){return b.applied+b.open+b.other}).concat([1])),bw=W/bins.length,o='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;max-height:11.25rem" role="img" aria-label="Roles by fit score, split by applied, open and other">';
  bins.forEach(function(b,i){var x=i*bw+bw*.1,w=bw*.8,y=H-pb;[['applied','var(--acc)'],['open','var(--fg)'],['other','var(--mut)']].forEach(function(p){var h=(H-pb-pt)*b[p[0]]/mx;y-=h;if(h>0)o+='<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" fill="'+p[1]+'"/>'});o+='<text x="'+(x+w/2).toFixed(1)+'" y="'+(H-5)+'" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="700" font-size="9" fill="var(--mut)">'+b.lo+'</text>'});
  var gx=((72-bins[0].lo)/(bins.length*5))*W;o+='<line x1="'+gx.toFixed(1)+'" x2="'+gx.toFixed(1)+'" y1="'+(pt-8)+'" y2="'+(H-pb)+'" stroke="var(--warn)" stroke-width="1.5" stroke-dasharray="3 3"/><text x="'+(gx+4).toFixed(1)+'" y="'+(pt-2)+'" font-family="Manrope,sans-serif" font-weight="800" font-size="9" fill="var(--warn)">Golden 72+</text>';
  return o+'</svg><div class="legend"><span><i style="background:var(--acc)"></i>Applied</span><span><i style="background:var(--fg)"></i>Open</span><span><i style="background:var(--mut)"></i>Closed or skipped</span></div>'}
function pace(weekly){var W=300,H=124,pb=18,pt=14,mx=Math.max.apply(null,weekly.map(function(w){return w.n}).concat([12])),bw=W/weekly.length,Y=function(v){return H-pb-(H-pb-pt)*v/mx};
  var o='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;max-height:11.25rem" role="img" aria-label="Applications per week against a target of 6 to 10"><rect x="0" y="'+Y(10).toFixed(1)+'" width="'+W+'" height="'+(Y(6)-Y(10)).toFixed(1)+'" fill="var(--good)" opacity=".2"/><text x="'+(W-3)+'" y="'+(Y(10)-3).toFixed(1)+'" text-anchor="end" font-family="Manrope,sans-serif" font-weight="800" font-size="9" fill="var(--good)">Target 6 to 10 a week</text>';
  weekly.forEach(function(w,i){var x=i*bw+bw*.16,ww=bw*.68,h=(H-pb-pt)*w.n/mx,c=w.n>10?'var(--warn)':(w.n>=6?'var(--good)':'var(--fg)');o+='<rect x="'+x.toFixed(1)+'" y="'+(H-pb-h).toFixed(1)+'" width="'+ww.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="3" fill="'+c+'"/><text x="'+(x+ww/2).toFixed(1)+'" y="'+(H-pb-h-3).toFixed(1)+'" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="800" font-size="10" fill="var(--fg)">'+w.n+'</text><text x="'+(x+ww/2).toFixed(1)+'" y="'+(H-5)+'" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="700" font-size="9" fill="var(--mut)">'+esc(w.label)+'</text>'});
  return o+'</svg>'}
function topOpen(list){return '<div class="orows">'+list.map(function(r){var g=r.score>=72;return '<div class="or"><div class="osc'+(g?' g':'')+'">'+r.score+'</div><div class="ot"><b>'+esc(r.co)+'</b><span>'+esc(r.role)+'</span><small>'+esc([r.pay||'Pay not posted',r.mode,r.size,r.contract?'Contract':''].filter(Boolean).join(' · '))+(r.posted?' · posted '+fmtDate(r.posted):'')+'</small></div>'+(/^https:\/\//.test(r.url)?'<a class="ob" href="'+esc(r.url)+'" target="_blank" rel="noopener">Apply</a>':'')+'</div>'}).join('')+'</div>'}
function scatter(items){var W=300,H=150,pl=26,pb=18,pt=8,pr=10,mxn=Math.max.apply(null,items.map(function(i){return i.n}).concat([4])),lo=55,hi=80,X=function(n){return pl+(W-pl-pr)*n/mxn},Y=function(v){return H-pb-(H-pb-pt)*(v-lo)/(hi-lo)},o='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;max-height:12.5rem" role="img" aria-label="Industries: roles found against average fit score">';
  [60,65,70,75,80].forEach(function(v){o+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" stroke="var(--line)"/><text x="2" y="'+(Y(v)+3).toFixed(1)+'" font-family="Manrope,sans-serif" font-weight="700" font-size="9" fill="var(--mut)">'+v+'</text>'});
  o+='<text x="'+(W-pr)+'" y="'+(H-4)+'" text-anchor="end" font-family="Manrope,sans-serif" font-weight="700" font-size="9" fill="var(--mut)">More roles found</text>';
  var top=items.slice().sort(function(a,b){return b.avg-a.avg}).slice(0,5).map(function(i){return i.k});
  items.forEach(function(i){var x=X(i.n),y=Y(Math.max(lo,Math.min(hi,i.avg)));o+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(4+Math.min(8,i.n/3)).toFixed(1)+'" fill="'+(top.indexOf(i.k)>=0?'var(--acc)':'var(--fg)')+'" fill-opacity=".7" stroke="var(--fg)"><title>'+esc(i.k+': '+i.n+' roles, avg '+i.avg)+'</title></circle>'+(top.indexOf(i.k)>=0?'<text x="'+(x+8).toFixed(1)+'" y="'+(y-6).toFixed(1)+'" font-family="Manrope,sans-serif" font-weight="800" font-size="8.5" fill="var(--fg)">'+esc(i.k)+'</text>':'')});
  return o+'</svg>'}
function liveOpen(list){if(!BOARD)return list;return (list||[]).filter(function(r){var b=r.id&&BOARD.byId[r.id];if(!b)b=BOARD.byKey[(r.co+'|'+r.role).toLowerCase()]||BOARD.byUrl[r.url||'-'];return !b||b==='Not applied'})}
var IV0=[];
function ivList(){var x=S.interviews&&S.interviews.items;return (x&&x.length)?x:IV0}
function ivCard(){var L=ivList();if(!L.length)return '';return '<div class="card"><div class="name">Interviews, Mar to Dec 2026</div><div class="ihead"><div class="val">'+L.length+'<small>interviews from '+((S.funnel&&S.funnel.applied)||'')+' applied on this board</small></div></div>'
 +'<ul class="bl" style="list-style:none;padding-left:0;gap:0.5rem">'+L.map(function(i){return '<li style="display:flex;flex-direction:column;gap:0.125rem"><span style="color:var(--fg);font-weight:800">'+esc(i.d)+' · '+esc(i.co)+' <span class="chip sc">'+esc(i.k||'Interview')+'</span></span><span>'+esc(i.role)+'</span><span>'+esc(i.n)+'</span></li>'}).join('')+'</ul>'
 +'<div class="src">From the job search timeline (Dec 17). July dates are from your notes, exact days not recorded. No offers logged. The log starts Mar 29.</div></div>'}
function renderFunnel(){var F=S.funnel;if(!F)return;var st=F.status||{},sg=F.stages||{},TOP=liveOpen(F.top_open);
  function n(num,l,sub){return '<div class="tile"><div class="lbl">'+esc(l)+'</div><div class="num">'+esc(num)+'</div><div class="s">'+esc(sub||'')+'</div></div>'}
  var wk=F.weekly||[],last=wk.length?wk[wk.length-1].n:0;
  var h=head('Your funnel','',F.applied+' applied ('+F.applied7+' this week) · '+F.open_roles+' open · '+F.contract_open+' contract open · '+ivList().length+' interviews');
  h+=sr(F,true);
  h+='<div class="tiles">'+n(F.found,'Roles found')+n(F.packaged,'Packets built','of '+F.built+' built')+n(F.applied,'Applied',F.applied7+' in 7 days')+n(F.open_roles,'Open')+n(F.golden,'Golden fit, 72+')+n(F.contract_roles,'Contract',F.contract_open+' open')+'</div>';
  var cp=F.applied?Math.round((F.named_applied||0)/F.applied*100):0;
  h+='<div class="charts"><div class="card"><div class="name">The funnel</div>'+funnelStages(F)+'<ul class="bl"><li>No offer logged</li><li>Replies go to your me.com inbox, which this page cannot read. Tell me about new ones and they go on the list</li></ul></div>'+ivCard()+''
   +(TOP&&TOP.length?'<div class="card"><div class="name">Best open roles to work next</div>'+topOpen(TOP)+'<div class="src">Highest fit score among roles still marked Not applied on your board'+(BOARD?', checked live just now':'')+'. Score 72+ is golden.</div>'+eli('t_golden')+'</div>':'')
   +(wk.length?'<div class="card"><div class="name">Applications per week</div>'+pace(wk)+'<ul class="bl"><li>Last 7 days: '+last+'. Your rule is 6 to 10 a week</li><li>The rule says fewer applications and more people, with at least half paired with a named contact</li></ul></div>':'')
   +'<div class="card"><div class="name">Applications with a named contact</div><div class="ihead">'+ring(cp,'target 50%',cp>=50?'var(--good)':'var(--bad)')+'<div class="val">'+(F.named_applied||0)+'<small>of '+F.applied+' applied</small></div></div>'+eli('t_named')+'<ul class="bl"><li>'+(F.named_open||0)+' open roles already have a named contact. Start there</li><li>Referred candidates convert about 11x better than cold applies (Greenhouse, in BRAIN_JOBS)</li></ul></div>'
   +(F.score_bins?'<div class="card"><div class="name">Where your roles score</div>'+scoreHist(F.score_bins)+'<ul class="bl"><li>Most of what you apply to is 60 to 75. The 31 golden roles are the ones to push</li></ul></div>':'')+'</div>';
  var mo=(F.applied_by_month||[]).map(function(a){return {l:a[0].slice(5),v:a[1]}});
  var modeParts=[{l:'Remote',c:'var(--acc)'},{l:'Onsite',c:'var(--fg)'},{l:'Hybrid',c:'var(--info)'},{l:'Not stated',c:'var(--mut)'}].map(function(p){p.v=(F.by_mode||{})[p.l]||0;return p}).filter(function(p){return p.v>0});
  var sizeParts=[{l:'Big company',c:'var(--fg)'},{l:'Startup',c:'var(--acc)'}].map(function(p){p.v=(F.size_mix||{})[p.l]||0;return p}).filter(function(p){return p.v>0});
  h+='<details class="in"><summary>More: mix, company caps, closed roles, industries and pay</summary><div class="charts" style="padding:0.25rem 0 0.5rem">'
   +'<div class="card"><div class="name">Work mode</div><div style="display:flex;gap:0.75rem;align-items:center;flex-wrap:wrap">'+donut(modeParts,String(F.found),'roles',112)+legend(modeParts)+'</div></div>'
   +'<div class="card"><div class="name">Company size</div><div style="display:flex;gap:0.75rem;align-items:center;flex-wrap:wrap">'+donut(sizeParts,String(F.found),'roles',112)+legend(sizeParts)+'</div></div>'
   +'<div class="card"><div class="name">Applications to one company in 30 days</div>'+((F.caps&&F.caps.length)?hb(F.caps.map(function(c){return {l:c.co,v:c.n,max:4,t:c.n+(c.n>2?' over the cap of 2':''),c:c.n>2?'bad':'acc'}})):'<div class="src">None at the cap</div>')+'<ul class="bl"><li>Your standard is no more than 2 per company in 30 days</li></ul></div>'
   +'<div class="card"><div class="name">Why '+(F.dead||0)+' roles closed</div>'+hb((F.dead_reasons||[]).map(function(d){return {l:d.k,v:d.n,max:(F.dead||1),t:String(d.n),c:'bad'}}))+'<ul class="bl"><li>'+(F.kit||0)+' packets already use the new resume look</li></ul></div>'
   +'<div class="card"><div class="name">Applications by month (Dec is partial)</div>'+cols(mo)+'</div>'
   +(F.industry_map&&F.industry_map.length?'<div class="card"><div class="name">Industries: how many roles vs how well they fit</div>'+scatter(F.industry_map)+'<ul class="bl"><li>Higher means a better average fit. Lime dots are the best five</li><li>Small groups, so a hint not a verdict. Overall average '+esc(F.score_mean)+'</li></ul></div>':'')
   +'<div class="card"><div class="name">Pay in the roles you track</div><div class="val">$'+Math.round(F.sal_med_min)+'K to $'+Math.round(F.sal_med_max)+'K</div><ul class="bl"><li>Median posted range across '+F.sal_n+' salaried roles</li>'+(F.contract_list||[]).map(function(c){return '<li>'+esc(c.co)+': '+esc(c.pay||'')+' ('+esc(c.status)+')</li>'}).join('')+'</ul></div></div></details>';
  $('#e-funnel').innerHTML=wrapSec('funnel',h)}

function pips(n){var s='';for(var i=1;i<=3;i++)s+='<b class="'+(i<=n?'on':'')+'"></b>';return '<span class="pips" aria-label="'+n+' of 3">'+s+'</span>'}
var FAC=['fit','demand','open','speed'],FNM={fit:'Fit',demand:'Demand',open:'Open field',speed:'Speed'},FCOL={fit:'var(--fg)',demand:'var(--info)',open:'var(--warn)',speed:'var(--acc)'};
var LSHORT={L1:'Full-time comms',L2:'Contract and fractional',L3:'Apps as income',L4:'AI-fluent comms'};
function lname(l){return LSHORT[l.id]||l.name}
function scoreWith(l,w){var t=0;FAC.forEach(function(k){t+=(w[k]||0)*l[k].r});return Math.round(t/3*100)}
function radar(L){var cx=120,cy=96,R=68,ax={fit:-90,demand:0,open:90,speed:180},pt=function(k,r){var a=ax[k]*Math.PI/180;return [cx+R*r/3*Math.cos(a),cy+R*r/3*Math.sin(a)]},o='<svg viewBox="0 0 240 192" style="width:100%;height:auto;max-height:14.375rem" role="img" aria-label="Lane ratings on four factors">';
  [1,2,3].forEach(function(r){o+='<polygon points="'+FAC.map(function(k){var p=pt(k,r);return p[0].toFixed(1)+','+p[1].toFixed(1)}).join(' ')+'" fill="none" stroke="var(--line)"/>'});
  FAC.forEach(function(k){var p=pt(k,3.5),an=k==='demand'?'start':(k==='speed'?'end':'middle');o+='<line x1="'+cx+'" y1="'+cy+'" x2="'+pt(k,3)[0].toFixed(1)+'" y2="'+pt(k,3)[1].toFixed(1)+'" stroke="var(--line)"/><text x="'+p[0].toFixed(1)+'" y="'+(p[1]+3).toFixed(1)+'" text-anchor="'+an+'" font-family="Manrope,sans-serif" font-weight="800" font-size="9" fill="var(--mut)">'+FNM[k]+'</text>'});
  var cols=['var(--acc)','var(--info)','var(--warn)','var(--mut)'];
  L.lanes.slice().reverse().forEach(function(l){var i=L.lanes.indexOf(l),win=i===0;o+='<polygon points="'+FAC.map(function(k){var p=pt(k,l[k].r);return p[0].toFixed(1)+','+p[1].toFixed(1)}).join(' ')+'" fill="'+cols[i]+'" fill-opacity="'+(win?.28:.06)+'" stroke="'+cols[i]+'" stroke-width="'+(win?2.6:1.5)+'"/>'});
  o+='</svg><div class="legend">'+L.lanes.map(function(l,i){return '<span><i style="background:'+cols[i]+'"></i>'+esc(lname(l))+'</span>'}).join('')+'</div>';return o}
var FDEF={fit:'How well your record matches',demand:'How many are hiring for it',open:'How little competition there is',speed:'How fast it turns into money'};
function scorecard(L){return '<div class="sk">'+L.lanes.map(function(l,i){return '<div class="skl'+(i===0?' win':'')+'"><div class="skh"><b>'+(i===0?'★ ':'')+esc(lname(l))+'</b><span>'+l.score+'<i>/100</i></span></div><div class="skr">'+FAC.map(function(k){return '<div><em>'+FNM[k]+'</em>'+pips(l[k].r)+'<small>'+['Weak','OK','Strong'][l[k].r-1]+'</small></div>'}).join('')+'</div></div>'}).join('')+'</div><ul class="bl">'+FAC.map(function(k){return '<li><b>'+FNM[k]+':</b> '+FDEF[k]+'</li>'}).join('')+'</ul>'}
function contrib(L){return '<div class="cbs">'+L.lanes.map(function(l,i){return '<div class="cbr"><span class="cn'+(i===0?' win':'')+'">'+(i===0?'★ ':'')+esc(lname(l))+'</span><div class="cb">'+FAC.map(function(k){var v=(L.weights[k]||0)*l[k].r/3*100;return '<i style="width:'+v.toFixed(1)+'%;background:'+FCOL[k]+'" title="'+FNM[k]+' '+v.toFixed(0)+' points"></i>'}).join('')+'</div><b>'+l.score+'</b></div>'}).join('')+'</div><div class="legend">'+FAC.map(function(k){return '<span><i style="background:'+FCOL[k]+'"></i>'+FNM[k]+' '+Math.round((L.weights[k]||0)*100)+'%</span>'}).join('')+'</div>'}
function scenarios(L){var SC=[['Your weights',L.weights],['Equal weights',{fit:.25,demand:.25,open:.25,speed:.25}],['Long game, speed matters less',{fit:.3,demand:.3,open:.3,speed:.1}],['Money now, speed counts most',{fit:.15,demand:.15,open:.15,speed:.55}]],wins={};
  var rows=SC.map(function(sc){var sco=L.lanes.map(function(l){return scoreWith(l,sc[1])}),mx=Math.max.apply(null,sco),wi=sco.indexOf(mx);wins[wi]=(wins[wi]||0)+1;return '<div class="scr"><span>'+esc(sc[0])+'</span>'+sco.map(function(v,i){return '<div class="sc2'+(i===wi?' w':'')+'"><b>'+(i===wi?'★ ':'')+v+'</b><i style="width:'+v+'%"></i></div>'}).join('')+'</div>'}).join('');
  var top=L.lanes[0],topWins=wins[0]||0;window.__econHold=topWins===SC.length;
  return '<div class="scn"><div class="scr h"><span></span>'+L.lanes.map(function(l){return '<span>'+esc(lname(l))+'</span>'}).join('')+'</div>'+rows+'</div><ul class="bl fg"><li><b>'+esc(lname(top))+'</b> wins '+topWins+' of '+SC.length+' weightings</li><li>'+(topWins===SC.length?'The ranking holds however you weigh speed, so it does not hinge on my weights':'It slips when the weights change, so treat the ranking as softer')+'</li></ul>'}
function evidence(L){var ord=['MEASURED','ESTIMATE','PROXY','JUDGMENT'],col={MEASURED:'var(--good)',ESTIMATE:'var(--warn)',PROXY:'var(--info)',JUDGMENT:'var(--mut)'},val={MEASURED:5,ESTIMATE:3,PROXY:2,JUDGMENT:2};
  return '<div class="cbs">'+L.lanes.map(function(l){var tot=0;var seg=FAC.map(function(k){tot+=val[l[k].tag]||2;return '<i style="width:25%;background:'+col[l[k].tag]+'" title="'+FNM[k]+': '+l[k].tag+'"></i>'}).join('');var r=tot/4;return '<div class="cbr"><span class="cn">'+esc(lname(l))+'</span><div class="cb">'+seg+'</div><b>'+r.toFixed(1)+'</b></div>'}).join('')+'</div><div class="legend">'+ord.map(function(k){return '<span><i style="background:'+col[k]+'"></i>'+k.charAt(0)+k.slice(1).toLowerCase()+'</span>'}).join('')+'</div><div class="meta"><span class="chip sc">Per lane</span>'+rel(3,'Average of how well each rating is backed: measured 5, estimate 3, proxy or judgment 2.')+'</div>'}
function rateReality(F,FR){var rs=(F&&F.contract_rates)||[];if(!rs.length)return '';var cco=((FR&&FR.roles)||[]).filter(function(r){return /Communications/.test(r.role)})[0]||{lo:125,hi:185,rate:150},lo0=30,hi0=260,W=320,rh=20,H=rs.length*rh+26,X=function(v){return 92+(W-100)*(v-lo0)/(hi0-lo0)},o='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;max-height:15rem" role="img" aria-label="Contract roles on your board against the Chief Communications Officer fractional benchmark">';
  o+='<rect x="'+X(cco.lo).toFixed(1)+'" y="2" width="'+(X(cco.hi)-X(cco.lo)).toFixed(1)+'" height="'+(rs.length*rh+4)+'" fill="var(--acc)" opacity=".2"/><line x1="'+X(cco.rate).toFixed(1)+'" x2="'+X(cco.rate).toFixed(1)+'" y1="2" y2="'+(rs.length*rh+6)+'" stroke="var(--acc)" stroke-width="2"/><text x="'+X(cco.rate).toFixed(1)+'" y="'+(H-3)+'" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="800" font-size="9" fill="var(--acc-text)">CCO benchmark $'+cco.rate+' ($'+cco.lo+' to $'+cco.hi+')</text>';
  rs.forEach(function(r,i){var y=8+i*rh;o+='<text x="2" y="'+(y+9)+'" font-family="Manrope,sans-serif" font-weight="700" font-size="9.5" fill="var(--fg)">'+esc(r.co.length>17?r.co.slice(0,16)+'.':r.co)+'</text><rect x="'+X(r.lo).toFixed(1)+'" y="'+y+'" width="'+Math.max(3,X(r.hi)-X(r.lo)).toFixed(1)+'" height="11" rx="4" fill="'+(r.status==='Not applied'?'var(--fg)':'var(--mut)')+'"/><text x="'+(X(r.hi)+4).toFixed(1)+'" y="'+(y+9)+'" font-family="Manrope,sans-serif" font-weight="700" font-size="9" fill="var(--mut)">$'+Math.round(r.lo)+'-'+Math.round(r.hi)+'</text>'});
  return o+'</svg><div class="legend"><span><i style="background:var(--fg)"></i>Open roles</span><span><i style="background:var(--mut)"></i>Applied</span><span><i style="background:var(--acc)"></i>Go Fractional CCO range</span></div>'}
function renderSweet(){var L=S.lanes;if(!L)return;var top=L.lanes[0],sw=S.sweet||{};
  var h=head('Your sweet spot','Four lanes, rated 1 to 3 on fit, demand, open field and speed to money. The charts show how the ranking is built and whether it survives different weights.','Best lane: '+lname(top)+' · '+top.score+'');
  var sc_=scenarios(L);HD.b+=window.__econHold?' · holds under every weighting I tried':' · slips under some weightings';
  h+='<div class="charts"><div class="card"><div class="name">Lane report card</div>'+scorecard(L)+'<div class="src">Three bars is strong, one is weak. The lime card is the lane to lead with.</div></div>'
   +'<div class="card"><div class="name">What builds each score</div>'+contrib(L)+'<div class="src">Each bar is the weighted points from the four factors.</div></div>'
   +'<div class="card"><div class="name">Does the ranking hold?</div>'+sc_+'</div>'
   +'<div class="card"><div class="name">How well each rating is backed</div>'+evidence(L)+'<div class="src">Measured and estimate ratings are firmer than judgment.</div></div>'
   +(S.funnel&&S.funnel.contract_rates&&S.funnel.contract_rates.length?'<div class="card"><div class="name">Contract roles you found vs the fractional benchmark</div><div class="meta"><span class="chip sc">Your board, vs global platform</span>'+rel(3,'Your board is exact. The benchmark is one vendor.')+'</div>'+rateReality(S.funnel,S.frac)+eli('t_bench')+'<ul class="bl"><li>Roles found on job boards pay well under the benchmark</li><li>That gap is the case for network-sourced fractional work. Benchmarks only, the price is yours</li></ul></div>':'')+'</div>';
  if(sw.proof&&sw.proof.length)h+='<div class="sub">Proof you bring</div><div class="proof">'+sw.proof.map(function(p){return '<div class="pf"><b>'+esc(p.big)+'</b><span>'+esc(p.label)+'</span></div>'}).join('')+'</div>'+sr({scope:'Personal',rel:(sw.proofRel||[5])[0],relWhy:(sw.proofRel||[0,''])[1]},true);
  h+='<div class="lanes">'+L.lanes.map(function(l,i){return '<details class="lane'+(i===0?' win':'')+'"><summary><div class="lt"><span class="n">'+(i===0?'★ ':'')+esc(l.name)+'</span><span class="sc">'+esc(l.score)+'</span></div><div class="lbar"><i style="width:'+l.score+'%"></i></div><div class="fr">'+FAC.map(function(k){return '<span>'+FNM[k]+' '+pips(l[k].r)+'</span>'}).join('')+'</div></summary><p class="src" style="margin:0.375rem 0 2px">'+esc(l.sub)+'</p><ul class="bl fg" style="margin-top:0.25rem">'+FAC.map(function(k){return '<li><b>'+FNM[k]+'</b> '+chip(l[k].tag)+' '+esc(l[k].why)+'</li>'}).join('')+'</ul></details>'}).join('')+'</div>';
  if(sw.summary)h+='<details class="in"><summary>Where the lanes overlap: '+esc(sw.summary||'')+'</summary><ul class="bl fg" style="margin:0.25rem 0 0.5rem">'+(sw.points||[]).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul></details>';
  $('#e-sweet').innerHTML=wrapSec('sweet',h)}

function lineChart(G,ids,cl){var W=320,H=100,pad=4,all=[];ids.forEach(function(i){(G.lines[i]||[]).forEach(function(p){all.push(p[1])})});if(!all.length)return '';var mn=Math.min.apply(null,all),mx=Math.max.apply(null,all),r=(mx-mn)||1;
  var o='<svg class="lc" viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;max-height:10.625rem" role="img" aria-label="Indeed postings, Seattle area against the region and the US, last year"><line x1="0" y1="'+(H-pad)+'" x2="'+W+'" y2="'+(H-pad)+'" stroke="var(--line)"/>';
  ids.forEach(function(i){var p=G.lines[i];if(!p||p.length<2)return;var pts=p.map(function(a,k){return (pad+k*(W-2*pad)/(p.length-1)).toFixed(1)+','+(H-pad-(a[1]-mn)/r*(H-2*pad)).toFixed(1)}).join(' ');
    o+='<polyline points="'+pts+'" fill="none" stroke="'+cl[i][0]+'" stroke-width="'+cl[i][1]+'"'+(cl[i][2]?' stroke-dasharray="4 3"':'')+' vector-effect="non-scaling-stroke"/>'});return o+'</svg>'}
function vsCard(name,a,b,f,lowGood,relo,eliK){if(!a)return '';var d=b==null?null:a.v-b,good=d==null?null:((d<0)===lowGood),mx=Math.max(Math.abs(a.v),Math.abs(b||0))*1.15||1;
  return '<div class="card"><div class="name">'+esc(name)+'</div>'+eli(eliK)+'<div class="vs">'+hb([{l:'Seattle area',v:Math.abs(a.v),max:mx,t:f(a.v),c:d==null?'acc':(good?'good':'bad')},{l:'United States',v:Math.abs(b||0),max:mx,t:b==null?'?':f(b),c:'mut'}])+'</div>'+(d!=null?'<div class="src">Seattle is '+(Math.abs(d)<0.05?'level with':(f(Math.abs(d)).replace(/^\+/,'').replace(/%$/,' pt')+(d>0?' above':' below')))+' the US · '+esc(fmtDate(a.asof))+'</div>':'')+sr(relo,true)+'</div>'}
function renderGeo(){var G=S.geo;if(!G||!G.rows)return;var R={};G.rows.forEach(function(r){R[r.id]=r});var sea=R.sea,us=R.us;if(!sea||!us)return;
  var h=head('Seattle vs the US','',(sea.post?'Seattle postings '+sea.post.v.toFixed(0)+' vs US '+us.post.v.toFixed(0)+' (Feb 2020 = 100)':'')+' · unemployment '+(sea.unrate?sea.unrate.v.toFixed(1):'?')+'% vs '+(sea.unrate&&sea.unrate.us!=null?sea.unrate.us.toFixed(1):'?')+'% US');
  var rl=function(k){return {scope:'Local vs national',rel:G.rel&&G.rel[k][0],relWhy:G.rel&&G.rel[k][1]}};
  h+='<div class="charts">'+vsCard('Unemployment rate',sea.unrate,sea.unrate&&sea.unrate.us,function(v){return v.toFixed(1)+'%'},true,rl('unrate'),'sea_unrate')
   +vsCard('Job postings, Feb 2020 = 100',sea.post,sea.post&&sea.post.us,function(v){return v.toFixed(0)},false,rl('post'),'sea_postings')
   +vsCard('Jobs vs a year ago',sea.emp&&{v:sea.emp.yoy,asof:sea.emp.asof},sea.emp&&sea.emp.us,function(v){return (v>0?'+':'')+v.toFixed(1)+'%'},false,rl('emp'),'sea_jobs')
   +'<div class="card"><div class="name">Postings over the last year</div>'+lineChart(G,['us','sea'],{sea:['var(--acc-text)',3],us:['var(--fg)',1.8,1]})+legend([{l:'Seattle area',c:'var(--acc-text)',t:''},{l:'United States (dashed)',c:'var(--fg)',t:''}])+'</div></div>';
  h+='<ul class="bl"><li>Seattle area means the Seattle-Tacoma-Bellevue metro (King, Pierce, Snohomish)</li><li>Unemployment and jobs growth are BLS, not seasonally adjusted so both sides compare like for like, and run a month behind</li><li>Postings are Indeed, all job types, to '+esc(fmtDate(sea.post&&sea.post.asof))+'. Indeed does not split media and comms by metro</li><li>'+lk(G.link,'BLS source')+' · '+lk(G.link2,'Indeed Hiring Lab')+'</li></ul>';
  $('#e-geo').innerHTML=wrapSec('geo',h)}

function tempHtml(P){var T=tempOf(P);
  function t(m,l,s_){return m?'<div class="tile"><div class="lbl">'+esc(l)+'</div><div class="num">'+esc(fmt(m))+'</div><div class="s"><span class="dot '+m.light+'"></span> '+esc(s_)+'</div></div>':''}
  var tiles=t(P.sea_unrate,'Seattle unemployment','Seattle area')+t(P.sea_postings,'Seattle postings','Feb 2020 = 100')+t(P.remote_media,'Remote comms jobs','share of comms ads')+t(P.openings_per_unemployed,'US openings per jobless','1.0 = one each')+t(P.indeed_comms,'US comms postings','Feb 2020 = 100');
  return '<div class="temp"><div class="gauge">'+gauge(T.score,T.word)+'<div class="w">US '+T.word+'</div><div class="s">'+T.g+' green · '+(T.n-T.g-T.r)+' flat · '+T.r+' red, 90 days</div>'+eli('gauge')+'</div><div class="tiles" style="align-content:stretch">'+tiles+'</div></div>'}
function renderTemp(){var el=$('#e-temp');if(el)el.innerHTML=''}
function renderPulse(){var P=(S.pulse||{}).metrics;if(!P)return;var T=tempOf(P);
  var h=head('Economy pulse','Ranked for you: Seattle area first, fully remote second, the whole US last. The dot is the move that matters for a job seeker. Hover a card for its source note.',(P.sea_unrate?'Seattle '+fmt(P.sea_unrate)+' unemployment · ':'')+(P.remote_media?fmt(P.remote_media)+' of comms ads remote · ':'')+'US '+T.word.toLowerCase());
  h+=tempHtml(P);
  var loc=grp('1 · Seattle area',['sea_unrate','sea_postings','sea_jobs','sea_info','sea_pbs','wa_claims'],P),rem=grp('2 · Fully remote (US-wide)',['remote_media','remote_mkt','remote_share','remote_search','remote_crowd'],P);
  h+=(loc||'<div class="sub">1 · Seattle area</div><div class="src">Seattle numbers arrive with the next daily refresh.</div>')+(rem||'<div class="sub">2 · Fully remote</div><div class="src">Remote numbers arrive with the next daily refresh.</div>');
  h+='<details class="in" data-sec="pulse_us"'+(OPEN.pulse_us?' open':'')+'><summary>3 · Whole US: openings, hiring flow and postings by category</summary>'+grp('Openings and people',['jolts_open','openings_per_unemployed','unemployed','unrate','u6','initial_claims'],P)+grp('Hiring flow (JOLTS)',['hires','quits','layoffs','quit_rate'],P)+grp('Postings by category (Indeed)',['indeed_all','indeed_comms','indeed_mkt','indeed_mgmt','indeed_sw','indeed_data','indeed_arts'],P)+'</details>';
  $('#e-pulse').innerHTML=wrapSec('pulse',h)}

function renderFrac(){var F=S.frac;if(!F)return;var rt=F.retainer||{},wa=(F.states||[]).filter(function(a){return a[0]==='WA'})[0];
  var h=head('Fractional rates','Go Fractional platform data, one vendor. Benchmarks, not offers. The price is yours.','$'+F.avg+'/hr average · CCO $150 · WA asks $'+(wa?wa[1]:'?')+' · retainers $8.7K to $12.1K');
  h+='<div class="charts"><div class="card"><div class="name">Average fractional rate '+chip('ESTIMATE')+'</div><div class="val">$'+esc(F.avg)+'<small>/hr</small></div><div class="dls"><span class="dl n">Spring $'+esc(F.avgSpring)+' <i>'+esc(F.springLabel)+'</i></span></div>'+(SER.frac_rate_avg?spark('frac_rate_avg'):'')+''+sr(F,true)+'<ul class="bl"><li>'+esc(F.n)+' ranked roles, $'+esc(F.lo)+' to $'+esc(F.hi)+' an hour</li><li>Talent pool roughly doubled since spring and newer members price lower</li><li>'+lk(F.link,'Report')+' · '+lk(F.live,'live benchmarks')+' · '+esc(fmtDate(F.asof))+'</li></ul></div>'
   +'<div class="card"><div class="name">By role: typical range and average '+chip('ESTIMATE')+'</div>'+rangeBars(F.roles||[],80,260)+'<div class="legend"><span><i style="background:var(--acc)"></i>Communications</span><span><i style="background:var(--mut)"></i>Other roles</span><span>Bar = 25th to 75th percentile, tick = average</span></div></div>'
   +'<div class="card"><div class="name">By state, average asking rate '+chip('ESTIMATE')+'</div><div class="meta"><span class="chip sc">Regional, state by state</span>'+rel(2,'Asking rates on member profiles, thinner for each state, and what leaders ask is not what they are paid.')+'</div>'+hb((F.states||[]).map(function(a){return {l:a[0]+(a[0]==='WA'?' (you)':''),v:a[1],max:230,t:'$'+a[1],c:a[0]==='WA'?'acc':''}}))+'</div>'
   +'<div class="card"><div class="name">Monthly retainer '+chip('ESTIMATE')+'</div><div class="val" style="font-size:1.625rem">$'+num(rt.csuiteLo)+' to $'+num(rt.csuiteHi)+'</div><div class="rg">'+ring(48,'price on retainers')+ring(30,'bill hourly')+'</div>'+eli('t_retainer')+'<ul class="bl"><li>Typical C-suite retainer. All ranked roles run $'+num(rt.allLo)+' to $'+num(rt.allHi)+'</li><li>'+esc(rt.formula)+'</li></ul></div></div>';
  $('#e-frac').innerHTML=wrapSec('frac',h)}

function renderMoney(){var P=(S.pulse||{}).metrics||{};var h=head('Who is making money','BLS numbers are measured. Vendor and survey numbers are labelled estimate or proxy.',(P.real_wage_yoy?'Real wages '+P.real_wage_yoy.value.toFixed(1)+'% · ':'')+'53% of fractional leaders earn less than before');
  if(P.wage_yoy&&P.cpi_yoy&&P.real_wage_yoy){var w=P.wage_yoy.value,c=P.cpi_yoy.value,rw=P.real_wage_yoy.value;
    h+='<div class="charts"><div class="card"><div class="name">Pay vs prices, year over year '+chip('MEASURED')+'</div>'+hb([{l:'Wages',v:w,max:5,t:w.toFixed(1)+'%',c:'good'},{l:'Prices',v:c,max:5,t:c.toFixed(1)+'%',c:'bad'}])+''+sr(P.wage_yoy)+'<div class="val" style="color:'+(rw<0?'var(--bad)':'var(--good)')+'">'+(rw>0?'+':'')+rw.toFixed(1)+'%<small>real wage growth</small></div>'+spark('real_wage_yoy')+'<ul class="bl"><li>Below zero means prices are outrunning pay</li><li>'+lk(P.wage_yoy.link,'BLS source')+' · '+esc(fmtDate(P.wage_yoy.asof))+'</li></ul></div>'+(P.ahe?metric(P.ahe):'')+'</div>'}
  var m=items('money');if(m.length)h+='<div class="sub">Fractional, independent and app income</div><div class="grid w">'+m.map(itemCard).join('')+'</div>';
  $('#e-money').innerHTML=wrapSec('money',h)}

function renderLay(){var L=S.layoffs;if(!L)return;var rows=L.rows||[],cls={'CITED AI':'ai','NOT CITED':'not','UNCLEAR':'unc'},cnt={'CITED AI':0,'NOT CITED':0,'UNCLEAR':0};rows.forEach(function(r){cnt[r.tag]=(cnt[r.tag]||0)+r.n});
  var nAI=rows.filter(function(r){return r.tag==='CITED AI'}).length;
  var h=head('Layoffs: AI or not','Labelled by what the company itself said. A reason I could not find says Unclear. I never infer one.',rows.length+' named · '+nAI+' cited AI · Challenger: 28% of November cuts blamed on AI');
  var parts=[{l:'Cited AI',v:cnt['CITED AI'],c:'var(--warn)'},{l:'Not cited',v:cnt['NOT CITED'],c:'var(--good)'},{l:'Unclear',v:cnt['UNCLEAR'],c:'var(--mut)'}].filter(function(p){return p.v>0});
  h+='<div class="charts"><div class="card"><div class="name">Named layoffs by date and size '+chip('MEASURED')+'</div>'+bubbles(rows)+''+sr(L.overall,true)+'<div class="src">Bubble area = people. Row = what the company said.</div>'+eli('t_cited')+'</div>'
   +'<div class="card"><div class="name">People, by what the company said</div><div style="display:flex;gap:0.875rem;align-items:center;flex-wrap:wrap">'+donut(parts,num(rows.reduce(function(a,r){return a+r.n},0)),'people')+legend(parts.map(function(p){return {l:p.l,c:p.c,t:num(p.v)}}))+'</div></div>'
   +(L.agg||[]).map(function(a){var pm=/^(\d+)%$/.exec(a.value||'');return '<div class="card'+(a.tag==='NOGOOD'?' dash':'')+'"><div class="ihead">'+(pm?ring(parseInt(pm[1],10),''):'')+'<div><div class="name">'+esc(a.label)+'</div><div>'+chip(a.tag)+'</div></div></div>'+(a.value&&!pm?'<div class="val">'+esc(a.value)+'</div>':'')+(a.sub?'<div class="src" style="color:var(--fg)">'+esc(a.sub)+'</div>':'')+bl(a.note,3)+sr(a,true)+'<div class="src">'+lk(a.link,'source')+' · '+esc(fmtDate(a.asof))+((a.asof&&days(a.asof)>45)?' <span class="pill warn">stale</span>':'')+'</div></div>'}).join('')+'</div>';
  h+='<div class="sub">Named layoffs, newest first</div><div class="grid x">'+rows.map(function(r){return '<div class="card"><div class="row"><div class="name">'+esc(r.co)+' · '+num(r.n)+'</div><span class="chip '+(cls[r.tag]||'unc')+'">'+esc(r.tag==='CITED AI'?'Cited AI':r.tag==='NOT CITED'?'Not cited':'Unclear')+'</span></div><ul class="bl fg"><li>'+esc(r.where)+'</li><li><b>They said:</b> '+esc(r.reason)+'</li></ul>'+bl(r.note,2)+sr(r,true)+'<div class="src">'+lk(r.link,r.src)+' · '+esc(fmtDate(r.date))+'</div></div>'}).join('')+'</div><ul class="bl"><li>Rows come from news coverage of WARN notices and announcements, not the filings. Each links its source</li></ul>';
  $('#e-lay').innerHTML=wrapSec('lay',h)}

function renderMix(){var P=(S.pulse||{}).metrics;if(!P)return;
  var h=head('Work mix','BLS numbers are measured. Vendor surveys are estimates and say so.',(P.selfemp&&P.employed?'Self-employed '+(P.selfemp.value/P.employed.value*100).toFixed(1)+'% of employed · ':'')+'fractional roles +75% since Jan');
  if(P.fulltime&&P.parttime&&P.unemployed){var ft=P.fulltime.value,pt=P.parttime.value,un=P.unemployed.value,emp=P.employed?P.employed.value:ft+pt;
    var parts=[{l:'Full-time',v:ft,c:'var(--fg)'},{l:'Part-time',v:pt,c:'var(--mut)'},{l:'Unemployed',v:un,c:'var(--bad)'}],sp=P.selfemp?P.selfemp.value/emp*100:null;
    h+='<div class="charts"><div class="card"><div class="name">Labor force, '+esc(fmtDate(P.fulltime.asof))+' '+chip('MEASURED')+'</div><div style="display:flex;gap:0.875rem;align-items:center;flex-wrap:wrap">'+donut(parts,((ft+pt+un)/1000).toFixed(0)+'M','labor force')+legend(parts.map(function(p){return {l:p.l,c:p.c,t:(p.v/1000).toFixed(p.v<10000?2:1)+'M'}}))+'</div><ul class="bl"><li>Unemployment is '+(P.unrate?P.unrate.value.toFixed(1):'?')+'%</li></ul></div>'
     +(sp!=null?'<div class="card"><div class="name">Self-employed share of the employed '+chip('MEASURED')+'</div><div class="ihead">'+ring(sp,'')+'<div class="val">'+(P.selfemp.value/1000).toFixed(2)+'M</div></div><ul class="bl"><li>'+(P.selfemp.dy&&P.selfemp.dy[1]!=null?(P.selfemp.dy[1]>0?'Up ':'Down ')+Math.abs(P.selfemp.dy[1]).toFixed(1)+'% in a year':'')+'</li><li>Counts unincorporated businesses only, so it misses freelancers working through an LLC</li></ul></div>':'')+'</div>'}
  var g=['temp','multijob','ptecon'].map(function(k){return P[k]}).filter(Boolean).map(metric).join('');if(g)h+='<div class="sub">Contract and side-gig proxies (BLS)</div><div class="grid">'+g+'</div>';
  var m=items('mix');if(m.length)h+='<div class="sub">Independent and fractional (vendor surveys and platforms)</div><div class="grid w">'+m.map(itemCard).join('')+'</div>';
  $('#e-mix').innerHTML=wrapSec('mix',h)}

function renderApp(){var h=head('App-dev wave','No census exists of people who started building apps with AI. Each number is labelled Measured, Estimate or Proxy. Where nothing good exists, the card says so.','New apps about 2x · downloads +2% · no census of builders');
  h+='<div class="charts"><div class="card"><div class="name">Supply vs demand, H1 2026 vs H1 2025 '+chip('ESTIMATE')+'</div>'+hb([{l:'New App Store apps',v:100,max:100,t:'about +100%',c:'acc'},{l:'App Store downloads',v:2,max:100,t:'+2%',c:'mut'}])+'<ul class="bl"><li>Sensor Tower via the New York Times, Jul 20, 2026</li><li>Twice the apps chasing the same downloads. A crowd, not a gold rush</li></ul></div></div>';
  [['Apps shipped','supply'],['Builders and agents','builders'],['Tools and vendors','tools'],['Interest and categories','interest'],['Kris','kris']].forEach(function(x){var it=items('appdev',x[1]);if(it.length)h+='<div class="sub">'+esc(x[0])+'</div><div class="grid w">'+it.map(itemCard).join('')+'</div>'});
  $('#e-appdev').innerHTML=wrapSec('appdev',h)}

function renderFoot(){var m=S.manual||{};var li=function(a){return (a||[]).map(function(g){return '<li>'+esc(g)+'</li>'}).join('')};
  var hist=HIST.slice(0,14).map(function(x){return '<span>'+esc(fmtDate(x.date))+' '+esc(x.call||'')+'</span>'}).join('');
  $('#e-foot').innerHTML='<div><h3>How to read scope and reliability</h3>'+eli('t_rel')+'<ul class="bl fg"><li><b>Scope</b> says where a number applies: Local (Seattle area or Washington), Regional, National, Global, or Personal (your own board)</li><li><b>Reliability 5</b> is an official statistic or filing read at the source</li><li><b>4</b> is an established tracker or a company statement several outlets agree on</li><li><b>3</b> is one vendor or survey with its method shown</li><li><b>2</b> is company-reported, commissioned, or read second-hand from a snippet</li><li><b>1</b> is an anecdote or a stand-in. Treat it as a hint</li></ul></div><div><h3>Gaps</h3><ul class="bl fg">'+li(m.gaps)+'</ul></div><div><h3>Could not reach</h3><ul class="bl fg">'+li(m.reach)+'</ul></div><div><h3>Daily log</h3><div class="hist">'+(hist||'<span>First day</span>')+'</div><ul class="bl" style="margin-top:0.5rem"><li>Each run adds one dated row and never rewrites old ones</li><li>'+lk('https://claude.ai/artifact/T6uBJUY7w5qNrbUbgMM8iu','Glossary')+' for terms like JOLTS and fractional</li></ul></div>'}

function all(){renderStatus();renderCall();renderFunnel();renderSweet();renderGeo();renderTemp();renderPulse();renderFrac();renderMoney();renderLay();renderMix();renderApp();renderFoot()}
function setBoard(docs){if(!docs){BOARD=null;return}var b={byId:{},byKey:{},byUrl:{}};docs.forEach(function(d){var p=String(d.path||'');if(p.indexOf('roles/')!==0||!d.data)return;var r=d.data,st=r.status||'';b.byId[p.slice(6)]=st;b.byKey[(String(r.company||'')+'|'+String(r.role||'')).toLowerCase()]=st;if(r.applyUrl)b.byUrl[r.applyUrl]=st});BOARD=b}
return {update:function(snap,series,hist){S=snap||{};SER=series||{};HIST=hist||[];all()},board:function(docs){setBoard(docs);if(S.funnel)renderFunnel()},msg:function(h){$('#e-call').innerHTML=h}};
}};
