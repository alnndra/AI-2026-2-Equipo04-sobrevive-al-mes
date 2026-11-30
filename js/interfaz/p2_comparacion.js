// archivo: p2_comparacion.js, carpeta interfaz.
// qué hace: arma la tabla comparativa de los modelos de la parte 2, con su métrica de entrenamiento y de
// prueba y cuánto sobreajustan. sigue los controles de las otras pestañas: el k de knn, la profundidad del
// árbol, los árboles del bosque y el número de grupos de k-means. marca el mejor de cada sección.
// se relaciona con: p2_comun.js (ESTADO) y con los datos de data/modelo.json.
// generado con ia (claude code); revisar el equipo.
"use strict";

const Comparacion = {
  pintar() {
    const r = MODELO.regresion, a = MODELO.arbol, s = MODELO.separacion;
    const knn = r.knn[ESTADO.kIndice], d = ESTADO.profundidad, bosque = a.bosques.find(b => b.arboles === ESTADO.bosque);
    const km = MODELO.clustering.kmeans[ESTADO.km];
    const validacion = `${s.prueba} · ${s.filas_prueba.toLocaleString("es-PE")} días`;
    // cada sección: título, si gana el menor o el mayor, y sus filas [técnica, métrica, entrenamiento, prueba]
    const secciones = [
      ["Regresión del gasto restante · MAE en soles, menor es mejor", "menor", [
        ["Regla fija de la Parte 1", "MAE", r.mae.regla["MAE entrenamiento"], r.mae.regla["MAE prueba"]],
        ["Regresión lineal", "MAE", r.mae.lineal["MAE entrenamiento"], r.mae.lineal["MAE prueba"]],
        [`KNN, k = ${knn.k}`, "MAE", knn.entrenamiento, knn.prueba],
      ]],
      ["Clasificación de la quiebra · F1, mayor es mejor", "mayor", [
        [`Árbol de decisión, profundidad ${d}`, "F1", a.metricas[d].entrenamiento.f1, a.metricas[d].prueba.f1],
        [`Árbol sin límite, profundidad ${a.sin_limite.profundidad}`, "F1", a.sin_limite.entrenamiento.f1, a.sin_limite.prueba.f1],
        [`Random Forest, ${bosque.arboles} árboles`, "F1", bosque.entrenamiento.f1, bosque.prueba.f1],
      ]],
    ];
    const ganadorDe = (lista, gana) => lista.reduce((x, y) => ((gana === "menor" ? y[3] < x[3] : y[3] > x[3]) ? y : x));
    const filas = secciones.map(([titulo, gana, lista]) => {
      const mejor = ganadorDe(lista, gana);
      return `<tr class="seccion"><td colspan="6">${titulo}</td></tr>` + lista.map(f => {
        const brecha = gana === "menor" ? f[3] - f[2] : f[2] - f[3];   // cuánto peor es en prueba que en entrenamiento
        const relativa = brecha / Math.max(1e-9, Math.abs(f[3]));
        const dec = f[1] === "F1" ? 3 : 2;
        return `<tr><td>${f[0]}${f === mejor ? '<span class="insignia">mejor</span>' : ""}</td><td>${f[1]}</td>
          <td>${num(f[2], dec)}</td><td><b>${num(f[3], dec)}</b></td>
          <td class="${relativa > 0.05 ? "alerta" : "bien"}">${relativa > 0.05 ? "sí" : "no"}, ${brecha >= 0 ? "+" : ""}${num(brecha, dec)}</td><td>${validacion}</td></tr>`;
      }).join("");
    }).join("") +
      `<tr class="seccion"><td colspan="6">Clustering de quincenas · silueta, mayor es mejor</td></tr>
       <tr><td>K-Means, K = ${ESTADO.km}${ESTADO.km === MODELO.clustering.k_elegido ? '<span class="insignia">mejor</span>' : ""}</td><td>silueta</td><td>—</td><td><b>${num(km.silueta, 3)}</b></td><td>—</td>
       <td>${MODELO.clustering.quincenas.toLocaleString("es-PE")} quincenas · silueta en 3,000</td></tr>`;
    $("tablaModelos").querySelector("tbody").innerHTML = filas;

    // resumen: el ganador de cada sección, con los controles actuales
    const [reg, cla] = [ganadorDe(secciones[0][2], "menor"), ganadorDe(secciones[1][2], "mayor")];
    lectura("lComparacion", [
      `<b>Cuánto gastará:</b> gana ${reg[0].toLowerCase()}, con S/ ${num(reg[3])} de error. La regla fija se equivoca S/ ${num(r.mae.regla["MAE prueba"])}.`,
      `<b>Si quebrará:</b> gana ${cla[0].split(",")[0]}, con F1 ${num(cla[3], 3)}. El árbol sin límite es el que más memoriza.`,
      `<b>Estilos de gasto:</b> K-Means con K = ${ESTADO.km}, silueta ${num(km.silueta, 3)}.`,
      `Sobreajuste "sí" = mucho peor en días nuevos que en los que ya vio.`]);
  },
};
