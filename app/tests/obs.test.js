import assert from "node:assert/strict";
import test from "node:test";
import {grade,createLink} from "../web/obs-link.js";

test("neutral strength and OBS BGR packing",()=>{
  for(const look of ["warm","amber","cool","clean","soft","mono"])
    assert.deepEqual(JSON.parse(JSON.stringify(grade(look,0))),{color_multiply:0xffffff,contrast:0,saturation:0,brightness:0});
  assert.equal(grade("warm",100).color_multiply,0xe6f6ff);
  assert.equal(grade("mono",100).saturation,-1);
});

test("local output subscription, record clock and disconnect",async t=>{
  let socket, sent, changes=0, lost=0;
  const saved=globalThis.WebSocket;
  t.after(()=>{globalThis.WebSocket=saved});
  globalThis.WebSocket=class {
    constructor(url){assert.equal(url,"ws://127.0.0.1:4455");socket=this}
    send(json){sent=JSON.parse(json)}
    close(){}
    emit(op,d){return this.onmessage({data:JSON.stringify({op,d})})}
  };
  const link=createLink("",()=>changes++,()=>lost++);
  await socket.emit(0,{rpcVersion:1});
  assert.deepEqual(sent,{op:1,d:{rpcVersion:1,eventSubscriptions:64}});
  await socket.emit(2,{});
  await link.ready;
  await socket.emit(5,{eventType:"StreamStateChanged"});
  await socket.emit(5,{eventType:"RecordStateChanged"});
  assert.equal(changes,1);
  const read=link.call("GetRecordStatus");
  await socket.emit(7,{requestId:sent.d.requestId,requestStatus:{result:true},responseData:{outputDuration:8693}});
  assert.equal((await read).outputDuration,8693);
  const pending=link.call("GetRecordStatus");
  socket.onclose();
  await assert.rejects(pending,/disconnected/);
  assert.equal(lost,1);
});
