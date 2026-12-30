// Finite motion scores. All transforms are functions of program time, including on reconnect.
const fa=n=>n.toLocaleString("fa-IR");
const clamp=n=>Math.min(1,Math.max(0,n));
const ease=n=>1-(1-clamp(n))**3;
const decks={
 intro:[
  [0,"bird","دانشگاه ارومیه","ایده تا محصول","آیین اعلام نتایج مرحلهٔ دانشکده‌ای"],
  [4,"spark","جشنوارهٔ ایده تا محصول","از یک ایده شروع شد","با تلاش تیم‌های دانشجویی"],
  [8,"prizes","نتایج مرحلهٔ دانشکده‌ای","سه مسیر پیش رو","کارت نقره‌ای    •    مرحلهٔ پردیس    •    فرصت دوباره"],
  ...[5,4,3,2,1].map((n,i)=>[14+i,"digit","تا اعلام نتایج",fa(n),""]),
  [19,"bird","جشنوارهٔ ایده تا محصول","اعلام نتایج","مرحلهٔ دانشکده‌ای   •   دانشگاه ارومیه"]
 ],
 break:[
  [0,"bird","جشنوارهٔ ایده تا محصول","همراه ما بمانید","پس از میان‌برنامه به استودیو برمی‌گردیم"],
  [8,"prizes","راهنمای اعلام نتایج","سه مسیر پیش رو","از کارت نقره‌ای تا فرصت دوباره"],
  [15,"0","کارت نقره‌ای","صعود مستقیم","تیم‌های دارندهٔ کارت نقره‌ای به نیمه‌نهایی راه پیدا کردند"],
  [22,"1","مرحلهٔ پردیس","داوری تکمیلی","تیم‌های این بخش برای داوری تکمیلی به مرحلهٔ پردیس می‌روند"],
  [29,"2","فرصت دوباره","نوبت ساختن است","نمونهٔ اولیهٔ ایده‌تان را برای ارزیابی آماده کنید"],
  [37,"social","اینستاگرام جشنواره","@i2p.urmia.ac","خبرهای ایده تا محصول را دنبال کنید"],
  [46,"spark","جشنوارهٔ ایده تا محصول","گام بعدی تیم‌ها","جزئیات مراحل بعد در سایت جشنواره","i2p.urmia.ac.ir"],
  [54.5,"bird","دانشگاه ارومیه","تا لحظاتی دیگر","ادامهٔ اعلام نتایج مرحلهٔ دانشکده‌ای"]
 ],
 outro:[
  [0,"spark","جشنوارهٔ ایده تا محصول","پایان یک مرحله","و آغازِ راهی تازه برای ایده‌ها"],
  [6.8,"bird","به تیم‌های دانشجویی","سپاس از شما","که برای یک مسئله، راهی تازه پیشنهاد کردید"],
  [13.3,"1","با قدردانی از","داوران و استادان","برای وقتی که به شنیدن و بررسی ایده‌ها دادید"],
  [19.9,"prizes","به همهٔ تیم‌های راه‌یافته","تبریک می‌گوییم","در ادامهٔ مسیر، برایتان آرزوی موفقیت داریم"],
  [26.4,"bird","جشنوارهٔ ایده تا محصول","سپاس از همراهی شما","دانشگاه ارومیه"]
 ]
};

