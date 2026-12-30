export const cues=[
 ["highlight","لحظهٔ طلایی","#f6bd60"],["cut","حذف","#f77f92"],["retake","برداشت مجدد","#ff995f"],
 ["chapter","فصل جدید","#71adff"],["quote","نقل‌قول","#bf97ff"],["issue","مشکل فنی","#9daecd"],
 ["note","یادداشت","#53d9cc"],["sponsor","حامی برنامه","#8bdb92"]
];
export function report(marks,mode,format){
  const lines=marks.map(m=>[m.take||"manual",m.ms,m.from??m.ms,m.to??m.ms,m.kind||"note",m.text]);
  if(mode==="json")return JSON.stringify(marks,null,2);
  if(mode==="csv"){
    const quote=x=>'"'+String(x).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
    return [["take","at_ms","start_ms","end_ms","type","note"],...lines].map(row=>row.map(quote).join(",")).join("\r\n");
  }
  return lines.filter(r=>mode!=="chapters"||r[4]==="chapter").map(([take,at,start,end,type,note])=>
    (mode==="chapters"?format(at):take+"  "+format(start)+(end!==start?" – "+format(end):"")+"  "+(cues.find(c=>c[0]===type)?.[1]||type))+"  "+note).join("\r\n");
}
