/* Image -> cutout -> silhouette anchors -> weighted, baked animation atlas. */
const PetEngine = (() => {
 const size=192, frames=16, actions=['idle','walk','happy','eat','drink','sleep'];
 const canvas=(w,h=w)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const tick=()=>new Promise(r=>setTimeout(r,0));
 const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
 const smooth=v=>(v=clamp(v),v*v*(3-2*v));
 async function decode(src) {
   const im=new Image(); im.decoding='async'; im.src=src; await im.decode();
   if(!im.width || !im.height || im.width*im.height>48000000) throw Error('请使用小于 4800 万像素的图片。');
   return im;
 }
 function shrink(im,lim) {const k=Math.min(1,lim/Math.max(im.width,im.height)),c=canvas(Math.max(1,Math.round(im.width*k)),Math.max(1,Math.round(im.height*k)));c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c;}
 function edges(d,w,h){
   const ids=[];for(let x=0;x<w;x++){ids.push(x,(h-1)*w+x);}for(let y=1;y<h-1;y++){ids.push(y*w,y*w+w-1);}
   const col=[0,1,2].map(ch=>ids.map(i=>d[4*i+ch]).sort((a,b)=>a-b)[ids.length>>1]);
   const delta=i=>Math.max(...col.map((c,k)=>Math.abs(c-d[i*4+k])));
   const spread=ids.map(delta).sort((a,b)=>a-b)[Math.floor(ids.length*.82)];
   if(spread>28) return null;
   const limit=clamp(spread*1.4+14,16,50),mark=new Uint8Array(w*h),q=new Int32Array(w*h);let n=0,off=0;
   function add(i){if(mark[i]||delta(i)>limit)return;mark[i]=1;q[n++]=i;}
   ids.forEach(add);
   while(off<n){const i=q[off++],x=i%w;if(x>0)add(i-1);if(x<w-1)add(i+1);if(i>=w)add(i-w);if(i+w<w*h)add(i+w);}
   if(n<w*h*.08 || n>w*h*.983)return null;
   return {mark,col,limit};
 }
 let session;
 async function segment(c) {
   if(!globalThis.ort) throw Error('未载入本地分割引擎。');
   const base=new URL('runtime/',document.baseURI);
   ort.env.wasm.numThreads=1;ort.env.wasm.simd=true; ort.env.wasm.wasmPaths=base.href;
   if(!session)session=ort.InferenceSession.create(new URL('u2netp.onnx',base).href,{executionProviders:['wasm'],graphOptimizationLevel:'all'}).catch(e=>{session=null;throw e});
   const model=await session,n=320,sm=canvas(n),sg=sm.getContext('2d');sg.drawImage(c,0,0,n,n);
   const a=sg.getImageData(0,0,n,n).data,u=new Float32Array(3*n*n);
   let max=1;for(let j=0;j<a.length;j+=4)max=Math.max(max,a[j],a[j+1],a[j+2]);
   const mean=[.485,.456,.406],sd=[.229,.224,.225];
   for(let k=0;k<3;k++) for(let i=0;i<n*n;i++)u[k*n*n+i]=(a[i*4+k]/max-mean[k])/sd[k];
   const input=new ort.Tensor('float32',u,[1,3,n,n]);const pred=await model.run({[model.inputNames[0]]:input},[model.outputNames[0]]);
   const tensor=pred[model.outputNames[0]],m=tensor.data;let lo=1e10,hi=-1e10;
   for(const p of m){lo=Math.min(lo,p);hi=Math.max(hi,p);}
   if(hi-lo<.02){tensor.dispose?.();input.dispose?.();throw Error('没有识别到清晰的主体。');}
   const mask=sg.createImageData(n,n);
   for(let i=0;i<m.length;i++)mask.data[i*4+3]=255*clamp(((m[i]-lo)/(hi-lo)-.045)/.91);
   tensor.dispose?.();input.dispose?.();sg.putImageData(mask,0,0);
   const g=c.getContext('2d'); g.save();g.globalCompositeOperation='destination-in';g.drawImage(sm,0,0,c.width,c.height);g.restore();
 }
 async function cut(src,mode='auto',notify=()=>{}){
   const im=await decode(src),c=shrink(im,540),w=c.width,h=c.height,g=c.getContext('2d'),px=g.getImageData(0,0,w,h),a=px.data;
   let clear=0;for(let i=3;i<a.length;i+=4)if(a[i]<24)clear++;
   let method='保留原图';
   if(mode!=='keep'){
    if(mode==='auto' && clear>w*h*.018)method='保留原透明边缘';
    else {
     const bg=mode==='auto'?edges(a,w,h):null;
     if(bg){for(let i=0;i<bg.mark.length;i++)if(bg.mark[i])a[i*4+3]=0;g.putImageData(px,0,0);method='纯色背景去底';}
     else{notify('照片抠图 · 本机模型识别主体');try{await segment(c)}catch(e){throw Error('照片抠图未完成。请重试，或选「保留原图」继续。'+(e.message?.includes('主体')?' 没有识别到清晰的主体。':''));}method='本机 AI 抠图';}
    }
   }
   const data=g.getImageData(0,0,w,h).data;let l=w,t=h,r=-1,b=-1,num=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>36){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);num++;}
   if(num<16||r<=l||b<=t)throw Error('图片中没有足够的可见像素，请换一张图片或保留原图。');
   const out=canvas(size),k=Math.min((size-40)/(r-l+1),(size-36)/(b-t+1)),dw=(r-l+1)*k,dh=(b-t+1)*k;
   out.getContext('2d').drawImage(c,l,t,r-l+1,b-t+1,(size-dw)/2,size-18-dh,dw,dh);
   return {src:out.toDataURL(),method,canvas:out};
 }
 function bind(c) {
   const s=c.width,a=c.getContext('2d').getImageData(0,0,s,s).data;
   let l=s,r=0,t=s,b=0; const rows=Array.from({length:s},()=>[]);
   for(let y=0;y<s;y++)for(let x=0;x<s;x++)if(a[(y*s+x)*4+3]>70){rows[y].push(x);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
   if(b<=t||r<=l)throw Error('主体太小，无法绑定。');
   function point(f,q){let y=Math.round(t+f*(b-t));let xs=[];for(let k=Math.max(t,y-2);k<=Math.min(b,y+2);k++)xs.push(...rows[k]);xs.sort((a,b)=>a-b);return [xs[Math.floor(xs.length*q)]??(l+r)/2,y];}
   return {bounds:[l,t,r,b],head:point(.22,.5),chest:point(.48,.5),hip:point(.70,.5),left:point(.86,.16),right:point(.86,.84)};
 }
 async function bake(c,rig,progress=()=>{}){
   const s=size,atlas=canvas(s*frames,s*actions.length),ag=atlas.getContext('2d'),one=canvas(s),g=one.getContext('2d'),out=g.createImageData(s,s);
   const orig=c.getContext('2d').getImageData(0,0,s,s).data,raw=new Float32Array(orig.length);
   for(let i=0;i<s*s;i++){const j=4*i;raw[j+3]=orig[j+3];for(let k=0;k<3;k++)raw[j+k]=orig[j+k]*orig[j+3]/255;}
   const [l,t,r,b]=rig.bounds,H=b-t,W=r-l,cx=rig.hip[0],cy=rig.hip[1],len=s*s;
   const head=new Float32Array(len),foot=new Float32Array(len),side=new Float32Array(len);
   for(let y=0,i=0;y<s;y++)for(let x=0;x<s;x++,i++){
     head[i]=smooth((rig.hip[1]-y)/(rig.hip[1]-rig.head[1]));foot[i]=smooth((y-rig.hip[1])/(b-rig.hip[1]));
     side[i]=clamp((x-cx)/Math.max(W*.28,4),-1,1);
   }
   for(let k=0;k<actions.length;k++){
    for(let f=0;f<frames;f++){
     const p=f*2*Math.PI/frames,a=Math.sin(p),z=(1-Math.cos(p))/2,hop=Math.abs(a),nudge=.5-.5*Math.cos(2*p);
     const [headDx,headDy,turn,squashY,legDx,legDy,lift]=[
      [1.5*a,-2*z,.014*a,.011*z,0,0,0], [3*a,-1.8*hop,.028*a,0,5.8*a,-6*a,-2.5*hop],
      [3*a,-2*nudge,.075*a,-.038*z,2*a,-2*a,-9*z], [1.6*a,4*nudge,.085*z,-.018*z,0,0,0],
      [3*z,7*z,.12*z,-.032*z,0,0,0], [-3*z,3+2*z,-.052*z,-.11-.013*z,0,0,0]
     ][k];
     const dst=out.data;dst.fill(0);
     for(let y=Math.max(0,t-16);y<Math.min(s,b+14);y++)for(let x=Math.max(0,l-16);x<Math.min(s,r+17);x++){
      const i=y*s+x,h=head[i],v=foot[i],lr=side[i],dx=h*(headDx-(y-rig.chest[1])*turn)+v*lr*legDx,dy=lift+(y-b)*squashY+h*(headDy+(x-rig.chest[0])*turn)-v*Math.max(0,-lr*legDy);
      const sx=x-dx,sy=y-dy,ix=Math.floor(sx),iy=Math.floor(sy);if(ix<0||iy<0||ix>=s-1||iy>=s-1)continue;
      const fx=sx-ix,fy=sy-iy,A=(1-fx)*(1-fy),B=fx*(1-fy),C=(1-fx)*fy,D=fx*fy,j=(iy*s+ix)*4,j2=j+s*4;
      const al=raw[j+3]*A+raw[j+7]*B+raw[j2+3]*C+raw[j2+7]*D;if(al<1)continue;
      const o=i*4;dst[o+3]=al;
      for(let channel=0;channel<3;channel++)dst[o+channel]=(raw[j+channel]*A+raw[j+4+channel]*B+raw[j2+channel]*C+raw[j2+4+channel]*D)*255/al;
     }
     g.putImageData(out,0,0);ag.drawImage(one,f*s,k*s);
    }
    progress(k+1,actions.length);await tick();
   }
   return atlas;
 }
 function draw(g,atlas,kind,time,x,y,h,flip=false){const id=Math.max(0,actions.indexOf(kind)),speed=kind==='sleep'?4:kind==='idle'?6:12,f=Math.floor(time*speed)%frames;
   g.save();g.translate(x,y);if(flip)g.scale(-1,1);g.drawImage(atlas,f*size,id*size,size,size,-h/2,-h*(1-18/size),h,h);g.restore();}
 return {size,frames,actions,canvas,tick,decode,cut,bind,bake,draw,clamp};
})();
