const inputRows = document.getElementById("inputRows");
const errorBox = document.getElementById("error");
let profileChart = null;
let rowCount = 0;

function addRow(bs = {}, fs = {}) {
  rowCount += 1;
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>Ruas ${rowCount}</td>
    <td><input type="number" step="0.001" min="0" class="bs-upper" placeholder="BA" aria-label="Benang atas BS ruas ${rowCount}" value="${bs.upper ?? ""}"></td>
    <td><input type="number" step="0.001" min="0" class="bs-middle" placeholder="BT" aria-label="Benang tengah BS ruas ${rowCount}" value="${bs.middle ?? ""}"></td>
    <td><input type="number" step="0.001" min="0" class="bs-lower" placeholder="BB" aria-label="Benang bawah BS ruas ${rowCount}" value="${bs.lower ?? ""}"></td>
    <td><input type="number" step="0.001" min="0" class="fs-upper" placeholder="BA" aria-label="Benang atas FS ruas ${rowCount}" value="${fs.upper ?? ""}"></td>
    <td><input type="number" step="0.001" min="0" class="fs-middle" placeholder="BT" aria-label="Benang tengah FS ruas ${rowCount}" value="${fs.middle ?? ""}"></td>
    <td><input type="number" step="0.001" min="0" class="fs-lower" placeholder="BB" aria-label="Benang bawah FS ruas ${rowCount}" value="${fs.lower ?? ""}"></td>
    <td class="distance-cell">—</td>
    <td><button class="remove-row" type="button" aria-label="Hapus ruas ${rowCount}">×</button></td>`;
  tr.querySelector(".remove-row").addEventListener("click", () => { tr.remove(); renumberRows(); updateDistances(); });
  tr.querySelectorAll("input").forEach(input => input.addEventListener("input", updateDistances));
  inputRows.appendChild(tr);
}
function renumberRows() {
  [...inputRows.rows].forEach((row, i) => { row.cells[0].textContent = `Ruas ${i + 1}`; });
  rowCount = inputRows.rows.length;
}
function readValue(selector, row) {
  const text = row.querySelector(selector).value.trim();
  return text === "" ? NaN : Number(text);
}
function format(value, digits = 3) { return Number(value).toFixed(digits); }
function showError(message) { errorBox.textContent = message; }
function stadiaDistance(upper, lower, k, c) { return k * (upper - lower) + c; }
function updateDistances() {
  const k = Number(document.getElementById("stadiaK").value);
  const c = Number(document.getElementById("stadiaC").value);
  [...inputRows.rows].forEach(row => {
    const bu = readValue(".bs-upper", row), bl = readValue(".bs-lower", row);
    const fu = readValue(".fs-upper", row), fl = readValue(".fs-lower", row);
    const valuesReady = [bu, bl, fu, fl].every(Number.isFinite) && Number.isFinite(k) && Number.isFinite(c);
    row.querySelector(".distance-cell").textContent = valuesReady
      ? format(stadiaDistance(bu, bl, k, c) + stadiaDistance(fu, fl, k, c), 2) + " m" : "—";
  });
}
function calculate() {
  showError("");
  const start = Number(document.getElementById("startElevation").value);
  const knownText = document.getElementById("knownEnd").value.trim();
  const knownEnd = knownText === "" ? null : Number(knownText);
  const k = Number(document.getElementById("stadiaK").value);
  const c = Number(document.getElementById("stadiaC").value);
  const rows = [...inputRows.rows];
  if (!Number.isFinite(start)) return showError("Isi elevasi awal dengan angka yang valid.");
  if (knownEnd !== null && !Number.isFinite(knownEnd)) return showError("Elevasi akhir diketahui tidak valid.");
  if (!Number.isFinite(k) || k <= 0 || !Number.isFinite(c)) return showError("Konstanta stadia K harus lebih besar dari nol dan C harus valid.");
  if (!rows.length) return showError("Tambahkan minimal satu ruas pengukuran.");

  const segments = [];
  for (let i = 0; i < rows.length; i++) {
    const bu = readValue(".bs-upper", rows[i]), bm = readValue(".bs-middle", rows[i]), bl = readValue(".bs-lower", rows[i]);
    const fu = readValue(".fs-upper", rows[i]), fm = readValue(".fs-middle", rows[i]), fl = readValue(".fs-lower", rows[i]);
    if (![bu, bm, bl, fu, fm, fl].every(Number.isFinite) || [bu, bm, bl, fu, fm, fl].some(v => v < 0)) {
      return showError(`Lengkapi BA, BT, dan BB untuk BS serta FS pada ruas ${i + 1} dengan angka nol atau lebih.`);
    }
    if (!(bu >= bm && bm >= bl) || !(fu >= fm && fm >= fl)) {
      return showError(`Periksa ruas ${i + 1}: urutan bacaan harus BA ≥ BT ≥ BB untuk BS dan FS.`);
    }
    const bsDistance = stadiaDistance(bu, bl, k, c);
    const fsDistance = stadiaDistance(fu, fl, k, c);
    if (bsDistance < 0 || fsDistance < 0) return showError(`Jarak optis ruas ${i + 1} tidak valid.`);
    segments.push({bsMiddle: bm, fsMiddle: fm, bsDistance, fsDistance, distance: bsDistance + fsDistance, dh: bm - fm});
  }
  const totalDh = segments.reduce((sum, s) => sum + s.dh, 0);
  const computedEnd = start + totalDh;
  const hasCorrection = knownEnd !== null;
  const closure = hasCorrection ? computedEnd - knownEnd : null;
  const allDistances = segments.every(s => s.distance > 0);
  const useDistance = hasCorrection && allDistances;
  const totalWeight = useDistance ? segments.reduce((sum, s) => sum + s.distance, 0) : segments.length;

  let cumulativeDh = 0, cumulativeWeight = 0;
  const points = [{label: "Awal", raw: start, corrected: start}];
  const resultRows = segments.map((s, i) => {
    const elevationStart = start + cumulativeDh;
    cumulativeDh += s.dh;
    cumulativeWeight += useDistance ? s.distance : 1;
    const correction = hasCorrection ? -closure * cumulativeWeight / totalWeight : 0;
    const rawEnd = start + cumulativeDh;
    const correctedEnd = rawEnd + correction;
    points.push({label: `P${i + 1}`, raw: rawEnd, corrected: correctedEnd});
    return {i: i + 1, dh: s.dh, elevationStart, bsDistance: s.bsDistance, fsDistance: s.fsDistance, distance: s.distance, correction, correctedEnd};
  });

  document.getElementById("totalDh").textContent = `${totalDh >= 0 ? "+" : ""}${format(totalDh)} m`;
  document.getElementById("computedEnd").textContent = `${format(computedEnd)} m`;
  document.getElementById("closureError").textContent = hasCorrection ? `${closure >= 0 ? "+" : ""}${format(closure)} m` : "—";
  document.getElementById("closureNote").textContent = hasCorrection ? "Elevasi hitung − elevasi diketahui" : "Masukkan elevasi akhir untuk koreksi";
  document.getElementById("resultRows").innerHTML = resultRows.map(r => `
    <tr><td>Ruas ${r.i}</td><td>${r.dh >= 0 ? "+" : ""}${format(r.dh)}</td><td>${format(r.bsDistance, 2)}</td><td>${format(r.fsDistance, 2)}</td><td>${format(r.distance, 2)}</td><td>${r.correction >= 0 ? "+" : ""}${format(r.correction)}</td><td>${format(r.correctedEnd)}</td></tr>`).join("");

  let methodText = `Jarak optis dihitung dengan D = K × (BA − BB) + C, menggunakan K = ${format(k, 3)} dan C = ${format(c, 3)} m. Elevasi akhir diketahui belum diisi, jadi belum ada koreksi penutup.`;
  if (hasCorrection && useDistance) {
    methodText = `Jarak optis tiap BS dan FS dihitung dengan D = K × (BA − BB) + C (K = ${format(k, 3)}, C = ${format(c, 3)} m). Jarak ruas = jarak BS + jarak FS. Koreksi penutup = ${format(-closure)} m dan dibagikan proporsional terhadap jarak kumulatif (Σ jarak = ${format(totalWeight, 2)} m). Elevasi akhir terkoreksi = ${format(points[points.length - 1].corrected)} m.`;
  } else if (hasCorrection) {
    methodText += ` Karena ada jarak ruas nol, koreksi dibagikan merata per ruas (${segments.length} ruas). Elevasi akhir terkoreksi = ${format(points[points.length - 1].corrected)} m.`;
  }
  document.getElementById("methodNote").textContent = methodText;
  document.getElementById("results").hidden = false;
  drawChart(points);
  document.getElementById("results").scrollIntoView({behavior: "smooth", block: "start"});
}
function drawChart(points) {
  if (profileChart) profileChart.destroy();
  profileChart = new Chart(document.getElementById("profileChart"), {
    type: "line",
    data: {labels: points.map(p => p.label), datasets: [
      {label: "Elevasi awal", data: points.map(p => p.raw), borderColor: "#a5b0aa", backgroundColor: "#a5b0aa", borderDash: [5,5], borderWidth: 2, pointRadius: 3, tension: .25},
      {label: "Elevasi terkoreksi", data: points.map(p => p.corrected), borderColor: "#176b50", backgroundColor: "#176b50", borderWidth: 2.5, pointRadius: 4, tension: .25}
    ]},
    options: {responsive: true, maintainAspectRatio: false, interaction: {mode:"index",intersect:false},
      plugins: {legend:{display:false},tooltip:{callbacks:{label:ctx => `${ctx.dataset.label}: ${Number(ctx.raw).toFixed(3)} m`}}},
      scales: {x:{grid:{display:false},ticks:{color:"#829087",font:{family:"DM Sans"}}},y:{title:{display:true,text:"Elevasi (m)",color:"#829087"},ticks:{color:"#829087"},grid:{color:"#edf1ed"}}}}
  });
}
document.getElementById("addRow").addEventListener("click", () => addRow());
document.getElementById("calculate").addEventListener("click", calculate);
document.getElementById("stadiaK").addEventListener("input", updateDistances);
document.getElementById("stadiaC").addEventListener("input", updateDistances);
document.getElementById("reset").addEventListener("click", () => {
  document.getElementById("startElevation").value = "100";
  document.getElementById("knownEnd").value = "";
  document.getElementById("stadiaK").value = "100";
  document.getElementById("stadiaC").value = "0";
  inputRows.innerHTML = ""; rowCount = 0;
  addRow(); addRow(); addRow();
  document.getElementById("results").hidden = true;
  showError("");
  if (profileChart) { profileChart.destroy(); profileChart = null; }
});
addRow(); addRow(); addRow();
