#!/usr/bin/env node
// Generates the original LensBench multimodal dataset: programmatically
// rendered SVG assets with exact ground truth. Deterministic under fixed
// seeds; rerunning reproduces byte-identical assets and manifest hashes.
// License: MIT (original generated assets, no third-party content).
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const head = (title) => `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420" role="img" aria-label="${esc(title)}"><rect width="640" height="420" fill="#ffffff"/><text x="320" y="36" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="bold" fill="#111">${esc(title)}</text>`;
const COLORS = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed"];

function barChart(seed) {
  const r = rng(seed);
  const labels = ["Alpha", "Beta", "Gamma", "Delta"];
  const values = labels.map(() => 10 + Math.floor(r() * 80));
  const max = Math.max(...values);
  let svg = head("Quarterly units by product");
  values.forEach((v, i) => {
    const h = (v / max) * 280, x = 90 + i * 130;
    svg += `<rect x="${x}" y="${360 - h}" width="80" height="${h}" fill="${COLORS[i]}"/><text x="${x + 40}" y="385" text-anchor="middle" font-family="sans-serif" font-size="15">${labels[i]}</text><text x="${x + 40}" y="${350 - h}" text-anchor="middle" font-family="sans-serif" font-size="14">${v}</text>`;
  });
  svg += `<line x1="60" y1="360" x2="600" y2="360" stroke="#111"/></svg>`;
  const best = labels[values.indexOf(max)];
  return { svg, question: "Which product has the highest value, and what is that value? Answer like: Beta, 72.",
           groundTruth: `${best}, ${max}`, check: { type: "contains", expected: [best, String(max)] } };
}
function lineChart(seed) {
  const r = rng(seed);
  const points = Array.from({ length: 6 }, () => 20 + Math.floor(r() * 60));
  const max = Math.max(...points);
  const coords = points.map((v, i) => [80 + i * 96, 360 - (v / max) * 280]);
  let svg = head("Monthly active users (thousands)");
  svg += `<polyline fill="none" stroke="#2563eb" stroke-width="3" points="${coords.map((c) => c.join(",")).join(" ")}"/>`;
  coords.forEach((c, i) => {
    svg += `<circle cx="${c[0]}" cy="${c[1]}" r="5" fill="#dc2626"/><text x="${c[0]}" y="${c[1] - 12}" text-anchor="middle" font-family="sans-serif" font-size="13">${points[i]}</text><text x="${c[0]}" y="388" text-anchor="middle" font-family="sans-serif" font-size="13">M${i + 1}</text>`;
  });
  svg += `<line x1="60" y1="360" x2="600" y2="360" stroke="#111"/></svg>`;
  return { svg, question: "What is the value at M6? Answer with just the number.",
           groundTruth: String(points[5]), check: { type: "numeric", expected: points[5] } };
}
function pieChart(seed) {
  const r = rng(seed);
  const a = 30 + Math.floor(r() * 30), b = 20 + Math.floor(r() * 20), c = 100 - a - b;
  const parts = [["Web", a, COLORS[0]], ["Mobile", b, COLORS[1]], ["Other", c, COLORS[2]]];
  let angle = -90, svg = head("Traffic share by platform (%)");
  for (const [label, v, color] of parts) {
    const sweep = (v / 100) * 360, rad = (d) => (d * Math.PI) / 180;
    const x1 = 250 + 140 * Math.cos(rad(angle)), y1 = 220 + 140 * Math.sin(rad(angle));
    const x2 = 250 + 140 * Math.cos(rad(angle + sweep)), y2 = 220 + 140 * Math.sin(rad(angle + sweep));
    svg += `<path d="M250,220 L${x1.toFixed(1)},${y1.toFixed(1)} A140,140 0 ${sweep > 180 ? 1 : 0} 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${color}"/>`;
    angle += sweep;
  }
  parts.forEach(([label, v, color], i) => {
    svg += `<rect x="440" y="${150 + i * 40}" width="18" height="18" fill="${color}"/><text x="466" y="${165 + i * 40}" font-family="sans-serif" font-size="16">${label} ${v}%</text>`;
  });
  svg += "</svg>";
  return { svg, question: "What percentage of traffic is Mobile? Answer with just the number.",
           groundTruth: String(b), check: { type: "numeric", expected: b } };
}
function tableAsset(seed) {
  const r = rng(seed);
  const rows = [["North", 120 + Math.floor(r() * 200)], ["South", 120 + Math.floor(r() * 200)], ["East", 120 + Math.floor(r() * 200)]];
  let svg = head("Regional sales (USD thousands)");
  svg += `<rect x="120" y="80" width="400" height="44" fill="#111"/><text x="150" y="109" font-family="sans-serif" font-size="17" fill="#fff">Region</text><text x="400" y="109" font-family="sans-serif" font-size="17" fill="#fff">Sales</text>`;
  rows.forEach(([name, v], i) => {
    const y = 124 + i * 56;
    svg += `<rect x="120" y="${y}" width="400" height="56" fill="${i % 2 ? "#f3f4f6" : "#ffffff"}" stroke="#d1d5db"/><text x="150" y="${y + 36}" font-family="sans-serif" font-size="17">${name}</text><text x="400" y="${y + 36}" font-family="sans-serif" font-size="17">${v}</text>`;
  });
  svg += "</svg>";
  const total = rows.reduce((acc, x) => acc + x[1], 0);
  return { svg, question: "What is the total sales across all regions (USD thousands)? Answer with just the number.",
           groundTruth: String(total), check: { type: "numeric", expected: total } };
}
function invoiceAsset(seed) {
  const r = rng(seed);
  const qty = 2 + Math.floor(r() * 8), price = 15 + Math.floor(r() * 40);
  const total = qty * price;
  const svg = head("Synthetic invoice INV-2026-001") +
    `<text x="90" y="110" font-family="sans-serif" font-size="17">Item: Widget service</text>` +
    `<text x="90" y="155" font-family="sans-serif" font-size="17">Quantity: ${qty}</text>` +
    `<text x="90" y="200" font-family="sans-serif" font-size="17">Unit price: $${price}</text>` +
    `<text x="90" y="260" font-family="sans-serif" font-size="19" font-weight="bold">Total due: $${total}</text></svg>`;
  return { svg, question: "What is the total due on this invoice in dollars? Answer with just the number.",
           groundTruth: String(total), check: { type: "numeric", expected: total } };
}
function geometryAsset(seed) {
  const r = rng(seed);
  const w = 6 + Math.floor(r() * 8), h = 4 + Math.floor(r() * 6);
  const svg = head("Rectangle dimensions") +
    `<rect x="150" y="110" width="${w * 26}" height="${h * 26}" fill="#dbeafe" stroke="#2563eb" stroke-width="3"/>` +
    `<text x="${150 + w * 13}" y="95" text-anchor="middle" font-family="sans-serif" font-size="17">${w} cm</text>` +
    `<text x="120" y="${110 + h * 13}" text-anchor="middle" font-family="sans-serif" font-size="17">${h} cm</text></svg>`;
  return { svg, question: "What is the area of this rectangle in square cm? Answer with just the number.",
           groundTruth: String(w * h), check: { type: "numeric", expected: w * h } };
}

