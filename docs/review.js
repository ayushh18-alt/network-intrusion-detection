const byId = id => document.getElementById(id);
const percent = n => (100 * n).toFixed(2) + "%";
const count = n => n.toLocaleString("en-US");
const labels = ["Flow duration", "Forward packets", "Backward packets", "SYN flags", "RST flags", "Max payload (bytes)"];
const flowId = n => String(n).padStart(2, "0");
let forest;
let sampleRows;
let mapIndex = 0;

const icons = {
  github: "M9 22v-4q-5 1-6-3m12 7v-4q0-1-.8-2C21 15 22 9 19 6q.5-2-.2-4-2 0-4 2a13 13 0 0 0-6 0Q7 2 5 2q-.6 2 0 4C2 9 3 15 9.8 16Q9 17 9 18",
  external: "M6 18 18 6M7 6h11v11",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  left: "m14 6-6 6 6 6",
  right: "m10 6 6 6-6 6",
  upload: "M12 16V3M6 9l6-6 6 6M3 15v5h18v-5",
  download: "M12 3v13m-6-6 6 6 6-6M3 16v5h18v-5",
  play: "M6 3v18l14-9Z",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2",
  shield: "M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6",
  branch: "M2 9h5c5 0 5-5 10-5h5M2 12h20M2 15h5c5 0 5 5 10 5h5",
  file: "M14 2H5v20h14V7zM14 2v6h5M9 13h6m-6 4h4",
  cpu: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  inspect: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6M5 10h2l2-3 2 6 2-3h2",
  alert: "m12 3 10 17H2zM12 9v4m0 3v.2",
  check: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7",
};

