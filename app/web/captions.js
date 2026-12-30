import { obsPanel } from "./obs-panel.js";
import { styleCaption } from "./caption-view.js";

const panel=document.createElement("dialog");
panel.id="captions";
panel.dir="rtl";
panel.setAttribute("aria-label","زیرنویس زنده");
panel.innerHTML=`
<header><strong>زیرنویس زنده</strong><small id="cc-state" role="status"></small><button id="cc-link">ضبط و رنگ OBS</button><button id="cc-close">بستن پنل</button></header>
<div class="cc-grid">
<section>
<div id="cc-preview"><span dir="auto" class="speech-line"></span></div>
<label>متن زیرنویس<textarea id="cc-text" rows="2" maxlength="140" placeholder="متن را بنویسید یا از گفتار بگیرید"></textarea></label>
<div class="cc-row"><button id="cc-take" class="primary">پخش زیرنویس</button><button id="cc-new">متن جدید</button><button id="cc-off">قطع زیرنویس</button></div>
<div class="cc-row"><label>طرح<select id="cc-theme"><option value="night">شب فیروزه‌ای</option><option value="gold">کهربایی</option><option value="paper">روشن</option><option value="plain">سفید با سایه</option></select></label>
<label>جای متن<select id="cc-position"><option value="auto">تطبیقی</option><option value="top">بالا</option><option value="bottom">پایین</option></select></label></div>
<div class="cc-row"><label>اندازه قلم <input id="cc-size" type="range" min="36" max="66" value="48"></label>
<label>زمان نمایش<select id="cc-hold"><option value="3">۳ ثانیه</option><option value="5" selected>۵ ثانیه</option><option value="8">۸ ثانیه</option><option value="12">۱۲ ثانیه</option></select></label></div>
<small>برای پخش یا اصلاح متن روی آنتن، Ctrl + Enter را بزنید.</small>
</section>
<aside>
<b>گفتار فارسی • پخش و ضبط</b>
<div class="cc-options">
<label><input type="checkbox" id="cc-visible"> نمایش خودکار روی تصویر</label>
<label><input type="checkbox" id="cc-auto"> ذخیرهٔ خودکار SRT در پایان</label>
<button id="cc-folder">انتخاب پوشه</button><small id="cc-path">پوشه انتخاب نشده</small>
<label><input type="checkbox" id="cc-follow"> شروع و توقف با ضبط OBS</label>
<small id="cc-result" role="status"></small></div>
<label>ورودی صدا<select id="cc-device"><option value="">ورودی پیش‌فرض سیستم</option></select></label>
<label hidden style="display:none">شیوهٔ پخش<select id="cc-mode"><option value="review">بازبینی قبل از پخش</option><option value="auto">پخش خودکار گفتار</option></select></label>
<div class="cc-row"><button id="cc-mic">شروع شنیدن</button><button id="cc-use">برداشتن متن</button></div>
<small id="cc-status">پردازش آفلاین با TinyASR</small>
<small id="cc-error" role="alert"></small>
<div id="cc-heard" dir="auto"></div>
<small>با بستن پنل، شنیدن ادامه دارد. دکمهٔ «قطع زیرنویس» میکروفون و پخش متن را متوقف می‌کند.</small>
<details><summary id="cc-count">متن‌های این جلسه</summary>
<label>برداشت<select id="cc-session"></select></label>
<label>جابجایی SRT به میلی‌ثانیه، مثبت برای تأخیر<input type="number" id="cc-shift" value="0" min="-10000" max="10000" step="10" dir="ltr"></label>
<div id="cc-recent"></div><button id="cc-save" disabled>اصلاح سطر انتخابی فقط در SRT</button>
<div class="cc-row"><button id="cc-srt">ذخیرهٔ SRT</button><button id="cc-clear">پاک کردن متن‌ها</button></div>
<small>در ضبط همگام، زمان‌ها از ابتدای ویدیو هستند. پیش از خروج از رایا فایل را ذخیره کنید.</small>
</details>
</aside>
</div>`;
document.body.append(panel);
const get=id=>panel.querySelector("#cc-"+id);
const formatTime=ms=>new Date(ms).toISOString().slice(11,23).replace(".",",");
const linesByProject=new Map();
const wordsText=words=>words.map((word,i)=>(i&&!word.join?" ":"")+word.text).join("").trim();
const shortLine=text=>text.length<=78?text:text.slice(-78).replace(/^\S+\s/,"").trim();

