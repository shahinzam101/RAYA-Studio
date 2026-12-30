const fa = n => n.toLocaleString("fa-IR");
export const groupKeys = ["silver","campus","retry",""];
export const groupLabels = ["کارت نقره‌ای","پردیس","فرصت دوباره","همه"];
const tiers = [
  ["کارت نقره‌ای", "صعود مستقیم به نیمه‌نهایی"],
  ["مرحلهٔ پردیس", "داوری تکمیلی"],
  ["فرصت دوباره", "ارائهٔ نمونهٔ اولیه"]
];

export function isFaculty(board) {
  return board?.id?.startsWith("i2p-final-");
}

function element(parent, tag, cls, text) {
  const item = document.createElement(tag);
  item.className = cls;
  if (text) item.textContent = text;
  parent.append(item);
  return item;
}

export function category(row) {
  if (row.winner) return 0;
  if (row.badge === "مرحلهٔ پردیس") return 1;
  return 2;
}

export function groupSize(board, key) {
  return key ? board.rows.filter(row => groupKeys[category(row)] === key).length : board.rows.length;
}

export function groupOptions(select,board,key="") {
  select.replaceChildren();
  for (const i of [3,0,1,2]) {
    const count=groupSize(board,groupKeys[i]);
    const option=new Option(groupLabels[i]+" · "+fa(count)+" تیم",groupKeys[i]);
    option.disabled=!count;
    select.add(option);
  }
  select.value=groupSize(board,key)?key:"";
}

export function facultyScript(board,group="") {
  const lines = [board.name];
  tiers.forEach(([label, hint], i) => {
    if(group && groupKeys[i]!==group)return;
    const teams = board.rows.filter(r => category(r) === i);
    if (teams.length) lines.push(label + "، " + hint + "\n" +
      teams.map(r => r.values.team).join(" • "));
  });
  return lines.join("\n\n");
}

// OBS 29 uses CEF 103. Use explicit RGB tuples and pixel sizes for all output paths.
function rgb(color) {
  return color.match(/[0-9a-f]{2}/ig).map(pair=>parseInt(pair,16)).join(",");
}

function emblem(parent,index) {
  const box=element(parent,"div","fa-emblem");
  element(box,"div","fa-ring");
  const art=element(box,"img","fa-medal");
  art.alt="";
  art.src="/static/assets/prize-"+index+".svg";
  for(let i=0;i<3;i++)element(box,"i","fa-twinkle");
}

function finish(page,group,brand) {
  const foot=element(page,"div","fa-foot");
  const steps=element(foot,"div","fa-steps");
  groupKeys.forEach((key,i)=>{
    const step=element(steps,"span","fa-step",groupLabels[i]);
    if(key===group)step.classList.add("current");
  });
  if(brand?.builtInBrand==="i2p"){
    const social=element(foot,"div","fa-social");
    social.dir="ltr";
    const icon=element(social,"span","fa-ig");
    icon.innerHTML='<svg viewBox="0 0 32 32" stroke="white" fill="none" stroke-width="2.6"><rect x="3" y="3" width="26" height="26" rx="8"/><circle cx="16" cy="16" r="6"/><circle cx="24" cy="8" r="1.75" stroke="none" fill="white"/></svg>';
    element(social,"bdi","","@i2p.urmia.ac");
  }
}

function teamCell(list,row,award) {
  const cell=element(list,"div","fa-team");
  if(award) {
    const crest=element(cell,"div","fa-crest");
    crest.setAttribute("aria-hidden","true");
    const branch='<path d="M66 76Q30 67 28 22" fill="none" stroke="currentColor" stroke-width="2"/>'+
      '<path d="M28 34Q14 21 24 6Q32 17 28 34M32 46Q13 42 10 25Q27 29 32 46M39 59Q20 61 11 46Q28 44 39 59M51 69Q35 79 19 66Q37 60 51 69M31 42Q28 26 44 19Q43 34 31 42M38 56Q33 40 48 32Q49 45 38 56M52 68Q39 60 47 45Q57 54 52 68"/>';
    crest.innerHTML='<svg viewBox="0 0 140 86" fill="currentColor">'+branch+'<g transform="translate(140 0) scale(-1 1)">'+branch+'</g><path d="m70 14 7 15 16 2-12 12 3 16-14-8-14 8 3-16-12-12 16-2z"/></svg>';
  }
  const name=element(cell,"bdi","fa-name");
  name.dir="auto";
  const text=row.values.team||"";
  const parts=text.match(/^(.+?)(\([^()]+\))$/u);
  if(parts){
    element(name,"bdi","fa-first",parts[1]).dir="auto";
    element(name,"bdi","fa-second",parts[2]).dir="auto";
  }else name.textContent=text;
}