function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`;
}
document.querySelectorAll("[data-icon]").forEach(el => el.innerHTML = icon(el.dataset.icon));

function badge(label) {
  return `<span class="badge ${label}">${icon(label === "Normal" ? "check" : "alert")}${label}</span>`;
}

// One branch per actual sample prediction, with the selected path highlighted.
function showFlow(index) {
  const n = sampleRows.length;
  mapIndex = (index + n) % n;
  const [id, label, , fwd, bwd, , , bytes] = sampleRows[mapIndex];
  const groups = ["Suspicious", "Normal"];
  const seen = { Suspicious: 0, Normal: 0 };
  const paths = sampleRows.map(([row, prediction], i) => {
    const y = 27 + 234 * i / (n - 1);
    const port = 115 + 58 * i / (n - 1);
    const end = (prediction === "Suspicious" ? 52 : 204) + seen[prediction] * 8;
    seen[prediction]++;
    const selected = i === mapIndex;
    return `<g class="${prediction} ${selected ? "chosen" : ""}">
      <path class="inbound" d="M66 ${y} C145 ${y} 136 ${port} 228 ${port}"/>
      <path d="M278 ${port} C359 ${port} 335 ${end} 415 ${end}"/>
      <rect class="hit" data-index="${i}" x="10" y="${y - 13}" width="88" height="26"/>
      <circle cx="66" cy="${y}" r="${selected ? 5 : 3}"/>
      <text x="40" y="${y+5}" text-anchor="end">${flowId(row)}</text>
    </g>`;
  });
  const outputs = groups.map((group, i) => {
    const amount = sampleRows.filter(row => row[1] === group).length;
    return `<g class="outcome ${group}" transform="translate(414 ${i ? 185 : 33})">
      <rect width="132" height="70" rx="10"/>
      <text x="15" y="27">${group}</text>
      <text class="amount" x="15" y="54">${amount} flows</text>
    </g>`;
  });
  byId("map").innerHTML = `<svg viewBox="0 0 574 288" role="img" aria-label="${n} synthetic records classified by the random forest">
    ${paths.join("")}
    <g class="processor">
      <rect x="210" y="101" width="84" height="84" rx="19"/>
      <rect x="216" y="107" width="72" height="72" rx="14"/>
      <image href="icon.svg" x="229" y="120" width="46" height="46"/>
    </g>
    <text class="model-name" x="252" y="212" text-anchor="middle">Random forest</text>
    ${outputs.join("")}
  </svg>`;
  byId("map-detail").innerHTML = `<strong>Flow ${flowId(id)}</strong>${badge(label)}
    <span>${fwd+bwd} packets</span><span>${bytes} B max</span>`;
}

function navigate() {
  const key = location.hash.slice(1);
  const active = ["analyze", "performance", "about"].includes(key) ? key : "overview";
  for (const link of document.querySelectorAll("nav a")) {
    const current = link.hash === "#" + active;
    byId(link.hash.slice(1)).hidden = !current;
    if (current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (active === "analyze" && sampleRows && !results.length && !byId("source").textContent) {
    showResults(sampleRows, "Synthetic sample");
  }
  window.scrollTo(0, 0);
}

function renderReport(report) {
  const r = report.test[report.selected];
  const attacks = r.TP + r.FN;
  const normal = r.TN + r.FP;
  const total = normal + attacks;
  const stats = [
    ["Test flows", count(total), "Recorded IoT traffic"],
    ["Precision", percent(r.precision), "Alerts that were correct"],
    ["Recall", percent(r.recall), "Labeled attacks detected"],
    ["F1 score", percent(r.F1), "Balance of precision and recall"]
  ];
  byId("metrics").innerHTML = stats.map(([name,value,info]) =>
    `<div>${name}<strong>${value}</strong><small>${info}</small></div>`).join("");
  byId("matrix").innerHTML = `<table><thead><tr><th>Actual ↓</th><th>Predicted normal</th><th>Predicted suspicious</th></tr></thead>
    <tbody><tr><th>Normal</th><td>${count(r.TN)}</td><td class="bad">${count(r.FP)}</td></tr>
    <tr><th>Suspicious</th><td class="bad">${count(r.FN)}</td><td>${count(r.TP)}</td></tr></tbody></table>`;
  byId("errors").innerHTML = `<strong>${r.FP} false alarms</strong> · ${percent(r.FP/normal)} of normal flows were flagged.<br>
    <strong>${r.FN} missed attacks</strong> · These attack records were classified as normal.`;
  byId("balance").innerHTML = `<div class="track"><div style="width:${percent(attacks/total)}"></div></div>
    <div class="row"><span>${count(attacks)} attacks (${percent(attacks/total)})</span><span>${count(normal)} normal</span></div>`;
  const ranked = forest.importance.map((weight,i) => [labels[i],weight]).sort((a,b) => b[1]-a[1]);
  byId("importance").innerHTML = ranked.map(([name,weight]) =>
    `<div class="bar">${name}<div class="track"><div style="width:${percent(weight)}"></div></div><b>${percent(weight)}</b></div>`).join("");
  const comparison = Object.entries(report.test);
  const measures = [["Precision","precision"],["Recall","recall"],["F1 score","F1"],["False alarms","FP"],["Missed attacks","FN"]];
  byId("comparison").innerHTML = `<thead><tr><th>Test metric</th>${comparison.map(([name]) => `<th>${name}</th>`).join("")}</tr></thead>
    <tbody>${measures.map(([name,key]) => `<tr><th>${name}</th>${comparison.map(([,scores]) =>
      `<td>${["FP","FN"].includes(key) ? count(scores[key]) : percent(scores[key])}</td>`).join("")}</tr>`).join("")}</tbody>`;
  byId("fields").innerHTML = forest.columns.map(name => `<code>${name}</code>`).join("");
}

function predict(values) {
  const x = values.map(Math.fround);
  let sum = 0;
  for (const tree of forest.trees) {
    let node = tree[0];
    while (Array.isArray(node)) {
      const [feature, threshold, left, right] = node;
      node = tree[x[feature] <= threshold ? left : right];
    }
    sum += node;
  }
  return sum / forest.trees.length > .5 ? "Suspicious" : "Normal";
}

function fields(line) {
  const result = [];
  const token = /,("(?:[^"]|"")*"|[^",]*)(?=,|$)/gy;
  // Prefix a delimiter so empty leading fields still advance the parser.
  const input = "," + line;
  token.lastIndex = 0;
  while (token.lastIndex < input.length) {
    const match = token.exec(input);
    if (!match || !match[0].length) throw Error("Check CSV quoting. Use one flow per line.");
    result.push(match[1].replace(/^"|"$/g,"").trim());
  }
  return result;
}

function analyze(text) {
  const lines = text.trim().split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2 || lines.length > 50001) throw Error("Include one header and 1–50,000 data rows.");
  const header = fields(lines.shift());
  const indices = forest.columns.map(name => {
    const index = header.indexOf(name);
    if (index < 0) throw Error("Missing column: " + name + ". Check the sample headers.");
    if (index !== header.lastIndexOf(name)) throw Error("Duplicate column: " + name);
    return index;
  });
  return lines.map((line,i) => {
    const row = fields(line);
    if (row.length !== header.length) throw Error("Check the field count in data row " + (i+1));
    const values = indices.map((index,j) => {
      const raw = row[index], value = Number(raw);
      if (!/^[+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) ||
          !Number.isFinite(Math.fround(value)) || (j && !Number.isSafeInteger(value))) {
        throw Error(`Data row ${i+1}: ${header[index]} needs a non-negative ${j ? "whole number" : "number"}.`);
      }
      return value;
    });
    return [i+1,predict(values),...values];
  });
}

let results = [];
let filtered = [];
let page = 0;
let selectedId;
const pageSize = 20;
const narrow = matchMedia("(max-width: 900px)");

function detailsFor([id, prediction, ...values]) {
  const packets = values[1] + values[2];
  const share = packets ? 100 * values[1] / packets : 0;
  return `<div class="row"><h2>Flow ${flowId(id)}</h2>${badge(prediction)}</div>
    <p>Random forest prediction</p>
    <dl>${labels.map((label, i) => `<div><dt>${label}</dt><dd>${values[i]}</dd></div>`).join("")}</dl>
    <h3>Packet direction</h3>
    <div class="track ${packets ? "" : "blank"}"><div style="width:${share}%"></div></div>
    <div class="row legend"><span>${values[1]} forward</span><span>${values[2]} backward</span></div>`;
}

function selectRow(id) {
  document.querySelector(".expanded")?.remove();
  selectedId = narrow.matches && id === selectedId ? null : id;
  for (const row of Array.from(byId("rows").rows)) {
    const active = Number(row.dataset.id) === selectedId;
    row.classList.toggle("selected", active);
    row.querySelector("button").setAttribute("aria-expanded", active);
    if (!active) continue;
    const detail = detailsFor(results[selectedId - 1]);
    if (narrow.matches) {
      row.insertAdjacentHTML("afterend", `<tr class="expanded"><td colspan="6">${detail}</td></tr>`);
    } else {
      byId("inspector").innerHTML = detail;
    }
  }
  byId("inspector").hidden = !selectedId || narrow.matches;
}

function display() {
  const pages = Math.max(1,Math.ceil(filtered.length/pageSize));
  const visible = filtered.slice(page*pageSize,(page+1)*pageSize);
  byId("rows").innerHTML = visible.map(([id,label,duration,fwd,bwd,,,bytes]) =>
    `<tr data-id="${id}"><td><button aria-label="Inspect flow ${id}">${flowId(id)}</button></td>
      <td>${badge(label)}</td><td>${duration}</td><td>${fwd+bwd}</td><td>${bytes}</td><td>${icon("right")}</td></tr>`).join("");
  byId("empty").hidden = !!filtered.length;
  const unit = filtered.length === 1 ? "flow" : "flows";
  byId("page").textContent = `${count(filtered.length)} matching ${unit} · Page ${page+1} of ${pages}`;
  byId("pages").hidden = pages === 1;
  byId("prev").disabled = page === 0;
  byId("next").disabled = page+1 >= pages;
  byId("download").disabled = !filtered.length;
  selectedId = null;
  selectRow(narrow.matches ? null : visible[0]?.[0]);
}

function filterRows(button) {
  for (const item of byId("filter").children) {
    item.setAttribute("aria-pressed", item === button);
  }
  page = 0;
  const label = button.textContent;
  filtered = label === "All" ? results : results.filter(row => row[1] === label);
  display();
}

function showResults(rows, source) {
  results = rows;
  byId("error").textContent = "";
  byId("source").textContent = source;
  document.querySelector("#sample span").textContent = rows === sampleRows ? "Reset sample" : "Run sample";
  byId("format").open = false;
  const alerts = rows.filter(row => row[1] === "Suspicious").length;
  const normal = rows.length - alerts;
  const ratio = percent(alerts / rows.length);
  byId("summary").innerHTML = `
    <div class="donut" aria-hidden="true" style="--share:${ratio}"></div>
    <div>Total flows<strong>${count(rows.length)}</strong></div>
    <div class="Suspicious">Suspicious<strong>${count(alerts)} <small>${ratio}</small></strong></div>
    <div class="Normal">Normal<strong>${count(normal)} <small>${percent(normal/rows.length)}</small></strong></div>`;
  filterRows(byId("filter").firstElementChild);
  byId("output").hidden = false;
}

let request = 0;
async function run(file) {
  const id = ++request;
  location.hash = "analyze";
  if (!file) {
    showResults(sampleRows, "Synthetic sample");
    return;
  }
  byId("output").hidden = true;
  byId("error").textContent = "";
  byId("source").textContent = "Checking and classifying flows…";
  document.querySelector("#sample span").textContent = "Run sample";
  try {
    if (!/\.csv$/i.test(file.name) || file.size > 5000000) throw Error("Choose a CSV up to 5 MB.");
    const buffer = await file.arrayBuffer();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (id !== request) return;
    const rows = analyze(new TextDecoder("utf-8",{fatal:true}).decode(buffer));
    showResults(rows, "Uploaded CSV · " + file.name);
  } catch (error) {
    if (id !== request) return;
    byId("source").textContent = "Could not analyze " + file.name;
    byId("format").open = true;
    byId("error").textContent = error instanceof TypeError ? "Save your file as a UTF-8 CSV and try again." : error.message;
  }
}

byId("filter").onclick = event => {
  const button = event.target.closest("button");
  if (button) filterRows(button);
};
byId("rows").onclick = event => {
  const row = event.target.closest("tr[data-id]");
  if (!row) return;
  selectRow(Number(row.dataset.id));
  if (narrow.matches && selectedId) row.scrollIntoView({block: "start"});
};
narrow.onchange = () => {
  if (filtered.length) display();
};
function changePage(offset) {
  page += offset;
  display();
  byId("filter").scrollIntoView();
  byId("rows").querySelector("button").focus({preventScroll: true});
}
byId("prev").onclick = () => changePage(-1);
byId("next").onclick = () => changePage(1);
byId("download").onclick = () => {
  const lines = [["row","prediction",...forest.columns],...filtered].map(row => row.join(","));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\n")],{type:"text/csv"}));
  a.download = "flow-review.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
};

window.onhashchange = navigate;
navigate();
async function read(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error(path);
  return response;
}

async function init() {
  const [model, report, csv] = await Promise.all([
    read("forest.json").then(r => r.json()),
    read("results.json").then(r => r.json()),
    read("sample.csv").then(r => r.text())
  ]);
  forest = model;
  sampleRows = analyze(csv);
  renderReport(report);
  showFlow(0);
  byId("map").onclick = event => {
    const index = event.target.dataset.index;
    if (index !== undefined) showFlow(Number(index));
  };
  byId("back").onclick = () => showFlow(mapIndex - 1);
  byId("forward").onclick = () => showFlow(mapIndex + 1);
  byId("try").onclick = async () => {
    await run();
    if (!narrow.matches) selectRow(mapIndex + 1);
  };
  byId("sample").onclick = () => run();
  document.querySelectorAll("[data-upload]").forEach(button => {
    button.onclick = () => byId("file").click();
  });
  byId("file").onchange = event => {
    const file = event.target.files[0];
    if (file) run(file);
    event.target.value = "";
  };
  document.querySelectorAll("#overview button, #sample, [data-upload]").forEach(button => button.disabled = false);
  byId("status").hidden = true;
  navigate();
}
init().catch(() => byId("status").textContent = "Could not load the analysis files. Check your connection and reload the page.");
