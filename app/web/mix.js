// Only the program renderer owns these voices. Repeated snapshots never restart them.
let context, limiter;
function route(audio){
 try {
  if(!context){
   context=new AudioContext();
   limiter=context.createDynamicsCompressor();
   limiter.threshold.value=-5;
   limiter.knee.value=2;limiter.ratio.value=18;limiter.attack.value=.003;
   limiter.connect(context.destination);
  }
  if(context.state==="running"){
   const node=context.createMediaElementSource(audio);
   node.connect(limiter);
   return node;
  }
  context.resume().catch(()=>{});
 }catch{}
}
function voice(effect){
 let active,tail;
 function dispose(v){
  if(!v)return;
  clearInterval(v.clockRamp);clearInterval(v.ramp);clearTimeout(v.end);clearTimeout(v.release);
  const a=v.audio;
  a.onloadedmetadata=a.ontimeupdate=a.onended=null;
  a.pause();v.node?.disconnect();a.removeAttribute("src");a.load();
 }
 function fade(v,to,ms,done){
  clearInterval(v.ramp);
  const a=v.audio,start=performance.now(),from=a.volume;
  v.ramp=setInterval(()=>{
   const t=Math.min(1,(performance.now()-start)/Math.max(ms,1));
   a.volume=Math.max(0,Math.min(1,from+(to-from)*t));
   if(t===1){clearInterval(v.ramp);done?.()}
  },30)
 }
 function silence(){dispose(active);dispose(tail);active=tail=null}
 return (m,state,duck)=>{
  if(!m||(m.end&&m.end<=state.now)){silence();return}
  const fresh=m.id!==active?.id;
  const gain=m.volume*(duck ? .22 : 1)/100;
  const ms=effect?35:m.fade||520;
  if(fresh){
   dispose(tail);tail=active;
   if(tail){
    clearInterval(tail.clockRamp);clearTimeout(tail.release);clearTimeout(tail.end);
    fade(tail,0,ms,()=>{dispose(tail);tail=null});
   }
   const a=new Audio();
   a.volume=0;
   const v=active={id:m.id,audio:a,node:route(a)};
   a.onloadedmetadata=()=>{
    if(active!==v)return;
    const start=(m.in||0)/1000,end=Math.min(a.duration,m.out?m.out/1000:a.duration);
    const elapsed=Math.max(0,(Date.now()-m.start)/1000);
    if(!(end>start)||(!m.loop&&elapsed>=end-start))return;
    if(m.loop){
     a.loop=start===0&&end>=a.duration-.1;
     if(!a.loop){
      a.ontimeupdate=()=>{if(a.currentTime>=end)a.currentTime=start};
      a.onended=()=>{a.currentTime=start;a.play().catch(()=>{})}
     }
    }
    a.currentTime=start+elapsed%(end-start);
    a.play().catch(()=>console.warn("Program audio blocked"));
   };
   a.src=m.track.includes(".")?"/api/films/"+m.track:"/static/music/"+(m.track==="awards-wait"?"waiting":m.track)+".mp3";
  }
  const v=active;
  clearInterval(v.clockRamp);
  if(m.clockFade&&!m.fading){
   const syncedAt=performance.now();
   const update=()=>{
    const clock=state.clock;
    const remaining=clock?.running?clock.deadline-state.now-(performance.now()-syncedAt):clock?.remaining??0;
    const attack=Math.max(0,Math.min(1,(Date.now()-m.start)/ms));
    v.audio.volume=gain*attack*Math.max(0,Math.min(1,remaining/12000));
   };
   clearInterval(v.ramp);update();v.clockRamp=setInterval(update,50);
  }else if(m.fading&&!v.fading){v.fading=true;fade(v,0,m.end-state.now)}
  else if(!v.fading&&(fresh||v.gain!==gain))fade(v,gain,fresh?ms:320);
  v.gain=gain;
  clearTimeout(v.end);clearTimeout(v.release);
  if(m.end){
   const left=Math.max(0,m.end-state.now);
   const release=Math.min(ms,(m.end-m.start)*.2);
   if(!effect&&!v.fading)v.release=setTimeout(()=>{v.fading=true;fade(v,0,Math.min(left,release))},Math.max(0,left-release));
   v.end=setTimeout(()=>{if(active===v)silence()},left);
  }
 }
}
const bed=voice(false),fx=voice(true);
export function mix(state){
 bed(state?.music,state,state?.music?.duck||!!state?.fx||Boolean(state?.graphics?.lower&&!Object.values(state.graphics).some(g=>g.full)));
 fx(state?.fx,state,false);
}