function grid(list,rows,solo,index) {
  const count=rows.length;
  let columns=Math.max(1,count);
  if(solo){
    if(count>16)columns=5;
    else if(count>=10)columns=4;
    else if(count>4)columns=3;
    else if(count===4)columns=2;
    if(count===24)columns=6;
  }else if(count>3){
    columns=count===4?2:count<=9?3:count===10?5:count<=16?4:6;
  }
  const lines=Math.max(1,Math.ceil(count/columns));
  const size=solo ? (count===1?116:count<=4?78:count<=9?59:count<=16?48:39)
    : index===0 ? (count<=2?65:52) : count<=3?48:count<=9?39:count<=16?34:30;
  list.style.fontSize=size+"px";
  // A double-width grid centres a partial final line without reordering RTL names.
  list.style.gridTemplateColumns="repeat("+columns*2+",minmax(0,1fr))";
  list.style.gridTemplateRows="repeat("+lines+",minmax(0,1fr))";
  if(!count)element(list,"div","fa-empty","تیمی در این بخش ثبت نشده است");
  rows.forEach(row=>teamCell(list,row,solo && index===0 && count<=6));
  const remainder=count%columns;
  if(remainder)list.children[count-remainder].style.gridColumn=(columns-remainder+1)+" / span 2";
  return lines;
}

function fitNames(page) {
  if(!page.isConnected||!page.offsetWidth)return;
  const names=[...page.querySelectorAll(".fa-name")];
  const sizes=names.map(name=>{
    const cell=name.parentElement;
    const inset=page.dataset.group==="all"?24:42;
    const available=Math.min((cell.clientHeight-7)/name.offsetHeight,(cell.clientWidth-inset)/name.scrollWidth);
    return available<1?Math.max(20,Math.floor(parseFloat(getComputedStyle(name).fontSize)*available)):0;
  });
  names.forEach((name,i)=>{if(sizes[i])name.style.fontSize=sizes[i]+"px"});
}

export function facultyBoard(board,brand,group="") {
  const page=document.createElement("section");
  page.className="faculty-air";
  page.dir="rtl";
  page.dataset.group=group||"all";
  const accent=/^#[0-9a-f]{6}$/i.test(board.accent)?board.accent:"#60d9e7";
  page.style.setProperty("--fa-accent",accent);
  page.style.setProperty("--fa-rgb",rgb(accent));
  const background=element(page,"div","fa-art");
  for(const name of ["top","bottom"]) {
    const ribbon=element(background,"div","fa-orbit fa-"+name);
    ribbon.innerHTML='<svg viewBox="0 0 1240 300" fill="none" stroke="currentColor">'+
      Array.from({length:18},(_,i)=>'<path d="M-50 '+(235-i*10)+'C460 '+(430-i*20)+' 550 '+(-270+i*19)+' 1300 '+(122+i*9)+'" stroke-width="'+(i===2?3:1.6)+'" opacity="'+(i===2?.94:.35)+'"/>').join("")+'</svg>';
  }
  element(background,"div","fa-dots");
  element(background,"div","fa-lens");
  const head=element(page,"div","fa-head");
  if(brand?.builtInBrand==="i2p")element(head,"img","fa-logo").src="/static/assets/i2p-logo.png";
  const intro=element(head,"div","fa-intro");
  element(intro,"div","fa-caption",board.eyebrow||"نتایج داوری دانشکده‌ای");
  element(intro,"h1","fa-title",board.name);
  if(brand?.builtInBrand==="i2p")element(head,"img","fa-university").src="/static/assets/urmia-mark.png";
  const body=element(page,"div","fa-body");
  finish(page,group,brand);
  const groups=tiers.map(()=>[]);
  for(const row of board.rows)groups[category(row)].push(row);
  groups.forEach((rows,i)=>{
    if(group && groupKeys[i]!==group)return;
    const block=element(body,"section","fa-tier fa-tier-"+i);
    const label=element(block,"div","fa-label");
    emblem(label,i);
    element(label,"b","fa-tier-title",tiers[i][0]);
    element(label,"span","fa-hint",tiers[i][1]);
    element(label,"span","fa-total",fa(rows.length)+" تیم");
    const list=element(block,"div","fa-list");
    list.dataset.count=String(rows.length);
    const lines=grid(list,rows,!!group,i);
    block.style.flexGrow=Math.max(1.65,lines*[1.34,1.19,1][i]);
  });
  // Wait for attachment and repeat after web fonts load. No work on animation frames.
  page.addEventListener("faculty-fit",()=>requestAnimationFrame(()=>fitNames(page)));
  requestAnimationFrame(()=>fitNames(page));
  document.fonts.ready.then(()=>fitNames(page));
  return page;
}
