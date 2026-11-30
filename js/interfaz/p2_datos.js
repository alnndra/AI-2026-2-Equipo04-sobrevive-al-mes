// archivo: p2_datos.js, carpeta interfaz.
// qué hace: dibuja la sección "con qué se parte" de la parte 2: cuántos datos hay, de dónde salen, qué
// significa cada variable con su rango real, cuatro filas de ejemplo y cómo se separan entrenamiento y prueba.
// los números se leen de data/modelo.json (el notebook los exporta), así siempre coinciden con el entrenamiento.
// se relaciona con: parte2.js, que la llama al arrancar, y con p2_comun.js (lectura, num, pct).
// generado con ia (claude code); revisar el equipo.
"use strict";

// las variables del csv, agrupadas por para qué sirven. tipo "si" = vale 0 o 1; "soles" y "dias" = números.
const GRUPOS_DATOS = [
  ["Identifican la fila", "no entran al modelo", [
    ["semilla_base", "Número de la quincena simulada. Fija los eventos de cada día", "id"],
    ["numero_dia", "Qué día de la quincena es, del 1 al 15", "id"],
    ["presupuesto", "Dinero con el que empieza la quincena", "soles"],
  ]],
  ["Lo que Camila sabe al despertar", "son las entradas del modelo", [
    ["dias_restantes", "Días que faltan después de hoy", "dias"],
    ["saldo_inicio", "Dinero con el que empieza el día", "soles"],
    ["referencia", "Saldo dividido entre los días que quedan: cuánto le toca gastar hoy", "soles"],
    ["pagos_pendientes", "Pasajes mínimos de hoy, más el almuerzo si no hay comida en casa", "soles"],
    ["comida_en_casa", "Hay comida en casa: no paga desayuno ni almuerzo", "si"],
    ["lluvia", "Llueve: el transporte se complica", "si"],
    ["paro", "Hay paro de transporte", "si"],
    ["entrega_impreso", "Tiene que entregar un trabajo impreso", "si"],
    ["examen", "Tiene examen", "si"],
    ["olvido_carne", "Olvidó el carné y debe pagar un pase", "si"],
    ["bus_lleno_ida", "El bus de ida pasa lleno", "si"],
    ["bus_lleno_vuelta", "El bus de regreso pasa lleno", "si"],
    ["taxi_no_vuelta", "No hay taxis de regreso", "si"],
    ["agente", "Quién decide: modo base, reflejo, modelo, objetivos o utilidad. Entra como 5 columnas de 0 o 1", "agente"],
  ]],
  ["Lo que se predice", "se conoce al final de la quincena", [
    ["gasto_restante", "Regresión: cuánto gastará desde mañana hasta el día 15. Vacío si quebró", "soles"],
    ["quiebra", "Árbol: 1 si esa quincena se queda sin dinero antes del día 15", "si"],
  ]],
];

