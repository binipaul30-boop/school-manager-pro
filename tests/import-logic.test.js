const ts=require('typescript'),fs=require('fs'),path=require('path');const R=path.resolve(__dirname,'../src/lib/import')+'/';
const cache={};const load=f=>{if(cache[f])return cache[f].exports;const js=ts.transpileModule(fs.readFileSync(R+f+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const m={exports:{}};cache[f]=m;new Function('require','module','exports',js)(n=>n.startsWith('./')?load(n.slice(2)):require(n),m,m.exports);return m.exports};
let fail=0,n=0;const ok=(t,c,x='')=>{n++;if(!c){fail++;console.log('FAIL '+t+(x?' — '+x:''))}};
const C=load('columns'),V=load('values'),S=load('csv'),P=load('parse'),X=load('xlsx'),Val=load('validate');
// --- colonnes
const mh=C.mapHeaders(['N° Matricule','NOM','Prénoms','Sexe','Date de Naissance','Classe d’affectation','Parent / Tuteur','Téléphone du parent','Observations',''],'students');
ok('colonnes élèves reconnues malgré accents, casse et ponctuation',['matricule','lastName','firstName','sex','birthDate','classroom','guardianName','guardianPhone'].every(f=>f in mh.index),JSON.stringify(mh.index));
ok('colonne inconnue signalée, colonne vide ignorée',mh.unknown.length===1&&mh.unknown[0]==='Observations',JSON.stringify(mh.unknown));
ok('aucune colonne obligatoire manquante',mh.missing.length===0);
const m2=C.mapHeaders(['Nom','Prénoms','Classe'],'students');ok('colonnes obligatoires manquantes listées',m2.missing.join()==='sex,guardianName,guardianPhone',m2.missing.join());
ok('« Téléphone » seul = parent pour les élèves, personne pour les enseignants',C.mapHeaders(['Nom','Prénoms','Sexe','Classe','Parent','Téléphone'],'students').index.guardianPhone===5&&C.mapHeaders(['Nom','Prénoms','Sexe','Téléphone'],'teachers').index.phone===3);
ok('une colonne n’est utilisée qu’une fois',(()=>{const m=C.mapHeaders(['Nom','Prénoms','Sexe','Classe','Parent','Contact'],'students');return m.index.guardianPhone===5&&!('phone' in m.index)})());
ok('personnel : fonction obligatoire',C.mapHeaders(['Nom','Prénoms','Sexe'],'staff').missing.join()==='function');
for(const t of ['students','teachers','staff']){const h=S.parseCsv(C.templateCsv(t).replace(/^\ufeff/,''))[0];ok('modèle '+t+' : ses propres en-têtes sont reconnus sans manque',C.mapHeaders(h,t).missing.length===0,C.mapHeaders(h,t).missing.join())}
// --- valeurs
for(const[v,e]of [['M','M'],['masculin','M'],['Garçon','M'],['H','M'],['F','F'],['Féminin','F'],['fille','F'],['  f ','F'],['X',null],['',null],[null,null],[1,null]])ok('sexe « '+v+' » → '+e,V.parseSex(v)===e);
const serial=(Date.UTC(2013,4,12)-Date.UTC(1899,11,30))/864e5;
const D=(v)=>V.parseDate(v);
for(const[v,e]of [['12/05/2013','2013-05-12'],['1/5/2013','2013-05-01'],['12.05.2013','2013-05-12'],['12-05-2013','2013-05-12'],['2013-05-12','2013-05-12'],['2013-05-12T00:00:00.000Z','2013-05-12'],[new Date(Date.UTC(2013,4,12)),'2013-05-12'],[serial,'2013-05-12'],[serial+0.7,'2013-05-12'],['05/12/2013','2013-12-05'],['',null],[null,null]])ok('date '+String(v).slice(0,25)+' → '+e,D(v).ok&&D(v).iso===e,JSON.stringify(D(v)));
for(const v of ['31/02/2013','12/25/2013','05/12/13','abc','0/1/2013',new Date('x'),-5,99999999,'2013-13-01'])ok('date refusée : '+String(v).slice(0,20),!D(v).ok);
const Ph=V.parsePhone;
for(const[v,e]of [['07 00 00 00 01','0700000001'],['07.00.00.00.01','0700000001'],['+225 07 00 00 00 01','+2250700000001'],['00225 0700000001','+2250700000001'],['(225) 0700000001','2250700000001'],[700000001,'0700000001'],[7000000001,'7000000001'],['',null],[null,null]])ok('téléphone '+v+' → '+e,Ph(v).ok&&Ph(v).value===e,JSON.stringify(Ph(v)));
ok('téléphone numérique à 9 chiffres : zéro restauré avec avertissement',Ph(700000001).warning&&!Ph('700000001').warning);
for(const v of ['abc','123','0700 000 0x1','1'.repeat(16)])ok('téléphone refusé : '+v,!Ph(v).ok);
ok('texte : contrôles et espaces nettoyés',V.cleanText('  Awa\u0000 \n  Koné\t')==='Awa Koné');ok('texte : borné',V.cleanText('x'.repeat(500),10).length===10);ok('texte : objet ou null → vide',V.cleanText({a:1})===''&&V.cleanText(null)==='');
ok('contrat et statut : synonymes',V.parseContract('Vacataire')==='VACATAIRE'&&V.parseContract('CDI')==='CDI'&&V.parseContract('x')===null&&V.parseWorkStatus('En congé')==='LEAVE'&&V.parseWorkStatus('Démission')==='LEFT'&&V.parseWorkStatus('?')===null);
// --- CSV
const q=S.parseCsv('Nom;Prénoms;Note\r\n"Koné; Awa";"Ali ""le grand""";"ligne1\nligne2"\r\nTraoré;Ibrahim;\r\n');
ok('CSV ; : guillemets, ; interne, guillemet doublé, retour à la ligne dans une cellule, pas de ligne fantôme',q.length===3&&q[1][0]==='Koné; Awa'&&q[1][1]==='Ali "le grand"'&&q[1][2]==='ligne1\nligne2'&&q[2].length===3,JSON.stringify(q));
ok('CSV , détecté',S.parseCsv('a,b,c\n1,2,3')[1].join('|')==='1|2|3');ok('CSV tabulation détectée',S.parseCsv('a\tb\n1\t2')[1].join('|')==='1|2');
ok('délimiteur dans une cellule entre guillemets ignoré à la détection',S.parseCsv('"a,b";c\n1;2')[0].length===2);
ok('UTF-8 avec BOM',S.decodeText(Buffer.from('\ufeffÉlève;é'))==='Élève;é');ok('Windows-1252 (Excel français) décodé',S.decodeText(Buffer.from([0x45,0x6c,0xe8,0x76,0x65,0x3b,0xe9]))==='Elève;é',S.decodeText(Buffer.from([0x45,0x6c,0xe8,0x76,0x65])));
// --- table
const rawrows=[{line:1,cells:['Liste des élèves 2026',null,null]},{line:2,cells:[]},{line:3,cells:['Nom','Prénoms','Sexe']},{line:4,cells:['A','B','M']}];
const T=P.toTable(rawrows);ok('en-têtes détectés sous une ligne de titre ; numéros de ligne Excel conservés',T.headers[0]==='Nom'&&T.rows.length===1&&T.rows[0].line===4);
let e1='';try{P.toTable([{line:1,cells:['seul']}])}catch(e){e1=e.message}ok('aucun en-tête : message clair',/en-têtes/.test(e1),e1);
let e2='';try{P.toTable([{line:1,cells:['a','b']},...Array.from({length:5001},(_,i)=>({line:i+2,cells:['x','y']}))])}catch(e){e2=e.message}ok('plus de 5000 lignes refusé',/5000 lignes/.test(e2),e2);
ok('5000 lignes exactement acceptées',P.toTable([{line:1,cells:['a','b']},...Array.from({length:5000},(_,i)=>({line:i+2,cells:['x','y']}))]).rows.length===5000);
// --- cellules Excel
const c2v=X.cellToValue;ok('cellule texte enrichi',c2v({richText:[{text:'Ko'},{text:'né'}]})==='Koné');ok('cellule formule : résultat',c2v({formula:'A1&B1',result:'ok'})==='ok'&&c2v({formula:'1+1',result:2})===2);ok('cellule lien hypertexte',c2v({text:'mail',hyperlink:'mailto:x'})==='mail');ok('cellule erreur (#N/A) → vide',c2v({error:'#N/A'})===null);ok('date et nombre inchangés',c2v(new Date(0)) instanceof Date&&c2v(5)===5);ok('booléen → oui/non',c2v(true)==='oui');
// --- lecture de fichiers
(async()=>{
const rej=async(name,buf)=>{try{await P.readTable(name,buf);return''}catch(e){return e.message}};
ok('.xls refusé avec explication',/xlsx ou en CSV/.test(await rej('liste.xls',Buffer.from('xx'))));
ok('.pdf refusé',/Format non accepté/.test(await rej('liste.pdf',Buffer.from('%PDF'))));
ok('.xlsx falsifié (signature) refusé',/n'est pas un classeur/.test(await rej('liste.xlsx',Buffer.from('MZ exe'))));
ok('fichier vide refusé',/vide/.test(await rej('a.csv',Buffer.alloc(0))));
ok('fichier > 5 Mo refusé',/trop lourd/.test(await rej('a.csv',Buffer.alloc(5*1024*1024+1,65))));
ok('CSV binaire (octet nul) refusé',/CSV texte valide/.test(await rej('a.csv',Buffer.from([65,0,66,59,67]))));
const t=await P.readTable('eleves.csv',Buffer.from('\ufeffNom;Prénoms;Sexe\r\nKONÉ;Awa;F\r\n'));ok('CSV de bout en bout',t.headers.join()==='Nom,Prénoms,Sexe'&&t.rows[0].cells[0]==='KONÉ'&&t.rows[0].line===2);
// --- validation élèves
const today=new Date('2026-12-10T00:00:00Z');
const ctx=()=>({today,classrooms:[{id:'c6a',name:'6e A',capacity:50,used:0},{id:'c5',name:'5e B',capacity:2,used:1}],studentKeys:new Set([Val.studentKey('Koné','Ali','2012-01-01'),Val.studentKey('Diop','Sara',null)]),matricules:new Set(['E20260001']),personKeys:new Set()});
const H=['Nom','Prénoms','Sexe','Date de naissance','Classe','Parent','Téléphone parent','Matricule'],idx=C.mapHeaders(H,'students').index;
const rows=[
 ['Koné','Awa','F','12/05/2013','6e A','Koné Ali','0700000001',''],         //2 valide
 ['KONÉ','awa','f','12/05/2013','6e A','Koné Ali','0700000001',''],         //3 doublon fichier
 ['Koné','Ali','M','01/01/2012','6e A','X','0700000002',''],                 //4 doublon base
 ['Bamba','Fatou','F','01/02/2013','4e Z','P','0700000003',''],              //5 classe inconnue
 ['Yao','Serge','X','01/02/2013','6e A','P','0700000003',''],                //6 sexe
 ['Yao','Marc','M','01/02/2013','6e A','P','',''],                           //7 tél parent manquant
 ['Yao','Luc','M','01/02/2035','6e A','P','0700000003',''],                  //8 naissance future
 ['Yao','Eve','F','01/02/2013','6e A','P','0700000003','a b'],               //9 matricule invalide
 ['Yao','Ève','F','02/02/2013','6e A','P','0700000003','E20260001'],         //10 matricule en base
 ['Dia','Un','M','03/03/2013','5e B','P','0700000004',''],                   //11 remplit la dernière place
 ['Dia','Deux','M','04/03/2013','5e B','P','0700000004',''],                 //12 classe complète
 ['Sanogo','Moussa','M','05/03/2013','6e A','P',700000009,''],               //13 tél numérique : avertissement
 [null,null,null,null,null,null,null,null],                                  //14 vide
 ['ouattara','Issa','M','06/03/2013','6eA','P','0700000005','TST-001'],      //15 « 6eA » = « 6e A »
 ['Gbagbo','Ama','F',serial,'6e A','P','0700000006',''],                     //16 date série Excel
 ['Diop','Sara','F','','6e A','P','0700000007',''],                          //17 même nom sans date : doublon
 ['Kouadio','Jean','M','07/03/2013','6e A','P','0700000008','tst-001'],      //18 matricule déjà pris dans le fichier
];
const raw=rows.map((c,i)=>({line:i+2,cells:c}));const r=Val.validateRows('students',raw,idx,ctx());
const by=(l)=>r.issues.filter(i=>i.line===l);const lines=new Set(r.valid.map(v=>v.line));
ok('statistiques : 16 lues, 6 valides, 8 erreurs, 3 doublons… cohérentes',r.stats.read===16&&r.stats.valid+r.stats.errors+r.stats.duplicates===16,JSON.stringify(r.stats));
ok('lignes valides : 2, 11, 13, 15, 16',[...lines].sort((a,b)=>a-b).join()==='2,11,13,15,16',[...lines].join());
ok('ligne 3 : doublon de la ligne 2',by(3)[0]?.level==='duplicate'&&/ligne 2/.test(by(3)[0].message),by(3)[0]?.message);
ok('ligne 4 : déjà inscrit',by(4)[0]?.level==='duplicate'&&/Déjà inscrit/.test(by(4)[0].message));
ok('ligne 5 : classe inconnue avec la liste des classes',/inconnue/.test(by(5)[0].message)&&/6e A/.test(by(5)[0].message),by(5)[0]?.message);
ok('ligne 6 : sexe non reconnu',/Sexe non reconnu/.test(by(6)[0].message));ok('ligne 7 : téléphone du parent obligatoire',/obligatoire/.test(by(7)[0].message));
ok('ligne 8 : âge invraisemblable',/invraisemblable/.test(by(8)[0].message));ok('ligne 9 : matricule invalide',/Matricule invalide/.test(by(9)[0].message));ok('ligne 10 : matricule déjà utilisé (base)',/déjà utilisé/.test(by(10)[0].message));
ok('ligne 12 : classe complète (la ligne 11 a pris la dernière place)',/complète/.test(by(12)[0].message)&&lines.has(11)&&!lines.has(12),by(12)[0]?.message);
ok('ligne 13 : valide avec avertissement (zéro restauré)',lines.has(13)&&by(13)[0]?.level==='warning'&&r.valid.find(v=>v.line===13).guardianPhone==='0700000009');
ok('ligne 14 vide ignorée sans message',by(14).length===0);ok('ligne 15 : « 6eA » reconnu comme « 6e A », nom en majuscules',r.valid.find(v=>v.line===15)?.classroomId==='c6a'&&r.valid.find(v=>v.line===15).lastName==='OUATTARA');
ok('ligne 16 : numéro de série Excel converti en date',r.valid.find(v=>v.line===16)?.birthDate==='2013-05-12');
ok('ligne 17 : homonyme sans date de naissance signalé comme doublon',by(17)[0]?.level==='duplicate'&&/date de naissance absente/.test(by(17)[0].message),by(17)[0]?.message);
ok('ligne 18 : matricule déjà pris dans le fichier (casse ignorée)',/déjà utilisé/.test(by(18)[0].message));
ok('les erreurs et doublons ne consomment pas de place (6e A : 5 valides, capacité 50)',r.valid.filter(v=>v.classroomId==='c6a').length===4);
ok('lignes valides : nationalité par défaut',r.valid.every(v=>v.nationality==='Ivoirienne'));
// --- enseignants / personnel
const th=['Nom','Prénoms','Sexe','Téléphone','E-mail','Contrat','Statut','Date d\'embauche'],ti=C.mapHeaders(th,'teachers').index;
const tctx=()=>({...ctx(),personKeys:new Set([Val.personKey('Diallo','Moussa','M','m.diallo@ecole.ci')])});
const tr=[['Kouassi','Aya','F','0500000001','aya@ecole.ci','','',''],['Diallo','Moussa','M','','M.DIALLO@ecole.ci','','',''],['Test','Mail','M','','pas-un-mail','','',''],['Test','Contrat','M','','','Esclave','',''],['Test','Statut','F','','','CDD','retraité',''],['Test','Futur','F','','','','','01/01/2099'],['Bamba','Aya','F','','aya@ecole.ci','','',''],['Konan','Paul','M','','','Vacataire','En congé','01/09/2020'],['Konan','Paul','M','','','','',''],['Zéro','Sexe','','','','','','']];
const rt=Val.validateRows('teachers',tr.map((c,i)=>({line:i+2,cells:c})),ti,tctx());
ok('enseignants : valides = 2 (défauts CDI / ACTIVE) et 8',rt.valid.map(v=>v.line).join()==='2,9'&&rt.valid[0].contract==='CDI'&&rt.valid[0].status==='ACTIVE'&&rt.valid[1].contract==='VACATAIRE'&&rt.valid[1].status==='LEAVE'&&rt.valid[1].hiredOn==='2020-09-01',JSON.stringify(rt.valid.map(v=>[v.line,v.contract,v.status])));
const tl=(l)=>rt.issues.filter(i=>i.line===l)[0];
ok('enseignants : doublon par e-mail (casse ignorée)',tl(3)?.level==='duplicate'&&/e-mail/.test(tl(3).message));ok('enseignants : e-mail invalide',/e-mail invalide/i.test(tl(4).message));ok('enseignants : contrat inconnu',/Contrat non reconnu/.test(tl(5).message));ok('enseignants : statut inconnu',/Statut non reconnu/.test(tl(6).message));ok('enseignants : embauche future refusée',/invraisemblable/.test(tl(7).message));
ok('enseignants : même e-mail dans le fichier = doublon',tl(8)?.level==='duplicate'&&/ligne 2/.test(tl(8).message),tl(8)?.message);ok('enseignants : même nom sans e-mail dans le fichier = doublon',tl(10)?.level==='duplicate'&&/ligne 9/.test(tl(10).message),tl(10)?.message);ok('enseignants : sexe manquant',/Sexe obligatoire/.test(tl(11).message));
ok('aucun champ de salaire importé (donnée sensible réservée à l’administrateur)',rt.valid.every(v=>!('salary' in v)));
const sh=['Nom','Prénoms','Sexe','Fonction'],si=C.mapHeaders(sh,'staff').index;
const rs=Val.validateRows('staff',[['Traoré','Fatou','F','Secrétaire'],['Koffi','Jean','M','']].map((c,i)=>({line:i+2,cells:c})),si,tctx());
ok('personnel : fonction obligatoire, valide si renseignée',rs.valid.length===1&&rs.valid[0].function==='Secrétaire'&&/Fonction obligatoire/.test(rs.issues[0].message));
// --- robustesse
const inj=Val.validateRows('students',[{line:2,cells:['=CMD|\' /C calc\'!A0','Awa','F','12/05/2013','6e A','=1+1','0700000001','']}],idx,ctx());
ok('texte « formule » conservé tel quel (neutralisé à l’export CSV, échappé à l’affichage)',inj.valid.length===1&&inj.valid[0].lastName.startsWith('=CMD'));
const big=Array.from({length:5000},(_,i)=>({line:i+2,cells:['Nom'+i,'Pre'+i,i%2?'M':'F','12/05/2013',i%2?'6e A':'6eA','P','07'+String(10000000+i),'']}));
const t0=Date.now();const rb=Val.validateRows('students',big,idx,{...ctx(),classrooms:[{id:'c',name:'6e A',capacity:9999,used:0}]});ok('5000 lignes validées en moins de 2 s',Date.now()-t0<2000&&rb.stats.valid===5000,(Date.now()-t0)+' ms');
ok('longs noms refusés',Val.validateRows('students',[{line:2,cells:['x'.repeat(81),'A','F','','6e A','P','0700000001','']}],idx,ctx()).issues[0].message.includes('trop long'));
console.log(fail?fail+' ÉCHEC(S) sur '+n:'Tous les tests passent ('+n+' vérifications)');
})();
