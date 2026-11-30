// archivo: prediccion.js, carpeta ml.
// qué hace: carga data/modelo.json (lo que exporta el notebook) y PREDICE con la regresión lineal y con el
// árbol de decisión. aquí no se entrena nada: el entrenamiento está en notebooks/entrenamiento.ipynb.
// predecir con una regresión es multiplicar y sumar (w·x + b); predecir con un árbol es bajar por sus
// preguntas hasta una hoja. también calcula las métricas de clasificación (f1, recall, ...) con un umbral.
// se relaciona con: parte2.js y los archivos p2_*.js de la interfaz, que dibujan con estas funciones.
// generado con ia (claude code); revisar el equipo.
"use strict";

// versión del formato de data/modelo.json que esta página sabe leer. el notebook escribe el mismo número.
const VERSION_MODELO = 7;
// modelo leído de data/modelo.json. mientras no llega es null.
let MODELO = null;
// posición de cada variable en las filas de muestra: { dias_restantes: 0, saldo_inicio: 1, ... }
let POSICION = {};

// carga el json con fetch. la ruta es relativa a la carpeta principal gracias a la etiqueta base de la página.
// cache "no-store": siempre se pide de nuevo, así un modelo recién entrenado se ve al recargar.
const MODELO_LISTO = fetch("data/modelo.json", { cache: "no-store" })
  .then(r => r.json())
  .then(m => { MODELO = m; m.variables.forEach((v, i) => (POSICION[v] = i)); return m; })
  .catch(e => { console.warn("no se pudo cargar data/modelo.json:", e); return null; });

// ===== AQUÍ SE PREDICE (regresión lineal) =====
// gasto_restante = b + w1·x1 + w2·x2 + ...   (b = intercepto, w = coeficientes del notebook)
// fila es una lista con los valores de las variables en el orden de MODELO.variables.
function predecirRegresion(fila) {
  const r = MODELO.regresion;
  let y = r.intercepto;
  for (const [variable, w] of Object.entries(r.coeficientes)) y += w * fila[POSICION[variable]];
  return y;
}

// ===== AQUÍ SE PREDICE (árbol de decisión) =====
// empieza en la raíz: si el valor de la variable es menor o igual al umbral va a la izquierda, si no a la
// derecha, hasta llegar a una hoja. la hoja guarda la probabilidad de quedarse sin dinero.
// camino es opcional: si se pasa una lista, se le agregan los nodos visitados (la página los resalta).
function predecirArbol(fila, nodo, camino = []) {
  camino.push(nodo);
  while (nodo.hoja === undefined) {
    nodo = fila[POSICION[nodo.caracteristica]] <= nodo.umbral ? nodo.izquierda : nodo.derecha;
    camino.push(nodo);
  }
  return nodo.hoja;
}

// lista de hojas de un árbol, de izquierda a derecha.
const hojasDe = nodo => (nodo.hoja !== undefined ? [nodo] : [...hojasDe(nodo.izquierda), ...hojasDe(nodo.derecha)]);

// matriz de confusión de TODOS los días de prueba con un umbral. el notebook guardó en cada hoja cuántos
// días de prueba caen ahí y cuántos quiebran ([llegan, quiebran]): si la probabilidad de la hoja supera el
// umbral, todos sus días se predicen "quiebra". así coincide exacto con scikit-learn.
// vp = predijo quiebra y quebró, fp = predijo quiebra y llegó, fn = predijo llega y quebró, vn = predijo llega y llegó.
function matrizConUmbral(arbol, umbral) {
  const m = { vp: 0, fp: 0, fn: 0, vn: 0 };
  for (const h of hojasDe(arbol)) {
    const [llegan, quiebran] = h.prueba;
    if (h.hoja > umbral) { m.vp += quiebran; m.fp += llegan; } else { m.fn += quiebran; m.vn += llegan; }
  }
  return m;
}

// recall: de las que sí quebraron, cuántas detectó. precisión: de las que avisó, cuántas quebraron.
// f1: el promedio armónico de las dos; solo es alto si las dos lo son.
function metricasDe(m) {
  const recall = m.vp / Math.max(1, m.vp + m.fn), precision = m.vp / Math.max(1, m.vp + m.fp);
  return { recall, precision, f1: recall + precision ? 2 * recall * precision / (recall + precision) : 0,
    exactitud: (m.vp + m.vn) / Math.max(1, m.vp + m.fp + m.fn + m.vn) };
}
