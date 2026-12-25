const ts=require('typescript'),fs=require('fs'),path=require('path');
const js=ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../src/lib/timetable.ts'),'utf8'),{reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
const m={exports:{}};new Function('module','exports',js.outputText)(m,m.exports);const T=m.exports;
let fail=0,n=0;const ok=(t,c,x='')=>{n++;if(!c){fail++;console.log('FAIL '+t+(x?' — '+x:''))}};
ok('syntaxe TypeScript sans diagnostic',js.diagnostics.length===0);
const L=(o)=>({classroomId:'c1',teacherId:'t1',roomId:'r1',classSubjectId:'cs1',day:1,slotId:'s1',...o});
// ---- conflits
ok('aucun conflit sur des séances distinctes',T.findConflicts([L(),L({day:2}),L({slotId:'s2'})]).length===0);
let c=T.findConflicts([L({id:'a'}),L({id:'b',classSubjectId:'cs2',teacherId:'t2',roomId:'r2'})]);ok('même classe, même créneau : conflit de classe',c.length===1&&c[0].kind==='class'&&c[0].lessons.length===2);
c=T.findConflicts([L({id:'a'}),L({id:'b',classroomId:'c2',classSubjectId:'cs2',roomId:'r2'})]);ok('même enseignant dans 2 classes : conflit d’enseignant',c.length===1&&c[0].kind==='teacher'&&c[0].ref==='t1');
c=T.findConflicts([L({id:'a'}),L({id:'b',classroomId:'c2',classSubjectId:'cs2',teacherId:'t2'})]);ok('même salle pour 2 classes : conflit de salle',c.length===1&&c[0].kind==='room'&&c[0].ref==='r1');
c=T.findConflicts([L({id:'a'}),L({id:'b'})]);ok('un double cours complet cumule 3 conflits (classe, enseignant, salle)',c.length===3&&['class','teacher','room'].every(k=>c.some(x=>x.kind===k)));
ok('séances sans enseignant ni salle ne créent pas de faux conflit',T.findConflicts([L({id:'a',teacherId:null,roomId:null}),L({id:'b',classroomId:'c2',teacherId:null,roomId:null})]).length===0);
ok('triple réservation : un seul conflit regroupant 3 séances',T.findConflicts([L({id:'a'}),L({id:'b'}),L({id:'c'})]).filter(x=>x.kind==='class')[0].lessons.length===3);
// ---- volumes
const css=[{id:'cs1',classroomId:'c1',teacherId:'t1',weeklyHours:3},{id:'cs2',classroomId:'c1',teacherId:'t2',weeklyHours:2},{id:'cs3',classroomId:'c1',teacherId:null,weeklyHours:1}];
const ls=[L({slotId:'a'}),L({slotId:'b'}),L({slotId:'c'}),L({classSubjectId:'cs2',slotId:'a'}),L({classSubjectId:'cs3',slotId:'a'}),L({classSubjectId:'cs3',slotId:'b'})];
const v=T.volumeReport(css,ls);ok('volume : OK (3/3), manquant (1/2), dépassement (2/1)',v[0].status==='OK'&&v[1].status==='MISSING'&&v[1].delta===-1&&v[2].status==='EXCESS'&&v[2].delta===1,JSON.stringify(v.map(x=>x.status)));
ok('matière sans aucune séance : manquante',T.volumeReport([{id:'x',classroomId:'c',teacherId:null,weeklyHours:2}],[])[0].planned===0);
// ---- placement
const cs1=css[0],base={cs:cs1,slotKind:'COURSE',dayAllowed:true,roomStatus:'AVAILABLE'};
ok('placement libre accepté',T.canPlace(L({slotId:'z'}),[],base).length===0);
ok('refus : pause',T.canPlace(L(),[],{...base,slotKind:'BREAK'}).map(x=>x.code).join()==='PAUSE');
ok('refus : jour non travaillé',T.canPlace(L(),[],{...base,dayAllowed:false})[0].code==='DAY');
const ex=[L({id:'e1',classSubjectId:'csX',classroomId:'c1',teacherId:'t9',roomId:'r9'})];
ok('refus : classe déjà occupée (avec la séance fautive)',(()=>{const r=T.canPlace(L(),ex,{...base,cs:{...cs1,weeklyHours:9}});return r.length===1&&r[0].code==='CLASS_BUSY'&&r[0].with.id==='e1'})());
ok('refus : enseignant déjà occupé ailleurs',T.canPlace(L({classroomId:'c2'}),[L({id:'e2',classroomId:'c9',classSubjectId:'csX',roomId:'r9'})],{...base,cs:{...cs1,weeklyHours:9}})[0].code==='TEACHER_BUSY');
ok('refus : salle déjà occupée',T.canPlace(L({classroomId:'c2',teacherId:'t5'}),[L({id:'e3',classroomId:'c9',teacherId:'t9',classSubjectId:'csX'})],{...base,cs:{...cs1,weeklyHours:9}})[0].code==='ROOM_BUSY');
ok('refus : salle en travaux ou hors service',T.canPlace(L({slotId:'z'}),[],{...base,roomStatus:'WORKS'})[0].code==='ROOM_UNAVAILABLE'&&T.canPlace(L({slotId:'z'}),[],{...base,roomStatus:'OUT_OF_ORDER'})[0].code==='ROOM_UNAVAILABLE');
ok('refus : dépassement du volume horaire (3 déjà planifiées sur 3)',T.canPlace(L({slotId:'z'}),[L({id:'1',slotId:'a'}),L({id:'2',slotId:'b'}),L({id:'3',slotId:'c'})],base)[0].code==='VOLUME');
ok('toutes les raisons sont listées (pause + classe + enseignant + salle)',T.canPlace(L(),[L({id:'q',classSubjectId:'other'})],{...base,slotKind:'BREAK'}).map(x=>x.code).sort().join()==='CLASS_BUSY,PAUSE,ROOM_BUSY,TEACHER_BUSY');
ok('modifier une séance existante : elle ne se bloque pas elle-même',T.canPlace(L({id:'self'}),[L({id:'self'})],{...base}).length===0);
ok('séance sans salle ni enseignant : seuls la classe et le créneau comptent',T.canPlace(L({teacherId:null,roomId:null,slotId:'z'}),[L({id:'o',classroomId:'c2',teacherId:null,roomId:null,slotId:'z'})],base).length===0);
// ---- génération
const slots=[1,2,3,4,5,6].map(i=>({id:'s'+i,position:i,kind:'COURSE'})).concat([{id:'brk',position:3.5,kind:'BREAK'}]);
const days=[1,2,3,4,5];
const mk=(ncls,subs)=>{const out=[];for(let c=1;c<=ncls;c++)subs.forEach(([sid,t,h],k)=>out.push({id:`cs-${c}-${sid}`,classroomId:'c'+c,teacherId:t?`${t}`:null,weeklyHours:h,classroomRoomId:'r'+c,enrolled:30}));return out};
const rooms=Array.from({length:6},(_,i)=>({id:'r'+(i+1),capacity:35,status:'AVAILABLE',isClassroom:true}));
const subs=[['math','tm',5],['fr','tf',5],['en','te',3],['hg','th',3],['svt','ts',2],['eps','tp',2],['pc','tc',3]];
const inst={classSubjects:mk(4,subs),slots,days,rooms,existing:[]};const t0=Date.now();const g=T.generate(inst);
ok('génération : tout est placé (4 classes × 23 périodes = 92) en moins d’une seconde',g.placements.length===92&&g.unplaced.length===0&&Date.now()-t0<1000,`${g.placements.length} placées, ${g.unplaced.length} non placées, ${Date.now()-t0} ms`);
ok('génération : AUCUN conflit de classe, d’enseignant ou de salle',T.findConflicts(g.placements).length===0);
ok('génération : volumes exacts pour chaque matière',T.volumeReport(inst.classSubjects,g.placements).every(x=>x.status==='OK'));
ok('génération : aucune séance sur la pause ni hors des jours',g.placements.every(l=>l.slotId!=='brk'&&days.includes(l.day)));
const sameDay=g.placements.reduce((a,l)=>{const k=l.classSubjectId+'|'+l.day;a[k]=(a[k]||0)+1;return a},{});ok('génération : jamais plus de 2 séances d’une même matière le même jour',Math.max(...Object.values(sameDay))<=2,String(Math.max(...Object.values(sameDay))));
ok('génération : séances de maths (5 h) réparties sur les 5 jours',new Set(g.placements.filter(l=>l.classSubjectId==='cs-1-math').map(l=>l.day)).size===5);
ok('génération : chaque classe utilise sa propre salle',g.placements.every(l=>l.roomId==='r'+l.classroomId.slice(1)));
ok('génération déterministe : deux exécutions identiques',JSON.stringify(T.generate(inst).placements)===JSON.stringify(g.placements));
// existant conservé
const keep=[{id:'k1',classroomId:'c1',teacherId:'tm',roomId:'r1',classSubjectId:'cs-1-math',day:1,slotId:'s1'}];
const g2=T.generate({...inst,existing:keep});ok('génération avec existant : n’ajoute que le manquant (92 − 1) sans conflit',g2.placements.length===91&&T.findConflicts([...keep,...g2.placements]).length===0);
ok('génération avec existant : jamais de placement sur un créneau déjà pris',!g2.placements.some(l=>l.classroomId==='c1'&&l.day===1&&l.slotId==='s1')&&!g2.placements.some(l=>l.teacherId==='tm'&&l.day===1&&l.slotId==='s1'));
// infaisable : 1 enseignant pour 6 classes × 6 h = 36 périodes > 30 créneaux
const heavy={classSubjects:mk(6,[['math','tm',6]]),slots,days,rooms,existing:[]};const g3=T.generate(heavy);
ok('instance infaisable : 30 périodes placées, 6 non placées, rapportées (jamais forcées)',g3.placements.length===30&&g3.unplaced.reduce((a,u)=>a+u.missing,0)===6&&T.findConflicts(g3.placements).length===0,`${g3.placements.length} / ${g3.unplaced.reduce((a,u)=>a+u.missing,0)}`);
// salle : pas assez de salles → séances sans salle plutôt que conflit
const g4=T.generate({classSubjects:mk(3,[['math','t'+Math.random(),2]]).map((c,i)=>({...c,teacherId:'t'+i,classroomRoomId:null})),slots:slots.slice(0,2),days:[1],rooms:[{id:'r1',capacity:35,status:'AVAILABLE',isClassroom:true}],existing:[]});
ok('manque de salles : séances placées sans salle (comptées), aucun conflit de salle',g4.withoutRoom>0&&T.findConflicts(g4.placements).length===0,`sans salle: ${g4.withoutRoom}`);
const g5=T.generate({classSubjects:mk(1,[['math','t1',2]]),slots:slots.slice(0,2),days:[1],rooms:[{id:'r1',capacity:35,status:'WORKS',isClassroom:true}],existing:[]});ok('salle en travaux jamais attribuée',g5.placements.every(l=>l.roomId===null));
const g6=T.generate({classSubjects:[{id:'x',classroomId:'c1',teacherId:null,weeklyHours:2,classroomRoomId:null,enrolled:10}],slots,days,rooms:[],existing:[]});ok('matière sans enseignant ni salle : placée quand même',g6.placements.length===2&&g6.placements.every(l=>l.teacherId===null));
const big={classSubjects:mk(20,subs.concat([['arts','ta',1],['info','ti',2]])),slots,days:[1,2,3,4,5,6],rooms:Array.from({length:20},(_,i)=>({id:'r'+(i+1),capacity:40,status:'AVAILABLE',isClassroom:true})),existing:[]};
const tb=Date.now();const gb=T.generate(big);ok('grand établissement (20 classes, 26 périodes chacune) : sans conflit en moins de 3 s',T.findConflicts(gb.placements).length===0&&Date.now()-tb<3000,`${gb.placements.length} placées, ${gb.unplaced.length} non placées, ${Date.now()-tb} ms`);
console.log(fail?fail+' ÉCHEC(S) sur '+n:'Tous les tests passent ('+n+' vérifications)');
