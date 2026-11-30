// archivo: p2_regresion.js, carpeta interfaz.
// qué hace: dibuja la pestaña de regresión: el error (MAE) de la regresión lineal, de knn y de la regla fija
// de la parte 1, el gráfico del error de knn según k, el gráfico de gasto real contra predicho (la predicción
// se calcula aquí con w·x + b) y los coeficientes de la regresión.
// se relaciona con: prediccion.js (predecirRegresion), p2_comun.js y la tabla de p2_comparacion.js.
// generado con ia (claude code); revisar el equipo.
"use strict";

const Regresion = {
  // prepara los controles una sola vez: el deslizador de k, los filtros por agente y el interruptor.
  iniciar() {
    const ks = MODELO.regresion.knn;
    $("ctlK").max = ks.length - 1;
    $("ctlK").value = ESTADO.kIndice;
    deslizador("ctlK", i => ks[i].k, i => { ESTADO.kIndice = i; this.pintarKnn(); });
    $("filtroAgentesReg").innerHTML = AGENTES_P2.map(a =>
      `<button aria-pressed="true" data-a="${a}" style="--c:${COLOR_AGENTE[a]}">${NOMBRE_AGENTE[a]}</button>`).join("");
    $("filtroAgentesReg").querySelectorAll("button").forEach(b => (b.onclick = () => {
      const activo = ESTADO.agentesReg.has(b.dataset.a);
      if (activo && ESTADO.agentesReg.size === 1) return;   // siempre queda al menos uno
      activo ? ESTADO.agentesReg.delete(b.dataset.a) : ESTADO.agentesReg.add(b.dataset.a);
      b.setAttribute("aria-pressed", !activo);
      this.pintarRealPred();
    }));
    $("ctlAgentesCoef").onchange = () => this.pintarCoeficientes();
  },

  pintar() { this.pintarKnn(); this.pintarRealPred(); this.pintarCoeficientes(); },

  // indicadores y gráfico del error de knn según k, con la regresión lineal como línea de referencia.
  pintarKnn() {
    const r = MODELO.regresion, ks = r.knn, elegido = ks[ESTADO.kIndice];
    $("kMaeLineal").textContent = num(r.mae.lineal["MAE prueba"]);
    $("kMaeRegla").textContent = num(r.mae.regla["MAE prueba"]);
    $("kMaeKnn").textContent = num(elegido.prueba);
    $("kKnnTxt").textContent = `con k = ${elegido.k} vecinos` + (elegido.entrenamiento < elegido.prueba - 3 ? " · sobreajusta" : "");
    const radio = ks.map((_, i) => (i === ESTADO.kIndice ? 7 : 3));
    grafico("gKnn", "line", {
      labels: ks.map(x => "k=" + x.k),
      datasets: [
        { label: "KNN entrenamiento", data: ks.map(x => x.entrenamiento), borderColor: C.azul, backgroundColor: C.azul, pointRadius: radio, tension: .25 },
        { label: "KNN prueba", data: ks.map(x => x.prueba), borderColor: C.quiebra, backgroundColor: C.quiebra, pointRadius: radio, tension: .25 },
        { label: "Regresión lineal (prueba)", data: ks.map(() => r.mae.lineal["MAE prueba"]), borderColor: C.llega, borderDash: [6, 4], pointRadius: 0 },
      ] }, { scales: { y: eje("MAE (soles)", { beginAtZero: true }), x: eje("") } });

    // lectura: qué pasa con el k elegido, cuál es el mejor k y si alguno le gana a la regresión lineal
    const mejor = ks.reduce((a, b) => (b.prueba < a.prueba ? b : a)), lineal = r.mae.lineal["MAE prueba"];
    const brecha = elegido.prueba - elegido.entrenamiento;
    lectura("lKnn", [
      `KNN copia el gasto de los <b>${elegido.k}</b> días más parecidos que ya conoce.`,
      `Con k = ${elegido.k}: se equivoca S/ ${num(elegido.entrenamiento)} en días que ya vio y <b>S/ ${num(elegido.prueba)}</b> en días nuevos.`,
      brecha > 3 ? `Esa diferencia muestra que <b>memoriza</b>: eso es sobreajuste.` : `No memoriza, pero con k grande mezcla días muy distintos y pierde detalle.`,
      mejor.prueba > lineal ? `Ningún k alcanza a la regresión lineal, que se equivoca S/ ${num(lineal)}: <b>gana la regresión</b>.`
                            : `Con k = ${mejor.k} le gana a la regresión lineal.`]);
  },

  // gasto real contra predicho en 600 días de prueba. la predicción se calcula aquí, con los coeficientes.
  pintarRealPred() {
    const m = MODELO.regresion.muestra;
    const puntos = AGENTES_P2.filter(a => ESTADO.agentesReg.has(a)).map(a => ({
      label: NOMBRE_AGENTE[a], backgroundColor: COLOR_AGENTE[a] + "aa", pointRadius: 3,
      data: m.x.map((fila, i) => ({ fila, y: m.y[i] })).filter(p => agenteDeFila(p.fila) === a)
        .map(p => ({ x: p.y, y: predecirRegresion(p.fila) })),   // x = real, y = predicho
    }));
    const tope = Math.max(...m.y) * 1.05;
    puntos.push({ type: "line", label: "predicción perfecta", data: [{ x: 0, y: 0 }, { x: tope, y: tope }],
      borderColor: "#7a122888", borderDash: [5, 5], pointRadius: 0 });
    grafico("gRealPred", "scatter", { datasets: puntos },
      { scales: { x: eje("gasto restante real (S/)", { min: 0 }), y: eje("predicho (S/)", { min: 0 }) } });

    // lectura: error promedio, cuántos aciertan por menos de 10 soles y si tiende a predecir de más o de menos
    const pares = puntos.filter(p => p.type !== "line").flatMap(p => p.data);
    const errores = pares.map(p => p.y - p.x), n = errores.length;
    const mae = errores.reduce((s, e) => s + Math.abs(e), 0) / n, sesgo = errores.reduce((s, e) => s + e, 0) / n;
    const cerca = errores.filter(e => Math.abs(e) <= 10).length / n;
    lectura("lRealPred", [
      `Cada punto es un día: a la derecha lo que <b>de verdad</b> gastó después, arriba lo que <b>predijo</b> la regresión.`,
      `Sobre la línea punteada = acertó.`,
      `Se equivoca en promedio <b>S/ ${num(mae)}</b>, y el ${pct(cerca)} de los días queda a menos de S/ 10.`,
      Math.abs(sesgo) < 2 ? `No predice ni de más ni de menos: los puntos caen a los dos lados por igual.`
        : sesgo > 0 ? `Tiende a predecir S/ ${num(sesgo)} de más: Camila reservaría un poco de sobra.`
                    : `Tiende a predecir S/ ${num(-sesgo)} de menos: Camila reservaría un poco corto.`]);
  },

  // coeficientes de mayor a menor: en lavanda lo que suma gasto, en rojo lo que resta.
  pintarCoeficientes() {
    let coef = Object.entries(MODELO.regresion.coeficientes);
    if (!$("ctlAgentesCoef").checked) coef = coef.filter(([v]) => !v.startsWith("agente_"));
    coef.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    grafico("gCoef", "bar", {
      labels: coef.map(([v]) => v.replace("agente_", "agente ").replaceAll("_", " ")),
      datasets: [{ label: "soles por unidad", data: coef.map(([, w]) => w),
        backgroundColor: coef.map(([, w]) => (w < 0 ? C.quiebra : C.llega)), borderRadius: 4 }],
    }, { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: eje("efecto en el gasto restante (S/)"), y: eje("") } });
    this.leerCoeficientes();
  },

  // lectura de los coeficientes: se agrupan por lo que significan, para que el signo tenga sentido.
  leerCoeficientes() {
    const w = MODELO.regresion.coeficientes, s = v => (w[v] >= 0 ? "suma" : "resta");
    const efecto = v => `${s(v)} S/ ${num(Math.abs(w[v]))}`;
    // lo que obliga a gastar hoy deja menos dinero para después; lo que ahorra hoy deja más
    const hoyGasta = ["examen", "entrega_impreso", "olvido_carne", "paro"].filter(v => w[v] < 0);
    const hoyAhorra = ["comida_en_casa", "taxi_no_vuelta"].filter(v => w[v] > 0);
    const ag = AGENTES_P2.map(a => [a, w["agente_" + a]]).sort((x, y) => y[1] - x[1]);
    lectura("lCoef", [
      `Lavanda <b>suma</b> soles al gasto de los días que faltan; rojo <b>resta</b>.`,
      `Cada día que falta ${efecto("dias_restantes")}: más días, más pasajes y almuerzos.`,
      hoyGasta.length && `Si ${unir(hoyGasta.map(nombreVar))}, gasta hoy y le queda menos para después: por eso restan.`,
      hoyAhorra.length && `Si ${unir(hoyAhorra.map(nombreVar))}, hoy ahorra y le queda más: por eso suman.`,
      `Saldo y referencia van juntos: quien tiene más dinero, gasta más.${w.referencia < 0 ? " La referencia sale en rojo solo porque corrige al saldo." : ""}`,
      $("ctlAgentesCoef").checked && `Agentes: ${NOMBRE_AGENTE[ag[0][0]]} gasta S/ ${num(ag[0][1] - ag[4][1])} más que ${NOMBRE_AGENTE[ag[4][0]]} en los días que faltan.`]);
  },
};
