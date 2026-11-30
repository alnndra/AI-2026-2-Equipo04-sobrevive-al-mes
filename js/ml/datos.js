// archivo: datos.js, carpeta ml.
// qué hace: genera los datos de entrenamiento de la parte 2. hace vivir periodos completos a los cinco
// agentes de la parte 1 y guarda una fila por día con lo que camila sabe al despertar (antes de decidir)
// y cómo terminó ese periodo. también arma el csv y lo descarga.
// la página la usa con los botones "entrenar con estas semillas" y "solo descargar el csv" de la parte 2.
// se relaciona con: motor.js y corridas.js, que simulan los días, con prediccion.js, que usa la misma
// lista de variables para predecir, y con notebooks/entrenamiento.ipynb, que lee el csv.
// generado con ia (claude code); revisar el equipo.
"use strict";

// agentes de la parte 1 que generan los datos. los de la parte 2 no, porque usan el modelo que se entrena aquí.
const AGENTES_DATOS = ["base", "reflejo", "modelo", "objetivos", "utilidad"];
const DURACION_DATOS = 15;   // días de cada periodo

// variables de entrada: lo que el agente conoce al empezar el día, antes de cualquier decisión.
// salen del estado inicial del día (estadoInicial del motor) y de las condiciones sorteadas con la semilla.
// el agente se agrega después como columnas 0/1 (agente_base, agente_reflejo, ...).
function variablesDelDia(dia, est) {
  const c = dia.cond;
  return {
    numero_dia: est.numero,                 // qué día del periodo es
    dias_restantes: est.diasRestantes,      // cuántos días faltan después de hoy
    saldo_inicio: est.saldoInicial,         // con cuánto dinero empieza el día
    referencia: est.referencia,             // saldo entre los días que faltan, incluido hoy
    pagos_pendientes: est.parteFija,        // pasajes mínimos de hoy + almuerzo si no hay comida en casa
    comida_en_casa: c.comida_en_casa, lluvia: c.lluvia, paro: c.paro,
    entrega_impreso: c.entrega_impreso, examen: c.examen, olvido_carne: c.olvido_carne,
    bus_lleno_ida: c.bus_lleno_ida, bus_lleno_vuelta: c.bus_lleno_vuelta, taxi_no_vuelta: c.taxi_no_vuelta,
  };
}

// presupuesto de una semilla: entre 1.5 y 5 veces el gasto fijo esperado de la quincena (el mismo rango
// que los niveles ajustado, medio y holgado). sale de la semilla, así siempre es el mismo.
function presupuestoDeSemilla(semilla, catalogo) {
  const factor = 1.5 + 3.5 * mulberry32(semilla * 7919 + 13)();
  return Math.round(Motor.gastoFijoDiario(catalogo).esperado * DURACION_DATOS * factor);
}

// filas de una semilla y un agente: vive el periodo día por día y al final completa los objetivos.
function filasDeUnPeriodo(semilla, clave, catalogo) {
  const agente = AGENTES[clave], presupuesto = presupuestoDeSemilla(semilla, catalogo);
  const per = Motor.nuevoPeriodo(presupuesto, DURACION_DATOS, semilla);
  const filas = [];
  for (let n = 1; !per.terminado; n++) {
    const dia = Motor.diaDelPeriodo(per, n, catalogo);
    const est = Motor.estadoInicial(dia, per.saldo, { numero: n, duracion: DURACION_DATOS });
    const x = variablesDelDia(dia, est);   // se lee ANTES de que el agente decida nada
    const r = Simulador.resolverResto(agente, dia, est);
    Motor.registrarDia(per, r);
    filas.push({ semilla_base: semilla, agente: clave, presupuesto, ...x,
      // resultado del día: se guarda para mirar los datos, pero no es variable de entrada
      gasto_dia: r.gasto, saldo_fin_dia: r.saldoSiguiente, puntaje_dia: r.puntaje, quiebre_hoy: r.quiebre ? 1 : 0 });
  }
  // objetivos: se conocen solo al terminar el periodo
  const llego = per.diaQuiebre ? 0 : 1;
  filas.forEach((f, i) => {
    f.llego = llego;
    // gasto de mañana hasta el final. si quebró, ese gasto no se puede observar y queda vacío
    f.gasto_restante = llego ? Math.round(filas.slice(i + 1).reduce((s, g) => s + g.gasto_dia, 0) * 100) / 100 : "";
    f.quiebra = llego ? 0 : 1;   // 1 si este periodo termina sin dinero antes del último día
  });
  return filas;
}

// todas las filas de un rango de semillas, para los cinco agentes.
function generarFilas(desde, hasta, catalogo) {
  const filas = [];
  for (let s = desde; s <= hasta; s++) for (const clave of AGENTES_DATOS) filas.push(...filasDeUnPeriodo(s, clave, catalogo));
  return filas;
}

// convierte las filas en texto csv: la primera línea son los nombres de las columnas.
function filasACsv(filas) {
  const cols = Object.keys(filas[0]);
  return [cols.join(","), ...filas.map(f => cols.map(c => f[c]).join(","))].join("\n") + "\n";
}

// descarga un texto como archivo desde el navegador.
function descargarTexto(nombre, texto) {
  const url = URL.createObjectURL(new Blob([texto], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
