// Search, filter, "find similar" and shortlist logic, carried over from the original page.
// Data comes from /api/creators (MongoDB); briefs are read by /api/parse (Claude, optional).
export function initSearch() {
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const inr=n=>n==null?"":"₹"+Math.round(n).toLocaleString("en-IN");
const kf=n=>n==null?"–":n>=1e6?(n/1e6).toFixed(1).replace(/\.0$/,"")+"M":n>=1e3?(n/1e3).toFixed(n<1e4?1:0).replace(/\.0$/,"")+"K":String(n);
const okUrl=u=>/^https:\/\//.test(u||"");
let D=[],shown=50,res=[],similarTo=null;
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let SL=store.get("campnai-shortlist",[]);
const F={sheet:$("f-sheet"),region:$("f-region"),niche:$("f-niche"),platform:$("f-platform"),gender:$("f-gender"),fmin:$("f-fmin"),fmax:$("f-fmax"),rmax:$("f-rmax"),rtype:$("f-rtype"),stage:$("f-stage"),text:$("f-text"),sort:$("f-sort")};
const EX=["Delhi lifestyle creators under 10k, 5k–30k followers","Perfume reviewers in UAE","Finance creators in Delhi","Mumbai fashion creators under 20k","Mom creators, any city, under 1 lakh"];
$("examples").innerHTML=EX.map(e=>`<button type="button">${esc(e)}</button>`).join("");

// creators in the selected sheet (or all of them)
const S=()=>F.sheet.value?D.filter(c=>c.sh.includes(F.sheet.value)):D;
function nicheHas(c,n){n=n.toLowerCase();return c.ni.toLowerCase().split(", ").some(x=>x===n||hasWord(x,n))}
function hay(c){return[c.n,c.h,c.c,c.r,c.ni,...c.cp,...c.sh].join(" ").toLowerCase()}
function textHas(c,t){const h=hay(c);return t.toLowerCase().replace(/^@/,"").split(/\s+/).filter(Boolean).every(w=>h.includes(w.replace(/^@/,"")))}
function rateOf(c,t){return t==="lo"?c.lo:c[t]}
function apply(){
  const f={region:F.region.value,niche:F.niche.value,platform:F.platform.value,gender:F.gender.value,fmin:+F.fmin.value||0,fmax:+F.fmax.value||0,rmax:+F.rmax.value||0,rtype:F.rtype.value,stage:F.stage.value,text:F.text.value.trim().toLowerCase()};
  if(similarTo){res=similar(similarTo)}else{
  res=S().filter(c=>{
    if(f.region&&c.r!==f.region&&c.c!==f.region)return false;
    if(f.niche&&!nicheHas(c,f.niche))return false;
    if(f.platform&&c.p!==f.platform)return false;
    if(f.gender&&c.g!==f.gender)return false;
    if(f.fmin&&!(c.f>=f.fmin))return false;
    if(f.fmax&&!(c.f<=f.fmax))return false;
    if(f.rmax){const r=rateOf(c,f.rtype);if(!(r!=null&&r<=f.rmax))return false}
    else if(f.rtype!=="lo"&&rateOf(c,f.rtype)==null)return false;
    if(f.stage==="Executed"&&c.st!=="Executed")return false;
    if(f.stage==="sel"&&!(c.st==="Executed"||c.st==="Selected"))return false;
    if(f.text&&!textHas(c,f.text))return false;
    return true});
  const s=F.sort.value;
  if(s==="rate")res.sort((a,b)=>(rateOf(a,f.rtype)??1e12)-(rateOf(b,f.rtype)??1e12));
  if(s==="fol")res.sort((a,b)=>(b.f??0)-(a.f??0));
  if(s==="camps")res.sort((a,b)=>b.cp.length-a.cp.length);
  }
  shown=50;render();chips(f);
}
function chips(f){
  const c=[];if(F.sheet.value)c.push("Sheet: "+F.sheet.value);if(similarTo)c.push("Similar to "+similarTo.n);
  else{if(f.region)c.push(f.region);if(f.niche)c.push(f.niche);if(f.platform)c.push(f.platform);if(f.gender)c.push(f.gender);
  if(f.fmin||f.fmax)c.push(`Followers ${f.fmin?kf(f.fmin):"0"}–${f.fmax?kf(f.fmax):"any"}`);
  if(f.rmax)c.push(`${F.rtype.options[F.rtype.selectedIndex].text} ≤ ${inr(f.rmax)}`);else if(f.rtype!=="lo")c.push("Has a "+F.rtype.options[F.rtype.selectedIndex].text.toLowerCase()+" rate");
  if(f.stage)c.push(F.stage.options[F.stage.selectedIndex].text);if(f.text)c.push(`“${f.text}”`)}
  $("chips").innerHTML=c.map(x=>`<span>${esc(x)}</span>`).join("");
}
function render(){
  $("count").textContent=res.length.toLocaleString("en-IN");
  const rs=res.map(c=>rateOf(c,F.rtype.value)).filter(x=>x!=null).sort((a,b)=>a-b);
  $("median").textContent=rs.length?inr(rs[Math.floor(rs.length/2)]):"–";
  $("live").textContent=res.filter(c=>c.st==="Executed").length;
  if(!res.length){$("list").innerHTML=`<div class="card empty">${D.length?(F.sheet.value?"No creators in this sheet match. Try removing a filter, or pick All sheets.":"No creators match. Try removing a filter, or a wider rate or follower range."):"No creators yet. Use Upload sheets to add your CSV files."}</div>`;$("more").hidden=true;return}
  $("list").innerHTML=res.slice(0,shown).map((c,i)=>card(c,i)).join("");
  $("more").hidden=res.length<=shown;$("more").textContent=`Show more (${(res.length-shown).toLocaleString("en-IN")} left)`;
}
function card(c,i){
  const rt=F.rtype.value,r=rateOf(c,rt),rl=rt==="lo"?c.lf:F.rtype.options[F.rtype.selectedIndex].text;
  const st=c.st==="Executed"?`<span class="tag">Went live</span>`:c.st==="Selected"?`<span class="tag soft">Selected</span>`:"";
  const where=[c.c&&c.c!==c.r?`${c.c}, ${c.r}`:c.r,c.cs&&c.cs!=="Recorded"?`(${c.cs.toLowerCase()})`:""].filter(Boolean).join(" ")||"City unknown";
  const niche=c.ni?c.ni+(c.ns&&c.ns!=="Recorded"?` (${c.ns.toLowerCase()})`:""):"Niche unknown";
  const on=SL.some(s=>s.k===key(c));
  const link=okUrl(c.u)?`<a href="${esc(c.u)}" target="_blank" rel="noopener">${esc(c.n)}</a>`:esc(c.n);
  return `<div class="card"><div class="row">
  <div><div class="nm">${link}${st}</div><div class="muted">${esc(c.h||c.p||"No profile link")}</div></div>
  <div class="mid muted">${esc(kf(c.f))} followers · ${esc(where)}<br>${esc(niche)}</div>
  <div class="rate">${r!=null?esc(inr(r)):"–"}<small>${r!=null?esc(rl||"rate"):"no rate"}</small></div></div>
  <div class="acts"><button type="button" data-a="sl" data-i="${i}" class="${on?"on":""}">${on?"Shortlisted":"Shortlist"}</button><button type="button" data-a="sim" data-i="${i}">Find similar</button></div>
  <details><summary>Rates and campaigns (${c.cp.length})</summary><div class="det">
  <div><b>Non-collab reel</b>${esc(inr(c.ncr)||"–")}</div><div><b>Collab reel</b>${esc(inr(c.cr)||"–")}</div><div><b>UGC</b>${esc(inr(c.ugc)||"–")}</div><div><b>YT short</b>${esc(inr(c.yt)||"–")}</div>
  <div><b>Negotiated</b>${esc(inr(c.neg)||"–")}</div><div><b>Avg views</b>${esc(c.v?kf(c.v):"–")}</div><div><b>Gender</b>${esc(c.g||"–")}</div><div><b>Language</b>${esc(c.lg||"–")}</div></div>
  <p style="font-size:14px;margin:10px 0 0">${c.cp.map(esc).join("<br>")}</p>${okUrl(c.lv)?`<p style="font-size:14px;margin:6px 0 0"><a href="${esc(c.lv)}" target="_blank" rel="noopener">Latest live post</a></p>`:""}</details></div>`;
}
function key(c){return c.h||c.n}
function similar(t){
  const tn=t.ni.split(", ").filter(Boolean),tr=t.lo;
  return S().filter(c=>c!==t).map(c=>{let s=0;
    if(t.r&&c.r===t.r)s+=3;
    const cn=c.ni.split(", ");s+=tn.filter(x=>cn.includes(x)).length*2;
    if(t.f&&c.f){const q=c.f/t.f;if(q>=.5&&q<=2)s+=2;else if(q>=.25&&q<=4)s+=1}
    if(tr&&c.lo){const q=c.lo/tr;if(q>=.6&&q<=1.4)s+=2;else if(q<=2)s+=.5}
    if(t.p&&c.p===t.p)s+=1;if(t.g&&c.g===t.g)s+=1;if(c.st==="Executed")s+=.5;
    return [s,c]}).filter(x=>x[0]>=4).sort((a,b)=>b[0]-a[0]).slice(0,40).map(x=>x[1]);
}
function renderSL(){
  $("sl").innerHTML=SL.map(s=>`<li>${esc(s.n)} ${esc(s.h)} ${s.r?"· "+esc(inr(s.r)):""}</li>`).join("");
  $("sl-empty").hidden=SL.length>0;store.set("campnai-shortlist",SL);
}
$("list").addEventListener("click",e=>{
  const b=e.target.closest("button[data-a]");if(!b)return;const c=res[+b.dataset.i];if(!c)return;
  if(b.dataset.a==="sl"){const k=key(c),i=SL.findIndex(s=>s.k===k);
    if(i>=0)SL.splice(i,1);else SL.push({k,n:c.n,h:c.h,u:c.u,c:c.c,ni:c.ni,f:c.f,r:c.lo,rf:c.lf});
    renderSL();b.classList.toggle("on");b.textContent=i>=0?"Shortlist":"Shortlisted"}
  if(b.dataset.a==="sim"){similarTo=c;apply();$("status").textContent=`Showing creators similar to ${c.n}: same region, overlapping niche, similar followers and rate. Change any filter or search to go back.`;window.scrollTo({top:$("count").getBoundingClientRect().top+scrollY-20})}
});
$("more").onclick=()=>{shown+=50;render()};
$("sl-clear").onclick=()=>{SL=[];renderSL();render()};
$("sl-copy").onclick=async()=>{
  if(!SL.length){$("sl-msg").textContent="The shortlist is empty.";return}
  const t=["Name\tHandle\tProfile\tCity\tNiche\tFollowers\tLowest rate\tRate for",...SL.map(s=>[s.n,s.h,s.u,s.c,s.ni,s.f??"",s.r??"",s.rf].join("\t"))].join("\n");
  try{await navigator.clipboard.writeText(t);$("sl-msg").textContent=`Copied ${SL.length} creators. Paste into a sheet.`}catch(e){$("sl-msg").textContent="Copy was blocked by the browser."}
};
for(const[k,el]of Object.entries(F))if(k!=="sheet")el.addEventListener("input",()=>{similarTo=null;$("status").textContent="";apply()});
F.sheet.addEventListener("input",()=>{setSheet(F.sheet.value)});
function setSheet(name){F.sheet.value=[...F.sheet.options].some(o=>o.value===name)?name:"";store.set("campnai-sheet",F.sheet.value);reset();$("query").value="";$("status").textContent=F.sheet.value?"Searching only this sheet. Pick All sheets to search everything.":"";fillFacets();apply();document.dispatchEvent(new CustomEvent("campnai-sheet",{detail:F.sheet.value}))}
$("clear").onclick=()=>{$("query").value="";reset();apply();$("status").textContent=""};
function reset(){similarTo=null;for(const k of["region","niche","platform","gender","stage"])F[k].value="";for(const k of["fmin","fmax","rmax","text"])F[k].value="";F.rtype.value="lo";F.sort.value="fit"}
$("examples").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;$("query").value=b.textContent;run()});
$("qform").addEventListener("submit",e=>{e.preventDefault();run()});