function add(parent,tag,cls,text){
 const e=document.createElement(tag);e.className=cls;
 if(text)e.textContent=text;
 parent.append(e);return e;
}
function picture(parent,file,cls){
 const img=add(parent,"img",cls);img.src="/static/assets/"+file;img.alt="";return img;
}
function star(cx,cy,r){
 return '<path d="M'+cx+' '+(cy-r)+' q1 '+r+' '+r+' '+r+' q-'+r+' 1 -'+r+' '+r+' q-1 -'+r+' -'+r+' -'+r+' q'+r+' -1 '+r+' -'+r+'Z"/>';
}
function sky(parent) {
 const sky=add(parent,"div","fc-sky");
 const wave=add(sky,"div","fc-wave");
 // Two flowing families of contour lines, leaving clean space around the titles.
 wave.innerHTML='<svg viewBox="0 0 2200 1200" fill="none" stroke="currentColor">'+
  Array.from({length:29},(_,i)=>'<path d="M-50 '+(575+16*i)+' C 382 '+(270+i*21)+' 680 '+(1350-i*10)+' 1200 '+(1070+i*4)+' S1950 '+(420+i*14)+' 2290 '+(665+i*13)+'" stroke-width="'+(i===7?4:1.55)+'" opacity="'+(i===7?.86:.22+i*.009)+'"/>').join("")+'</svg>';
 const stars=add(sky,"div","fc-stars");
 stars.innerHTML='<svg viewBox="0 0 1920 1080" fill="white">'+Array.from({length:135},(_,i)=>{
 const x=(i*367+37)%1920,y=(i*193+28)%1080;
 return i%7===0?star(x,y,5+i%10):'<circle cx="'+x+'" cy="'+y+'" r="'+(.75+i%3*.62)+'"/>';
 }).join("")+'</svg>';
 return {wave,stars};
}
function rosette(parent) {
 const frame=add(parent,"div","fc-rosette");
 const disk=add(frame,"div","fc-disk");
 let beams="";
 for(let n=0;n<32;n++){
   beams+='<path transform="rotate('+n*11.25+' 400 400)" d="M400 28 L495 232 400 135 305 232Z" stroke="currentColor" fill="currentColor" fill-opacity="'+(n%2?.028:.058)+'" stroke-opacity=".34" stroke-width="1.3"/>';
 }
 disk.innerHTML='<svg viewBox="0 0 800 800">'+beams+'<g stroke="currentColor" fill="none"><circle cx="400" cy="400" r="329" stroke-width="2" opacity=".55"/><circle cx="400" cy="400" r="344" stroke-width="7" stroke-dasharray="1 12"/><circle cx="400" cy="400" r="276" stroke-width="1.5"/><circle cx="400" cy="400" r="259" stroke-width="9" opacity=".18"/></g><g fill="white">'+star(400,71,22)+star(400,729,22)+star(71,400,16)+star(729,400,16)+'</g></svg>';
 const orbit=add(frame,"div","fc-orbital");
 orbit.innerHTML='<svg viewBox="0 0 800 800" fill="none"><circle cx="400" cy="400" r="296" stroke="currentColor" stroke-width="4" stroke-dasharray="210 720"/><g fill="white">'+star(696,400,21)+star(104,400,21)+'</g></svg>';
 return {frame,disk,orbit};
}
function burst(root,x,y,delay){
 const ring=add(root,"div","fc-burst");
 ring.style.left=x+"px";ring.style.top=y+"px";
 ring.innerHTML='<svg viewBox="0 0 400 400" fill="currentColor">'+
  Array.from({length:26},(_,j)=>'<g transform="rotate('+j*360/26+' 200 200)"><path d="M199 24l1 89 2-89Z" opacity=".8"/>'+star(200,j%2?54:15,j%3?4:9)+'</g>').join("")+'</svg>';
 return t=>{
  const u=clamp((t-delay)/2.1);
  ring.style.opacity=u>0&&u<1?Math.sin(u*Math.PI)**1.4*.9:0;
  ring.style.transform="scale("+(.08+ease(u))+") rotate("+(u*13)+"deg)";
 };
}
function split(slot,index){
 return slot==="break"?[2,3,4,5,6].includes(index):slot==="outro"?[1,2].includes(index):index===1;
}
function panel(root,entry){
 const [,kind,tag,title,caption,link]=entry;
 const box=add(root,"div","fc-panel fc-"+(Number.isInteger(+kind)?"prize":kind));
 const icon=add(box,"div","fc-icon");
 if(kind==="bird")picture(icon,"i2p-logo.png","fc-bird-art");
 else if(kind==="prizes")for(const i of [1,0,2])picture(icon,"prize-"+i+".svg","fc-multi");
 else if(kind==="spark"){
  icon.innerHTML='<svg viewBox="0 0 240 240"><g fill="#ffd68d">'+star(114,122,98)+star(194,45,29)+star(42,200,17)+'</g><g fill="#fff">'+star(114,122,48)+'</g></svg>';
 }else if(kind==="social"){
  icon.innerHTML='<svg viewBox="0 0 100 100" fill="none" stroke="white" stroke-width="7"><rect x="14" y="14" width="72" height="72" rx="22"/><circle cx="50" cy="50" r="17"/><circle cx="71" cy="29" r="5" stroke="none" fill="white"/></svg>';
 }else if(kind!=="digit")picture(icon,"prize-"+kind+".svg","fc-single");
 const words=add(box,"div","fc-words");
 const eyebrow=add(words,"div","fc-tag",tag);
 const head=add(words,"div","fc-title",title);
 if(kind==="social")head.dir="ltr";
 const sub=add(words,"div","fc-caption",caption);
 if(link)add(words,"bdi","fc-link",link).dir="ltr";
 return {box,icon,head,eyebrow,sub,kind};
}
function playFrame(p,age,remain,t,calm){
 const count=p.kind==="digit";
 const intro=calm?1:ease(age/(count ? .22 : .78));
 const exit=calm?0:clamp(1-remain/(count ? .12 : .34))**2;
 const visible=intro*(1-exit);
 p.box.style.opacity=visible;
 p.box.style.transform="translateY("+((1-intro)*55-exit*36)+"px) scale("+(1-exit*.07)+")";
 p.head.style.transform="scale("+(count?1+(1-intro)*.55-(calm?0:age*.065):1-(1-intro)*.16)+")";
 if(count)return;
 const b=calm?1:ease((age-.16)/.72);
 p.sub.style.opacity=b;
 p.sub.style.transform="translateY("+((1-b)*45)+"px)";
 p.icon.style.transform="translateY("+(calm?0:Math.sin(t*2.35)*9)+"px) rotate("+((1-intro)*-21)+"deg) scale("+(1-(1-intro)*.5)+")";
 if(p.kind==="prizes")Array.from(p.icon.children).forEach((img,j)=>{
  const f=calm?1:ease((age-j*.125)/.63);
  img.style.opacity=f;img.style.transform="translateY("+((1-f)*75+(j===1?-8:22))+"px) rotate("+((j-1)*11)+"deg)";
 });
}

