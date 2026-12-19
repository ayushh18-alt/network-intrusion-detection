const byId = id => document.getElementById(id);
const percent = n => (100 * n).toFixed(2) + "%";
const count = n => n.toLocaleString("en-US");
const labels = ["Flow duration", "Forward packets", "Backward packets", "SYN flags", "RST flags", "Max payload"];
let forest;

function drawSignal() {
  const canvas = document.querySelector("canvas");
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width) return;
  const mobile = innerWidth <= 740;
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const start = mobile ? 0 : width * .38;
  const base = mobile ? height - 72 : height * .51;
  const scale = mobile ? 65 : height * .4;
  for (let line = 0; line < 84; line++) {
    const z = line / 84;
    ctx.fillStyle = line < 42 ? "#64ffdf" : "#4bbaff";
    for (let x = start; x <= width; x += 3) {
      const t = (x - start) / (width - start);
      const y = base + scale * (.59 * Math.sin(t * 9 - z * 3) +
        .26 * Math.cos(t * 14 + z * 2) + (z - .5) * .72);
      ctx.globalAlpha = Math.min(1,t * 3) * (.36 + .55 * Math.pow(Math.cos(z * 7), 8));
      ctx.fillRect(x, y, 1.4, 1.4);
    }
  }
}

function navigate() {
  const key = location.hash.slice(1);
  const active = ["analyze", "performance", "about"].includes(key) ? key : "overview";
  for (const link of document.querySelectorAll("nav a")) {
    const current = link.hash === "#" + active;
    byId(link.hash.slice(1)).hidden = !current;
    link.toggleAttribute("aria-current", current);
    if (current) link.setAttribute("aria-current", "page");
  }
  byId("evaluation").hidden = !["overview","performance"].includes(active);
  byId("method").hidden = !["overview","about"].includes(active);
  drawSignal();
  window.scrollTo(0, 0);
}

function renderReport(report) {
  const r = report.test[report.selected];
  const stats = [
    ["Test flows", count(r.TN+r.TP+r.FP+r.FN), "#87baff", "M2 12h5l3-9 4 18 3-9h5"],
    ["Precision", percent(r.precision), "#56efcf", "M12 2a10 10 0 1 0 .01 0M12 7a5 5 0 1 0 .01 0M12 12l9-9"],
    ["Recall", percent(r.recall), "#b59cff", "M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 12l3 3 5-6"],
    ["F1 score", percent(r.F1), "#ffbc77", "M4 20v-6M10 20V8M16 20V3M22 20V11"]
  ];
  byId("metrics").innerHTML = stats.map(([name,value,color,path]) =>
    `<article>${name}<strong>${value}</strong><svg aria-hidden="true" style="--tone:${color}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="${path}"/></svg></article>`).join("");
  byId("matrix").innerHTML = `<span></span> <div>Pred. normal</div><div>Pred. suspicious</div>
    <span>Normal</span><b>${count(r.TN)}</b><b class="bad">${count(r.FP)}</b>
    <span>Suspicious</span><b class="bad">${count(r.FN)}</b><b>${count(r.TP)}</b>`;
  byId("errors").textContent = `${r.FP} normal flows triggered false alarms (${percent(r.FP/(r.TN+r.FP))} of normal flows). ${r.FN} labeled attacks were missed.`;
  const ranked = forest.importance.map((weight,i) => [labels[i],weight]).sort((a,b) => b[1]-a[1]);
  byId("importance").innerHTML = ranked.map(([name,weight]) =>
    `<div class="bar">${name}<div><i style="width:${weight/ranked[0][1]*100}%"></i></div><b>${percent(weight)}</b></div>`).join("");
  byId("comparison").innerHTML = Object.entries(report.test).map(([name,m]) =>
    `<tr><td>${name}</td><td>${percent(m.precision)}</td><td>${percent(m.recall)}</td><td>${percent(m.F1)}</td><td>${count(m.FP)}</td><td>${m.FN}</td></tr>`).join("");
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

let results = [], filtered = [], page = 0;
function display() {
  const pages = Math.max(1,Math.ceil(filtered.length/20));
  byId("rows").innerHTML = filtered.slice(page*20,page*20+20).map(row =>
    `<tr class="${row[1]}">${row.map(value => `<td>${value}</td>`).join("")}</tr>`).join("");
  byId("page").textContent = `${filtered.length} matches · Page ${page+1} of ${pages}`;
  byId("prev").disabled = page === 0;
  byId("next").disabled = page+1 >= pages;
  byId("download").disabled = !filtered.length;
}
function filterRows() {
  page = 0;
  const filter = byId("filter");
  filtered = filter.selectedIndex ? results.filter(row => row[1] === filter.value) : results;
  display();
}
let request = 0;
async function run(file) {
  const id = ++request;
  location.hash = "analyze";
  byId("output").hidden = true;
  byId("error").textContent = "";
  try {
    if (file && (!/\.csv$/i.test(file.name) || file.size > 5000000)) throw Error("Choose a CSV up to 5 MB.");
    const buffer = file ? await file.arrayBuffer() : await (await fetch("sample.csv")).arrayBuffer();
    if (id !== request) return;
    results = analyze(new TextDecoder("utf-8",{fatal:true}).decode(buffer));
    byId("source").textContent = file ? "Uploaded file · " + file.name : "Synthetic sample";
    const alerts = results.filter(row => row[1] === "Suspicious").length;
    byId("summary").textContent = `${results.length} flows · ${alerts} suspicious · ${results.length-alerts} normal`;
    byId("filter").selectedIndex = 0;
    filterRows();
    byId("output").hidden = false;
  } catch (error) {
    if (id === request) byId("error").textContent = error.message;
  }
}

byId("filter").onchange = filterRows;
byId("prev").onclick = () => { page--; display(); };
byId("next").onclick = () => { page++; display(); };
byId("download").onclick = () => {
  const lines = [["row","prediction",...forest.columns],...filtered].map(row => row.join(","));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\n")],{type:"text/csv"}));
  a.download = "flow-review.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
};
window.onhashchange = navigate;
window.onresize = drawSignal;
navigate();
async function init() {
  const read = async path => {
    const response = await fetch(path);
    if (!response.ok) throw Error(path);
    return response.json();
  };
  const [model, report] = await Promise.all([read("forest.json"),read("results.json")]);
  forest = model;
  renderReport(report);
  byId("try").onclick = byId("sample").onclick = () => run();
  byId("choose").onclick = () => byId("file").click();
  byId("file").onchange = event => {
    const file = event.target.files[0];
    if (file) run(file);
    event.target.value = "";
  };
  byId("status").hidden = true;
}
init().catch(() => byId("status").textContent = "Model unavailable. Refresh to retry.");
