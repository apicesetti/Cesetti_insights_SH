// Puntaje de seguridad estilo Geotab (exclusivo de Shell): panel mensual en Seguridad
// (Top 20 por ocurrencias, como el informe de Shell) y su configuración.
(function (GI) {
  "use strict";
  const React = GI.React;
  const { useMemo, useState } = React;
  const html = GI.html;
  const { Kpi, Panel, Info, DataTable } = GI;
  const n0 = v => GI.fmtNum(v, 0), n1 = v => GI.fmtNum(v, 1);
  const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const monthLabel = mk => MONTHS[+mk.slice(5, 7) - 1] + " " + mk.slice(0, 4);

  // Meses del período cargado; por defecto el último completo (o el último si no hay completos).
  function monthsOf(model) {
    const by = new Map();
    for (const dk of model.dayKeys) { const mk = dk.slice(0, 7); by.set(mk, (by.get(mk) || 0) + 1); }
    return [...by.entries()].map(([mk, n]) => ({ mk, full: n >= new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate() }));
  }

  function scoreRows(view, days) {
    const out = [], lob = GI.lobIndex(view.model);
    for (const drv of view.model.drvCells.keys()) {
      if (drv === "_unknown" || (view.driverOk && !view.driverOk(drv))) continue;
      const c = GI.driverCell(view.model, drv, view.ids, days);
      if (!(c.km > 0)) continue;
      const g = GI.gsOf(view.model, c), l = lob.get(drv) || {};
      out.push({ id: drv, name: view.model.driverName.get(drv) || drv, group: l.group || "", lob: l.lob || "", km: c.km, ...g });
    }
    return out;
  }

  function GScorePanel({ view, onDriver }) {
    const months = useMemo(() => monthsOf(view.model), [view.model]);
    const def = ([...months].reverse().find(m => m.full) || months[months.length - 1] || {}).mk || "all";
    const [mk, setMk] = useState(def);
    const days = useMemo(() => (mk === "all" ? null : new Set(view.model.dayKeys.filter(dk => dk.startsWith(mk)))), [mk, view.model]);
    const rows = useMemo(() => scoreRows(view, days), [view, days]);
    const cfg = GI._gsCfg || GI.gscoreConfig(view.settings, view.model.cat.rules);
    if (!cfg.items.length) return html`<${Panel} title="Puntaje de seguridad"><${Info} tone="warn">No hay reglas para calcular el puntaje. Configuralas en Configuración → Puntaje de seguridad.<//><//>`;
    const scored = rows.filter(r => r.score != null);
    const avg = scored.length ? GI.sum(scored, r => r.score) / scored.length : null;
    const km = GI.sum(rows, r => r.km), occ = GI.sum(rows, r => r.occ);
    const dist = ["bajo", "leve", "medio", "alto"].map(k => ({ k, n: scored.filter(r => r.scoreCls === k).length }));
    const map = view.settings.rule_mapping || {};
    const unmapped = cfg.items.filter(it => (it.rules || []).some(r => !map[r]));
    const S = GI.ScoreCell;
    return html`<${Panel} title=${"Puntaje de seguridad de los conductores · " + (mk === "all" ? "todo el período" : monthLabel(mk))}
      hint="Escala Geotab (0 = peor, 100 = mejor), con las reglas, los pesos y los umbrales de Configuración → Puntaje de seguridad. Por cantidad: resta 1 punto por evento cada 1.000 millas (1.609 km). Velocidad y cinturón: por el % de la distancia recorrida en infracción. Puntaje de flota: promedio simple de los conductores, como el informe de Geotab."
      actions=${html`<label className="inline">Mes <select value=${mk} onChange=${e => setMk(e.target.value)}>
        ${[...months].reverse().map(m => html`<option key=${m.mk} value=${m.mk}>${monthLabel(m.mk)}${m.full ? "" : " (incompleto)"}</option>`)}
        <option value="all">Todo el período</option></select></label>`}>
      ${unmapped.length ? html`<${Info} tone="warn">Algunas reglas del puntaje (${unmapped.map(it => it.label).join(", ")}) no están asignadas a una categoría de riesgo, así que sus eventos no se descargan y cuentan como 0. Asignalas en Configuración → Reglas y objetivos.<//>` : null}
      <div className="readouts compact inset">
        <${Kpi} label="Puntaje promedio de flota" value=${S ? html`<${S} v=${avg} cls=${GI.gsClassOf(avg, cfg.th)} big />` : n1(avg)} sub=${n0(scored.length) + " conductores con km"} />
        <${Kpi} label="Distancia de la flota" value=${n0(km)} unit="km" />
        <${Kpi} label="Ocurrencias de la flota" value=${n0(occ)} sub="eventos de las reglas del puntaje" />
        <${Kpi} label="Clasificación" value=${html`<span className="gs-dist">${dist.map(d => html`<span key=${d.k} className="gs-cell" style=${{ background: GI.GS_CLASS[d.k].color, color: GI.GS_CLASS[d.k].text }} title=${GI.GS_CLASS[d.k].label}>${d.n}</span>`)}</span>`}
          sub=${"bajo ≥ " + cfg.th.bajo + " · leve ≥ " + cfg.th.leve + " · medio ≥ " + cfg.th.medio + " · alto < " + cfg.th.medio} />
      </div>
      <p className="small muted gs-weights">Pesos: ${cfg.items.map(it => it.label + " " + n0(it.weight) + "%").join(" · ")}${Math.round(cfg.wsum) !== 100 ? " (suman " + n0(cfg.wsum) + "%: se normalizan a 100%)" : ""}</p>
      <${DataTable} rowKey=${r => r.id} rows=${rows} limit=${20} onRowClick=${r => onDriver && onDriver(r.id)} defaultSort=${{ key: "occ", dir: "desc" }} columns=${[
        { key: "name", label: "Nombre" },
        { key: "group", label: "Grupo", fmt: r => r.group || html`<span className="muted">–</span>` },
        { key: "km", label: "Distancia (km)", align: "num", fmt: r => n1(r.km) },
        { key: "score", label: "Puntaje total", align: "num", fmt: r => (S ? html`<${S} v=${r.score} cls=${r.scoreCls} />` : n1(r.score)) },
        { key: "cls", label: "Clasificación", value: r => ["bajo", "leve", "medio", "alto"].indexOf(r.scoreCls), fmt: r => (r.scoreCls ? GI.GS_CLASS[r.scoreCls].label : "–") },
        ...cfg.items.map(it => ({ key: "i_" + it.key, label: it.label, align: "num", value: r => ((r.scoreItems || {})[it.key] || {}).s,
          fmt: r => { const x = (r.scoreItems || {})[it.key]; return x ? (S ? html`<span title=${n0(x.n) + " eventos" + (x.km ? " · " + n1(x.km) + " km en infracción" : "")}><${S} v=${x.s} cls=${GI.gsClassOf(x.s, cfg.th)} /></span>` : n1(x.s)) : "–"; } })),
        { key: "occ", label: "Ocurrencias", align: "num", fmt: r => n0(r.occ) },
      ]} empty="Ningún conductor identificado manejó en ese mes." />
    <//>`;
  }

  // ---------- Configuración ----------
  function GScoreConfig({ draft, set, ro, rules, groups }) {
    const cfg = GI.gscoreConfig(draft, rules);
    const items = cfg.items;
    const map = draft.rule_mapping || {};
    const risk = new Set(GI.CATEGORIES.filter(c => c.kind === "riesgo").map(c => c.key));
    const ruleName = new Map((rules || []).map(r => [r.id, r.name]));
    // reglas elegibles: las de riesgo y las que ya están en algún ítem, ordenadas por nombre
    const pool = (rules || []).filter(r => risk.has(map[r.id]) || items.some(it => (it.rules || []).includes(r.id))).sort((a, b) => a.name.localeCompare(b.name, "es"));
    const g = draft.gscore || {};
    const save = (nextItems, extra) => set(["gscore"], Object.assign({}, g, { items: nextItems }, extra || {}));
    const upd = (i, patch) => save(items.map((it, k) => (k === i ? Object.assign({}, it, patch) : it)));
    const th = cfg.th;
    const lobRoot = g.lob_root || ((groups || []).find(x => /^grupos de trabajo$/i.test((x.name || "").trim())) || {}).id || "";
    return html`<${Panel} title="Puntaje de seguridad (escala Geotab)"
      sub="Se usa en todas las pestañas que muestran el puntaje de un conductor o de un vehículo, y en el informe de seguridad. 0 = peor, 100 = mejor."
      hint="Igual que la plantilla 'Gestión de riesgos' de Geotab. Por cantidad: puntaje = 100 − eventos × 1.609 / km (1 punto por evento cada 1.000 millas). Por % de distancia: 100 − % de los km en infracción × un factor que sube de 6 a 20 (desde 5% da 0). Cinturón: 70% por distancia y 30% por cantidad. El total es el promedio ponderado por los pesos.">
      <div className="table-wrap"><table className="tbl gs-cfg">
        <thead><tr><th>Ítem</th><th>Reglas de MyGeotab</th><th>Cálculo</th><th className="num">Peso %</th><th></th></tr></thead>
        <tbody>${items.map((it, i) => html`<tr key=${it.key}>
          <td><input disabled=${ro} value=${it.label} onInput=${e => upd(i, { label: e.target.value })} /></td>
          <td><select multiple size=${Math.min(4, Math.max(2, pool.length))} disabled=${ro} value=${it.rules || []}
              onChange=${e => upd(i, { rules: [...e.target.selectedOptions].map(o => o.value) })}>
            ${pool.map(r => html`<option key=${r.id} value=${r.id}>${r.name}${risk.has(map[r.id]) ? "" : " (sin categoría: no se descarga)"}</option>`)}</select>
            ${(it.rules || []).length ? html`<div className="small muted">${it.rules.map(id => ruleName.get(id) || id).join(", ")}</div>` : html`<div className="small delta bad">Sin reglas</div>`}</td>
          <td><select disabled=${ro} value=${it.method} onChange=${e => upd(i, { method: e.target.value })}>
            ${Object.entries(GI.GS_METHODS).map(([k, l]) => html`<option key=${k} value=${k}>${l}</option>`)}</select></td>
          <td className="num"><input type="number" min="0" max="100" step="1" className="num-in" disabled=${ro} value=${it.weight} onChange=${e => upd(i, { weight: +e.target.value || 0 })} /></td>
          <td>${ro ? null : html`<button className="btn small" title="Quitar" onClick=${() => save(items.filter((_, k) => k !== i))}>✕</button>`}</td>
        </tr>`)}</tbody>
        <tfoot><tr><td colspan="3" className="num">Suma de los pesos</td><td className=${"num " + (Math.round(cfg.wsum) === 100 ? "" : "delta bad")}><b>${n0(cfg.wsum)}%</b></td><td></td></tr></tfoot>
      </table></div>
      ${Math.round(cfg.wsum) !== 100 ? html`<${Info} tone="warn">Los pesos suman ${n0(cfg.wsum)}%. Geotab exige 100%; mientras tanto se normalizan.<//>` : null}
      ${ro ? null : html`<p><button className="btn" onClick=${() => save([...items, { key: "it" + Date.now().toString(36), label: "Nuevo ítem", method: "count", weight: 0, rules: [] }])}>+ Agregar ítem</button>
        <button className="btn" onClick=${() => set(["gscore"], Object.assign({}, g, { items: null, thresholds: null }))} title="Vuelve a los pesos y umbrales del informe de Shell (25/35/15/3/5/17 y 95/85/60), con las reglas de igual nombre">Restablecer valores de Shell</button></p>`}
      <h3>Clasificación</h3>
      <div className="form-row gs-th">
        ${[["bajo", "Riesgo bajo desde"], ["leve", "Riesgo leve desde"], ["medio", "Riesgo medio desde"]].map(([k, l]) => html`<label key=${k}>${l}
          <input type="number" min="0" max="100" className="num-in" disabled=${ro} value=${th[k]} onChange=${e => set(["gscore"], Object.assign({}, g, { items: g.items || items, thresholds: Object.assign({}, th, { [k]: +e.target.value || 0 }) }))} /></label>`)}
        <span className="small muted">Debajo de ${th.medio}: riesgo alto.</span>
      </div>
      <h3>Línea de negocio</h3>
      <label>Grupo raíz de las líneas de negocio <select disabled=${ro} value=${lobRoot} onChange=${e => set(["gscore"], Object.assign({}, g, { items: g.items || null, lob_root: e.target.value || null }))}>
        <option value="">— Ninguno —</option>${(groups || []).map(x => html`<option key=${x.id} value=${x.id}>${"  ".repeat(x.depth || 0)}${x.name}</option>`)}</select></label>
      <p className="small muted">Cada conductor toma su grupo de conductor más profundo dentro de este grupo. La línea es el prefijo del nombre: "PO - Sosa" → PO, "Wells - Completions" → Wells.</p>
    <//>`;
  }

  Object.assign(GI, { GScorePanel, GScoreConfig, gsMonthsOf: monthsOf, gsScoreRows: scoreRows, gsMonthLabel: monthLabel });
})(window.GI);
