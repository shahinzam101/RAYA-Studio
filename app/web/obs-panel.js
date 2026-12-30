export const studioOBS={link:null,clock:null,source:()=>document.getElementById("ob-source")?.value||""};
function publish(link,clock){
  Object.assign(studioOBS,{link,clock});
  window.dispatchEvent(new Event("raya-record"));
}
import { createLink, grade } from "./obs-link.js";

export function obsPanel(host, onClock, onDisarm, available){
  const dialog=document.createElement("dialog");
  dialog.id="cc-obs";
  dialog.dir="rtl";
  dialog.setAttribute("aria-label","اتصال به OBS");
  dialog.innerHTML=`
    <header><strong>استودیوی رنگ ویدیو</strong><button id="ob-close">بستن</button></header>
    <section>
      <small>در OBS از Tools → WebSocket Server Settings سرور را روی پورت 4455 فعال کنید.</small>
      <div><input id="ob-pass" type="password" autocomplete="off" placeholder="رمز OBS برای همین اتصال" aria-label="رمز OBS">
      <button id="ob-connect" class="primary">اتصال به OBS</button></div>
      <output id="ob-status" role="status">قطع</output>
      <label><input id="ob-sync" type="checkbox" disabled> شروع و توقف زیرنویس همراه ضبط OBS</label>
      <small>با شروع ضبط، ورودی انتخابی شنیده می‌شود. برای ساخت فایل بدون نمایش روی تصویر، حالت بازبینی را نگه دارید. در زمان مکث، شنیدن هم متوقف می‌شود.</small>
    </section>
    <section>
      <header><strong>خروجی مشترک سوییچر</strong><button id="ob-refresh" disabled>بازخوانی ورودی‌ها</button></header>
      <select id="ob-source" aria-label="ورودی دوربین" disabled></select>
      <div id="ob-looks"></div><div><select style="display:none" id="ob-look" aria-label="طرح رنگ">
        <option value="warm">گرمای ملایم</option><option value="amber">کهربایی</option>
        <option value="clean">شفاف و طبیعی</option><option value="cool">سرد استودیویی</option>
        <option value="soft">پرترهٔ نرم</option><option value="mono">سیاه و سفید</option>
      <option value="lift">نور کم</option></select><label>شدت <output id="ob-value">۵۰٪</output></label></div>
      <input id="ob-strength" type="range" min="0" max="100" value="50" aria-label="شدت رنگ">
      <div class="ob-preview"><b id="ob-label">نمونهٔ آفلاین</b><canvas width="800" height="450" hidden></canvas>
        <label>مرز قبل و بعد<input id="ob-split" dir="ltr" type="range" min="0" max="100" value="42"></label>
        <input type="file" accept="video/*" id="ob-file" hidden>
        <button id="ob-video">انتخاب ویدیو</button><button id="ob-play" hidden>مکث</button><button id="ob-demo">نمونه</button>
        <button id="ob-shot" disabled>فریم OBS</button><button id="ob-before" disabled>مقایسه با نمونه</button></div>
      <small>سمت چپ تصویر اصلی است. پیش‌نمایش تقریبی است. اعمال روی تصویر فقط فیلتر ورودی OBS را تغییر می‌دهد.</small>
      <details><summary>تنظیم دقیق و ذخیرهٔ رنگ</summary><div id="ob-sliders"></div>
      <div><input id="ob-name" placeholder="نام تنظیم" maxlength="32"><button id="ob-save">ذخیره</button></div>
      <select id="ob-presets" aria-label="تنظیم‌های رنگ"></select></details>
      <small>فقط روی ورودی انتخابی در تمام صحنه‌های OBS اعمال و ذخیره می‌شود. برای سوییچر، رنگ همهٔ دوربین‌های همان ورودی تغییر می‌کند.</small>
      <div><button id="ob-apply" class="primary" disabled>اعمال روی تصویر</button><button id="ob-reset" disabled>حذف رنگ رایا</button></div>
      <output id="ob-result" role="status"></output>
    </section>`;
  document.body.append(dialog);
  const el=id=>dialog.querySelector("#ob-"+id);
  const toggle=host.querySelector("#cc-link");
  toggle.onclick=()=>{dialog.showModal();showDemo()};
  el("close").onclick=()=>dialog.close();
  dialog.onclose=()=>el("pass").value="";
  el("strength").oninput=()=>el("value").textContent=Number(el("strength").value).toLocaleString("fa")+"٪";
  const knobs={temp:"گرمی",contrast:"کنتراست",saturation:"اشباع",brightness:"روشنایی",gamma:"گاما"};
  let sample=null, original=false;
  const values=()=>Object.fromEntries(Object.keys(knobs).map(k=>[k,+el(k).value]));
  function settings(){
    const g=grade(el("look").value,+el("strength").value);
    const v=values(), t=v.temp;
    const c=g.color_multiply;
    g.color_multiply=Math.max(0,(c&255)+Math.min(0,t))| (c&65280) | (Math.max(0,(c>>16)-Math.max(0,t))<<16);
    for(const k of ["contrast","saturation","brightness","gamma"])
      g[k]=Math.max(-1,(g[k]||0)+v[k]/(k==="brightness"?500:100));
    return g;
  }
  const canvas=dialog.querySelector("canvas");
  const demo=new Image(),movie=document.createElement("video");
  movie.muted=true;movie.loop=true;movie.playsInline=true;
  let timer,url;
  const art=dialog.querySelector(".ob-preview");
  dialog.querySelector("section").prepend(art);
  const looks=[
    ["warm","گرمای ملایم","گفت‌وگوی صمیمی","☀","#f9be7f"],
    ["amber","کهربایی","دکور چوبی","◈","#ffa358"],
    ["clean","شفاف","نور متعادل","✧","#6bdfc0"],
    ["cool","سرد","نور زرد شدید","❄","#7fbcff"],
    ["soft","پرتره","نور تند چهره","◑","#f5a5b8"],
    ["mono","سیاه و سفید","روایت مستند","◐","#acb6c8"],
    ["lift","روشن‌تر","نور کم","◒","#ccabff"]
  ];
  for(const [id,title,tip,glyph,tone] of looks){
    const b=document.createElement("button");
    b.dataset.look=id;
    b.innerHTML='<i style="color:'+tone+'">'+glyph+'</i><span>'+title+'<small> ('+tip+')</small></span>';
    b.onclick=()=>{el("look").value=id;el("look").onchange()};
    el("looks").append(b);
  }
  function unload(){
    clearInterval(timer);movie.pause();
    if(url){movie.removeAttribute("src");movie.load();URL.revokeObjectURL(url);url=null}
    el("play").hidden=true;
  }
  function showDemo(){
    unload();original=false;sample=demo;el("label").textContent="نمونهٔ آفلاین";
    if(!demo.src)demo.src="/static/podcast-demo.png";
    draw();
  }
  demo.onload=draw;
  el("demo").onclick=showDemo;
  el("split").oninput=()=>{original=false;draw()};
  el("video").onclick=()=>el("file").click();
  el("file").onchange=()=>{
    const file=el("file").files[0];if(!file)return;
    unload();movie.src=url=URL.createObjectURL(file);
    el("file").value="";
    movie.play().catch(()=>{if(url)el("label").textContent="پخش ویدیو ممکن نشد"});
  };
  movie.onerror=()=>{if(url){showDemo();el("label").textContent="فرمت پشتیبانی نشد • نمونهٔ آفلاین"}};
  movie.onplaying=()=>{
    sample=movie;original=false;el("label").textContent="ویدیوی محلی • بی‌صدا";
    el("play").hidden=false;el("play").textContent="مکث";
    clearInterval(timer);timer=setInterval(()=>{if(dialog.open&&!document.hidden)draw()},66);
  };
  el("play").onclick=()=>{if(movie.paused)movie.play();else{movie.pause();clearInterval(timer);el("play").textContent="ادامه"}};
  function draw(){
    const ctx=canvas.getContext("2d");
    canvas.hidden=!sample;el("before").disabled=!sample;
    el("before").textContent=original?"نمایش تغییر":"مقایسه با نمونه";
    for(const b of el("looks").children)if(b.ariaPressed!==String(b.dataset.look===el("look").value))b.ariaPressed=String(b.dataset.look===el("look").value);
    ctx.clearRect(0,0,800,450);
    if(sample===demo&&!demo.naturalWidth||sample===movie&&movie.readyState<2)return;
    if(!sample)return;
    const g=settings();
    ctx.filter=original?"none":"contrast("+(1+g.contrast)+") saturate("+(1+g.saturation)+") brightness("+(1+g.brightness+g.gamma*.4)+")";
    const width=sample.videoWidth||sample.naturalWidth,height=sample.videoHeight||sample.naturalHeight;
    const scale=Math.min(800/width,450/height),w=width*scale,h=height*scale;
    const paint=()=>ctx.drawImage(sample,(800-w)/2,(450-h)/2,w,h);
    paint();
    ctx.filter="none";
    if(!original){
      ctx.globalCompositeOperation="multiply";
      const c=g.color_multiply;
      ctx.fillStyle="rgb("+(c&255)+","+((c>>8)&255)+","+(c>>16)+")";
      ctx.fillRect((800-w)/2,(450-h)/2,w,h);
      ctx.globalCompositeOperation="source-over";
      const split=8*Number(el("split").value);
      ctx.save();ctx.beginPath();ctx.rect(0,0,split,450);ctx.clip();paint();ctx.restore();
      ctx.fillStyle="#ffffffcc";ctx.fillRect(split,0,2,450);
    }
  }
  for(const [key,name] of Object.entries(knobs)){
    const label=document.createElement("label");
    label.innerHTML=name+' <input id="ob-'+key+'" type="range" min="-40" max="40" value="0"><output>0</output>';
    el("sliders").append(label);
    el(key).oninput=()=>{label.lastChild.textContent=el(key).value;draw()};
  }
  el("look").onchange=()=>{for(const k of Object.keys(knobs)){el(k).value=0;el(k).oninput()}};
  el("strength").addEventListener("input",draw);
  el("before").onclick=()=>{original=!original;draw()};
  function presets(){
    let list=[];
    try{list=JSON.parse(localStorage.getItem("raya.looks")||"[]");if(!Array.isArray(list))list=[]}catch{}
    el("presets").replaceChildren(new Option("انتخاب تنظیم ذخیره‌شده",""),...list.map((x,i)=>new Option(x.name,i)));
    el("presets").onchange=()=>{
      const item=list[el("presets").value];if(!item)return;
      for(const k of ["look","strength",...Object.keys(knobs)]){el(k).value=item[k];el(k).oninput?.()}
      el("name").value=item.name;draw();
    };
    el("save").onclick=()=>{
      const name=el("name").value.trim();if(!name)return;
      try{
        localStorage.setItem("raya.looks",JSON.stringify([{name,look:el("look").value,strength:el("strength").value,...values()},...list.filter(x=>x.name!==name)].slice(0,40)));
        presets();el("presets").value="0";
      }catch{el("result").textContent="ذخیره نشد"}
    };
  }
  presets();
  el("shot").onclick=async()=>{
    const active=link,sourceName=el("source").value;
    el("shot").disabled=true;
    try{
      const {imageData}=await active.call("GetSourceScreenshot",{sourceName,imageFormat:"jpg",imageWidth:480});
      const img=new Image();img.src=imageData;await img.decode();
      if(link===active&&sourceName===el("source").value&&dialog.open){unload();el("label").textContent="فریم OBS";sample=img;original=false;draw()}
    }catch{el("result").textContent="نمونه دریافت نشد"}
    finally{buttons()}
  };
  dialog.addEventListener("close",()=>{unload();sample=null;draw()});
  let link, connected=false, busy=false, reading=false, version=0;
  function buttons(){
    el("sync").disabled=!connected;
    el("refresh").disabled=!connected||busy;
    el("source").disabled=!connected||busy;
    el("shot").disabled=el("apply").disabled=el("reset").disabled=!connected||busy||!el("source").value;
    document.getElementById("cc-follow").checked=el("sync").checked;
    toggle.textContent=el("sync").checked?"OBS • همگام":"ضبط و رنگ OBS";
  }
  function disarm(){
    if(el("sync").checked){
      el("sync").checked=false;
      onDisarm();
    }
    buttons();
  }
  function close(message="قطع"){
    if(!message||message==="قطع")dialog.close();
    const old=link;
    link=null; connected=false; reading=false; busy=false; version++;
    old?.close();publish(null,null);
    disarm();
    if(dialog.open)showDemo();el("source").replaceChildren();
    el("connect").textContent="اتصال به OBS";
    el("pass").disabled=false;el("pass").value="";
    el("status").textContent=message;
    el("result").textContent="";
  }
  async function read(){
    if(!connected||reading)return;
    const active=link, v=version;
    reading=true;
    const before=performance.now();
    try{
      const data=await active.call("GetRecordStatus");
      if(link!==active||v!==version)return;
      const {outputActive:running,outputPaused:paused,outputDuration:ms}=data;
      if(!Number.isFinite(ms)||ms<0||ms>8640000000000000||typeof running!=="boolean")throw Error();
      el("status").textContent=running?(paused?"مکث ضبط":"در حال ضبط")+" • "+new Date(ms).toISOString().slice(11,19):"متصل • منتظر ضبط";
      publish(link,{running,paused,ms,at:(before+performance.now())/2});
      if(el("sync").checked)onClock({running,paused,ms,at:(before+performance.now())/2});
    }catch{
      if(active===link)close("زمان ضبط در دسترس نیست. دوباره وصل شوید.");
    }finally{
      if(active===link){reading=false;if(v!==version)read()}
    }
  }
  function changed(){version++;read()}
  el("sync").onchange=()=>{
    if(el("sync").checked){
      if(!available()){
        el("sync").checked=false;
        el("status").textContent="ابتدا شنیدن دستی را متوقف کنید.";
        return;
      }
      changed();
    }else onDisarm();
    buttons();
  };
  async function color(action){
    if(!connected||busy)return;
    const active=link;
    busy=true;buttons();
    el("result").textContent="";
    try{
      const sourceName=el("source").value;
      const {inputs}=await active.call("GetInputList");
      if(link!==active)return;
      const list=inputs.filter(i=>["dshow_input","av_capture_input","v4l2_input","decklink-input","aja_source","ndi_source","ffmpeg_source","image_source"].includes(i.unversionedInputKind||i.inputKind));
      if(action==="refresh"){
        if(dialog.open)showDemo();el("source").replaceChildren(new Option(list.length?"دوربین یا ورودی تصویر را انتخاب کنید":"ورودی سازگار پیدا نشد",""),...list.map(i=>new Option(i.inputName,i.inputName)));
        return;
      }
      if(!list.some(i=>i.inputName===sourceName))throw Error();
      const target={sourceName,filterName:"RAYA • Podcast Color"};
      const {filters}=await active.call("GetSourceFilterList",{sourceName});
      const filter=filters.find(f=>f.filterName===target.filterName);
      if(filter&&filter.filterKind!=="color_filter_v2")throw Error();
      if(action==="reset"){
        if(filter)await active.call("RemoveSourceFilter",target);
      }else{
        const filterSettings=settings();
        if(filter){
          await active.call("SetSourceFilterSettings",{...target,filterSettings,overlay:true});
          if(!filter.filterEnabled)await active.call("SetSourceFilterEnabled",{...target,filterEnabled:true});
        }else await active.call("CreateSourceFilter",{...target,filterKind:"color_filter_v2",filterSettings});
      }
      if(link===active)el("result").textContent=action==="reset"?"رنگ رایا حذف شد.":"رنگ روی «"+sourceName+"» اعمال شد.";
    }catch{
      if(link===active)el("result").textContent="ورودی یا فیلتر سازگار در دسترس نیست. ورودی‌ها را بازخوانی کنید.";
    }finally{if(link===active){busy=false;buttons()}}
  }
  for(const action of ["apply","reset","refresh"])el(action).onclick=()=>color(action);
  el("source").onchange=()=>{if(sample!==movie)showDemo();el("result").textContent="";buttons()};
  el("connect").onclick=()=>{
    if(link)return close("ارتباط قطع شد.");
    el("status").textContent="در حال اتصال…";
    const active=link=createLink(el("pass").value,changed,()=>{
      if(active===link)close("اتصال قطع شد. پورت 4455 و رمز OBS را بررسی کنید.");
    });
    el("pass").value="";
    el("pass").disabled=true;
    el("connect").textContent="قطع اتصال";
    active.ready.then(()=>{
      if(link!==active)return;
      connected=true;buttons();read();color("refresh");
      active.timer=setInterval(read,2000);
    }).catch(()=>{});
  };
  window.addEventListener("pagehide",()=>close());
  return {disarm,close,armed:()=>el("sync").checked};
}
