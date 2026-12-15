// Puntaje de seguridad estilo Geotab (0 = peor, 100 = mejor). Exclusivo de Shell.
// Replica la plantilla "Gestión de riesgos" de Geotab (Monthly - Gestion Vehicular):
//   - por cantidad (aceleración, frenada, giro, speed coaching):
//       puntaje = max(100 − eventos × 1.609,34 / km, 0)   (1 punto por evento cada 1.000 millas)
//   - por % de distancia (exceso de velocidad):
//       % = 100 × km recorridos en exceso / km; puntaje = 100 − % × factor (6 → 20 según el %; 0 desde 5 %)
//   - cinturón: 70 % por % de distancia sin cinturón + 30 % por cantidad
//   - total: suma ponderada (pesos editables en Configuración, se normalizan a 100 %)
//   - clasificación por umbrales (Shell: Bajo ≥ 95, Leve ≥ 85, Medio ≥ 60, Alto < 60)
(function (GI) {
  "use strict";
  const MILE = 1609.34;

  // Ítems por defecto (los del informe de Shell). match: nombre exacto de la regla en MyGeotab;
  // cats: categorías del add-in para tomar las reglas si la base no tiene esa regla.
  const GS_DEFAULT = [
    { key: "accel", label: "Aceleración brusca", method: "count", weight: 25, match: /^hard acceleration$/i, cats: ["aceleracion_brusca"] },
    { key: "brake", label: "Frenada brusca", method: "count", weight: 35, match: /^harsh braking with speed$/i, cats: ["frenado_brusco"] },
    { key: "corner", label: "Giro brusco", method: "count", weight: 15, match: /^harsh cornering speed change$/i, cats: ["giro_brusco"] },
    { key: "belt", label: "Cinturón", method: "belt", weight: 3, match: /^seat ?belt$/i, cats: ["cinturon"] },
    { key: "speed", label: "Exceso de velocidad", method: "dist", weight: 5, match: /^speed$/i, cats: ["velocidad"] },
    { key: "coach", label: "Speed coaching", method: "count", weight: 17, match: /^speed coaching$/i, cats: [] },
  ];
  const GS_TH_DEFAULT = { bajo: 95, leve: 85, medio: 60 };
  const GS_METHODS = { count: "Por cantidad (cada 1.000 millas)", dist: "Por % de distancia", belt: "Cinturón (70 % distancia + 30 % cantidad)" };
  const GS_CLASS = {
    bajo: { label: "Riesgo bajo", color: "#d8ecc6", text: "#2f5d12" },
    leve: { label: "Riesgo leve", color: "#fbefb3", text: "#6b5200" },
    medio: { label: "Riesgo medio", color: "#fbd2b8", text: "#7a3410" },
    alto: { label: "Riesgo alto", color: "#f6b8b8", text: "#7a1414" },
  };

  // Reglas por defecto de un ítem: la regla con ese nombre; si no hay, las reglas de riesgo de sus categorías.
  function defaultItems(settings, rules) {
    const map = (settings && settings.rule_mapping) || {};
    return GS_DEFAULT.map(d => {
      const exact = (rules || []).filter(r => d.match.test((r.name || "").trim())).map(r => r.id);
      const byCat = Object.keys(map).filter(id => d.cats.includes(map[id]));
      return { key: d.key, label: d.label, method: d.method, weight: d.weight, rules: exact.length ? exact : byCat };
    }).filter(it => it.rules.length || it.key === "coach");
  }

  // Configuración vigente: la guardada (settings.gscore) o la de defecto.
  function gscoreConfig(settings, rules) {
    const g = (settings && settings.gscore) || {};
    const items = Array.isArray(g.items) && g.items.length ? g.items : defaultItems(settings, rules);
    const th = Object.assign({}, GS_TH_DEFAULT, g.thresholds || {});
    const wsum = items.reduce((a, it) => a + (+it.weight || 0), 0);
    return { items, th, wsum, custom: !!(g.items && g.items.length) };
  }

  const countScore = (n, km) => Math.max(100 - (n * MILE) / km, 0);
  // Escala de la plantilla de Geotab para un porcentaje de la distancia (0–5 %).
  function distScore(pct) {
    if (!(pct > 0)) return 100;
    if (pct > 5) return 0;
    const bands = [[0.3, 6], [0.7, 7], [1, 8], [1.3, 9], [1.7, 10], [2, 11], [2.3, 12], [2.7, 13], [3, 14], [3.3, 15], [3.7, 16], [4, 17], [4.3, 18], [4.7, 19]];
    const f = (bands.find(b => pct < b[0]) || [0, 20])[1];
    return Math.max(100 - pct * f, 0);
  }
  function classOf(score, th) {
    if (score == null) return null;
    return score >= th.bajo ? "bajo" : score >= th.leve ? "leve" : score >= th.medio ? "medio" : "alto";
  }

  // Puntaje de una celda agregada (conductor o vehículo en un período): km, er (eventos por regla), ex (km en excepción por regla).
  function gscoreOf(c, cfg) {
    if (!c || !(c.km > 0) || !cfg || !cfg.items.length) return { score: null, cls: null, items: {}, occ: 0 };
    const items = {};
    let tot = 0, wsum = 0, occ = 0;
    for (const it of cfg.items) {
      let n = 0, d = 0;
      for (const r of it.rules || []) { n += (c.er && c.er[r]) || 0; d += (c.ex && c.ex[r]) || 0; }
      const pct = (100 * d) / c.km;
      const s = it.method === "dist" ? distScore(pct) : it.method === "belt" ? 0.7 * distScore(pct) + 0.3 * countScore(n, c.km) : countScore(n, c.km);
      items[it.key] = { n, km: d, pct, s };
      occ += n;
      const w = +it.weight || 0;
      if (w > 0) { tot += w * s; wsum += w; }
    }
    const score = wsum > 0 ? tot / wsum : null;
    return { score, cls: classOf(score, cfg.th), items, occ };
  }

  // Línea de negocio de un conductor: su grupo de conductor más profundo dentro de la raíz
  // (por defecto "Grupos de trabajo"); la línea es el prefijo del nombre ("PO - Sosa" → "PO").
  function lobRoot(model) {
    const g = (model.settings.gscore || {}).lob_root;
    if (g) return g;
    const hit = (model.cat.groups || []).find(x => /^grupos de trabajo$/i.test((x.name || "").trim()));
    return hit ? hit.id : null;
  }
  function lobIndex(model) {
    if (model._lob) return model._lob;
    const root = lobRoot(model), out = new Map();
    if (root) {
      const under = model.gr.expand([root]);
      const byId = new Map((model.cat.groups || []).map(g => [g.id, g]));
      // profundidad de cada grupo bajo la raíz (recorriendo los hijos)
      const dep = new Map([[root, 0]]), q = [root];
      while (q.length) { const id = q.shift(), g = byId.get(id); for (const ch of (g && g.children) || []) { const cid = typeof ch === "string" ? ch : ch && ch.id; if (cid && !dep.has(cid)) { dep.set(cid, dep.get(id) + 1); q.push(cid); } } }
      const depth = id => dep.get(id) || 0;
      for (const u of model.cat.drivers || []) {
        const gs = (u.groups || []).filter(id => under.has(id) && id !== root).sort((a, b) => depth(b) - depth(a));
        if (!gs.length) continue;
        const name = ((byId.get(gs[0]) || {}).name || "").trim();
        out.set(u.id, { group: name, lob: name.split(/\s+-\s+/)[0].trim() || name });
      }
    }
    model._lob = out;
    return out;
  }

  // Reglas que usa el puntaje: se descargan aunque no tengan categoría asignada.
  function scoreRuleIds(settings, rules) {
    return [...new Set(gscoreConfig(settings, rules).items.flatMap(it => it.rules || []))];
  }

  Object.assign(GI, { scoreRuleIds, GS_DEFAULT, GS_TH_DEFAULT, GS_METHODS, GS_CLASS, gscoreConfig, gscoreOf, gsDistScore: distScore, gsClassOf: classOf, lobIndex, lobRoot });
})(window.GI);
