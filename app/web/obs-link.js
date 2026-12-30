// Local OBS WebSocket v5. Subscribe to output events only.
async function digest(value){
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
export function createLink(password,changed,lost){
  const socket=new WebSocket("ws://127.0.0.1:4455");
  let serial=0, resolveReady, rejectReady, closed=false;
  const pending=new Map();
  const timeout=setTimeout(()=>link.close(),6000);
  function send(op,d){socket.send(JSON.stringify({op,d}))}
  const link={
    ready:new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject}),
    meters(enabled){
      if(!closed&&socket.readyState===1)send(3,{eventSubscriptions:64|(enabled?65536:0)});
    },
    close(){
      if(closed)return;
      closed=true;
      clearInterval(link.timer);clearTimeout(timeout);
      socket.close();
      rejectReady(Error("OBS disconnected"));
      for(const {reject,timer} of pending.values()){clearTimeout(timer);reject(Error("OBS disconnected"))}
      pending.clear();
      lost();
    },
    call(requestType,requestData={}){
      return new Promise((resolve,reject)=>{
        if(closed)return reject(Error("OBS disconnected"));
        const requestId=String(++serial);
        const timer=setTimeout(()=>{pending.delete(requestId);reject(Error("OBS timeout"))},4000);
        pending.set(requestId,{resolve,reject,timer});
        send(6,{requestId,requestType,requestData});
      });
    }
  };
  socket.onclose=socket.onerror=()=>link.close();
  socket.onmessage=async event=>{
    try{
      const {op,d}=JSON.parse(event.data);
      if(op===0){
        const auth=d.authentication;
        const authentication=auth?await digest(await digest(password+auth.salt)+auth.challenge):undefined;
        password="";
        send(1,{rpcVersion:1,eventSubscriptions:64,authentication});
      }else if(op===2){
        clearTimeout(timeout);resolveReady();
      }else if(op===5&&d.eventType==="RecordStateChanged"){
        changed(d.eventData);
      }else if(op===5&&d.eventType==="InputVolumeMeters"){
        link.onLevels?.(d.eventData.inputs);
      }else if(op===7){
        const item=pending.get(d.requestId);
        if(!item)return;
        pending.delete(d.requestId);clearTimeout(item.timer);
        if(d.requestStatus.result)item.resolve(d.responseData||{});
        else item.reject(Error(String(d.requestStatus.code)));
      }
    }catch{link.close()}
  };
  return link;
}

export function grade(name,strength){
  const [red,green,blue,contrast,saturation,brightness]={
    lift:[255,253,249,-.065,.06,.055],warm:[255,246,230,.04,.05,.006],amber:[255,235,208,.09,.09,.012],
    clean:[255,255,255,.10,.08,0],cool:[229,244,255,.06,-.04,.006],
    soft:[255,249,244,-.035,-.08,.009],mono:[255,255,255,.08,-1,0]
  }[name];
  const t=Math.max(0,Math.min(100,strength))/100;
  const channel=x=>Math.round(255+(x-255)*t);
  return {color_multiply:channel(red)|(channel(green)<<8)|(channel(blue)<<16),
    contrast:contrast*t,saturation:saturation*t,brightness:brightness*t};
}
