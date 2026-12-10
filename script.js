const goRows=document.getElementById("goRows"),returnRows=document.getElementById("returnRows"),errorBox=document.getElementById("error");
let chart=null;
const POINT_COUNT=8,SEGMENT_COUNT=7;
const pointNames=["BM 1","Patok 2","Patok 3","Patok 4","Patok 5","Patok 6","Patok 7","BM 2"];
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
 if(t.rows.length!==SEGMENT_COUNT)throw Error("Pengukuran "+name+" harus tepat 7 ruas untuk menghubungkan 8 patok (BM 1 sampai BM 2). Saat ini ada "+t.rows.length+" ruas.");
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
 document.getElementById("results").hidden=true;if(chart){chart.destroy();chart=null;}
 const msg=p.go.length===7&&p.back.length===7?"Project berhasil dibuka: 7 ruas pergi dan 7 ruas pulang.": "Project dibuka. Periksa jumlah ruas: versi DATUM ini memerlukan tepat 7 ruas pergi dan 7 ruas pulang; file ini berisi "+p.go.length+" dan "+p.back.length+".";
 document.getElementById("projectStatus").textContent=msg;
}
function calculate(){
 errorBox.textContent="";
 try{
  const h1=Number(document.getElementById("startElevation").value),h2=Number(document.getElementById("knownEnd").value),k=Number(document.getElementById("stadiaK").value),c=Number(document.getElementById("stadiaC").value);
  if(![h1,h2,k,c].every(Number.isFinite)||k<=0)throw Error("Periksa elevasi kontrol dan konstanta stadia; K harus > 0.");
  const go=read(goRows,"pergi",k,c),back=read(returnRows,"pulang",k,c),rev=[...back].reverse();
  const goTotal=go.reduce((s,x)=>s+x.dh,0),backForward=-back.reduce((s,x)=>s+x.dh,0);
  const mean=go.map((x,i)=>(x.dh-rev[i].dh)/2);
  const lengths=go.map((x,i)=>(x.length+rev[i].length)/2);
  const totalLength=lengths.reduce((s,x)=>s+x,0);
  if(lengths.some(x=>!Number.isFinite(x)||x<=0)||totalLength<=0)throw Error("Jarak setiap ruas harus lebih besar dari nol.");
  const meanTotal=mean.reduce((s,x)=>s+x,0),computedEnd=h1+meanTotal,misclosure=h2-computedEnd;
  let cumulative=0,prevElevation=h1;
  const points=[{label:pointNames[0],sta:0,h:h1,dh:0,len:0,slope:null}],segments=[];
  mean.forEach((dh,i)=>{
   cumulative+=lengths[i];
   const correction=misclosure*(cumulative/totalLength);
   const rawElevation=h1+mean.slice(0,i+1).reduce((s,x)=>s+x,0);
   const corrected=rawElevation+correction;
   const correctedDh=corrected-prevElevation;
   const slope=correctedDh/lengths[i]*100;
   const point={label:pointNames[i+1],sta:cumulative,h:corrected,dh:correctedDh,len:lengths[i],slope};
   points.push(point);
   segments.push({from:pointNames[i],to:pointNames[i+1],dh,go:go[i].dh,back:-rev[i].dh,len:lengths[i],correction,h:corrected});
   prevElevation=corrected;
  });
  document.getElementById("totalDh").textContent=fmt(goTotal)+" m";
  document.getElementById("computedEnd").textContent=fmt(computedEnd)+" m";
  document.getElementById("closureError").textContent=fmt(misclosure)+" m";
  document.querySelector(".metric:nth-child(1) span").textContent="ΔH total pergi";
  document.querySelector(".metric:nth-child(1) small").textContent="BM 1 → BM 2";
  document.querySelector(".metric:nth-child(2) span").textContent="Elevasi BM 2 hasil rata-rata";
  document.querySelector(".metric:nth-child(2) small").textContent="Sebelum koreksi penutup";
  document.getElementById("closureNote").textContent="Koreksi menuju elevasi kontrol BM 2: "+fmt(h2)+" m.";
  document.querySelector(".metric:nth-child(3) small").textContent="Elevasi kontrol − elevasi hasil hitung";
  document.getElementById("resultRows").innerHTML=segments.map(s=>"<tr><td>"+s.from+" → "+s.to+"</td><td>"+fmt(s.dh)+"</td><td>"+fmt(s.go)+"</td><td>"+fmt(s.back)+"</td><td>"+fmt(s.len,2)+"</td><td>"+fmt(s.correction)+"</td><td>"+fmt(s.h)+"</td></tr>").join("");
  document.getElementById("longSectionRows").innerHTML=points.map((p,i)=>"<tr><td>"+p.label+"</td><td>"+fmt(p.h)+"</td><td>"+(i?fmt(p.len,2):"—")+"</td><td>"+fmt(p.sta,2)+"</td><td>"+(i?fmt(p.dh):"—")+"</td><td>"+(i?fmt(p.slope,3)+"%":"—")+"</td></tr>").join("");
  document.getElementById("methodNote").textContent="Rata-rata ΔH tiap ruas dihitung dari pengukuran pergi dan pulang yang telah disamakan arahnya. Elevasi BM 2 sebelum koreksi = "+fmt(computedEnd)+" m; elevasi kontrol = "+fmt(h2)+" m; kesalahan penutup = "+fmt(misclosure)+" m. Koreksi dibagikan proporsional terhadap jarak kumulatif. Total jarak = "+fmt(totalLength,2)+" m.";
  document.getElementById("results").hidden=false;drawChart(points);document.getElementById("results").scrollIntoView({behavior:"smooth",block:"start"});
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
function drawChart(points){
 if(chart)chart.destroy();
 chart=new Chart(document.getElementById("profileChart"),{
  type:"line",
  data:{datasets:[{label:"Elevasi terkoreksi",data:points.map(p=>({x:p.sta,y:p.h,label:p.label})),borderColor:"#176b50",backgroundColor:"#176b50",borderWidth:2.2,pointRadius:4.5,pointHoverRadius:6,tension:0,fill:false}]},
  plugins:[profileLabelsPlugin],
  options:{
   responsive:true,maintainAspectRatio:false,parsing:false,
   layout:{padding:{top:30,right:22,bottom:24,left:12}},
   plugins:{
    legend:{display:true,labels:{usePointStyle:true,boxWidth:7,font:{size:10}}},
    tooltip:{callbacks:{title:a=>points[a[0].dataIndex].label,label:a=>"STA "+fmt(a.parsed.x,2)+" m · Elevasi "+fmt(a.parsed.y,3)+" m"}}
   },
   scales:{
    x:{type:"linear",title:{display:true,text:"Jarak kumulatif / STA (m)",font:{weight:"bold",size:11}},grid:{color:"#d9e2dc",lineWidth:1,borderDash:[4,4]},ticks:{font:{size:10},callback:v=>Number(v).toFixed(0)}},
    y:{title:{display:true,text:"Elevasi (m)",font:{weight:"bold",size:11}},grid:{color:"#d9e2dc",lineWidth:1,borderDash:[4,4]},ticks:{font:{size:10},callback:v=>Number(v).toFixed(2)}}
   }
  }
 });
}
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
document.getElementById("printProfile").addEventListener("click",()=>window.print());
document.getElementById("reset").addEventListener("click",()=>{
 document.getElementById("startElevation").value="231.112";document.getElementById("knownEnd").value="232.538";
 document.getElementById("stadiaK").value="100";document.getElementById("stadiaC").value="0";
 goRows.innerHTML="";returnRows.innerHTML="";
 for(let i=0;i<SEGMENT_COUNT;i++){addSetup(goRows);addSetup(returnRows);}
 document.getElementById("results").hidden=true;errorBox.textContent="";if(chart){chart.destroy();chart=null;}
});
for(let i=0;i<SEGMENT_COUNT;i++){addSetup(goRows);addSetup(returnRows);}