const num=s=>{const m=String(s).toLowerCase().replace(/,/g,"").match(/(\d+(?:\.\d+)?)\s*(k|l|lakh|lac|m)?/);if(!m)return 0;return Math.round(+m[1]*({k:1e3,l:1e5,lakh:1e5,lac:1e5,m:1e6}[m[2]]||1))};
const reEsc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const hasWord=(s,w)=>new RegExp("(^|[^a-z0-9])"+reEsc(w.toLowerCase())+"(s|es)?(?![a-z0-9])").test(s);
const STOP=new Set("a an the and or with for in at from of to by who whose that are is on any all me show find get give list need want looking creator creators influencer influencers people profile profiles account accounts based city cities only some under below less than upto up max above over more min minimum maximum atleast least rs inr rupees followers follower subs subscribers budget rate rates price cost per reel reels k lakh lac".split(" "));
function local(q){
  const s=q.toLowerCase(),o={};let used=s;
  const take=w=>{used=used.replace(new RegExp("(^|[^a-z0-9])"+reEsc(w)+"(s|es)?(?![a-z0-9])","g")," ")};
  const R=[...F.region.options].map(x=>x.value).filter(Boolean);
  const alias={delhi:"Delhi NCR",ncr:"Delhi NCR",noida:"Delhi NCR",gurgaon:"Delhi NCR",gurugram:"Delhi NCR",ghaziabad:"Delhi NCR",faridabad:"Delhi NCR",bombay:"Mumbai",thane:"Mumbai","navi mumbai":"Mumbai",bengaluru:"Bangalore",banglore:"Bangalore",chandigarh:"Chandigarh tricity",mohali:"Chandigarh tricity",panchkula:"Chandigarh tricity",dubai:"UAE","abu dhabi":"UAE"};
  for(const r of R)if(hasWord(s,r)){o.region=r;take(r.toLowerCase())}
  for(const[a,r]of Object.entries(alias))if(hasWord(s,a)&&R.includes(r)){o.region=o.region||r;take(a)}
  // niche: the one mentioned first in the brief; for the same spot, the longer name ("personal finance" over "finance")
  const N=[...F.niche.options].map(x=>x.value).filter(Boolean);
  const nal={perfume:"perfume reviewer",fragrance:"perfume reviewer",reviewer:"perfume reviewer",parenting:"mom",mother:"mom",mommy:"mom",funny:"comedy",comedian:"comedy",gym:"fitness",workout:"fitness",money:"finance",stocks:"stock market",rap:"rapper",siblings:"sibling",dance:"dancer",technology:"tech",gadget:"tech",education:"edtech",style:"fashion"};
  let best=null;
  const consider=(word,n)=>{const m=new RegExp("(^|[^a-z0-9])"+reEsc(word.toLowerCase())+"(s|es)?(?![a-z0-9])").exec(s);if(!m)return;const pos=m.index+m[1].length;if(!best||pos<best.pos||(pos===best.pos&&word.length>best.len))best={pos,len:word.length,n,word}};
  for(const n of N)consider(n,n);
  for(const[a,n]of Object.entries(nal))if(N.includes(n))consider(a,n);
  if(best){o.niche=best.n;for(const n of [...N].sort((x,y)=>y.length-x.length))if(hasWord(used,n))take(n.toLowerCase());for(const a of Object.keys(nal))take(a)}
  if(/\b(girl|girls|female|women|woman|ladies)\b/.test(s))o.gender="Female";if(/\b(boy|boys|male|men|man|guys)\b/.test(s))o.gender="Male";
  used=used.replace(/\b(girls?|female|women|woman|ladies|boys?|male|men|man|guys)\b/g," ");
  if(/youtub|\byt\b/.test(s))o.platform="YouTube";if(/\b(instagram|insta|ig)\b/.test(s))o.platform=o.platform||"Instagram";
  used=used.replace(/youtube\w*|\byt\b|\b(instagram|insta|ig)\b/g," ");
  if(/\bugc\b/.test(s))o.rtype="ugc";else if(/non[\s-]?collab/.test(s))o.rtype="ncr";else if(/\bcollab\b/.test(s))o.rtype="cr";
  used=used.replace(/\bugc\b|non[\s-]?collab|\bcollab\b/g," ");
  // follower size words
  const size=[[/\bnano\b/,0,10000],[/\bmicro\b/,10000,100000],[/\bmacro\b/,100000,1000000],[/\b(mega|celebrity)\b/,1000000,0]];
  for(const[re,a,b]of size)if(re.test(s)){if(a)o.fmin=a;if(b)o.fmax=b;used=used.replace(re," ")}
  const NUM="₹?\\s*([\\d.,]+\\s*(?:k|l|lakh|lac|m)?)";const FOL="\\s*(?:followers?|subs(?:cribers)?|fans)";
  let m;
  if(m=s.match(new RegExp("([\\d.,]+\\s*(?:k|m)?)\\s*(?:-|–|to)\\s*([\\d.,]+\\s*(?:k|m)?)"+FOL))){o.fmin=num(/k|m/.test(m[1])||!/k/.test(m[2])?m[1]:m[1]+"k");o.fmax=num(m[2])}
  else{
    if(m=s.match(new RegExp("(?:above|over|more than|min(?:imum)?|at ?least|>)\\s*"+NUM+FOL)))o.fmin=num(m[1]);
    else if(m=s.match(new RegExp(NUM+"\\s*\\+"+FOL)))o.fmin=num(m[1]);
    if(m=s.match(new RegExp("(?:under|below|less than|upto|up to|max(?:imum)?|<)\\s*"+NUM+FOL)))o.fmax=num(m[1]);
  }
  // rates: "under 10k" when it is not about followers
  const noFol=s.replace(new RegExp("[\\d.,]+\\s*(?:k|m)?\\s*\\+?"+FOL,"g")," ");
  const rm=noFol.match(new RegExp("(?:under|below|less than|upto|up to|max(?:imum)?|within|budget(?: of)?|<)\\s*"+NUM));if(rm)o.rmax=num(rm[1]);
  used=used.replace(/₹?\s*[\d.,]+\s*(k|m|l|lakh|lac)?\b\+?/g," ");
  if(/went live|worked with us|executed|did a campaign|done before|past campaign/.test(s))o.stage="Executed";
  used=used.replace(/went live|worked with us|executed|did a campaign|done before|past campaign/g," ");
  // whatever is left (a name, handle, campaign, city or sheet): keep it if some creator matches it
  const left=used.replace(/[^a-z0-9@._\s-]/g," ").split(/\s+/).filter(w=>w&&w.length>1&&!STOP.has(w)).join(" ");
  if(left){const scope=S();if(scope.some(c=>textHas(c,left)))o.text=left;else if(!Object.keys(o).length)o.text=q.trim()}
  return o;
}
function setF(o){reset();const skipped=[];
  if(o.gender&&!S().some(c=>c.g)){skipped.push("gender");delete o.gender}
  if(o.platform&&!S().some(c=>c.p===o.platform)){skipped.push(o.platform);delete o.platform}
  if(o.stage&&!S().some(c=>c.st===o.stage||(o.stage==="sel"&&c.st))){skipped.push("went live with us");delete o.stage}
  if(o.rtype&&o.rtype!=="lo"&&!S().some(c=>c[o.rtype]!=null)){skipped.push(o.rtype.toUpperCase()+" rate");delete o.rtype}
  for(const k of["region","niche","platform","gender","rtype","stage"])if(o[k]&&[...F[k].options].some(x=>x.value===o[k]))F[k].value=o[k];
  for(const k of["fmin","fmax","rmax"])if(o[k])F[k].value=o[k];if(o.text)F.text.value=o.text;if(o.rmax)F.sort.value="rate";apply();return skipped.length?` Your sheets have no ${skipped.join(", ")} data, so that part was left out.`:""}
