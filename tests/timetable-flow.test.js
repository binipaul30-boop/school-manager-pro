const H=require('./harness.js');const {T,db,PKRE}=H;let fail=0,n=0;const ok=(t,c,x='')=>{n++;if(!c){fail++;console.log('FAIL '+t+(x?' — '+x:''))}};
let id=0;const nid=p=>p+(++id);
const matches=(row,w)=>Object.entries(w||{}).every(([k,v])=>{if(k==='OR')return v.some(x=>matches(row,x));if(k==='AND')return v.every(x=>matches(row,x));if(v&&typeof v==='object'&&!(v instanceof Date)){if('in' in v)return v.in.includes(row[k]);if('notIn' in v)return !v.notIn.includes(row[k]);if('not' in v)return row[k]!==v.not;if('gt' in v)return row[k]>v.gt}return row[k]===v});
Object.assign(T,{lessons:[],slots:[],cs:[],rooms:[],settings:{},groupsEnr:[]});
const yr={id:'y',label:'2026-2027'};
T.cs.push({id:'cs-m6',classroomId:'c6a',subjectId:'math',teacherId:'t1',weeklyHours:2,classroom:{id:'c6a',name:'6e A',yearId:'y',roomId:'r1'},subject:{name:'Maths'},teacher:{lastName:'DIALLO',firstName:'Moussa'}},
 {id:'cs-f6',classroomId:'c6a',subjectId:'fr',teacherId:'t2',weeklyHours:2,classroom:{id:'c6a',name:'6e A',yearId:'y',roomId:'r1'},subject:{name:'Français'},teacher:{lastName:'KONÉ',firstName:'Awa'}},
 {id:'cs-m5',classroomId:'c5b',subjectId:'math',teacherId:'t1',weeklyHours:2,classroom:{id:'c5b',name:'5e B',yearId:'y',roomId:'r2'},subject:{name:'Maths'},teacher:{lastName:'DIALLO',firstName:'Moussa'}},
 {id:'cs-h5',classroomId:'c5b',subjectId:'hg',teacherId:'t3',weeklyHours:3,classroom:{id:'c5b',name:'5e B',yearId:'y',roomId:'r2'},subject:{name:'Histoire'},teacher:{lastName:'YAO',firstName:'Luc'}},
 {id:'cs-other',classroomId:'c5b',subjectId:'svt',teacherId:'t4',weeklyHours:1,classroom:{id:'c5b',name:'5e B',yearId:'y',roomId:'r2'},subject:{name:'SVT'},teacher:{lastName:'BAMBA',firstName:'Eve'}});
