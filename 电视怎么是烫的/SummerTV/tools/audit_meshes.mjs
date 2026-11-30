// Run after tests/export_home_meshes.gd. Input: actual Godot world triangles.
// BVHs reject empty space in room-sized meshes (e.g. the wall shell). Test
// transverse intersections and overlapping forward-facing coplanar triangles.
import fs from 'node:fs';
const dir='.testlogs/', src=JSON.parse(fs.readFileSync(dir+'house-mesh.json'));
const raw=fs.readFileSync(dir+'house-tri.bin'), data=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
const min=(a,b)=>a.map((v,i)=>Math.min(v,b[i])),max=(a,b)=>a.map((v,i)=>Math.max(v,b[i]));
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mag=a=>Math.sqrt(dot(a,a));
function tree(ts){
 let l=[Infinity,Infinity,Infinity],h=l.map(v=>-v);
 for(const t of ts){l=min(l,t.l);h=max(h,t.h)}
 if(ts.length<=12)return {l,h,ts};
 let span=sub(h,l),k=span.indexOf(Math.max(...span));ts.sort((a,b)=>a.l[k]+a.h[k]-b.l[k]-b.h[k]);let j=ts.length>>1;
 return {l,h,a:tree(ts.slice(0,j)),b:tree(ts.slice(j))}
}
const models=src.meshes.map(([name,off,n])=>{
 let ts=[];for(let i=off/4;i<(off/4+n*3);i+=9){
   let p=[0,3,6].map(j=>[data[i+j],data[i+j+1],data[i+j+2]]),e=p.map((a,j)=>sub(p[(j+1)%3],a));
   let normal=cross(e[0],e[1]),len=mag(normal);if(len<1e-10)continue;let norm=normal.map(v=>v/len);
   ts.push({id:i,p,e,n:norm,l:min(min(p[0],p[1]),p[2]),h:max(max(p[0],p[1]),p[2])})
 }return {name,t:tree(ts),count:ts.length}
});
const near=(a,b)=>a.l.every((x,j)=>x<=b.h[j]+.00025 && b.l[j]<=a.h[j]+.00025);
function separates(a,b,v,margin){
 let len=mag(v);if(len<1e-9)return false;
 let ap=a.p.map(p=>dot(p,v)),bp=b.p.map(p=>dot(p,v));
 return Math.min(Math.max(...ap),Math.max(...bp))-Math.max(Math.min(...ap),Math.min(...bp))<=margin*len
}
function contact(a,b,self){
 if(!near(a,b))return '';
 let parallel=dot(a.n,b.n);
 if(parallel>.999999 && b.p.every(p=>Math.abs(dot(sub(p,a.p[0]),a.n))<.00025)){
   for(let e of [...a.e,...b.e])if(separates(a,b,cross(a.n,e),.0008))return '';
   return 'coplanar'
 }
 if(self || Math.abs(parallel)>.999999)return '';
 for(let [t,q] of [[a,b],[b,a]]){
   let d=q.p.map(p=>dot(sub(p,t.p[0]),t.n));
   if(Math.max(...d)<.0008 || Math.min(...d)>-.0008)return ''
 }
 for(let e of a.e)for(let f of b.e)if(separates(a,b,cross(e,f),-.000001))return '';
 return 'cross'
}
function visit(a,b,self,hits){
 if(!near(a,b)||(hits.coplanar && (self||hits.cross)))return;
 if(a.ts && b.ts){
   for(let t of a.ts)for(let q of b.ts){
     if(self && t.id>=q.id)continue;
     let k=contact(t,q,self);if(k && !hits[k])hits[k]=t.p[0].map((v,i)=>+(Math.max(t.l[i],q.l[i])*.5+Math.min(t.h[i],q.h[i])*.5).toFixed(4));
     if(hits.coplanar && (self||hits.cross))return
   }
 }else if(!a.ts && (b.ts || mag(sub(a.h,a.l))>=mag(sub(b.h,b.l)))){visit(a.a,b,self,hits);visit(a.b,b,self,hits)}
 else {visit(a,b.a,self,hits);visit(a,b.b,self,hits)}
}
let results=[],broad=0;for(let i=0;i<models.length;i++)for(let j=i;j<models.length;j++){
 const a=models[i],b=models[j];if(!near(a.t,b.t))continue;broad++;
 let hits={};visit(a.t,b.t,i===j,hits);if(Object.keys(hits).length)results.push({a:a.name,b:b.name,
   overlap:sub(min(a.t.h,b.t.h),max(a.t.l,b.t.l)).map(v=>+v.toFixed(6)),...hits})
}
const report={instances:models.length,triangles:models.reduce((s,m)=>s+m.count,0),hidden:src.hidden,broad,results};
fs.writeFileSync(dir+'mesh-contacts.json',JSON.stringify(report,null,1));console.log(report.instances,'meshes,',report.triangles,'triangles,',broad,'candidate pairs,',results.length,'contacts for review');
