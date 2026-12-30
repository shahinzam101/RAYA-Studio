import test from "node:test";
import assert from "node:assert/strict";
import {report,cues} from "../web/director.js";
const marks=[{take:"OBS 1",kind:"highlight",ms:31000,from:1000,to:46000,text:"=1+2"},
  {take:"OBS 1",kind:"chapter",ms:37000,text:"آغاز"}];
test("director export preserves ranges and protects CSV cells",()=>{
  assert.equal(cues.length,8);
  assert.deepEqual(JSON.parse(report(marks,"json",String)),marks);
  const csv=report(marks,"csv",String);
  assert.ok(csv.includes('"31000","1000","46000"'));
  assert.ok(csv.includes("'=1+2"));
  assert.equal(report(marks,"chapters",String),"37000  آغاز");
  assert.ok(report([{ms:50,text:"old"}],"txt",String).includes("old"));
});