T.rooms.push({id:'r1',code:'S1',capacity:40,status:'AVAILABLE',type:'CLASSROOM'},{id:'r2',code:'S2',capacity:40,status:'WORKS',type:'CLASSROOM'},{id:'r3',code:'S3',capacity:40,status:'AVAILABLE',type:'CLASSROOM'});
T.slots.push({id:'s1',position:1,label:'1re heure',startTime:'07:30',endTime:'08:25',kind:'COURSE'},{id:'s2',position:2,label:'2e heure',startTime:'08:25',endTime:'09:20',kind:'COURSE'},{id:'brk',position:3,label:'Récréation',startTime:'09:20',endTime:'09:35',kind:'BREAK'},{id:'s3',position:4,label:'3e heure',startTime:'09:35',endTime:'10:30',kind:'COURSE'});
let race=false;
const join=(l)=>({...l,classSubject:{...T.cs.find(c=>c.id===l.classSubjectId)}});
const unique=(l)=>{for(const o of T.lessons){if(o.yearId!==l.yearId||o.day!==l.day||o.slotId!==l.slotId||o===l)continue;if(o.classroomId===l.classroomId||(l.teacherId&&o.teacherId===l.teacherId)||(l.roomId&&o.roomId===l.roomId))throw new PKRE('unique',{code:'P2002'})}};
db.academicYear={findFirst:async()=>yr};
db.classSubject={findUnique:async({where})=>T.cs.find(c=>c.id===where.id)??null,findMany:async({where})=>T.cs.filter(c=>c.classroom.yearId==='y'&&(!where.classroomId||c.classroomId===where.classroomId))};
db.timeSlot={findUnique:async({where})=>T.slots.find(s=>s.id===where.id)??null,findMany:async()=>[...T.slots].sort((a,b)=>a.position-b.position),create:async({data})=>{const s={id:nid('sl'),...data};T.slots.push(s);return s},update:async({where,data})=>Object.assign(T.slots.find(s=>s.id===where.id),data),delete:async({where})=>{T.slots=T.slots.filter(s=>s.id!==where.id)},count:async()=>T.slots.length,createMany:async({data})=>{data.forEach(d=>T.slots.push({id:nid('sl'),...d}))}};
const sortSlots=()=>{};const fm=db.timeSlot.findMany;db.timeSlot.findMany=async(a)=>{const r=await fm();return a?.orderBy?.startTime?r.sort((x,y)=>x.startTime<y.startTime?-1:1):r};
db.room={findUnique:async({where})=>T.rooms.find(r=>r.id===where.id)??null,findMany:async()=>T.rooms};
db.setting={findFirst:async({where})=>T.settings[where.key]?{value:T.settings[where.key]}:null,upsert:async({where,create})=>{T.settings[where.schoolId_key.key]=create.value}};
db.lesson={findMany:async({where,include})=>{if(race&&where.OR){race=false;return[]}return T.lessons.filter(l=>matches(l,where)).map(l=>include?join(l):l)},create:async({data})=>{const l={id:nid('L'),...data};unique(l);T.lessons.push(l);return l},createMany:async({data})=>{const staged=[];for(const d of data){const l={id:nid('L'),...d};unique(l);T.lessons.push(l);staged.push(l)}return{count:data.length}},delete:async({where})=>{T.lessons=T.lessons.filter(l=>l.id!==where.id)},deleteMany:async({where})=>{const b=T.lessons.length;T.lessons=T.lessons.filter(l=>!matches(l,where));return{count:b-T.lessons.length}},findUniqueOrThrow:async({where})=>T.lessons.find(l=>l.id===where.id),count:async({where})=>T.lessons.filter(l=>matches(l,where)).length,groupBy:async({where})=>{const m={};T.lessons.filter(l=>matches(l,where)).forEach(l=>m[l.day]=(m[l.day]||0)+1);return Object.entries(m).map(([day,c])=>({day:+day,_count:c}))}};
db.enrollment.groupBy=async()=>[{classroomId:'c6a',_count:30},{classroomId:'c5b',_count:30}];
const A=H.load(H.ROOT+'/src/app/(app)/emploi-du-temps/actions.ts');
const fd=o=>{const f=new FormData();for(const[k,v]of Object.entries(o)){if(Array.isArray(v))v.forEach(x=>f.append(k,x));else f.append(k,v)}return f};
const call=async(fn,o={})=>{try{await fn(fd(o));return{ok:true}}catch(e){const m=e.message;if(m.startsWith('REDIRECT:')){const u=m.slice(9);return u.includes('error=')?{err:decodeURIComponent(u.split('error=')[1].split('&')[0])}:{to:u}}return{crash:m}}};
const U=(role)=>({id:'u-'+role,role});const add=(o)=>({classroomId:'c6a',roomId:'',...o});
(async()=>{
H.setUser(U('CENSEUR'));
let r=await call(A.addLesson,add({classSubjectId:'cs-m6',day:1,slotId:'s1',roomId:'r1'}));ok('séance ajoutée (maths 6e A, lundi 1re heure, salle S1)',!r.err&&!r.crash&&T.lessons.length===1&&T.lessons[0].teacherId==='t1'&&T.lessons[0].classroomId==='c6a',JSON.stringify(r));
r=await call(A.addLesson,add({classSubjectId:'cs-f6',day:1,slotId:'s1'}));ok('classe déjà occupée : refus expliqué avec la matière en cause',/La classe 6e A a déjà cours à ce créneau \(Maths\)/.test(r.err),r.err);
r=await call(A.addLesson,{classroomId:'c5b',classSubjectId:'cs-m5',day:1,slotId:'s1',roomId:''});ok('enseignant déjà occupé : refus avec sa classe et sa matière',/DIALLO Moussa a déjà cours à ce créneau \(6e A, Maths\)/.test(r.err),r.err);
r=await call(A.addLesson,{classroomId:'c5b',classSubjectId:'cs-other',day:1,slotId:'s1',roomId:'r1'});ok('salle déjà occupée : refus avec la classe qui l’occupe',/salle S1 est déjà occupée à ce créneau \(6e A\)/.test(r.err),r.err);
r=await call(A.addLesson,{classroomId:'c5b',classSubjectId:'cs-h5',day:2,slotId:'s1',roomId:'r2'});ok('salle en travaux refusée',/indisponible/.test(r.err),r.err);
r=await call(A.addLesson,add({classSubjectId:'cs-f6',day:2,slotId:'brk'}));ok('pause refusée',/pause/.test(r.err),r.err);
r=await call(A.addLesson,add({classSubjectId:'cs-f6',day:6,slotId:'s1'}));ok('samedi refusé (jour non travaillé par défaut)',/jour de cours/.test(r.err),r.err);
r=await call(A.addLesson,add({classSubjectId:'cs-f6',day:9,slotId:'s1'}));ok('jour 9 refusé',!!r.err,r.err);
r=await call(A.addLesson,add({classSubjectId:'cs-m5',day:2,slotId:'s2'}));ok('matière d’une autre classe refusée',/n'appartient pas à cette classe/.test(r.err),r.err);
r=await call(A.addLesson,add({classSubjectId:'',day:2,slotId:'s2'}));ok('matière non choisie refusée',/Choisissez la matière/.test(r.err),r.err);
r=await call(A.addLesson,add({classSubjectId:'cs-m6',day:2,slotId:'s2',roomId:'r1'}));ok('2e séance de maths acceptée (2/2)',!r.err&&T.lessons.length===2);
r=await call(A.addLesson,add({classSubjectId:'cs-m6',day:3,slotId:'s2',roomId:'r1'}));ok('3e séance refusée : volume horaire atteint',/volume horaire/.test(r.err),r.err);
r=await call(A.addLesson,add({classSubjectId:'cs-f6',day:1,slotId:'s2',roomId:'r1'}));ok('2e séance de français acceptée (lundi 2e heure, salle libre)',!r.err&&T.lessons.length===3,r.err);
const before=T.lessons.length;race=true;r=await call(A.addLesson,add({classSubjectId:'cs-f6',day:2,slotId:'s2',roomId:'r1'}));
ok('course entre deux saisies (lecture périmée) : la base refuse, message clair, rien d’écrit en double',T.lessons.length===before&&/Un autre utilisateur vient de réserver/.test(r.err),String(r.err)+' / '+(T.lessons.length-before));
for(const role of ['TEACHER','SECRETARY','PARENT','DIRECTOR']){H.setUser(U(role));r=await call(A.addLesson,add({classSubjectId:'cs-f6',day:3,slotId:'s3'}));ok(role+' ne peut pas modifier l’emploi du temps',/refusé/.test(r.crash),r.crash)}
H.setUser(U('DIRECTOR'));const L0=T.lessons[0].id;r=await call(A.removeLesson,{id:L0});ok('chef d’établissement : consultation seule (suppression refusée)',/refusé/.test(r.crash));
H.setUser(U('CENSEUR'));const cnt=T.lessons.length;r=await call(A.removeLesson,{id:L0});ok('censeur supprime une séance',T.lessons.length===cnt-1);
// jours
r=await call(A.saveDays,{days:[]});ok('aucun jour : refusé',/au moins un jour/.test(r.err));
r=await call(A.saveDays,{days:['2','3','4','5']});ok('retirer lundi alors que des séances existent le lundi : refusé',T.lessons.some(l=>l.day===1)?/lundi/.test(r.err):true,r.err);
r=await call(A.saveDays,{days:['1','2','3','4','5','6']});ok('ajout du samedi accepté et enregistré',T.settings['schedule.days']==='1,2,3,4,5,6');
r=await call(A.addLesson,add({classSubjectId:'cs-f6',day:6,slotId:'s3',roomId:'r1'}));ok('samedi accepté une fois configuré',!r.err,r.err);
// créneaux
r=await call(A.addSlot,{label:'X',startTime:'08:00',endTime:'08:30',kind:'COURSE'});ok('créneau chevauchant refusé',/chevauche/.test(r.err),r.err);
r=await call(A.addSlot,{label:'X',startTime:'11:00',endTime:'10:00',kind:'COURSE'});ok('fin avant début refusée',/doit suivre/.test(r.err),r.err);
r=await call(A.addSlot,{label:'X',startTime:'25:00',endTime:'26:00',kind:'COURSE'});ok('heure invalide refusée',!!r.err);
r=await call(A.addSlot,{label:'Étude',startTime:'10:30',endTime:'11:25',kind:'COURSE'});ok('créneau valide ajouté, numérotation dans l’ordre horaire',!r.err&&[...T.slots].sort((a,b)=>a.position-b.position).map(s=>s.startTime).join()==='07:30,08:25,09:20,09:35,10:30',[...T.slots].sort((a,b)=>a.position-b.position).map(s=>s.startTime+':'+s.position).join());
ok('positions uniques et consécutives 1..5',[...T.slots].map(s=>s.position).sort().join()==='1,2,3,4,5');
const used=T.lessons[0].slotId;r=await call(A.deleteSlot,{id:used});ok('créneau utilisé par des séances : suppression refusée',/utilisent ce créneau/.test(r.err),r.err);
const free=T.slots.find(s=>s.label==='Étude').id;r=await call(A.deleteSlot,{id:free});ok('créneau libre supprimé, positions recalculées',T.slots.length===4&&[...T.slots].map(s=>s.position).sort().join()==='1,2,3,4');
r=await call(A.createDefaultSlots);ok('créneaux par défaut refusés quand il en existe',/existent déjà/.test(r.err));
// génération
T.lessons.length=0;const SD=H.load(H.ROOT+'/src/lib/scheduleData.ts');const gen=await SD.loadGenerationInput('all');ok('loadGenerationInput n’est plus exposée comme action serveur',typeof A.loadGenerationInput==='undefined');
ok('simulation : 9 périodes à placer (2+2+2+3), rien de forcé',gen.gen.placements.length+gen.gen.unplaced.reduce((a,u)=>a+u.missing,0)===10,`${gen.gen.placements.length} placées`);
r=await call(A.applyGeneration,{scope:'all'});ok('application : séances créées sans conflit',/ok=\d+/.test(r.to)&&T.lessons.length===gen.gen.placements.length,JSON.stringify(r));
const T2=require('typescript');const tt={exports:{}};new Function('module','exports',T2.transpileModule(require('fs').readFileSync(H.ROOT+'/src/lib/timetable.ts','utf8'),{compilerOptions:{module:T2.ModuleKind.CommonJS}}).outputText)(tt,tt.exports);
ok('après génération : aucun conflit détecté sur l’ensemble',tt.exports.findConflicts(T.lessons).length===0);
const vols=tt.exports.volumeReport(T.cs,T.lessons);ok('volumes respectés pour chaque matière',vols.every(v=>v.status==='OK')||gen.gen.unplaced.length>0,JSON.stringify(vols.map(v=>v.status)));
r=await call(A.applyGeneration,{scope:'all'});ok('2e application : rien à placer',/Rien à placer/.test(r.err),r.err);
H.setUser(U('TEACHER'));r=await call(A.applyGeneration,{scope:'all'});ok('enseignant ne peut pas générer',/refusé/.test(r.crash));
H.setUser(U('CENSEUR'));const k=T.lessons.filter(l=>l.classroomId==='c6a').length;r=await call(A.clearClass,{classroomId:'c6a'});ok('vider une classe : ses séances seulement',T.lessons.filter(l=>l.classroomId==='c6a').length===0&&T.lessons.length>0&&H.AUDIT.some(a=>a.action==='LESSON_CLEAR'&&a.after.removed===k));
const aud=H.AUDIT.map(a=>a.action);ok('audit : ajout, suppression, jours, créneaux, génération',['LESSON_ADD','LESSON_REMOVE','SCHEDULE_DAYS','SLOT_ADD','SLOT_DELETE','SCHEDULE_GENERATE'].every(a=>aud.includes(a)),[...new Set(aud)].join());
console.log(fail?fail+' ÉCHEC(S) sur '+n:'Tous les tests passent ('+n+' vérifications)');
})().catch(e=>console.log('CRASH',e.stack));
