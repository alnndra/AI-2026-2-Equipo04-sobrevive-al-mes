// archivo: p2_arbol.js, carpeta interfaz.
// qué hace: dibuja la pestaña del árbol de decisión y el random forest. con la profundidad y el umbral
// elegidos calcula f1, recall, precisión, exactitud y la matriz de confusión de todos los días de prueba
// (con lo que el notebook guardó en cada hoja), dibuja el árbol como diagrama, y con el botón "probar un día"
// predice un día de prueba con predecirArbol y resalta su camino. también dibuja la curva de sobreajuste,
// la comparación con el árbol sin límite y el random forest, y la importancia de variables.
// se relaciona con: prediccion.js, p2_comun.js y la tabla de p2_comparacion.js.
// generado con ia (claude code); revisar el equipo.
"use strict";

const Arbol = {
  diaProbado: null,   // fila del día de prueba que se está siguiendo por el árbol (o null)

  iniciar() {
    $("btnProbarDia").onclick = () => {
      const m = MODELO.arbol.muestra, i = Math.floor(Math.random() * m.x.length);
      this.diaProbado = { fila: m.x[i], real: m.y[i] };
      this.pintarDiagrama();
    };
    const a = MODELO.arbol;
    $("ctlProf").max = Object.keys(a.arboles).length;
    deslizador("ctlProf", v => v, v => { ESTADO.profundidad = v; this.pintar(); });
    deslizador("ctlUmbral", v => v.toFixed(2), v => { ESTADO.umbral = v; this.pintarMetricas(); this.pintarDiagrama(); });
    $("ctlBosque").innerHTML = a.bosques.map(b => `<option value="${b.arboles}">${b.arboles} árboles</option>`).join("");
    $("ctlBosque").value = ESTADO.bosque;
    $("ctlBosque").onchange = () => { ESTADO.bosque = +$("ctlBosque").value; this.pintarModelos(); this.pintarImportancia(); };
    segmentos("segImportancia", v => { ESTADO.importancia = v; this.pintarImportancia(); });
  },

  pintar() { this.pintarMetricas(); this.pintarDiagrama(); this.pintarCurva(); this.pintarModelos(); this.pintarImportancia(); },

  arbolActual() { return MODELO.arbol.arboles[ESTADO.profundidad]; },

  // indicadores y matriz de confusión de todos los días de prueba con el umbral elegido.
  pintarMetricas() {
    const m = matrizConUmbral(this.arbolActual(), ESTADO.umbral), r = metricasDe(m);
    $("kF1").textContent = num(r.f1, 3);
    $("kRecall").textContent = num(r.recall, 3);
    $("kPrecision").textContent = num(r.precision, 3);
    $("kExactitud").textContent = num(r.exactitud, 3);
    const total = m.vp + m.fp + m.fn + m.vn;
    // los aciertos se pintan lavanda y los errores rojo; más intenso cuanto más días hay en la celda
    const celda = (n, acierto, texto) => `<div class="celda" style="background:${acierto ? "rgba(143,151,238," : "rgba(200,40,45,"}${(0.18 + 0.55 * Math.sqrt(n / total)).toFixed(2)})"><b>${n.toLocaleString("es-PE")}</b><small>${texto}</small></div>`;
    $("matriz").innerHTML = `<div></div><div class="eje">predice<br>llega</div><div class="eje">predice<br>quiebra</div>
      <div class="eje">llegó</div>${celda(m.vn, true, "acierto")}${celda(m.fp, false, "falsa alarma")}
      <div class="eje">quebró</div>${celda(m.fn, false, "se escapó")}${celda(m.vp, true, "detectada")}`;

    // lectura de la matriz: qué detecta, qué se le escapa y qué pasa si se mueve el umbral
    const quebraron = m.vp + m.fn, llegaron = m.vn + m.fp;
    const k = v => v.toLocaleString("es-PE");
    lectura("lMatriz", [
      `Detectó <b>${k(m.vp)} de ${k(quebraron)}</b> quiebras: recall ${pct(r.recall)}.`,
      `Se le escaparon ${k(m.fn)} y dio ${k(m.fp)} falsas alarmas.`,
      `Bajar el umbral = avisa más: detecta más quiebras, pero con más falsas alarmas.`,
      r.recall < 0.6 ? (ESTADO.profundidad <= 2 ? `Se escapan muchas: el árbol es muy simple, sube la profundidad.` : `Se escapan muchas: prueba un umbral más bajo.`)
        : m.fp / llegaron > 0.1 ? `Hay bastantes falsas alarmas: el ${pct(m.fp / llegaron)} de los días que llegaron.` : `Detecta la mayoría con pocas falsas alarmas.`,
      `Para Camila es peor quedarse sin pasaje que ahorrar de más un día.`]);
  },

  // lectura del diagrama: cómo se lee, cuántas hojas avisan y las reglas de la hoja más riesgosa y la más segura.
  leerDiagrama(raiz) {
    const hojas = [];
    const bajar = (n, ruta) => {
      if (n.hoja !== undefined) { hojas.push({ n, ruta }); return; }
      bajar(n.izquierda, [...ruta, [n, "izq"]]); bajar(n.derecha, [...ruta, [n, "der"]]);
    };
    bajar(raiz, []);
    const regla = ruta => {
      const final = new Map();   // si la misma variable se pregunta dos veces del mismo lado, basta la más estricta
      for (const [n, lado] of ruta) {
        const clave = n.caracteristica + lado, previo = final.get(clave);
        if (!previo || (lado === "izq" ? n.umbral < previo.n.umbral : n.umbral > previo.n.umbral)) final.set(clave, { n, lado });
      }
      return [...final.values()].map(({ n, lado }) => esBinaria(n)
        ? (lado === "der" ? nombreVar(n.caracteristica) : "NO " + nombreVar(n.caracteristica))
        : `${nombreVar(n.caracteristica)} ${lado === "izq" ? "≤" : ">"} ${num(n.umbral, 2)}`).join(" y ");
    };
    const avisan = hojas.filter(h => h.n.hoja > ESTADO.umbral);
    const grande = lista => lista.reduce((a, b) => (b.n.muestras > a.n.muestras ? b : a));
    const noAvisan = hojas.filter(h => h.n.hoja <= ESTADO.umbral);
    const riesgosa = avisan.length ? grande(avisan) : null, segura = noAvisan.length ? grande(noAvisan) : null;
    lectura("lArbol", [
      `Se lee como un cuestionario: de arriba hacia abajo, siguiendo el "sí" o el "no".`,
      `Primera pregunta: <b>${esBinaria(raiz) ? pregunta(raiz) : nombreVar(raiz.caracteristica) + " ≤ " + num(raiz.umbral, 2)}</b>. Es la que mejor separa.`,
      `El % de cada hoja = cuántos días de esa hoja quebraron. Borde rojo = avisa quiebra.`,
      riesgosa && `<b>Riesgo:</b> si ${regla(riesgosa.ruta) || "cualquier día"} → quebró el ${pct(riesgosa.n.hoja)}.`,
      segura && segura !== riesgosa && `<b>Seguro:</b> si ${regla(segura.ruta) || "cualquier día"} → quebró solo el ${pct(segura.n.hoja)}.`]);
  },

  // ===== diagrama del árbol en svg =====
  // cada hoja ocupa una columna; cada nodo interno queda centrado sobre sus hijos.
  pintarDiagrama() {
    const ANCHO = 134, ALTO_NODO = 52, PASO_Y = 96, raiz = this.arbolActual();
    let columna = 0;
    const nodos = [], ramas = [];
    // recorre el árbol y calcula la posición (x, y) de cada nodo
    const ubicar = (n, nivel) => {
      if (n.hoja !== undefined) { n._x = columna++ * ANCHO + ANCHO / 2; }
      else { ubicar(n.izquierda, nivel + 1); ubicar(n.derecha, nivel + 1); n._x = (n.izquierda._x + n.derecha._x) / 2; }
      n._y = nivel * PASO_Y + 10;
      nodos.push(n);
      if (n.hoja === undefined) for (const [hijo, lado] of [[n.izquierda, "izq"], [n.derecha, "der"]]) ramas.push({ n, hijo, lado });
    };
    ubicar(raiz, 0);
    const ancho = Math.max(columna * ANCHO, 300), alto = Math.max(...nodos.map(n => n._y)) + ALTO_NODO + 12;
    const svg = $("svgArbol");
    svg.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
    // si el árbol es apenas más ancho que la tarjeta, se encoge para entrar; si es mucho más ancho, se desplaza
    const disponible = svg.parentElement.clientWidth, escala = ancho > disponible && ancho < disponible * 1.25 ? disponible / ancho : 1;
    svg.setAttribute("width", ancho * escala);
    svg.setAttribute("height", alto * escala);
    // si hay un día de prueba elegido, AQUÍ SE PREDICE con el árbol y se guarda su camino para resaltarlo
    const camino = [];
    if (this.diaProbado) this.mostrarDia(predecirArbol(this.diaProbado.fila, raiz, camino));
    const enCamino = new Set(camino);
    const textoRama = (n, lado) => (esBinaria(n) ? (lado === "izq" ? "no" : "sí") : (lado === "izq" ? "sí" : "no"));
    svg.innerHTML =
      ramas.map(({ n, hijo, lado }) => {
        const x1 = n._x, y1 = n._y + ALTO_NODO, x2 = hijo._x, y2 = hijo._y, ym = (y1 + y2) / 2;
        return `<path class="rama ${enCamino.has(hijo) ? "activa" : ""}" d="M${x1},${y1} C${x1},${ym} ${x2},${ym} ${x2},${y2}"/>
          <text class="etq-rama" x="${(x1 + x2) / 2 + (lado === "izq" ? -6 : 6)}" y="${ym}" text-anchor="${lado === "izq" ? "end" : "start"}">${textoRama(n, lado)}</text>`;
      }).join("") +
      nodos.map(n => {
        const p = n.hoja !== undefined ? n.hoja : n.prob, hoja = n.hoja !== undefined, marcada = hoja && p > ESTADO.umbral;
        const titulo = hoja ? `${marcada ? "⚠ " : ""}riesgo ${Math.round(100 * p)}%` : pregunta(n);
        return `<g class="nodo ${hoja ? "hoja" : ""} ${marcada ? "marcada" : ""} ${enCamino.has(n) ? "en-camino" : ""}" transform="translate(${n._x - (ANCHO - 12) / 2},${n._y})">
          <rect width="${ANCHO - 12}" height="${ALTO_NODO}" fill="${mezclar(C.nodoLlega, C.nodoQuiebra, p)}" stroke="${marcada ? C.quiebra : C.azul}"/>
          <text x="${(ANCHO - 12) / 2}" y="21" text-anchor="middle">${titulo}</text>
          <text class="chico" x="${(ANCHO - 12) / 2}" y="39" text-anchor="middle">${n.muestras.toLocaleString("es-PE")} días${hoja ? "" : ` · ${Math.round(100 * p)}%`}</text>
          <title>${hoja ? "hoja" : pregunta(n)}: ${n.muestras} días de entrenamiento, ${Math.round(100 * p)}% quebraron</title></g>`;
      }).join("");
    this.leerDiagrama(raiz);
  },

  // resultado del día probado: qué agente era, su riesgo, qué predice el árbol y qué pasó de verdad.
  mostrarDia(prob) {
    const { fila, real } = this.diaProbado, predice = prob > ESTADO.umbral ? 1 : 0;
    $("resultadoDia").hidden = false;
    $("resultadoDia").className = "chip " + (predice === real ? "ok" : "mal");
    $("resultadoDia").textContent = `${NOMBRE_AGENTE[agenteDeFila(fila)]}, S/ ${num(fila[POSICION.referencia], 2)} por día → riesgo ${Math.round(100 * prob)}% → predice ${predice ? "quiebra" : "llega"} · en realidad ${real ? "quebró" : "llegó"} ${predice === real ? "✔" : "✘"}`;
  },

  // curva de sobreajuste: f1 de entrenamiento y de prueba según la profundidad (calculada en el notebook).
  pintarCurva() {
    const a = MODELO.arbol, curva = a.curva, bosque = this.bosqueActual();
    const radio = curva.map(c => (c.profundidad === ESTADO.profundidad ? 8 : 3));
    grafico("gCurva", "line", {
      labels: curva.map(c => c.profundidad),
      datasets: [
        { label: "Entrenamiento", data: curva.map(c => c["F1 entrenamiento"]), borderColor: C.azul, backgroundColor: C.azul, pointRadius: radio, tension: .2 },
        { label: "Prueba", data: curva.map(c => c["F1 prueba"]), borderColor: C.quiebra, backgroundColor: C.quiebra, pointRadius: radio, tension: .2 },
        { label: `Sin límite (prof. ${a.sin_limite.profundidad}), prueba`, data: curva.map(() => a.sin_limite.prueba.f1), borderColor: C.suave, borderDash: [4, 4], pointRadius: 0 },
        { label: `Random Forest (${bosque.arboles}), prueba`, data: curva.map(() => bosque.prueba.f1), borderColor: C.morado, borderDash: [8, 4], pointRadius: 0 },
      ] }, { scales: { y: eje("F1 (umbral 0,5)"), x: eje("profundidad") } });

    // lectura: dónde está el mejor f1 de prueba y desde qué profundidad empieza a memorizar
    const mejor = curva.reduce((x, y) => (y["F1 prueba"] > x["F1 prueba"] ? y : x));
    const actual = curva.find(c => c.profundidad === ESTADO.profundidad);
    const brecha = actual["F1 entrenamiento"] - actual["F1 prueba"], ultima = curva[curva.length - 1];
    lectura("lCurva", [
      `Vino = días que el árbol ya vio. Roja = días nuevos. Importa la roja.`,
      `Mejor F1 en días nuevos: profundidad <b>${mejor.profundidad}</b>, con ${num(mejor["F1 prueba"], 3)}.`,
      mejor.profundidad < ultima.profundidad && `Más profundo, la vino sigue subiendo y la roja baja: el árbol <b>memoriza</b>.`,
      `Con profundidad ${ESTADO.profundidad}, las dos líneas están a ${num(brecha, 3)}: ${brecha < 0.03 ? "generaliza bien" : "ya empieza a memorizar"}.`]);
  },

  bosqueActual() { return MODELO.arbol.bosques.find(b => b.arboles === ESTADO.bosque); },

  // barras: f1 de entrenamiento y de prueba del árbol elegido, del árbol sin límite y del random forest.
  pintarModelos() {
    const a = MODELO.arbol, d = ESTADO.profundidad, b = this.bosqueActual();
    const modelos = [[`Árbol (prof. ${d})`, a.metricas[d]], [`Sin límite (prof. ${a.sin_limite.profundidad})`, a.sin_limite], [`Random Forest (${b.arboles})`, b]];
    grafico("gModelos", "bar", {
      labels: modelos.map(m => m[0]),
      datasets: [
        { label: "F1 entrenamiento", data: modelos.map(m => m[1].entrenamiento.f1), backgroundColor: C.azul, borderRadius: 4 },
        { label: "F1 prueba", data: modelos.map(m => m[1].prueba.f1), backgroundColor: C.quiebra, borderRadius: 4 },
        { label: "Recall prueba", data: modelos.map(m => m[1].prueba.recall), backgroundColor: C.llega, borderRadius: 4 },
      ] }, { scales: { y: eje("umbral 0,5", { min: 0.5, max: 1 }), x: eje("") } });

    // lectura: quién gana en días nuevos y quién memoriza (gran diferencia entre entrenamiento y prueba)
    const ganador = modelos.reduce((x, y) => (y[1].prueba.f1 > x[1].prueba.f1 ? y : x));
    const libre = modelos[1], arbol = modelos[0];
    lectura("lModelos", [
      `Importa la barra roja: el F1 en días nuevos.`,
      `Gana <b>${ganador[0].replace(/\s*\(.*?\)/g, "")}</b>, con ${num(ganador[1].prueba.f1, 3)}.`,
      `El árbol sin límite saca ${num(libre[1].entrenamiento.f1, 3)} en lo que ya vio y ${num(libre[1].prueba.f1, 3)} en días nuevos: <b>memoriza</b>.`,
      `El Random Forest junta ${b.arboles} árboles que votan: sus errores se compensan` +
        (b.prueba.f1 > arbol[1].prueba.f1 ? ` y supera al árbol simple.` : `, pero no supera al árbol simple.`)]);
  },

  // las 8 variables que más pesan en el árbol elegido o en el random forest.
  pintarImportancia() {
    const a = MODELO.arbol, fuente = ESTADO.importancia === "bosque" ? a.importancia_bosque : a.importancia[ESTADO.profundidad];
    const top = Object.entries(fuente).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 8);
    grafico("gImportancia", "bar", {
      labels: top.map(([v]) => v.replaceAll("_", " ")),
      datasets: [{ label: "importancia", data: top.map(([, v]) => v), borderRadius: 4,
        backgroundColor: ESTADO.importancia === "bosque" ? C.morado : C.llega }],
    }, { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: eje("", { beginAtZero: true }), y: eje("") } });

    // lectura: cuánto se reparten las primeras variables y por qué tiene sentido
    const total = top.reduce((s, [, v]) => s + v, 0), dos = top.slice(0, 2);
    const quien = ESTADO.importancia === "bosque" ? `el Random Forest` : `el árbol de profundidad ${ESTADO.profundidad}`;
    const condiciones = ["lluvia", "paro", "examen", "bus_lleno_ida", "bus_lleno_vuelta"].reduce((s, v) => s + (fuente[v] || 0), 0);
    lectura("lImportancia", [
      `Cuánto ayuda cada variable a separar las que quiebran de las que llegan.`,
      `En ${quien} pesan más: <b>${nombreVar(dos[0][0])}</b> con ${pct(dos[0][1])}` + (dos[1] ? ` y <b>${nombreVar(dos[1][0])}</b> con ${pct(dos[1][1])}.` : "."),
      `Tiene sentido: llegar depende de quién decide y de cuánto dinero queda por día.`,
      `Lluvia, paro y examen juntos pesan solo ${pct(condiciones, 1)}: un mal día no quiebra una quincena.`]);
  },
};

// las variables de 0 o 1 (lluvia, agente_base...) tienen umbral 0,5: la pregunta es "¿sí o no?".
const esBinaria = n => n.umbral === 0.5;
// texto corto de la pregunta de un nodo.
const pregunta = n => esBinaria(n) ? `¿${n.caracteristica.replace("agente_", "agente ").replaceAll("_", " ")}?`
  : `${n.caracteristica.replaceAll("_", " ")} ≤ ${num(n.umbral, 2)}`;
