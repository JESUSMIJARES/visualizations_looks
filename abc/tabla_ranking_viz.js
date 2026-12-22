/**
 * Visualización: Tabla de ranking con Impacto (vista Análisis)
 * Soporta ordenamiento interactivo por clic en encabezados, buscador en vivo
 * y escalado responsivo automático según el ancho del tile en Looker.
 */
looker.plugins.visualizations.add({
    id: "tabla_ranking",
    label: "Tabla Ranking (Impacto)",

    options: {
        tableTitle: { type: "string", label: "Título (vacío = automático)", default: "", section: "Texto", order: 1 },
        showCount: { type: "boolean", label: "Mostrar número de elementos junto al título", default: true, section: "Texto", order: 2 },
        rightText: { type: "string", label: "Texto a la derecha (vacío = rubro seleccionado)", default: "", section: "Texto", order: 3 },
        nameHeader: { type: "string", label: "Encabezado de la primera columna (vacío = automático)", default: "", section: "Texto", order: 4 },
        extraDimsHeader: { type: "string", label: "Encabezado de las dimensiones extra", default: "Unidad", section: "Texto", order: 5 },
        extraHeader: { type: "string", label: "Encabezado de Vel. máx.", default: "Vel. máx.", section: "Texto", order: 6 },

        showActivos: { type: "boolean", label: "Columna Veh. activos", default: true, section: "Columnas", order: 1 },
        showKm: { type: "boolean", label: "Columna Km", default: true, section: "Columnas", order: 2 },
        showMeta: { type: "boolean", label: "Columna En meta", default: false, section: "Columnas", order: 3 },
        showPos: { type: "boolean", label: "Columna Posición", default: true, section: "Columnas", order: 4 },
        showExtra: { type: "boolean", label: "Columna Vel. máx. (si viene la medida)", default: true, section: "Columnas", order: 5 },
        showTrend: { type: "boolean", label: "Columna Tendencia", default: true, section: "Columnas", order: 6 },

        sortBy: {
            type: "string", label: "Ordenar por", display: "select", section: "Orden", order: 1,
            values: [
                { "Impacto (más negativo primero)": "impact" },
                { "Calificación (menor a mayor)": "scoreAsc" },
                { "Calificación (mayor a menor)": "scoreDesc" },
                { "Km (mayor a menor)": "km" },
                { "Nombre (A-Z)": "name" }
            ],
            default: "impact"
        },
        goodFrom: { type: "number", label: "Bien desde (≥)", default: 80, section: "Semáforo", order: 1 },
        warnFrom: { type: "number", label: "Atención desde (≥)", default: 70, section: "Semáforo", order: 2 },
        darkMode: { type: "boolean", label: "Modo oscuro", default: false, section: "Estilo", order: 1 }
    },

    create: function (element) {
        element.innerHTML = `
      <style>
        .tk-wrap { --bg:#ffffff; --text:#0f172a; --muted:#64748b; --faint:#94a3b8; --line:#eef2f7; --head:#334155; --spark:#2563eb;
          --good:#15803d; --warn:#b7791f; --bad:#dc2626; --input-bg:#f8fafc; --input-line:#cbd5e1;
          width:100%; height:100%; box-sizing:border-box; padding:2px 4px; display:flex; flex-direction:column; min-width:0;
          background:var(--bg); color:var(--text); font-family:"Inter",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; }
        .tk-wrap.dark { --bg:#111827; --text:#f1f5f9; --muted:#94a3b8; --faint:#64748b; --line:#1f2937; --head:#cbd5e1; --spark:#60a5fa;
          --good:#22c55e; --warn:#eab308; --bad:#ef4444; --input-bg:#1f2937; --input-line:#374151; }
        .tk-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:8px; flex-wrap:wrap; min-width:0; }
        .tk-title { margin:0; font-size:11px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:var(--head); white-space:nowrap; }
        .tk-title span { color:var(--muted); font-weight:500; margin-left:6px; letter-spacing:.04em; }
        .tk-tools { display:flex; align-items:center; gap:6px; margin-left:auto; min-width:0; }
        .tk-search { height:24px; width:165px; max-width:42vw; padding:0 8px; border-radius:6px; border:1px solid var(--input-line);
          background:var(--input-bg); color:var(--text); font-size:11.5px; font-family:inherit; outline:none; transition:border-color .15s, width .15s; }
        .tk-search:focus { border-color:var(--spark); }
        .tk-search::placeholder { color:var(--faint); }
        .tk-right { font-size:11px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:220px; }
        .tk-scroll { flex:1; overflow-y:auto; overflow-x:hidden; min-width:0; }
        table.tk { width:100%; border-collapse:collapse; font-size:12px; color:var(--text); font-family:inherit; table-layout:fixed; }
        .tk th { position:sticky; top:0; z-index:1; background:var(--bg); font-size:9.5px; font-weight:600; letter-spacing:.05em;
          text-transform:uppercase; color:var(--muted); padding:5px 5px; border-bottom:1px solid var(--line); text-align:right; white-space:nowrap;
          overflow:hidden; text-overflow:ellipsis; user-select:none; }
        .tk th.sortable { cursor:pointer; }
        .tk th.sortable:hover { color:var(--text); background:rgba(148,163,184,.08); }
        .tk th.sorted { color:var(--text); }
        .tk th .sort-ind { margin-left:2px; font-size:8px; opacity:.85; }
        .tk th.l, .tk td.l { text-align:left; }
        .tk th.c, .tk td.c { text-align:center; }
        .tk td { padding:5px 5px; border-bottom:1px solid var(--line); text-align:right; white-space:nowrap; color:var(--text);
          font-variant-numeric:tabular-nums; overflow:hidden; text-overflow:ellipsis; }
        .tk td.name { font-weight:600; }
        .tk td.unit { line-height:1.15; font-size:11px; }
        .tk td.unit small { display:block; color:var(--muted); font-size:9.5px; overflow:hidden; text-overflow:ellipsis; }
        .tk small.of { color:var(--faint); font-size:9px; margin-left:2px; }
        .tk .score { font-weight:700; font-size:13.5px; }
        .tk .pos b { font-weight:600; }
        .tk .meta .g { color:var(--good); font-weight:700; } .tk .meta .r { color:var(--bad); font-weight:700; }
        .tk .meta .s { color:var(--muted); margin:0 2px; }
        .tk .imp { font-weight:500; }
        .tk .trend { display:flex; align-items:center; justify-content:flex-end; gap:3px; min-width:0; }
        .tk .trend svg { width:38px; height:15px; display:block; overflow:visible; flex-shrink:0; }
        .tk .delta { font-size:10px; font-weight:600; min-width:30px; text-align:right; }
        .tk tr.click { cursor:pointer; } .tk tr.click:hover td { background:rgba(148,163,184,.08); }
        .tk.comb td { padding:5px 4px; font-size:11px; } .tk.comb th { padding:5px 4px; }
        .tk-empty { font-size:13px; color:var(--muted); padding:12px 0; }

        /* Densidad media (tiles medianos) */
        .tk-wrap.d-compact .tk-search { width:125px; font-size:11px; }
        .tk-wrap.d-compact .tk-right { max-width:140px; font-size:10px; }
        .tk-wrap.d-compact table.tk { font-size:11px; }
        .tk-wrap.d-compact .tk th, .tk-wrap.d-compact .tk td { padding:4px 3px; }
        .tk-wrap.d-compact .tk th { font-size:8.5px; letter-spacing:.03em; }
        .tk-wrap.d-compact .tk .score { font-size:12px; }
        .tk-wrap.d-compact .tk .trend svg { width:28px; height:13px; }
        .tk-wrap.d-compact .tk .delta { font-size:9.5px; min-width:24px; }
        .tk-wrap.d-compact .tk small.of { display:none; }

        /* Densidad estrecha (tiles chicos: evita scroll horizontal) */
        .tk-wrap.d-tight .tk-search { width:95px; height:22px; font-size:10.5px; padding:0 6px; }
        .tk-wrap.d-tight .tk-right { display:none; }
        .tk-wrap.d-tight table.tk { font-size:10.5px; }
        .tk-wrap.d-tight .tk th, .tk-wrap.d-tight .tk td { padding:4px 2px; }
        .tk-wrap.d-tight .tk th { font-size:8px; letter-spacing:0; }
        .tk-wrap.d-tight .tk .score { font-size:11.5px; }
        .tk-wrap.d-tight .tk .trend svg { display:none; }
        .tk-wrap.d-tight .tk .delta { font-size:9px; min-width:0; }
        .tk-wrap.d-tight .tk small.of { display:none; }
      </style>
      <div class="tk-wrap" id="tk-wrap">
        <div class="tk-head">
          <h3 class="tk-title" id="tk-title"></h3>
          <div class="tk-tools">
            <input type="search" class="tk-search" id="tk-search" placeholder="Buscar..." aria-label="Buscar en tabla" />
            <span class="tk-right" id="tk-right"></span>
          </div>
        </div>
        <div class="tk-scroll"><table class="tk" id="tk-table"></table></div>
      </div>`;
    },

    updateAsync: function (data, element, config, queryResponse, details, done) {
        this.clearErrors();
        const dims = queryResponse.fields.dimension_like;
        const measures = queryResponse.fields.measure_like;
        const $ = (id) => element.querySelector("#" + id);
        const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
        const toNum = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v))) ? null : Number(v);
        const norm = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

        this._sort = this._sort || { key: null, dir: "desc" };
        this._search = this._search || "";
        const sortState = this._sort;

        const wrapEl = $("tk-wrap");
        wrapEl.classList.toggle("dark", config.darkMode === true);

        if (!dims.length || measures.length < 2) {
            this.addError({ id: "fields", title: "Faltan campos", message: "Usa el elemento (Cliente, Región…) + Periodo Month y las medidas Calificación seleccionada, Vehículos Activos, Vehículos y Km Recorridos." });
            done(); return;
        }

        // ---------- Dimensiones: elemento, mes y extras ----------
        const isMonth = (d) => data.some(r => /^\d{4}-\d{2}$/.test(String(r[d.name] && r[d.name].value)));
        const dMonth = dims.find(isMonth);
        const dName = dims.find(d => d !== dMonth);
        const dExtras = dims.filter(d => d !== dMonth && d !== dName);

        // ---------- Medidas por nombre (con respaldo por posición) ----------
        const short = (m) => m.name.split(".").pop();
        const byName = (re) => measures.find(m => re.test(short(m)));
        const mCalF = byName(/^calificacion_seleccionada$/) || measures[0];
        const mActF = byName(/^vehiculos_activos$/) || measures[1];
        const mVehF = byName(/^vehiculos$/);
        const mKmF = byName(/^km_recorridos$/) || byName(/(^|_)km/);
        const mInF = byName(/en_meta$/);
        const mOutF = byName(/fuera_meta$/);
        const mExtraF = byName(/velocidad_maxima$/);
        const [mCal, mAct, mVeh, mKm, mIn, mOut, mExtra] = [mCalF, mActF, mVehF, mKmF, mInF, mOutF, mExtraF].map(m => m ? m.name : null);
        const val = (r, m) => m ? toNum(r[m] && r[m].value) : null;

        const mLog = (byName(/^ahorro_logrado$/) || {}).name || null;
        const mPor = (byName(/^ahorro_por_lograr$/) || {}).name || null;
        const mReal = (byName(/^rendimiento_real$/) || {}).name || null;
        const mEsp = (byName(/^rendimiento_esperado$/) || {}).name || null;
        const comb = !!mPor && norm(mCalF && (mCalF.label_short || mCalF.label)).endsWith("combustible");
        const mMain = comb ? mPor : mCal;

        const months = dMonth ? [...new Set(data.map(r => String(r[dMonth.name].value)))].filter(m => /^\d{4}-\d{2}$/.test(m)).sort() : ["_"];
        const monthHasData = (m) => data.some(r => (!dMonth || String(r[dMonth.name].value) === m) && val(r, mMain) !== null);
        const withData = months.filter(monthHasData);
        const lastMonth = withData[withData.length - 1] || months[months.length - 1];
        const prevMonth = withData.length > 1 ? withData[withData.length - 2] : null;
        const trendMonths = withData.length ? months.slice(0, months.indexOf(lastMonth) + 1) : months;

        // ---------- Agrupar por elemento ----------
        const items = new Map();
        data.forEach(r => {
            if (!dName || !r[dName.name]) return;
            const name = LookerCharts.Utils.textForCell(r[dName.name]);
            if (!name || name === "∅") return;
            const m = dMonth ? String(r[dMonth.name].value) : "_";
            if (!items.has(name)) items.set(name, { name, extras: [], byMonth: {}, links: [] });
            const it = items.get(name);
            if (dExtras.length && !it.extras.length) it.extras = dExtras.map(d => LookerCharts.Utils.textForCell(r[d.name])).filter(x => x && x !== "∅");
            it.byMonth[m] = {
                cal: val(r, mCal), act: val(r, mAct), veh: val(r, mVeh), km: val(r, mKm), inM: val(r, mIn), outM: val(r, mOut), extra: val(r, mExtra),
                log: val(r, mLog), por: val(r, mPor), real: val(r, mReal), esp: val(r, mEsp)
            };
            if (m === lastMonth) it.links = [...((r[dName.name] && r[dName.name].links) || []), ...((r[mMain] && r[mMain].links) || [])];
        });

        let rows = [...items.values()].map(it => {
            const cur = it.byMonth[lastMonth] || {};
            const prev = prevMonth ? (it.byMonth[prevMonth] || {}) : {};
            return {
                name: it.name, extras: it.extras, links: it.links,
                cal: cur.cal ?? null, act: cur.act ?? null, veh: cur.veh ?? null, km: cur.km ?? null,
                inM: cur.inM ?? null, outM: cur.outM ?? null, extra: cur.extra ?? null,
                log: cur.log ?? null, por: cur.por ?? null, real: cur.real ?? null, esp: cur.esp ?? null,
                delta: comb ? ((cur.por != null && prev.por != null) ? cur.por - prev.por : null)
                    : ((cur.cal != null && prev.cal != null) ? cur.cal - prev.cal : null),
                trend: trendMonths.map(m => it.byMonth[m] ? (comb ? it.byMonth[m].por : it.byMonth[m].cal) : null)
            };
        }).filter(r => comb ? r.por !== null : r.cal !== null);

        // ---------- Nivel superior e Impacto (sobre universo completo) ----------
        const totalAct = rows.reduce((s, r) => s + (r.act || 0), 0);
        const parentCal = totalAct > 0 ? rows.reduce((s, r) => s + r.cal * (r.act || 0), 0) / totalAct : null;
        rows.forEach(r => {
            r.impact = (parentCal !== null && totalAct > 0 && r.act) ? (r.cal - parentCal) * (r.act / totalAct) : null;
        });

        // ---------- Posición ----------
        const porVeh = (r) => r.act ? r.por / r.act : r.por;
        if (comb) rows.slice().sort((a, b) => porVeh(a) - porVeh(b)).forEach((r, i) => { r.pos = i + 1; });
        else rows.slice().sort((a, b) => b.cal - a.cal).forEach((r, i) => { r.pos = i + 1; });

        // ---------- Orden base (config.sortBy) ----------
        const by = config.sortBy || "impact";
        if (comb) rows.sort((a, b) => (b.por ?? 0) - (a.por ?? 0));
        else if (by === "impact") rows.sort((a, b) => (a.impact ?? 0) - (b.impact ?? 0));
        else if (by === "scoreAsc") rows.sort((a, b) => a.cal - b.cal);
        else if (by === "scoreDesc") rows.sort((a, b) => b.cal - a.cal);
        else if (by === "km") rows.sort((a, b) => (b.km ?? -1) - (a.km ?? -1));
        else rows.sort((a, b) => a.name.localeCompare(b.name, "es"));

        // ---------- Formatos ----------
        const goodFrom = Number.isFinite(config.goodFrom) ? config.goodFrom : 80;
        const warnFrom = Number.isFinite(config.warnFrom) ? config.warnFrom : 70;
        const colorOf = (v) => v === null ? "var(--muted)" : v >= goodFrom ? "var(--good)" : v >= warnFrom ? "var(--warn)" : "var(--bad)";
        const n0 = (v) => Math.round(v).toLocaleString("es-MX");
        const km = (v) => v === null ? "—" : Math.abs(v) >= 1e4 ? Math.round(v / 1e3).toLocaleString("es-MX") + " mil" : n0(v);
        const d1 = (v) => v.toLocaleString("es-MX", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        const d2 = (v) => v === null ? "—" : v.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const money = (v) => {
            if (v === null || v === undefined) return "—";
            const a = Math.abs(v);
            if (a >= 1e6) return "$" + (v / 1e6).toLocaleString("es-MX", { maximumFractionDigits: 1 }) + "M";
            if (a >= 1e4) return "$" + Math.round(v / 1e3).toLocaleString("es-MX") + "k";
            return "$" + Math.round(v).toLocaleString("es-MX");
        };
        const spark = (values) => {
            const pts = values.map((v, i) => ({ v, i })).filter(p => p.v !== null);
            if (pts.length < 2) return "";
            const W = 44, H = 18, pad = 2, n = values.length - 1 || 1;
            const min = Math.min(...pts.map(p => p.v)), max = Math.max(...pts.map(p => p.v)), span = max - min || 1;
            const xy = pts.map(p => [pad + (p.i / n) * (W - pad * 2), pad + (1 - (p.v - min) / span) * (H - pad * 2)]);
            const line = xy.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
            const area = `${line} L${xy[xy.length - 1][0].toFixed(1)},${H} L${xy[0][0].toFixed(1)},${H} Z`;
            const lp = xy[xy.length - 1];
            return `<svg viewBox="0 0 ${W} ${H}"><path d="${area}" fill="var(--spark)" fill-opacity=".12"/><path d="${line}" fill="none" stroke="var(--spark)" stroke-width="1.4" stroke-linejoin="round"/><circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="2.1" fill="var(--spark)"/></svg>`;
        };
        const deltaHtml = (d) => {
            if (d === null) return `<span class="delta" style="color:var(--faint)">—</span>`;
            const r = Number(d.toFixed(1));
            const c = r > 0 ? "var(--good)" : r < 0 ? "var(--bad)" : "var(--muted)";
            return `<span class="delta" style="color:${c}">${r > 0 ? "▲" : r < 0 ? "▼" : "■"} ${d1(Math.abs(r))}</span>`;
        };

        const dn = dName.name.split(".").pop();
        const AUTO = {
            cliente: ["Clientes", "Cliente"], region: ["Regiones", "Región"], localidad: ["Sucursales", "Sucursal"],
            sucursal: ["Sucursales", "Sucursal"], economico: ["Vehículos", "Vehículo"]
        };
        const auto = AUTO[dn] || [dName.label_short || dName.label || "", dName.label_short || dName.label || ""];
        const total = rows.length;

        const getSortValue = (r, key) => {
            switch (key) {
                case "name": return r.name;
                case "unit": return r.extras.join(" ");
                case "act": return r.act;
                case "km": return r.km;
                case "meta": return (r.inM ?? 0) - (r.outM ?? 0);
                case "pos": return r.pos;
                case "extra": return r.extra;
                case "cal": return r.cal;
                case "impact": return r.impact;
                case "delta": return r.delta;
                case "rend": return r.real;
                case "log": return r.log;
                case "por": return r.por;
                default: return null;
            }
        };

        const updateTitle = (shown) => {
            const countText = config.showCount !== false
                ? (this._search ? `<span>${shown}/${total}</span>` : `<span>${total}</span>`)
                : "";
            $("tk-title").innerHTML = `${esc(config.tableTitle || auto[0])}${countText}`;
        };

        const getDensity = (width) => {
            if (width < 560) return "tight";
            if (width < 760) return "compact";
            return "normal";
        };

        const renderTable = () => {
            const width = element.clientWidth || wrapEl.clientWidth || 800;
            const density = getDensity(width);
            wrapEl.classList.toggle("d-compact", density === "compact");
            wrapEl.classList.toggle("d-tight", density === "tight");

            // ---------- Columnas visibles (adaptativas en espacios reducidos) ----------
            const showUnit = dExtras.length > 0;
            const showActivos = config.showActivos !== false && !!mAct && density !== "tight";
            const showKm = config.showKm !== false && !!mKm && (comb ? !showUnit && density === "normal" : density !== "tight");
            const showMeta = config.showMeta === true && !!mIn && !!mOut && density === "normal";
            const showPos = config.showPos !== false && (comb ? !showUnit && density === "normal" : density !== "tight");
            const showExtra = config.showExtra !== false && !!mExtra && density === "normal";
            const showTrend = config.showTrend !== false && !!dMonth;
            const showRend = comb && showUnit && !!mReal && density !== "tight";
            const showMetaC = comb && !showUnit && !!mIn && !!mOut && density === "normal";

            const th = (key, label, cls = "", title = "") => {
                const active = sortState.key === key;
                const ind = active ? `<span class="sort-ind">${sortState.dir === "asc" ? "▲" : "▼"}</span>` : "";
                return `<th class="${cls} sortable ${active ? "sorted" : ""}" data-sort="${key}"${title ? ` title="${esc(title)}"` : ""}>${esc(label)}${ind}</th>`;
            };

            const actCell = (r) => {
                if (r.act === null) return "—";
                if (r.veh === null || !r.veh || density === "compact") return n0(r.act);
                return `${n0(r.act)}<small class="of">de ${n0(r.veh)} · ${Math.round(r.act / r.veh * 100)}%</small>`;
            };

            const q = norm(this._search);
            let viewRows = q
                ? rows.filter(r => norm(r.name).includes(q) || norm(r.extras.join(" ")).includes(q))
                : rows.slice();

            if (sortState.key) {
                const dirMul = sortState.dir === "asc" ? 1 : -1;
                viewRows.sort((a, b) => {
                    const va = getSortValue(a, sortState.key);
                    const vb = getSortValue(b, sortState.key);
                    if (va == null && vb == null) return 0;
                    if (va == null) return 1;
                    if (vb == null) return -1;
                    if (typeof va === "string" || typeof vb === "string") {
                        return String(va).localeCompare(String(vb), "es") * dirMul;
                    }
                    return (va - vb) * dirMul;
                });
            }

            updateTitle(viewRows.length);

            const head = [
                th("name", config.nameHeader || auto[1], "l"),
                showUnit ? th("unit", config.extraDimsHeader || "Unidad", "l") : "",
                showActivos ? th("act", density === "compact" ? "Activos" : "Veh. activos") : "",
                showKm ? th("km", "Km") : "",
                showMeta ? th("meta", "En meta") : "",
                showPos ? th("pos", "Pos.") : "",
                showExtra ? th("extra", config.extraHeader || "Vel. máx.") : "",
                th("cal", "Calif."),
                th("impact", "Impacto"),
                showTrend ? th("delta", density === "tight" ? "Δ" : "Tendencia") : ""
            ].join("");

            const headC = [
                th("name", config.nameHeader || auto[1], "l"),
                showUnit ? th("unit", config.extraDimsHeader || "Unidad", "l") : "",
                showKm && !showUnit ? th("km", "Km") : "",
                showMetaC ? th("meta", "En meta") : "",
                showPos && !showUnit ? th("pos", "Pos.") : "",
                showRend ? th("rend", "Rend./esp.", "", "Rendimiento real / esperado (km/L)") : "",
                showUnit ? th("log", "Logrado") : th("log", density === "compact" ? "Logrado" : "Logrado · por veh."),
                th("por", "Por lograr"),
                showTrend ? th("delta", density === "tight" ? "Δ" : "Tendencia") : ""
            ].join("");

            const bodyC = viewRows.map((r, i) => `
      <tr data-i="${i}" class="${r.links.length ? "click" : ""}">
        <td class="l name" title="${esc(r.name)}">${esc(r.name)}</td>
        ${showUnit ? `<td class="l unit" title="${esc(r.extras.join(" · "))}">${esc(r.extras[0] || "")}${r.extras.length > 1 ? `<small>${esc(r.extras.slice(1).join(" · "))}</small>` : ""}</td>` : ""}
        ${showKm && !showUnit ? `<td>${km(r.km)}</td>` : ""}
        ${showMetaC ? `<td class="meta"><span class="g">${r.inM ?? 0}</span><span class="s">/</span><span class="r">${r.outM ?? 0}</span></td>` : ""}
        ${showPos && !showUnit ? `<td class="pos"><b>${r.pos}°</b><small class="of">de ${total}</small></td>` : ""}
        ${showRend ? `<td style="line-height:1.15"><b style="color:${r.real !== null && r.esp !== null && r.real < r.esp ? "var(--bad)" : "var(--good)"}">${d2(r.real)}</b><small class="of" style="display:block">${d2(r.esp)}</small></td>` : ""}
        <td style="color:var(--good)">${money(r.log)}${!showUnit && r.act && density === "normal" ? `<small class="of">${money(r.log / r.act)}</small>` : ""}</td>
        <td style="color:#ea580c;font-weight:600">${money(r.por)}</td>
        ${showTrend ? `<td><div class="trend" title="${r.delta === null ? "" : "vs mes anterior: " + (r.delta > 0 ? "+" : r.delta < 0 ? "−" : "") + money(Math.abs(r.delta))}">${spark(r.trend)}</div></td>` : ""}
      </tr>`).join("");

            const body = comb ? bodyC : viewRows.map((r, i) => `
      <tr data-i="${i}" class="${r.links.length ? "click" : ""}">
        <td class="l name" title="${esc(r.name)}">${esc(r.name)}</td>
        ${showUnit ? `<td class="l unit" title="${esc(r.extras.join(" · "))}">${esc(r.extras[0] || "")}${r.extras.length > 1 ? `<small>${esc(r.extras.slice(1).join(" · "))}</small>` : ""}</td>` : ""}
        ${showActivos ? `<td>${actCell(r)}</td>` : ""}
        ${showKm ? `<td>${km(r.km)}</td>` : ""}
        ${showMeta ? `<td class="meta"><span class="g">${r.inM ?? 0}</span><span class="s">/</span><span class="r">${r.outM ?? 0}</span></td>` : ""}
        ${showPos ? `<td class="pos"><b>${r.pos}°</b><small class="of">de ${total}</small></td>` : ""}
        ${showExtra ? `<td>${r.extra === null || r.extra === 0 ? "—" : n0(r.extra)}</td>` : ""}
        <td><span class="score" style="color:${colorOf(r.cal)}">${d1(r.cal)}</span></td>
        <td class="imp" style="color:${r.impact === null || Math.abs(r.impact) < 0.005 ? "var(--muted)" : r.impact < 0 ? "var(--bad)" : "var(--good)"}">${r.impact === null ? "—" : (Math.abs(r.impact) < 0.005 ? "" : r.impact > 0 ? "+" : "−") + Math.abs(r.impact).toFixed(2)}</td>
        ${showTrend ? `<td><div class="trend">${spark(r.trend)}${deltaHtml(r.delta)}</div></td>` : ""}
      </tr>`).join("");

            const tableEl = $("tk-table");
            tableEl.classList.toggle("comb", comb);
            tableEl.innerHTML = viewRows.length
                ? `<thead><tr>${comb ? headC : head}</tr></thead><tbody>${body}</tbody>`
                : `<tbody><tr><td class="tk-empty">${q ? `Sin coincidencias para "${esc(this._search)}"` : "Sin datos"}</td></tr></tbody>`;

            tableEl.querySelectorAll("thead th[data-sort]").forEach(thEl => {
                thEl.addEventListener("click", () => {
                    const key = thEl.getAttribute("data-sort");
                    if (sortState.key === key) {
                        sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
                    } else {
                        sortState.key = key;
                        sortState.dir = (key === "name" || key === "unit" || key === "pos" || key === "impact") ? "asc" : "desc";
                    }
                    renderTable();
                });
            });

            tableEl.querySelectorAll("tbody tr[data-i]").forEach(tr => {
                const r = viewRows[Number(tr.getAttribute("data-i"))];
                if (r && r.links.length) {
                    tr.addEventListener("click", (event) => LookerCharts.Utils.openDrillMenu({ links: r.links, event }));
                }
            });
        };

        // ---------- Buscador (enlazado una sola vez) ----------
        const searchEl = $("tk-search");
        if (searchEl && searchEl.value !== this._search) searchEl.value = this._search;
        if (searchEl && !searchEl.dataset.bound) {
            searchEl.dataset.bound = "1";
            searchEl.addEventListener("input", () => {
                this._search = searchEl.value;
                renderTable();
            });
            searchEl.addEventListener("keydown", (e) => {
                if (e.key === "Escape" && searchEl.value) {
                    searchEl.value = "";
                    this._search = "";
                    renderTable();
                }
            });
        }

        // ---------- Observer para redimensionar sin scroll lateral ----------
        this._renderTable = renderTable;
        if (!this._resizeObserver && typeof ResizeObserver !== "undefined") {
            let rafId = null;
            this._resizeObserver = new ResizeObserver(() => {
                if (rafId) cancelAnimationFrame(rafId);
                rafId = requestAnimationFrame(() => {
                    if (this._renderTable) this._renderTable();
                });
            });
            this._resizeObserver.observe(element);
        }

        renderTable();

        // ---------- Encabezado derecho ----------
        const rubroLabel = mCalF ? (mCalF.label_short || mCalF.label || "") : "";
        if (comb && !config.rightText) {
            const sIn = rows.reduce((t, r) => t + (r.inM || 0), 0), sOut = rows.reduce((t, r) => t + (r.outM || 0), 0);
            $("tk-right").innerHTML = dExtras.length || !mIn ? "Ahorro por lograr"
                : `<b style="color:var(--good)">${sIn}</b> en meta · <b style="color:var(--bad)">${sOut}</b> fuera`;
        } else {
            $("tk-right").textContent = config.rightText || rubroLabel.replace(/^.*?\s[-–]\s/, "");
        }

        done();
    }
});