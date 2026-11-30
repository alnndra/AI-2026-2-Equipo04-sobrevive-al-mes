# Un día de Camila: ¿le alcanza la plata hasta fin de quincena? - Equipo 04

Trabajo Final de Agentes Inteligentes, USIL 2026-2. Todos los datos son simulados.
**Demo:** https://alnndra.github.io/AI-2026-2-Equipo04-sobrevive-al-mes/ (portal a Parte 1 y Parte 2) · **Repositorio:** https://github.com/alnndra/AI-2026-2-Equipo04-sobrevive-al-mes

**Problema y quién lo sufre.** Muchas estudiantes de Lima viven con una mesada o quincena limitada y la gastan en cosas pequeñas: un antojo, una impresión, un taxi de noche. Por separado no parecen graves, pero juntas hacen que el dinero se acabe antes de tiempo y aparecen las consecuencias reales: no almorzar o no tener el pasaje de regreso. Simulamos ese problema con Camila, una estudiante de USIL, en un simulador pixel art: cada día sale de casa, viaja en bus, mototaxi o taxi, y en cada lugar decide si acepta un gasto (necesidad, antojo o sorpresa). La semilla fija los eventos, así todas las técnicas viven exactamente los mismos días.

**Modo base.** Lo que hace quien no planea: acepta todo gasto que puede pagar y toma el bus si le alcanza.

**Técnicas comparadas.** *Parte 1 (bloque 1):* agentes reflejo, basado en modelo, basado en objetivos y basado en utilidad, con los datos en SQLite (sql.js). Se comparan con el puntaje del periodo: bienestar diario + bonos por puntualidad y por llegar al último día − penalizaciones por quedarse sin dinero.

*Parte 2 (bloque 2):* con los días que viven los cinco agentes entrenamos en `notebooks/entrenamiento.ipynb`:
- **Regresión lineal**, con KNN como comparación: predice cuánto gastará Camila desde mañana hasta el final de la quincena. Métrica: MAE.
- **Árbol de decisión**, con Random Forest y el árbol sin límite como comparación: predice si se quedará sin dinero antes del último día. Métricas: F1, recall y matriz de confusión, porque "se queda sin dinero" es la clase minoritaria (30,7 %).
- **K-Means**: agrupa las quincenas (5 000 con las semillas 1–1000) por estilo de gasto. Métrica: silueta.

**Validación.** Se separa por semilla: el 80 % de las semillas entrena y el 20 % prueba. Con las semillas 1–1000: 1–800 (53 149 días) para entrenar y 801–1000 (13 231 días), que el modelo nunca vio, para probar. La página web no vuelve a entrenar los modelos. Lee `data/modelo.json` y usa los parámetros guardados para hacer las predicciones.

## Resultados

**Parte 1:** presupuesto S/ 390, 200 quincenas por técnica. Puntaje promedio: base −41.3 · reflejo 0.5 · modelo 43.5 · objetivos 53.6 · **utilidad 64.0**. Llegan al final: 0 %, 0 %, 97 %, 88 % y 96 %.

**Parte 2** (semillas 1–1000; métricas en la prueba, semillas 801–1000):

| Técnica | Métrica | Entrenamiento | Prueba | ¿Sobreajusta? |
|---|---|---|---|---|
| Regla fija de la Parte 1 | MAE (soles) | 56.24 | 56.22 | no |
| **Regresión lineal** | MAE (soles) | 12.34 | **12.19** | no |
| KNN (k = 3) | MAE (soles) | 14.13 | 21.61 | sí |
| Árbol de decisión (profundidad 3) | F1 | 0.887 | 0.867 | no |
| Árbol sin límite (profundidad 45) | F1 | 0.998 | 0.830 | sí |
| **Random Forest (100 árboles)** | F1 | 0.998 | **0.878** | sí |
| **K-Means (K = 3)** | silueta | - | **0.562** | - |

