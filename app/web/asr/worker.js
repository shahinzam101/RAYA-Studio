// TinyASR WebAssembly adapter for RAYA. See licenses/Speech.txt.
let engine, session;
const decoder = new TextDecoder();
function readString(pointer) {
  if (!pointer) return "";
  const bytes = new Uint8Array(engine.memory.buffer);
  const end = bytes.indexOf(0, pointer);
  return decoder.decode(bytes.subarray(pointer,end));
}
function put(bytes) {
  const pointer = engine.tinyasr_alloc(bytes.length);
  new Uint8Array(engine.memory.buffer,pointer,bytes.length).set(bytes);
  return pointer;
}
async function load(file) {
  const response = await fetch(file);
  if (!response.ok || response.status===204) throw Error(file);
  const data = await response.arrayBuffer();
  const bytes = new Uint8Array(data);
  if (bytes[0]!==31 || bytes[1]!==139) return bytes;
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function start() {
  const module = await WebAssembly.instantiate(await load("tinyasr.wasm"),{env:{now:()=>performance.now()/1000}});
  engine = module.instance.exports;
  const [model,vad] = await Promise.all([load("fa.tzf"),load("vad.model")]);
  const m=put(model), v=put(vad), error=put(new Uint8Array(512));
  const handle=engine.tinyasr_load(m,model.length,v,vad.length,error,512);
  engine.tinyasr_dealloc(m,model.length);
  engine.tinyasr_dealloc(v,vad.length);
  if (!handle) throw Error(readString(error));
  const language=put(new TextEncoder().encode("fa\0"));
  session=engine.tinyasr_session_new(handle,language,engine.tinyasr_clock(),1,0,error,512);
  if (!session) throw Error(readString(error));
  postMessage({ready:true});
}
onmessage=async({data})=>{
  try {
    if(data==="start")return await start();
    if(data==="finish"){
      const result=engine.tinyasr_session_finish(session);
      postMessage({events:JSON.parse(readString(result)||"[]"),done:true});
      return;
    }
    const pointer=put(new Uint8Array(data.buffer));
    const result=engine.tinyasr_session_push(session,pointer,data.length);
    const events=JSON.parse(readString(result)||"[]");
    engine.tinyasr_dealloc(pointer,data.byteLength);
    postMessage({events});
  }catch(error){postMessage({error:String(error)})}
};

