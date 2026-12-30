// Stream from the local HTTP server. Never pass large files through Wails bindings.
export function mediaLibrary(root,project,feedback,cancel){
 const $=id=>root.querySelector("#"+id);
 const base=document.querySelector('meta[name="raya-server-url"]')?.content||location.origin;
 const video=$("check-film"),sample=$("audition"),slots=["intro","break","outro"],labels={intro:"افتتاحیه",break:"میان‌برنامه",outro:"اختتامیه"};
 const url=id=>new URL("/api/films/"+id,base).href;
 const key=s=>"raya.music."+project()+"."+s;
 const duration={intro:0,break:0,outro:0};
 let catalog={},generation=0;
 const probes={};
 function choose(s){
   cancel();sample.pause();
   const id=$(s).value;
   localStorage.setItem(key(s),id);
   const level=$("level-"+s);
   level.value=localStorage.getItem(key(s)+"."+id+".level")??"30";
   level.onchange=()=>{level.value=Math.max(0,Math.min(100,Math.round(Number(level.value))));localStorage.setItem(key(s)+"."+id+".level",level.value)};
   if(probes[s]){probes[s].onloadedmetadata=null;probes[s].onerror=null;probes[s].removeAttribute("src");probes[s].load()}
   const a=probes[s]=new Audio();
   a.preload="metadata";
   duration[s]=id===s?{intro:24000,break:101956,outro:32000}[s]:0;
   const button=root.querySelector("[data-track="+s+"]");
   const update=()=>{button.textContent=labels[s]+" • "+(duration[s]?Math.ceil(duration[s]/1000)+" ثانیه":"در حال بررسی");button.disabled=!duration[s]};
   update();
   if(id===s)return;
   a.onloadedmetadata=()=>{
     if(a.duration>=.5&&a.duration<=7200){duration[s]=Math.round(a.duration*1000);update()}
     else a.onerror()
   };
   a.onerror=()=>{button.textContent="فایل نامعتبر";feedback("مدت موسیقی باید بین نیم ثانیه و دو ساعت و کدک قابل پخش باشد.")};
   a.src=url(id)
 }
 slots.forEach(s=>{
   $(s).onchange=()=>choose(s);
   $("listen-"+s).onclick=()=>{
    cancel();
    if(!sample.paused&&sample.dataset.slot===s){sample.pause();return}
    sample.dataset.slot=s;sample.volume=Math.min(1,Math.max(0,Number($("level-"+s).value)/100));
    sample.src=$(s).value===s?"/static/music/"+s+".mp3":url($(s).value);
    sample.hidden=false;sample.play().catch(()=>feedback("بازبینی این قطعه ممکن نیست."))
   }
 });
 async function refresh(id="",slot=""){
   const seq=++generation;
   const res=await fetch("/api/films");
   if(!res.ok)throw Error("کتابخانه در دسترس نیست");
   const data=await res.json();if(seq!==generation||!root.open)return;
   catalog=data;
   const movies=Object.entries(data).filter(([k])=>/\.(webm|mp4)$/.test(k));
   const music=Object.entries(data).filter(([k])=>/\.(wav|mp3|m4a|ogg)$/.test(k));
   const previous=$("films").value;
   $("films").replaceChildren(new Option("انتخاب فیلم",""),...movies.map(([k,v])=>new Option(v,k)));
   $("films").value=(!slot&&id)||previous;
   if(id&&!slot)$("films").onchange();
   for(const s of slots){
    $(s).replaceChildren(new Option(labels[s]+" رایا",s),...music.map(([k,v])=>new Option(v,k)));
    const saved=localStorage.getItem(key(s));
    $(s).value=slot===s?id:music.some(([k])=>k===saved)?saved:s;
    choose(s)
   }
 }
 for(const kind of ["film","music"]){
  const audio=kind==="music",input=$("import-"+kind),button=$("pick-"+kind);
  
  async function add(file){
   const slot=audio?$("music-slot").value:"",owner=project();
   button.disabled=true;cancel();
   try{
    feedback("انتقال به کتابخانه…");
    let id;
    if(file){
     if(file.size>2**31)throw Error("حداکثر حجم ۲ گیگابایت است.");
     const res=await fetch("/api/films?name="+encodeURIComponent(file.name),{method:"POST",headers:{"X-RAYA-Control":"1"},body:file});
     const result=await res.json();if(!res.ok)throw Error(result.error);id=result.id
    }else id=await window.go.desktop.Service.ImportPlayout(audio);
    if(!root.open||owner!==project())return;
    feedback("");
    if(id)await refresh(id,slot)
   }catch(e){feedback(e.message||String(e))}
   finally{button.disabled=false;input.value=""}
  }
  button.onclick=()=>{if(window.go?.desktop?.Service?.ImportPlayout)add();else if(base!==location.origin)feedback("اتصال انتخابگر ویندوز برقرار نیست.");else input.click()};
  input.onchange=()=>{if(input.files[0])add(input.files[0])}
 }
 return {refresh,url,stop(){sample.pause();sample.hidden=true},cue(s){
  const id=$(s).value;
  const level=$("level-"+s);return duration[s]&&id&&level.validity.valid?{id,volume:Number(level.value),duration:duration[s],name:catalog[id]||$(s).selectedOptions[0].textContent}:null
 }}
}
