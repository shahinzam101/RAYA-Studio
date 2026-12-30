import {renderSlide} from "./slides.js";

function frame(container){
 const clip=document.createElement("div");
 clip.className="raya-frame";
 const surface=document.createElement("div");
 surface.className="raya-surface";
 clip.append(surface);
 container.replaceChildren(clip);
 function resize(){
  const scale=Math.min(clip.clientWidth/1920,clip.clientHeight/1080);

  surface.style.transform="scale("+scale+")";
  // Keep the 16:9 canvas centred even when the host is letterboxed.
  surface.style.transformOrigin="center";

 }
 const observer=new ResizeObserver(resize);
 observer.observe(clip);
 resize();
 return {surface,dispose(){observer.disconnect();clip.remove()}};
}

export function monitor(container,slide,options={}){
 if(getComputedStyle(container).position==="static")container.style.position="relative";
 const view=frame(container);
 const timeline=renderSlide(view.surface,slide,options);
 return ()=>{timeline?.kill();view.dispose()};
}

export function presentationOutput(role){
 window.gsap?.ticker.lagSmoothing(0);
 const root=document.createElement("div");
 root.id="present-output";
 document.body.append(root);
 const view=frame(root);
 const params=new URLSearchParams(location.search);
 const full=role==="lcd"||role==="present"&&params.get("full")==="1";
 const lite=params.get("static")==="1";
 let current,previous,timeline,transition,leaving;
 function stopTransition(){
  transition?.cancel();
  transition=null;
  leaving?.remove();
  leaving=null;
 }
 function reset(){
  stopTransition();
  timeline?.kill();
  timeline=null;
  previous=current=null;
  view.surface.replaceChildren();
  root.hidden=true;
 }
 reset();
 return snapshot=>{
  const p=snapshot?.present;
  if(!p||role==="lcd"&&!p.lcd){
   if(current)reset();
   return;
  }
  const place=full?"full":p.layout;
  root.hidden=!p.black&&(place==="camera"||place==="lcd");
  root.dataset.place=place;
  root.dataset.black=String(p.black);
  view.surface.style.setProperty("--placement",place==="left"?"translateX(-17%) scale(.60)":place==="right"?"translateX(17%) scale(.60)":"none");
  const fresh=p.id!==previous?.id;
  if(fresh){
   stopTransition();
   timeline?.kill();
   const page=document.createElement("div");
   page.className="raya-page";
   const simple=lite||p.light||p.cut;
   if(lite||p.light)page.style.transition="none";
   view.surface.append(page);
   timeline=renderSlide(page,p.slide,{brand:snapshot.brand,static:simple,program:true,light:lite||p.light,duration:p.duration,previous:previous?.slide});
   leaving=current;
   current=page;
   const elapsed=p.paused?p.position:snapshot.now-p.start;
   const duration=p.duration*1000;
   if(!simple&&duration>elapsed&&page.animate){
    transition=page.animate([{opacity:0},{opacity:1}],{duration,easing:"cubic-bezier(.22,.7,.21,1)"});
    transition.currentTime=Math.max(0,elapsed);
    transition.onfinish=()=>{if(current===page)stopTransition()};
   }else stopTransition();
  }
  if(fresh||p.paused!==previous?.paused){
   current.classList.toggle("fa-paused",p.paused);
   const seconds=Math.max(0,(p.paused?p.position:snapshot.now-p.start)/1000);
   if(p.paused){
    timeline?.pause(seconds);
    transition?.pause();
   }else{
    if(timeline){
     if(seconds>=timeline.duration())timeline.progress(1).pause();
     else timeline.play(seconds);
    }
    transition?.play();
   }
  }
  if(!root.hidden && current && p.slide.template===9){
   const board=current.querySelector(".faculty-air");
   if(board && (fresh || previous?.layout!==p.layout))board.dispatchEvent(new Event("faculty-fit"));
  }
  previous=p;
 };
}
