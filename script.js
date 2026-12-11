const goRows=document.getElementById("goRows"),returnRows=document.getElementById("returnRows"),errorBox=document.getElementById("error");
let reportChart=null,propChart=null;
const POINT_COUNT=8,SEGMENT_COUNT=7;
const pointNames=["BM Awal","Patok 1","Patok 2","Patok 3","Patok 4","Patok 5","Patok 6","BM Akhir"];
const selectors=[".baBS",".btBS",".bbBS",".baFS",".btFS",".bbFS"];
function addSetup(t,v=null){
 const n=t.rows.length+1,r=document.createElement("tr");
 r.innerHTML='<td>Ruas '+n+'</td><td><input type="number" step=".001" min="0" class="baBS"></td><td><input type="number" step=".001" min="0" class="btBS"></td><td><input type="number" step=".001" min="0" class="bbBS"></td><td><input type="number" step=".001" min="0" class="baFS"></td><td><input type="number" step=".001" min="0" class="btFS"></td><td><input type="number" step=".001" min="0" class="bbFS"></td><td class="distance-cell">—</td><td><button class="remove-row" type="button" aria-label="Hapus ruas">×</button></td>';
 r.querySelector(".remove-row").addEventListener("click",()=>{r.remove();renumber(t);updateDistances();});
 r.querySelectorAll("input").forEach(x=>x.addEventListener("input",updateDistances));
 t.appendChild(r);
 if(v){selectors.forEach((q,i)=>r.querySelector(q).value=v[i]??"");updateDistances();}
}
function renumber(t){[...t.rows].forEach((r,i)=>r.cells[0].textContent="Ruas "+(i+1));}
function val(r,q){const x=r.querySelector(q).value.trim();return x===""?NaN:Number(x);}
function fmt(n,d=3){return Number(n).toFixed(d);}
function dist(a,b,k,c){return k*(a-b)+c;}
function read(t,name,k,c){
 if(t.rows.length!==SEGMENT_COUNT)throw Error("Pengukuran "+name+" harus tepat 7 ruas untuk menghubungkan 8 patok (BM Awal sampai BM Akhir). Saat ini ada "+t.rows.length+" ruas.");
 return [...t.rows].map((r,i)=>{
  const a=val(r,".baBS"),b=val(r,".btBS"),d=val(r,".bbBS"),e=val(r,".baFS"),f=val(r,".btFS"),g=val(r,".bbFS"),v=[a,b,d,e,f,g];
  if(!v.every(Number.isFinite)||v.some(x=>x<0))throw Error("Lengkapi enam bacaan BA, BT, BB pada pengukuran "+name+", ruas "+(i+1)+".");
  if(!(a>=b&&b>=d&&e>=f&&f>=g))throw Error("Urutan bacaan harus BA ≥ BT ≥ BB pada pengukuran "+name+", ruas "+(i+1)+".");
  return{dh:b-f,length:dist(a,d,k,c)+dist(e,g,k,c)};
 });
}
function projectData(){
 const ids=["startElevation","knownEnd","stadiaK","stadiaC"];
 return{format:"ElevasiWebProject",version:"0.7",savedAt:new Date().toISOString(),values:Object.fromEntries(ids.map(id=>[id,document.getElementById(id).value])),go:[...goRows.rows].map(r=>selectors.map(q=>r.querySelector(q).value)),back:[...returnRows.rows].map(r=>selectors.map(q=>r.querySelector(q).value))};
}
function saveProject(){
 const blob=new Blob([JSON.stringify(projectData(),null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="datum-project-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 document.getElementById("projectStatus").textContent="Project JSON berhasil diunduh. Simpan file ini di tempat aman.";
}
function loadProject(p){
 if(!p||p.format!=="ElevasiWebProject"||!p.values||!Array.isArray(p.go)||!Array.isArray(p.back))throw Error("File bukan Project DATUM yang valid.");
 ["startElevation","knownEnd","stadiaK","stadiaC"].forEach(id=>{if(p.values[id]!==undefined)document.getElementById(id).value=p.values[id];});
 goRows.innerHTML="";returnRows.innerHTML="";
 p.go.forEach(v=>addSetup(goRows,v));p.back.forEach(v=>addSetup(returnRows,v));updateDistances();
 document.getElementById("results").hidden=true;if(reportChart){reportChart.destroy();reportChart=null;}if(propChart){propChart.destroy();propChart=null;}
 const msg=p.go.length===7&&p.back.length===7?"Project berhasil dibuka: 7 ruas pergi dan 7 ruas pulang.": "Project dibuka. Periksa jumlah ruas: versi DATUM ini memerlukan tepat 7 ruas pergi dan 7 ruas pulang; file ini berisi "+p.go.length+" dan "+p.back.length+".";
 document.getElementById("projectStatus").textContent=msg;
}
function calculate(){
 errorBox.textContent="";
 try{
  const h1=Number(document.getElementById("startElevation").value),h2=Number(document.getElementById("knownEnd").value),k=Number(document.getElementById("stadiaK").value),c=Number(document.getElementById("stadiaC").value);
  if(![h1,h2,k,c].every(Number.isFinite)||k<=0)throw Error("Periksa elevasi kontrol dan konstanta stadia; K harus > 0.");
  const go=read(goRows,"pergi",k,c),back=read(returnRows,"pulang",k,c),rev=[...back].reverse(),mean=go.map((x,i)=>(x.dh-rev[i].dh)/2),goTotal=go.reduce((sum,x)=>sum+x.dh,0),meanTotal=mean.reduce((sum,x)=>sum+x,0),computedEnd=h1+meanTotal,misclosure=h2-computedEnd;
  const build=(lengths,equal)=>{
   const total=lengths.reduce((sum,x)=>sum+x,0);if(lengths.some(x=>!Number.isFinite(x)||x<=0)||total<=0)throw Error("Jarak setiap ruas harus lebih besar dari nol.");
   let cumulative=0,previous=h1;const points=[{label:"BM Awal",sta:0,h:h1,dh:0,len:0,slope:null}],segments=[];
   mean.forEach((dh,i)=>{cumulative+=lengths[i];const correction=equal?misclosure/mean.length:misclosure*(cumulative/total),raw=h1+mean.slice(0,i+1).reduce((sum,x)=>sum+x,0),corrected=raw+correction,correctedDh=corrected-previous,slope=correctedDh/lengths[i]*100;points.push({label:pointNames[i+1],sta:cumulative,h:corrected,dh:correctedDh,len:lengths[i],slope});segments.push({from:pointNames[i],to:pointNames[i+1],dh,len:lengths[i],correction,h:corrected,correctedDh});previous=corrected;});
   return{points,segments,total};
  };
  const report=build(go.map(x=>x.length),true),prop=build(go.map((x,i)=>(x.length+rev[i].length)/2),false);
  const fill=(prefix,result)=>{document.getElementById(prefix+"Dh").textContent=fmt(goTotal)+" m";document.getElementById(prefix+"End").textContent=fmt(computedEnd)+" m";document.getElementById(prefix+"Misclosure").textContent=fmt(misclosure)+" m";document.getElementById(prefix+"Rows").innerHTML=result.segments.map(x=>"<tr><td>"+x.from+" → "+x.to+"</td><td>"+fmt(x.dh)+"</td><td>"+fmt(x.len,2)+"</td><td>"+fmt(x.correction)+"</td><td>"+fmt(x.correctedDh)+"</td><td>"+fmt(x.h)+"</td></tr>").join("");document.getElementById(prefix+"ProfileRows").innerHTML=result.points.map((p,i)=>"<tr><td>"+p.label+"</td><td>"+fmt(p.h)+"</td><td>"+(i?fmt(p.len,2):"—")+"</td><td>"+fmt(p.sta,2)+"</td><td>"+(i?fmt(p.dh):"—")+"</td><td>"+(i?fmt(p.slope,3)+"%":"—")+"</td></tr>").join("");document.getElementById(prefix+"Note").textContent="Misclosure = "+fmt(misclosure)+" m. Total jarak = "+fmt(result.total,2)+" m. Elevasi akhir setelah koreksi = "+fmt(result.points.at(-1).h)+" m.";};
  fill("report",report);fill("prop",prop);document.getElementById("results").hidden=false;drawChart("reportChart",report.points);drawChart("propChart",prop.points);showMethod("report");document.getElementById("results").scrollIntoView({behavior:"smooth",block:"start"});
 }catch(e){errorBox.textContent=e.message;}
}
const profileLabelsPlugin={
 id:"profileLabels",
 afterDatasetsDraw(chartInstance){
  const {ctx}=chartInstance,meta=chartInstance.getDatasetMeta(0);
  ctx.save();ctx.textAlign="center";ctx.textBaseline="middle";
  meta.data.forEach((point,i)=>{
   const p=chartInstance.data.datasets[0].data[i],pos=point.getProps(["x","y"],true);
   const labelY=pos.y-25;
   ctx.font="700 10px Arial";ctx.fillStyle="#176b50";
   ctx.fillText(fmt(p.y,3)+" m",pos.x,labelY);
   ctx.font="700 10px Arial";ctx.fillStyle="#263b32";
   const nameY=(i%2===0)?pos.y+25:pos.y+39;
   ctx.fillText(p.label,pos.x,nameY);
  });
  ctx.restore();
 }
};
function drawChart(canvasId,points){
 const old=canvasId==="reportChart"?reportChart:propChart;if(old)old.destroy();
 const instance=new Chart(document.getElementById(canvasId),{type:"line",data:{datasets:[{label:"Elevasi terkoreksi",data:points.map(p=>({x:p.sta,y:p.h,label:p.label})),borderColor:"#176b50",backgroundColor:"#176b50",borderWidth:2.2,pointRadius:4.5,pointHoverRadius:6,tension:0,fill:false}]},plugins:[profileLabelsPlugin],options:{responsive:true,maintainAspectRatio:false,parsing:false,layout:{padding:{top:30,right:22,bottom:24,left:12}},plugins:{legend:{display:true,labels:{usePointStyle:true,boxWidth:7,font:{size:10}}},tooltip:{callbacks:{title:a=>points[a[0].dataIndex].label,label:a=>"STA "+fmt(a.parsed.x,2)+" m · Elevasi "+fmt(a.parsed.y,3)+" m"}}},scales:{x:{type:"linear",title:{display:true,text:"Jarak kumulatif / STA (m)",font:{weight:"bold",size:11}},grid:{color:"#d9e2dc",lineWidth:1,borderDash:[4,4]},ticks:{font:{size:10},callback:v=>Number(v).toFixed(0)}},y:{title:{display:true,text:"Elevasi (m)",font:{weight:"bold",size:11}},grid:{color:"#d9e2dc",lineWidth:1,borderDash:[4,4]},ticks:{font:{size:10},callback:v=>Number(v).toFixed(2)}}}}});
 if(canvasId==="reportChart")reportChart=instance;else propChart=instance;
}
function showMethod(which){const report=which==="report";document.getElementById("reportPage").classList.toggle("active",report);document.getElementById("proportionalPage").classList.toggle("active",!report);document.getElementById("tabReport").classList.toggle("active",report);document.getElementById("tabProportional").classList.toggle("active",!report);}
document.getElementById("tabReport").addEventListener("click",()=>showMethod("report"));
document.getElementById("tabProportional").addEventListener("click",()=>showMethod("proportional"));
function updateDistances(){
 const k=Number(document.getElementById("stadiaK").value),c=Number(document.getElementById("stadiaC").value);
 [goRows,returnRows].forEach(t=>[...t.rows].forEach(r=>{
  const a=val(r,".baBS"),b=val(r,".bbBS"),d=val(r,".baFS"),e=val(r,".bbFS");
  r.querySelector(".distance-cell").textContent=[a,b,d,e].every(Number.isFinite)?fmt(dist(a,b,k,c)+dist(d,e,k,c),2)+" m":"—";
 }));
}
document.getElementById("addGo").addEventListener("click",()=>addSetup(goRows));
document.getElementById("addReturn").addEventListener("click",()=>addSetup(returnRows));
document.getElementById("calculate").addEventListener("click",calculate);
["stadiaK","stadiaC"].forEach(id=>document.getElementById(id).addEventListener("input",updateDistances));
document.getElementById("saveProject").addEventListener("click",saveProject);
document.getElementById("loadProject").addEventListener("click",()=>document.getElementById("projectFile").click());
document.getElementById("projectFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{loadProject(JSON.parse(await f.text()));}catch(err){document.getElementById("projectStatus").textContent=err.message;}e.target.value="";});
document.getElementById("reset").addEventListener("click",()=>{
 document.getElementById("startElevation").value="231.112";document.getElementById("knownEnd").value="232.538";
 document.getElementById("stadiaK").value="100";document.getElementById("stadiaC").value="0";
 goRows.innerHTML="";returnRows.innerHTML="";
 for(let i=0;i<SEGMENT_COUNT;i++){addSetup(goRows);addSetup(returnRows);}
 document.getElementById("results").hidden=true;errorBox.textContent="";if(reportChart){reportChart.destroy();reportChart=null;}if(propChart){propChart.destroy();propChart=null;}
});
for(let i=0;i<SEGMENT_COUNT;i++){addSetup(goRows);addSetup(returnRows);}


// DATUM v0.9.2 — Uji Kolimasi Waterpass (metode laporan praktikum)
function calculateCollimation(){
 const error=document.getElementById("collimationError"),results=document.getElementById("collimationResults");
 error.textContent="";results.hidden=true;
 try{
  const readPosition=(n)=>{
   const ids=["baB","btB","bbB","baM","btM","bbM"];
   const v=ids.map(id=>Number(document.getElementById("c"+n+id).value));
   if(!v.every(Number.isFinite)||ids.some(id=>document.getElementById("c"+n+id).value.trim()===""))throw Error("Lengkapi enam bacaan BA, BT, dan BB pada posisi alat "+n+".");
   const [baB,btB,bbB,baM,btM,bbM]=v;
   if(!(baB>=btB&&btB>=bbB&&baM>=btM&&btM>=bbM))throw Error("Urutan bacaan harus BA ≥ BT ≥ BB pada posisi alat "+n+".");
   const db=100*(baB-bbB),dm=100*(baM-bbM),dh=btB-btM;
   return{db,dm,dh,baB,btB,bbB,baM,btM,bbM};
  };
  const p1=readPosition(1),p2=readPosition(2),tol=Number(document.getElementById("collimationTolerance").value);
  if(!Number.isFinite(tol)||tol<=0)throw Error("Batas toleransi harus berupa angka lebih besar dari nol.");
  const denominator=(p2.db-p2.dm)-(p1.db-p1.dm);
  if(Math.abs(denominator)<1e-12)throw Error("Penyebut rumus bernilai nol atau terlalu kecil. Periksa jarak rambu pada kedua posisi.");
  const numerator=p2.dh-p1.dh,C=numerator/denominator,pass=Math.abs(C)<tol;
  document.getElementById("collimationValue").textContent=C.toFixed(8);
  document.getElementById("collimationUnit").textContent="m/m · "+(C*1000).toFixed(5)+" mm/m";
  const status=document.getElementById("collimationStatus");status.textContent=pass?"MEMENUHI TOLERANSI":"TIDAK MEMENUHI TOLERANSI";status.className="collimation-status "+(pass?"pass":"fail");
  document.getElementById("collimationBreakdown").innerHTML=
   "<tr><td>Jarak rambu belakang (Db)</td><td>"+p1.db.toFixed(3)+" m</td><td>"+p2.db.toFixed(3)+" m</td></tr>"+
   "<tr><td>Jarak rambu muka (Dm)</td><td>"+p1.dm.toFixed(3)+" m</td><td>"+p2.dm.toFixed(3)+" m</td></tr>"+
   "<tr><td>Beda tinggi (Δh)</td><td>"+p1.dh.toFixed(3)+" m</td><td>"+p2.dh.toFixed(3)+" m</td></tr>";
  document.getElementById("collimationFormula").innerHTML=
   "<strong>Substitusi rumus</strong><br>C = (Δh₂ − Δh₁) / [(Db₂ − Dm₂) − (Db₁ − Dm₁)]"+
   "<br>C = ("+p2.dh.toFixed(3)+" − "+p1.dh.toFixed(3)+") / [("+p2.db.toFixed(3)+" − "+p2.dm.toFixed(3)+") − ("+p1.db.toFixed(3)+" − "+p1.dm.toFixed(3)+")]"+
   "<br>C = "+numerator.toFixed(6)+" / "+denominator.toFixed(6)+" = "+C.toFixed(8)+" m/m";
  document.getElementById("collimationConclusion").textContent="Batas toleransi yang digunakan adalah −"+tol.toFixed(4)+" < C < +"+tol.toFixed(4)+" m/m. Nilai absolut C = "+Math.abs(C).toFixed(8)+" m/m "+(pass?"lebih kecil dari batas toleransi, sehingga alat memenuhi kriteria laporan praktikum.":"tidak lebih kecil dari batas toleransi, sehingga alat tidak memenuhi kriteria laporan praktikum.");
  results.hidden=false;
 }catch(e){error.textContent=e.message;}
}
document.getElementById("calculateCollimation").addEventListener("click",calculateCollimation);
document.getElementById("resetCollimation").addEventListener("click",()=>{
 ["c1baB","c1btB","c1bbB","c1baM","c1btM","c1bbM","c2baB","c2btB","c2bbB","c2baM","c2btM","c2bbM"].forEach(id=>document.getElementById(id).value="");
 document.getElementById("collimationTolerance").value="0.002";
 document.getElementById("collimationResults").hidden=true;
 document.getElementById("collimationError").textContent="";
});


// DATUM v0.9.3 — Theodolite instrument checks, based on Laprak Poligon.
function readDMS(prefix){
 const d=Number(document.getElementById(prefix+"deg").value),m=Number(document.getElementById(prefix+"min").value),s=Number(document.getElementById(prefix+"sec").value);
 if(![d,m,s].every(Number.isFinite)||d<0||d>360||m<0||m>=60||s<0||s>=60)throw Error("Periksa format sudut: derajat 0–360, menit dan detik 0–<60.");
 return d*3600+m*60+s;
}
function formatDMS(totalSeconds,precision=3){
 const sign=totalSeconds<0?"−":"",v=Math.abs(totalSeconds),d=Math.floor(v/3600),m=Math.floor((v-d*3600)/60),s=v-d*3600-m*60;
 return sign+d+"° "+String(m).padStart(2,"0")+"′ "+s.toFixed(precision).padStart(6,"0")+"″";
}
function setCheckStatus(id,pass){
 const el=document.getElementById(id);el.textContent=pass?"MEMENUHI TOLERANSI":"DI LUAR TOLERANSI";el.className="collimation-status "+(pass?"pass":"fail");
}
function calcTheodoliteCollimation(){
 const error=document.getElementById("theodoliteCollimationError"),result=document.getElementById("theodoliteCollimationResult");error.textContent="";result.hidden=true;
 try{
  const B=readDMS("colB"),LB=readDMS("colLB"),tol=Number(document.getElementById("colTolerance").value);
  if(!Number.isFinite(tol)||tol<=0)throw Error("Toleransi harus lebih besar dari nol.");
  // The report formula is β = (LB − B − 180°) / 2. Resolve the 360° wrap to the nearest 180° difference.
  let delta=LB-B;while(delta>180*3600)delta-=360*3600;while(delta< -180*3600)delta+=360*3600;
  const beta=(delta-180*3600)/2;
  const betaEquivalent=(delta+180*3600)/2;
  // Choose the branch whose magnitude is the smaller collimation deviation.
  const chosen=Math.abs(beta)<=Math.abs(betaEquivalent)?beta:betaEquivalent;
  const pass=Math.abs(chosen)<=tol;
  document.getElementById("theodoliteBeta").textContent=formatDMS(chosen,3);
  document.getElementById("theodoliteBetaSeconds").textContent=chosen.toFixed(3)+" detik busur (bertanda)";
  setCheckStatus("theodoliteCollimationStatus",pass);
  document.getElementById("theodoliteCollimationFormula").innerHTML="<strong>Rumus laporan praktikum</strong><br>β = (LB − B ± 180°) / 2<br>Selisih sudut terdekat = "+formatDMS(delta,3)+"<br>β terpilih = "+formatDMS(chosen,3)+" = "+chosen.toFixed(3)+"″";
  document.getElementById("theodoliteCollimationConclusion").textContent="Nilai absolut kesalahan = "+Math.abs(chosen).toFixed(3)+"″, dengan toleransi "+tol.toFixed(3)+"″. "+(pass?"Hasil memenuhi batas toleransi laporan.":"Hasil melampaui batas toleransi laporan.");
  result.hidden=false;
 }catch(e){error.textContent=e.message;}
}
function calcVerticalIndex(){
 const error=document.getElementById("verticalIndexError"),result=document.getElementById("verticalIndexResult");error.textContent="";result.hidden=true;
 try{
  const B=readDMS("idxB"),LB=readDMS("idxLB"),tol=Number(document.getElementById("idxTolerance").value);
  if(!Number.isFinite(tol)||tol<=0)throw Error("Toleransi harus lebih besar dari nol.");
  const p=180*3600-(LB+B)/2,pass=Math.abs(p)<=tol;
  document.getElementById("verticalIndexValue").textContent=formatDMS(p,3);
  document.getElementById("verticalIndexSeconds").textContent=p.toFixed(3)+" detik busur (bertanda)";
  setCheckStatus("verticalIndexStatus",pass);
  document.getElementById("verticalIndexFormula").innerHTML="<strong>Rumus laporan praktikum</strong><br>p = 180° − (LB + B) / 2<br>p = 180° − ("+formatDMS(LB,3)+" + "+formatDMS(B,3)+") / 2<br>p = "+formatDMS(p,3)+" = "+p.toFixed(3)+"″";
  document.getElementById("verticalIndexConclusion").textContent="Nilai absolut kesalahan = "+Math.abs(p).toFixed(3)+"″, dengan toleransi "+tol.toFixed(3)+"″. "+(pass?"Hasil memenuhi batas toleransi laporan.":"Hasil melampaui batas toleransi laporan.");
  result.hidden=false;
 }catch(e){error.textContent=e.message;}
}
document.getElementById("calcTheodoliteCollimation").addEventListener("click",calcTheodoliteCollimation);
document.getElementById("calcVerticalIndex").addEventListener("click",calcVerticalIndex);
document.getElementById("resetTheodoliteCollimation").addEventListener("click",()=>{
 ["colBdeg","colBmin","colBsec","colLBdeg","colLBmin","colLBsec"].forEach(id=>document.getElementById(id).value="");
 document.getElementById("colTolerance").value="10";document.getElementById("theodoliteCollimationResult").hidden=true;document.getElementById("theodoliteCollimationError").textContent="";
});
document.getElementById("resetVerticalIndex").addEventListener("click",()=>{
 ["idxBdeg","idxBmin","idxBsec","idxLBdeg","idxLBmin","idxLBsec"].forEach(id=>document.getElementById(id).value="");
 document.getElementById("idxTolerance").value="10";document.getElementById("verticalIndexResult").hidden=true;document.getElementById("verticalIndexError").textContent="";
});
