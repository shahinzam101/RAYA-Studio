import {roadmap, blank} from "./slides.js";
import {facultyScript,isFaculty,groupKeys,groupLabels,groupSize} from "./faculty.js";
import {monitor} from "./stage.js";
import {uploadAsset,listAssets} from "./api.js";

const templates = ["عنوان","سه مسیر","آمار","نمونهٔ اولیه","توسعهٔ محصول","عدد بزرگ","نمایشگاه","نقشهٔ راه"];
const layouts = {full:"تمام‌صفحه",left:"اسلاید چپ",right:"اسلاید راست",camera:"فقط دوربین",lcd:"فقط LCD"};
const limits = {title:160,body:2000,date:200,stats:100,image:1024,notes:3000,script:6000};
const server = document.querySelector('meta[name="raya-server-url"]')?.content || location.origin;
const url = new URL("/present",server).href;
const digits = n => Number(n).toLocaleString("fa-IR");
const service = () => window.go?.desktop?.Service;

function normalizeSlide(raw) {
  const slide={template:Number(raw.template)};
  if(!Number.isInteger(slide.template)||!templates[slide.template-1]) throw Error("قالب ناشناخته");
  for(const [key,max] of Object.entries(limits)){
    const value=raw[key]??"";
    if(typeof value!=="string"||value.length>max) throw Error("متن اسلاید نامعتبر یا بیش از حد طولانی است.");
    slide[key]=value;
  }
  if(slide.image && !/^\/media\/[\w.%-]+\.(png|jpe?g|webp)$/i.test(slide.image)) throw Error("تصویر باید از رسانه‌های محلی رایا انتخاب شود.");
  return slide;
}
function deck(raw) {
  if(typeof raw.name!=="string"||!raw.name.trim()||raw.name.length>150||!Array.isArray(raw.slides)||!raw.slides.length||raw.slides.length>100)
    throw Error("نام ارائه یا تعداد اسلایدها معتبر نیست.");
  const slides=raw.slides.map(normalizeSlide);
  const index=Number.isInteger(raw.index)&&slides[raw.index]?raw.index:0;
  return {name:raw.name,slides,index};
}