**Lectura de los resultados.**
- **Regresión:** se equivoca en promedio 12.19 soles, frente a 56.22 de la regla fija y 21.61 del mejor KNN. Con 2000 semillas el MAE fue 11.94: el resultado es estable.
- **Clasificación:** el árbol sin límite memoriza (F1 0.998 en entrenamiento, 0.830 en prueba). El Random Forest promedia 100 árboles, reduce ese sobreajuste y es el mejor en prueba (0.878), seguido del árbol de profundidad 3 (0.867), que además se puede leer como reglas.
- **Variables que más pesan:** el dinero que queda por día (`referencia`) y quién decide; el clima y el paro casi no influyen.
- **K-Means (K = 3, silueta máxima)** encuentra tres estilos: *Equilibradas* (4 005 quincenas), *Gastadoras que se quiebran* (814, casi solo base y reflejo) y *Ahorradoras con sobrante* (181). El modelo nunca vio qué agente decidía.

Si se entrena otra vez, el notebook muestra los nuevos resultados y la web lee el modelo actualizado desde `data/modelo.json`. Las explicaciones y la tabla de este README corresponden a las semillas 1–1000; si se usan otras, hay que revisar esos valores.

## Cómo ejecutarlo

- **En línea:** abre la demo.
- **En local:** en la carpeta del repositorio ejecuta `python servidor.py` y abre `http://localhost:8765/`. La Parte 2 necesita servidor, porque el navegador no lee `data/modelo.json` con doble clic.
- **Volver a entrenar:**
  1. Instala las librerías una vez: `python -m pip install -r requirements.txt`.
  2. En la Parte 2 elige las semillas y presiona *Entrenar con estas semillas*. La página arma el CSV, `servidor.py` lo guarda en `data/` y corre el notebook completo; al terminar, la página se recarga con el modelo nuevo y muestra lo mismo que el notebook.
  3. También se puede a mano: *Solo descargar el CSV*, abrir `notebooks/entrenamiento.ipynb`, presionar *Run All* (toma el CSV más reciente de Descargas) y recargar la página.

**Estructura.**
- Páginas: `index.html` (portal), `parte1/` (el juego) y `parte2/` (datos y modelos, con gráficos interactivos en Chart.js). Las dos usan `<base href="../">` y comparten `css/`, `assets/` y `js/`; no hay copias.
- La Parte 2 empieza con la sección **Con qué se parte**: cuántos datos hay, qué significa cada variable con su rango real, cuatro filas de ejemplo y la separación entre entrenamiento y prueba. Después vienen cuatro pestañas: **Regresión**, **Árbol y Random Forest**, **Clustering** y **Comparación**. Los controles (k de KNN, profundidad y umbral del árbol, K de K-Means) cambian los gráficos en vivo, y el botón *🎲 Probar un día de prueba* pasa un día por el árbol y resalta su camino. Debajo de cada gráfico, un recuadro *¿Qué nos dice?* lo explica en guiones cortos, con los números del momento.
- Código de la Parte 2: `js/ml/datos.js` (genera el CSV), `js/ml/prediccion.js` (predice) y `js/interfaz/p2_*.js` (una pestaña por archivo) más `parte2.js`.
- Diseño: el portal y la Parte 2 usan un tema claro (`css/tema_dulce.css`). La Parte 1 conserva el tema oscuro del juego.

## Uso de herramientas de IA

Durante el desarrollo usamos Claude Code como apoyo para avanzar en algunas partes del proyecto, especialmente en la estructura de la página, la interfaz y la conexión entre componentes. También nos ayudó a generar y organizar código a partir de las ideas y las indicaciones que le dimos.

Las decisiones principales fueron tomadas por el equipo: definimos el problema que queríamos representar, las reglas de la simulación, las preguntas que analizaríamos en la Parte 2, las variables, las métricas y la forma de separar los datos para entrenar y evaluar los modelos.

En el notebook revisamos los resultados de las técnicas trabajadas y nos enfocamos en entender qué responde cada modelo y cómo interpretar sus métricas. Para la exposición, cada integrante se encargará de explicar la parte que trabajó y los resultados que obtuvo.

## Roles

| Integrante | Parte 1 | Parte 2 |
|---|---|---|
| Gonzales Cuaresma, Alondra Yamileth | Modo base y agente reflejo | Regresión lineal: revisión del entrenamiento, interpretación del MAE y comparación con la regla fija y KNN |
| Haji Taira, Yasmin Akemi | Agentes de modelo y de objetivos | Árboles de decisión y Random Forest: comparación de métricas y análisis del sobreajuste |
| Kuniyoshi Zambrano, Ashley Misae | Agente de utilidad | Clustering: revisión de K-Means, selección de K mediante la silueta e interpretación de los grupos |
