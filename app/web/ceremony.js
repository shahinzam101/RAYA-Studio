import {category, isFaculty,groupOptions,groupLabels,groupKeys} from "./faculty.js";
import {tracks} from "./bank.js";
import {installDeck} from "./sound-deck.js";
import {mediaLibrary} from "./library.js";
import {buildPreviewGraphic} from "./preview-model.js";
const palette=["#5edbcd","#ffa369","#7daaff","#ed8cd3","#d9bb69","#9f96ff","#7bdb99","#ff8289","#69d4fd","#bdd86c","#d19af9"];
window.addEventListener("raya-desk",({detail:api})=>{
 const d=document.createElement("dialog");d.id="ceremony";d.dir="rtl";
 d.innerHTML=`
 <header><strong>اجرای مراسم</strong><span id="air-status"></span><label class="direct8" title="پخش بدون تأیید دوم تا زمان بستن میز"><input type="checkbox" id="direct8"> پخش سریع</label><button data-go="clear" class="cut">قطع همه</button><button id="leave">بستن</button></header>
 <main>
 <section>
 <nav><button data-tab="people">افراد</button><button data-tab="scores">نتایج</button><button data-tab="movie">ویدیو</button><button data-tab="thanks">تیزرها</button></nav>
 <div id="people" hidden>
<label>مجری و مهمان‌ها<select id="who"></select></label>
<div class="duo"><label>نام نمایشی<input id="sp-name" maxlength="60"></label><label>برچسب<input id="sp-badge" maxlength="28"></label></div>
<label>سمت<input id="sp-role" maxlength="100"></label>
<label>سازمان<input id="sp-org" maxlength="100"></label>
<div class="duo"><label>سبک<select id="sp-variant"><option value="night">شب استودیو</option><option value="paper">روشن</option><option value="line">مینیمال</option></select></label>
<label>رنگ<input id="sp-accent" type="color"></label></div>
<div class="duo"><label>فونت<select id="sp-face"><option value="vazir">وزیرمتن</option><option value="noto">Noto Sans Arabic</option><option value="yekan">B Yekan</option></select></label>
<label>ورود<select id="sp-motion"><option value="">استودیویی</option><option value="rise">صعود نرم</option><option value="wipe">پرده‌برداری</option><option value="soft">محو سینمایی</option><option value="slide">از کنار</option></select></label></div>
<div class="duo"><label>جایگاه<select id="sp-position"><option value="bottom-right">راست</option><option value="bottom-center">وسط</option><option value="bottom-left">چپ</option></select></label>
<label>ثانیه • صفر برای ثابت<input type="number" id="sp-hold" min="0" max="90"></label></div>
<label>اندازهٔ نام <output id="font-pt"></output><input type="range" id="sp-font" min="36" max="64"></label>
<label>عرض <output id="width-pt"></output><input type="range" id="sp-width" min="580" max="1100" step="10"></label>
<label><input id="sp-portrait" type="checkbox"> نمایش تصویر یا نشان ثبت‌شده</label>
<div class="duo"><button id="sp-reset">پیش‌فرض فرد</button><button data-go="speaker" class="primary">پخش معرفی</button></div>
</div>
<div id="scores">
 <label>دانشکده<select id="faculty"></select></label>
 <label id="category-wrap" hidden>بخش اعلام نتایج<select id="category"></select></label>
 <div class="duo"><label>چیدمان<select id="arrange"><option value="auto">خودکار</option><option value="cards">کارت</option><option value="table">جدول</option><option value="podium">سکوی برگزیدگان</option></select></label>
 <label>رنگ اختصاصی<input type="color" id="hue"></label></div>
 <div id="swatches"></div>
 <div class="duo"><label>تعداد در صفحه<input id="rows" type="number" min="1" max="12"></label>
 <label>تعویض صفحه (ثانیه)<input id="period" type="number" min="4" max="60"></label></div>
 <label>اندازهٔ عنوان <output id="points"></output><input type="range" min="44" max="100" id="title-pt"></label>
 <div class="duo"><label>نمایش صفحه<select id="fixed"><option value="0">چرخش خودکار</option></select></label>
 <label><input id="best" type="checkbox"> فقط برگزیدگان در جدول</label></div>
 <div class="duo"><button data-go="lcd">فقط LCD</button><button data-go="board" class="primary">جدول روی آنتن</button></div>
 <button data-go="both">جدول روی هر دو خروجی</button>
 <hr><label>زیرنویس روی تصویر مجری<select id="team"></select></label>
 <div class="duo"><button id="check-line">بازبینی زیرنویس</button><button id="hide-line">قطع زیرنویس</button></div><div class="duo"><button id="advance">تیم بعدی</button><button data-go="line" class="primary">پخش زیرنویس</button></div>
 </div>
 <div id="movie" hidden>
 <button id="pick-film">＋ افزودن ویدیو • MP4 / WebM</button><input type="file" hidden id="import-film" accept=".mp4,.webm">
 <label>ویدیوی ورودی یا میان‌برنامه<select id="films"></select></label>
 <label>صدای خروجی <output id="vol-label">۰٪</output><input type="range" id="vol" value="0" min="0" max="100"></label>
 <p>پیش‌نمایش بی‌صداست. پیش از مراسم، پخش فایل و مسیر صدای Browser Source را در OBS بررسی کنید. پس از پایان ویدیو، تصویر زیر آن نمایان می‌شود.</p>
 <button data-go="film" class="primary">پخش از ابتدا</button>
 </div>
 <div id="thanks" hidden>
 <div id="festival14">
 <div id="modes14">
 <button data-show="intro">افتتاحیه<small>۲۴ ثانیه</small></button>
 <button data-show="break">میان‌برنامه<small>تکرار تا توقف</small></button>
 <button data-show="outro">اختتامیه<small>۳۲ ثانیه</small></button>
 </div>
 <div class="duo"><label><input type="checkbox" checked id="score14"> همراه موسیقی</label><label><input type="checkbox" id="lcd14"> هم‌زمان روی LCD</label></div>
 <button class="primary" data-go="package" id="go14">پخش افتتاحیه</button>
 <button id="restart14">تکرار پیش‌نمایش بی‌صدا</button>
 <small>میان‌برنامه با موسیقی تکرارشونده پخش می‌شود. برای خروج «بازگشت به دوربین» را بزنید.</small>
 </div>
 <details id="manual14"><summary>تیزر زمان‌دار و میان‌پردهٔ دستی</summary>
 <label>مدت شمارش (دقیقه)<input id="intro-minutes" required type="number" min="0.1" max="1440" step="0.1"></label>
 <label><input id="timer-score" type="checkbox" checked> موسیقی شمارش معکوس</label>
 <button data-go="intro" class="primary">تیزر شمارش معکوس نتایج</button>
 <hr><label><input id="paired7" type="checkbox"> همراه موسیقی پایان</label><label>متن میان‌برنامه<select id="preset"><option>سپاسگزاری</option><option>تنفس</option><option>تبریک به تیم‌ها</option></select></label>
 <label>تیتر<input id="salute" maxlength="60" value="سپاس از همراهی شما"></label>
 <label>توضیحات<textarea id="credit" maxlength="135">با قدردانی از داوران، استادان و همهٔ تیم‌های شرکت‌کننده</textarea></label>
 <button data-go="tribute" class="primary">پخش میان‌پرده</button></details>
 </div>
 </section>
 <aside>
 <small id="monitor-name">پیش‌نمایش خصوصی</small>
 <iframe title="پیش‌نمایش مراسم" id="confidence6" src="/preview?bg=black&guides=0"></iframe>
 <video preload="metadata" id="check-film" controls muted playsinline hidden></video>
 <div id="caption6"></div>
 <div class="duo"><button data-go="camera">بازگشت به دوربین</button><button data-go="black">خاموشی LCD</button></div>
 <article id="deck7">
<strong id="sound-status">موسیقی مراسم</strong>
<details id="audio-settings"><summary>انتخاب موسیقی و شنیدن نمونه</summary>
<label>شروع • سطح اولیه ٪</label><div class="source-row"><select id="intro"></select><input type="number" id="level-intro" value="30" min="0" max="100" aria-label="صدای شروع"><button id="listen-intro">شنیدن</button></div>
<label>میان‌برنامه • سطح اولیه ٪</label><div class="source-row"><select id="break"></select><input type="number" id="level-break" value="30" min="0" max="100" aria-label="صدای میان‌برنامه"><button id="listen-break">شنیدن</button></div>
<label>پایان • سطح اولیه ٪</label><div class="source-row"><select id="outro"></select><input type="number" id="level-outro" value="30" min="0" max="100" aria-label="صدای پایان"><button id="listen-outro">شنیدن</button></div>
<div class="source-row"><select id="music-slot"><option value="intro">برای شروع</option><option value="break">برای میان‌برنامه</option><option value="outro">برای پایان</option></select><button id="pick-music">＋ فایل شخصی</button></div>
<input hidden id="import-music" type="file" accept=".mp3,.wav,.m4a,.ogg">
<small>بازبینی از صدای همین رایانه پخش می‌شود. در صورت ضبط صدای دسکتاپ در OBS، فقط پیش از پخش گوش کنید.</small>
<audio id="audition" hidden controls></audio></details>
<div class="duo"><button data-go="play" data-track="intro">شروع • ۲۴ ثانیه</button><button data-go="play" data-track="outro">پایان • ۳۲ ثانیه</button></div>
<button data-go="play" data-track="break">میان‌برنامه • ۶۰ ثانیه</button>
<label>صدای در حال پخش <output id="sound-percent">۳۰٪</output><input id="gain7" type="range" min="0" max="100" value="30"></label>
<div class="duo"><button id="duck7" aria-pressed="false">حالت گفت‌وگو</button><button id="fade7">محو ۱٫۸ ثانیه</button></div>
<div class="duo"><button id="hide7">جمع کردن معرفی</button><button id="stop7" class="cut">قطع موسیقی</button></div>
</article><article><strong id="lcd-state"></strong><p>این آدرس را روی همین رایانه در مرورگر باز کنید، پنجره را به تلویزیون منتقل کنید و دوبار کلیک کنید.</p>
 <input id="lcd-url" dir="ltr" readonly></article>
 <p id="feedback" role="status"></p>
 </aside>
 </main>
 <footer hidden><span></span><button id="cancel6">لغو</button><button class="primary" id="send6">تأیید پخش</button></footer>`;
 document.body.append(d);
 const $=id=>d.querySelector("#"+id), val=id=>$(id).value,num=id=>Number(val(id));
 const feedback=t=>$("feedback").textContent=t;
 const frame=$("confidence6"),video=$("check-film");
 $("lcd-url").value=new URL("/lcd",document.querySelector('meta[name="raya-server-url"]')?.content||location.origin).href;
 $("lcd-url").onclick=e=>e.target.select();
 let project,cfg,tab="scores",serial=100,timer,ready=false;
 const boards=()=>cfg.results||[],board=()=>boards()[num("faculty")];
 const opts=()=>({project,accent:val("hue"),layout:val("arrange"),page:num("rows"),cycle:num("period"),title:num("title-pt"),resultGroup:val("category"),winners:$("best").checked,row:num("team"),heading:val("salute"),subtitle:val("credit"),volume:num("vol"),duration:Math.round(video.duration*1000)});
 const key=()=>"raya.show."+project+"."+(board()?.id||num("faculty"));
 const post=g=>{g.id=++serial;g.start=Date.now();g.end=0;frame.contentWindow.postMessage({type:"raya-preview",snapshot:{now:Date.now(),brand:cfg.brand,graphics:{[g.kind]:g},guides:false}},location.origin)};
 const person=()=>num("who")<0?cfg.presenter:cfg.guests[num("who")];
 const personKey=()=>"raya.speaker."+project+"."+val("who")+"."+person()?.name;
 const patch=()=>Object.fromEntries(["face","motion","name","badge","role","org","variant","accent","position","hold","font","width","portrait"].map(k=>{const el=$("sp-"+k);return [k,el.type==="checkbox"?el.checked:["range","number"].includes(el.type)?Number(el.value):el.value]}));
 function speakerLoad(reset=false){
 const h=num("who")<0,info=person()||{};
 const p={face:cfg.messageLook?.face||"vazir",motion:cfg.messageLook?.motion||(h?"wipe":"rise"),name:info.name||"",role:info.title||"",org:info.organization||"",badge:info.category||(h?"مجری":"مهمان"),accent:h?"#65ddce":palette[(num("who")+1)%palette.length],font:49,width:790,variant:"night",position:h?"bottom-right":"bottom-left",portrait:true,hold:12};
 if(!reset)try{Object.assign(p,JSON.parse(localStorage.getItem(personKey())||"{}"))}catch{}
 for(const k of Object.keys(p)){const el=$("sp-"+k);if(k==="portrait")el.checked=p[k];else el.value=p[k]}
 }
 $("who").onchange=()=>{speakerLoad();preview()};
 $("sp-reset").onclick=()=>{cancel();speakerLoad(true);preview()};
 const micActive=installDeck(d,api,()=>project,cancel,feedback);
 const audioCmd=(mode)=>api.send("ceremony",{mode,confirm:true,enabled:micActive()||$("duck7").getAttribute("aria-pressed")==="true",ceremony:{project,volume:num("gain7")}});
 $("stop7").onclick=()=>{cancel();audioCmd("stop")};
 $("fade7").onclick=()=>{cancel();audioCmd("fade")};
 $("gain7").oninput=()=>$("sound-percent").textContent=val("gain7")+"٪";
 $("gain7").onchange=()=>audioCmd("mix");
 $("duck7").onclick=()=>{cancel();$("duck7").setAttribute("aria-pressed",String($("duck7").getAttribute("aria-pressed")!=="true"));audioCmd("mix")};
 $("hide7").onclick=()=>{cancel();api.send("hide",{kind:"lower"})};
 let checkingLine=false,showSlot="intro";
 const showNames={intro:"افتتاحیه",break:"میان‌برنامه",outro:"اختتامیه"};
 const showLengths={intro:24,break:60,outro:32};
 function showPreview(){
  const name=showNames[showSlot];
  $("monitor-name").textContent="پیش‌نمایش خصوصی • "+name;
  $("caption6").textContent="برای تغییر موسیقی، «انتخاب موسیقی و شنیدن نمونه» را باز کنید.";
  $("go14").textContent="پخش "+name;
  for(const b of d.querySelectorAll("[data-show]"))b.setAttribute("aria-pressed",String(b.dataset.show===showSlot));
  post({kind:"screen",full:true,mood:"festival-"+showSlot,heading:name,style:{enter:0,exit:0}});
 }
 for(const b of d.querySelectorAll("[data-show]"))b.onclick=()=>{cancel();media.stop();showSlot=b.dataset.show;$("manual14").open=false;showPreview()};
 $("restart14").onclick=()=>{cancel();media.stop();showPreview()};
 $("manual14").ontoggle=()=>{cancel();if(tab==="thanks"&&d.open)preview()};

 function fillTeams(){
   const b=board(),key=val("category"),team=$("team");
   team.replaceChildren();
   const selected=(b.rows||[]).map((r,i)=>({r,i})).filter(({r})=>!key||groupKeys[category(r)]===key);
   selected.forEach(({r,i},n)=>{
     const item=b.columns.map(c=>r.values[c.key]).filter(Boolean).join(" — ");
     const label=isFaculty(b)?groupLabels[category(r)]+"  •  ":"";
     team.add(new Option((n+1).toLocaleString("fa-IR")+"  "+label+item,i));
   });
   $("check-line").hidden=!isFaculty(b);
   $("advance").disabled=selected.length<2;
   checkingLine=false;
 }
 $("check-line").onclick=()=>{cancel();checkingLine=!checkingLine;preview()};
 $("hide-line").onclick=()=>{cancel();if(api.state()?.graphics?.ticker?.mood==="award-line")api.send("hide",{kind:"ticker"})};
 function preview(){
 if(!d.open)return;
 $("points").textContent=val("title-pt")+" px";
 $("vol-label").textContent=val("vol")+"%";
 $("caption6").textContent="";
 if(tab==="people"){
 const p=patch();
 $("font-pt").textContent=p.font+" px";$("width-pt").textContent=p.width+" px";
 if($("sp-hold").validity.valid)localStorage.setItem(personKey(),JSON.stringify(p));
 $("caption6").textContent="این تغییرها فقط برای معرفی در میز مراسم ذخیره می‌شوند.";
 post({kind:"lower",heading:p.name||"نام سخنران",subtitle:p.role,category:p.badge,detail:p.org,asset:p.portrait?person()?.logo:"",speaker:p,style:{...cfg.styles.lower,position:p.position,scale:1,fontSize:p.font,enter:650,exit:0}});
 return
 }
 if(tab==="movie")return;
 const o=opts();
 if(tab==="thanks"&&!$("festival14").hidden&&!$("manual14").open)return showPreview();
 if(tab==="thanks"){$("monitor-name").textContent="پیش‌نمایش میان‌پرده";post({kind:"screen",full:true,mood:"tribute",heading:o.heading,subtitle:o.subtitle,style:{enter:0,exit:0}});return}
 if(!board())return;
 $("check-line").textContent=checkingLine?"بازبینی جدول":"بازبینی زیرنویس";
 $("monitor-name").textContent=checkingLine?"پیش‌نمایش خصوصی زیرنویس":"پیش‌نمایش خصوصی جدول";
 if(checkingLine && isFaculty(board())){
   const row=board().rows[o.row];
   if(!row)return;
   $("caption6").textContent=$("team").selectedOptions[0].textContent;
   post({kind:"ticker",mood:"award-line",heading:row.values.team,category:board().name,detail:row.badge,asset:o.accent,style:{...cfg.styles.ticker,position:"bottom-center",scale:1,enter:0,exit:0}});
   return;
 }
 const g=buildPreviewGraphic(cfg,"results",{index:num("faculty"),mode:o.winners?"winners":""});
 const count=Math.ceil((g.board.rows?.length||0)/Math.max(1,o.page));
 if($("fixed").options.length!==count+1){
 $("fixed").replaceChildren(new Option("چرخش خودکار","0"));
 for(let i=1;i<=count;i++)$("fixed").add(new Option("ثابت • "+i,i))
 }
 g.resultGroup=o.resultGroup;g.fixedPage=num("fixed");
 g.board={...g.board,pageSize:o.page,autoCycle:true,layout:o.layout,accent:o.accent,cycleSeconds:o.cycle};
 g.look={...g.look,titleSize:o.title,accentColor:o.accent};g.style={...g.style,enter:0};post(g);
 $("caption6").textContent=$("team").selectedOptions[0]?.textContent||"";
 if($("rows").validity.valid&&$("period").validity.valid&&o.page&&o.cycle)localStorage.setItem(key(),JSON.stringify({accent:o.accent,page:o.page,cycle:o.cycle,layout:o.layout,title:o.title}));
 }
 frame.onload=preview;
 function load(){
 const b=board();$("team").replaceChildren();
 if(!b){feedback("برای این پروژه ابتدا در تنظیمات جدول نتایج بسازید.");return}
 let p={};try{p=JSON.parse(localStorage.getItem(key())||"{}")}catch{}
 const official=isFaculty(b);
 $("best").closest("label").hidden=official;
 $("category-wrap").hidden=!official;
 if(official)groupOptions($("category"),b);
 else $("category").replaceChildren();
 for(const id of ["arrange","rows","period","title-pt","fixed"])$(id).closest("label").hidden=official;
 $("hue").value=p.accent||(official&&b.accent)||palette[num("faculty")%palette.length];
 $("rows").value=p.page||Math.min(12,b.pageSize||6);$("period").value=p.cycle||Math.min(60,b.cycleSeconds||8);$("title-pt").value=p.title||68;
 $("arrange").value=p.layout||b.layout||"auto";
 $("best").checked=false;$("fixed").value="0";
 fillTeams();
 preview()
 }
 function cancel(){d.querySelector("footer").hidden=true;$("send6").onclick=null};
 function select(t){
 cancel();tab=t;$("audio-settings").open=false;d.querySelector("aside").scrollTop=0;d.querySelector("section").scrollTop=0;media.stop();video.pause();feedback("");
 for(const b of d.querySelectorAll("[data-tab]")){b.setAttribute("aria-pressed",b.dataset.tab===t);$(b.dataset.tab).hidden=b.dataset.tab!==t}
 frame.hidden=t==="movie";video.hidden=!frame.hidden;
 $("monitor-name").textContent=t==="people"?"پیش‌نمایش خصوصی معرفی":t==="movie"?"بازبینی بی‌صدا":t==="thanks"?"پیش‌نمایش میان‌پرده":"پیش‌نمایش خصوصی جدول";
 preview()
 }
 d.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>select(b.dataset.tab));
 palette.forEach(c=>{const b=document.createElement("button");b.style.background=c;b.title=c;b.onclick=()=>{cancel();$("hue").value=c;preview()};$("swatches").append(b)});
 $("advance").onclick=()=>{cancel();checkingLine=isFaculty(board());if($("team").options.length)$("team").selectedIndex=($("team").selectedIndex+1)%$("team").options.length;preview()};
 $("preset").onchange=()=>{const pair=[["سپاس از همراهی شما","با قدردانی از داوران، استادان و همهٔ تیم‌های شرکت‌کننده"],["تا لحظاتی دیگر","با ادامهٔ اعلام نتایج همراه شما هستیم"],["به برگزیدگان تبریک می‌گوییم","با آرزوی موفقیت در مرحلهٔ نهایی جشنواره"]][numIndex()];$("salute").value=pair[0];$("credit").value=pair[1];preview()};
 function numIndex(){return $("preset").selectedIndex}
 d.oninput=e=>{cancel();if(e.target.id==="category")fillTeams();if(e.target.id==="team")checkingLine=isFaculty(board());if(!["faculty","import-film","films","who","gain7"].includes(e.target.id))preview()};
 $("faculty").onchange=load;
 const setFilm=()=>{ready=false;video.pause();video.removeAttribute("src");if(val("films"))video.src=media.url(val("films"));video.load()};
 video.onloadedmetadata=()=>{ready=Number.isFinite(video.duration)&&video.duration>=.5&&video.duration<=7200;feedback(ready?Math.ceil(video.duration)+" ثانیه • آمادهٔ بازبینی":"مدت مجاز نیم ثانیه تا دو ساعت")};
 video.onerror=()=>{ready=false;feedback("ویدیو قابل پخش نیست. کدک فایل را بررسی کنید.")};
 $("films").onchange=setFilm;
 $("audio-settings").ontoggle=()=>{if($("audio-settings").open)d.querySelector("aside").scrollTop=0;else $("audition").pause()};
 const media=mediaLibrary(d,()=>project,feedback,cancel);
 function status(){
 const s=api.state();
 if(!api.online()||project!==s?.activeProjectId){d.close();return}
 const m=s.music;
 if(m&&document.activeElement!==$("gain7")&&Number(val("gain7"))!==m.volume){$("gain7").value=m.volume;$("gain7").oninput()}
 $("fx9").disabled=!s.fx;
 $("fx9").textContent=s.fx?"قطع "+tracks[s.fx.track].split(" • ")[0]:"قطع افکت";
 const lowered=m?.duck||(s.graphics?.lower&&!Object.values(s.graphics).some(g=>g.full));
 $("sound-status").textContent=m?(tracks[m.track]||"موسیقی شخصی")+" • "+(m.end?Math.max(0,Math.ceil((m.end-Date.now())/1000))+" ثانیه":"تکرار")+(m.fading?" • محو":lowered?" • گفت‌وگو":""):"موسیقی مراسم";
 $("hide-line").disabled=s.graphics?.ticker?.mood!=="award-line";
 const a=Object.values(s.graphics||{}).find(g=>g.full||g.kind==="lower"||g.mood==="award-line");
 $("air-status").textContent=(a?.mood==="film"?"ویدیو • "+Math.max(0,Math.ceil((a.end-Date.now())/1000))+" ثانیه":a?.heading||"دوربین")+"  ·  OBS × "+(s.overlays||0);
 if(a?.mood==="festival-break")$("air-status").textContent="میان‌برنامه • "+(m?.loop?"موسیقی تکرارشونده":"در حال نمایش");
 else if(a?.mood?.startsWith("festival-")){
   const left=showLengths[a.mood.slice(9)]-Math.floor((Date.now()-a.start)/1000);
   $("air-status").textContent=a.heading+"  •  "+(left>0?left.toLocaleString("fa-IR")+" ثانیه":"قاب پایانی")+"  •  OBS × "+(s.overlays||0);
 }
 $("lcd-state").textContent="LCD   •   "+(s.lcd?.heading||"مشکی")
 }
 d.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{
 cancel();const mode=b.dataset.go;
 if(mode==="clear"){video.pause();media.stop();api.clear();return}
 const index=mode==="speaker"?num("who"):num("faculty"),ceremony={...opts(),fixedPage:num("fixed")},target=val("films");
 if(mode==="speaker"){
 ceremony.speaker=patch();
 if(!ceremony.speaker.name.trim()||!$("sp-hold").reportValidity())return feedback("نام و زمان نمایش را بررسی کنید.");
 }
 const bundle=mode==="package";
 const slot=showSlot;
 if(bundle && $("manual14").open){$("manual14").open=false;return feedback("ابتدا پیش‌نمایش تیزر را بررسی کنید.")}
 const paired=$("paired7").checked&&mode==="tribute";
 const selected=bundle?($("score14").checked?media.cue(slot):null):mode==="play"||paired?media.cue(mode==="play"?b.dataset.track:mode==="intro"?"intro":"outro"):null;
 if((mode==="play"||paired||(bundle&&$("score14").checked))&&!selected)return feedback("تا آماده شدن موسیقی صبر کنید.");
 if(bundle){ceremony.mirror=$("lcd14").checked;ceremony.volume=selected?.volume||0;ceremony.duration=selected?.duration||0}
 if(mode==="play"){ceremony.volume=selected.volume;ceremony.duration=selected.duration;ceremony.loop=b.dataset.track==="break"}
 if(["both","board","line","lcd"].includes(mode)&&(!board()||!$("rows").reportValidity()||!$("period").reportValidity()))return feedback("جدول و تعداد ردیف‌ها را بررسی کنید.");
 if(mode==="film"&&(!target||!ready))return feedback("ابتدا یک فیلم قابل پخش انتخاب کنید.");
 const intro=cfg.slates?.findIndex(x=>x.mood==="results-teaser")??-1;
 if(mode==="intro"&&!$("intro-minutes").reportValidity())return;
 const seconds=Math.round(num("intro-minutes")*60);
 if(mode==="intro"&&intro<0)return feedback("تیزر نتایج در این پروژه تعریف نشده است.");
 const send=()=>{
 cancel();video.pause();media.stop();
 if(project!==api.state()?.activeProjectId||!api.online())return;
 if(selected){$("gain7").value=selected.volume;$("gain7").oninput()}
 if(bundle)return api.send("ceremony",{mode:"festival-"+slot,target:selected?.id||"",ceremony,confirm:true});
 if(mode==="intro")api.send("show",{kind:"screen",index:intro,seconds,countdownMode:"duration",modeText:$("timer-score").checked?"":"silent",confirm:true});
 else api.send("ceremony",{mode,index,ceremony,enabled:micActive()||$("duck7").getAttribute("aria-pressed")==="true",target:mode==="play"?selected.id:mode==="film"?target:"",confirm:true})
 if(paired)api.send("ceremony",{mode:"play",target:selected.id,enabled:false,confirm:true,ceremony:{project,volume:selected.volume,duration:selected.duration}});
 };
 if(["camera","black","lcd"].includes(mode)||$("direct8").checked)return send();
 const f=d.querySelector("footer");f.hidden=false;f.querySelector("span").textContent=b.textContent+" • "+(bundle?(selected?selected.name+" • "+selected.volume+"٪":"بی‌صدا")+(ceremony.mirror?" • LCD":""):mode==="speaker"?ceremony.speaker.name:mode==="play"?selected.name+" • "+ceremony.volume+"٪":mode==="film"?$("films").selectedOptions[0].textContent:mode==="line"?$("caption6").textContent:mode==="tribute"?ceremony.heading:mode==="intro"?val("intro-minutes")+" دقیقه":board().name+(ceremony.resultGroup?" • "+groupLabels[groupKeys.indexOf(ceremony.resultGroup)]:""));$("send6").onclick=send
 });
 $("cancel6").onclick=cancel;$("leave").onclick=()=>d.close();
 d.onclose=()=>{$("bank9").open=false;clearInterval(timer);media.stop();video.pause();video.removeAttribute("src");video.load();ready=false;$("films").value="";cancel();frame.src="about:blank"};
 const openDesk=(initial)=>{
 $("direct8").checked=false;
 if(!api.online()||!api.config())return;
 cfg=api.config();project=api.state().activeProjectId;
 $("festival14").hidden=cfg.brand?.builtInBrand!=="i2p";
 $("manual14").open=$("festival14").hidden;
 $("lcd14").checked=false;
 $("intro-minutes").value=String(Math.max(.1,Math.round((cfg.countdown?.seconds||300)/6)/10));
 $("who").replaceChildren(new Option("مجری • "+(cfg.presenter?.name||"معرفی جدید"),"-1"),...(cfg.guests||[]).map((g,i)=>new Option("مهمان • "+g.name,i)));speakerLoad();
 $("faculty").replaceChildren(...boards().map((b,i)=>new Option(b.name,i)));
 frame.src="/preview?bg=black&guides=0";
 d.showModal();load();select(initial||(boards().length?"scores":"people"));status();timer=setInterval(status,450);
 media.refresh().catch(e=>feedback(e.message))
 };
 document.getElementById("ceremony-open").onclick=()=>openDesk();
 document.querySelectorAll("[data-desk]").forEach(b=>b.onclick=()=>{openDesk(b.dataset.desk);if(b.dataset.sound){$("audio-settings").open=true;$("deck7").scrollIntoView({block:"nearest"})}});
});
