// archivo: p2_clustering.js, carpeta interfaz.
// qué hace: dibuja la pestaña de clustering con k-means. cada punto es una quincena (una semilla vivida por un
// agente). con el número de grupos k elegido muestra la silueta, la inercia, el ari contra los agentes, el
// mapa de quincenas en 2d (pca), el codo, la silueta por k y una tarjeta por grupo con su perfil.
// k-means se ejecutó en el notebook para k = 2 a 8; aquí solo se elige cuál mostrar.
// se relaciona con: p2_comun.js y la tabla de p2_comparacion.js.
// generado con ia (claude code); revisar el equipo.
"use strict";

// cómo se muestra cada variable del perfil de un grupo.
const VARIABLES_GRUPO = {
  ritmo_gasto: { nombre: "ritmo de gasto", formato: v => num(v, 2) + "×" },
  pico_gasto: { nombre: "día más caro", formato: v => num(v, 1) + "×" },
  dias_alcanzo: { nombre: "días que alcanzó", formato: v => num(v, 1) },
  saldo_final_pct: { nombre: "le sobró", formato: v => Math.round(100 * v) + "%" },
  bienestar_dia: { nombre: "bienestar / día", formato: v => num(v, 1) },
};

const Clustering = {
  iniciar() {
    const c = MODELO.clustering, ks = Object.keys(c.kmeans).map(Number);
    $("ctlKm").min = Math.min(...ks); $("ctlKm").max = Math.max(...ks); $("ctlKm").value = ESTADO.km = c.k_elegido;
    deslizador("ctlKm", v => v, v => { ESTADO.km = v; this.pintar(); });
    segmentos("segColor", v => { ESTADO.colorPor = v; this.pintarMapa(); });
    $("kQuincenas").textContent = c.quincenas.toLocaleString("es-PE");
  },

  pintar() { this.pintarIndicadores(); this.pintarMapa(); this.pintarCodo(); this.pintarGrupos(); },

  actual() { return MODELO.clustering.kmeans[ESTADO.km]; },

  // nombre del grupo: el que le pusimos en el notebook si es el k elegido, si no "grupo n".
  nombreGrupo(g) {
    const c = MODELO.clustering;
    return ESTADO.km === c.k_elegido && c.nombres[g] ? c.nombres[g] : `Grupo ${g}`;
  },

  pintarIndicadores() {
    const k = this.actual(), mejor = MODELO.clustering.k_elegido;
    $("kSilueta").textContent = num(k.silueta, 3);
    $("kSiluetaTxt").textContent = ESTADO.km === mejor ? "la más alta: K elegido" : "qué tan separados están";
    $("kInercia").textContent = Math.round(k.inercia).toLocaleString("es-PE");
    $("kAri").textContent = num(k.ari_agentes, 3);
  },

  // mapa en 2d: un color por grupo o por agente. pca solo sirve para dibujar; k-means usó las 5 variables.
  pintarMapa() {
    const c = MODELO.clustering, et = this.actual().etiquetas, P = c.pca.puntos;
    const conjuntos = ESTADO.colorPor === "agente"
      ? AGENTES_P2.map(a => ({ label: NOMBRE_AGENTE[a], color: COLOR_AGENTE[a], filtro: i => c.pca.agentes[i] === a }))
      : [...Array(ESTADO.km).keys()].map(g => ({ label: this.nombreGrupo(g), color: COLOR_GRUPO[g], filtro: i => et[i] === g }));
    grafico("gPca", "scatter", {
      datasets: conjuntos.map(s => ({ label: s.label, backgroundColor: s.color + "99", pointRadius: 2.6,
        data: P.map((p, i) => ({ x: p[0], y: p[1], i })).filter(p => s.filtro(p.i)) })),
    }, { scales: { x: eje(`PC1 (${Math.round(100 * c.pca.varianza[0])}%)`), y: eje(`PC2 (${Math.round(100 * c.pca.varianza[1])}%)`) } });

    // lectura: qué es cada punto, qué son los ejes y qué agentes forman el grupo que se queda sin dinero
    const k = this.actual(), quiebra = k.grupos.reduce((a, b, i) => (b.medias.dias_alcanzo < k.grupos[a].medias.dias_alcanzo ? i : a), 0);
    const g = k.grupos[quiebra], sinPlan = (g.agentes.base + g.agentes.reflejo) / g.tamano;
    lectura("lPca", [
      `Cada punto es una quincena: una semilla vivida por un agente.`,
      `Puntos cerca = quincenas que gastaron parecido.`,
      ESTADO.colorPor === "grupo" ? `Cada color es un grupo de K-Means. Prueba <b>Color por agente</b>.`
        : `K-Means no sabía quién decidía, y aun así el grupo que menos dura es <b>${pct(sinPlan)} modo base y reflejo</b>: los que no planean.`]);
  },

  // codo (inercia) y silueta según k, con el k actual resaltado.
  pintarCodo() {
    const codo = MODELO.clustering.codo, sil = codo.filter(x => x.silueta !== null);
    const radio = lista => lista.map(x => (x.k === ESTADO.km ? 8 : 3));
    grafico("gCodo", "line", { labels: codo.map(x => x.k),
      datasets: [{ label: "inercia", data: codo.map(x => x.inercia), borderColor: C.azul, backgroundColor: C.azul, pointRadius: radio(codo), tension: .25 }] },
      { plugins: { legend: { display: false } }, scales: { y: eje("inercia"), x: eje("K") } });
    grafico("gSilueta", "line", { labels: sil.map(x => x.k),
      datasets: [{ label: "silueta", data: sil.map(x => x.silueta), borderColor: C.quiebra, backgroundColor: C.quiebra, pointRadius: radio(sil), tension: .25 }] },
      { plugins: { legend: { display: false } }, scales: { y: eje("silueta"), x: eje("K") } });

    // lecturas: cuánto baja la inercia al agregar un grupo y dónde está la silueta más alta
    const kk = ESTADO.km, inercia = k => codo.find(x => x.k === k).inercia;
    const baja = k => 1 - inercia(k) / inercia(k - 1);
    lectura("lCodo", [
      `La inercia mide qué tan lejos están las quincenas del centro de su grupo.`,
      `Siempre baja al sumar grupos, por eso se busca el <b>codo</b>: donde deja de bajar mucho.`,
      `De K = ${kk - 1} a K = ${kk} baja ${pct(baja(kk))}. El codo no es claro, así que decide la silueta.`]);
    const mejor = sil.reduce((a, b) => (b.silueta > a.silueta ? b : a)), actual = sil.find(x => x.k === kk);
    lectura("lSilueta", [
      `Cerca de 1 = grupos bien separados. Cerca de 0 = grupos mezclados.`,
      `La más alta es <b>K = ${mejor.k}</b>, con ${num(mejor.silueta, 3)}: por eso es el K elegido.`,
      kk !== mejor.k && `Con K = ${kk} baja a ${num(actual.silueta, 3)}: los grupos se separan peor.`]);
  },

  // una tarjeta por grupo: tamaño, una barra por variable (cuánto se aleja del promedio) y qué agentes lo forman.
  pintarGrupos() {
    const k = this.actual(), total = k.grupos.reduce((s, g) => s + g.tamano, 0);
    $("grupos").innerHTML = k.grupos.map((g, i) => {
      const barras = Object.entries(VARIABLES_GRUPO).map(([v, info]) => {
        const z = Math.max(-2.5, Math.min(2.5, g.z[v])), ancho = Math.abs(z) / 2.5 * 50;
        return `<div class="barra-z"><span>${info.nombre}</span><div class="pista"><i style="left:${z < 0 ? 50 - ancho : 50}%;width:${ancho}%;background:${z < 0 ? C.quiebra : C.llega}"></i></div><b>${info.formato(g.medias[v])}</b></div>`;
      }).join("");
      const comp = AGENTES_P2.map(a => `<i style="width:${100 * g.agentes[a] / g.tamano}%;background:${COLOR_AGENTE[a]}" title="${NOMBRE_AGENTE[a]}: ${g.agentes[a]}"></i>`).join("");
      return `<article class="grupo" style="--c:${COLOR_GRUPO[i]}"><h4>${this.nombreGrupo(i)}</h4>
        <div class="tam">${g.tamano.toLocaleString("es-PE")} quincenas · ${Math.round(100 * g.tamano / total)}%</div>${barras}
        <div class="composicion">${comp}</div></article>`;
    }).join("");
    $("leyendaGrupos").innerHTML = AGENTES_P2.map(a => `<span style="--c:${COLOR_AGENTE[a]}">${NOMBRE_AGENTE[a]}</span>`).join("")
      + `<span style="--c:transparent">· barras: lavanda = sobre el promedio, rojo = bajo el promedio</span>`;

    // lectura: una frase por grupo con su ritmo de gasto, cuántos días alcanza y quién lo forma
    const frases = k.grupos.map((g, i) => {
      const m = g.medias, lider = AGENTES_P2.reduce((a, b) => (g.agentes[b] > g.agentes[a] ? b : a));
      const ritmo = m.ritmo_gasto > 1.3 ? `gasta ${num(m.ritmo_gasto, 1)} veces lo que le toca` : m.ritmo_gasto < 0.95 ? `gasta menos de lo que le toca` : `gasta lo que le toca`;
      const dias = m.dias_alcanzo >= 14.9 ? "siempre llega" : `le dura ${num(m.dias_alcanzo, 1)} días`;
      const quien = g.agentes[lider] / g.tamano > 0.5 ? `, sobre todo ${lider === "base" ? "modo base" : NOMBRE_AGENTE[lider].toLowerCase()}` : "";
      return `<b>${this.nombreGrupo(i)}</b>, ${pct(g.tamano / total)}: ${ritmo}, ${dias}${m.saldo_final_pct > 0.05 ? `, le sobra ${pct(m.saldo_final_pct)}` : ""}${quien}.`;
    });
    lectura("lGrupos", [...frases, `Son <b>estilos de gasto</b>, no agentes: un agente cae en grupos distintos según su presupuesto.`]);
  },
};
