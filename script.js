const goRows = document.getElementById("goRows");
const returnRows = document.getElementById("returnRows");
const errorBox = document.getElementById("error");
let chart = null;

function addSetup(target) {
  const n = target.rows.length + 1;
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>Setup ${n}</td>
    <td><input type="number" step="0.001" min="0" class="baBS" placeholder="BA" aria-label="BA BS"></td>
    <td><input type="number" step="0.001" min="0" class="btBS" placeholder="BT" aria-label="BT BS"></td>
    <td><input type="number" step="0.001" min="0" class="bbBS" placeholder="BB" aria-label="BB BS"></td>
    <td><input type="number" step="0.001" min="0" class="baFS" placeholder="BA" aria-label="BA FS"></td>
    <td><input type="number" step="0.001" min="0" class="btFS" placeholder="BT" aria-label="BT FS"></td>
    <td><input type="number" step="0.001" min="0" class="bbFS" placeholder="BB" aria-label="BB FS"></td>
    <td class="distance-cell">—</td>
    <td><button class="remove-row" type="button" aria-label="Hapus setup">×</button></td>`;
  tr.querySelector(".remove-row").addEventListener("click", () => { tr.remove(); renumber(target); updateDistances(); });
  tr.querySelectorAll("input").forEach(input => input.addEventListener("input", updateDistances));
  target.appendChild(tr);
}
function renumber(target) {
  [...target.rows].forEach((row,i) => row.cells[0].textContent = `Setup ${i+1}`);
}
function val(row, selector) {
  const raw = row.querySelector(selector).value.trim();
  return raw === "" ? NaN : Number(raw);
}
function fmt(n, d=3) { return Number(n).toFixed(d); }
function dist(upper, lower, k, c) { return k * (upper-lower) + c; }
function readDirection(target, label, k, c) {
  if (!target.rows.length) throw new Error(`Tambahkan minimal satu setup untuk pengukuran ${label}.`);
  return [...target.rows].map((row,i) => {
    const bu=val(row,".baBS"), bm=val(row,".btBS"), bl=val(row,".bbBS");
    const fu=val(row,".baFS"), fm=val(row,".btFS"), fl=val(row,".bbFS");
    if (![bu,bm,bl,fu,fm,fl].every(Number.isFinite) || [bu,bm,bl,fu,fm,fl].some(x=>x<0))
      throw new Error(`Lengkapi enam bacaan BA, BT, BB pada pengukuran ${label}, setup ${i+1}.`);
    if (!(bu>=bm && bm>=bl && fu>=fm && fm>=fl))
      throw new Error(`Urutan bacaan harus BA ≥ BT ≥ BB pada pengukuran ${label}, setup ${i+1}.`);
    const db=dist(bu,bl,k,c), df=dist(fu,fl,k,c);
    return {dh:bm-fm, db, df, length:db+df};
  });
}
function calculate() {
  errorBox.textContent="";
  try {
    const h1=Number(document.getElementById("startElevation").value);
    const h7=Number(document.getElementById("knownEnd").value);
    const k=Number(document.getElementById("stadiaK").value);
    const c=Number(document.getElementById("stadiaC").value);
    if (![h1,h7,k,c].every(Number.isFinite) || k<=0) throw new Error("Periksa elevasi kontrol dan konstanta stadia. K harus lebih besar dari nol.");
    const go=readDirection(goRows,"pergi",k,c);
    const back=readDirection(returnRows,"pulang",k,c);
    if(go.length!==back.length) throw new Error("Jumlah setup pergi dan pulang harus sama agar setiap ruas dapat dibandingkan.");
    if(go.some(x=>x.length<=0) || back.some(x=>x.length<=0)) throw new Error("Jarak optis harus lebih besar dari nol.");
    const known=h7-h1;
    const goTotal=go.reduce((s,x)=>s+x.dh,0);
    const backOrdered=[...back].reverse();
    const backRaw=back.reduce((s,x)=>s+x.dh,0);
    const backForward=-backRaw;
    const goClosure=goTotal-known;
    const backClosure=backForward-known;
    const meanTotal=(goTotal+backForward)/2;
    const meanSegments=go.map((g,i)=>(g.dh-backOrdered[i].dh)/2);
    const totalLength=go.reduce((s,x,i)=>s+(x.length+backOrdered[i].length)/2,0);
    let cumulative=0, cumulativeLength=0;
    const points=[{label:"Titik 1",raw:h1,corrected:h1}];
    const rows=meanSegments.map((dh,i)=>{
      cumulative+=dh;
      const length=(go[i].length+backOrdered[i].length)/2;
      cumulativeLength+=length;
      const raw=h1+cumulative;
      const correction=(known-(h1+meanTotal))*(cumulativeLength/totalLength);
      const corrected=raw+correction;
      points.push({label:`Titik ${i+2}`,raw,corrected});
      return {i:i+1,dh,length,go:go[i].dh,back:-backOrdered[i].dh,correction,corrected};
    });
    document.getElementById("totalDh").textContent=`${goTotal>=0?"+":""}${fmt(goTotal)} m`;
    document.getElementById("computedEnd").textContent=`${fmt(backForward)} m`;
    document.getElementById("closureError").textContent=`${fmt(goTotal-backForward)} m`;
    document.getElementById("closureNote").textContent="Selisih total ΔH pergi dan pulang (orientasi 1 → 7)";
    document.querySelector(".metric:nth-child(1) span").textContent="ΔH total pergi";
    document.querySelector(".metric:nth-child(2) span").textContent="ΔH total pulang (dibalik)";
    document.querySelector(".metric:nth-child(2) small").textContent="Sudah disamakan arah 1 → 7";
    document.querySelector(".metric:nth-child(3) small").textContent="Perbedaan hasil dua arah";
    document.getElementById("resultRows").innerHTML=rows.map(x=>`<tr><td>Ruas ${x.i} ( ${x.i}→${x.i+1} )</td><td>${x.dh>=0?"+":""}${fmt(x.dh)}</td><td>${fmt(x.go)}</td><td>${fmt(x.back)}</td><td>${fmt(x.length,2)}</td><td>${x.correction>=0?"+":""}${fmt(x.correction)}</td><td>${fmt(x.corrected)}</td></tr>`).join("");
    document.getElementById("methodNote").textContent=`Elevasi kontrol ΔH = ${fmt(known)} m. ΔH pergi = ${fmt(goTotal)} m; ΔH pulang setelah pembalikan orientasi = ${fmt(backForward)} m. Selisih kedua arah = ${fmt(goTotal-backForward)} m. Beda tinggi rata-rata per ruas dihitung dari (ΔH pergi − ΔH pulang mentah)/2. Koreksi penutup terhadap elevasi kontrol dibagikan proporsional terhadap jarak rata-rata kumulatif. Elevasi akhir hasil koreksi = ${fmt(points[points.length-1].corrected)} m.`;
    document.getElementById("results").hidden=false;
    drawChart(points);
    document.getElementById("results").scrollIntoView({behavior:"smooth",block:"start"});
  } catch(e) { errorBox.textContent=e.message; }
}
function drawChart(points) {
  if(chart) chart.destroy();
  chart=new Chart(document.getElementById("profileChart"),{type:"line",data:{labels:points.map(p=>p.label),datasets:[
    {label:"Elevasi rata-rata sebelum koreksi",data:points.map(p=>p.raw),borderColor:"#a5b0aa",borderDash:[5,5],borderWidth:2,pointRadius:3,tension:.2},
    {label:"Elevasi terkoreksi",data:points.map(p=>p.corrected),borderColor:"#176b50",backgroundColor:"#176b50",borderWidth:2.5,pointRadius:4,tension:.2}
  ]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:true}},scales:{y:{title:{display:true,text:"Elevasi (m)"}}}}});
}
document.getElementById("addGo").addEventListener("click",()=>addSetup(goRows));
document.getElementById("addReturn").addEventListener("click",()=>addSetup(returnRows));
document.getElementById("calculate").addEventListener("click",calculate);
document.getElementById("stadiaK").addEventListener("input",updateDistances);
document.getElementById("stadiaC").addEventListener("input",updateDistances);
function updateDistances(){
 const k=Number(document.getElementById("stadiaK").value),c=Number(document.getElementById("stadiaC").value);
 [goRows,returnRows].forEach(target=>[...target.rows].forEach(row=>{
  const a=val(row,".baBS"),b=val(row,".bbBS"),d=val(row,".baFS"),e=val(row,".bbFS");
  row.querySelector(".distance-cell").textContent=[a,b,d,e].every(Number.isFinite)?fmt(dist(a,b,k,c)+dist(d,e,k,c),2)+" m":"—";
 }));
}
document.getElementById("reset").addEventListener("click",()=>{
 document.getElementById("startElevation").value="231.112";
 document.getElementById("knownEnd").value="232.538";
 document.getElementById("stadiaK").value="100";
 document.getElementById("stadiaC").value="0";
 goRows.innerHTML="";returnRows.innerHTML="";
 for(let i=0;i<7;i++){addSetup(goRows);addSetup(returnRows);}
 document.getElementById("results").hidden=true;errorBox.textContent="";
 if(chart){chart.destroy();chart=null;}
});
for(let i=0;i<7;i++){addSetup(goRows);addSetup(returnRows);}
