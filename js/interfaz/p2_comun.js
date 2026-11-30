// archivo: p2_comun.js, carpeta interfaz.
// qué hace: reúne lo que comparten las pestañas de la parte 2: el atajo $, el catálogo, el estado de los
// controles (k, profundidad, umbral, árboles del bosque y número de grupos), los colores y una función para
// crear o actualizar un gráfico de chart.js sin repetir código.
// se relaciona con: p2_regresion.js, p2_arbol.js, p2_clustering.js, p2_comparacion.js y parte2.js.
// generado con ia (claude code); revisar el equipo.
"use strict";

const $ = id => document.getElementById(id);   // atajo para buscar un elemento por su id
let CATALOGO = null;                            // catálogo de eventos, se lee de la base de datos al arrancar

// valores actuales de los controles. cada pestaña los cambia y la tabla de comparación los lee.
const ESTADO = {
  kIndice: 1,          // posición en la lista de k de knn (k = 3)
  profundidad: 3,      // profundidad del árbol
  umbral: 0.5,         // probabilidad desde la que el árbol avisa "quiebra"
  bosque: 100,         // árboles del random forest
  importancia: "arbol",
  km: 3,               // número de grupos de k-means
  colorPor: "grupo",
  agentesReg: new Set(["base", "reflejo", "modelo", "objetivos", "utilidad"]),
};

// colores: los mismos de cada agente en la parte 1 y una paleta para los grupos.
const AGENTES_P2 = ["base", "reflejo", "modelo", "objetivos", "utilidad"];
const COLOR_AGENTE = { base: "#a39297", reflejo: "#f29bb2", modelo: "#8f97ee", objetivos: "#f0a24b", utilidad: "#4fae8f" };
const NOMBRE_AGENTE = { base: "Modo base", reflejo: "Reflejo", modelo: "Modelo", objetivos: "Objetivos", utilidad: "Utilidad" };
const COLOR_GRUPO = ["#8f97ee", "#c8282d", "#f0a24b", "#4fae8f", "#f29bb2", "#7a1228", "#5aa9d6", "#b98ad9"];
// colores del tema (css/tema_dulce.css): lavanda = llega, rojo = quiebra, vino = entrenamiento, durazno = bosque.
// nodoLlega y nodoQuiebra son tonos claros para las cajas del árbol, donde el texto va encima.
const C = { llega: "#8f97ee", quiebra: "#c8282d", azul: "#7a1228", morado: "#f08a5d", suave: "#9b5a66", borde: "#e9c7cf",
  nodoLlega: "#cfd2fb", nodoQuiebra: "#f7a1a1" };

// formato de números con la cantidad de decimales pedida (separadores de perú: 26,349.50).
const num = (v, d = 2) => v.toLocaleString("es-PE", { minimumFractionDigits: d, maximumFractionDigits: d });

// agente de una fila de muestra: la columna agente_x que vale 1.
const agenteDeFila = fila => AGENTES_P2.find(a => fila[POSICION["agente_" + a]] === 1);

// gráficos ya creados, por id del lienzo. así se actualizan en vez de crearse otra vez.
const GRAFICOS = {};

// crea el gráfico la primera vez y después solo cambia sus datos y opciones (se ve una animación suave).
function grafico(id, tipo, datos, opciones = {}) {
  if (typeof Chart === "undefined") return null;   // si la librería no cargó, la página sigue sin gráficos
  const g = GRAFICOS[id];
  if (g) { g.data = datos; g.options = opcionesBase(opciones); g.update(); return g; }
  return (GRAFICOS[id] = new Chart($(id), { type: tipo, data: datos, options: opcionesBase(opciones) }));
}

// opciones comunes: colores del tema oscuro, sin relación de aspecto fija y leyenda abajo.
function opcionesBase(extra) {
  return Object.assign({ responsive: true, maintainAspectRatio: false, animation: { duration: 400 },
    plugins: { legend: { position: "bottom", labels: { color: C.suave, boxWidth: 12, usePointStyle: true } } } }, extra);
}

// ejes con la cuadrícula del tema.
const eje = (titulo, extra = {}) => Object.assign({ title: { display: !!titulo, text: titulo, color: C.suave },
  ticks: { color: C.suave }, grid: { color: "rgba(122,18,40,.10)" } }, extra);

// mezcla dos colores hex según t entre 0 y 1: sirve para pintar el riesgo de llega (0) a quiebra (1).
function mezclar(a, b, t) {
  const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [h(a), h(b)];
  return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",") + ")";
}

// ===== lecturas: el texto "¿qué nos dice?" debajo de cada gráfico =====
// se escriben con los números del momento, así cambian cuando se mueve un control.
// recibe una lista de ideas cortas y las muestra como guiones; las vacías se saltan.
function lectura(id, ideas) {
  const e = $(id);
  if (e) e.innerHTML = "<ul>" + [].concat(ideas).filter(Boolean).map(i => `<li>${i}</li>`).join("") + "</ul>";
}
const pct = (v, d = 0) => num(100 * v, d) + "%";

// nombre claro de cada variable, para no mostrar nombres de columnas en las lecturas.
const NOMBRE_VAR = {
  dias_restantes: "los días que faltan", saldo_inicio: "el saldo al empezar el día",
  referencia: "la referencia del día", pagos_pendientes: "los pagos fijos de hoy",
  comida_en_casa: "hay comida en casa", lluvia: "llueve", paro: "hay paro", entrega_impreso: "hay que entregar un impreso",
  examen: "hay examen", olvido_carne: "olvidó el carné", bus_lleno_ida: "el bus de ida pasa lleno",
  bus_lleno_vuelta: "el bus de regreso pasa lleno", taxi_no_vuelta: "no hay taxis de regreso",
  agente_base: "decide el modo base", agente_reflejo: "decide el agente reflejo", agente_modelo: "decide el agente de modelo",
  agente_objetivos: "decide el agente de objetivos", agente_utilidad: "decide el agente de utilidad",
};
const nombreVar = v => NOMBRE_VAR[v] || v.replaceAll("_", " ");
// une una lista en español: "a, b o c"
const unir = (lista, y = "o") => lista.length < 2 ? lista.join("") : lista.slice(0, -1).join(", ") + ` ${y} ` + lista[lista.length - 1];

// conecta un deslizador: muestra su valor con formato y llama a cambio cada vez que se mueve.
function deslizador(id, formato, cambio) {
  const e = $(id), salida = $(id + "Txt");
  const leer = () => { salida.textContent = formato(+e.value); cambio(+e.value); };
  e.addEventListener("input", leer);
  salida.textContent = formato(+e.value);
}

// conecta un grupo de botones de dos opciones (segmentos): marca el elegido y llama a cambio.
function segmentos(id, cambio) {
  $(id).querySelectorAll("button").forEach(b => (b.onclick = () => {
    $(id).querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
    cambio(b.dataset.v);
  }));
}
