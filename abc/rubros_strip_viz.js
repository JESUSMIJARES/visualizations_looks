/**
 * Visualización: Tira de Rubros (vista Análisis)
 * Una fila de tarjetas compactas: General, los 6 rubros y Combustible.
 * Resalta el rubro elegido en el filtro "Rubro" del dashboard.
 */
looker.plugins.visualizations.add({
    id: "rubros_strip",
    label: "Tira de Rubros",

    options: {
        title: { type: "string", label: "Título", default: "Rubros", section: "Texto", order: 1 },
        rightText: { type: "string", label: "Texto a la derecha (vacío = mes)", default: "", section: "Texto", order: 2 },
        showRange: { type: "boolean", label: "Mostrar rango (inicio – fin) si no hay texto", default: false, section: "Texto", order: 3 },
        goodFrom: { type: "number", label: "Bien desde (≥)", default: 80, section: "Semáforo", order: 1 },
        warnFrom: { type: "number", label: "Atención desde (≥)", default: 70, section: "Semáforo", order: 2 },
        darkMode: { type: "boolean", label: "Modo oscuro", default: false, section: "Estilo", order: 1 }
    },

    create: function (element) {
        element.innerHTML = `
      <style>
        .rs-wrap { --bg:#fff; --card:#fff; --text:#0f172a; --muted:#64748b; --line:#e2e8f0; --head:#334155;
          --good:#15803d; --warn:#b7791f; --bad:#dc2626; --sel:#2563eb; --selbg:#eff6ff;
          width:100%; height:100%; box-sizing:border-box; padding:2px 4px 0 4px; background:var(--bg); color:var(--text);
          font-family:"Inter",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
          display:flex; flex-direction:column; overflow:hidden; }
        .rs-wrap.dark { --bg:#111827; --card:#111827; --text:#f1f5f9; --muted:#94a3b8; --line:#1f2937; --head:#cbd5e1;
          --good:#22c55e; --warn:#eab308; --bad:#ef4444; --sel:#60a5fa; --selbg:#172554; }
        .rs-head { display:flex; justify-content:space-between; align-items:baseline; margin-bottom:5px; gap:8px; flex-shrink:0; }
        .rs-title { margin:0; font-size:11px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:var(--head); white-space:nowrap; }
        .rs-right { font-size:11px; color:var(--muted); white-space:nowrap; }
        .rs-grid { display:grid; grid-template-columns:repeat(8, minmax(0, 1fr)); gap:5px; width:100%; min-width:0; }
        @media (max-width: 980px) { .rs-grid { grid-template-columns:repeat(4, minmax(0, 1fr)); } }
        .rs-card { border:1px solid var(--line); border-radius:8px; padding:5px 6px 0 6px; background:var(--card);
          display:flex; flex-direction:column; gap:2px; min-width:0; overflow:hidden; box-sizing:border-box; }
        .rs-card.sel { border:2px solid var(--sel); background:var(--selbg); padding:4px 5px 0 5px; }
        .rs-card.click { cursor:pointer; } .rs-card.click:hover { border-color:#94a3b8; }
        .rs-card.sel.click:hover { border-color:var(--sel); }
        .rs-name { font-size:10.5px; color:var(--head); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .rs-row { display:flex; align-items:center; gap:4px; min-width:0; width:100%; }
        .rs-val { font-size:15px; font-weight:700; line-height:1.1; letter-spacing:-.01em; white-space:nowrap; font-variant-numeric:tabular-nums; flex-shrink:0; }
        .rs-pill { font-size:8.5px; font-weight:600; padding:1px 5px; border-radius:999px; white-space:nowrap; flex-shrink:0; }
        .rs-pill.good { color:var(--good); background:rgba(34,197,94,.14); }
        .rs-pill.warn { color:var(--warn); background:rgba(234,179,8,.18); }
        .rs-pill.bad  { color:var(--bad);  background:rgba(239,68,68,.12); }
        .rs-spark { flex:1 1 auto; min-width:16px; height:15px; overflow:hidden; }
        .rs-spark svg { width:100%; height:100%; display:block; overflow:hidden; }
        .rs-delta { font-size:9.5px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .rs-delta small { color:var(--muted); font-weight:400; margin-left:2px; }
      </style>
      <div class="rs-wrap" id="rs-wrap">
        <div class="rs-head"><h3 class="rs-title" id="rs-title"></h3><span class="rs-right" id="rs-right"></span></div>
        <div class="rs-grid" id="rs-grid"></div>
      </div>`;
    },

    updateAsync: function (data, element, config, queryResponse, details, done) {
        this.clearErrors();
        const $ = (id) => element.querySelector("#" + id);
        const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
        const toNum = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v))) ? null : Number(v);
        const dims = queryResponse.fields.dimension_like;
        const measures = queryResponse.fields.measure_like;
        $("rs-wrap").classList.toggle("dark", config.darkMode === true);
        if (!measures.length) {
            this.addError({ id: "fields", title: "Faltan medidas", message: "Usa Periodo Month + una medida por rubro." });
            done(); return;
        }

        const short = (m) => m.name.split(".").pop();
        const mSel = measures.find(m => short(m) === "calificacion_seleccionada");
        const cards = measures.filter(m => m !== mSel);

        // ---------- Meses: del más viejo al más reciente con dato ----------
        let rows = data.slice();
        const d0 = dims.length ? dims[0].name : null;
        if (d0) rows.sort((a, b) => String(a[d0].value).localeCompare(String(b[d0].value)));
        const has = (r) => cards.some(m => toNum(r[m.name] && r[m.name].value) !== null);
        while (rows.length > 1 && !has(rows[rows.length - 1])) rows.pop();
        while (rows.length > 1 && !has(rows[0])) rows.shift();

        const validRows = rows.filter(has);
        let last = validRows[validRows.length - 1] || rows[rows.length - 1] || {};
        let prev = validRows.length > 1 ? validRows[validRows.length - 2] : null;

        const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
        const MESL = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
        const ym = (r) => { const m = d0 && r ? String(r[d0].value || "").match(/^(\d{4})-(\d{2})/) : null; return m ? [m[1], parseInt(m[2], 10) - 1] : null; };
        const yms = validRows.map(ym).filter(Boolean);
        const firstYm = yms[0] || null;
        const lastYm = yms[yms.length - 1] || ym(last);
        const prevYm = ym(prev);

        const sameYm = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
        const autoRight = !lastYm
            ? ""
            : (config.showRange === true && yms.length >= 2 && firstYm && !sameYm(firstYm, lastYm))
                ? `${MES[firstYm[1]]} ${firstYm[0]} – ${MES[lastYm[1]]} ${lastYm[0]}`
                : `${MESL[lastYm[1]]} ${lastYm[0]}`;

        $("rs-title").textContent = config.title || "";
        // Varios meses elegidos: Looker entrega un solo total del periodo; el letrero muestra el rango ("oct – dic 2026").
        // Con un solo mes, o si los datos vienen mes por mes, devuelve "" y el letrero queda como siempre.
        const rangoMeses = () => {
          const f = queryResponse.applied_filters || {};
          const k = Object.keys(f).find(n => /\.mes_(hasta|month)$/.test(n) && f[n] && f[n].value);
          const m = k && String(f[k].value).match(/^(\d{4})[-\/](\d{1,2})(?:[-\/](\d{1,2}))?\s+to\s+(\d{4})[-\/](\d{1,2})(?:[-\/](\d{1,2}))?$/);
          if (!m) return "";
          const dMes = queryResponse.fields.dimension_like.find(d => /\.mes_month$/.test(d.name));
          if (dMes && new Set(data.map(r => String(r[dMes.name].value))).size > 1) return "";
          const fin = new Date(Date.UTC(+m[4], +m[5] - 1, +(m[6] || 1)) - 864e5); // la fecha final no se incluye
          const [y1, i1, y2, i2] = [+m[1], +m[2] - 1, fin.getUTCFullYear(), fin.getUTCMonth()];
          if (y1 * 12 + i1 >= y2 * 12 + i2) return "";
          const C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
          return `${C[i1]}${y1 === y2 ? "" : " " + y1} – ${C[i2]} ${y2}`;
        };
        const rango = rangoMeses();
        $("rs-right").textContent = (config.rightText && config.rightText.trim()) || rango || autoRight;
        // Varios meses con la tendencia separada: el número sale del total de Looker y la línea lleva un punto por mes.
        // Sin comparación: el total de varios meses no se compara contra un solo mes.
        if (rango && validRows.length && queryResponse.totals_data && queryResponse.totals_data[cards[0].name]) { last = queryResponse.totals_data; prev = null; }

        // ---------- Rubro seleccionado ----------
        const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^calificacion\s+/, "").trim();
        const selName = mSel ? norm(mSel.label_short || mSel.label) : "";

        const goodFrom = Number.isFinite(config.goodFrom) ? config.goodFrom : 80;
        const warnFrom = Number.isFinite(config.warnFrom) ? config.warnFrom : 70;
        const state = (v) => v >= goodFrom ? "good" : v >= warnFrom ? "warn" : "bad";
        const LBL = { good: "Bien", warn: "Atención", bad: "Crítico" };
        const d1 = (v) => v.toLocaleString("es-MX", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        const money = (v) => {
            const a = Math.abs(v);
            if (a >= 1e6) return "$" + (v / 1e6).toLocaleString("es-MX", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "M";
            if (a >= 1e4) return "$" + Math.round(v / 1e3).toLocaleString("es-MX") + "k";
            return "$" + Math.round(v).toLocaleString("es-MX");
        };
        const spark = (values, color) => {
            const pts = values.map((v, i) => ({ v, i })).filter(p => p.v !== null);
            if (pts.length < 2) return "";
            const W = 60, H = 16, pad = 2, n = values.length - 1 || 1;
            const min = Math.min(...pts.map(p => p.v)), max = Math.max(...pts.map(p => p.v)), span = max - min || 1;
            const xy = pts.map(p => [pad + (p.i / n) * (W - pad * 2), pad + (1 - (p.v - min) / span) * (H - pad * 2)]);
            const line = xy.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
            const area = `${line} L${xy[xy.length - 1][0].toFixed(1)},${H} L${xy[0][0].toFixed(1)},${H} Z`;
            return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${area}" fill="${color}" fill-opacity=".12"/><path d="${line}" fill="none" stroke="${color}" stroke-width="1.3" vector-effect="non-scaling-stroke"/></svg>`;
        };

        const linksBy = [];
        $("rs-grid").innerHTML = cards.map((m, i) => {
            const isMoney = /ahorro|gasto|monto/.test(short(m));
            const name = isMoney ? "Combustible · por lograr" : String(m.label_short || m.label).replace(/^Calificaci[oó]n\s+/i, "");
            const cur = toNum(last[m.name] && last[m.name].value);
            const bef = prev ? toNum(prev[m.name] && prev[m.name].value) : null;
            const series = rows.map(r => toNum(r[m.name] && r[m.name].value));
            // Los enlaces del total llegan sin texto (o vacíos si la medida no tiene detalle)
            linksBy[i] = ((last[m.name] && last[m.name].links) || []).filter(l => l.url).map(l => l.label ? l : { ...l, label: "Ver unidades del periodo", type: "measure_default" });
            const vs = prevYm ? `<small>vs ${MES[prevYm[1]]}</small>` : "";

            let valHtml, extra = "", deltaHtml = "", color;
            if (cur === null) {
                color = "var(--muted)";
                valHtml = `<span class="rs-val" style="color:${color}">—</span>`;
            } else if (isMoney) {
                color = "var(--bad)";
                valHtml = `<span class="rs-val" style="color:var(--warn)">${money(cur)}</span>`;
                if (bef !== null) {
                    const d = cur - bef;
                    const c = d < 0 ? "var(--good)" : d > 0 ? "var(--bad)" : "var(--muted)";
                    deltaHtml = `<span class="rs-delta" style="color:${c}">${d < 0 ? "▼" : d > 0 ? "▲" : "■"} ${money(Math.abs(d))}${vs}</span>`;
                }
            } else {
                const st = state(cur);
                color = `var(--${st})`;
                valHtml = `<span class="rs-val" style="color:${color}">${d1(cur)}</span>`;
                extra = `<span class="rs-pill ${st}">${LBL[st]}</span>`;
                if (bef !== null) {
                    const d = Number((cur - bef).toFixed(1));
                    const c = d > 0 ? "var(--good)" : d < 0 ? "var(--bad)" : "var(--muted)";
                    deltaHtml = `<span class="rs-delta" style="color:${c}">${d > 0 ? "▲" : d < 0 ? "▼" : "■"} ${d1(Math.abs(d))}${vs}</span>`;
                }
            }
            const baseName = isMoney ? "combustible" : name;
            const sel = !!selName && norm(baseName) === selName;
            return `<div class="rs-card${sel ? " sel" : ""}${linksBy[i].length ? " click" : ""}" data-i="${i}" title="${esc(m.description || name)}">
        <span class="rs-name">${esc(name)}</span>
        <div class="rs-row">${valHtml}${extra}<div class="rs-spark">${spark(series, color)}</div></div>
        ${deltaHtml || '<span class="rs-delta">&nbsp;</span>'}
      </div>`;
        }).join("");

        element.querySelectorAll("#rs-grid .rs-card.click").forEach(el => {
            const links = linksBy[Number(el.getAttribute("data-i"))];
            el.addEventListener("click", (event) => LookerCharts.Utils.openDrillMenu({ links, event }));
        });

        done();
    }
});