window.addEventListener("raya-desk",({detail:api})=>{
  const d=document.createElement("dialog");
  d.id="present-desk";
  d.dir="rtl";
  d.innerHTML=`
  <header>
    <strong dir="ltr">RAYA Present</strong>
    <select id="decks" aria-label="انتخاب ارائه"></select>
    <button id="manage">مدیریت ارائه</button>
    <span id="saved" role="status"></span>
    <button id="tablet">مجری و تبلت</button>
    <button id="output">خروجی</button>
    <button id="close">بستن</button>
  </header>
  <div class="p-work">
    <aside>
      <div class="p-line"><strong>اسلایدها</strong><small id="count"></small><button id="add">＋ افزودن</button></div>
      <progress id="progress"></progress>
      <div id="queue"></div>
      <div class="p-line"><button id="prev" title="Page Up">قبلی</button><button id="next" title="Page Down">بعدی</button></div>
    </aside>
    <main>
      <div id="result-parts" hidden>
        <span>پیش‌نمایش نتایج</span>
        <div id="part-buttons"></div>
        <button id="part-next">بخش بعدی</button>
      </div>
      <div class="p-screens">
        <section>
          <div class="p-line"><b class="p-preview" dir="ltr">PREVIEW</b><span id="pv-title"></span></div>
          <div id="present-preview" class="p-monitor"></div>
          <div class="p-line"><button id="edit">ویرایش</button><button id="animate">بازبینی حرکت</button></div>
        </section>
        <section>
          <div class="p-line"><b id="signal" dir="ltr">PROGRAM</b><span id="pg-title"></span></div>
          <iframe title="خروجی زندهٔ ارائه" id="program" class="p-monitor" tabindex="-1"></iframe>
          <div class="p-line"><button id="replay">تکرار</button><button id="pause">مکث</button><button id="black">سیاه</button><button id="off">قطع ارائه</button></div>
        </section>
      </div>
      <div class="p-line p-transport">
        <button id="take" title="Ctrl + Enter">پخش • TAKE</button>
        <button id="cut" title="Ctrl + Shift + Enter">برش • CUT</button>
        <label>انتقال <select id="speed"><option value="0.35">۰٫۳۵ ثانیه</option><option value="0.65">۰٫۶۵ ثانیه</option><option value="1">۱ ثانیه</option><option value="1.5">۱٫۵ ثانیه</option></select></label>
        <label><input id="light" type="checkbox"> سبک و ثابت</label>
      </div>
      <div class="p-line p-route">
        <strong id="routeTitle">نمای پخش</strong>
        <div id="layouts" class="p-line"></div>
        <label><input type="checkbox" id="lcd"> هم‌زمان روی LCD</label>
      </div>
      <small id="hint"></small>
      <div id="editor" hidden>
        <div class="p-line"><strong>ویرایش پیش‌نمایش</strong><button id="duplicate">تکثیر</button><button id="remove">حذف اسلاید</button><button id="done">پایان ویرایش</button></div>
        <div class="p-fields">
          <label>قالب<select id="template"></select></label>
          <label>عنوان<input id="title"></label>
          <label class="p-wide"><span id="bodyLabel"></span><textarea rows="4" id="body"></textarea></label>
          <label><span id="dateLabel"></span><textarea rows="2" id="date"></textarea></label>
          <label id="statsBox">اعداد با ویرگول<input id="stats"></label>
          <div class="p-line p-wide" id="assets"><select id="image" aria-label="تصویر محلی"></select><button id="upload">افزودن تصویر</button><input type="file" id="photo" accept=".jpg,.jpeg,.png,.webp" hidden></div>
        </div>
      </div>
      <div class="p-fields">
        <label>متن مجری هنگام پخش اسلاید<textarea id="script" rows="3" placeholder="با TAKE یا CUT به تله‌پرامپتر فرستاده می‌شود"></textarea></label>
        <label>یادداشت خصوصی اپراتور<textarea id="notes" rows="3" placeholder="فقط در این پنل"></textarea></label>
      </div>
      <small>بعدی و قبلی با Page Down و Page Up · پخش با Ctrl + Enter · برش با Ctrl + Shift + Enter</small>
    </main>
  </div>
  <dialog id="library">
    <h3>مدیریت ارائه</h3>
    <label>نام ارائه<input id="name" maxlength="150"></label>
    <div class="p-line"><button id="rename">تغییر نام</button><button id="create">ارائهٔ جدید</button><button id="clone">کپی ارائه</button></div>
    <div class="p-line"><button id="import">ورود JSON</button><button id="export">ذخیرهٔ JSON</button><button id="recover">بازیابی نسخهٔ قبل</button></div>
    <input id="file" type="file" accept=".json" hidden>
    <small>فایل شامل متن مجری و یادداشت‌هاست. تصویرها به کتابخانهٔ همین دستگاه ارجاع دارند.</small>
    <p role="status"></p><button class="dismiss">بستن</button>
  </dialog>
  <dialog id="links">
    <h3>خروجی ارائه</h3>
    <label>آدرس مستقل برای OBS • ۱۹۲۰ × ۱۰۸۰<input id="address" readonly dir="ltr"></label>
    <div class="p-line"><button id="copy">کپی آدرس</button><button id="fullscreen">باز کردن نمایشگر خارجی</button></div>
    <small>اگر /overlay در OBS فعال است، یک منبع کافی است. پنجرهٔ نمایشگر خارجی را به تلویزیون ببرید و برای تمام‌صفحه شدن دوبار کلیک کنید.</small>
    <p role="status"></p><button class="dismiss">بستن</button>
  </dialog>`;
  document.body.append(d);
  const $=id=>d.querySelector("#"+id);
  const on=(id,fn)=>$(id).onclick=fn;
  let resultsDeck,resultsVersion;
  let part="";
  const groupButtons=groupLabels.map((label,i)=>{
    const button=document.createElement("button");
    button.dataset.part=groupKeys[i]||"all";
    button.onclick=()=>choosePart(groupKeys[i]);
    $("part-buttons").append(button);
    return button;
  });
  function nextPart(){
    const board=selected().board;
    if(!board||!part)return;
    return groupKeys.slice(groupKeys.indexOf(part)+1).find(key=>groupSize(board,key)>0);
  }
  function choosePart(key){
    const slide=selected();
    if(!slide.board||!groupSize(slide.board,key))return;
    part=key;
    drawPreview();
    fill();
  }
  on("part-next",()=>choosePart(nextPart()||""));
  function previewSlide(){
    const slide=selected();
    if(!slide.board||!part)return slide;
    const script=slide.scripts[part]??facultyScript(slide.board,part);
    return {...slide,resultGroup:part,script};
  }
  function partTitle(slide){
    if(slide?.template!==9)return slide?.title;
    return groupLabels[groupKeys.indexOf(slide.resultGroup||"")]+" • "+slide.title;
  }
  let project,brand,key,library,current,layout,session,timer,painting,saveTimer;
  let previousState,previewCleanup;
  const thumbnails=new Map();
  const selected=()=>current.slides[current.index];
  const show=message=>{
    const child=d.querySelector("dialog[open] p");
    (child||$("saved")).textContent=message;
  };
  function read(value){
    const data=JSON.parse(value);
    const decks=data.decks.map(deck);
    if(!decks.length) throw Error();
    return {decks,index:decks[data.index]||data.index===-1?data.index:0,
      resultIndex:data.resultIndex, resultNotes:data.resultNotes,
      speed:["0.35","0.65","1","1.5"].includes(data.speed)?data.speed:"0.65",light:!!data.light};
  }
  function save(){
    clearTimeout(saveTimer);
    try{
      if(resultsDeck){
        library.resultIndex=resultsDeck.index;
        library.resultNotes=Object.fromEntries(resultsDeck.slides.map(s=>[s.stats,{notes:s.notes,scripts:s.scripts,script:s.script===facultyScript(s.board)?undefined:s.script}]));
      }
      const data=JSON.stringify(library);
      const old=localStorage.getItem(key);
      if(old!==data){
        if(old) localStorage.setItem(key+".backup",old);
        localStorage.setItem(key,data);
      }
      $("saved").textContent="ذخیره شد";
    }catch{show("ذخیره انجام نشد • خروجی JSON بگیرید")}
  }
  function later(){
    $("saved").textContent="در حال ذخیره";
    clearTimeout(saveTimer);
    saveTimer=setTimeout(save,350);
  }
  function drawPreview(play=false){
    previewCleanup?.();
    const slide=previewSlide();
    $("result-parts").hidden=!slide.board;
    if(slide.board){
      groupButtons.forEach((b,i)=>{
        const count=groupSize(slide.board,groupKeys[i]);
        b.disabled=!count;
        b.textContent=groupLabels[i]+"  "+digits(count);
        b.setAttribute("aria-pressed",String(groupKeys[i]===part));
      });
      $("part-next").disabled=nextPart()===undefined;
    }
    previewCleanup=monitor($("present-preview"),slide,{static:!play||library.light,brand,duration:Number(library.speed)});
    $("pv-title").textContent=partTitle(slide);
  }
  function paintThumb(button,index){
    const holder=button.querySelector(".p-thumb");
    thumbnails.get(holder)?.();
    thumbnails.set(holder,monitor(holder,current.slides[index],{brand,static:true}));
    button.lastChild.textContent=current.slides[index].title;
  }
  const visible=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const button=entry.target;
      if(entry.isIntersecting&&button.isConnected&&!thumbnails.has(button.querySelector(".p-thumb")))
        paintThumb(button,Number(button.dataset.index));
    }
  },{root:$("queue"),rootMargin:"200px"});
  function release(){
    visible.disconnect();
    for(const cleanup of thumbnails.values()) cleanup?.();
    thumbnails.clear();
    previewCleanup?.();
    previewCleanup=null;
  }
  function renderQueue(){
    release();
    const queue=$("queue");
    queue.replaceChildren();
    let drag;
    current.slides.forEach((slide,index)=>{
      const button=document.createElement("button");
      button.className="p-slide";
      button.dataset.index=index;
      const number=document.createElement("small");
      number.textContent=digits(index+1);
      const thumb=document.createElement("span");
      thumb.className="p-thumb";
      const title=document.createElement("span");
      title.textContent=slide.title;
      button.append(number,thumb,title);
      button.onclick=()=>select(index);
      button.draggable=current!==resultsDeck;
      button.ondragstart=e=>{drag=index;e.dataTransfer.setData("text/plain",String(index))};
      button.ondragend=()=>{drag=undefined};
      button.ondragover=e=>{if(drag!==undefined)e.preventDefault()};
      button.ondrop=e=>{
        e.preventDefault();
        if(drag===undefined||drag===index)return;
        const item=selected();
        current.slides.splice(index,0,current.slides.splice(drag,1)[0]);
        current.index=current.slides.indexOf(item);
        refresh();
      };
      queue.append(button);
      visible.observe(button);
    });
  }
  function fill(){
    const slide=previewSlide();
    for(const field of ["template","title","body","date","stats","notes","script"])$(field).value=slide[field];
    const tpl=slide.template;
    $("bodyLabel").textContent=tpl===2?"سه خط • هر مسیر با عنوان و توضیح جداشده با •":tpl===8?"چهار خط • تاریخ و رویداد را با • جدا کنید":"متن • هر مورد در یک خط";
    $("dateLabel").textContent=tpl===2?"مقصد":tpl===8?"جملهٔ پایانی":"تاریخ یا زیرعنوان";
    $("statsBox").hidden=![3,6].includes(tpl);
    if(slide.image&&![...$("image").options].some(o=>o.value===slide.image))$("image").add(new Option(slide.image.slice(7),slide.image));
    $("image").value=slide.image;
  }
  function select(index,store=true){
    if(!current.slides[index])return;
    current.index=index;
    if(!selected().board)part="";
    else if(!groupSize(selected().board,part))part="";
    const image=current.slides[index+1]?.image;
    if(image){
      const preload=new Image();
      preload.src=image;
      preload.decode().catch(()=>{});
    }
    const count=current.slides.length;
    $("count").textContent=digits(index+1)+" از "+digits(count);
    $("progress").max=count;
    $("progress").value=index+1;
    $("prev").disabled=index===0;
    $("next").disabled=index===count-1;
    $("remove").disabled=count===1;
    $("duplicate").disabled=$("add").disabled=count>=100;
    const rows=$("queue").children;
    for(const row of rows)row.setAttribute("aria-current",String(row===rows[index]));
    rows[index].scrollIntoView({block:"nearest"});
    fill();
    drawPreview();
    if(store)later();
  }
  function refresh(store=true){
    if(library.index===-1&&!resultsDeck)library.index=0;
    current=library.index===-1?resultsDeck:library.decks[library.index];
    for(const id of ["edit","add","manage"])$(id).hidden=current===resultsDeck;
    $("editor").hidden=true;
    $("decks").replaceChildren(...library.decks.map((item,i)=>new Option(item.name,i)));
    if(resultsDeck)$("decks").prepend(new Option(resultsDeck.name,"-1"));
    $("decks").value=library.index;
    $("speed").value=library.speed;
    $("light").checked=library.light;
    renderQueue();
    select(current.index,store);
  }
  function insert(item){
    current.slides.splice(++current.index,0,normalizeSlide(item));
    refresh();
    openEditor();
  }
  function openEditor(){
    $("editor").hidden=false;
    $("editor").scrollIntoView({block:"nearest"});
    $("title").focus();
  }
  on("edit",openEditor);
  on("done",()=>{$("editor").hidden=true;d.querySelector("main").scrollTop=0});
  on("add",()=>insert({...blank,title:"اسلاید تازه"}));
  on("duplicate",()=>insert(selected()));
  on("remove",()=>{
    if(current.slides.length<2)return;
    save();
    current.slides.splice(current.index,1);
    current.index=Math.min(current.index,current.slides.length-1);
    refresh();
    save();
  });
  on("next",()=>select(current.index+1));
  on("prev",()=>select(current.index-1));
  on("animate",()=>drawPreview(true));
  on("tablet",()=>window.openTablet());
  on("close",()=>d.close());
  on("manage",()=>{
    save();
    $("name").value=current.name;
    $("library").querySelector("p").textContent="";
    $("recover").disabled=!localStorage.getItem(key+".backup");
    $("library").showModal();
  });
  $("decks").onchange=()=>{
    library.index=Number($("decks").value);
    refresh();
  };
  function addDeck(item){
    const value=deck(item);
    library.index=library.decks.push(value)-1;
    refresh();
    save();
    $("library").close();
  }
  on("rename",()=>{
    if(!$("name").value.trim())return show("نام ارائه را وارد کنید");
    current.name=$("name").value.trim();
    refresh();
    $("library").close();
  });
  on("create",()=>addDeck({name:"ارائهٔ تازه",slides:[blank]}));
  on("clone",()=>addDeck({...current,name:("کپی "+current.name).slice(0,150)}));
  on("recover",()=>{
    try{
      library=read(localStorage.getItem(key+".backup"));
      refresh();
      save();
      $("library").close();
    }catch{show("نسخهٔ قبلی در دسترس نیست")}
  });
  on("import",()=>$("file").click());
  $("file").onchange=async e=>{
    const file=e.target.files[0],owner=session;
    e.target.value="";
    if(!file)return;
    if(file.size>3000000)return show("حداکثر حجم فایل ۳ مگابایت است.");
    try{
      const data=JSON.parse(await file.text());
      if(owner===session)addDeck(data);
    }catch{show("فایل ارائه معتبر نیست. داده‌های قبلی حفظ شد.")}
  };
  on("export",()=>{
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:"application/json"}));
    a.download=current.name.replace(/[\\/:*?"<>|]/g,"-")+".json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  });
  for(const button of d.querySelectorAll(".dismiss"))button.onclick=()=>button.closest("dialog").close();
  $("address").value=url;
  on("output",()=>{$("links").querySelector("p").textContent="";$("links").showModal()});
  on("copy",async()=>{
    try{
      if(service()?.CopyText)await service().CopyText(url);
      else await navigator.clipboard.writeText(url);
      show("کپی شد");
    }catch{$("address").select();show("برای کپی Ctrl + C را بزنید")}
  });
  on("fullscreen",async()=>{
    try{
      if(service()?.OpenExternalURL)await service().OpenExternalURL(url+"?full=1");
      else window.open(url+"?full=1","_blank","noopener");
    }catch{show("آدرس نمایشگر را در مرورگر باز کنید "+url+"?full=1")}
  });
  templates.forEach((name,i)=>$("template").add(new Option(name,i+1)));
  function edit(field){
    if(field==="script"&&selected().board&&part){
      selected().scripts[part]=$("script").value;
      later();
      return;
    }
    selected()[field]=field==="template"?Number($(field).value):$(field).value;
    if(field==="template")fill();
    later();
    if(field==="notes"||field==="script")return;
    clearTimeout(painting);
    painting=setTimeout(()=>{
      drawPreview();
      paintThumb($("queue").children[current.index],current.index);
    },180);
  }
  for(const field of ["template",...Object.keys(limits)]){
    if($(field).matches("input,textarea"))$(field).maxLength=limits[field];
    $(field).oninput=()=>edit(field);
  }
  on("upload",()=>$("photo").click());
  $("photo").onchange=async e=>{
    const file=e.target.files[0],item=selected(),owner=session;
    e.target.value="";
    if(!file)return;
    try{
      const response=await uploadAsset(file);
      if(owner!==session)return;
      item.image="/media/"+encodeURIComponent(response.asset);
      later();
      refresh();
    }catch(err){show(err.message)}
  };
  async function loadImages(){
    const owner=session;
    try{
      const data=await listAssets();
      if(session!==owner)return;
      for(const entry of Array.isArray(data)?data:data.assets||[]){
        if(entry.missing||!/[.](png|jpg|webp|jpeg)$/i.test(entry.name))continue;
        const path="/media/"+encodeURIComponent(entry.name);
        if(![...$("image").options].some(o=>o.value===path))$("image").add(new Option(entry.name,path));
      }
    }catch{show("کتابخانهٔ تصاویر در دسترس نیست")}
  }
  $("speed").onchange=()=>{library.speed=$("speed").value;later()};
  $("light").onchange=()=>{library.light=$("light").checked;drawPreview();later()};
  function online(){
    return api.online()&&api.state()?.activeProjectId===project;
  }
  function send(mode){
    if(!online())return show("اتصال یا پروژه تغییر کرد.");
    const {script,notes,board,scripts,...slide}=previewSlide();
    if(board&&resultsVersion!==api.state().configVersion&&["take","cut"].includes(mode))
      return show("نتایج تغییر کرده‌اند. پنل ارائه را دوباره باز کنید.");
    const present={slide,script,duration:Number(library.speed),layout,lcd:$("lcd").checked,light:library.light};
    if(["take","cut"].includes(mode)&&!slide.title.trim())return show("عنوان اسلاید را وارد کنید.");
    const fields={mode,target:project,confirm:true};
    if(mode==="take"||mode==="cut")fields.present=present;
    if(mode==="route")fields.present={layout,lcd:present.lcd};
    api.send("present",{...fields,index:current.index,configVersion:resultsVersion});
  }
  function chooseLayout(value){
    layout=value;
    for(const button of $("layouts").children)button.setAttribute("aria-pressed",String(button.dataset.layout===value));
    $("lcd").disabled=value==="lcd";
    $("hint").textContent=value==="lcd"?"اسلاید روی LCD دیده می‌شود. در OBS تصویر سوییچر نمایان است.":value==="camera"?"برای برگشت به اسلاید، نمای تمام‌صفحه یا چپ و راست را بزنید.":"جای تصویر سخنران با ورودی سوییچر در OBS پر می‌شود.";
  }
  for(const [id,title] of Object.entries(layouts)){
    const b=document.createElement("button");
    b.dataset.layout=id;
    b.textContent=title;
    b.onclick=()=>{chooseLayout(id);if(api.state()?.present)send("route")};
    $("layouts").append(b);
  }
  $("lcd").onchange=()=>{if(api.state()?.present)send("route")};
  for(const mode of ["take","cut","replay","off"])on(mode,()=>send(mode));
  on("pause",()=>send(api.state()?.present?.paused?"resume":"pause"));
  on("black",()=>send(api.state()?.present?.black?"restore":"black"));
  function update(){
    if(!online()){d.close();return}
    const live=api.state()?.present;
    const state=JSON.stringify([live?.id,live?.paused,live?.black,live?.layout,live?.lcd]);
    if(state===previousState)return;
    previousState=state;
    for(const id of ["pause","replay","black","off"])$(id).disabled=!live;
    $("signal").textContent=!live?"PROGRAM":live.black?"BLACK":live.layout==="camera"?"CAM":live.layout==="lcd"?"LCD":"ON AIR";
    $("signal").classList.toggle("p-live",!!live);
    $("pg-title").textContent=partTitle(live?.slide)||"آمادهٔ پخش";
    $("pause").textContent=live?.paused?"ادامه":"مکث";
    $("black").textContent=live?.black?"بازگردانی":"سیاه";
    $("routeTitle").textContent=live?"تغییر زندهٔ نما":"نمای پخش";
    if(live){
      $("lcd").checked=!!live.lcd;
      chooseLayout(live.layout);
    }
  }
  d.addEventListener("keydown",event=>{
    if(d.querySelector("dialog[open]")||event.isComposing)return;
    if(event.target.closest("input,textarea,select"))return;
    const key=event.key;
    if(selected().board&&["1","2","3","4"].includes(key)&&!event.altKey&&!event.ctrlKey&&!event.shiftKey){
      event.preventDefault();
      event.stopPropagation();
      choosePart(groupKeys[Number(key)-1]);
      return;
    }
    if(!["PageDown","PageUp"].includes(key)&&!(key==="Enter"&&event.ctrlKey))return;
    event.preventDefault();
    event.stopPropagation();
    if(event.repeat)return;
    if(key==="Enter")send(event.shiftKey?"cut":"take");
    else select(current.index+(key==="PageDown"?1:-1));
  });
  d.onclose=()=>{
    clearInterval(timer);clearTimeout(painting);
    save();session=null;
    release();$("program").src="about:blank";
  };
  document.addEventListener("click",event=>{
    if(!event.target.closest("#present-open")||d.open||!api.online()||!api.config())return;
    session=Symbol();
    previousState=null;
    project=api.state().activeProjectId;
    brand=api.config().brand;
    key="raya.present."+project;
    const seed=brand?.builtInBrand==="i2p"?roadmap:[blank];
    library={decks:[deck({name:seed===roadmap?seed[0].title:"ارائهٔ من",slides:seed})],index:0,speed:"0.65",light:false};
    $("saved").textContent="";
    try{
      const raw=localStorage.getItem(key);
      if(raw)library=read(raw);
    }catch{
      try{library=read(localStorage.getItem(key+".backup"));show("نسخهٔ پشتیبان بازیابی شد")}
      catch{show("ذخیرهٔ قبلی خوانده نشد")}
    }
    part="";
    resultsDeck=null;
    resultsVersion=api.state().configVersion;
    const boards=api.config().results||[];
    if(boards.length&&boards.every(isFaculty)){
      const slides=boards.map(board=>{
        const text=library.resultNotes?.[board.id];
        return {...blank,template:9,board,title:board.name,stats:board.id,
          notes:text?.notes||"",scripts:text?.scripts||{},script:text?.script??facultyScript(board)};
      });
      resultsDeck={name:"اعلام نتایج دانشکده‌ها",slides,index:slides[library.resultIndex]?library.resultIndex:0};
      if(library.resultIndex===undefined)library.index=-1;
    }
    $("image").replaceChildren(new Option("تصویر پیش‌فرض",""));
    $("lcd").checked=false;
    $("editor").hidden=true;
    chooseLayout("full");
    d.showModal();
    $("program").src="/present";
    refresh(false);
    update();
    loadImages();
    timer=setInterval(update,220);
  });
});

