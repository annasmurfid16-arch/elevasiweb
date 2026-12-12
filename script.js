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
 const polyConfigIds=["polyFaceMode","polyType","polyAngleType","polyMethod","polySides","polyDistanceMode","polyStartX","polyStartY","polyRefX","polyRefY","polyTraverseDirection","polyStadiaK","polyStadiaC","polyEndX","polyEndY"];
 const captureRows=tbody=>[...tbody.rows].map(r=>({key:r.dataset.key,values:[...r.querySelectorAll("input")].map(x=>x.value)}));
 return{format:"ElevasiWebProject",version:"0.8",savedAt:new Date().toISOString(),values:Object.fromEntries(ids.map(id=>[id,document.getElementById(id).value])),go:[...goRows.rows].map(r=>selectors.map(q=>r.querySelector(q).value)),back:[...returnRows.rows].map(r=>selectors.map(q=>r.querySelector(q).value)),polygon:{config:Object.fromEntries(polyConfigIds.map(id=>[id,document.getElementById(id).value])),initialHA:{B:[...document.querySelectorAll("#polyInitialHaB input")].map(x=>x.value),LB:[...document.querySelectorAll("#polyInitialHaLB input")].map(x=>x.value)},angles:captureRows(polyAngleInputRows),vertical:captureRows(polyVerticalInputRows),distances:[...polyDistanceInputRows.rows].map(r=>({key:r.dataset.key,method:r.querySelector("select").value,value:r.querySelector("input").value})),activePage:document.getElementById("polyVerticalPage").hidden?"angle":"vertical"}};
}
function saveProject(){
 const blob=new Blob([JSON.stringify(projectData(),null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="datum-project-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 document.getElementById("projectStatus").textContent="Project DATUM (termasuk data poligon) berhasil diunduh. Simpan file ini di tempat aman.";
}
function loadProject(p){
 if(!p||p.format!=="ElevasiWebProject"||!p.values||!Array.isArray(p.go)||!Array.isArray(p.back))throw Error("File bukan Project DATUM yang valid.");
 ["startElevation","knownEnd","stadiaK","stadiaC"].forEach(id=>{if(p.values[id]!==undefined)document.getElementById(id).value=p.values[id];});
 goRows.innerHTML="";returnRows.innerHTML="";
 p.go.forEach(v=>addSetup(goRows,v));p.back.forEach(v=>addSetup(returnRows,v));updateDistances();
 if(p.polygon){
  const pc=p.polygon,config=pc.config||{};
  Object.entries(config).forEach(([id,value])=>{const el=document.getElementById(id);if(el)el.value=value;});
  buildPolyRows();
  if(pc.initialHA){[["#polyInitialHaB",pc.initialHA.B],["#polyInitialHaLB",pc.initialHA.LB]].forEach(([selector,values])=>{if(values)[...document.querySelectorAll(selector+" input")].forEach((el,i)=>el.value=values[i]??"");});}
  const restore=(tbody,saved)=>{(saved||[]).forEach(item=>{const row=[...tbody.rows].find(r=>r.dataset.key===item.key);if(row)row.querySelectorAll("input").forEach((el,i)=>el.value=item.values[i]??"");});};
  restore(polyAngleInputRows,pc.angles);restore(polyVerticalInputRows,pc.vertical);(pc.distances||[]).forEach(item=>{const row=[...polyDistanceInputRows.rows].find(r=>r.dataset.key===item.key);if(row){row.querySelector("select").value=item.method||"optical";row.querySelector("input").value=item.value||"";row.querySelector("select").disabled=polyDistanceMode.value!=="mixed";row.querySelector("input").disabled=polyDistanceMode.value==="optical"||(polyDistanceMode.value==="mixed"&&row.querySelector("select").value!=="manual");}});setPolygonPage(pc.activePage==="vertical"?"vertical":"angle");
  document.getElementById("polyError").textContent="";document.getElementById("polyResults").hidden=true;
 }
 document.getElementById("results").hidden=true;if(reportChart){reportChart.destroy();reportChart=null;}if(propChart){propChart.destroy();propChart=null;}
 const msg=(p.polygon?"Project DATUM berhasil dibuka, termasuk data poligon. ":"Project waterpass berhasil dibuka. ")+(p.go.length===7&&p.back.length===7?"7 ruas pergi dan 7 ruas pulang.":"Jumlah ruas pergi/pulang: "+p.go.length+"/"+p.back.length+".");
 document.getElementById("projectStatus").textContent=msg;
}
function calculate(){
 errorBox.textContent="";
 try{
  const mode=document.getElementById("levelMode").value;
  const h1=Number(document.getElementById("startElevation").value),endRaw=document.getElementById("knownEnd").value.trim(),h2=endRaw===""?NaN:Number(endRaw),k=Number(document.getElementById("stadiaK").value),c=Number(document.getElementById("stadiaC").value);
  if(!Number.isFinite(h1)||!Number.isFinite(k)||k<=0||!Number.isFinite(c))throw Error("Periksa elevasi BM awal dan konstanta stadia; K harus > 0.");
  const go=read(goRows,"pergi",k,c);
  let back=[],rev=[],mean;
  if(mode==="roundtrip"){
   if(!Number.isFinite(h2))throw Error("Masukkan elevasi BM akhir untuk mode pergi–pulang.");
   back=read(returnRows,"pulang",k,c);rev=[...back].reverse();
   mean=go.map((x,i)=>(x.dh-rev[i].dh)/2);
  }else{
   if(mode==="go-known"&&!Number.isFinite(h2))throw Error("Masukkan elevasi BM akhir yang diketahui untuk menghitung koreksi penutup.");
   mean=go.map(x=>x.dh);
  }
  const goTotal=go.reduce((sum,x)=>sum+x.dh,0),meanTotal=mean.reduce((sum,x)=>sum+x,0),computedEnd=h1+meanTotal;
  const hasClosure=mode==="roundtrip"||mode==="go-known",misclosure=hasClosure?h2-computedEnd:null;
  const build=(lengths,equal)=>{
   const total=lengths.reduce((sum,x)=>sum+x,0);if(lengths.some(x=>!Number.isFinite(x)||x<=0)||total<=0)throw Error("Jarak setiap ruas harus lebih besar dari nol.");
   let cumulative=0,previous=h1;const points=[{label:"BM Awal",sta:0,h:h1,dh:0,len:0,slope:null}],segments=[];
   mean.forEach((dh,i)=>{cumulative+=lengths[i];const correction=hasClosure?(equal?misclosure/mean.length:misclosure*(cumulative/total)):0,raw=h1+mean.slice(0,i+1).reduce((sum,x)=>sum+x,0),corrected=raw+correction,correctedDh=corrected-previous,slope=correctedDh/lengths[i]*100;points.push({label:pointNames[i+1]||("Titik "+(i+1)),sta:cumulative,h:corrected,dh:correctedDh,len:lengths[i],slope});segments.push({from:pointNames[i]||("Titik "+i),to:pointNames[i+1]||("Titik "+(i+1)),dh,len:lengths[i],correction,h:corrected,correctedDh});previous=corrected;});
   return{points,segments,total};
  };
  const report=build(go.map(x=>x.length),true),prop=build(mode==="roundtrip"?go.map((x,i)=>(x.length+rev[i].length)/2):go.map(x=>x.length),false);
  const fill=(prefix,result)=>{
   document.getElementById(prefix+"Dh").textContent=fmt(goTotal)+" m";
   document.getElementById(prefix+"End").textContent=fmt(computedEnd)+" m";
   document.getElementById(prefix+"Misclosure").textContent=hasClosure?fmt(misclosure)+" m":"Tidak tersedia";
   document.getElementById(prefix+"Rows").innerHTML=result.segments.map(x=>"<tr><td>"+x.from+" → "+x.to+"</td><td>"+fmt(x.dh)+"</td><td>"+fmt(x.len,2)+"</td><td>"+fmt(x.correction)+"</td><td>"+fmt(x.correctedDh)+"</td><td>"+fmt(x.h)+"</td></tr>").join("");
   document.getElementById(prefix+"ProfileRows").innerHTML=result.points.map((p,i)=>"<tr><td>"+p.label+"</td><td>"+fmt(p.h)+"</td><td>"+(i?fmt(p.len,2):"—")+"</td><td>"+fmt(p.sta,2)+"</td><td>"+(i?fmt(p.dh):"—")+"</td><td>"+(i?fmt(p.slope,3)+"%":"—")+"</td></tr>").join("");
   document.getElementById(prefix+"Note").textContent=hasClosure?"Misclosure = "+fmt(misclosure)+" m. Total jarak = "+fmt(result.total,2)+" m. Elevasi akhir setelah koreksi = "+fmt(result.points.at(-1).h)+" m.":"Mode pergi saja tanpa BM akhir diketahui: koreksi penutup tidak diterapkan. Elevasi yang ditampilkan merupakan elevasi hasil observasi mentah.";
  };
  fill("report",report);fill("prop",prop);
  document.querySelector("#reportPage .method-intro p").textContent=hasClosure?"Koreksi dibagi rata ke setiap ruas, menggunakan jarak pengukuran pergi.":"Tidak ada BM akhir sebagai kontrol; koreksi penutup tidak diterapkan.";
  document.querySelector("#proportionalPage .method-intro p").textContent=hasClosure?(mode==="roundtrip"?"Koreksi dibagikan berdasarkan jarak kumulatif dan jarak rata-rata pergi–pulang.":"Koreksi dibagikan berdasarkan jarak kumulatif pengukuran pergi."): "Tidak ada BM akhir sebagai kontrol; koreksi penutup tidak diterapkan.";
  document.querySelector("#results .result-heading p").textContent=mode==="roundtrip"?"Pengolahan dua arah dengan pemeriksaan salah penutup.":hasClosure?"Pengolahan satu arah dengan kontrol elevasi BM akhir.":"Pengolahan satu arah tanpa kontrol elevasi akhir.";
  document.querySelector("#reportPage .metric small:nth-child(3)").textContent=mode==="roundtrip"?"Hasil rata-rata pergi-pulang":"Hasil pengukuran pergi";
  document.querySelector("#proportionalPage .metric small:nth-child(3)").textContent=mode==="roundtrip"?"Hasil rata-rata pergi-pulang":"Hasil pengukuran pergi";
  document.getElementById("results").hidden=false;drawChart("reportChart",report.points);drawChart("propChart",prop.points);showMethod("report");document.getElementById("results").scrollIntoView({behavior:"smooth",block:"start"});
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
document.getElementById("levelMode").addEventListener("change",()=>{const mode=document.getElementById("levelMode").value;document.getElementById("returnBlock").hidden=mode!=="roundtrip";document.getElementById("knownEnd").disabled=mode==="go-free";document.getElementById("knownEnd").placeholder=mode==="go-free"?"Tidak diperlukan":"Elevasi BM akhir";});
document.getElementById("addGo").addEventListener("click",()=>addSetup(goRows));
document.getElementById("addReturn").addEventListener("click",()=>addSetup(returnRows));
document.getElementById("calculate").addEventListener("click",calculate);
["stadiaK","stadiaC"].forEach(id=>document.getElementById(id).addEventListener("input",updateDistances));
document.getElementById("saveProject").addEventListener("click",saveProject);
document.getElementById("savePolygonProject").addEventListener("click",saveProject);
document.getElementById("loadPolygonProject").addEventListener("click",()=>document.getElementById("projectFile").click());
document.getElementById("loadProject").addEventListener("click",()=>document.getElementById("projectFile").click());
document.getElementById("projectFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{loadProject(JSON.parse(await f.text()));}catch(err){document.getElementById("projectStatus").textContent=err.message;}e.target.value="";});
document.getElementById("reset").addEventListener("click",()=>{
 document.getElementById("startElevation").value="231.112";document.getElementById("knownEnd").value="232.538";document.getElementById("levelMode").value="roundtrip";document.getElementById("returnBlock").hidden=false;document.getElementById("knownEnd").disabled=false;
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


// DATUM v0.13.0 — staged polygon observations (HA first, zenith/stadia second).
const polyFaceMode=document.getElementById("polyFaceMode"),polyType=document.getElementById("polyType"),polyAngleType=document.getElementById("polyAngleType"),polyMethod=document.getElementById("polyMethod"),polySides=document.getElementById("polySides");
const polyAngleInputRows=document.getElementById("polyAngleInputRows"),polyVerticalInputRows=document.getElementById("polyVerticalInputRows"),polyDistanceInputRows=document.getElementById("polyDistanceInputRows"),polyDistanceMode=document.getElementById("polyDistanceMode");
const normAz=a=>((a%360)+360)%360;
const degFmt=a=>normAz(a).toFixed(6)+"°";
const azimuthDMS=a=>{let total=Math.round(normAz(a)*360000)/100;let d=Math.floor(total/3600);total-=d*3600;let m=Math.floor(total/60);let s=total-m*60;if(s>=59.995){s=0;m++;}if(m>=60){m=0;d=(d+1)%360;}return String(d).padStart(3,"0")+"° "+String(m).padStart(2,"0")+"′ "+s.toFixed(2).replace(".",",").padStart(5,"0")+"″";};
const numFmt=(v,d=4)=>Number(v).toFixed(d);
const polyDms=(prefix,value="")=>{const v=Number(value);return '<input type="number" min="0" step="1" class="'+prefix+'-deg" placeholder="°" value="'+(value===""?"":Math.floor(v))+'"><input type="number" min="0" max="59" step="1" class="'+prefix+'-min" placeholder="′" value="'+(value===""?"":Math.floor((v-Math.floor(v))*60))+'"><input type="number" min="0" max="59.999" step="0.001" class="'+prefix+'-sec" placeholder="″" value="'+(value===""?"":(((v*3600)%60).toFixed(3)))+'">';};
function polyReadDms(row,prefix,label){
 const d=row.querySelector("."+prefix+"-deg"),m=row.querySelector("."+prefix+"-min"),s=row.querySelector("."+prefix+"-sec");
 if(!d||!m||!s||[d,m,s].some(x=>x.value.trim()===""))return NaN;
 const dv=Number(d.value),mv=Number(m.value),sv=Number(s.value);
 if(![dv,mv,sv].every(Number.isFinite)||dv<0||mv<0||mv>=60||sv<0||sv>=60)throw Error("Periksa format "+label+" (menit/detik harus kurang dari 60).");
 return dv+mv/60+sv/3600;
}
function polyInput(row,cls,placeholder=""){
 return '<input type="number" step="0.001" class="'+cls+'" placeholder="'+placeholder+'">';
}
function polyStationName(i){return i===0?"BM U":"P"+i;}
function buildPolyRows(){
 const n=Math.max(3,Math.min(30,Math.floor(Number(polySides.value)||3)));polySides.value=n;
 const oldAngle=new Map([...polyAngleInputRows.querySelectorAll("tr[data-key]")].map(r=>[r.dataset.key,[...r.querySelectorAll("input")].map(x=>x.value)]));
 const oldVertical=new Map([...polyVerticalInputRows.querySelectorAll("tr[data-key]")].map(r=>[r.dataset.key,[...r.querySelectorAll("input")].map(x=>x.value)]));
 const oldDistance=new Map([...polyDistanceInputRows.querySelectorAll("tr[data-key]")].map(r=>[r.dataset.key,[r.querySelector("select")?.value||"optical",r.querySelector("input")?.value||""]]));
 const angleCount=polyType.value==="closed"?n:n-1,face=polyFaceMode.value;
 polyAngleInputRows.innerHTML="";polyVerticalInputRows.innerHTML="";polyDistanceInputRows.innerHTML="";
 for(let i=0;i<n;i++){
  const station=polyStationName(i);
  const angleObs=[["bsb","BS · B",i===0?"P6":"Titik sebelumnya"],["fsb","FS · B",i===0?"P1":"Titik berikutnya"],["fslb","FS · LB",i===0?"P1":"Titik berikutnya"],["bslb","BS · LB",i===0?"P6":"Titik sebelumnya"]];
  angleObs.forEach(([key,obs,target])=>{
   const r=document.createElement("tr");r.dataset.key=station+"-"+key;
   r.innerHTML="<td>"+station+"</td><td>"+obs+"</td><td>"+target+"</td><td>"+polyDms("poly-"+key+"-d")+"</td>";
   const inputs=r.querySelectorAll("input"),saved=oldAngle.get(r.dataset.key);
   if(saved)inputs.forEach((el,k)=>el.value=saved[k]||"");
   if(i>=angleCount)r.querySelectorAll("input").forEach(el=>el.disabled=true);
   if((face==="B"&&key.includes("lb"))||(face==="LB"&&key.includes("b")&&!key.includes("lb")))r.querySelectorAll("input").forEach(el=>el.disabled=true);
   polyAngleInputRows.appendChild(r);
  });
  const distanceRow=document.createElement("tr");distanceRow.dataset.key=station;
  const target=i===n-1?"BM U":"P"+(i+1),oldD=oldDistance.get(station);
  distanceRow.innerHTML="<td>"+station+" → "+target+"</td><td><select class=\"poly-distance-method\"><option value=\"manual\">Pita ukur</option><option value=\"optical\">Optis</option></select></td><td><input class=\"poly-distance-manual\" type=\"number\" min=\"0\" step=\"0.001\" placeholder=\"Jarak horizontal (m)\"></td>";
  const dm=distanceRow.querySelector("select"),di=distanceRow.querySelector("input");
  if(oldD){dm.value=oldD[0];di.value=oldD[1];}else dm.value=polyDistanceMode.value==="manual"?"manual":"optical";
  dm.disabled=polyDistanceMode.value!=="mixed";
  di.disabled=polyDistanceMode.value==="optical"||(polyDistanceMode.value==="mixed"&&dm.value!=="manual");
  dm.addEventListener("change",()=>{di.disabled=dm.value!=="manual";});
  polyDistanceInputRows.appendChild(distanceRow);
  const verticalObs=[["bsb","BS · B"],["fsb","FS · B"],["fslb","FS · LB"],["bslb","BS · LB"]];
  verticalObs.forEach(([key,label])=>{
   const r=document.createElement("tr");r.dataset.key=station+"-"+key;
   const prefix="poly-z"+key;
   r.innerHTML="<td>"+station+"</td><td>"+label+"</td><td>"+polyDms(prefix)+"</td><td>"+polyInput(r,"poly-ba"+key,"BA")+"</td><td>"+polyInput(r,"poly-bt"+key,"BT")+"</td><td>"+polyInput(r,"poly-bb"+key,"BB")+"</td>";
   const saved=oldVertical.get(r.dataset.key),inputs=r.querySelectorAll("input");
   if(saved)inputs.forEach((el,k)=>el.value=saved[k]||"");
   if((face==="B"&&key.includes("lb"))||(face==="LB"&&key.includes("b")&&!key.includes("lb")))inputs.forEach(el=>el.disabled=true);
   polyVerticalInputRows.appendChild(r);
  });
 }
 document.getElementById("polyEndControls").hidden=polyType.value!=="connected";
}
function setPolygonPage(page){
 const angle=page==="angle";
 document.getElementById("polyAnglePage").hidden=!angle;document.getElementById("polyVerticalPage").hidden=angle;
 document.getElementById("polyAnglePage").classList.toggle("active",angle);document.getElementById("polyVerticalPage").classList.toggle("active",!angle);
 document.getElementById("polyAngleTab").classList.toggle("active",angle);document.getElementById("polyVerticalTab").classList.toggle("active",!angle);
 document.getElementById("polyAngleTab").setAttribute("aria-selected",String(angle));document.getElementById("polyVerticalTab").setAttribute("aria-selected",String(!angle));
}
function polyRead(){
 const type=polyType.value,n=Number(polySides.value),angleCount=type==="closed"?n:n-1,face=polyFaceMode.value;
 const angleRows=[...polyAngleInputRows.rows],verticalRows=[...polyVerticalInputRows.rows],K=Number(document.getElementById("polyStadiaK").value),C=Number(document.getElementById("polyStadiaC").value);
 const sx=Number(document.getElementById("polyStartX").value),sy=Number(document.getElementById("polyStartY").value);
 const rx=Number(document.getElementById("polyRefX").value),ry=Number(document.getElementById("polyRefY").value);
 if(!Number.isFinite(K)||K<=0||!Number.isFinite(C))throw Error("Periksa konstanta stadia K dan C.");
 if(["polyStartX","polyStartY","polyRefX","polyRefY"].some(id=>document.getElementById(id).value.trim()==="")||![sx,sy,rx,ry].every(Number.isFinite))throw Error("Masukkan koordinat X dan Y BM U serta BM referensi.");
 if(Math.hypot(rx-sx,ry-sy)<1e-9)throw Error("Koordinat BM referensi dan BM U tidak boleh sama.");
 const azRef=normAz(Math.atan2(rx-sx,ry-sy)*180/Math.PI);
 const initialB=polyReadDms(document.getElementById("polyInitialHaB"),"poly-initial-b","HA awal B");
 const initialLB=polyReadDms(document.getElementById("polyInitialHaLB"),"poly-initial-lb","HA awal LB");
 let initialHA;
 if(face==="B"){if(!Number.isFinite(initialB))throw Error("Masukkan HA awal teropong B di BM U.");initialHA=initialB;}
 else if(face==="LB"){if(!Number.isFinite(initialLB))throw Error("Masukkan HA awal teropong LB di BM U.");initialHA=initialLB;}
 else{
  if(![initialB,initialLB].every(Number.isFinite))throw Error("Lengkapi HA awal B dan LB di BM U.");
  const diff=((initialLB-initialB+540)%360)-180;initialHA=normAz(initialB+diff/2);
 }
 const az=normAz(azRef+initialHA);
 const anglesB=[],anglesLB=[],angles=[],dB=[],dLB=[],zB=[],zLB=[],distances=[],distanceMethods=[],rawObservations=[];
 const findAngle=(station,key)=>angleRows.find(r=>r.dataset.key===station+"-"+key);
 const findVertical=(station,key)=>verticalRows.find(r=>r.dataset.key===station+"-"+key);
 const direction=document.getElementById("polyTraverseDirection").value;
 for(let i=0;i<n;i++){
  const station=polyStationName(i);let ab=NaN,alb=NaN;
  if(i<angleCount){
   if(face!=="LB"){
    const bs=polyReadDms(findAngle(station,"bsb"),"poly-bsb-d","HA BS B"),fs=polyReadDms(findAngle(station,"fsb"),"poly-fsb-d","HA FS B");
    if(![bs,fs].every(Number.isFinite))throw Error("Lengkapi HA BS dan FS teropong B pada stasiun "+station+".");
    const ha=normAz(fs-bs);ab=direction==="clockwise"?(ha===0?0:360-ha):ha;anglesB.push(ab);
   }
   if(face!=="B"){
    const fs=polyReadDms(findAngle(station,"fslb"),"poly-fslb-d","HA FS LB"),bs=polyReadDms(findAngle(station,"bslb"),"poly-bslb-d","HA BS LB");
    if(![fs,bs].every(Number.isFinite))throw Error("Lengkapi HA FS dan BS teropong LB pada stasiun "+station+".");
    const ha=normAz(fs-bs);alb=direction==="clockwise"?(ha===0?0:360-ha):ha;anglesLB.push(alb);
   }
   if(face==="B")angles.push(ab);else if(face==="LB")angles.push(alb);else{const diff=((alb-ab+540)%360)-180;angles.push(normAz(ab+diff/2));}
  }
  const distanceRow=polyDistanceInputRows.querySelector('tr[data-key="'+station+'"]');
  const sideMode=polyDistanceMode.value==="mixed"?distanceRow.querySelector("select").value:polyDistanceMode.value;
  const manualValue=distanceRow.querySelector("input").value.trim();
  let db=NaN,dlb=NaN,sideDistance=NaN;
  const obs={};
  if(sideMode==="manual"){
   sideDistance=Number(manualValue);
   if(manualValue===""||!Number.isFinite(sideDistance)||sideDistance<=0)throw Error("Masukkan jarak pita ukur horizontal yang valid untuk sisi "+station+" → "+(i===n-1?"BM U":"P"+(i+1))+".");
  }else{
   const readObservation=(key,label)=>{
    const r=findVertical(station,key),z=polyReadDms(r,"poly-z"+key,"zenit "+label);
    const get=cls=>{const el=r.querySelector("."+cls);return el&&!el.disabled&&el.value.trim()!==""?Number(el.value):NaN;};
    const ba=get("poly-ba"+key),bt=get("poly-bt"+key),bb=get("poly-bb"+key);
    if(![z,ba,bt,bb].every(Number.isFinite))throw Error("Lengkapi zenit, BA, BT, dan BB "+label+" pada stasiun "+station+".");
    if(!(ba>=bt&&bt>=bb))throw Error("Urutan bacaan "+label+" harus BA ≥ BT ≥ BB pada stasiun "+station+".");
    const slope=K*(ba-bb)+C;if(slope<=0)throw Error("Jarak optis "+label+" harus lebih besar dari nol.");
    return{zenith:normAz(z),ba,bt,bb,slope};
   };
   if(face!=="LB"){obs.bsb=readObservation("bsb","BS B");obs.fsb=readObservation("fsb","FS B");}
   if(face!=="B"){obs.fslb=readObservation("fslb","FS LB");obs.bslb=readObservation("bslb","BS LB");}
   const horizontalDistance=(o,isLB)=>{const zen=isLB?360-o.zenith:o.zenith;return o.slope*Math.sin(zen*Math.PI/180);};
   const vb=face==="LB"?null:{...obs.fsb,d:horizontalDistance(obs.fsb,false)};
   const vlb=face==="B"?null:{...obs.fslb,d:horizontalDistance(obs.fslb,true)};
   db=vb?vb.d:NaN;dlb=vlb?vlb.d:NaN;
   sideDistance=face==="B"?db:face==="LB"?dlb:(db+dlb)/2;
  }
  rawObservations.push({station,...obs});
  dB.push(db);dLB.push(dlb);zB.push(obs.fsb?obs.fsb.zenith:NaN);zLB.push(obs.fslb?obs.fslb.zenith:NaN);
  distanceMethods.push(sideMode);distances.push(sideDistance);
 }
 return{type,n,angleCount,face,angleType:document.getElementById("polyAngleType").value,anglesB,anglesLB,angles,dB,dLB,zB,zLB,distances,distanceMethods,rawObservations,sx,sy,rx,ry,azRef,initialHA,az,direction};
}
function calculatePolygon(){
 const error=document.getElementById("polyError"),results=document.getElementById("polyResults");error.textContent="";results.hidden=true;
 try{
  const p=polyRead(),method=polyMethod.value;
  if(p.type!=="closed")throw Error("Alur BM referensi–BM U pada versi ini menggunakan poligon tertutup.");
  let corrected=[...p.angles],angularMisclosure=0,angleCorrection=0;
  const isExterior=p.angleType==="exterior";
  const theoretical=isExterior?(p.n+2)*180:(p.n-2)*180;
  angularMisclosure=p.angles.reduce((a,b)=>a+b,0)-theoretical;
  angleCorrection=-angularMisclosure/p.n;corrected=p.angles.map(a=>a+angleCorrection);
  const interiorCorrected=isExterior?corrected.map(a=>360-a):corrected;
  const azimuths=[p.az];
  for(let i=1;i<p.n;i++){
   const beta=interiorCorrected[i];
   azimuths.push(normAz(azimuths[i-1]+180-beta));
  }
  const dx=p.distances.map((d,i)=>d*Math.sin(azimuths[i]*Math.PI/180)),dy=p.distances.map((d,i)=>d*Math.cos(azimuths[i]*Math.PI/180));
  const sumX=dx.reduce((a,b)=>a+b,0),sumY=dy.reduce((a,b)=>a+b,0),totalD=p.distances.reduce((a,b)=>a+b,0);
  const fx=-sumX,fy=-sumY,adjustable=true;
  const absX=dx.reduce((a,b)=>a+Math.abs(b),0),absY=dy.reduce((a,b)=>a+Math.abs(b),0);
  const corrX=p.distances.map((d,i)=>method==="transit"?(absX?fx*Math.abs(dx[i])/absX:0):fx*d/totalD);
  const corrY=p.distances.map((d,i)=>method==="transit"?(absY?fy*Math.abs(dy[i])/absY:0):fy*d/totalD);
  let x=p.sx,y=p.sy;
  const coordinateRows=p.distances.map((d,i)=>{const cx=corrX[i],cy=corrY[i];x+=dx[i]+cx;y+=dy[i]+cy;return{side:(i===0?"BM U → P1":i===p.n-1?"P"+i+" → BM U":"P"+i+" → P"+(i+1)),d,az:azimuths[i],dx:dx[i],dy:dy[i],cx,cy,x,y};});
  const linearError=Math.hypot(fx,fy),precision=linearError>1e-12?totalD/linearError:Infinity;
  document.getElementById("polyAngularError").textContent=numFmt(angularMisclosure*3600,2)+"″";
  document.getElementById("polyAngularCorrection").textContent="Koreksi tiap sudut: "+numFmt(angleCorrection*3600,2)+"″";
  document.getElementById("polyLinearError").textContent=numFmt(linearError,4)+" m";
  document.getElementById("polyLinearParts").textContent="fX = "+numFmt(fx,4)+" m · fY = "+numFmt(fy,4)+" m";
  document.getElementById("polyPrecision").textContent=Number.isFinite(precision)?"1 : "+Math.round(precision).toLocaleString("id-ID"):"Tepat";
  document.getElementById("polyPrecisionNote").textContent="ΣD / √(fX² + fY²)";
  document.getElementById("polyInitialAzimuth").textContent=azimuthDMS(p.az);
  const sumMeasured=p.angles.reduce((a,b)=>a+b,0),sumCorrected=corrected.reduce((a,b)=>a+b,0);
  document.getElementById("polyAngleRows").innerHTML=p.angles.map((a,i)=>"<tr><td>"+polyStationName(i)+"</td><td>"+(Number.isFinite(p.anglesB[i])?numFmt(p.anglesB[i],6)+"°":"—")+"</td><td>"+(Number.isFinite(p.anglesLB[i])?numFmt(p.anglesLB[i],6)+"°":"—")+"</td><td>"+numFmt(a,6)+"°</td><td>"+numFmt(angleCorrection*3600,3)+"″</td><td>"+numFmt(corrected[i],6)+"°</td><td>"+(i<p.n-1?azimuthDMS(azimuths[i+1]):"—")+"</td></tr>").join("")+"<tr><th>TOTAL Σ</th><th>—</th><th>—</th><th>"+numFmt(sumMeasured,6)+"°</th><th>"+numFmt(angleCorrection*3600*p.n,3)+"″</th><th>"+numFmt(sumCorrected,6)+"°</th><th>—</th></tr>";
  document.getElementById("polyAngleNote").textContent="Jenis sudut: "+(isExterior?"sudut luar refleks (Σ teori = (n + 2) × 180°)":"sudut dalam (Σ teori = (n − 2) × 180°)")+". Koreksi tiap titik K(β) = (Σ teori − Σ ukur) / n. Baris TOTAL memvalidasi Σ sudut terkoreksi. Azimut BM U → BM referensi = "+azimuthDMS(p.azRef)+". HA orientasi awal (BS BM referensi, FS P1) = "+azimuthDMS(p.initialHA)+". Azimut awal BM U → P1 = "+azimuthDMS(p.az)+". Sudut di BM U yang masuk Σ sudut adalah sudut penutup; orientasi awal tidak dihitung sebagai sudut poligon. Σ ukur = "+numFmt(p.angles.reduce((a,b)=>a+b,0),6)+"°. Σ teoritis = "+numFmt(theoretical,6)+"°. fβ = "+numFmt(angularMisclosure,6)+"°.";
  document.getElementById("polyCoordinateRows").innerHTML=coordinateRows.map((r,i)=>"<tr><td>"+r.side+"</td><td>"+(Number.isFinite(p.dB[i])?numFmt(p.dB[i],3):"—")+"</td><td>"+(Number.isFinite(p.dLB[i])?numFmt(p.dLB[i],3):"—")+"</td><td>"+numFmt(r.d,3)+"</td><td>"+azimuthDMS(r.az)+"</td><td>"+numFmt(r.dx,4)+"</td><td>"+numFmt(r.dy,4)+"</td><td>"+numFmt(r.cx,4)+"</td><td>"+numFmt(r.cy,4)+"</td><td>"+numFmt(r.x,4)+"</td><td>"+numFmt(r.y,4)+"</td></tr>").join("");
  const methodName=method==="laprak"?"Metode Laprak":method==="bowditch"?"Bowditch (Compass Rule)":"Transit Rule";
  document.getElementById("polyCoordinateNote").textContent=(method==="transit"?"Transit Rule membagi fX menurut |ΔX|/Σ|ΔX| dan fY menurut |ΔY|/Σ|ΔY|.":"Koreksi X dan Y dibagi proporsional terhadap panjang sisi: kΔX = fX × Di/ΣD dan kΔY = fY × Di/ΣD.")+" BM ekor tidak dimasukkan sebagai sisi. Total jarak poligon = "+numFmt(totalD,3)+" m.";
  document.getElementById("polyConclusion").textContent="Metode terpilih: "+methodName+". Koordinat akhir setelah koreksi = X "+numFmt(x,4)+" m; Y "+numFmt(y,4)+" m. Titik akhir kembali ke BM U.";
  document.getElementById("polySummary").textContent="Lintasan tertutup: "+["BM U",...Array.from({length:p.n-1},(_,i)=>"P"+(i+1)),"BM U"].join(" → ")+". Setiap label titik menampilkan koordinat X dan Y; label pada garis menunjukkan jarak sisi yang digunakan. BM referensi hanya digunakan untuk azimut awal.";
  const vertices=[{x:p.sx,y:p.sy,label:"BM U"},...coordinateRows.slice(0,-1).map((r,i)=>({x:r.x,y:r.y,label:"P"+(i+1)}))];
  const allX=vertices.map(v=>v.x),allY=vertices.map(v=>v.y),minX=Math.min(...allX),maxX=Math.max(...allX),minY=Math.min(...allY),maxY=Math.max(...allY);
  const span=Math.max(maxX-minX,maxY-minY)||1,pad=span*0.24,scale=650/(span+2*pad),px=xv=>125+(xv-minX+pad)*scale,py=yv=>650-(yv-minY+pad)*scale;
  const svgPts=[...vertices,vertices[0]].map(v=>px(v.x)+","+py(v.y)).join(" ");
  const lineLabels=vertices.map((v,i)=>{const next=vertices[(i+1)%vertices.length],mx=(px(v.x)+px(next.x))/2,my=(py(v.y)+py(next.y))/2,dx=px(next.x)-px(v.x),dy=py(next.y)-py(v.y),len=Math.hypot(dx,dy)||1,ox=-dy/len*15,oy=dx/len*15;return'<text class="poly-distance-label" x="'+(mx+ox)+'" y="'+(my+oy)+'" text-anchor="middle">'+numFmt(coordinateRows[i].d,3)+' m</text>';}).join("");
  const pointLabels=vertices.map(v=>'<circle cx="'+px(v.x)+'" cy="'+py(v.y)+'" r="5" fill="#176b50"/><text class="poly-point-label" x="'+(px(v.x)+9)+'" y="'+(py(v.y)-12)+'"><tspan x="'+(px(v.x)+9)+'" dy="0">'+v.label+'</tspan><tspan x="'+(px(v.x)+9)+'" dy="13">X '+numFmt(v.x,3)+'</tspan><tspan x="'+(px(v.x)+9)+'" dy="12">Y '+numFmt(v.y,3)+'</tspan></text>').join("");
  document.getElementById("polyPlot").innerHTML='<svg viewBox="0 0 900 720" role="img" aria-label="Poligon dengan koordinat setiap titik dan jarak setiap sisi"><polyline points="'+svgPts+'" fill="none" stroke="#176b50" stroke-width="3" stroke-linejoin="round"/>'+lineLabels+pointLabels+'</svg>';
  results.hidden=false;results.scrollIntoView({behavior:"smooth",block:"start"});
 }catch(e){error.textContent=e.message;if(/HA|koordinat|BM referensi/.test(e.message))setPolygonPage("angle");else setPolygonPage("vertical");}
}
polyType.addEventListener("change",buildPolyRows);polyAngleType.addEventListener("change",buildPolyRows);polyFaceMode.addEventListener("change",buildPolyRows);
polyDistanceMode.addEventListener("change",buildPolyRows);
document.getElementById("polyBuildRows").addEventListener("click",buildPolyRows);
document.getElementById("polyAngleTab").addEventListener("click",()=>setPolygonPage("angle"));
document.getElementById("polyVerticalTab").addEventListener("click",()=>setPolygonPage("vertical"));
document.getElementById("polyNextVertical").addEventListener("click",()=>setPolygonPage("vertical"));
document.getElementById("polyBackAngle").addEventListener("click",()=>setPolygonPage("angle"));
document.getElementById("polyCalculate").addEventListener("click",calculatePolygon);
document.getElementById("polyReset").addEventListener("click",()=>{
 polyType.value="closed";polyAngleType.value="interior";polyMethod.value="laprak";polyFaceMode.value="both";polySides.value=6;polyDistanceMode.value="manual";polyTraverseDirection.value="clockwise";
 ["polyStartX","polyStartY","polyRefX","polyRefY","polyStadiaK","polyStadiaC","polyEndX","polyEndY"].forEach((id,i)=>document.getElementById(id).value=["","","","","100","0","1500","1500"][i]);
 document.querySelectorAll("#polyInitialHaB input,#polyInitialHaLB input").forEach(el=>el.value="");
 document.getElementById("polyError").textContent="";document.getElementById("polyResults").hidden=true;buildPolyRows();setPolygonPage("angle");
});
buildPolyRows();setPolygonPage("angle");

/* DATUM v0.19.0 — multi-page module navigation */
(function(){
 const views=[...document.querySelectorAll("[data-view]")];
 const links=[...document.querySelectorAll("[data-page]")];
 function showPage(page,updateHash=true){
  if(!views.some(v=>v.dataset.view===page))page="dashboard";
  views.forEach(v=>{const active=v.dataset.view===page;v.classList.toggle("active",active);v.hidden=!active;});
  document.querySelectorAll(".side-link").forEach(v=>v.classList.toggle("active",v.dataset.page===page));
  if(updateHash)history.replaceState(null,"",page==="dashboard"?"#dashboard":"#"+page);
  window.scrollTo({top:0,behavior:"auto"});
  if(page==="waterpass"&&typeof reportChart!=="undefined"&&reportChart)reportChart.resize();
  if(page==="waterpass"&&typeof propChart!=="undefined"&&propChart)propChart.resize();
 }
 links.forEach(v=>v.addEventListener("click",()=>showPage(v.dataset.page)));
 const initial=["#waterpass","#theodolite"].includes(location.hash)?location.hash.slice(1):"dashboard";
 showPage(initial,false);
 window.addEventListener("hashchange",()=>showPage(location.hash.slice(1),false));
})();
