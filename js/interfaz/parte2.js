// archivo: parte2.js, carpeta interfaz.
// qué hace: arranca la página de la parte 2: abre la base de datos y lee el catálogo, conecta los botones
// "entrenar con estas semillas" (manda el csv a servidor.py, que corre el notebook) y "solo descargar el csv",
// espera data/modelo.json y prepara las
// pestañas (regresión, árbol, clustering y comparación). cada pestaña se dibuja la primera vez que se abre, y la tabla de comparación cada vez que se abre.
// se relaciona con: parte2/index.html, datos.js de ml y los archivos p2_*.js de la interfaz.
// generado con ia (claude code); revisar el equipo.
"use strict";

// cede el turno al navegador para que pinte la barra de progreso entre tanda y tanda.
const respirar = () => new Promise(r => setTimeout(r, 0));

// ===== datos de entrenamiento =====
// genera las filas de las semillas elegidas por tandas de 25, para que la página no se congele.
async function generarCsv() {
  const desde = Math.max(1, +$("mlDesde").value || 1), hasta = Math.max(desde, +$("mlHasta").value || desde);
  $("progresoDatos").hidden = false; $("listoDatos").hidden = true;
  const filas = [];
  for (let s = desde; s <= hasta; s += 25) {
    $("progresoDatos").firstElementChild.style.width = (100 * (s - desde) / (hasta - desde + 1)) + "%";
    await respirar();
    filas.push(...generarFilas(s, Math.min(hasta, s + 24), CATALOGO));
  }
  $("progresoDatos").hidden = true;
  return { csv: filasACsv(filas), dias: filas.length };
}
const avisar = (texto, bien = true) => { $("listoDatos").hidden = false; $("listoDatos").className = "chip " + (bien ? "ok" : "mal"); $("listoDatos").textContent = texto; };
// el botón entrenar solo se enciende si la página se abrió con servidor.py (se comprueba al arrancar).
let HAY_SERVIDOR = false;
const botones = activos => { $("btnDatos").disabled = !activos; $("btnEntrenar").disabled = !activos || !HAY_SERVIDOR; };
// pregunta a servidor.py si está; en github pages o con otro servidor la respuesta no llega y queda apagado.
async function buscarServidor() {
  try { const r = await fetch("entrenar"); HAY_SERVIDOR = r.ok && (await r.json()).servidor === true; } catch (e) { HAY_SERVIDOR = false; }
  $("btnEntrenar").title = HAY_SERVIDOR ? "" : "Solo funciona si abres la página con python servidor.py";
  $("avisoServidor").textContent = HAY_SERVIDOR ? "Servidor de entrenamiento conectado: el botón Entrenar corre el notebook."
    : "Entrenar solo funciona en tu computadora: abre la página con python servidor.py. Aquí, los modelos ya vienen entrenados.";
  $("avisoServidor").classList.toggle("activo", HAY_SERVIDOR);
}

// solo descarga el csv: después hay que correr el notebook a mano y recargar.
$("btnDatos").onclick = async () => {
  botones(false);
  const { csv, dias } = await generarCsv();
  descargarTexto("datos_entrenamiento.csv", csv);
  avisar(`✔ ${dias.toLocaleString("es-PE")} días descargados · ahora Run All en el notebook`);
  botones(true);
};

// entrena: manda el csv a servidor.py, que lo guarda en data/ y corre el notebook. al terminar, recarga.
$("btnEntrenar").onclick = async () => {
  botones(false);
  const { csv, dias } = await generarCsv();
  const inicio = Date.now(), reloj = setInterval(() => avisar(`⏳ entrenando con ${dias.toLocaleString("es-PE")} días · ${Math.round((Date.now() - inicio) / 1000)} s`), 500);
  try {
    const r = await fetch("entrenar", { method: "POST", body: csv, headers: { "Content-Type": "text/csv" } });
    clearInterval(reloj);
    if (r.status === 404 || r.status === 501) throw new Error("sin servidor");
    const res = await r.json();
    if (!res.ok) { avisar("✘ el notebook dio un error: revisa la terminal de servidor.py", false); console.warn(res.error); botones(true); return; }
    avisar(`✔ entrenado en ${res.segundos} s · recargando`);
    setTimeout(() => location.reload(), 800);
  } catch (e) {
    clearInterval(reloj);
    avisar("✘ para entrenar desde aquí, abre la página con python servidor.py. O usa Solo descargar el CSV y corre el notebook", false);
    botones(true);
  }
};

// ===== pestañas =====
const MODULOS = { panelRegresion: Regresion, panelArbol: Arbol, panelCluster: Clustering, panelComparacion: Comparacion };
const dibujadas = new Set();
function abrirPestana(boton) {
  document.querySelectorAll(".p2-pestanas button").forEach(b => {
    b.setAttribute("aria-selected", b === boton);
    $(b.dataset.panel).hidden = b !== boton;
  });
  const panel = boton.dataset.panel;
  // la comparación siempre se rehace porque depende de los controles de las otras pestañas
  if (!dibujadas.has(panel) || panel === "panelComparacion") { MODULOS[panel].pintar(); dibujadas.add(panel); }
}

// ===== arranque =====
(async function iniciarParte2() {
  botones(false);
  await BD.iniciar();
  CATALOGO = BD.leerCatalogo();
  $("chipBD").textContent = BD.modo === "sqlite" ? "SQLite (sql.js)" : "base en memoria";
  $("chipBD").classList.add("ok");
  await buscarServidor();
  botones(true);   // generar y entrenar no necesitan el modelo

  const modelo = await MODELO_LISTO;
  if (!modelo) {
    $("chipModelo").textContent = "⚠ no cargó data/modelo.json: abre la página con un servidor";
    $("chipModelo").classList.add("mal");
    return;
  }
  // si el json lo escribió una versión anterior del notebook, le faltan datos: se avisa en vez de fallar
  if (modelo.version !== VERSION_MODELO) {
    $("chipModelo").textContent = "⚠ data/modelo.json es de un notebook anterior: cierra el notebook sin guardar, ábrelo de nuevo y Run All";
    $("chipModelo").classList.add("mal");
    $("avisoVersion").hidden = false;
    return;
  }
  $("chipModelo").textContent = `modelo: entrena ${modelo.separacion.entrenamiento} · prueba ${modelo.separacion.prueba}`;
  $("chipModelo").classList.add("ok");
  if (typeof Chart === "undefined") $("chipModelo").textContent += " · ⚠ no cargó la librería de gráficos";
  else { Chart.defaults.color = C.suave; Chart.defaults.font.family = getComputedStyle(document.body).fontFamily; }
  Datos.pintar();   // la sección de los datos, arriba de las pestañas
  for (const m of [Regresion, Arbol, Clustering]) m.iniciar();
  document.querySelectorAll(".p2-pestanas button").forEach(b => (b.onclick = () => abrirPestana(b)));
  abrirPestana(document.querySelector(".p2-pestanas button"));
})();
