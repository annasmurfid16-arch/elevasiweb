const inputRows = document.getElementById("inputRows");
const errorBox = document.getElementById("error");
let profileChart = null;
let rowCount = 0;

function addRow(bs = "", fs = "", distance = "") {
  rowCount += 1;
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>Ruas ${rowCount}</td>
    <td><input type="number" step="0.001" min="0" class="bs" placeholder="0.000" value="${bs}" aria-label="Bacaan belakang ruas ${rowCount}"></td>
    <td><input type="number" step="0.001" min="0" class="fs" placeholder="0.000" value="${fs}" aria-label="Bacaan muka ruas ${rowCount}"></td>
    <td><input type="number" step="0.01" min="0" class="distance" placeholder="Opsional" value="${distance}" aria-label="Jarak ruas ${rowCount}"></td>
    <td><button class="remove-row" type="button" aria-label="Hapus ruas ${rowCount}">×</button></td>`;
  tr.querySelector(".remove-row").addEventListener("click", () => {
    tr.remove();
    renumberRows();
  });
  inputRows.appendChild(tr);
}
function renumberRows() {
  [...inputRows.rows].forEach((row, i) => {
    row.cells[0].textContent = `Ruas ${i + 1}`;
  });
  rowCount = inputRows.rows.length;
}
function numberFrom(selector, row) {
  const value = row.querySelector(selector).value.trim();
  return value === "" ? NaN : Number(value);
}
function format(value, digits = 3) {
  return Number(value).toFixed(digits);
}
function showError(message) {
  errorBox.textContent = message;
}
function calculate() {
  showError("");
  const start = Number(document.getElementById("startElevation").value);
  const knownText = document.getElementById("knownEnd").value.trim();
  const knownEnd = knownText === "" ? null : Number(knownText);
  const rows = [...inputRows.rows];
  if (!Number.isFinite(start)) return showError("Isi elevasi awal dengan angka yang valid.");
  if (knownEnd !== null && !Number.isFinite(knownEnd)) return showError("Elevasi akhir diketahui tidak valid.");
  if (!rows.length) return showError("Tambahkan minimal satu ruas pengukuran.");

  const segments = [];
  for (let i = 0; i < rows.length; i++) {
    const bs = numberFrom(".bs", rows[i]);
    const fs = numberFrom(".fs", rows[i]);
    const distanceText = rows[i].querySelector(".distance").value.trim();
    const distance = distanceText === "" ? null : Number(distanceText);
    if (!Number.isFinite(bs) || !Number.isFinite(fs) || bs < 0 || fs < 0) {
      return showError(`Lengkapi BS dan FS ruas ${i + 1} dengan angka nol atau lebih.`);
    }
    if (distance !== null && (!Number.isFinite(distance) || distance <= 0)) {
      return showError(`Jarak ruas ${i + 1} harus lebih besar dari nol, atau dikosongkan.`);
    }
    segments.push({bs, fs, distance, dh: bs - fs});
  }

  const totalDh = segments.reduce((sum, segment) => sum + segment.dh, 0);
  const computedEnd = start + totalDh;
  const hasCorrection = knownEnd !== null;
  const closure = hasCorrection ? computedEnd - knownEnd : null;
  const allDistances = segments.every(s => s.distance !== null);
  const useDistance = hasCorrection && allDistances;
  const totalWeight = useDistance
    ? segments.reduce((sum, s) => sum + s.distance, 0)
    : segments.length;

  let cumulativeDh = 0;
  let cumulativeWeight = 0;
  const points = [{label: "Awal", raw: start, corrected: start}];
  const resultRows = segments.map((segment, i) => {
    const elevationStart = start + cumulativeDh;
    cumulativeDh += segment.dh;
    cumulativeWeight += useDistance ? segment.distance : 1;
    const correction = hasCorrection ? -closure * cumulativeWeight / totalWeight : 0;
    const rawEnd = start + cumulativeDh;
    const correctedEnd = rawEnd + correction;
    points.push({label: `P${i + 1}`, raw: rawEnd, corrected: correctedEnd});
    return {i: i + 1, dh: segment.dh, elevationStart, correction, correctedEnd};
  });

  document.getElementById("totalDh").textContent = `${totalDh >= 0 ? "+" : ""}${format(totalDh)} m`;
  document.getElementById("computedEnd").textContent = `${format(computedEnd)} m`;
  document.getElementById("closureError").textContent = hasCorrection ? `${closure >= 0 ? "+" : ""}${format(closure)} m` : "—";
  document.getElementById("closureNote").textContent = hasCorrection ? "Elevasi hitung − elevasi diketahui" : "Masukkan elevasi akhir untuk koreksi";
  document.getElementById("resultRows").innerHTML = resultRows.map(r => `
    <tr><td>Ruas ${r.i}</td><td>${r.dh >= 0 ? "+" : ""}${format(r.dh)}</td><td>${format(r.elevationStart)}</td><td>${r.correction >= 0 ? "+" : ""}${format(r.correction)}</td><td>${format(r.correctedEnd)}</td></tr>`).join("");

  let methodText = "Elevasi akhir diketahui belum diisi, jadi aplikasi menampilkan elevasi hasil hitungan tanpa koreksi penutup.";
  if (hasCorrection && useDistance) {
    methodText = `Koreksi penutup = ${format(-closure)} m. Koreksi dibagikan proporsional terhadap jarak kumulatif tiap ruas (Σ jarak = ${format(totalWeight, 2)} m). Elevasi akhir terkoreksi = ${format(points[points.length - 1].corrected)} m.`;
  } else if (hasCorrection) {
    methodText = `Koreksi penutup = ${format(-closure)} m. Karena satu atau lebih jarak tidak diisi, koreksi dibagikan merata per ruas (${segments.length} ruas). Elevasi akhir terkoreksi = ${format(points[points.length - 1].corrected)} m.`;
  }
  document.getElementById("methodNote").textContent = methodText;
  document.getElementById("results").hidden = false;
  drawChart(points);
  document.getElementById("results").scrollIntoView({behavior: "smooth", block: "start"});
}
function drawChart(points) {
  const canvas = document.getElementById("profileChart");
  if (profileChart) profileChart.destroy();
  profileChart = new Chart(canvas, {
    type: "line",
    data: {
      labels: points.map(p => p.label),
      datasets: [
        {label: "Elevasi awal", data: points.map(p => p.raw), borderColor: "#a5b0aa", backgroundColor: "#a5b0aa", borderDash: [5, 5], borderWidth: 2, pointRadius: 3, tension: .25},
        {label: "Elevasi terkoreksi", data: points.map(p => p.corrected), borderColor: "#176b50", backgroundColor: "#176b50", borderWidth: 2.5, pointRadius: 4, tension: .25}
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: {mode: "index", intersect: false},
      plugins: {legend: {display: false}, tooltip: {callbacks: {label: context => `${context.dataset.label}: ${Number(context.raw).toFixed(3)} m`}}},
      scales: {
        x: {grid: {display: false}, ticks: {color: "#829087", font: {family: "DM Sans"}}},
        y: {title: {display: true, text: "Elevasi (m)", color: "#829087"}, ticks: {color: "#829087"}, grid: {color: "#edf1ed"}}
      }
    }
  });
}
document.getElementById("addRow").addEventListener("click", () => addRow());
document.getElementById("calculate").addEventListener("click", calculate);
document.getElementById("reset").addEventListener("click", () => {
  document.getElementById("startElevation").value = "100";
  document.getElementById("knownEnd").value = "";
  inputRows.innerHTML = "";
  rowCount = 0;
  addRow(); addRow(); addRow();
  document.getElementById("results").hidden = true;
  showError("");
  if (profileChart) { profileChart.destroy(); profileChart = null; }
});
addRow(1.500, 1.200, 20);
addRow(1.350, 1.700, 25);
addRow(1.600, 1.100, 15);
