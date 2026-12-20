const $=id=>document.getElementById(id);
const svg=$("contours");
for(let r=90;r<810;r+=16){
  const points=[];
  for(let j=0;j<=240;j++){
    const a=j*Math.PI/120;
    const radius=r*(1+.12*Math.sin(3*a+.002*r)+.08*Math.cos(5*a+.004*r)+.03*Math.sin(9*a));
    points.push([420+radius*Math.cos(a),315+.93*radius*Math.sin(a)].map(Math.round).join(","));
  }
  const line=document.createElementNS(svg.namespaceURI,"path");
  line.setAttribute("d","M"+points.join("L")+"Z");
  line.setAttribute("fill","none");
  line.setAttribute("stroke","#c8b998");
  line.setAttribute("stroke-width",".9");
  svg.append(line);
}
for(const [label,from,to] of [["WatchLM",0,5],["WatchLM Pro · Generation 2",5,8],["WatchLM Pro · Generation 3",8,13]]){
  const group=document.createElement("optgroup");group.label=label;
  for(const [name] of catalog.slice(from,to))group.append(new Option(name,name));
  $("select").append(group);
}
function choose(name){
  const [,slug,n,d,v]=catalog.find(row=>row[0]===name);
  $("select").value=name;
  $("params").textContent=n.toLocaleString("en");
  $("width").textContent=d;
  $("vocab").textContent=v.toLocaleString("en");
  $("repo").href="https://huggingface.co/willtheorangeguy/"+slug;
  $("before").textContent="";
  $("after").textContent="Ready to generate";
  $("copy").disabled=true;
  $("status").textContent="INT8 · Greedy · Up to 32 tokens";
}
function preview(pro){
  $("classic").setAttribute("aria-pressed",!pro);
  $("pro").setAttribute("aria-pressed",pro);
  $("watchEdition").textContent=pro?"PRO":"";
  $("start").textContent="I'll be home";
  $("suffix").textContent=pro?"in five minutes.":"after work.";
  $("watchMeta").textContent=pro?"PLUS 3 · INT8":"PLUS · INT8";
  choose(pro?"Plus 3":"Plus");
}
preview(true);
$("pro").onclick=()=>preview(true);
$("classic").onclick=()=>preview(false);
$("select").onchange=e=>choose(e.target.value);
for(const btn of document.querySelectorAll("[data-model]")){
  btn.onclick=()=>{choose(btn.dataset.model);location.hash="lab";$("prompt").focus({preventScroll:true});};
}
for(const btn of document.querySelectorAll(".chips button")){
  btn.onclick=()=>{$("prompt").value=btn.textContent;$("generate").requestSubmit();};
}
function load(name){
  if(models[name])return Promise.resolve();
  const slug=catalog.find(r=>r[0]===name)[1];
  return new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="models/"+slug+".js";
    script.onload=resolve;script.onerror=reject;document.head.append(script);
  });
}
$("generate").onsubmit=async event=>{
  event.preventDefault();
  const text=$("prompt").value,name=$("select").value;
  $("copy").disabled=true;
  $("before").textContent="";
  if(!/^[ -~]+$/.test(text)||!text.trim()){
    $("after").textContent="Enter a prompt using printable English characters.";return;
  }
  $("after").textContent="Loading "+name+"…";
  $("go").disabled=true;
  try{
    await load(name);
    if(name!==$("select").value)return;
    const m=engine(name,"INT8"),state=m.stream(text,0,1,42);
    let answer="",count=0;
    while(count<32){
      const token=state.next();
      if(token===2)break;
      answer+=m.words[token];count++;
    }
    $("before").textContent=text;
    $("after").textContent=answer;
    $("status").textContent=name+" · "+count+" new tokens · "+(count?"Greedy INT8":"End of text");
    $("copy").disabled=false;$("copy").textContent="Copy text";
  }catch{
    $("after").textContent="Could not load these weights. Check your connection and try again.";
  }finally{$("go").disabled=false;}
};
$("copy").onclick=async()=>{
  try{await navigator.clipboard.writeText($("before").textContent+$("after").textContent);$("copy").textContent="Copied";}
  catch{$("copy").textContent="Select text to copy";}
};
[1.91,1.14,.93,.52,.26].forEach((speed,i)=>{
  const bar=document.createElement("div");bar.className="bar";
  bar.innerHTML='<strong>'+catalog[i][0]+'</strong><div class="meter"><i style="width:'+Math.round(80*speed/1.91)+'%"></i>'+speed.toFixed(2)+'</div><span>'+[124,130,135,147,192][i]+' KiB</span>';
  $("bars").append(bar);
});
