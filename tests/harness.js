const ts=require('typescript'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');
// ---------- base en mémoire ----------
const T={charge:[],discount:[],payment:[],installment:[],cashClosure:[],expense:[],invoice:[],sequence:{},enrollment:[]};let id=0;const nid=p=>p+(++id);
const matchDate=(d,w)=>!w||((w.gte===undefined||d>=w.gte)&&(w.lt===undefined||d<w.lt));
const db={
 enrollment:{findUniqueOrThrow:async({where,include})=>{const e=T.enrollment.find(x=>x.id===where.id);if(!e)throw new Error('not found');return {...e,year:include?.year?{label:'2026-2027'}:undefined}}},
 charge:{findMany:async({where})=>T.charge.filter(c=>c.enrollmentId===where.enrollmentId)},
 discount:{findMany:async({where})=>T.discount.filter(c=>c.enrollmentId===where.enrollmentId),create:async({data})=>{const r={id:nid('d'),createdAt:new Date(),voidedAt:null,...data};T.discount.push(r);return r},findUniqueOrThrow:async({where})=>T.discount.find(x=>x.id===where.id),update:async({where,data})=>Object.assign(T.discount.find(x=>x.id===where.id),data)},
 payment:{findMany:async({where})=>T.payment.filter(p=>(where.enrollmentId?p.enrollmentId===where.enrollmentId:true)&&(where.voidedAt===null?!p.voidedAt:true)&&matchDate(p.paidAt,where.paidAt)),create:async({data})=>{const r={id:nid('p'),voidedAt:null,...data};T.payment.push(r);return r},findUniqueOrThrow:async({where})=>T.payment.find(x=>x.id===where.id),update:async({where,data})=>Object.assign(T.payment.find(x=>x.id===where.id),data)},
 installment:{findMany:async({where})=>T.installment.filter(i=>i.enrollmentId===where.enrollmentId).sort((a,b)=>a.dueOn-b.dueOn),deleteMany:async({where})=>{T.installment=T.installment.filter(i=>i.enrollmentId!==where.enrollmentId)},createMany:async({data})=>{data.forEach(d=>T.installment.push({id:nid('i'),...d}))}},
 cashClosure:{findFirst:async()=>[...T.cashClosure].sort((a,b)=>b.date-a.date)[0]??null,create:async({data})=>{const r={id:nid('c'),...data};T.cashClosure.push(r);return r}},
 expense:{findMany:async({where})=>T.expense.filter(e=>(where.voidedAt===null?!e.voidedAt:true)&&matchDate(e.spentOn,where.spentOn)),create:async({data})=>{const r={id:nid('x'),voidedAt:null,...data};T.expense.push(r);return r},findUniqueOrThrow:async({where})=>T.expense.find(x=>x.id===where.id),update:async({where,data})=>Object.assign(T.expense.find(x=>x.id===where.id),data)},
 invoice:{create:async({data})=>{const r={id:nid('f'),...data};T.invoice.push(r);return r}},
 sequence:{upsert:async({where,create,update})=>{const k=where.schoolId_key.key;T.sequence[k]=(T.sequence[k]??0)+1;return{key:k,value:T.sequence[k]}}},
 $transaction:async f=>f(db),
};
let CUR=null;const AUDIT=[];
const perms=null;
// ---------- chargeur de modules ----------
const PKRE=class extends Error{constructor(m,o){super(m);Object.assign(this,o||{})}};
const cache={};
function load(file){if(cache[file])return cache[file].exports;const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const m={exports:{}};cache[file]=m;new Function('require','module','exports',js)(req(path.dirname(file)),m,m.exports);return m.exports}
const req=dir=>name=>{
 if(name==='server-only')return {};
 if(name==='@/lib/tenant'||name==='./tenant')return {currentSchoolId:async()=>'ecole-test'};
 if(name==='next/navigation')return {redirect:u=>{throw new Error('REDIRECT:'+u)}};
 if(name==='@prisma/client')return {Prisma:{PrismaClientKnownRequestError:PKRE}};
 if(name==='@/lib/db'||name==='./db')return {db};
 if(name==='@/lib/auth'||name==='./auth')return {requireFeature:async()=>{},audit:async a=>{AUDIT.push(a)},enrollmentScope:()=>({}),authorize:async(res,action)=>{const P=load(ROOT+'/src/lib/permissions.ts');if(!P.can(CUR.role,res,action))throw new Error('Accès refusé');return CUR}};
 if(name.startsWith('@/'))return load(ROOT+'/src/'+name.slice(2)+'.ts');
 if(name.startsWith('./'))return load(path.join(dir,name.slice(2))+'.ts');
 return require(name)};
module.exports={PKRE,T,db,load,setUser:u=>{CUR=u},AUDIT,ROOT,reset:()=>{for(const k of Object.keys(T))T[k]=Array.isArray(T[k])?[]:{};AUDIT.length=0}};
