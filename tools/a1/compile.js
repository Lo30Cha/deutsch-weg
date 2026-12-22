const fs=require('fs'),vm=require('vm'),path=require('path');
const OLD='/home/user/repo/content/',OUT='/root/newcontent/';
let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const load=f=>{const c={window:{}};vm.createContext(c);vm.runInContext(fs.readFileSync(f,'utf8'),c);return c.window.COURSE_UNITS};
const lc=s=>String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim(),tok=s=>lc(s).split(' ').filter(Boolean);
const words=s=>s.replace(/[.,!?…„“:;]/g,'').split(/\s+/).filter(Boolean);
const V={};for(let i=1;i<=14;i++)for(const u of load('/root/a1old/a1-u'+String(i).padStart(2,'0')+'.js'))for(const w of u.vocab)V[w.de]??=w;
const FIXEN={'mein / meine':'my','dein / deine':'your','die Frau':'the woman','der Mann':'the man','das Bad':'the bathroom'};
const FAM=['bin bist ist sind','komme kommst kommt','wohne wohnst wohnt','spreche sprichst spricht','habe hast hat','esse isst essen','trinke trinkst trinkt','möchte möchtest möchten','nehme nimmst nimmt','arbeite arbeitest arbeitet','lerne lernst lernt','stehe stehst steht','dusche duschst duscht','gehe gehst geht','koche kochst kocht','schlafe schläfst schläft','mache machst macht','kaufe kaufst kauft','sehe siehst sieht','fahre fährst fährt','brauche brauchst braucht','spiele spielst spielt','höre hörst hört','lese liest lesen','kann kannst können','will willst wollen','trage trägst trägt','muss musst müssen','soll sollst sollen','darf darfst dürfen','mein meine meinen','ein eine einen','kein keine keinen'].map(s=>s.split(' '));
const NAMES=tok('Restaurant Luc Lena Paul Paula Kartoffel Weber Helga Anna Berlin Lyon Siemens Chrzanowski Lucs Lenas Pauls Omas Miau Bonjour Opa Foto Yoga Euro');
// harmless words met only inside stories, always with their translation next to them
const PASSIVE=tok('sagt nie auch dort da nichts warten man für jedes aber schöner schöne Tag Tage Kinder Bananen Sprachen Österreich Studentin von ihn er viel große nicht den dem der die das ein eine einen es sie ihr ihre Ihnen');
const txt=['p1','p2','p3','p4'].map(f=>fs.readFileSync('/root/a1src/'+f+'.txt','utf8')).join('\n').split('\n').filter(Boolean);
const units=[];let u;
for(const l of txt){const k=l[0],r=l.slice(1).trim();
 if(k==='#'){const[t,d]=r.split(' | ');u={t,d,G:[],W:[],X:[],S:[],R:[],O:null,Q:[],L:[]};units.push(u)}
 else if(/^G /.test(l)){const i=r.indexOf(' :: ');u.G.push({heading:r.slice(0,i),body:r.slice(i+4).replace(/\\n/g,'\n')})}
 else if(/^W /.test(l))u.W=r.split('; ').map(x=>{if(x.includes('|')){const[de,en,fr,ipa,emoji,pl]=x.split('|');return{de,en,fr,ipa,emoji,pl}}if(!V[x])throw Error('unknown vocab '+x);const w={...V[x]};if(FIXEN[x])w.en=FIXEN[x];return w});
 else if(/^X /.test(l))u.X=tok(r);
 else if(/^S /.test(l)){const i=r.lastIndexOf(' = ');const late=r.startsWith('2:'),[de,...alt]=r.slice(late?2:0,i).split(' ~ ');u.S.push({de,alt,en:r.slice(i+3),late})}
 else if(/^R /.test(l)){const i=r.lastIndexOf(' = ');u.R.push({q:r.slice(0,i),c:r.slice(i+3).split('; ')})}
 else if(/^O /.test(l)){const i=r.lastIndexOf(' = ');u.O={c:r.slice(0,i).split('; '),why:r.slice(i+3)}}
 else if(/^T /.test(l))u.T=r;
 else if(/^Q[+-]/.test(l)){const s=l.slice(3),i=s.lastIndexOf(' = ');u.Q.push({ok:l[1]==='+',de:s.slice(0,i),en:s.slice(i+3)})}
 else{const m=/^([^:]+): (.*) = (.*)$/.exec(l);if(!m)throw Error('line '+l);u.L.push({speaker:m[1],de:m[2],en:m[3]})}}
