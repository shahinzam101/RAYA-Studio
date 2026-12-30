import {checks} from "./podcast-check.js";
import {studioOBS} from "./obs-panel.js";
import {cues,report} from "./director.js";
import {icon} from "./studio-ui.js";

const panel = document.createElement("dialog");
panel.id = "podcast";
panel.dir = "rtl";
panel.setAttribute("aria-label", "استودیو پادکست");
panel.innerHTML = `
<header>
  <strong>استودیو پادکست</strong>
  <select id="pc-episodes" aria-label="انتخاب اپیزود"></select>
  <button id="pc-check">بررسی پیش از ضبط</button>
  <button id="pc-color">رنگ ویدیو · OBS</button>
  <button id="pc-focus">تمرکز</button>
  <button id="pc-caption">زیرنویس و SRT</button>
  <button id="pc-add">اپیزود جدید</button>
  <button id="pc-close">بستن</button>
</header>
<div class="pc-body">
  <section><b>مشخصات اپیزود</b>
    <div class="pc-row"><label>نام اپیزود<input id="pc-title" maxlength="60"></label>
      <button id="pc-remove" aria-label="حذف اپیزود">حذف</button></div>
    <label>موضوع گفت‌وگو<input id="pc-topic" maxlength="60" placeholder="موضوع این بخش از گفت‌وگو"></label>
    <div class="pc-row">
      <label>مجری<input id="pc-host" maxlength="60"></label>
      <label>مهمان<input id="pc-guest" maxlength="60" placeholder="نام و نام خانوادگی"></label>
    </div>
    <div class="pc-person">
      <input id="pc-role" aria-label="معرفی کوتاه مهمان" maxlength="100" placeholder="معرفی کوتاه مهمان">
      <select id="pc-guests" aria-label="انتخاب مهمان"></select>
      <button id="pc-add-guest">مهمان جدید</button>
      <button id="pc-drop-guest" title="حذف مهمان انتخاب‌شده">حذف مهمان</button>
    </div>
    <div class="pc-row"><b>یادداشت خصوصی مجری</b><button id="pc-tablet">اتصال تبلت</button></div>
    <textarea id="pc-notes" maxlength="12000" rows="5" aria-label="یادداشت خصوصی" placeholder="سؤال‌ها و نکات گفت‌وگو را اینجا بنویسید…"></textarea>
    <div class="pc-row"><small id="pc-saved"></small><button id="pc-send">ارسال به تله‌پرامپتر</button></div>
    <small role="status" id="pc-feedback"></small>
  </section>
  <article><div class="pc-row"><b>دستیار کارگردان</b><small id="pc-status"></small></div>
    <div class="pc-clock">
      <span id="pc-mode">زمان اپیزود</span><time dir="ltr">00:00:00</time>
      <div class="pc-row"><button id="pc-start">شروع تایمر</button><button id="pc-mark">ثبت لحظه</button>
      <button id="pc-reset">صفر کردن</button></div>
      <small id="pc-info">ضبط را در OBS کنترل کنید.</small>
    </div>
    <div id="pc-pads"></div>
    <div id="pc-track" dir="ltr"></div>
    <div id="pc-last" role="status">برای ثبت لحظه، تایمر یا ضبط OBS را شروع کنید.</div>
    <details><summary id="pc-count">لحظه‌ها</summary>
      <div class="pc-row"><label>قبل از لحظه (ثانیه)<input id="pc-pre" type="number" value="30" min="0" max="600"></label>
    <label>بعد از لحظه<input id="pc-post" type="number" value="15" min="0" max="600"></label></div>
    <ol></ol><div class="pc-row"><select aria-label="قالب خروجی" id="pc-file"><option value="txt">گزارش متنی</option><option value="csv">CSV</option><option value="json">JSON</option><option value="chapters">فصل‌ها</option></select><button id="pc-export">خروجی تدوین</button></div>
    </details>
  </article>
  <aside>
    <div class="pc-row"><b>پیش‌نمایش خصوصی</b><small id="pc-air"></small></div>
    <div class="pc-tabs">
      <button data-view="host">مجری</button><button data-view="guest">مهمان</button><button data-view="topic">موضوع</button>
    </div>
    <iframe title="پیش‌نمایش زیرنویس پادکست"></iframe>
    <div class="pc-row"><button id="pc-take" class="primary">پخش</button><button id="pc-hide">جمع کردن زیرنویس</button></div>
    <div id="pc-layer">
      <div class="pc-row"><b>گرافیک پخش</b><small id="pc-layer-state"></small></div>
      <select id="pc-kind" aria-label="لایهٔ پخش">
        <option value="info">اطلاعیه</option><option value="crawl">زیرنویس روان</option>
        <option value="instagram">اینستاگرام</option><option value="telegram">تلگرام</option><option value="website">وب‌سایت</option>
        <option value="event">لوگوی اصلی</option><option value="university">لوگوی دوم</option><option value="logos">هر دو لوگو</option><option value="qr">کد QR</option>
      </select>
      <input id="pc-copy" maxlength="240" aria-label="متن یا نشانی" placeholder="متن اطلاعیه را بنویسید">
      <div class="pc-tabs"><button id="pc-show">پخش لایه</button><button id="pc-clear">جمع کردن</button></div>
    </div>
    <div class="pc-row pc-audio"><b>مانیتور صدا</b><output id="pc-db" dir="ltr">—</output></div>
    <select id="pc-input" aria-label="ورودی صدا"></select>
    <div id="pc-meter" dir="ltr"></div>
    <div dir="ltr" class="pc-row"><small>−60</small><small>−36</small><small>−18</small><small>−6</small><small>0</small></div>
    <div class="pc-row"><small id="pc-signal">برای دیدن سطح صدا به OBS وصل شوید</small><button id="pc-test">تست ۱۰ ثانیه</button></div>
  </aside>
</div>
<dialog><p></p><button id="pc-confirm">تأیید</button> <button id="pc-cancel">انصراف</button></dialog>`;
document.body.append(panel);
panel.querySelector("strong").prepend(icon("podcast"));
const field = id => panel.querySelector("#pc-" + id);
const preview = panel.querySelector("iframe");
const confirmation = panel.querySelector("dialog");
const fields = ["title","topic","host","guest","role","notes"];
const badges = {host:"مجری",guest:"مهمان",topic:"موضوع گفت‌وگو"};
function format(ms) {
  const seconds = Math.floor(ms/1000);
  return [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60]
    .map(n => String(n).padStart(2,"0")).join(":");
}

