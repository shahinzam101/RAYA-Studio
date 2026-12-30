import {buildPreviewGraphic} from "./preview-model.js";
const types={camera:"تصویر سوییچر",host:"مجری",guest:"مهمان",intro:"تیزر زمان‌دار","festival-intro":"افتتاحیهٔ نتایج","festival-break":"میان‌برنامهٔ نتایج","festival-outro":"اختتامیهٔ نتایج",film:"ویدیو",faculty:"معرفی دانشکده",reveal:"اعلام تیم",board:"جدول کامل",stats:"آمار زنده",music:"موسیقی",hold:"تنفس",thanks:"سپاسگزاری",finish:"پایان"};
const colors=["#54dac8","#f4b77a","#a69afa","#f58eaa","#78b8ff","#c3df85","#f6d379","#eb97da","#8bdef7","#fb9578","#9ce5a4"];
const time=s=>{const t=Math.abs(Math.ceil(s));return (s<0?"−":"")+[Math.floor(t/60),t%60].map(n=>String(n).padStart(2,"0")).join(":")};
const sum=items=>items.reduce((v,q)=>v+Number(q.duration),0);
const url=document.querySelector('meta[name="raya-server-url"]')?.content||location.origin;
const names=(s,items)=>s.replaceChildren(...items.map(([v,n])=>new Option(n,v)));
const team=(b,i)=>Object.values(b?.rows?.[i]?.values||{}).filter(Boolean).join(" • ");
import {isFaculty,facultyScript,groupOptions} from "./faculty.js";
import {tracks} from "./bank.js";
document.addEventListener("click",event=>{
 if(event.target.closest("#tablet-open,#pair9"))window.openTablet();
});
window.addEventListener("raya-desk",({detail:api})=>{
 const d=document.createElement("dialog");d.id="pro9";d.dir="rtl";
 d.innerHTML=`<header><strong>جدول اجرا</strong><span id="health9"></span><button id="stop9">قطع همه</button><button id="close9">بستن</button></header>
 <main><section><div class="top9"><strong id="summary9"></strong><button id="draft9">ویرایش</button><button id="add9">＋ آیتم</button></div>
 <div id="rows9"></div><footer><button id="arm9">آماده‌سازی اجرا</button><button id="check9">بررسی پیش از پخش</button></footer></section>
 <aside>
 <div id="now9"><small>در حال اجرا</small><b id="current9"></b><output dir="ltr" id="time9"></output><progress id="progress9" max="1"></progress><span id="total9"></span></div>
 <article id="details9"><div class="top9"><strong id="next9"></strong><span id="kind9"></span></div>
 <iframe title="بازبینی خصوصی" id="pv9" src="about:blank"></iframe>
 <video id="vtr9" preload="metadata" muted controls hidden></video>
 <div id="notes9"></div>
 <details id="private9"><summary>پیام خصوصی به مجری</summary><div id="messages9"></div><div class="top9"><input id="note9" maxlength="160" placeholder="پیام کارگردان"><button id="send9">ارسال</button></div><button id="pair9">اتصال تبلت مجری</button><input id="url9" readonly dir="ltr"></details>
 </article>
 <article hidden id="edit9"><div class="top9"><strong>تنظیم آیتم</strong><button id="up9">↑</button><button id="down9">↓</button><button id="delete9">حذف</button></div>
 <label>نوع آیتم<select id="type9"></select></label>
 <label>عنوان<input id="label9" maxlength="100"></label>
 <label id="source9">انتخاب محتوا<select id="index9"></select></label>
 <label id="groupBox9" hidden>بخش اعلام نتایج<select id="resultGroup9"></select></label>
 <label id="team9">تیم<select id="row9"></select></label>
 <div id="film9"><select id="file9"></select><div class="pair9"><label>ورود • ثانیه<input type="number" step=".1" min="0" id="in9"></label><label>خروج • ثانیه<input type="number" step=".1" min="0" id="out9"></label></div></div>
 <label>مدت • ثانیه<input id="duration9" type="number" min="1" max="7200"></label>
 <label>متن مجری و راهنمای تلفظ<textarea rows="3" maxlength="2600" id="script9"></textarea></label>
 <div class="pair9"><label><input id="auto9" type="checkbox"> ادامهٔ خودکار</label><label><input id="lcd9" type="checkbox"> ارسال به LCD</label></div>
 <details><summary>ظاهر و صدا</summary><label>رنگ<input type="color" id="color9"></label>
 <label>انتقال<select id="effect9"><option value="sweep">موج رنگی</option><option value="fade">محو آرام</option><option value="ribbon">روبان</option><option value="split">باز شدن</option></select></label>
 <label>موسیقی<select id="track9"></select></label>
 <label>سطح صدا<input id="vol9" type="range" min="0" max="100"></label></details>
 </article>
 <article hidden id="report9"></article>
 </aside></main>
 <div id="alert9" role="status"></div>
 <footer id="take9"><button id="back9">قبلی</button><button id="nextBtn9">بعدی</button><button id="skip9">رد کردن</button><button id="hold9">توقف خودکار</button><button id="go9">GO • اجرا</button></footer>`;
 document.body.append(d);
 const $=id=>d.querySelector("#"+id+"9"),state=()=>api.state(),order=()=>state()?.order;
 let project,cfg,list=[],cursor=0,edit=true,ver=-1,clock,films={},mode="",armed=false,repeat=-1,lock=0,previewId=0,dirty=false;
 const msg=t=>$("alert").textContent=t;
 const job=()=>list[cursor];
 const key=()=>"raya.pro.order."+project;
 const save=()=>{try{localStorage.setItem(key(),JSON.stringify(list));localStorage.setItem(key()+".draft",dirty?"yes":"no")}catch{msg("ذخیرهٔ محلی انجام نشد.")}};
 const send=(mode,data={})=>api.send("run",{mode,target:project,confirm:true,runVersion:order()?.version||0,configVersion:state().configVersion,...data});
 function item(kind,index=0,row=0){
  const b=cfg.results?.[index];
  return {kind,index,row,label:({faculty:b?.name,board:"جدول "+(b?.name||""),reveal:(b?.columns?.filter(c=>!["rank","no","index"].includes(c.key)).map(c=>b.rows?.[row]?.values[c.key]).find(Boolean)||"تیم "+(row+1)).slice(0,75),guest:cfg.guests?.[index]?.name,hold:"تا لحظاتی دیگر",thanks:"سپاس از همراهی شما"})[kind]||types[kind],duration:({"festival-intro":24,"festival-break":60,"festival-outro":32,intro:24,host:90,guest:90,reveal:15,faculty:8,board:45,finish:1})[kind]||30,notes:kind==="board"&&isFaculty(b)?facultyScript(b):"",color:isFaculty(b)?b.accent:colors[index%colors.length],lcd:["faculty","board","reveal"].includes(kind),auto:false,track:({"festival-intro":"intro","festival-break":"break","festival-outro":"outro",intro:"intro",thanks:"outro",faculty:"faculty",reveal:"winner"})[kind]||"",volume:30,effect:"sweep",file:"",in:0,out:0}
 }
 function initial(){
  const idx=cfg.slates?.findIndex(x=>x.mood==="results-teaser")??-1;
  const festival=cfg.brand?.builtInBrand==="i2p";
  const rows=festival?[item("festival-intro")]:idx>=0?[item("intro",idx)]:[];
  rows.push(item(cfg.presenter?.name?"host":"camera"));
  if(cfg.guests?.[0]?.name)rows.push(item("guest"));
  (cfg.results||[]).forEach((b,i)=>{
   if(rows.length+(b.rows?.filter(r=>r.winner).length||0)+5>250)return;
   rows.push(item("faculty",i));
   (b.rows||[]).forEach((r,j)=>{if(r.winner)rows.push(item("reveal",i,j))});
   rows.push(item("board",i));
  });
  if(cfg.results?.length)rows.push(item("stats"));
  rows.push(item(festival?"festival-outro":"thanks"),item("finish"));return rows
 }
 function paint(){
  const r=order();
  $("rows").replaceChildren(...list.map((q,i)=>{
   const b=document.createElement("button");b.className="cue9";b.style.setProperty("--stripe",q.color);b.draggable=edit;
   b.dataset.selected=i===cursor;b.dataset.current=!edit&&r?.index===i;
   for(const v of [!edit&&r?.done[i]?"✓":String(i+1).padStart(2,"0"),q.label,types[q.kind],(q.auto?"↳ ":"")+time(q.duration)]){const x=document.createElement("span");x.textContent=v;b.append(x)}
   b.onclick=()=>choose(i);
   b.ondragstart=e=>e.dataTransfer.setData("text/plain",String(i));b.ondragover=e=>{if(edit)e.preventDefault()};
   b.ondrop=e=>{e.preventDefault();const n=Number(e.dataTransfer.getData("text/plain"));if(edit&&Number.isInteger(n)&&list[n])move(n,i)};
   return b
  }));
  $("summary").textContent=list.length+" آیتم  •  "+time(sum(list));
  $("add").hidden=!edit;$("arm").hidden=!edit;$("draft").textContent=edit?"بازبینی":"ویرایش";
  $("take").hidden=edit;$("go").disabled=!job()||!armed||dirty;
  $("hold").disabled=!r?.auto;
 }
 function choose(i){
  cursor=Math.min(Math.max(0,i),list.length-1);repeat=-1;msg("");paint();panel(edit?"edit":"details");
  $("rows").children[cursor]?.scrollIntoView({block:"nearest"})
 }
 function move(i,j){if(j<0||j>=list.length)return;list.splice(j,0,list.splice(i,1)[0]);dirty=true;save();choose(j)}
 function panel(id){
  mode=id;
  for(const name of ["edit","details","report"])$(name).hidden=name!==id;
  $("vtr").pause();if(!job())return;
  if(id==="edit")form();
  if(id==="details")preview()
 }
 function form(){
  const q=job(),k=q.kind,b=cfg.results?.[q.index];
  for(const [id,v] of Object.entries({type:k,label:q.label,duration:q.duration,script:q.notes,color:q.color,effect:q.effect,track:q.track,vol:q.volume,in:q.in/1000,out:q.out/1000}))$(id).value=v;
  $("lcd").checked=q.lcd;$("auto").checked=q.auto;
  $("source").hidden=!["intro","guest","faculty","board","reveal"].includes(k);
  $("groupBox").hidden=k!=="board"||!isFaculty(b);
  if(!$("groupBox").hidden)groupOptions($("resultGroup"),b,q.resultGroup);
  $("team").hidden=k!=="reveal";$("film").hidden=k!=="film";
  const festival=k.startsWith("festival-");
  $("duration").readOnly=k==="film"||festival;
  for(const opt of $("track").options)opt.disabled=festival&&!!opt.value&&opt.value!==k.slice(9);
  $("track").disabled=["film","finish"].includes(k);
  $("lcd").disabled=!festival&&!["board","faculty","reveal","thanks","stats","hold"].includes(k);
  const src=k==="guest"?cfg.guests:k==="intro"?cfg.slates:cfg.results;
  names($("index"),(src||[]).map((v,i)=>[i,v.name||v.heading]).filter(([i])=>k!=="intro"||src[i].mood==="results-teaser"));
  $("index").value=q.index;
  names($("row"),(b?.rows||[]).map((v,i)=>[i,team(b,i)]));$("row").value=q.row;
  names($("file"),[["","انتخاب از ویدیوهای مراسم"],...Object.entries(films)]);$("file").value=q.file;
  $("delete").disabled=list.length<=1;
 }
 function updated(){dirty=true;save();paint()}
 $("edit").oninput=e=>{
  const q=job(),id=e.target.id.slice(0,-1),v=e.target.value;
  if(id==="type"){list[cursor]=item(v,v==="intro"?cfg.slates.findIndex(x=>x.mood==="results-teaser"):0);form()}
  else if(id==="resultGroup"){
   q.resultGroup=v;
   q.label=cfg.results[q.index].name+" • "+e.target.selectedOptions[0].textContent;
   q.notes=facultyScript(cfg.results[q.index],v);
   form()
  }
  else if(id==="index"||id==="row"){
   const i=Number($("index").value),row=id==="row"?Number(v):0;
   const fresh=item(q.kind,i,row);
   if(q.kind==="board"){q.resultGroup="";q.notes=fresh.notes}
   Object.assign(q,{index:i,row,label:fresh.label,color:fresh.color});form()
  }else if(id==="file"){
   q.file=v;q.label=films[v]?.slice(0,100)||"ویدیو";q.in=q.out=0;
   $("label").value=q.label;
   if(v){const clip=document.createElement("video");clip.preload="metadata";clip.onloadedmetadata=()=>{if(q.file===v&&Number.isFinite(clip.duration)){q.duration=Math.ceil(clip.duration);q.out=Math.floor(clip.duration*1000);if(job()===q)form();updated()}};clip.src=new URL("/api/films/"+v,url).href}
  }else if(id==="in"||id==="out"){
   q[id]=Math.round(Number(v)*1000);q.duration=Math.max(1,Math.ceil((q.out-q.in)/1000));$("duration").value=q.duration
  }else if(["auto","lcd"].includes(id))q[id]=e.target.checked;
  else if(id==="vol"||id==="duration")q[id==="vol"?"volume":id]=Number(v);
  else q[id==="script"?"notes":id]=v;
  updated()
 };
 function preview(){
  const q=job();if(!q||!d.open||mode!=="details")return;
  $("next").textContent="انتخاب • "+q.label;$("kind").textContent=types[q.kind];
  $("notes").textContent=[q.kind==="reveal"?team(cfg.results[q.index],q.row):"",q.notes].filter(Boolean).join("\n");
  $("pv").hidden=q.kind==="film";$("vtr").hidden=!$("pv").hidden;
  if(q.kind==="film"){if(q.file){$("vtr").src=new URL("/api/films/"+q.file,url).href;$("vtr").currentTime=q.in/1000}return}
  let g;
  try{
   if(["host","guest"].includes(q.kind))g=buildPreviewGraphic(cfg,"lower",{mode:q.kind==="host"?"presenter":"guest",index:q.index});
   else if(q.kind==="board"){g=buildPreviewGraphic(cfg,"results",{index:q.index});g.resultGroup=q.resultGroup;g.board={...g.board,accent:q.color};g.look={...g.look,accentColor:q.color}}
   else if(q.kind.startsWith("festival-"))g={kind:"screen",full:true,mood:q.kind,heading:q.label,style:{...cfg.styles.screen}};
   else if(q.kind==="intro")g=buildPreviewGraphic(cfg,"screen",{index:q.index});
   else if(!["camera","music","finish"].includes(q.kind)){
    const b=cfg.results?.[q.index],r=b?.rows?.[q.row],v=(b?.columns||[]).filter(c=>!["rank","no","index"].includes(c.key)).map(c=>r?.values[c.key]).filter(Boolean);
    g={kind:"screen",full:true,theme:"dark",asset:q.color,mood:"pro-"+q.kind,heading:q.label,style:{...cfg.styles.screen}};
    if(q.kind==="reveal")Object.assign(g,{heading:v.shift(),category:b.name,detail:r.badge,subtitle:v.join(" • ")});
    if(q.kind==="faculty")Object.assign(g,{heading:b.name,subtitle:b.rows.length+" تیم"});
    if(q.kind==="stats"){const all=cfg.results||[],rows=all.flatMap(b=>b.rows||[]);g.subtitle=[all.length,rows.length,rows.filter(x=>x.winner).length,list.filter((x,i)=>x.kind==="reveal"&&order()?.done[i]).length].join("|")}
   }
  }catch{msg("محتوای آیتم را بررسی کنید.")}
  if(g)Object.assign(g,{id:++previewId,start:Date.now(),end:0,transition:q.effect});
  $("pv").contentWindow.postMessage({type:"raya-preview",snapshot:{now:Date.now(),brand:cfg.brand,graphics:g?{[g.kind]:g}:{},clock:g?.clock?{remaining:q.duration*1000}:null,guides:false}},location.origin)
 }
 $("pv").onload=preview;
 function inspect(){
  const seen=new Set(),problems=[];
  list.forEach((q,i)=>{
   const k=q.index+":"+q.row;
   if(!q.label.trim()||!Number.isInteger(q.duration)||q.duration<1||q.duration>7200||q.kind==="film"&&(!films[q.file]||q.out<=q.in)||q.kind==="host"&&!cfg.presenter?.name||q.kind==="guest"&&!cfg.guests?.[q.index]?.name||q.kind==="intro"&&cfg.slates?.[q.index]?.mood!=="results-teaser"||["board","faculty","reveal"].includes(q.kind)&&!cfg.results?.[q.index]||q.kind==="music"&&!q.track||q.kind==="reveal"&&(!team(cfg.results?.[q.index],q.row)||seen.has(k)))problems.push(i+1);
   if(q.kind==="reveal")seen.add(k)
  });return problems
 }
 $("check").onclick=()=>{
  panel("report");const issues=inspect(),s=state();$("report").replaceChildren();
  for(const [ok,t] of [[!issues.length,issues.length?"بررسی ردیف‌های "+issues.join("، "):"محتوا و تکرار تیم‌ها"],[s.overlays===1,"خروجی گرافیک • "+s.overlays],[s.lcds,"نمایشگر استودیو"],[s.prompts,"نمایشگر مجری"],[document.fonts.check("16px Vazirmatn"),"فونت وزیرمتن"]]){
   const p=document.createElement("p");p.textContent=(ok?"✓  ":"!  ")+t;p.className=ok?"ok9":"warn9";$("report").append(p)
  }
  const p=document.createElement("p");p.textContent="اتصال خروجی، وضعیت واقعی ضبط یا صدای OBS را تأیید نمی‌کند. تصویر و صدا را پیش از شروع کنترل کنید.";$("report").append(p)
 };
 function tick(){
  if(!d.open)return;
  const s=state();if(!api.online()||project!==s?.activeProjectId){$("go").disabled=true;msg("اتصال یا پروژه تغییر کرد.");return}
  const r=s.order;
  if(!r&&armed){armed=false;edit=true;dirty=true;ver=-1;choose(0);msg("اجرا متوقف شد. برای ادامه دوباره آماده کنید.")}
  if(r&&r.version!==ver){
   ver=r.version;armed=true;
   if(!dirty||lock){list=structuredClone(r.list);dirty=false;edit=false;save();choose(r.index+1<list.length?r.index+1:r.index);lock=0}
  }
  const now=Date.now(),current=r?.list[r.index];
  $("health").textContent="خروجی "+(s.overlays||0)+"  •  LCD "+(s.lcds||0)+"  •  مجری "+(s.prompts||0);
  $("current").textContent=current?.label||"آماده‌سازی";
  const left=current?(r.until-now)/1000:0;
  $("time").textContent=time(left);$("time").className=left<10&&current?"warn9":"";
  $("progress").value=current?Math.max(0,Math.min(1,1-left/current.duration)):0;
  $("total").textContent=current?"تا پایان "+time(Math.max(0,left)+sum(r.list.slice(r.index+1)))+"  •  تأخیر "+time(Math.max(0,(now-r.first)/1000-sum(r.list.slice(0,r.index+1))+Math.max(0,left)))+(r.auto?"  •  خودکار":"  •  دستی"):"مدت کل "+time(sum(list));
  $("hold").disabled=!r?.auto;
  if(r?.error)msg(r.error);
  if(lock&&Date.now()-lock>3000){lock=0;msg("اجرای فرمان تأیید نشد. وضعیت خروجی را بررسی کنید.")}
  $("go").disabled=!!lock||!armed||dirty||!job()||r?.config!==s.configVersion;
  if(r&&r.config!==s.configVersion)msg("تنظیمات پروژه تغییر کرد. جدول را دوباره آماده کنید.")
 }
 $("arm").onclick=()=>{
  const issues=inspect();if(issues.length){msg("نیاز به اصلاح ردیف "+issues.join("، "));return}
  if(lock)return;
  if(order()?.index>=0&&repeat!==-2){repeat=-2;msg("آماده‌سازی دوباره سابقهٔ اجرای جاری را پاک می‌کند. دوباره بزنید.");return}
  lock=Date.now();send("load",{list})
 };
 $("go").onclick=()=>{
  const q=job(),r=order();if(lock||!q||!r)return;
  if(q.auto&&!state().overlays){msg("اجرای خودکار به اتصال خروجی نیاز دارد.");return}
  if(q.kind==="board"&&list.some((a,i)=>a.kind==="reveal"&&a.index===q.index&&!r.done[i])){msg("ابتدا همهٔ تیم‌های این دانشکده را اعلام کنید.");return}
  if(r.done[cursor]&&repeat!==cursor){repeat=cursor;msg("این بخش اجرا شده. برای تکرار دوباره GO بزنید.");return}
  lock=Date.now();send("go",{index:cursor,enabled:q.auto,modeText:repeat===cursor?"repeat":""});$("go").disabled=true
 };
 $("draft").onclick=()=>{if(!edit&&order()?.auto)send("hold");edit=!edit;choose(cursor);if(!edit&&(!armed||dirty))msg("برای اجرا به ویرایش برگردید و آماده‌سازی را بزنید.")};
 $("add").onclick=()=>{if(list.length>=250)return;list.splice(cursor+1,0,item("camera"));updated();choose(cursor+1)};
 $("delete").onclick=()=>{if(list.length>1){list.splice(cursor,1);updated();choose(cursor)}};
 $("up").onclick=()=>move(cursor,cursor-1);$("down").onclick=()=>move(cursor,cursor+1);
 $("back").onclick=()=>choose(cursor-1);$("nextBtn").onclick=()=>choose(cursor+1);
 $("skip").onclick=()=>{if(order()?.auto)send("hold");choose(cursor+1);msg("رد شد. برای پخش مورد انتخابی GO بزنید.")};
 $("hold").onclick=()=>send("hold");$("stop").onclick=()=>{api.clear();lock=0};
 $("send").onclick=()=>send("note",{modeText:$("note").value});
 for(const t of ["ادامه بده","۳۰ ثانیه","جمع‌بندی کن","آمادهٔ میان‌برنامه","پاک کردن"]){
  const b=document.createElement("button");b.textContent=t;b.onclick=()=>send("note",{modeText:t==="پاک کردن"?"":t});$("messages").append(b)
 }
 $("url").value=new URL("/prompt",url).href;$("url").onclick=e=>e.target.select();
 $("close").onclick=()=>d.close();
 d.onclose=()=>{clearInterval(clock);$("vtr").pause();$("vtr").removeAttribute("src");$("vtr").load();$("pv").src="about:blank"};
 names($("type"),Object.entries(types));names($("track"),Object.entries(tracks));
 document.getElementById("pro-open").onclick=async()=>{
  if(!api.online()||!api.config())return;
  cfg=api.config();project=state().activeProjectId;
  names($("type"),Object.entries(types).filter(([k])=>!k.startsWith("festival-")||cfg.brand?.builtInBrand==="i2p"));
  let stored;try{stored=JSON.parse(localStorage.getItem(key()))}catch{}
  const r=order();
  const draft=stored?.length&&localStorage.getItem(key()+".draft")==="yes";
  list=structuredClone(draft?stored:r?.list||(stored?.length?stored:initial()));
  edit=!r||!!draft;dirty=!!draft;ver=r?.version??-1;armed=!!r;lock=0;
  d.showModal();$("pv").src="/preview?bg=black&guides=0";choose(r?Math.min(list.length-1,r.index+1):0);tick();clock=setInterval(tick,300);
  try{films=Object.fromEntries(Object.entries(await(await fetch("/api/films")).json()).filter(([k])=>/\.(webm|mp4)$/.test(k)));if(edit)form()}catch{msg("کتابخانه در دسترس نیست.")}
 };
});