function segment(words,base) {
  const segments=[];
  let group=[];
  function flush(){
    if(!group.length)return;
    const start=base+Math.round(group[0].start*1000);
    const end=base+Math.round(group.at(-1).end*1000);
    const text=wordsText(group).replace(/\s+/g," ");
    if(text)segments.push({start,end:Math.max(start+200,end),text});
    group=[];
  }
  for(const word of words){
    if(group.length && (word.end-group[0].start>5 || wordsText(group).length+word.text.length>74))flush();
    group.push(word);
    if(/[.؟!…]$/.test(word.text))flush();
  }
  flush();
  return segments;
}

window.addEventListener("raya-desk",({detail:api})=>{
  let project, session, capture, selected, epoch, boot;
  const draining=new Set();
  let sessions, clock, recording=false, nextTake=false;
  let destination;
  const result=text=>get("result").textContent=text;
  const service=window.go?.desktop?.Service;
  async function folder(){
    try{
      const dir=service?await service.ChooseSubtitleFolder():await window.showDirectoryPicker({mode:"readwrite"});
      if(dir){destination=dir;get("path").textContent=dir.name||dir;get("auto").checked=true;result("پوشه برای این اجرا انتخاب شد")}
    }catch(error){if(error.name!=="AbortError")result("انتخاب پوشه ممکن نشد. از ذخیرهٔ دستی استفاده کنید.")}
    if(!destination)get("auto").checked=false;
  }
  get("folder").onclick=folder;
  get("auto").onchange=()=>{if(get("auto").checked&&!destination)folder()};
  get("visible").onchange=()=>get("mode").value=get("visible").checked?"auto":"review";
  get("mode").onchange=()=>get("visible").checked=get("mode").value==="auto";
  const follow=document.getElementById.bind(document,"ob-sync");
  get("follow").onchange=()=>{
    const box=follow();
    if(box.disabled){
      get("follow").checked=false;
      result("ابتدا OBS را وصل کنید و تیک شروع همراه ضبط را بزنید.");
      get("link").click();return;
    }
    if(box.checked!==get("follow").checked)box.click();
    get("follow").checked=box.checked;
  };
  function finalize(target){
    if(!target?.finishRequested||target.saved||[...draining].some(x=>x.target===target))return;
    target.finishRequested=false;
    if(!get("auto").checked||!destination)return;
    if(!target.lines.length){result("گفتاری برای ذخیره ثبت نشد.");return}
    target.saved=true;
    saveFile(target,true).catch(()=>{target.saved=false;result("ذخیره نشد. فایل را دستی بگیرید.")});
  }
  const obs=obsPanel(panel, updateClock, ()=>{
    const ending=recording;
    clock=null;recording=nextTake=false;
    if(capture?.obs&&!capture.finishing)stop(true);
    if(ending&&session?.obs){session.finishRequested=true;finalize(session)}
    controls();
  },()=>current()&&!capture);
  function choose(index){
    session=sessions[index];
    selected=null;
    get("text").value=get("heard").textContent="";
    get("session").replaceChildren(...sessions.map((s,i)=>new Option(s.name,i)));
    get("session").value=index;
    controls();preview();history();
  }
  function newSession(isObs){
    const name=isObs?"OBS • "+new Date().toLocaleTimeString("fa-IR"):"دستی";
    sessions.push({lines:[],origin:null,obs:isObs,name:(sessions.length+1)+" • "+name});
    choose(sessions.length-1);
  }
  get("session").onchange=()=>choose(Number(get("session").value));
  function updateClock(value){
    if(!current()){obs.disarm();return}
    if(value.running&&(!recording || (clock && value.ms+350<clock.ms))){
      nextTake=true;
      if(capture?.obs&&!capture.finishing)stop(true);
    }
    const ending=recording&&(!value.running||nextTake)&&session.obs;
    clock=value;
    recording=value.running;
    if(ending){
      if(capture?.obs&&!capture.finishing)stop(true);
      session.finishRequested=true;
      finalize(session);
    }
    if(!recording||value.paused){
      if(capture?.obs&&!capture.finishing)stop(true);
      if(!recording)nextTake=false;
    }else if(!capture){
      if(nextTake){newSession(true);nextTake=false}
      start(true);
    }else if(capture.obs&&capture.ready&&!capture.stopping){
      // Match future word times to the recording clock, keeping old cues stable.
      const pos=(capture.context.currentTime-capture.audioStart)*1000;
      const offset=value.ms+(performance.now()-value.at)-pos;
      if(Math.abs(offset-(capture.anchors.at(-1)?.offset??capture.base))>40)capture.anchors.push({pos,offset});
    }
    controls();
  }
  const settings=()=>({theme:get("theme").value,size:Number(get("size").value),
    position:get("position").value,hold:Number(get("hold").value)});
  const current=()=>api.online()&&project===api.state()?.activeProjectId&&boot===api.state()?.boot;
  const status=text=>get("status").textContent=text;
  const report=text=>get("error").textContent=text;
  const key=()=>"raya.caption.style."+project;
  function preview(){
    const text=get("text").value.trim();
    styleCaption(panel.querySelector(".speech-line"),{...settings(),text:text||"صدای شما، به زبان فارسی"});
    get("take").disabled=!text;
    get("save").disabled=!text||!selected||!session.lines.includes(selected);
    get("take").textContent=selected?"اصلاح و پخش":"پخش زیرنویس";
  }
  function controls(){
    for(const id of ["captions-open","pc-caption"]){
      const button=document.getElementById(id);
      if(button){
        button.dataset.active=String(!!capture);
        button.title=capture?"میکروفون زیرنویس فعال است":"زیرنویس زنده";
      }
    }
    get("mic").textContent=capture?"توقف شنیدن":"شروع شنیدن";
    get("mic").setAttribute("aria-pressed",String(!!capture));
    get("device").disabled=!!capture;
    get("mic").disabled=obs.armed()||!!capture?.finishing;
    get("session").disabled=!!capture||recording;
    get("clear").disabled=!!capture||recording||draining.size>0;
    get("srt").disabled=draining.size>0||!!capture?.finishing||!session?.lines.length;
  }
  function history(){
    get("count").textContent="متن‌های این جلسه ("+session.lines.length.toLocaleString("fa")+")";
    get("srt").disabled=draining.size>0||!!capture?.finishing||!session.lines.length;
    if(!panel.open||!panel.querySelector("details").open)return;
    const rows=session.lines.slice(-40).reverse().map(line=>{
      const button=document.createElement("button");
      button.textContent=formatTime(line.start).slice(0,8)+"  "+line.text;
      button.onclick=()=>{
        selected=line;
        get("mode").value="review";get("visible").checked=false;
        get("text").value=line.text;
        preview();
        get("text").focus();
      };
      return button;
    });
    get("recent").replaceChildren(...rows);
  }
  function send(text){
    if(!current()||api.state().captionEpoch!==epoch)return false;
    return api.send("caption",{mode:"show",confirm:true,caption:{...settings(),text,epoch,project}});
  }
  function take(){
    const text=get("text").value.trim();
    if(!text)return;
    if(!send(text)){report("اتصال یا پروژه تغییر کرده است. پنل را دوباره باز کنید.");return}
    if(selected && session.lines.includes(selected))selected.text=text;
    else if(!capture&&!session.obs){
      session.origin??=performance.now();
      const start=Math.round(performance.now()-session.origin);
      selected={text,start,end:start+settings().hold*1000};
      session.lines.push(selected);
    }
    history();preview();
  }
  function release(item){
    item.stream?.getTracks().forEach(track=>track.stop());
    item.node?.disconnect();
    item.context?.close().catch(()=>{});
    item.context=null;
  }
  // A paused take can still be decoding when OBS resumes. Keep the worker
  // bound to its original transcript, without a live microphone or overlay.
  function complete(item,failed=false){
    if(!draining.delete(item))return;
    clearTimeout(item.timeout);
    item.worker.terminate();
    finalize(item.target);
    if(failed)report("تکمیل بخشی از گفتار انجام نشد. فایل زیرنویس را بازبینی کنید.");
    if(!capture&&!draining.size)status("میکروفون خاموش است");
    controls();
  }
  function stop(finish=false){
    const item=capture;
    if(!item)return;
    item.stopping=true;
    release(item);
    if(finish && item.ready && !item.finishing){
      item.finishing=true;
      if(item.obs){
        capture=null;

        draining.add(item);
      }
      controls();
      if(item.loaded)item.worker.postMessage("finish");
      status("تکمیل متن…");
      item.timeout=setTimeout(()=>{
        if(item.obs)complete(item,true);
        else if(item===capture){stop();report("تکمیل آخرین گفتار بیش از حد طول کشید.")}
      },30000);
      return;
    }
    clearTimeout(item.timeout);
    item.worker?.terminate();
    capture=null;
    if(item.finishing&&!item.obs){item.target.finishRequested=true;finalize(item.target)}
    if(item.obs && !finish && !item.finishing && obs.armed())obs.disarm();
    status("میکروفون خاموش است");
    controls();
  }
  function off(){
    if(capture&&!capture.finishing)stop(true);obs.disarm();
    get("mode").value="review";get("visible").checked=false;
    if(current())api.send("caption",{mode:"off",caption:{project,epoch:api.state().captionEpoch}});
  }
  function recognize(item,events){
    for(const event of events){
      let text="";
      if(event.type==="partial"){
        text=wordsText([...event.open,...event.tail]);
      }else if(event.type==="commit"||event.type==="replace"){
        const rows=segment(event.words,0);
        for(const row of rows){
          const anchor=item.anchors.findLast(a=>a.pos<=row.start);
          const offset=Math.round(anchor?.offset??item.base);
          row.start=Math.max(0,row.start+offset);
          row.end=Math.max(row.start+1,row.end+offset);
        }
        if(!rows.length)continue;
        const target=item.target;
        if(event.type==="replace"){
          target.lines=target.lines.filter(line=>line.segment!==item.segment||line.start<rows[0].start);
        }
        for(const row of rows)row.segment=item.segment;
        const outOfOrder=target.lines.at(-1)?.start>rows[0].start;
        target.lines.push(...rows);
        if(outOfOrder)target.lines.sort((a,b)=>a.start-b.start);
        if(session!==target)continue;
        if(selected && !session.lines.includes(selected)){selected=null;preview()}
        text=rows.at(-1).text;
        history();
      }
      if(!text||item.stopping)continue;
      text=shortLine(text);
      get("heard").textContent=text;
      if(get("mode").value==="auto"&&!item.stopping&&item.last!==text){
        if(performance.now()-item.sent<320 && event.type==="partial")continue;
        if(send(text)){item.sent=performance.now();item.last=text}
      }
    }
  }
  async function devices(){
    if(!navigator.mediaDevices)return;
    const list=await navigator.mediaDevices.enumerateDevices();
    const input=get("device"), previous=input.value;
    input.replaceChildren(new Option("ورودی پیش‌فرض سیستم",""));
    list.filter(d=>d.kind==="audioinput"&&d.deviceId&&d.deviceId!=="default").forEach((d,i)=>
      input.add(new Option(d.label||"ورودی "+(i+1),d.deviceId)));
    if([...input.options].some(o=>o.value===previous))input.value=previous;
  }
  async function start(isObs=false){
    if(!current()||capture)return;
    if(draining.size>=2){
      obs.disarm();report("در حال تکمیل دو بخش قبلی. پس از تکمیل، همگام‌سازی را دوباره فعال کنید.");return;
    }
    if(!isObs&&session.obs)newSession(false);
    const item={obs:isObs,anchors:[],queue:[],pending:0,target:session,segment:Symbol(),sent:-Infinity};
    capture=item;session.saved=false;
    get("heard").textContent="";
    controls();report("");status("آماده‌سازی مدل فارسی…");
    const fail=error=>{
      if(draining.has(item))return complete(item,true);
      if(item!==capture)return;
      console.error("TinyASR",error);
      stop();
      report("راه‌اندازی گفتار ممکن نشد. مجوز میکروفون و ورودی صدا را بررسی کنید. پنل مرورگر روی 127.0.0.1 نیز در دسترس است.");
    };
    try{
      const device=get("device").value;
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,
        ...(device?{deviceId:{exact:device}}:{}),echoCancellation:false,autoGainControl:false,noiseSuppression:false}});
      if(capture!==item){stream.getTracks().forEach(t=>t.stop());return}
      item.stream=stream;
      stream.getAudioTracks()[0].onended=()=>{if(capture===item){stop();report("ورودی صدا قطع شد.")}};
      devices().catch(()=>{});
      const context=item.context=new AudioContext({sampleRate:16000});
      await context.resume();
      await context.audioWorklet.addModule("/static/asr/input.js");
      if(capture!==item)return;
      const worker=item.worker=new Worker("/static/asr/worker.js");
      worker.onerror=fail;
      const node=item.node=new AudioWorkletNode(context,"caption-input",{channelCount:1,channelCountMode:"explicit",numberOfOutputs:0});
      node.port.onmessage=({data:pcm})=>{
        if(item.stopping||item!==capture)return;
        if(item.pending>=160){stop();report("پردازش عقب افتاد. برای جلوگیری از تأخیر، شنیدن متوقف شد.");return}
        item.pending++;
        if(item.loaded)worker.postMessage(pcm,[pcm.buffer]);
        else item.queue.push(pcm);
      };
      session.origin??=performance.now();
      item.audioStart=context.currentTime;
      item.base=isObs?clock.ms+performance.now()-clock.at:performance.now()-session.origin;
      context.createMediaStreamSource(stream).connect(node);
      item.ready=true;

      worker.onmessage=({data})=>{
        if(capture!==item&&!draining.has(item))return;
        if(data.error)return fail(data.error);
        if(data.ready){
          item.loaded=true;
          for(const pcm of item.queue)worker.postMessage(pcm,[pcm.buffer]);
          item.queue=[];
          if(item.finishing)worker.postMessage("finish");
          else status(isObs?"شنیدن همگام با ضبط OBS":"در حال شنیدن گفتار فارسی");
        }else{
          if(!data.done)item.pending--;
          recognize(item,data.events||[]);
          if(data.done){if(draining.has(item))complete(item);else stop()}
        }
      };
      worker.postMessage("start");
    }catch(error){fail(error)}
  }
  get("mic").onclick=()=>capture?stop(true):start();
  get("take").onclick=take;
  get("new").onclick=()=>{
    selected=null;
    get("text").value="";
    get("mode").value="review";get("visible").checked=false;
    preview();
    get("text").focus();
  };
  get("save").onclick=()=>{
    if(!session.lines.includes(selected)||!get("text").value.trim())return;
    selected.text=get("text").value.trim();
    history();
    get("new").click();
  };
  get("off").onclick=off;
  get("close").onclick=()=>panel.close();
  get("use").onclick=()=>{
    if(!get("heard").textContent)return;
    selected=null;
    get("text").value=get("heard").textContent;
    get("mode").value="review";get("visible").checked=false;
    preview();
  };
  get("text").oninput=()=>{
    if(!get("text").value)selected=null;
    get("mode").value="review";get("visible").checked=false;
    preview();
  };
  get("text").onkeydown=e=>{if(e.ctrlKey&&e.key==="Enter"&&!e.repeat){e.preventDefault();take()}};
  for(const id of ["theme","size","hold","position"])get(id).oninput=()=>{
    preview();
    try{localStorage.setItem(key(),JSON.stringify(settings()))}catch{report("ذخیرهٔ ظاهر انجام نشد.")}
  };
  panel.querySelector("details").ontoggle=()=>{if(session)history()};
  get("clear").onclick=()=>{
    if(capture||!window.confirm("متن‌های جلسه پاک شوند؟"))return;
    session.lines=[];session.origin=null;selected=null;get("text").value=get("heard").textContent="";
    history();preview();
  };
  get("srt").onclick=()=>saveFile(session,false).catch(()=>result("ذخیره انجام نشد."));
  async function saveFile(target,automatic){
    const shift=Math.max(-10000,Math.min(10000,Number(get("shift").value)||0));
    const lines=target.lines.map(row=>({...row,start:Math.max(0,row.start+shift),end:row.end+shift})).filter(row=>row.end>row.start);
    if(!lines.length){report("جابجایی انتخابی تمام سطرها را قبل از شروع ویدیو قرار می‌دهد.");return}
    const body=lines.map((line,i)=>{
      const end=Math.max(line.start+1,Math.min(line.end,lines[i+1]?.start??Infinity));
      return [i+1,formatTime(line.start)+" --> "+formatTime(end),line.text.replace(/\s+/g," ")].join("\r\n");
    }).join("\r\n\r\n");
    const content="\ufeff"+body+"\r\n";
    if(service&&destination){
      result("ذخیره شد • "+await service.WriteSubtitle(content));
      return;
    }
    if(automatic&&destination){
      const name="RAYA-"+Date.now()+"-"+crypto.randomUUID().slice(0,6)+".srt";
      const handle=await destination.getFileHandle(name,{create:true});
      const stream=await handle.createWritable();
      await stream.write(content);await stream.close();
      result("ذخیره شد • "+name);return;
    }
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob(["\ufeff"+body+"\r\n"],{type:"application/x-subrip"}));
    a.download=(session.obs?"RAYA-OBS-":"RAYA-")+(sessions.indexOf(session)+1)+"-"+Date.now()+".srt";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  function sync(){
    if(!project)return;
    const state=api.state();
    if(!current() || state.captionEpoch!==epoch){
      stop();obs.disarm();
      get("mode").value="review";get("visible").checked=false;
      if(!current()){for(const item of draining)complete(item);obs.close();panel.close();project=null;return}
      epoch=state.captionEpoch;
    }
    get("state").textContent=state.caption?"روی آنتن":"پیش‌نمایش";
  }
  window.addEventListener("raya-caption-state",sync);
  document.getElementById("quick-speech").onclick=()=>document.getElementById("captions-open").click();
  window.addEventListener("keydown",e=>{
    if(!e.altKey||e.ctrlKey||e.shiftKey||e.repeat||e.code!=="KeyS")return;
    if(document.querySelector("dialog[open]:not(#podcast):not(#captions)"))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(panel.open)panel.close();else document.getElementById("captions-open").click();
  },true);
  window.addEventListener("pagehide",()=>{stop();for(const item of draining)complete(item)});
  document.addEventListener("click",event=>{
    if(!event.target.closest("#captions-open")||panel.open||!api.online())return;
    const state=api.state();
    if(!state?.activeProjectId)return;
    if(project!==state.activeProjectId){
      selected=null;get("text").value=get("heard").textContent="";
      project=state.activeProjectId;
      if(!linesByProject.has(project))linesByProject.set(project,[]);
      sessions=linesByProject.get(project);
      if(sessions.length)choose(sessions.length-1);
      else newSession(false);
      get("shift").value=0;
      let style={theme:"night",position:"auto",size:48,hold:5};
      try{Object.assign(style,JSON.parse(localStorage.getItem(key())||"{}"))}catch{}
      for(const id of ["theme","position","size","hold"])get(id).value=style[id];
    }
    boot=state.boot;epoch=state.captionEpoch;
    get("follow").checked=follow().checked;panel.showModal();
    controls();preview();history();sync();devices().catch(()=>{});
  });
});
