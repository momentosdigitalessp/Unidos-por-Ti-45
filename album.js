(()=>{
 const D=window.SORPRESA,$=s=>document.querySelector(s);
 const stage=$('#albumStage'), book=$('#book');
 const base=$('#bookBase'), leaf=$('#bookPage'), front=$('#leafFront'), back=$('#leafBack');
 const prev=$('#prevPhoto'), next=$('#nextPhoto');
 const count=$('#albumCount'), tip=$('#albumTip'), nextStep=$('#albumNext');
 const pages=[{kind:'cover',title:'Nosotras',subtitle:'Historias que nos unen',foto:D.fotoFinal},...D.album.map((x,i)=>({kind:'photo',num:i+1,...x})),{kind:'end',title:'Siempre juntas',subtitle:'Con cariño para ti',foto:D.fotoFinal}];
 let pos=0, turning=false, dragStart=null, activeAnim=null, serial=0;
 function pageEl(obj){
   const wrap=document.createElement('div');
   wrap.className='album-paper '+(obj.kind==='photo'?'photo-paper':'hard-cover');
   if(obj.kind==='cover' || obj.kind==='end'){
      const star=document.createElement('span'); star.className='book-ornament'; star.textContent='✦';
      const title=document.createElement('strong'); title.textContent=obj.title;
      const img=document.createElement('img'); img.src=obj.foto; img.alt=obj.title;
      const sub=document.createElement('i'); sub.textContent=obj.subtitle;
      wrap.append(star,title,img,sub);
   } else {
      const img=document.createElement('img'); img.src=obj.foto; img.alt=obj.frase;
      const cap=document.createElement('span'); cap.className='paper-caption'; cap.textContent=obj.frase;
      wrap.append(img,cap);
   }
   return wrap;
 }
 function fill(el,obj){ el.replaceChildren(pageEl(obj)); }
 function sync(){
   count.textContent = pos===0 ? 'Portada' : (pos===pages.length-1 ? 'Contraportada' : `${pos} / ${D.album.length}`);
   prev.disabled = turning || pos===0;
   next.disabled = turning || pos===pages.length-1;
   nextStep.disabled = pos===0;
   tip.textContent = pos===0 ? 'Toca la portada o desliza para abrir el libro.' : (pos===pages.length-1 ? 'Un recuerdo para toda la vida.' : 'Desliza la hoja o usa las flechas para seguir recorriendo el álbum.');
   book.classList.toggle('closed', pos===0 || pos===pages.length-1);
 }
 function render(){
   fill(base,pages[pos]);
   leaf.style.visibility='hidden'; leaf.style.transform='rotateY(0deg)';
   sync(); window.fitScreen?.();
 }
 // A flexible leaf is divided into narrow strips. Each strip is projected
 // from a cylindrical 3D fold into a 2D projective matrix. This avoids the
 // mobile compositor flattening a nested preserve-3d scene.
 let curlLayer=null, curlRAF=0;
 function clearCurl(){cancelAnimationFrame(curlRAF);curlRAF=0;curlLayer?.remove();curlLayer=null;book.classList.remove('turning');}
 function turn(dir){
   if(turning)return;
   const target=pos+dir;if(target<0||target>=pages.length)return;
   const id=++serial;turning=true;sync();
   const W=base.clientWidth,H=base.clientHeight;
   if(!W||!H){pos=target;turning=false;render();return;}
   const physical=pages[dir>0?pos:target];
   const source=pageEl(physical);
   const layer=document.createElement('div');layer.className='flex-curl';layer.setAttribute('aria-hidden','true');
   const shadow=document.createElement('div');shadow.className='curl-cast';layer.append(shadow);
   const n=32,step=W/n, strips=[];
   for(let k=0;k<n;k++){
     const strip=document.createElement('div');strip.className='flex-strip';
     strip.style.width=`${step+.75}px`;strip.style.height=`${H}px`;
     const content=source.cloneNode(true);content.classList.add('strip-content');
     content.style.width=`${W}px`;content.style.height=`${H}px`;content.style.left=`${-k*step}px`;
     const reverse=document.createElement('div');reverse.className='strip-reverse';
     const shade=document.createElement('div');shade.className='strip-light';
     strip.append(content,reverse,shade);layer.append(strip);strips.push({strip,content,reverse,shade});
   }
   fill(base,pages[dir>0?target:pos]);book.append(layer);curlLayer=layer;
   // Front is flat to the left of the moving crease; the remainder bends
   // continuously through 180 degrees, with the back of the paper exposed.
   const radius=W*.18, camera=W*2.8, cx=W/2,cy=H/2;
   function geometry(x,crease){
     const u=x-crease;if(u<=0)return [x,0,0];
     const ang=Math.min(Math.PI,u/radius);
     return [crease+radius*Math.sin(ang)-Math.max(0,u-Math.PI*radius),radius*(1-Math.cos(ang)),ang];
   }
   function draw(progress){
     const t=dir>0?progress:1-progress;
     const crease=W-(W+radius*1.4)*t;
     shadow.style.opacity=String(Math.sin(Math.PI*t)*.8);
     shadow.style.left=`${Math.max(-W*.2,crease-12)}px`;
     shadow.style.width=`${W*.32}px`;
     for(let k=0;k<n;k++){
       const {strip,content,reverse,shade}=strips[k];
       const [x0,z0,a0]=geometry(k*step,crease),[x1,z1,a1]=geometry(Math.min(W,(k+1)*step),crease);
       const dx=(x1-x0)/step,dz=(z1-z0)/step,q=camera-z0;
       const a=(camera*dx-cx*dz)/q,b=-cy*dz/q,d=camera/q,e=(camera*x0-cx*z0)/q,f=-cy*z0/q,g=-dz/q;
       strip.style.transform=`matrix3d(${a},${b},0,${g},0,${d},0,0,0,0,1,0,${e},${f},0,1)`;
       strip.style.zIndex=String(5+Math.round((z0+z1)*10)+k);
       const angle=(a0+a1)/2,backside=a<0;
       content.style.visibility=backside?'hidden':'visible';reverse.style.visibility=backside?'visible':'hidden';
       reverse.style.background=physical.kind==='photo'?'#f2dfbb':'#805061';
       shade.style.background=backside?`rgba(80,43,30,${.06+.31*Math.sin(angle)})`:`rgba(54,28,19,${.3*Math.sin(angle)})`;
     }
     if(t>.82)layer.style.opacity=String(Math.max(0,1-(t-.82)/.18));else layer.style.opacity='1';
   }
   draw(0);const start=performance.now(),duration=1550;
   function frame(now){if(id!==serial)return;const u=Math.min(1,(now-start)/duration);const t=u*u*(3-2*u);draw(t);if(u<1)curlRAF=requestAnimationFrame(frame);else{clearCurl();pos=target;turning=false;render();}}
   curlRAF=requestAnimationFrame(frame);
 }
 prev.onclick=()=>turn(-1); next.onclick=()=>turn(1);
 book.addEventListener('pointerdown',e=>{if(turning||e.button!==0)return;dragStart={x:e.clientX,y:e.clientY};book.setPointerCapture?.(e.pointerId)});
 book.addEventListener('pointerup',e=>{if(!dragStart)return;const dx=e.clientX-dragStart.x,dy=e.clientY-dragStart.y;dragStart=null;if(Math.abs(dx)>25&&Math.abs(dx)>Math.abs(dy))turn(dx<0?1:-1);else if(Math.abs(dx)<15&&Math.abs(dy)<15){const r=book.getBoundingClientRect();turn(pos===0||e.clientX>r.left+r.width*.38?1:-1)}});
 book.addEventListener('pointercancel',()=>dragStart=null);
 window.enterAlbum=()=>{sync();window.fitScreen?.()};
 window.resetAlbum=()=>{++serial;clearCurl();activeAnim?.cancel();activeAnim=null;pos=0;turning=false;dragStart=null;book.classList.remove('turning');render()};
 render();
})();
