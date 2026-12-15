// Informe mensual de seguridad vial (versión Shell). Sigue la estructura del informe que Shell
// presenta cada mes, centrado en el mes elegido y con el acumulado del año (enero → mes elegido):
//   1. Portada
//   2. Resumen del mes (indicadores, puntaje de la flota, observaciones y comentarios)
//   3. Telemática en el año: km (con máximo y mínimo), eventos por tipo y eventos cada 1.000 km
//   4. Puntaje de seguridad de los conductores del mes (escala Geotab; los 20 con más ocurrencias)
//   5. Eventos importantes del mes (excesos graves, colisiones, fatiga detectada por GO Focus)
//   6. Análisis por tipo de evento (una página por regla elegida): por mes, por línea de negocio,
//      conductores con más eventos y mapa de calor del año
//   7. Cámaras en el año
//   8. Checklist (inspecciones DVIR) en el año
//   9. Comentarios y metodología
// Español o inglés, sin logo de cliente. Se abre en otra ventana lista para "Guardar como PDF".
// Los datos del año se piden a MyGeotab en solo lectura (lo ya descargado sale de la caché).
(function (GI) {
  "use strict";
  const React = GI.React;
  const { useState } = React;
  const html = GI.html;
  const DAY = 86400000;
  const ctx = () => GI._ctx || {};
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- textos ----------
  const T = {
    es: {
      title: "Informe de seguridad vial", monthly: "Informe mensual", preparedFor: "Preparado para", fleet: "Base", ytd: "Acumulado del año",
      generated: "Generado el", by: "Elaborado con Insights by Cesetti a partir de los datos de MyGeotab",
      summary: "Resumen del mes", km: "Km recorridos", hours: "Horas de manejo", drivers: "Conductores activos", vehicles: "Vehículos activos",
      telEv: "Eventos de telemática", vidEv: "Eventos de cámaras", fleetScore: "Puntaje de seguridad de la flota", rate1000: "Eventos cada 1.000 km",
      fatHigh: "Jornadas con índice de fatiga alto", gfDet: "Fatiga detectada por GO Focus", vsPrev: "vs mes anterior", prevNA: "sin mes anterior",
      classDist: "Conductores por clasificación", obs: "Observaciones", comments: "Comentarios",
      telTitle: "Telemática · desempeño en el año", camTitle: "Cámaras · desempeño en el año", kmBand: "Km recorridos por mes",
      evBand: "Eventos por tipo", rateBand: "Eventos cada 1.000 km", maxKm: "Máximo", minKm: "Mínimo", total: "Total",
      scoreTitle: "Puntaje de seguridad de los conductores", top20: "Los 20 conductores con más ocurrencias del mes",
      name: "Conductor", group: "Grupo", dist: "Distancia (km)", totalScore: "Puntaje total", cls: "Clasificación", occ: "Ocurrencias",
      weights: "Pesos", avg: "Puntaje promedio de flota", fleetDist: "Distancia de la flota", fleetOcc: "Ocurrencias de la flota",
      impTitle: "Eventos importantes del mes", impSub: "Las 3 reglas con más eventos en el mes y los conductores que más eventos generaron", impHead: (n, ch) => n + " eventos" + ch, topBy: "Conductores con más eventos", events: "Eventos", share: "% de la regla",
      drvShare: (n, p) => n + " conductores con eventos · los 3 primeros suman el " + p + "%", unkEv: n => n + " eventos sin conductor identificado.", lastN: n => "Los " + n + " más recientes", withTrips: "con viajes",
      when: "Fecha y hora", vehicle: "Vehículo", event: "Evento", detail: "Detalle", place: "Lugar", seeMap: "ver mapa", noImp: "No hubo eventos importantes en el mes.",
      moreImp: n => "Y " + n + " eventos importantes más (se muestran los 30 más recientes).", dur: "duró",
      anTitle: "Análisis de", byMonth: "Eventos por mes", byLob: "Líneas de negocio con más eventos", topDrv: "Conductores con más eventos", inMonth: "en",
      heat: "Mapa de calor del año", heatNote: n => "Ubicación de " + n + " eventos (los más recientes si hay más).", noLob: "Sin línea",
      ytdEvents: "Eventos en el año", ytdKm: "Km en el año", per1000: "cada 1.000 km",
      dvirTitle: "Checklist (inspecciones DVIR) en el año", active: "Vehículos activos", withChk: "Vehículos con checklist", chkTotal: "Checklists hechos",
      drvChk: "Conductores con checklist", dvirNote: "Vehículo activo: dado de alta en MyGeotab en algún momento del mes (aunque hoy esté archivado). Uso: un conductor identificado manejó ese vehículo en el mes. Si los checklists hechos superan a los vehículos con checklist, algunos vehículos tuvieron más de uno.",
      noDvir: "No se pudieron obtener las inspecciones DVIR de este período.",
      c1: "Vehículos activos con checklist", c2: "Uso de vehículos con checklist del conductor", pairs: "Usos conductor → vehículo (con viajes)", pairsOk: "Usos con checklist del mismo conductor al vehículo",
      dvirMiss: "Checklist · incumplimientos", dvirMissSub: "Cada vehículo activo con al menos un checklist en el mes y cada conductor con checklist a cada vehículo que usó",
      noVehT: "Vehículos activos sin checklist", noPairT: "Conductores que usaron un vehículo sin hacerle checklist", kmMonth: "Km en el mes", daysUsed: "Días de uso",
      noTrips: "sin viajes", allVeh: "Todos los vehículos activos tienen checklist en el mes.", allPairs: "Todos los conductores hicieron checklist a los vehículos que usaron.", more: n => "Y " + n + " más.",
      closing: "Comentarios y metodología", method: "Metodología", noComments: "Sin comentarios para este mes.",
      methodTxt: c => "Eventos según las reglas de MyGeotab configuradas en el add-in, separados en telemática (dispositivo GO) y cámaras (GO Focus y Surfsight). Km y horas de manejo de los viajes registrados. "
        + "Puntaje de seguridad en escala Geotab (0 = peor, 100 = mejor): por cantidad, cada evento resta 1 punto cada 1.000 millas (1.609 km) recorridas; exceso de velocidad y cinturón según el % de la distancia recorrida en infracción. "
        + "El total es el promedio ponderado (" + c + "). El puntaje de la flota es el promedio simple de los conductores. Índice de fatiga: estimación según horarios de trabajo y descanso (IOGP 365, sección 3.2).",
      obsKm: (d, p) => "La distancia recorrida " + (Math.abs(p) < 3 ? "se mantuvo" : p > 0 ? "subió un " + d + "%" : "bajó un " + d + "%") + " respecto del mes anterior.",
      obsEv: (d, p) => "Los eventos de telemática " + (Math.abs(p) < 3 ? "se mantuvieron" : p > 0 ? "subieron un " + d + "%" : "bajaron un " + d + "%") + ".",
      obsRate: (a, b) => "Cada 1.000 km hubo " + b + " eventos (el mes anterior, " + a + ").",
      obsScore: (a, b) => "El puntaje de la flota pasó de " + a + " a " + b + ".",
      obsTop: (r, d) => "La regla con más aumento fue " + r + " (+" + d + "%).",
      obsLob: (l, n) => "La línea de negocio con más eventos fue " + l + " (" + n + ").",
      obsImp: list => list.length ? "Los eventos más frecuentes del mes fueron " + list.join(", ") + "." : "No hubo eventos en el mes.",
      scoreYear: "Puntaje de la flota por mes", partial: "mes incompleto", page: "Página", of: "de", source: "Fuente: MyGeotab · Insights by Cesetti",
      print: "Para guardarlo como PDF elegí \"Guardar como PDF\" en la ventana de impresión (orientación horizontal). Esperá a que carguen los mapas.", printBtn: "Imprimir / Guardar PDF",
      code: "Conductor", months: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
      clsName: { bajo: "Riesgo bajo", leve: "Riesgo leve", medio: "Riesgo medio", alto: "Riesgo alto" }, unknownDrv: "Sin conductor identificado",
      catsIncluded: "Infracciones incluidas", allCats: "todas",
    },
    en: {
      title: "Road safety report", monthly: "Monthly report", preparedFor: "Prepared for", fleet: "Database", ytd: "Year to date",
      generated: "Generated on", by: "Prepared with Insights by Cesetti from MyGeotab data",
      summary: "Month summary", km: "Distance driven (km)", hours: "Driving hours", drivers: "Active drivers", vehicles: "Active vehicles",
      telEv: "Telematics events", vidEv: "Camera events", fleetScore: "Fleet safety score", rate1000: "Events per 1,000 km",
      fatHigh: "Shifts with high fatigue index", gfDet: "Fatigue detected by GO Focus", vsPrev: "vs previous month", prevNA: "no previous month",
      classDist: "Drivers by risk class", obs: "Highlights", comments: "Comments",
      telTitle: "Telematics · performance year to date", camTitle: "Cameras · performance year to date", kmBand: "Distance driven per month",
      evBand: "Events by type", rateBand: "Events per 1,000 km", maxKm: "Max", minKm: "Min", total: "Total",
      scoreTitle: "Driver safety score", top20: "Top 20 drivers with most occurrences in the month",
      name: "Driver", group: "Group", dist: "Distance (km)", totalScore: "Total score", cls: "Risk class", occ: "Occurrences",
      weights: "Weights", avg: "Fleet average score", fleetDist: "Fleet distance", fleetOcc: "Fleet occurrences",
      impTitle: "Key events of the month", impSub: "The 3 rules with most events in the month and the drivers who generated most of them", impHead: (n, ch) => n + " events" + ch, topBy: "Drivers with most events", events: "Events", share: "% of the rule",
      drvShare: (n, p) => n + " drivers with events · the top 3 account for " + p + "%", unkEv: n => n + " events without an identified driver.", lastN: n => "The " + n + " most recent", withTrips: "with trips",
      when: "Date and time", vehicle: "Vehicle", event: "Event", detail: "Detail", place: "Location", seeMap: "see map", noImp: "No key events this month.",
      moreImp: n => "And " + n + " more key events (the 30 most recent are shown).", dur: "lasted",
      anTitle: "Analysis of", byMonth: "Events per month", byLob: "Lines of business with most events", topDrv: "Drivers with most events", inMonth: "in",
      heat: "Heat map year to date", heatNote: n => "Location of " + n + " events (most recent ones if there are more).", noLob: "No line",
      ytdEvents: "Events YTD", ytdKm: "Distance YTD (km)", per1000: "per 1,000 km",
      dvirTitle: "Checklist (DVIR inspections) year to date", active: "Active vehicles", withChk: "Vehicles with checklist", chkTotal: "Checklists done",
      drvChk: "Drivers with checklist", dvirNote: "Active vehicle: enabled in MyGeotab at some point in the month (even if archived now). Use: an identified driver drove that vehicle in the month. If checklists done exceed vehicles with checklist, some vehicles had more than one.",
      noDvir: "DVIR inspections could not be retrieved for this period.",
      c1: "Active vehicles with checklist", c2: "Vehicle use with the driver's checklist", pairs: "Driver → vehicle uses (with trips)", pairsOk: "Uses with a checklist by that driver on that vehicle",
      dvirMiss: "Checklist · non-compliance", dvirMissSub: "Every active vehicle with at least one checklist in the month and every driver with a checklist on each vehicle used",
      noVehT: "Active vehicles without checklist", noPairT: "Drivers who used a vehicle without a checklist on it", kmMonth: "Km in month", daysUsed: "Days used",
      noTrips: "no trips", allVeh: "All active vehicles have a checklist this month.", allPairs: "All drivers did a checklist on the vehicles they used.", more: n => "And " + n + " more.",
      closing: "Comments and methodology", method: "Methodology", noComments: "No comments for this month.",
      methodTxt: c => "Events from the MyGeotab rules configured in the add-in, split into telematics (GO device) and cameras (GO Focus and Surfsight). Distance and driving time from recorded trips. "
        + "Safety score on the Geotab scale (0 = worst, 100 = best): count-based rules subtract 1 point per event every 1,000 miles (1,609 km) driven; speeding and seatbelt are based on the % of distance driven in violation. "
        + "The total is the weighted average (" + c + "). The fleet score is the simple average of drivers. Fatigue index: estimate based on work and rest hours (IOGP 365, section 3.2).",
      obsKm: (d, p) => "Distance driven " + (Math.abs(p) < 3 ? "held steady" : p > 0 ? "rose " + d + "%" : "fell " + d + "%") + " versus the previous month.",
      obsEv: (d, p) => "Telematics events " + (Math.abs(p) < 3 ? "held steady" : p > 0 ? "rose " + d + "%" : "fell " + d + "%") + ".",
      obsRate: (a, b) => "There were " + b + " events per 1,000 km (previous month: " + a + ").",
      obsScore: (a, b) => "The fleet score moved from " + a + " to " + b + ".",
      obsTop: (r, d) => "The rule with the largest increase was " + r + " (+" + d + "%).",
      obsLob: (l, n) => "The line of business with most events was " + l + " (" + n + ").",
      obsImp: list => list.length ? "The most frequent events of the month were " + list.join(", ") + "." : "No events this month.",
      scoreYear: "Fleet score per month", partial: "incomplete month", page: "Page", of: "of", source: "Source: MyGeotab · Insights by Cesetti",
      print: "To save it as PDF choose \"Save as PDF\" in the print dialog (landscape). Wait for the maps to load.", printBtn: "Print / Save PDF",
      code: "Driver", months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      clsName: { bajo: "Low risk", leve: "Mild risk", medio: "Medium risk", alto: "High risk" }, unknownDrv: "Unidentified driver",
      catsIncluded: "Infractions included", allCats: "all",
    },
  };
  const CAT_EN = { velocidad: "Speeding", cinturon: "Seatbelt", telefono: "Phone use", distraccion: "Distraction", frenado_brusco: "Harsh braking",
    aceleracion_brusca: "Harsh acceleration", giro_brusco: "Harsh cornering", fatiga: "Fatigue / yawning", salida_carril: "Lane departure",
    colision: "Collision", distancia: "Tailgating", fumar_comer: "Smoking / eating", reversa: "Reversing", camara: "Camera" };
  const catName = (L, k) => (L === "en" && CAT_EN[k]) || GI.catLabel(k);
  const COLORS = ["#25477b", "#0078d3", "#f9ba00", "#fe5a3f", "#00aa00", "#8e5bd6", "#00aeff", "#66788c", "#c2381f", "#edbbb2"];

  // ---------- meses ----------
  const mkOf = t => GI.dayKey(new Date(t)).slice(0, 7);
  const mkAdd = (mk, n) => { const d = new Date(+mk.slice(0, 4), +mk.slice(5, 7) - 1 + n, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  const mkStart = mk => new Date(+mk.slice(0, 4), +mk.slice(5, 7) - 1, 1);
  const mkEnd = mk => new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0);
  const mkLabel = (L, mk, short) => { const m = T[L].months[+mk.slice(5, 7) - 1]; return (short ? m.slice(0, 3) : m) + (short ? "" : " " + mk.slice(0, 4)); };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // ---------- datos ----------
  // models: { all, tel, vid } armados con los mismos viajes y excepciones; ids y driverOk: filtros del add-in.
  function computeData(models, ids, driverOk, focus, cats, analysis) {
    const A = models.all, months = [];
    for (let mk = focus.slice(0, 4) + "-01"; mk <= focus; mk = mkAdd(mk, 1)) months.push(mk);
    const today = GI.dayKey(Date.now());
    const daysOf = mk => new Set(A.dayKeys.filter(dk => dk.startsWith(mk)));
    const catOk = k => !cats || cats.has(k);
    const drvOk = d => d && d !== "_unknown" && (!driverOk || driverOk(d));
    const cfg = A._gs || GI.gscoreConfig(A.settings, A.cat.rules);
    const lob = GI.lobIndex(A);
    const M = months.map(mk => {
      const days = daysOf(mk);
      const cT = GI.aggregate(models.tel, ids, days), cV = GI.aggregate(models.vid, ids, days);
      const evT = {}, evV = {};
      for (const k in cT.ev) if (catOk(k) && (GI.CATEGORY_BY_KEY[k] || {}).kind === "riesgo") evT[k] = cT.ev[k];
      for (const k in cV.ev) if (catOk(k) && (GI.CATEGORY_BY_KEY[k] || {}).kind === "riesgo") evV[k] = cV.ev[k];
      const nT = GI.sum(Object.values(evT)), nV = GI.sum(Object.values(evV));
      // vehículos y conductores activos; puntaje por conductor (escala Geotab)
      let veh = 0; for (const id of ids) { const m = A.dd.get(id); if (m && [...days].some(dk => (m.get(dk) || {}).km > 0)) veh++; }
      const rows = [];
      for (const drv of A.drvCells.keys()) {
        if (!drvOk(drv)) continue;
        const c = GI.driverCell(A, drv, ids, days);
        if (!(c.km > 0)) continue;
        const g = GI.gsOf(A, c), l = lob.get(drv) || {};
        rows.push({ id: drv, km: c.km, group: l.group || "", lob: l.lob || "", ...g });
      }
      const sc = rows.filter(r => r.score != null);
      const until = mk === today.slice(0, 7) ? GI.dayKey(Date.now() - DAY) : null;
      return { mk, km: cT.km, dh: cT.dh, evT, evV, nT, nV, veh, drivers: rows.length, rows, partial: days.size < mkEnd(mk).getDate(), until,
        score: sc.length ? GI.sum(sc, r => r.score) / sc.length : null, dist: ["bajo", "leve", "medio", "alto"].map(k => sc.filter(r => r.scoreCls === k).length) };
    });
    const F = M[M.length - 1], P = M.length > 1 ? M[M.length - 2] : null;
    const telCats = [...new Set(M.flatMap(x => Object.keys(x.evT)))].sort((a, b) => GI.sum(M, x => x.evT[b] || 0) - GI.sum(M, x => x.evT[a] || 0));
    const vidCats = [...new Set(M.flatMap(x => Object.keys(x.evV)))].sort((a, b) => GI.sum(M, x => x.evV[b] || 0) - GI.sum(M, x => x.evV[a] || 0));

    // Fatiga del mes: jornadas con índice alto y detecciones de GO Focus
    let fat = null;
    try {
      const days = daysOf(focus), FR = GI.fatigueRules ? GI.fatigueRules(A.settings) : new Set(["RuleDriverFatigueId"]);
      const sh = GI.buildShifts(A, ids, driverOk, {}).shifts.filter(j => days.has(j.dk));
      fat = { shifts: sh.length, high: sh.filter(j => j.signals.some(x => x.key === "indice")).length,
        gf: A.events.filter(e => days.has(e.dk) && ids.has(e.d) && e.cat === "fatiga" && FR.has(e.rule)).length };
    } catch (e) { fat = null; }

    // Eventos importantes del mes: las 3 reglas con más eventos (telemática y cámaras, categorías elegidas)
    const fDays = daysOf(focus), pDays = M.length > 1 ? daysOf(M[M.length - 2].mk) : new Set();
    const riskEv = (days) => A.events.filter(e => days.has(e.dk) && e.w > 0 && ids.has(e.d) && (!driverOk || !e.drv || driverOk(e.drv)) && catOk(e.cat));
    const byRule = new Map(), prevBy = new Map();
    for (const e of riskEv(fDays)) { if (!byRule.has(e.rule)) byRule.set(e.rule, []); byRule.get(e.rule).push(e); }
    for (const e of riskEv(pDays)) prevBy.set(e.rule, (prevBy.get(e.rule) || 0) + 1);
    // peores conductores de cada regla: por cantidad de eventos en el mes (con sus km del mes)
    const imp = [...byRule.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 3).map(([rule, evs]) => {
      const dn = new Map(); let unk = 0;
      for (const e of evs) { if (e.drv) dn.set(e.drv, (dn.get(e.drv) || 0) + 1); else unk++; }
      const top = [...dn.entries()].sort((a, b) => b[1] - a[1]).map(([drv, n]) => ({ drv, n, km: GI.driverCell(A, drv, ids, fDays).km }));
      return { rule, cat: evs[0].cat, n: evs.length, prev: M.length > 1 ? prevBy.get(rule) || 0 : null, evs: evs.sort((a, b) => b.t - a.t), top, nDrv: top.length, unk };
    });

    // Análisis por ítem del puntaje (reglas elegidas)
    const ytdDays = new Set(A.dayKeys.filter(dk => dk >= months[0] && dk.slice(0, 7) <= focus));
    const an = (analysis || []).map(key => {
      const it = cfg.items.find(x => x.key === key);
      if (!it) return null;
      const rs = new Set(it.rules || []);
      const evs = [...A.events, ...(A.gsEvents || [])].filter(e => rs.has(e.rule) && ytdDays.has(e.dk) && ids.has(e.d) && (!driverOk || !e.drv || driverOk(e.drv)));
      const byM = months.map(mk => evs.filter(e => e.dk.startsWith(mk)).length);
      const byLob = new Map(), byDrv = new Map();
      for (const e of evs) {
        if (!fDays.has(e.dk)) continue; // líneas y conductores: solo el mes analizado
        const l = e.drv ? (lob.get(e.drv) || {}).lob || "" : "";
        byLob.set(l, (byLob.get(l) || 0) + 1);
        const d = e.drv || "_unknown"; byDrv.set(d, (byDrv.get(d) || 0) + 1);
      }
      return { key, label: it.label, n: evs.length, byM, byLob: [...byLob.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
        byDrv: [...byDrv.entries()].filter(([d]) => d !== "_unknown").sort((a, b) => b[1] - a[1]).slice(0, 10), evs: evs.sort((a, b) => b.t - a.t) };
    }).filter(Boolean);

    // Línea con más eventos en el mes (telemática)
    const lobM = new Map();
    for (const e of A.events) if (fDays.has(e.dk) && ids.has(e.d) && e.drv && e.w > 0 && catOk(e.cat) && (models.tel.settings.rule_mapping || {})[e.rule]) { const l = (lob.get(e.drv) || {}).lob; if (l) lobM.set(l, (lobM.get(l) || 0) + 1); }
    const topLob = [...lobM.entries()].sort((a, b) => b[1] - a[1])[0] || null;
    // Regla (categoría) con mayor aumento contra el mes anterior
    let topUp = null;
    if (P) for (const k of telCats) { const a = P.evT[k] || 0, b = F.evT[k] || 0; if (a >= 5 && b > a) { const d = ((b - a) / a) * 100; if (!topUp || d > topUp.d) topUp = { k, d }; } }
    return { months, M, F, P, telCats, vidCats, cfg, fat, imp, an, topLob, topUp, focus, cats: cats ? [...cats] : null };
  }

  // ---------- gráficos en SVG ----------
  const svgOpen = (W, H, fs) => `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Roboto,Arial" font-size="${fs || 10}" fill="#3c5164">`;
  const niceMax = v => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };
  const nf = (v, d) => (v == null || !isFinite(v) ? "–" : GI.fmtNum(v, d || 0));

  // Tres franjas que comparten los meses: km (con máximo y mínimo), eventos por tipo (barras agrupadas) y tasa cada 1.000 km.
  function svgYear(L, D, kind) {
    const t = T[L], M = D.M, cats = kind === "vid" ? D.vidCats : D.telCats, evOf = x => (kind === "vid" ? x.evV : x.evT), nOf = x => (kind === "vid" ? x.nV : x.nT);
    const W = 1040, pl = 58, pr = 170, iw = W - pl - pr, n = M.length, gw = iw / Math.max(1, n), cx = i => pl + gw * i + gw / 2;
    const h1 = 150, h2 = 165, h3 = 105, gap = 26, top1 = 18, top2 = top1 + h1 + gap, top3 = top2 + h2 + gap, H = top3 + h3 + 34;
    let s = svgOpen(W, H);
    // franja 1: km
    const km = M.map(x => x.km), kmMax = niceMax(Math.max(...km) * 1.12);
    const y1 = v => top1 + h1 - (v / kmMax) * h1;
    s += `<text x="${pl}" y="${top1 - 6}" font-weight="500" fill="#25477b">${esc(t.kmBand)}</text>`;
    for (let k = 0; k <= 4; k++) { const v = (kmMax / 4) * k; s += `<line x1="${pl}" x2="${pl + iw}" y1="${y1(v)}" y2="${y1(v)}" stroke="#e8ebf0"/><text x="${pl - 6}" y="${y1(v) + 3}" text-anchor="end">${nf(v / 1000, 0)} mil</text>`; }
    const full = M.map((x, i) => ({ i, v: x.km, ok: !x.partial && x.km > 0 })).filter(x => x.ok);
    const iMax = full.length ? full.reduce((a, b) => (b.v > a.v ? b : a)).i : -1, iMin = full.length > 1 ? full.reduce((a, b) => (b.v < a.v ? b : a)).i : -1;
    [[iMax, "#c2381f", t.maxKm], [iMin, "#1d8a1d", t.minKm]].forEach(([i, col, lab]) => {
      if (i < 0) return;
      const yy = y1(km[i]);
      s += `<line x1="${pl}" x2="${pl + iw}" y1="${yy}" y2="${yy}" stroke="${col}" stroke-width="1.4" stroke-dasharray="6 4"/><line x1="${cx(i)}" x2="${cx(i)}" y1="${yy}" y2="${top1 + h1}" stroke="${col}" stroke-dasharray="2 3"/>`;
      s += `<text x="${pl + iw + 6}" y="${yy + 3}" fill="${col}" font-weight="500">${esc(lab)} ${nf(km[i])} km</text>`;
    });
    s += `<polyline points="${M.map((x, i) => cx(i) + "," + y1(x.km)).join(" ")}" fill="none" stroke="#25477b" stroke-width="2.2"/>`;
    M.forEach((x, i) => { s += `<circle cx="${cx(i)}" cy="${y1(x.km)}" r="3.4" fill="${x.partial ? "#fff" : "#25477b"}" stroke="#25477b" stroke-width="1.6"/>`; if (i !== iMax && i !== iMin) s += `<text x="${cx(i)}" y="${y1(x.km) - 8}" text-anchor="middle" font-size="9.5">${nf(x.km)}</text>`; });
    // franja 2: eventos por tipo
    const evMax = niceMax(Math.max(1, ...M.flatMap(x => cats.map(k => evOf(x)[k] || 0))) * 1.15);
    const y2 = v => top2 + h2 - (v / evMax) * h2, bw = Math.min(14, (gw * 0.84) / Math.max(1, cats.length));
    s += `<text x="${pl}" y="${top2 - 6}" font-weight="500" fill="#25477b">${esc(t.evBand)}</text>`;
    for (let k = 0; k <= 4; k++) { const v = (evMax / 4) * k; s += `<line x1="${pl}" x2="${pl + iw}" y1="${y2(v)}" y2="${y2(v)}" stroke="#e8ebf0"/><text x="${pl - 6}" y="${y2(v) + 3}" text-anchor="end">${nf(v)}</text>`; }
    M.forEach((x, i) => {
      const x0 = cx(i) - (bw * cats.length) / 2;
      cats.forEach((k, j) => { const v = evOf(x)[k] || 0; if (v) s += `<rect x="${x0 + bw * j}" y="${y2(v)}" width="${bw - 1.5}" height="${top2 + h2 - y2(v)}" fill="${COLORS[j % COLORS.length]}"/>`; });
    });
    cats.forEach((k, j) => { s += `<rect x="${pl + iw + 10}" y="${top2 + j * 15}" width="10" height="10" fill="${COLORS[j % COLORS.length]}"/><text x="${pl + iw + 25}" y="${top2 + 9 + j * 15}">${esc(catName(L, k))}</text>`; });
    // franja 3: tasa cada 1.000 km
    const rate = M.map(x => (x.km > 0 ? (nOf(x) / x.km) * 1000 : null)), rMax = niceMax(Math.max(0.1, ...rate.filter(v => v != null)) * 1.25);
    const y3 = v => top3 + h3 - (v / rMax) * h3;
    s += `<text x="${pl}" y="${top3 - 6}" font-weight="500" fill="#25477b">${esc(t.rateBand)}</text>`;
    for (let k = 0; k <= 2; k++) { const v = (rMax / 2) * k; s += `<line x1="${pl}" x2="${pl + iw}" y1="${y3(v)}" y2="${y3(v)}" stroke="#e8ebf0"/><text x="${pl - 6}" y="${y3(v) + 3}" text-anchor="end">${nf(v, 1)}</text>`; }
    const pts = rate.map((v, i) => (v == null ? null : cx(i) + "," + y3(v))).filter(Boolean);
    s += `<polyline points="${pts.join(" ")}" fill="none" stroke="#0078d3" stroke-width="2"/>`;
    rate.forEach((v, i) => { if (v != null) s += `<circle cx="${cx(i)}" cy="${y3(v)}" r="3" fill="#0078d3"/><text x="${cx(i)}" y="${y3(v) - 7}" text-anchor="middle" font-size="9.5">${nf(v, 1)}</text>`; });
    M.forEach((x, i) => { s += `<text x="${cx(i)}" y="${H - 12}" text-anchor="middle" font-weight="500">${esc(cap(mkLabel(L, x.mk, true)))}${x.partial ? "*" : ""}</text>`; });
    return s + "</svg>";
  }

  // Puntaje de la flota por mes (escala Geotab) con las franjas de clasificación.
  function svgScore(L, D) {
    const M = D.M, th = D.cfg.th, W = 520, H = 170, pl = 32, pr = 8, pt = 10, pb = 22, iw = W - pl - pr, ih = H - pt - pb, n = M.length, gw = iw / Math.max(1, n), cx = i => pl + gw * i + gw / 2;
    const vals = M.map(x => (x.km > 0 ? x.score : null)), lo = Math.max(0, Math.floor(Math.min(th.leve - 5, ...vals.filter(v => v != null)) / 5) * 5);
    const y = v => pt + ih - ((Math.max(v, lo) - lo) / (100 - lo)) * ih;
    let s = svgOpen(W, H, 9.5);
    [[100, th.bajo, "#d8ecc6"], [th.bajo, th.leve, "#fbefb3"], [th.leve, th.medio, "#fbd2b8"], [th.medio, 0, "#f6b8b8"]].forEach(([hi, lw, col]) => { const a = y(Math.min(hi, 100)), b = y(Math.max(lw, lo)); if (b > a) s += `<rect x="${pl}" y="${a}" width="${iw}" height="${b - a}" fill="${col}" opacity="0.55"/>`; });
    for (const v of [lo, (lo + 100) / 2, 100]) s += `<text x="${pl - 4}" y="${y(v) + 3}" text-anchor="end">${nf(v)}</text>`;
    const pts = vals.map((v, i) => (v == null ? null : cx(i) + "," + y(v))).filter(Boolean);
    s += `<polyline points="${pts.join(" ")}" fill="none" stroke="#25477b" stroke-width="2"/>`;
    vals.forEach((v, i) => { if (v != null) s += `<circle cx="${cx(i)}" cy="${y(v)}" r="3" fill="#25477b"/><text x="${cx(i)}" y="${y(v) - 6}" text-anchor="middle">${nf(v, 1)}</text>`; s += `<text x="${cx(i)}" y="${H - 6}" text-anchor="middle">${esc(cap(mkLabel(L, M[i].mk, true)))}</text>`; });
    return s + "</svg>";
  }

  // Barras horizontales (líneas de negocio, conductores).
  function svgHBars(rows, color, labelW) {
    const W = 460, rh = 19, lw = labelW || 150, H = Math.max(1, rows.length) * rh + 6, max = Math.max(1, ...rows.map(r => r[1])), iw = W - lw - 40;
    let s = svgOpen(W, H, 9.5);
    rows.forEach(([lab, v], i) => { const w = (v / max) * iw; s += `<text x="${lw - 6}" y="${i * rh + 13}" text-anchor="end">${esc(String(lab).slice(0, 30))}</text><rect x="${lw}" y="${i * rh + 3}" width="${Math.max(1, w)}" height="${rh - 6}" fill="${color}"/><text x="${lw + w + 4}" y="${i * rh + 13}">${nf(v)}</text>`; });
    return s + "</svg>";
  }
  // Barras por mes con etiqueta.
  function svgMonthBars(L, months, vals, color) {
    const W = 460, H = 150, pl = 30, pb = 20, pt = 14, iw = W - pl - 6, ih = H - pt - pb, n = months.length, gw = iw / Math.max(1, n), max = niceMax(Math.max(1, ...vals) * 1.15);
    const y = v => pt + ih - (v / max) * ih;
    let s = svgOpen(W, H, 9.5);
    for (let k = 0; k <= 2; k++) { const v = (max / 2) * k; s += `<line x1="${pl}" x2="${pl + iw}" y1="${y(v)}" y2="${y(v)}" stroke="#e8ebf0"/><text x="${pl - 4}" y="${y(v) + 3}" text-anchor="end">${nf(v)}</text>`; }
    vals.forEach((v, i) => { const x = pl + gw * i + gw * 0.18; s += `<rect x="${x}" y="${y(v)}" width="${gw * 0.64}" height="${pt + ih - y(v)}" fill="${color}"/><text x="${x + gw * 0.32}" y="${y(v) - 3}" text-anchor="middle">${v || ""}</text><text x="${x + gw * 0.32}" y="${H - 6}" text-anchor="middle">${esc(cap(mkLabel(L, months[i], true)))}</text>`; });
    return s + "</svg>";
  }
  // Checklist: vehículos activos (barras claras), conductores con checklist (barras grises) y vehículos con checklist (línea).
  function svgDvir(L, D, R) {
    const t = T[L], W = 1040, H = 230, pl = 40, pr = 10, pt = 14, pb = 40, iw = W - pl - pr, ih = H - pt - pb, n = R.length, gw = iw / Math.max(1, n);
    const max = niceMax(Math.max(1, ...R.flatMap(r => [r.active, r.drivers, r.vehicles])) * 1.15), y = v => pt + ih - (v / max) * ih, cx = i => pl + gw * i + gw / 2;
    let s = svgOpen(W, H);
    for (let k = 0; k <= 5; k++) { const v = (max / 5) * k; s += `<line x1="${pl}" x2="${pl + iw}" y1="${y(v)}" y2="${y(v)}" stroke="#e8ebf0"/><text x="${pl - 6}" y="${y(v) + 3}" text-anchor="end">${nf(v)}</text>`; }
    R.forEach((r, i) => {
      s += `<rect x="${cx(i) - gw * 0.3}" y="${y(r.active)}" width="${gw * 0.28}" height="${pt + ih - y(r.active)}" fill="#e3d6b3"/><rect x="${cx(i) + 0.02 * gw}" y="${y(r.drivers)}" width="${gw * 0.28}" height="${pt + ih - y(r.drivers)}" fill="#9aa5b1"/>`;
      s += `<text x="${cx(i)}" y="${H - pb + 14}" text-anchor="middle" font-weight="500">${esc(cap(mkLabel(L, r.mk, true)))}</text>`;
    });
    s += `<polyline points="${R.map((r, i) => cx(i) + "," + y(r.vehicles)).join(" ")}" fill="none" stroke="#fe5a3f" stroke-width="2.2"/>`;
    R.forEach((r, i) => { s += `<circle cx="${cx(i)}" cy="${y(r.vehicles)}" r="3" fill="#fe5a3f"/><text x="${cx(i)}" y="${y(r.vehicles) - 7}" text-anchor="middle" font-weight="500">${r.vehicles}</text>`; });
    s += `<g transform="translate(${pl},${H - 8})"><rect width="10" height="8" y="-7" fill="#e3d6b3"/><text x="14">${esc(t.active)}</text><rect x="160" width="10" height="8" y="-7" fill="#9aa5b1"/><text x="174">${esc(t.drvChk)}</text><line x1="350" x2="372" y1="-3" y2="-3" stroke="#fe5a3f" stroke-width="2.2"/><text x="376">${esc(t.withChk)}</text></g>`;
    return s + "</svg>";
  }

  // ---------- HTML ----------
  function reportHtml(D, o) {
    const L = o.lang, t = T[L], M = D.M, F = D.F, P = D.P, cfg = D.cfg;
    const pct = (a, b) => (a > 0 && b != null ? ((b - a) / a) * 100 : null);
    const dtf = new Intl.DateTimeFormat(L === "en" ? "en-GB" : "es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
    const codeOf = new Map(); let ci = 0;
    const dname = id => { if (!id || id === "_unknown") return t.unknownDrv; if (!o.codes) return o.names(id); if (!codeOf.has(id)) codeOf.set(id, ci++); const i = codeOf.get(id); return t.code + " " + String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : ""); };
    const scell = (v, k, big) => { const c = (GI.GS_CLASS || {})[k] || {}; return v == null ? "–" : `<span class="sc${big ? " big" : ""}" style="background:${c.color};color:${c.text}">${nf(v, 1)}</span>`; };
    const chg = (a, b, goodDown) => { const c = pct(a, b); if (c == null) return `<small>${esc(P ? "" : t.prevNA)}</small>`; const tone = Math.abs(c) < 3 || goodDown == null ? "" : (c < 0) === goodDown ? "good" : "bad"; return `<small><em class="${tone}">${c < 0 ? "▼" : c > 0 ? "▲" : "="} ${nf(Math.abs(c), 0)}%</em> ${esc(t.vsPrev)}</small>`; };
    const kpi = (label, value, sub) => `<div class="k"><span>${esc(label)}</span><b>${value}</b>${sub || ""}</div>`;
    const weightsTxt = cfg.items.map(it => it.label + " " + nf(it.weight) + "%").join(" · ");
    const pages = [];
    const page = (title, sub, body) => pages.push({ title, sub, body });
    const focusL = cap(mkLabel(L, D.focus)), ytdL = cap(mkLabel(L, D.months[0], true)) + " – " + cap(mkLabel(L, D.focus, true)) + " " + D.focus.slice(0, 4);

    // 2. Resumen
    const rF = F.km > 0 ? (F.nT / F.km) * 1000 : null, rP = P && P.km > 0 ? (P.nT / P.km) * 1000 : null;
    const obs = [];
    if (P) { const c = pct(P.km, F.km); if (c != null) obs.push(t.obsKm(nf(Math.abs(c), 0), c)); const e = pct(P.nT, F.nT); if (e != null) obs.push(t.obsEv(nf(Math.abs(e), 0), e)); }
    if (rF != null) obs.push(t.obsRate(nf(rP, 2), nf(rF, 2)));
    if (P && P.score != null && F.score != null) obs.push(t.obsScore(nf(P.score, 1), nf(F.score, 1)));
    if (D.topUp) obs.push(t.obsTop(catName(L, D.topUp.k), nf(D.topUp.d, 0)));
    if (D.topLob) obs.push(t.obsLob(D.topLob[0], D.topLob[1]));
    obs.push(t.obsImp(D.imp.map(x => o.rules.get(x.rule) + " (" + x.n + ")")));
    const dist = F.dist.map((n, i) => { const k = ["bajo", "leve", "medio", "alto"][i], c = GI.GS_CLASS[k]; return `<span class="sc big" style="background:${c.color};color:${c.text}" title="${esc(t.clsName[k])}">${n}</span>`; }).join(" ");
    page(t.summary + " · " + focusL, (o.client ? t.preparedFor + " " + esc(o.client) + " · " : "") + t.fleet + " " + esc(o.database) + (D.cats ? " · " + t.catsIncluded + ": " + D.cats.map(k => esc(catName(L, k))).join(", ") : ""), `
<div class="ks">
${kpi(t.km, nf(F.km), chg(P && P.km, F.km))}
${kpi(t.hours, nf(F.dh) + " h", chg(P && P.dh, F.dh))}
${kpi(t.drivers, nf(F.drivers), `<small>${nf(F.veh)} ${L === "en" ? "vehicles" : "vehículos"} ${esc(t.withTrips)}</small>`)}
${kpi(t.fleetScore, scell(F.score, GI.gsClassOf(F.score, cfg.th), true), P && P.score != null && F.score != null ? `<small><em class="${F.score - P.score >= 0.3 ? "good" : F.score - P.score <= -0.3 ? "bad" : ""}">${F.score >= P.score ? "▲" : "▼"} ${nf(Math.abs(F.score - P.score), 1)} pts</em> ${esc(t.vsPrev)}</small>` : "")}
${kpi(t.telEv, nf(F.nT), chg(P && P.nT, F.nT, true))}
${kpi(t.rate1000, nf(rF, 2), chg(rP, rF, true))}
${kpi(t.vidEv, nf(F.nV), chg(P && P.nV, F.nV, true))}
${D.fat ? kpi(t.fatHigh, D.fat.shifts ? nf((D.fat.high / D.fat.shifts) * 100, 1) + "%" : "–", `<small>${nf(D.fat.high)} / ${nf(D.fat.shifts)} · ${esc(t.gfDet)}: <strong>${nf(D.fat.gf)}</strong></small>`) : ""}
</div>
<div class="two">
  <div><h3>${esc(t.obs)}</h3><ul class="obs">${obs.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
  <h3>${esc(t.scoreYear)}</h3>${svgScore(L, D)}</div>
  <div><h3>${esc(t.classDist)}</h3><p class="dist">${dist}</p><p class="mut">${["bajo", "leve", "medio", "alto"].map(k => esc(t.clsName[k])).join(" · ")} (≥ ${cfg.th.bajo} · ≥ ${cfg.th.leve} · ≥ ${cfg.th.medio} · &lt; ${cfg.th.medio})</p>
  <h3>${esc(t.comments)}</h3><div class="box">${o.comments ? esc(o.comments).replace(/\n/g, "<br>") : `<span class="mut">${esc(t.noComments)}</span>`}</div></div>
</div>`);

    // 3. Telemática en el año
    const tbl = (kind) => { const cats = kind === "vid" ? D.vidCats : D.telCats, ev = x => (kind === "vid" ? x.evV : x.evT);
      return `<table class="mt"><thead><tr><th></th>${M.map(x => `<th class="n">${esc(cap(mkLabel(L, x.mk, true)))}${x.partial ? "*" : ""}</th>`).join("")}<th class="n">${esc(t.total)}</th></tr></thead><tbody>
${cats.map((k, j) => `<tr><td><i style="background:${COLORS[j % COLORS.length]}"></i>${esc(catName(L, k))}</td>${M.map(x => `<td class="n">${nf(ev(x)[k] || 0)}</td>`).join("")}<td class="n"><b>${nf(GI.sum(M, x => ev(x)[k] || 0))}</b></td></tr>`).join("")}
<tr class="km"><td>${esc(t.km)}</td>${M.map(x => `<td class="n">${nf(x.km)}</td>`).join("")}<td class="n"><b>${nf(GI.sum(M, x => x.km))}</b></td></tr></tbody></table>`; };
    page(t.telTitle, ytdL, svgYear(L, D, "tel") + tbl("tel") + (M.some(x => x.partial) ? `<p class="mut">* ${esc(t.partial)}</p>` : ""));

    // 4. Puntaje de los conductores
    const top = [...F.rows].sort((a, b) => b.occ - a.occ || a.score - b.score).slice(0, 20);
    page(t.scoreTitle + " · " + focusL, t.top20, `
<div class="ks k4">
${kpi(t.avg, scell(F.score, GI.gsClassOf(F.score, cfg.th), true), `<small>${nf(F.rows.filter(r => r.score != null).length)} ${esc(t.drivers.toLowerCase())}</small>`)}
${kpi(t.fleetDist, nf(F.km) + " km")}
${kpi(t.fleetOcc, nf(GI.sum(F.rows, r => r.occ)))}
${kpi(t.classDist, `<span class="dist">${dist}</span>`)}
</div>
<p class="mut">${esc(t.weights)}: ${esc(weightsTxt)}</p>
<table class="st"><thead><tr><th>#</th><th>${esc(t.name)}</th><th>${esc(t.group)}</th><th class="n">${esc(t.dist)}</th><th class="n">${esc(t.totalScore)}</th><th>${esc(t.cls)}</th>${cfg.items.map(it => `<th class="n">${esc(it.label)}</th>`).join("")}<th class="n">${esc(t.occ)}</th></tr></thead><tbody>
${top.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(dname(r.id))}</td><td>${esc(r.group)}</td><td class="n">${nf(r.km, 1)}</td><td class="n">${scell(r.score, r.scoreCls)}</td><td>${esc(r.scoreCls ? t.clsName[r.scoreCls] : "–")}</td>${cfg.items.map(it => { const x = (r.scoreItems || {})[it.key]; return `<td class="n">${x ? scell(x.s, GI.gsClassOf(x.s, cfg.th)) : "–"}</td>`; }).join("")}<td class="n"><b>${nf(r.occ)}</b></td></tr>`).join("")}
</tbody></table>`);

    // 5. Eventos importantes
    const ruleName = id => (o.rules.get(id) || id);
    const chgTxt = (a, b) => { const c = pct(a, b); return c == null ? "" : (c > 0 ? "▲ " : c < 0 ? "▼ " : "= ") + nf(Math.abs(c), 0) + "% " + t.vsPrev; };
    const durTxt = h => { const s = Math.round((h || 0) * 3600); return s >= 60 ? Math.floor(s / 60) + " min " + (s % 60) + " s" : s + " s"; };
    const loc = e => { const p = o.locs.get(e.i); return p ? `<a href="https://www.google.com/maps?q=${p[0].toFixed(5)},${p[1].toFixed(5)}">${p[0].toFixed(4)}, ${p[1].toFixed(4)}</a>` : "–"; };
    const NR = 8;
    page(t.impTitle + " · " + focusL, t.impSub, D.imp.length ? D.imp.map((x, k) => {
      const c = x.prev == null ? "" : x.prev > 0 ? " · " + chgTxt(x.prev, x.n) : "";
      return `<div class="imp"><div class="ih"><b>${k + 1}. ${esc(ruleName(x.rule))}</b> <span class="mut">${esc(catName(L, x.cat))}</span> <span class="ic">${esc(t.impHead(nf(x.n), ""))}${c}</span>
  <span class="it">${esc(t.drvShare(x.nDrv, x.top.length ? Math.round((GI.sum(x.top.slice(0, 3), r => r.n) / x.n) * 100) : 0))}</span></div>
<table class="st"><thead><tr><th>#</th><th>${esc(t.name)}</th><th>${esc(t.group)}</th><th class="n">${esc(t.events)}</th><th class="n">${esc(t.kmMonth)}</th><th class="n">${esc(t.rate1000)}</th><th class="n">${esc(t.share)}</th></tr></thead><tbody>
${x.top.slice(0, NR).map((r, i) => `<tr><td>${i + 1}</td><td>${esc(dname(r.drv))}</td><td>${esc(o.lob(r.drv))}</td><td class="n"><b>${nf(r.n)}</b></td><td class="n">${nf(r.km)}</td><td class="n">${r.km > 0 ? nf((r.n / r.km) * 1000, 2) : "–"}</td><td class="n">${nf((r.n / x.n) * 100, 0)}%</td></tr>`).join("")}
</tbody></table>${x.unk ? `<p class="mut">${esc(t.unkEv(x.unk))}</p>` : ""}</div>`; }).join("") : `<p>${esc(t.noImp)}</p>`);

    // 6. Análisis por tipo
    const maps = [];
    D.an.forEach((a, ai) => {
      const kmY = GI.sum(M, x => x.km), pts = a.evs.map(e => o.locs.get(e.i)).filter(Boolean);
      maps.push({ id: "hm" + ai, pts });
      page(t.anTitle + " " + a.label, ytdL, `
<div class="ks k4">${kpi(t.ytdEvents, nf(a.n))}${kpi(t.ytdKm, nf(kmY))}${kpi(t.rate1000, nf(kmY > 0 ? (a.n / kmY) * 1000 : null, 2))}${kpi((L === "en" ? "Events in " : "Eventos en ") + mkLabel(L, D.focus), nf(a.byM[a.byM.length - 1]))}</div>
<div class="two an">
  <div><h3>${esc(t.byMonth)}</h3>${svgMonthBars(L, D.months, a.byM, "#0078d3")}
    <h3>${esc(t.byLob)} ${esc(t.inMonth)} ${esc(mkLabel(L, D.focus))}</h3>${a.byLob.length ? svgHBars(a.byLob.map(([l, n]) => [l || t.noLob, n]), "#25477b", 120) : "<p class='mut'>–</p>"}</div>
  <div><h3>${esc(t.heat)}</h3><div class="map" id="hm${ai}"></div><p class="mut">${esc(t.heatNote(pts.length))}</p>
    <h3>${esc(t.topDrv)} ${esc(t.inMonth)} ${esc(mkLabel(L, D.focus))}</h3>${a.byDrv.length ? svgHBars(a.byDrv.map(([d, n]) => [dname(d), n]), "#fe5a3f", 150) : "<p class='mut'>–</p>"}</div>
</div>`);
    });

    // 7. Cámaras
    if (D.vidCats.length) page(t.camTitle, ytdL, svgYear(L, D, "vid") + tbl("vid"));

    // 8. Checklist: evolución del año y cumplimiento
    const R = o.dvir;
    const pctCell = v => (v == null ? "–" : `<b class="${v >= 99.95 ? "good" : v < 90 ? "bad" : ""}">${nf(v, 0)}%</b>`);
    page(t.dvirTitle, ytdL, R ? `${svgDvir(L, D, R)}
<table class="mt"><thead><tr><th></th>${R.map(r => `<th class="n">${esc(cap(mkLabel(L, r.mk, true)))}</th>`).join("")}</tr></thead><tbody>
<tr><td>${esc(t.active)}</td>${R.map(r => `<td class="n">${r.active}</td>`).join("")}</tr>
<tr><td>${esc(t.withChk)}</td>${R.map(r => `<td class="n">${r.vehicles}</td>`).join("")}</tr>
<tr class="km"><td>${esc(t.c1)}</td>${R.map(r => `<td class="n">${pctCell(r.vehPct)}</td>`).join("")}</tr>
<tr><td>${esc(t.chkTotal)}</td>${R.map(r => `<td class="n">${r.total}</td>`).join("")}</tr>
<tr><td>${esc(t.drvChk)}</td>${R.map(r => `<td class="n">${r.drivers}</td>`).join("")}</tr>
<tr><td>${esc(t.pairs)}</td>${R.map(r => `<td class="n">${r.pairs}</td>`).join("")}</tr>
<tr><td>${esc(t.pairsOk)}</td>${R.map(r => `<td class="n">${r.pairsOk}</td>`).join("")}</tr>
<tr class="km"><td>${esc(t.c2)}</td>${R.map(r => `<td class="n">${pctCell(r.pairPct)}</td>`).join("")}</tr></tbody></table>
<p class="mut">${esc(t.dvirNote)}</p>` : `<p>${esc(t.noDvir)}</p>`);
    if (R) {
      const r = R[R.length - 1], NV = 26, NP = 26;
      page(t.dvirMiss + " · " + focusL, t.dvirMissSub, `<div class="two">
<div><h3>${esc(t.c1)}: ${pctCell(r.vehPct)} <span class="mut">(${r.vehicles} ${esc(t.of)} ${r.active})</span></h3>
${r.noVeh.length ? `<h3>${esc(t.noVehT)} (${r.noVeh.length})</h3><table class="st"><thead><tr><th>${esc(t.vehicle)}</th><th class="n">${esc(t.kmMonth)}</th></tr></thead><tbody>
${r.noVeh.slice(0, NV).map(x => `<tr><td>${esc(o.devName(x.id))}</td><td class="n">${x.km > 0 ? nf(x.km) : `<span class="mut">${esc(t.noTrips)}</span>`}</td></tr>`).join("")}</tbody></table>${r.noVeh.length > NV ? `<p class="mut">${esc(t.more(r.noVeh.length - NV))}</p>` : ""}` : `<p class="good">${esc(t.allVeh)}</p>`}</div>
<div><h3>${esc(t.c2)}: ${pctCell(r.pairPct)} <span class="mut">(${r.pairsOk} ${esc(t.of)} ${r.pairs})</span></h3>
${r.noPair.length ? `<h3>${esc(t.noPairT)} (${r.noPair.length})</h3><table class="st"><thead><tr><th>${esc(t.name)}</th><th>${esc(t.group)}</th><th>${esc(t.vehicle)}</th><th class="n">${esc(t.kmMonth)}</th><th class="n">${esc(t.daysUsed)}</th></tr></thead><tbody>
${r.noPair.slice(0, NP).map(x => `<tr><td>${esc(dname(x.drv))}</td><td>${esc(o.lob(x.drv))}</td><td>${esc(o.devName(x.dev))}</td><td class="n">${nf(x.km)}</td><td class="n">${x.days}</td></tr>`).join("")}</tbody></table>${r.noPair.length > NP ? `<p class="mut">${esc(t.more(r.noPair.length - NP))}</p>` : ""}` : `<p class="good">${esc(t.allPairs)}</p>`}</div>
</div>`);
    }

    // 9. Comentarios y metodología
    page(t.closing, focusL, `<h3>${esc(t.comments)}</h3><div class="box">${o.comments ? esc(o.comments).replace(/\n/g, "<br>") : `<span class="mut">${esc(t.noComments)}</span>`}</div>
<h3>${esc(t.method)}</h3><div class="box m">${esc(t.methodTxt(weightsTxt))}</div>`);

    const total = pages.length + 1;
    const head = (title, sub) => `<div class="hd"><div><div class="t">${esc(title)}</div><div class="s">${sub}</div></div><div class="mo">${esc(focusL)}</div></div>`;
    const foot = n => `<div class="ft"><span>${esc(t.source)}</span><span>${esc(t.page)} ${n} ${esc(t.of)} ${total}</span></div>`;
    const V = o.vendor;
    return `<!doctype html><html lang="${L}"><head><meta charset="utf-8"><title>${esc(t.title)} · ${esc(focusL)}</title>
<link rel="stylesheet" href="${V}leaflet.css">
<style>
@page { size: A4 landscape; margin: 0; }
@font-face { font-family: Roboto; font-weight: 400; src: url("${V}fonts/roboto-latin-400-normal.woff2") format("woff2"); }
@font-face { font-family: Roboto; font-weight: 500; src: url("${V}fonts/roboto-latin-500-normal.woff2") format("woff2"); }
@font-face { font-family: Roboto; font-weight: 700; src: url("${V}fonts/roboto-latin-700-normal.woff2") format("woff2"); }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; background: #8a96a3; font-family: Roboto, Arial, sans-serif; color: #3c5164; font-size: 11px; }
.page { width: 297mm; height: 210mm; padding: 11mm 13mm 12mm; background: #fff; margin: 8mm auto; position: relative; overflow: hidden; page-break-after: always; }
.page:last-of-type { page-break-after: auto; }
.hd { display: flex; justify-content: space-between; align-items: center; background: #25477b; color: #fff; margin: -11mm -13mm 10px; padding: 9px 13mm; }
.hd .t { font-size: 18px; font-weight: 700; } .hd .s { font-size: 11px; opacity: .9; margin-top: 2px; } .hd .mo { background: #f9ba00; color: #25477b; font-weight: 700; padding: 6px 14px; border-radius: 4px; font-size: 13px; text-transform: uppercase; }
h3 { font-size: 12.5px; color: #0078d3; font-weight: 500; margin: 10px 0 5px; }
.ks { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin-bottom: 6px; } .k4 { grid-template-columns: repeat(4, 1fr); }
.k { border: 1px solid #d1d6dd; border-radius: 6px; padding: 7px 10px; display: flex; flex-direction: column; gap: 2px; }
.k span { font-size: 9.5px; color: #5b6d80; } .k b { font-size: 19px; color: #25477b; } .k strong { font-size: 11px; color: #25477b; } .k small { font-size: 9.5px; } .k em { font-style: normal; font-weight: 500; }
.good { color: #1d6b1d; } .bad { color: #a3301b; } .mut { color: #7d8b99; font-size: 9.5px; margin: 3px 0; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; } .two.an { grid-template-columns: 1fr 1fr; }
.obs { margin: 0; padding-left: 16px; font-size: 11.5px; line-height: 1.6; }
.box { background: #f3f5f8; border-left: 4px solid #f9ba00; padding: 8px 12px; border-radius: 4px; font-size: 11px; line-height: 1.5; min-height: 40px; } .box.m { font-size: 10px; }
.sc { display: inline-block; min-width: 38px; padding: 1px 5px; border-radius: 3px; text-align: right; font-weight: 500; } .sc.big { min-width: 34px; text-align: center; font-size: 15px; padding: 3px 6px; }
.dist { margin: 4px 0; display: inline-flex; gap: 5px; }
table { width: 100%; border-collapse: collapse; } th { text-align: left; font-weight: 500; color: #5b6d80; font-size: 9px; padding: 4px 5px; border-bottom: 1px solid #b3bcc7; }
td { padding: 3px 5px; border-bottom: 1px solid #edf0f3; font-size: 9.8px; } .n { text-align: right; white-space: nowrap; }
.st td { padding: 2.6px 5px; } .st .sc { min-width: 34px; font-size: 9.5px; }
.mt { margin-top: 4px; } .mt td i { display: inline-block; width: 9px; height: 9px; margin-right: 5px; vertical-align: -1px; } .mt tr.km td { border-top: 1px solid #b3bcc7; font-weight: 500; }
a { color: #0078d3; text-decoration: none; }
.imp { margin-bottom: 8px; } .imp .ih { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; margin: 6px 0 2px; font-size: 11.5px; color: #25477b; } .imp .ic { font-weight: 500; } .imp .it { font-size: 9.8px; color: #5b6d80; }
.map { height: 74mm; border: 1px solid #d1d6dd; border-radius: 4px; }
.cover { display: flex; flex-direction: column; justify-content: center; height: 100%; padding-left: 10mm; border-left: 10px solid #f9ba00; }
.cover .y { font-size: 64px; font-weight: 700; color: #25477b; line-height: 1; } .cover .m { font-size: 30px; color: #0078d3; margin: 8px 0 22px; text-transform: uppercase; letter-spacing: 1px; }
.cover .t { font-size: 26px; font-weight: 700; color: #25477b; } .cover p { font-size: 13px; margin: 6px 0; }
.ft { position: absolute; bottom: 6mm; left: 13mm; right: 13mm; font-size: 8.5px; color: #8a97a6; display: flex; justify-content: space-between; border-top: 1px solid #e4e8ee; padding-top: 3px; }
.np { text-align: center; padding: 10px; font-size: 12px; color: #fff; } .np button { font: inherit; padding: 6px 14px; margin-left: 8px; }
@media print { body { background: #fff; } .page { margin: 0; } .np { display: none; } }
</style></head><body>
<div class="np">${esc(t.print)} <button onclick="window.print()">${esc(t.printBtn)}</button></div>
<div class="page"><div class="cover">
<div class="y">${D.focus.slice(0, 4)}</div><div class="m">${esc(mkLabel(L, D.focus).replace(/ \d{4}$/, ""))}</div>
<div class="t">${esc(t.title)}</div><p>${esc(t.monthly)} · ${esc(t.ytd)}: ${esc(ytdL)}</p>
${o.client ? `<p>${esc(t.preparedFor)} <b>${esc(o.client)}</b></p>` : ""}<p>${esc(t.fleet)}: ${esc(o.database)}</p>
<p class="mut">${esc(t.generated)} ${esc(new Date().toLocaleDateString(L === "en" ? "en-GB" : "es-AR"))} · ${esc(t.by)}</p>
</div>${foot(1)}</div>
${pages.map((p, i) => `<div class="page">${head(p.title, p.sub)}${p.body}${foot(i + 2)}</div>`).join("\n")}
<script src="${V}leaflet.js"></script><script src="${V}leaflet-heat.js"></script>
<script>
(function () {
  var maps = ${JSON.stringify(maps.map(m => ({ id: m.id, pts: m.pts.map(p => [GI.round(p[0], 5), GI.round(p[1], 5)]) })))};
  function draw() {
    if (!window.L) return;
    maps.forEach(function (m) {
      var el = document.getElementById(m.id); if (!el) return;
      var map = L.map(el, { zoomControl: false, attributionControl: true, preferCanvas: true, fadeAnimation: false, zoomAnimation: false });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: "© OpenStreetMap" }).addTo(map);
      if (!m.pts.length) { map.setView([-38.95, -68.06], 8); return; }
      map.fitBounds(L.latLngBounds(m.pts), { padding: [16, 16], maxZoom: 13 });
      if (L.heatLayer) L.heatLayer(m.pts, { radius: 14, blur: 16, maxZoom: 12, minOpacity: 0.35 }).addTo(map);
    });
  }
  if (document.readyState === "complete") draw(); else window.addEventListener("load", draw);
})();
</script>
</body></html>`;
  }

  // ---------- Checklist DVIR por mes (solo lectura) ----------
  // Checklist (DVIR), solo lectura. Controles:
  //  1. cada vehículo activo en el mes tiene al menos un checklist;
  //  2. cada conductor que usó un vehículo en el mes le hizo al menos un checklist a ese vehículo.
  async function loadDvir(api, months, ids, activeRange, A, driverOk) {
    const from = mkStart(months[0]).toISOString(), to = new Date(mkEnd(months[months.length - 1]).getTime() + DAY).toISOString();
    const list = (await api.call("Get", { typeName: "DVIRLog", search: { fromDate: from, toDate: to }, resultsLimit: 50000 })) || [];
    const okDrv = d => d && d !== "UnknownDriverId" && d !== "NoDriverId";
    return months.map(mk => {
      const l = list.filter(x => GI.dayKey(new Date(x.dateTime)).startsWith(mk) && ids.has(GI.idOf(x.device)));
      const a = mkStart(mk).getTime(), b = mkEnd(mk).getTime() + DAY;
      const active = [...ids].filter(id => { const r = activeRange.get(id); return r ? r[0] < b && r[1] >= a : true; });
      const chkVeh = new Set(l.map(x => GI.idOf(x.device)));
      const chkPair = new Set(l.filter(x => okDrv(GI.idOf(x.driver))).map(x => GI.idOf(x.driver) + "|" + GI.idOf(x.device)));
      const use = new Map(), kmVeh = new Map();
      for (const [drv, cells] of A.drvCells) {
        for (const [ck, c] of cells) {
          const k = ck.indexOf("|"), dev = ck.slice(0, k), dk = ck.slice(k + 1);
          if (!dk.startsWith(mk) || !ids.has(dev) || !(c.km > 0)) continue;
          kmVeh.set(dev, (kmVeh.get(dev) || 0) + c.km);
          if (drv === "_unknown" || (driverOk && !driverOk(drv))) continue;
          const key = drv + "|" + dev, u = use.get(key) || { drv, dev, km: 0, days: new Set() };
          u.km += c.km; u.days.add(dk); use.set(key, u);
        }
      }
      const pairs = [...use.values()], covered = pairs.filter(u => chkPair.has(u.drv + "|" + u.dev));
      const withChk = active.filter(id => chkVeh.has(id)).length;
      return { mk, active: active.length, vehicles: withChk, total: l.length, drivers: new Set(l.map(x => GI.idOf(x.driver)).filter(okDrv)).size,
        vehPct: active.length ? (withChk / active.length) * 100 : null, pairs: pairs.length, pairsOk: covered.length, pairPct: pairs.length ? (covered.length / pairs.length) * 100 : null,
        noVeh: active.filter(id => !chkVeh.has(id)).map(id => ({ id, km: kmVeh.get(id) || 0 })).sort((x, y) => y.km - x.km),
        noPair: pairs.filter(u => !chkPair.has(u.drv + "|" + u.dev)).map(u => ({ ...u, days: u.days.size })).sort((x, y) => y.km - x.km) };
    });
  }

  // ---------- botón y opciones ----------
  function monthOptions() { const out = [], now = mkOf(Date.now()); for (let i = 0; i < 13; i++) out.push(mkAdd(now, -i)); return out; }
  function defaultFocus(view) {
    const ks = view.model.dayKeys;
    const mk = ks.length ? ks[ks.length - 1].slice(0, 7) : mkOf(Date.now());
    return mk === mkOf(Date.now()) ? mkAdd(mk, -1) : mk;
  }

  function SafetyReportButton({ view, cats }) {
    const [open, setOpen] = useState(false);
    if (view.driverMode) return null;
    return html`<button className="btn" onClick=${() => setOpen(true)} title="Informe mensual de seguridad (PDF): resumen del mes, puntaje de los conductores, eventos importantes y acumulado del año">Informe de seguridad (PDF)</button>
      ${open ? html`<${ReportDialog} view=${view} cats=${cats} onClose=${() => setOpen(false)} />` : null}`;
  }

  function ReportDialog({ view, cats, onClose }) {
    const [focus, setFocus] = useState(defaultFocus(view));
    const [lang, setLang] = useState("es");
    const [codes, setCodes] = useState(false);
    const db = ctx().database || "";
    const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ""; localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } return ""; };
    const [client, setClient] = useState(() => store("gi.report.client"));
    const [comments, setComments] = useState(() => store("gi.report.comments|" + db + "|" + defaultFocus(view)));
    const cfg = GI._gsCfg || GI.gscoreConfig(view.settings, view.model.cat.rules);
    const countItems = cfg.items.filter(it => it.method === "count" && (it.rules || []).length);
    const [an, setAn] = useState(() => { const s = store("gi.report.analysis"); const ok = s ? s.split(",").filter(k => cfg.items.some(i => i.key === k)) : []; return ok.length ? ok : [...countItems].sort((a, b) => b.weight - a.weight).slice(0, 2).map(i => i.key); });
    const [busy, setBusy] = useState(null), [step, setStep] = useState(""), [err, setErr] = useState(null);
    const L = lang;
    const changeFocus = mk => { setFocus(mk); setComments(store("gi.report.comments|" + db + "|" + mk)); };
    async function go() {
      setErr(null);
      const w = window.open("", "_blank");
      if (!w) { setErr("El navegador bloqueó la ventana del informe: permití las ventanas emergentes para este sitio."); return; }
      w.document.write("<p style='font:14px sans-serif;padding:20px'>" + (L === "en" ? "Preparing the report…" : "Preparando el informe…") + "</p>");
      store("gi.report.client", client); store("gi.report.comments|" + db + "|" + focus, comments); store("gi.report.analysis", an.join(","));
      try {
        const c = ctx();
        if (!c.api) throw new Error("sin conexión con MyGeotab");
        const fromKey = focus.slice(0, 4) + "-01-01", toKey = [GI.dayKey(mkEnd(focus)), GI.dayKey(Date.now() - DAY)].sort()[0];
        const ruleIds = [...new Set([...GI.loadRuleIds(view.settings.rule_mapping), ...(GI.scoreRuleIds ? GI.scoreRuleIds(view.settings, view.model.cat.rules) : [])])];
        // Vehículos y conductores activos en algún momento del año (incluye los archivados después)
        setStep("Vehículos y conductores del año"); setBusy(0);
        const endISO = new Date(mkEnd(focus).getTime() + DAY).toISOString(), fromISO = new Date(fromKey + "T00:00:00").toISOString();
        const cat0 = view.model.cat;
        let devsYear = [];
        try { devsYear = (await c.api.call("Get", { typeName: "Device", search: { fromDate: fromISO, toDate: endISO }, resultsLimit: 5000, propertySelector: { fields: ["id", "name", "serialNumber", "groups", "activeFrom", "activeTo"] } })) || []; } catch (e) { console.warn("[Geotab Insights] dispositivos del año", e); }
        let usersYear = [];
        try { usersYear = (await c.api.call("Get", { typeName: "User", search: { isDriver: true, fromDate: fromISO, toDate: endISO }, resultsLimit: 5000, propertySelector: { fields: ["id", "name", "firstName", "lastName", "driverGroups"] } })) || []; } catch (e) { console.warn("[Geotab Insights] conductores del año", e); }
        const curDev = new Set(cat0.devices.map(d => d.id)), curDrv = new Set((cat0.drivers || []).map(u => u.id));
        const cat2 = { ...cat0,
          devices: [...cat0.devices, ...devsYear.filter(d => !curDev.has(d.id)).map(d => ({ id: d.id, name: d.name || d.id, serial: d.serialNumber || "", groups: (d.groups || []).map(GI.idOf), archived: true }))],
          drivers: [...(cat0.drivers || []), ...usersYear.filter(u => !curDrv.has(u.id)).map(u => ({ id: u.id, name: [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.name || u.id, login: u.name || "", groups: (u.driverGroups || []).map(GI.idOf).filter(Boolean) }))] };
        const activeRange = new Map(devsYear.map(d => [d.id, [Date.parse(d.activeFrom) || 0, Date.parse(d.activeTo) || 8e15]]));
        setStep("Descargando los meses del año (lo ya descargado sale de la caché)"); setBusy(0);
        const raw = await GI.loadPeriod(c.api, c.database, fromKey, toKey, ruleIds, v => setBusy(v * 0.7), view.settings.scope_group_ids, { withFuel: false });
        raw.ruleIds = new Set(ruleIds); raw.complete = true;
        setStep("Calculando"); setBusy(0.72);
        const rules = view.model.cat.rules;
        const S = view.settings;
        const models = {
          all: GI.buildModel(raw, cat2, S),
          tel: GI.buildModel(raw, cat2, { ...S, _src: "tel", rule_mapping: GI.mappingForSource(S, rules, "tel") }),
          vid: GI.buildModel(raw, cat2, { ...S, _src: "vid", rule_mapping: GI.mappingForSource(S, rules, "vid") }),
        };
        // mismos filtros de grupos, tipo y servicio que el add-in, ahora con los vehículos archivados
        const idsR = view.devFilter ? GI.filterDevices(models.all, view.devFilter) : new Set([...view.ids, ...cat2.devices.filter(d => d.archived).map(d => d.id)]);
        const riskKeys = (GI.CATEGORIES || []).filter(x => x.kind === "riesgo").map(x => x.key);
        const sel = cats && cats.length && riskKeys.some(k => !cats.includes(k) && view.series.some(s => (s.evByCat[k] || 0) > 0)) ? new Set(cats) : null;
        const D = computeData(models, idsR, view.driverOk, focus, sel, an);
        // Ubicación de los eventos importantes y de los del mapa de calor (hasta 600 por análisis)
        setStep("Ubicando los eventos en el mapa"); setBusy(0.75);
        const want = D.an.flatMap(a => a.evs.slice(0, 600));
        const locs = want.length ? await GI.loadEventLocations(c.api, want, p => setBusy(0.75 + p * 0.2)) : new Map();
        // Checklist (DVIR)
        setStep("Checklist (DVIR)"); setBusy(0.96);
        let dvir = null;
        try { dvir = await loadDvir(c.api, D.months, idsR, activeRange, models.all, view.driverOk); } catch (e) { console.warn("[Geotab Insights] DVIR", e); dvir = null; }
        const A = models.all;
        const htmlTxt = reportHtml(D, {
          lang: L, codes, client: client.trim(), comments: comments.trim(), database: c.database || "", locs, dvir,
          names: id => A.driverName.get(id) || id, lob: id => ((GI.lobIndex(A).get(id) || {}).group || ""), devName: id => (A.devById.get(id) || {}).name || id,
          rules: new Map((rules || []).map(r => [r.id, r.name])), vendor: (GI.STATIC_BASE || (location.origin + "/static/")) + "vendor/",
        });
        w.document.open(); w.document.write(htmlTxt); w.document.close();
        setTimeout(() => { try { w.focus(); } catch (e) { /* nada */ } }, 300);
        setBusy(null); onClose();
      } catch (e) {
        console.error("[Geotab Insights] informe", e);
        setBusy(null);
        try { w.close(); } catch (x) { /* ya cerrada */ }
        setErr("No se pudo armar el informe: " + ((e && e.message) || e));
      }
    }
    const toggle = k => setAn(a => (a.includes(k) ? a.filter(x => x !== k) : [...a, k]));
    return html`<${GI.Modal} title="Informe mensual de seguridad" onClose=${onClose}>
      <p className="small muted">Resumen del mes elegido, puntaje de los conductores, eventos importantes y el acumulado del año (enero al mes elegido): telemática, cámaras, análisis por tipo de evento con mapa de calor y checklist. Se abre en otra ventana lista para "Guardar como PDF" en horizontal.</p>
      <div className="form two-col">
        <label>Mes<select value=${focus} onChange=${e => changeFocus(e.target.value)}>${monthOptions().map(mk => html`<option key=${mk} value=${mk}>${mkLabel("es", mk)}</option>`)}</select></label>
        <label>Idioma<select value=${lang} onChange=${e => setLang(e.target.value)}><option value="es">Español</option><option value="en">English</option></select></label>
        <label>Preparado para (opcional)<input value=${client} placeholder="Ej.: nombre de la operadora" onInput=${e => setClient(e.target.value)} /></label>
        <label className="inline" style=${{ alignSelf: "end" }}><input type="checkbox" checked=${codes} onChange=${e => setCodes(e.target.checked)} /> Conductores con código en lugar del nombre</label>
      </div>
      <div className="field"><span>Análisis por tipo de evento (una página cada uno, con mapa de calor)</span>
        <div className="chips">${cfg.items.filter(it => (it.rules || []).length).map(it => html`<label key=${it.key} className="inline"><input type="checkbox" checked=${an.includes(it.key)} onChange=${() => toggle(it.key)} /> ${it.label}</label>`)}</div></div>
      <label className="field"><span>Comentarios del mes (se guardan para este mes en este navegador)</span>
        <textarea rows="4" value=${comments} placeholder="Ej.: Los eventos bajaron respecto del mes anterior. Las desviaciones de checklist se resolvieron." onInput=${e => setComments(e.target.value)}></textarea></label>
      <p className="small muted">Año: enero a ${mkLabel("es", focus)}. Infracciones: ${cats && cats.length ? cats.map(k => GI.catLabel(k)).join(", ") : "todas"} (las elegidas en "Evolución de las infracciones").</p>
      ${busy != null ? html`<${GI.Progress} value=${busy} label=${step} />` : null}
      ${err ? html`<${GI.Info} tone="error">${err}<//>` : null}
      <div className="modal-actions"><button className="btn" onClick=${onClose}>Cancelar</button><button className="btn primary" disabled=${busy != null} onClick=${go}>Generar informe</button></div>
    <//>`;
  }

  Object.assign(GI, { SafetyReportButton, _safetyReport: { computeData, reportHtml } });
})(window.GI);