export function festivalScene(g){
 const slot=g.mood.slice(9);
 const root=document.createElement("section");
 root.className="graphic festival-film fc-"+slot;
 root.dir="rtl";
 const list=decks[slot],end={intro:24,break:60,outro:32}[slot];
 const {wave,stars}=sky(root);
 const {frame,disk,orbit}=rosette(root);
 const top=add(root,"div","fc-top");
 picture(top,"urmia-mark.png","fc-mark");
 const label=add(top,"div","fc-label",{intro:"افتتاحیه",break:"میان‌برنامه",outro:"اختتامیه"}[slot]);
 const bottom=add(root,"div","fc-base");
 add(bottom,"span","fc-event","جشنوارهٔ ایده تا محصول");
 const handle=add(bottom,"bdi","fc-handle","@i2p.urmia.ac");handle.dir="ltr";
 const ray=add(root,"div","fc-ray");
 const bursts=[burst(root,158,174,0),burst(root,1390,187,.5),burst(root,1240,389,1.08),burst(root,300,340,1.47)];
 let lastBurst=false;
 let current=-1,p;
 const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||g.still;
 function paint(time,calm=reduce) {
   const t=Math.max(0,Math.min(end,time));
   let index=0;
   while(index+1<list.length&&list[index+1][0]<=t)index++;
   if(current!==index){
    p?.box.remove();current=index;
    p=panel(root,list[index]);
    root.dataset.shot=p.kind;
    root.dataset.beat=String(index);
   }
   const side=split(slot,index);
   root.classList.toggle("fc-side",side);
   const age=t-list[index][0],left=(list[index+1]?.[0]??Infinity)-t;
   playFrame(p,age,left,t,calm);
   if(side){
     p.head.style.transform+=" translateX("+(calm?0:(1-ease(age/.9))*128)+"px)";
   }
   const count=p.kind==="digit";
   handle.style.visibility=p.kind==="social"?"hidden":"visible";
   const k=calm?0:t;
   const lift=calm?0:1-ease(age/.96);
   const beat=calm?0:Math.pow(1-((t*({intro:2,break:112/60,outro:1.5}[slot]))%1),3);

   const move=calm?1:ease(age/.75);
   const prev=index>0&&split(slot,index-1);
   const dx=-460*((side?move:0)+(prev?1-move:0));
   const prevCount=index>0&&list[index-1][1]==="digit";
   const from=prevCount?1.14:prev?1.05:.715;
   const dest=count?1.14:side?1.05:.715;
   const scale=from+(dest-from)*move+(count ? .14 : .045)*lift+beat*.014;
   const dy=(prevCount?0:prev?-26:-202)*(1-move)+(count?0:side?-26:-202)*move;
   const celebrate=!calm && ((slot==="intro"&&index===list.length-1)||(slot==="outro"&&index>=3));
   if(celebrate||lastBurst)bursts.forEach(draw=>draw(celebrate?age:0));
   lastBurst=celebrate;
   frame.style.transform="translate("+dx+"px,"+dy+"px) scale("+scale+")";
   disk.style.transform="rotate("+(k*4.4+lift*16)+"deg)";
   orbit.style.transform="rotate("+(-k*24+lift*58)+"deg)";
   wave.style.transform="translate("+Math.sin(k*.49)*88+"px,"+Math.sin(k*.87)*43+"px) scale("+(1+.037*Math.sin(k*1.1))+")";
   stars.style.transform="translateY("+(-28*Math.sin(k*.54))+"px)";
   stars.style.opacity=.43+.19*Math.sin(k*2);
   ray.style.opacity=calm?0:lift*.68;
   ray.style.transform="translateX("+((1-lift)*2170-950)+"px) skewX(-23deg)";
 }
 root.paintFestival=paint;
 root.runFestival=(elapsed,design)=>{
  if(design){paint(end,true);return}
  const start=performance.now()-elapsed;
  let last=-100;
  const tick=now=>{
   if(!root.isConnected)return;
   const ms=now-start;
   if(ms-last>=30 && !document.body.classList.contains("inactive-source")){
    paint(slot==="break"?(ms/1000)%end:ms/1000);last=ms;
    if(slot!=="break"&&ms>=end*1000){if(!reduce)root.classList.add("fc-hold");return}
   }
   requestAnimationFrame(tick);
  };
  paint(slot==="break"?(elapsed/1000)%end:elapsed/1000);requestAnimationFrame(tick);
 };
 return root;
}