window.addEventListener("raya-desk", ({detail:api}) => {
  let project, library, episode, timer, saving, painting, serial=0;
  let view="guest";
  let prepared = "";
  let previewReady = false;
  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }
  const storageKey = () => "raya.podcast." + project;
  const monitor=checks(panel,field);
  let take="",lastClock,obsLost=false;
  const manual = () => episode.duration + (episode.started ? Math.max(0,Date.now()-episode.started) : 0);
  const elapsed=()=> {
    const c=studioOBS.clock;
    return c?.running?Math.round(c.ms+(c.paused?0:Math.min(3500,performance.now()-c.at))):manual();
  };
  field("focus").onclick=()=>{
    const focused=panel.classList.toggle("focused");
    field("focus").textContent=focused?"نمای کامل":"تمرکز";
  };
  field("color").onclick=()=>{
    if(!ready())return;
    document.getElementById("captions-open").click();
    document.getElementById("captions").close();
    document.getElementById("cc-link").click();
  };
  const ready = () => api.online() && api.state().activeProjectId===project;
  function save() {
    clearTimeout(saving);
    try {
      localStorage.setItem(storageKey(), JSON.stringify(library));
      field("saved").textContent="ذخیره شد";
      return true;
    } catch {
      field("saved").textContent="ذخیره نشد؛ فضای ذخیره‌سازی را بررسی کنید.";
      return false;
    }
  }
  function ask(message, action) {
    confirmation.querySelector("p").textContent=message;
    field("confirm").onclick=()=>{confirmation.close();action()};
    field("cancel").onclick=()=>confirmation.close();
    confirmation.showModal();
    field("cancel").focus();
  }
  function create() {
    const host=episode?.host ?? api.config().presenter?.name ?? "";
    const title="اپیزود "+(++library.counter).toLocaleString("fa");
    library.episodes.push({title,host,guest:"",topic:"",role:"",notes:"",marks:[],duration:0,started:0});
    select(library.episodes.length-1);
    field("title").select();
  }
  function select(index) {
    library.index=index;
    episode=library.episodes[index];
    episode.guests ??= [{name:episode.guest, role:episode.role}];
    episode.guestIndex ??= 0;
    refreshGuests();
    layer();
    field("episodes").replaceChildren(...library.episodes.map((item,i)=>new Option(item.title || "بدون عنوان",i)));
    field("episodes").value=String(index);
    for(const key of fields) field(key).value=episode[key];
    field("feedback").textContent="";
    panel.querySelector("details").open=false;
    view=episode.guest?"guest":episode.topic?"topic":"host";
    field("pre").value=episode.pre??30;
    field("post").value=episode.post??15;
    field("last").textContent="برای ثبت لحظه، تایمر یا ضبط OBS را شروع کنید.";
    marks();
    paint();
    update();
    save();
  }
  function refreshGuests(){
    const list=episode.guests.map((person,i)=>new Option(person.name||"مهمان "+(i+1).toLocaleString("fa"),i));
    field("guests").replaceChildren(...list);
    field("guests").value=String(episode.guestIndex);
    field("drop-guest").hidden=list.length===1;
  }
  function changeGuest(index){
    episode.guestIndex=index;
    const person=episode.guests[index];
    field("guest").value=episode.guest=person.name;
    field("role").value=episode.role=person.role;
    view="guest";
    refreshGuests();
    paint();
    save();
  }
  field("guests").onchange=()=>changeGuest(Number(field("guests").value));
  field("add-guest").onclick=()=>{
    if(!episode.guest.trim()){field("guest").focus();return}
    episode.guests.push({name:"",role:""});
    changeGuest(episode.guests.length-1);
    field("guest").focus();
  };
  field("drop-guest").onclick=()=>ask("این مهمان از اپیزود حذف شود؟",()=>{
    if(episode.guests.length<2)return;
    episode.guests.splice(episode.guestIndex,1);
    changeGuest(0);
  });
  field("caption").onclick=()=>document.getElementById("captions-open").click();
  const social=["instagram","telegram","website"];
  const kind=()=>field("kind").value;
  const link=()=>api.config().links?.find(l=>l.platform===kind())?.value||"";
  function layer(){
    episode.copy??={};
    const input=field("copy");
    input.hidden=!social.includes(kind())&&!["info","crawl"].includes(kind());
    input.value=episode.copy[kind()]??(social.includes(kind())?link():"");
    input.placeholder=social.includes(kind())?"نشانی را بنویسید":"متن را بنویسید";
    field("layer-state").textContent=input.hidden?"از تنظیمات پروژه":"";
    field("show").disabled=!input.hidden&&!input.value.trim();
  }
  field("kind").onchange=layer;
  field("copy").oninput=()=>{
    episode.copy[kind()]=field("copy").value;
    field("show").disabled=!field("copy").value.trim();scheduleSave();
  };
  function layerKind(){
    if(field("copy").hidden)return kind();
    return social.includes(kind())&&field("copy").value.trim()===link()?"social":"message";
  }
  field("show").onclick=()=>{
    if(!ready())return;
    const k=kind(),type=layerKind(),text=field("copy").value.trim();
    if(type==="message"){
      if(!text)return;
      api.send("message",{mode:"take",message:{text,mode:k==="crawl"?"crawl":social.includes(k)?"popup":"bar",
        label:field("kind").selectedOptions[0].textContent,icon:social.includes(k)?k:"info",theme:"dark",lines:1,hold:12,speed:90}});
    }else api.send("show",{kind:type,mode:type==="social"?k:"",index:0,confirm:true});
    episode.lastLayer=type;
  };
  field("clear").onclick=()=>{
    if(!ready())return;
    const k=episode.lastLayer||layerKind();
    if(k==="message")api.send("message",{mode:"hide"});
    else api.send("hide",{kind:k});
    episode.lastLayer=null;
  };
  function marks() {
    field("count").textContent="لحظه‌های ثبت‌شده ("+episode.marks.length.toLocaleString("fa")+")";
    field("export").disabled=!episode.marks.length;
    const list=panel.querySelector("ol");
    list.replaceChildren();
    field("track").replaceChildren();
    episode.marks.forEach((mark,i)=>{
      const row=document.createElement("li");
      const time=document.createElement("span");
      time.dir="ltr";
      time.textContent=format(mark.ms);
      if(mark.to!=null)time.textContent=format(mark.from??mark.ms)+" – "+format(mark.to);
      const tag=document.createElement("small");
      const cue=cues.find(c=>c[0]===mark.kind)||cues[6];
      tag.textContent=(mark.take||"دستی")+" • "+cue[1];tag.style.color=cue[2];
      if((mark.take||"")===take){
        const dot=document.createElement("i");
        dot.style.background=cue[2];dot.dataset.ms=mark.ms;
        dot.title=cue[1]+" • "+time.textContent;
        field("track").append(dot);
      }
      const input=document.createElement("input");
      input.value=mark.text;
      input.maxLength=120;
      input.setAttribute("aria-label","شرح لحظه");
      input.oninput=()=>{mark.text=input.value;scheduleSave()};
      const remove=document.createElement("button");
      remove.textContent="حذف";
      remove.onclick=()=>{episode.marks.splice(i,1);marks();save()};
      row.append(time,tag,input,remove);
      list.prepend(row);
    });
  }
  function scheduleSave(){
    clearTimeout(saving);
    field("saved").textContent="در حال ذخیره…";
    saving=setTimeout(save,350);
  }
  function lower() {
    return {
      name:episode[view].trim(),role:view==="guest"?episode.role:view==="topic"?"":episode.title,
      badge:badges[view],org:"",accent:view==="guest"?"#ffc387":"#66edda",
      position:view==="topic"?"bottom-center":view==="guest"?"bottom-left":"bottom-right",
      width:view==="topic"?1060:840,font:46,hold:12,portrait:false,
      variant:"night",face:"vazir",motion:"rise"
    };
  }
  function paint() {
    clearTimeout(painting);
    prepared = "";
    field("take").disabled = true;
    if(!panel.open || !ready()) return;
    const speaker=lower();
    for(const button of panel.querySelectorAll("[data-view]"))
      button.setAttribute("aria-pressed",String(button.dataset.view===view));
    field("take").textContent="پخش "+badges[view]+" · ۱۲ ثانیه";
    if(!previewReady)return;
    const cfg=api.config();
    const graphic={kind:"lower",id:++serial,start:Date.now(),end:0,heading:speaker.name,
      category:speaker.badge,subtitle:speaker.role,speaker,
      style:{...cfg.styles.lower,position:speaker.position,scale:1,fontSize:speaker.font,enter:350,exit:0}};
    preview.contentWindow.postMessage({type:"raya-preview",previewId:serial,snapshot:{now:Date.now(),brand:cfg.brand,
      graphics:speaker.name?{lower:graphic}:{},guides:false}},location.origin);
  }
  function update() {
    if(!panel.open||!episode)return;
    if(api.state()?.activeProjectId!==project){panel.close();return}
    monitor();
    const c=studioOBS.clock;
    if(lastClock?.running&&(!c?.running||c.ms+350<lastClock.ms)){
      const unfinished=episode.marks.find(m=>m.take===take&&m.kind==="retake"&&m.to==null);
      if(unfinished){unfinished.to=Math.max(unfinished.ms,lastClock.ms);save()}
      obsLost=!c;
      field("last").textContent=c?"ضبط OBS پایان یافت. زمان‌ها ذخیره شدند.":"ارتباط با OBS قطع شد. ضبط را بررسی کنید.";
      take="";marks();
    }
    if(c?.running&&(!lastClock?.running||c.ms+350<lastClock.ms)){
      if(episode.started){episode.duration=manual();episode.started=0}
      take="OBS "+(episode.series=(episode.series||0)+1);
      obsLost=false;field("last").textContent="ضبط آغاز شد • "+take;marks();save();
    }
    lastClock=c;
    const running=c?.running?!c.paused:Boolean(episode.started);
    setText(field("status"),c?.running?(c.paused?"مکث":"ضبط • "+take):c?"OBS متصل":obsLost?"اتصال قطع شد":"OBS آفلاین");
    field("status").classList.toggle("rec",!!c?.running&&!c.paused);
    setText(field("mode"),c?.running?"زمان ضبط OBS":"تایمر دستی");
    field("start").disabled=!!c?.running;
    for(const b of field("pads").children)b.disabled=!running;
    const length=Math.max(1000,elapsed());
    for(const dot of field("track").children)dot.style.left=Math.min(99.5,100*Number(dot.dataset.ms)/length)+"%";
    const time=panel.querySelector("time");
    setText(time,format(elapsed()));
    time.classList.toggle("running",running);
    setText(field("start"),c?.running?"کنترل در OBS":running?"مکث":episode.duration?"ادامه":"شروع تایمر");
    field("mark").disabled=!running;
    const openTake=episode.marks.some(m=>m.kind==="retake"&&(m.take||"")===take&&m.to==null);
    setText(field("pads").children[2].firstChild,openTake?"پایان برداشت":"برداشت مجدد");
    field("reset").disabled=!!c?.running||running||!episode.duration;
    field("remove").disabled=!!c?.running||running||library.episodes.length===1;
    field("episodes").disabled=field("add").disabled=!!c?.running||running;
    const active=api.state().graphics||{};
    const live=Object.keys(active).filter(k=>["social","event","university","message","qr"].includes(k));
    setText(field("layer-state"),live.length?live.length+" لایه روی تصویر":field("copy").hidden?"از تنظیمات پروژه":"");
    const current=api.state().graphics?.lower;
    setText(field("air"),!ready()?"قطع ارتباط":current?"روی آنتن • "+current.heading:"زیرنویس خاموش");
    field("hide").disabled=!ready()||!current;
    field("take").disabled=!ready()||!prepared;
  }
  window.addEventListener("raya-record",update);
  const keys={KeyC:"color",KeyG:"kind",KeyP:"check",KeyF:"focus",Enter:"show",Backspace:"clear",KeyL:"take"};
  for(const [key,id] of Object.entries(keys))field(id).title="Alt + "+key.replace("Key","");
  window.addEventListener("keydown",e=>{
    if(!panel.open||!panel.contains(e.target)||confirmation.open||!e.altKey||e.ctrlKey||e.shiftKey||e.repeat||!Object.hasOwn(keys,e.code))return;
    e.preventDefault();e.stopImmediatePropagation();
    const target=field(keys[e.code]);
    if(target===field("kind"))target.focus();else target.click();
  },true);
  field("close").onclick = () => panel.close();
  field("episodes").onchange=()=>select(Number(field("episodes").value));
  field("add").onclick=create;
  field("remove").onclick=()=>ask("این اپیزود همراه با یادداشت‌ها و زمان‌هایش حذف شود؟",()=>{
    library.episodes.splice(library.index,1);
    select(Math.max(0,library.index-1));
  });
  field("start").onclick=()=>{
    if(episode.started){episode.duration=elapsed();episode.started=0}
    else episode.started=Date.now();
    update();save();
  };
  field("reset").onclick=()=>ask("تایمر و لحظه‌های دستی پاک شوند؟ زمان‌های OBS حفظ می‌شوند.",()=>{
    episode.duration=0;episode.marks=episode.marks.filter(m=>m.take);marks();update();save();
  });
  for(const k of ["pre","post"])field(k).onchange=()=>{
    episode[k]=Math.max(0,Math.min(600,Math.round(+field(k).value)));
    field(k).value=episode[k];save();
  };
  function record(index){
    if(field("mark").disabled)return;
    const [kind,name]=cues[index],ms=elapsed();
    const open=episode.marks.find(m=>m.take===take&&m.kind==="retake"&&m.to==null);
    if(kind==="retake"&&open)open.to=ms;
    else{
      const m={kind,take,ms,text:episode.topic||name};
      if(kind==="highlight"){
        m.from=Math.max(0,ms-(episode.pre??30)*1000);
        m.to=ms+(episode.post??15)*1000;
      }
      episode.marks.push(m);
    }
    marks();
    const ok=save();
    field("last").textContent=(ok?"":"ذخیره نشد • ")+format(ms)+"   /   "+(kind==="retake"?(open?"پایان برداشت":"شروع برداشت • دوباره بزنید تا تمام شود"):name);
    if(kind==="note"){panel.querySelector("details").open=true;panel.querySelector("ol input").select()}
    update();
  }
  cues.forEach(([,name,color],i)=>{
    const b=document.createElement("button");
    b.style.setProperty("--tone",color);
    b.innerHTML=name+"<kbd>Alt "+(i+1)+"</kbd>";
    b.onclick=()=>record(i);
    field("pads").append(b);
  });
  window.addEventListener("keydown",e=>{
    if(!panel.open||!panel.contains(e.target)||confirmation.open||!e.altKey||e.ctrlKey||e.shiftKey||!/^Digit[1-8]$/.test(e.code))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)record(Number(e.code.slice(-1))-1);
  },true);
  field("mark").onclick=()=>record(0);
  field("export").onclick=()=>{
    const mode=field("file").value;
    const text=report(episode.marks,mode,format);
    if(!text){field("last").textContent="هنوز فصلی ثبت نشده است.";return}
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob(["\ufeff"+text],{type:"text/plain;charset=utf-8"}));
    link.download="episode-"+(library.index+1)+"."+(mode==="chapters"?"txt":mode);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  for(const key of fields) field(key).oninput=()=>{
    episode[key]=field(key).value;
    if(key==="guest"||key==="role"){
      episode.guests[episode.guestIndex]={name:episode.guest,role:episode.role};
      refreshGuests();
    }
    if(key==="title")field("episodes").selectedOptions[0].textContent=episode.title||"بدون عنوان";
    scheduleSave();
    if(key==="notes")return;
    if(key==="role")view="guest";
    if(Object.hasOwn(badges,key))view=key;
    serial++;
    prepared="";
    field("take").disabled=true;
    clearTimeout(painting);
    painting=setTimeout(paint,220);
  };
  panel.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{view=b.dataset.view;paint()});
  field("take").onclick=()=>{
    if(!ready()||!prepared||prepared!==JSON.stringify(lower()))return;
    api.send("ceremony",{mode:"speaker",index:-1,confirm:true,ceremony:{project,speaker:lower()}});
  };
  field("hide").onclick=()=>{if(ready())api.send("hide",{kind:"lower"})};
  field("tablet").onclick=()=>window.openTablet();
  field("send").onclick=async()=>{
    const script=episode.notes.trim();
    if(!script||!ready()){field("feedback").textContent="متن و اتصال رایا را بررسی کنید.";return}
    const item=episode;
    field("send").disabled=true;
    try {
      const result=await fetch("/api/tablet",{method:"POST",headers:{"X-RAYA-Control":"1","Content-Type":"application/json"},
        body:JSON.stringify({action:"send",project,script})});
      if(item===episode) field("feedback").textContent=result.ok?"متن برای نمایش مجری ثبت شد.":"ارسال انجام نشد.";
    } catch {field("feedback").textContent="ارتباط با رایا قطع شد."}
    finally {field("send").disabled=false}
  };
  preview.onload=()=>{
    if(!panel.open)return;
    previewReady=true;
    paint();
  };
  window.addEventListener("message",event=>{
    if(!panel.open || event.source!==preview.contentWindow || event.origin!==location.origin ||
       event.data?.type!=="raya-preview-painted") return;
    if(event.data.previewId!==serial||!event.data.state?.activeCount)return;
    if(!episode[view].trim())return;
    prepared=JSON.stringify(lower());
    field("take").disabled=!ready();
  });
  document.addEventListener("click",event=>{
    if(!event.target.closest("#podcast-open")||panel.open||!api.online()||!api.config())return;
    if(project!==api.state().activeProjectId){lastClock=null;take=""}
    project=api.state().activeProjectId;
    episode=null;
    try {
      library=JSON.parse(localStorage.getItem(storageKey())||'{"episodes":[],"counter":0}');
      if(!Array.isArray(library.episodes) || !library.episodes.every(item=>
        fields.every(key=>typeof item?.[key]==="string") && Array.isArray(item.marks) &&
        Number.isFinite(item.duration) && Number.isFinite(item.started)))throw Error();
      if(!library.episodes[library.index])library.index=0;
    } catch {window.alert("کتابخانهٔ پادکست خوانده نشد.");return}
    panel.showModal();
    preview.src="/preview?bg=black&guides=0";
    if(library.episodes.length)select(library.index);
    else create();
    timer=setInterval(update,500);
  });
  panel.onclose=()=>{
    clearInterval(timer);clearTimeout(painting);
    previewReady=false;prepared="";save();preview.src="about:blank";
  };
  window.addEventListener("pagehide",()=>{if(panel.open)save()});
});