const Datos = {
  pintar() {
    const d = MODELO.datos, s = MODELO.separacion, k = v => v.toLocaleString("es-PE");
    $("kFilas").textContent = k(d.filas);
    $("kQuincenasDatos").textContent = k(d.quincenas);
    $("kSemillas").textContent = `${d.semillas[0]}–${d.semillas[1]}`;
    $("kQuiebraDatos").textContent = pct(d.pct_quiebra, 1);
    lectura("lOrigen", [
      `No son datos descargados de internet: los genera <b>el simulador de la Parte 1</b>.`,
      `Cada semilla es una quincena con su propio presupuesto, y la viven los <b>${d.agentes.length} agentes</b>: ${k(d.semillas[1] - d.semillas[0] + 1)} semillas × ${d.agentes.length} = ${k(d.quincenas)} quincenas.`,
      `Cada <b>fila es un día</b>: ${k(d.filas)} días en total. Hay menos de 15 por quincena porque algunas quiebran antes.`,
      `El ${pct(d.pct_quiebra, 1)} de los días son de quincenas que terminan sin dinero: las clases no están equilibradas.`]);

    // tabla de variables: un subtítulo por grupo y una fila por variable, con su rango real en los datos
    const rango = (v, tipo) => {
      const r = d.rangos[v];
      if (tipo === "agente") return `${d.agentes.length} agentes: los ${d.agentes.length} viven cada quincena`;
      if (!r) return "—";
      if (tipo === "si") return `sí en el ${pct(r.media)} de los días`;
      if (tipo === "soles") return `de S/ ${num(r.min, 0)} a S/ ${num(r.max, 0)} · promedio S/ ${num(r.media, 0)}`;
      if (tipo === "dias") return `de ${num(r.min, 0)} a ${num(r.max, 0)}`;
      return `${d.semillas[0]} a ${d.semillas[1]}`;
    };
    $("tablaVariables").querySelector("tbody").innerHTML = GRUPOS_DATOS.map(([titulo, nota, vars]) =>
      `<tr class="seccion"><td colspan="3">${titulo} <span>· ${nota}</span></td></tr>` +
      vars.map(([v, que, tipo]) => `<tr><td><code>${v}</code></td><td>${que}</td><td>${v === "numero_dia" ? "de 1 a 15" : rango(v, tipo)}</td></tr>`).join("")).join("");

    // filas de ejemplo: la misma quincena, un agente que llega y otro que quiebra
    const cols = [["semilla_base", "semilla"], ["agente", "agente"], ["numero_dia", "día"], ["saldo_inicio", "saldo"], ["referencia", "referencia"],
      ["pagos_pendientes", "pagos hoy"], ["comida_en_casa", "comida"], ["examen", "examen"], ["gasto_restante", "gasto_restante"], ["quiebra", "quiebra"]];
    const celda = (f, c) => f[c] === null ? `<span class="vacio">vacío</span>` : c === "agente" ? NOMBRE_AGENTE[f[c]]
      : ["saldo_inicio", "referencia", "pagos_pendientes", "gasto_restante"].includes(c) ? "S/ " + num(f[c], 1) : f[c];
    const tabla = $("tablaEjemplo");
    tabla.querySelector("thead").innerHTML = "<tr>" + cols.map(([, t], i) => `<th class="${i >= cols.length - 2 ? "objetivo" : ""}">${t}</th>`).join("") + "</tr>";
    tabla.querySelector("tbody").innerHTML = d.ejemplo.map(f => `<tr>${cols.map(([c], i) => `<td class="${i >= cols.length - 2 ? "objetivo" : ""}">${celda(f, c)}</td>`).join("")}</tr>`).join("");
    const [u1, u2, b1, b2] = d.ejemplo;
    lectura("lEjemplo", [
      `Las dos primeras filas son la quincena ${u1.semilla_base} con <b>${NOMBRE_AGENTE[u1.agente]}</b>; las dos últimas, la misma quincena con <b>${NOMBRE_AGENTE[b1.agente]}</b>.`,
      `El día 1 empiezan igual: S/ ${num(u1.saldo_inicio, 1)}. El día 2, ${NOMBRE_AGENTE[b2.agente].toLowerCase()} ya tiene menos: S/ ${num(b2.saldo_inicio, 1)} contra S/ ${num(u2.saldo_inicio, 1)}.`,
      `Las columnas rosadas son lo que se predice: con ${NOMBRE_AGENTE[u1.agente].toLowerCase()} la quincena llega, con ${NOMBRE_AGENTE[b1.agente].toLowerCase()} quiebra.`,
      `Cuando quiebra, <code>gasto_restante</code> queda vacío: no se sabe cuánto habría gastado. Por eso la regresión usa solo las quincenas que llegan.`]);

    // separación por semilla: una barra con la parte de entrenamiento y la de prueba
    const total = s.filas_entrenamiento + s.filas_prueba, pe = s.filas_entrenamiento / total;
    $("barraSeparacion").innerHTML = `<div class="entrena" style="width:${100 * pe}%"><b>Entrenamiento</b><span>${s.entrenamiento} · ${k(s.filas_entrenamiento)} días</span></div>
      <div class="prueba" style="width:${100 * (1 - pe)}%"><b>Prueba</b><span>${s.prueba} · ${k(s.filas_prueba)} días</span></div>`;
    lectura("lSeparacion", [
      `El modelo aprende con el ${pct(pe)} de las semillas y se evalúa con el resto, que <b>nunca vio</b>.`,
      `Se separa por semilla y no por fila: los días de una misma quincena se parecen mucho.`,
      `Si un día quedara en entrenamiento y el siguiente en prueba, el modelo "vería" la prueba y parecería mejor de lo que es.`,
      `Todos los números de las pestañas de abajo se miden en la parte de prueba.`]);
  },
};