const known=new Set(NAMES.concat(PASSIVE)),knownW=[],warn=[],stem=w=>w.de.replace(/^(der|die|das) /,'');
const S_=[],allW=[];
units.forEach((u,ui)=>{const id='a1-n'+String(ui+1).padStart(2,'0');const early=u.W.slice(0,4),late=u.W.slice(4);
 if(u.W.length!==8)warn.push(id+' words '+u.W.length);
 u.X.forEach(x=>known.add(x));early.forEach(w=>tok(w.de).forEach(t=>known.add(t)));
 const lateT=late.filter(w=>!/^(Frau|Herr)/.test(w.de)).flatMap(w=>tok(stem(w))).filter(t=>!early.some(e=>tok(e.de).includes(t))&&!['bitte','ich','wie','es'].includes(t));
 const s1=u.S.filter(s=>!s.late&&tok(s.de).every(t=>known.has(t)&&!lateT.some(x=>t===x||(x.length>3&&t.startsWith(x)))));
 late.forEach(w=>tok(w.de).forEach(t=>known.add(t)));
 u.S.concat(u.L,u.Q).forEach(s=>{const b=tok(s.de).filter(t=>!known.has(t));if(b.length)warn.push(id+' inconnu: '+b.join(',')+' | '+s.de)});
 const s2=u.S.filter(s=>!s1.includes(s));if(s1.length<3||s2.length<3)warn.push(id+' L1/L2 '+s1.length+'/'+s2.length);
 u.W.forEach(w=>{const st=tok(stem(w)).pop().slice(0,4);if(!u.S.concat(u.L).some(s=>tok(s.de).some(t=>t.startsWith(st.slice(0,3)))))warn.push(id+' mot sans phrase: '+w.de)});
 const hint=s=>/\b(du|dein|deine)\b/i.test(s.de)&&ui>=9&&!/\(/.test(s.en)?s.en+' (du)':s.en;
 const pool=knownW.slice(-24);
 const others=(w,f,mine)=>shuf(mine.filter(o=>o!==w)).concat(shuf(pool)).filter((o,i,a)=>o[f]&&o[f]!==w[f]&&o.en!==w.en&&a.findIndex(x=>x[f]===o[f])===i);
 const ex={
  rec:(w,mine)=>{if(w.emoji&&!/^\d/.test(w.emoji)&&rnd()<.6){const d=others(w,'emoji',mine).slice(0,3);if(d.length>=2){const c=shuf([w,...d]);return{type:'pick',prompt:'Quelle image correspond à „'+w.de+'“ ?',choices:c.map(o=>({emoji:o.emoji,label:o.de})),answer:c.indexOf(w)}}}
   const c=shuf([w,...others(w,'en',mine).slice(0,2)]);return{type:'mc',prompt:'Que veut dire „'+w.de+'“ ?',speak:w.de,choices:c.map(o=>o.en),answer:c.indexOf(w)}},
  build:s=>({type:'build',from:'en',text:hint(s),answer:words(s.de).join(' '),...(s.alt.length?{accept:s.alt.map(a=>words(a).join(' '))}:{}),extra:extra(s)}),
  toEn:s=>{const ws=words(s.en.replace(/ \(.*\)/,''));return{type:'build',from:'de',text:s.de,answer:ws.join(' '),extra:shuf([...new Set(u.S.flatMap(x=>words(x.en.replace(/ \(.*\)/,''))))].filter(x=>!ws.some(y=>lc(y)===lc(x)))).slice(0,3)}},
  listen:s=>({type:'listen',audio:s.de,answer:words(s.de).join(' '),mode:'build',extra:extra(s),en:s.en}),
  type:s=>({type:'type',from:'en',text:hint(s),answer:s.de.replace(/[.!]$/,''),...(s.alt.length?{accept:s.alt}:{})}),
  order:s=>{const w=words(s.de);if(w.length<4)return null;return{type:'order',words:w,answer:w.join(' '),...(s.alt.length?{accept:s.alt.map(a=>words(a).join(' '))}:{}),en:s.en}},
  fill:s=>{const ws=words(s.de);for(const w of shuf(ws)){const f=FAM.find(f=>f.includes(lc(w)));if(f){const cap=/^\p{Lu}/u.test(w);let o=f.filter(x=>x!==lc(w)&&known.has(x));if(o.length<2)continue;const cs=shuf([w,...o.slice(0,2).map(x=>cap?x[0].toUpperCase()+x.slice(1):x)]);return{type:'fill',text:s.de.replace(w,'___'),choices:cs,answer:cs.indexOf(w),en:s.en}}}
   const nouns=knownW.concat(u.W).filter(w=>/^(der|die|das) \S+$/.test(w.de)).map(stem);const n=ws.find(w=>nouns.includes(w));if(n){const d=shuf(nouns.filter(x=>x!==n)).slice(0,2);if(d.length===2){const cs=shuf([n,...d]);return{type:'fill',text:s.de.replace(n,'___'),choices:cs,answer:cs.indexOf(n),en:s.en}}}return null}};
 function extra(s){const w=tok(s.de),fam=FAM.filter(f=>f.some(x=>w.includes(x))).flat().filter(x=>known.has(x)&&!w.includes(x));
  const all=u.S.concat(S_.slice(-20)).flatMap(x=>words(x.de)).filter(x=>!w.includes(lc(x))&&!/^sie$/i.test(x));return[...new Set(shuf(fam).slice(0,1).concat(shuf(all)))].slice(0,2)}
 const match=l=>{const seen=new Set();const p=l.filter(w=>w.en&&!seen.has(w.en)&&seen.add(w.en));return{type:'match',pairs:p.slice(0,5).map(w=>[w.de,w.en])}};
 function lesson(ws,ss,n,mine){const a=ws.map(w=>ex.rec(w,mine)),out=[a[0],a[1],ex.listen(ss[0]),a[2],a[3],match(shuf(ws).concat(shuf(pool).slice(0,1)))];
  const g=[ex.build,ex.fill,ex.toEn,ex.listen,ex.order,ex.build,ex.fill,ex.type];let i=0;
  for(const k of g){for(let t=0;t<ss.length;t++){const s=ss[(i+t)%ss.length],e=k(s);if(e){if(!out.some(o=>JSON.stringify(o)===JSON.stringify(e)))out.push(e);i+=t+1;break}}}
  return out}
 const l1=lesson(early,s1,1,early),l2=lesson(late,s2,2,u.W);
 u.R.forEach(r=>{const c=shuf(r.c);l2.push({type:'mc',prompt:'🕵️ Devinette : trouve le bon mot',speak:r.q,choices:c,answer:c.indexOf(r.c[0])})});
 if(u.O){const odd=u.O.c.find(x=>x[0]==='*').slice(1),c=shuf(u.O.c.map(x=>x.replace('*','')));l2.push({type:'mc',prompt:'🎯 Trouve l’intrus',choices:c,answer:c.indexOf(odd),note:u.O.why})}
 // story questions
 const q=u.Q.map(x=>({type:'truefalse',statement:x.de,answer:x.ok,en:x.en}));
 const sp=[...new Set(u.L.map(l=>l.speaker))];const ut=u.L.filter(l=>words(l.de).length>=2&&u.L.filter(m=>m.de===l.de).length===1);
 if(sp.length>=2)shuf(ut).slice(0,2).forEach(l=>{const c=shuf(sp);q.push({type:'mc',prompt:'🎭 Qui dit ça dans l’histoire ?',speak:l.de,choices:c,answer:c.indexOf(l.speaker)})});
 shuf(ut.filter(l=>words(l.de).length>=3)).slice(0,2).forEach((l,i)=>{const s={...l,alt:[]};q.push(i?ex.build(s):ex.listen(s))});
 const last=ut[ut.length-1]||u.L[0];q.push(ex.toEn({...last,alt:[]}));
 u.out={section:'a1',id,title:u.t,description:u.d,guide:{sections:u.G.map((g,i)=>({...g,examples:(i?s2:s1).slice(0,2).map(s=>({de:s.de,en:s.en}))}))},vocab:u.W,sentences:u.S.map(s=>({de:s.de,en:hint(s),...(s.alt.length?{alt:s.alt}:{})})),
  lessons:[{id:id+'-l1',title:'Découverte 1',kind:'lesson',words:early.map(w=>w.de),tips:[0],exercises:l1},{id:id+'-l2',title:'Découverte 2',kind:'lesson',words:late.map(w=>w.de),tips:[1],exercises:l2},{id:id+'-st',title:u.T,kind:'story',story:{title:u.T,lines:u.L},exercises:q}]};
 knownW.push(...u.W);S_.push(...u.S)});
fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT);
const files={a1:[],a2:[],b1:[]};
const dump=(f,us)=>fs.writeFileSync(OUT+f,'(window.COURSE_UNITS = window.COURSE_UNITS || []).push(\n'+us.map(u=>JSON.stringify(u,null,1)).join(',\n')+'\n);\n');
for(let i=0;i<units.length;i+=7){const f='a1-'+(i/7+1)+'.js';dump(f,units.slice(i,i+7).map(u=>u.out));files.a1.push(f)}
// A2 and B1: every old unit becomes three small ones
const gerText=ex=>' '+lc([ex.audio,ex.statement,ex.speak,ex.type==='build'||ex.type==='type'?(ex.from==='de'?ex.text:ex.answer):'',ex.type==='order'?ex.answer:'',ex.type==='fill'?ex.text.replace(/_+/,ex.choices[ex.answer]):'',ex.type==='match'?ex.pairs.map(p=>p[0]).join(' '):'',ex.type==='pick'?ex.choices[ex.answer].label:''].join(' '))+' ';
for(const s of['a2','b1'])for(let i=1;i<=12;i++){const f=s+'-u'+String(i).padStart(2,'0')+'.js',o=load(OLD+f)[0];const ls=o.lessons.filter(l=>l.kind==='lesson'),rest=o.lessons.filter(l=>l.kind!=='lesson');
 const cap=Math.ceil(o.vocab.length/3),grp=ls.map(()=>[]);let left=o.vocab.slice();
 ls.forEach((l,k)=>{const t=l.exercises.map(gerText).join(' ');left=left.filter(w=>{const st=lc(stem(w));if(grp[k].length<cap&&t.includes(' '+st)){grp[k].push(w);return false}return true})});
 left.forEach(w=>grp.slice().sort((a,b)=>a.length-b.length)[0].push(w));
 const n=o.guide.sections.length;
 dump(f,ls.map((l,k)=>{const sent=[],seen=new Set();const from=k===2?[l,...rest.filter(r=>r.kind==='review')]:[l];
  from.flatMap(x=>x.exercises).forEach(e=>{let de,en;if(e.type==='build'||e.type==='type'){de=e.from==='de'?e.text:e.answer;en=e.from==='de'?e.answer:e.text}else if(e.type==='listen'||e.type==='order'){de=e.audio||e.answer;en=e.en}else if(e.type==='fill'){de=e.text.replace(/_+/,e.choices[e.answer]);en=e.en}
   if(de&&en&&words(de).length>=3&&!/_/.test(de)&&!seen.has(lc(de))){seen.add(lc(de));sent.push({de,en,...(e.from!=='de'&&e.accept&&e.accept.length?{alt:e.accept}:{})})}});
  l.words=grp[k].map(w=>w.de);l.tips=k===0?[0]:k===1?[Math.min(1,n-1)]:o.guide.sections.map((_,i)=>i).slice(2);
  return{section:s,id:o.id+'-p'+(k+1),oldId:o.id,title:l.title,description:o.title+' ('+(k+1)+'/3)',guide:o.guide,vocab:grp[k],sentences:sent,lessons:k===2?[l,...rest]:[l]}}));files[s].push(f)}
const M=[["a1","A1 · Débutant","A1","#58cc02"],["a2","A2 · Élémentaire","A2","#1cb0f6"],["b1","B1 · Intermédiaire","B1","#ce82ff"]].map(([id,title,cefr,color])=>({id,title,cefr,color,files:files[id]}));
fs.writeFileSync(OUT+'index.js','window.COURSE_SECTIONS = '+JSON.stringify(M,null,1)+';\n');
const oldA1=new Set(Object.keys(V)),nw=new Set(units.flatMap(u=>u.W.map(w=>w.de)));console.log('A1 unités',units.length,'mots',nw.size,'| anciens non repris:',[...oldA1].filter(x=>!nw.has(x)).join(', '));
console.log(warn.length,'alertes\n'+warn.join('\n'));
