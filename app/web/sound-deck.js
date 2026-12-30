import {tracks,lengths} from "./bank.js";
import {peaks} from "./peaks.js";
export function installDeck(d,api,project,cancel,feedback){
 const $=id=>d.querySelector("#"+id);
 $("audio-settings").insertAdjacentHTML("beforebegin",`<details id="bank9"><summary>بانک موسیقی و افکت</summary>
 <select id="piece9" aria-label="قطعه"></select>
 <canvas dir="ltr" id="wave9" width="540" height="88" aria-label="موج صدا، زمان از چپ به راست"></canvas>
 <div class="trim9"><label>شروع<input type="number" step=".1" min="0" id="from9"></label><label>پایان<input type="number" step=".1" min=".5" id="to9"></label><label>محو • ثانیه<input type="number" min=".1" max="6" step=".1" value=".6" id="ramp9"></label></div>
 <label><input id="loop9" type="checkbox"> تکرار موسیقی</label>
 <div class="duo"><button id="listen9">شنیدن محلی</button><button id="play9" class="primary">پخش روی خروجی</button></div>
 <div class="duo"><button id="phones9">انتخاب هدفون</button><button id="fx9">قطع افکت</button></div>
 <small id="warning9">اگر OBS صدای دسکتاپ را ضبط می‌کند، شنیدن محلی ممکن است روی آنتن برود.</small>
 <button id="mic9">کاهش با میکروفون پیش‌فرض</button>
 <meter id="meter9" min="0" max="1" value="0" aria-label="سطح ورودی میکروفون"></meter>
 </details>`);
 const select=$("piece9"),sample=new Audio(),canvas=$("wave9"),ctx=canvas.getContext("2d");
 let stream,ac,interval,duck=false,last=0,request=0,musicId;
 const num=id=>Number($(id+"9").value);
 function draw(){
  const id=select.value,arr=peaks[id],dur=lengths[id];
  ctx.clearRect(0,0,540,88);
  arr.forEach((value,i)=>{
   const t=i*dur/arr.length;
   ctx.fillStyle=t<num("from")||t>=num("to")?"#718197":!sample.paused&&t<sample.currentTime?"#efa34e":"#28b9aa";
   const h=Math.max(2,value*.84);ctx.fillRect(i*3,44-h/2,2,h)
  })
 }
 for(const id of Object.keys(lengths))select.add(new Option(tracks[id]+" · "+lengths[id]+" ثانیه",id));
 function stop(){sample.pause();$("listen9").textContent="شنیدن محلی";draw()}
 select.onchange=()=>{
  stop();const id=select.value,fx=["faculty","winner","celebrate"].includes(id);
  $("from9").value=0;$("to9").value=lengths[id];$("loop9").checked=false;
  $("loop9").disabled=$("ramp9").disabled=fx;draw()
 };
 select.onchange();
 $("from9").oninput=$("to9").oninput=()=>{stop();cancel()};
 const settings=()=>{
  const id=select.value,start=num("from"),end=num("to"),fade=num("ramp");
  if(start<0||end>lengths[id]||end-start<.5||fade<.1||fade>6){feedback("بازهٔ پخش یا زمان محو را اصلاح کنید.");return}
  return {project:project(),volume:numGain(),in:Math.round(start*1000),out:Math.round(end*1000),fade:Math.round(fade*1000),loop:$("loop9").checked}
 };
 const numGain=()=>Number($("gain7").value);
 sample.ontimeupdate=()=>{if(sample.currentTime>=num("to"))stop();else draw()};
 sample.onended=stop;
 $("listen9").onclick=async()=>{
  if(!sample.paused)return stop();
  if(!settings())return;
  cancel();$("audition").pause();sample.src="/static/music/"+select.value+".mp3";
  sample.currentTime=num("from");sample.volume=numGain()/100;
  try{await sample.play();$("listen9").textContent="توقف نمونه"}catch{feedback("بازبینی ممکن نیست. خروجی صدا را بررسی کنید.")}
 };
 $("phones9").disabled=!(sample.setSinkId&&navigator.mediaDevices?.selectAudioOutput);
 $("phones9").onclick=async()=>{
  stop();
  try{const device=await navigator.mediaDevices.selectAudioOutput();await sample.setSinkId(device.deviceId);$("phones9").textContent=device.label||"هدفون انتخاب شد"}catch{feedback("خروجی بازبینی تغییر نکرد.")}
 };
 function send(mode,ceremony={project:project()},target=""){
  api.send("ceremony",{mode,target,confirm:true,enabled:duck||$("duck7").getAttribute("aria-pressed")==="true",ceremony})
 }
 $("fx9").onclick=()=>send("cutfx");
 $("play9").onclick=()=>{
  const opts=settings(),id=select.value;if(!opts)return;
  stop();cancel();$("audition").pause();
  const take=()=>{cancel();stop();send("play",opts,id)};
  if($("direct8").checked)return take();
  const f=d.querySelector("footer");f.hidden=false;f.querySelector("span").textContent=tracks[id]+" • "+opts.volume+"٪";$("send6").onclick=take
 };
 $("bank9").addEventListener("input",cancel);
 function sense(on){
  const music=api.state()?.music;
  if(duck===on&&(!on||musicId===music?.id))return;
  musicId=music?.id;duck=on;
  if(music&&api.online())send("mix",{project:project(),volume:music.volume})
 }
 function release(){
  request++;clearInterval(interval);stream?.getTracks().forEach(t=>t.stop());stream=null;
  ac?.close();ac=null;sense(false);$("meter9").value=0;$("mic9").textContent="کاهش با میکروفون پیش‌فرض"
 }
 $("mic9").onclick=async()=>{
  if(stream)return release();
  const key=++request;
  try{
   const input=await navigator.mediaDevices.getUserMedia({audio:true});
   if(key!==request){input.getTracks().forEach(t=>t.stop());return}
   stream=input;ac=new AudioContext();const a=ac.createAnalyser();
   a.fftSize=2048;ac.createMediaStreamSource(stream).connect(a);
   const buf=new Float32Array(a.fftSize);
   $("mic9").textContent="خاموش کردن میکروفون";
   stream.getAudioTracks()[0].onended=release;
   interval=setInterval(()=>{
    a.getFloatTimeDomainData(buf);
    const rms=Math.sqrt(buf.reduce((v,n)=>v+n*n,0)/buf.length);
    $("meter9").value=Math.min(1,rms*5);
    if(rms>.034)last=Date.now();
    sense(Date.now()-last<850)
   },90)
  }catch{release();feedback("دسترسی به میکروفون ممکن نشد. از حالت گفت‌وگو استفاده کنید.")}
 };
 $("bank9").ontoggle=()=>{if(!$("bank9").open){stop();release()}};
 d.addEventListener("close",()=>{stop();release()});
 d.addEventListener("click",e=>{if(e.target.closest("button")&&e.target!==$("listen9"))stop()},true);
 return ()=>duck
}
