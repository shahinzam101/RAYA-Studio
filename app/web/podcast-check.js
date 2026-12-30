import {studioOBS} from "./obs-panel.js";

export function checks(panel,field){
  const flight=document.createElement("dialog");
  flight.id="pc-flight";flight.dir="rtl";
  flight.innerHTML=`<header><strong>بررسی پیش از ضبط</strong><button>بستن</button></header>
    <p>وضعیت لحظهٔ بررسی</p><div role="status"></div>
    <p>تأیید اپراتور</p>
    <label><input type="checkbox"> تصویر فعلی سوییچر و رنگ را در OBS دیدم</label>
    <label><input type="checkbox"> یک ضبط کوتاه را باز کردم و صدای هر دو نفر را شنیدم</label>
    <label><input type="checkbox"> مسیر ذخیره و فضای کافی برای کل برنامه را بررسی کردم</label>
    <footer><b></b><button class="primary">بررسی دوباره</button></footer>`;
  document.body.append(flight);
  const list=flight.querySelector("div");
  let linked,latest=0,heard=0,peak=0,until=0,hold=0,held=0,run=0;
  const meter=field("meter"), audio=field("input");
  function levels(inputs){
    if(!panel.open||document.hidden||!Array.isArray(inputs))return;
    const names=inputs.map(i=>i.inputName);
    if(names.length!==audio.options.length||names.some((n,i)=>audio.options[i]?.value!==n)){
      const prev=audio.value;
      audio.replaceChildren(...names.map(n=>new Option(n,n)));
      if(names.includes(prev))audio.value=prev;
      else audio.onchange();
    }
    const input=inputs.find(i=>i.inputName===audio.value);
    if(!input)return;
    latest=performance.now();
    const volume=Math.max(0,...(input.inputLevelsMul||[]).map(a=>Number(a[1])||0));
    if(volume>.001)heard=latest;
    if(until)peak=Math.max(peak,volume);
    if(latest>hold||volume>=held){held=volume;hold=latest+1200}
    const width=x=>Math.max(0,Math.min(100,100+20*Math.log10(x)/.6));
    meter.style.setProperty("--level",width(volume)+"%");
    meter.style.setProperty("--hold",width(held)+"%");
    field("db").textContent=db(volume);
  }
  const db=x=>x>.001?Math.round(20*Math.log10(x))+" dB":"−∞ dB";
  function reset(){
    latest=heard=hold=held=until=0;
    meter.style.setProperty("--level","0%");meter.style.setProperty("--hold","0%");
    field("db").textContent="—";
    field("test").textContent="تست ۱۰ ثانیه";
    field("test").disabled=true;
    field("signal").textContent="سطح ورودی OBS";
  }
  audio.onchange=reset;
  field("test").onclick=()=>{
    if(until)return;
    peak=0;until=performance.now()+10000;
    field("signal").textContent="صحبت کنید • بدون ضبط";
  };
  function tick(){
    const next=panel.open&&!document.hidden?studioOBS.link:null;
    if(next!==linked){
      if(linked){linked.onLevels=null;linked.meters(false)}
      linked=next;reset();audio.replaceChildren();
      if(next){next.onLevels=levels;next.meters(true)}
    }
    if(!audio.options.length)audio.add(new Option(linked?"منتظر سیگنال OBS":"ابتدا به OBS وصل شوید",""));
    const now=performance.now();
    if(latest&&now-latest>1800)reset();
    field("test").disabled=!latest||!!until;
    if(until){
      field("test").textContent=Math.max(0,Math.ceil((until-now)/1000))+" s";
      if(now>=until){
        until=0;field("test").textContent="تست ۱۰ ثانیه";
        field("signal").textContent=peak>=.99?"خطر اعوجاج":peak>.001?"اوج "+db(peak):"سیگنال شنیده نشد";
      }
    }
  }
  const manual=[...flight.querySelectorAll("input")];
  function count(){
    const n=list.querySelectorAll("[data-pass=true]").length+manual.filter(i=>i.checked).length;
    flight.querySelector("footer b").textContent=n+" از "+(list.children.length+manual.length)+" تأیید شد";
  }
  flight.onchange=count;
  flight.querySelector("header button").onclick=()=>flight.close();
  async function check(){
    const id=++run,link=studioOBS.link,sourceName=studioOBS.source();
    list.replaceChildren();
    function row(name,text,pass=false){
      const r=document.createElement("div"),b=document.createElement("b");
      r.append(name,b);list.append(r);
      function set(value,ok){b.textContent=value;r.dataset.pass=String(!!ok);count()}
      set(text,pass);return set;
    }
    row("اتصال OBS",link?"متصل":"از «رنگ و اتصال» وصل شوید",link);
    row("اپیزود و مهمان",field("title").value.trim()&&field("guest").value.trim()?"وارد شده":"ناقص",field("title").value.trim()&&field("guest").value.trim());
    const signal=heard&&performance.now()-heard<10000;
    row("سیگنال صدا",signal?audio.value:"ورودی را تست کنید",signal);
    async function probe(name,method,params,render){
      const set=row(name,link?"در حال بررسی…":"نیاز به اتصال");
      if(!link)return;
      try{
        const data=await link.call(method,params);
        if(id===run&&link===studioOBS.link)set(...render(data));
      }catch{if(id===run)set("نامشخص",false)}
    }
    probe("وضوح و نرخ فریم","GetVideoSettings",{},d=>[d.outputWidth+" × "+d.outputHeight+" • "+(d.fpsNumerator/d.fpsDenominator).toFixed(2)+" fps",d.outputWidth>0&&d.fpsDenominator>0]);
    probe("فضای آزاد","GetStats",{},d=>Number.isFinite(d.availableDiskSpace)?[(d.availableDiskSpace/1024).toFixed(1)+" GiB",d.availableDiskSpace>0]:["نامشخص",false]);
    if(sourceName)probe("ورودی سوییچر","GetSourceActive",{sourceName},d=>[d.videoActive?sourceName:"در خروجی فعال نیست",d.videoActive]);
    else row("ورودی سوییچر","در پنل رنگ انتخاب کنید");
    if(audio.value)probe("وضعیت ورودی صدا","GetInputMute",{inputName:audio.value},d=>[d.inputMuted?"بی‌صدا":"باز",d.inputMuted===false]);
  }
  field("check").onclick=()=>{manual.forEach(i=>i.checked=false);flight.showModal();check()};
  flight.querySelector("footer button").onclick=check;
  window.addEventListener("raya-record",()=>{if(flight.open&&!studioOBS.link)check()});
  document.addEventListener("visibilitychange",tick);
  panel.addEventListener("close",()=>{flight.close();tick()});
  return tick;
}