function scatterAsset(seed) {
  const r = rng(seed);
  const pts = Array.from({length: 8}, () => [Math.floor(r()*90)+5, Math.floor(r()*90)+5]);
  let svg = head("Study hours vs test score");
  pts.forEach(([x,y]) => { svg += `<circle cx="${80+x*5.2}" cy="${360-y*3}" r="6" fill="#2563eb"/>`; });
  svg += `<line x1="60" y1="360" x2="600" y2="360" stroke="#111"/><line x1="60" y1="360" x2="60" y2="60" stroke="#111"/>`;
  svg += `<text x="330" y="395" text-anchor="middle" font-family="sans-serif" font-size="14">Study hours</text></svg>`;
  const best = Math.max(...pts.map(p=>p[1]));
  return { svg, question: "What is the highest test score shown? Answer with just the number (read the y position approximately is not enough; scores are plotted on a 0-100 scale, estimate to nearest 5).",
           groundTruth: String(best), check: { type: "numeric", expected: best, tolerance: 5 } };
}
function stackedAsset(seed) {
  const r = rng(seed);
  const cats = ["Q1","Q2","Q3"];
  const online = cats.map(()=>20+Math.floor(r()*40));
  const retail = cats.map(()=>15+Math.floor(r()*35));
  let svg = head("Sales by channel (stacked)");
  cats.forEach((c,i)=>{
    const x=110+i*170, h1=online[i]*3, h2=retail[i]*3;
    svg += `<rect x="${x}" y="${360-h1}" width="90" height="${h1}" fill="#2563eb"/><rect x="${x}" y="${360-h1-h2}" width="90" height="${h2}" fill="#dc2626"/>`;
    svg += `<text x="${x+45}" y="${350-h1/2}" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#fff">${online[i]}</text>`;
    svg += `<text x="${x+45}" y="${350-h1-h2/2}" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#fff">${retail[i]}</text>`;
    svg += `<text x="${x+45}" y="388" text-anchor="middle" font-family="sans-serif" font-size="15">${c}</text>`;
  });
  svg += `<rect x="430" y="70" width="16" height="16" fill="#2563eb"/><text x="452" y="84" font-family="sans-serif" font-size="14">Online</text>`;
  svg += `<rect x="430" y="96" width="16" height="16" fill="#dc2626"/><text x="452" y="110" font-family="sans-serif" font-size="14">Retail</text></svg>`;
  const totalQ2 = online[1]+retail[1];
  return { svg, question: "What is the total Q2 sales (Online + Retail)? Answer with just the number.",
           groundTruth: String(totalQ2), check: { type: "numeric", expected: totalQ2 } };
}
function flowchartAsset(seed) {
  const r = rng(seed);
  const limit = 50 + Math.floor(r()*50);
  const svg = head("Order approval flow") +
    `<rect x="220" y="70" width="200" height="52" rx="8" fill="#dbeafe" stroke="#2563eb"/><text x="320" y="102" text-anchor="middle" font-family="sans-serif" font-size="16">Order received</text>` +
    `<polygon points="320,150 430,205 320,260 210,205" fill="#fef3c7" stroke="#d97706"/><text x="320" y="200" text-anchor="middle" font-family="sans-serif" font-size="15">Total &gt; $${limit}?</text>` +
    `<text x="455" y="200" font-family="sans-serif" font-size="14">Yes → Manager approval</text>` +
    `<text x="320" y="300" text-anchor="middle" font-family="sans-serif" font-size="14">No ↓</text>` +
    `<rect x="220" y="320" width="200" height="52" rx="8" fill="#dcfce7" stroke="#059669"/><text x="320" y="352" text-anchor="middle" font-family="sans-serif" font-size="16">Auto-approve</text></svg>`;
  return { svg, question: `An order totals $${limit+10}. Does it need manager approval? Answer yes or no.`,
           groundTruth: "yes", check: { type: "exact", expected: "yes" } };
}
function multilingualAsset(seed) {
  const r = rng(seed);
  const gate = 3 + Math.floor(r()*20);
  const svg = head("Airport sign / 机场指示牌 / 空港案内") +
    `<text x="320" y="150" text-anchor="middle" font-family="sans-serif" font-size="30">Gate ${gate} · 登机口 ${gate} · 搭乗口 ${gate}</text>` +
    `<text x="320" y="230" text-anchor="middle" font-family="sans-serif" font-size="22">Boarding 18:40 · 登机 18:40</text>` +
    `<text x="320" y="300" text-anchor="middle" font-family="sans-serif" font-size="18">Flight LB${100+gate}</text></svg>`;
  return { svg, question: "What is the gate number shown on the sign? Answer with just the number.",
           groundTruth: String(gate), check: { type: "numeric", expected: gate } };
}
const BUILDERS = [
  ["mm-bar-01", "bar-chart", barChart, 101, "easy"],
  ["mm-bar-02", "bar-chart", barChart, 202, "easy"],
  ["mm-line-01", "line-chart", lineChart, 303, "easy"],
  ["mm-pie-01", "pie-chart", pieChart, 404, "medium"],
  ["mm-table-01", "table", tableAsset, 505, "medium"],
  ["mm-invoice-01", "synthetic-invoice", invoiceAsset, 606, "easy"],
  ["mm-geometry-01", "geometry", geometryAsset, 707, "medium"],
  ["mm-line-02", "line-chart", lineChart, 808, "medium"],
  ["mm-scatter-01", "scatter-plot", scatterAsset, 909, "hard"],
  ["mm-stacked-01", "stacked-chart", stackedAsset, 111, "medium"],
  ["mm-flow-01", "flowchart", flowchartAsset, 222, "medium"],
  ["mm-multilingual-01", "multilingual-document", multilingualAsset, 333, "easy"],
];

mkdirSync(new URL("./multimodal/", import.meta.url), { recursive: true });
const cases = BUILDERS.map(([id, category, build, seed, difficulty]) => {
  const { svg, question, groundTruth, check } = build(seed);
  const file = `multimodal/${id}.svg`;
  writeFileSync(new URL("./" + file, import.meta.url), svg);
  return { id, category, difficulty, asset: file,
           partition: (seed % 2 === 0 ? "heldout" : "dev"),
           modelInput: "multimodal/inputs/" + id + ".png",
           assetSha256: createHash("sha256").update(svg).digest("hex"),
           generationSeed: seed, generationSource: "generate-multimodal.mjs (original, deterministic)",
           question, groundTruth, check, datasetVersion: "1.0.0", license: "MIT" };
});
const manifest = { dataset: "lensbench-multimodal", version: "1.0.0", license: "MIT",
  generatedBy: "generate-multimodal.mjs", cases };
writeFileSync(new URL("./multimodal/manifest.json", import.meta.url), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Wrote ${cases.length} multimodal cases + manifest`);