let runId=0;
async function run(){
  const q=$("query").value.trim();if(!q){$("status").textContent="Type what the campaign needs first, or pick an example.";return}
  const plain=S().some(c=>c.h&&c.h.toLowerCase()===q.toLowerCase().replace(/^@?/,"@"));
  if(plain){reset();F.text.value=q;apply();$("status").textContent="Matched a handle.";return}
  const id=++runId;
  const lnote=setF(local(q));$("status").textContent="Quick match shown. Asking Claude to read the brief…"+lnote;
  try{
    const regions=[...F.region.options].map(x=>x.value).filter(Boolean),niches=[...F.niche.options].map(x=>x.value).filter(Boolean);
    const r=await fetch("/api/parse",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({q,regions,niches})});
    if(id!==runId)return;
    if(r.status===204||!r.ok){$("status").textContent="Filters set from your words. Adjust any filter to refine."+lnote;return}
    const out=await r.json();
    if(id!==runId)return;
    if(out&&typeof out==="object"){const cnote=setF(out);$("status").textContent="Filters set by Claude from your brief. Adjust any filter to refine."+(out.note?" "+String(out.note):"")+cnote}
  }catch(e){if(id===runId)$("status").textContent="Filters set from your words. Adjust any filter to refine."+lnote}
}

function fillFacets(){
  const data=S(),keep={region:F.region.value,niche:F.niche.value};
  const cnt={};data.forEach(c=>c.r&&(cnt[c.r]=(cnt[c.r]||0)+1));
  F.region.innerHTML='<option value="">Any</option>'+Object.keys(cnt).sort().map(r=>`<option value="${esc(r)}">${esc(r)} (${cnt[r]})</option>`).join("");
  const nis={};data.forEach(c=>c.ni.split(", ").filter(Boolean).forEach(n=>nis[n]=(nis[n]||0)+1));
  F.niche.innerHTML='<option value="">Any</option>'+Object.keys(nis).sort().map(n=>`<option value="${esc(n)}">${esc(n)} (${nis[n]})</option>`).join("");
  F.region.value=cnt[keep.region]?keep.region:"";F.niche.value=nis[keep.niche]?keep.niche:"";
}
async function load(first){
  let updatedAt=null;
  try{
    const r=await fetch("/api/creators",{cache:"no-store"});if(!r.ok)throw new Error(r.status);
    const rd=r.body.getReader();let got=0,chunks=[];
    for(;;){const{done,value}=await rd.read();if(done)break;chunks.push(value);got+=value.length;if(first)$("meta").textContent=`Loading the creator database… ${Math.round(got/1024)} KB`}
    const out=JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
    D=out.creators||[];
    updatedAt=out.updatedAt;
  }catch(e){$("meta").textContent="The creator data couldn't load. Reload the page.";return}
  const camps=new Set(D.flatMap(c=>c.cp));
  const when=updatedAt?new Date(updatedAt).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"";
  $("meta").textContent=D.length?`${D.length.toLocaleString("en-IN")} creators from ${camps.size} campaigns · Creator Database${when?", updated "+when:""}`:"No creators yet. Use Upload sheets to add your CSV files.";
  const sheets={};D.forEach(c=>c.sh.forEach(n=>sheets[n]=(sheets[n]||0)+1));
  const want=first?store.get("campnai-sheet",""):F.sheet.value;
  F.sheet.innerHTML='<option value="">All sheets</option>'+Object.keys(sheets).sort().map(n=>`<option value="${esc(n)}">${esc(n)} (${sheets[n]})</option>`).join("");
  F.sheet.value=sheets[want]?want:"";store.set("campnai-sheet",F.sheet.value);
  fillFacets();
  document.dispatchEvent(new CustomEvent("campnai-sheet",{detail:F.sheet.value}));
  const cnt={},nis={};D.forEach(c=>{c.r&&(cnt[c.r]=1);c.ni.split(", ").filter(Boolean).forEach(n=>nis[n]=1)});
  if(!first){similarTo=null;apply();return}
  renderSL();
  if($("query").value.trim())run();
  else if(!F.sheet.value&&cnt["Delhi NCR"]&&nis["lifestyle"]){F.region.value="Delhi NCR";F.niche.value="lifestyle";F.rmax.value=10000;F.sort.value="rate";$("query").value="Delhi lifestyle under 10k";apply();$("status").textContent="Example search: Delhi NCR lifestyle creators under ₹10,000."}
  else apply();
}
load(true);
return {reload:()=>load(false),setSheet,getSheet:()=>F.sheet.value};
}
