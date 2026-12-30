function add(parent,tag,text){
 const e=document.createElement(tag);e.textContent=text||"";parent.append(e);return e;
}
export function eventScene(g,brand){
 const root=document.createElement("section");
 root.className="graphic show-"+g.mood;
 root.dir="rtl";
 if(g.mood?.startsWith("pro-")){
 root.classList.add("pro-air");root.style.setProperty("--faculty",g.asset);
 add(root,"small",g.category||({"pro-stats":"آمار جشنواره","pro-reveal":"برگزیدگان","pro-faculty":"معرفی دانشکده","pro-thanks":"با افتخار","pro-hold":"همراه ما باشید"}[g.mood]));
 add(root,"strong",g.heading);
 if(g.mood==="pro-stats"){
 const grid=add(root,"div");grid.className="pro-numbers";
 const counts=g.subtitle.split("|").map(Number);
 ["دانشکده","تیم","برگزیده","اعلام شده"].forEach((label,i)=>{
 const unit=add(grid,"div"),v=add(unit,"b");add(unit,"span",label);
 const start=performance.now();function count(t){const u=Math.min(1,(t-start)/1200);v.textContent=Math.round(counts[i]*(1-(1-u)**3)).toLocaleString("fa-IR");if(u<1&&root.isConnected)requestAnimationFrame(count)}requestAnimationFrame(count)
 })
 }else if(g.subtitle)add(root,"span",g.subtitle);
 if(g.detail)add(root,"b",g.detail);
 requestAnimationFrame(()=>{
  if(!root.isConnected)return;
  const text=[...root.children].filter(n=>n.tagName!=="I");
  const height=()=>text.reduce((sum,n)=>sum+n.offsetHeight+32,-32);
  for(let size=g.mood==="pro-reveal"?72:88;size>=40&&height()>860;size-=4){
   root.querySelector("strong").style.fontSize=size+"px";
   const sub=root.querySelector(":scope>span");if(sub)sub.style.fontSize=Math.max(26,size*.5)+"px"
  }
 });
 if(g.mood==="pro-reveal")for(let i=0;i<28;i++){const dot=add(root,"i");dot.style.setProperty("--k",i)}
 }else if(g.mood==="film"){
   const v=add(root,"video");
   v.playsInline=true;
   v.volume=(g.size||0)/100;
   v.muted=location.pathname!=="/overlay"||!g.size;
   const fallback=()=>{v.hidden=true;root.classList.add("film-error");add(root,"strong",g.heading||"همراه ما باشید")};
   v.onerror=fallback;
   v.onloadedmetadata=()=>{
     const t=Math.max(0,(Date.now()-g.start+(g.mediaIn||0))/1000);
     if(t<v.duration)v.currentTime=t;
     v.play().catch(()=>{v.muted=true;v.play().catch(fallback)});
   };
   v.src=g.asset;
 }else if(g.mood==="award-line"){
   root.style.setProperty("--faculty",g.asset);
   const medal=g.detail?.startsWith("کارت نقره")?0:g.detail==="مرحلهٔ پردیس"?1:g.detail==="فرصت دوباره"?2:-1;
   if(medal>=0){
     root.dataset.prize=String(medal);
     const award=add(root,"div");
     award.className="award-id";
     const img=add(award,"img");
     img.src="/static/assets/prize-"+medal+".svg";
     img.alt="";
     const names=add(award,"div");
     add(names,"b",["کارت نقره‌ای","مرحلهٔ پردیس","فرصت دوباره"][medal]);
     add(names,"span",["صعود مستقیم به نیمه‌نهایی","داوری تکمیلی","ارائهٔ نمونهٔ اولیه"][medal]);
   }
   const detail=add(root,"div");
   detail.className="award-details";
   add(detail,"small",g.category);
   add(detail,"strong",g.heading).dir="auto";
   if(g.subtitle)add(detail,"span",g.subtitle);
   if(medal<0 && g.detail)add(root,"b",g.detail);
   if(medal>=0 && brand?.builtInBrand==="i2p"){
     root.classList.add("award-festival");
     const social=add(root,"div");
     social.className="award-social";
     add(social,"span","اینستاگرام جشنواره");
     add(social,"bdi","@i2p.urmia.ac").dir="ltr";
   }
 }else{
   add(root,"small","جشنوارهٔ ایده تا محصول");
   add(root,"strong",g.heading||"سپاس از همراهی شما");
   add(root,"span",g.subtitle);
   const motif=add(root,"div");
   for(let i=0;i<11;i++)add(motif,"i").style.setProperty("--i",i);
 }
 return root;
}
