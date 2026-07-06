# Finscopio · Handoff de mejoras de diseño y usabilidad

> **Estado: implementado y verificado el 2026-07-06.** Todos los ítems P0, P1 y P2 se aplicaron y se validaron con capturas del reporte NVDA en vivo. Dos matices: el filtro de relevancia de noticias se aplicó también al feed de Yahoo (no solo Finnhub) con red de seguridad si quedan menos de 3 titulares, y el rebalance de columnas (ítem 9) se hizo en la vista Timing (calendario y noticias a la izquierda, técnico y opciones a la derecha). En Fundamental se dejó el orden original porque la limpieza de insiders ya redujo la diferencia de alturas.

Auditoría hecha sobre la app corriendo en local (reporte NVDA, escritorio, tema claro), revisando pantalla real más código. Prioridades: P0 rompe confianza o funcionalidad, P1 fricción real, P2 pulido.

Durante la auditoría se agregó soporte de **deep links**: `/?t=NVDA` abre el reporte y `&v=timing` abre la segunda vista. El parámetro `z` (zoom CSS) existe solo como ayuda de QA, se puede quitar sin costo.

---

## P0 · Corregir ya

### 1. El precio del KPI sale truncado ("$19..." en vez de $194.83)
- **Dónde:** `frontend/src/App.jsx`, componente `KpiCard`.
- **Causa:** el valor tiene clase `truncate` y el sparkline reserva `w-20/w-24` fijos. Con precios de 6 caracteres el número más importante de la página queda cortado.
- **Fix:** quitar `truncate` del valor del precio, dejar que el sparkline ceda espacio (`flex-1 min-w-0` en el contenedor de texto y ocultar el spark bajo `lg:` si no cabe) o bajar el tamaño de fuente con `text-lg` en anchos medios.
- **Aceptación:** con NVDA (~$195) y BRK.A (~$700,000) el precio se ve completo en 1280px y 1440px.

### 2. Titulares irrelevantes contaminan el sentimiento
- **Dónde:** `backend/app/services/news_sentiment.py`, pool de Finnhub.
- **Causa:** `company-news` de Finnhub devuelve notas de mercado etiquetadas al ticker pero ajenas (en NVDA aparecieron Walmart, Bitcoin, SpaceX y Opendoor). El score "Positivo 70/100" queda impulsado por noticias de otras empresas.
- **Fix:** filtrar el pool a titulares que contengan el ticker o tokens del nombre de la empresa (pasar `info['shortName']` al servicio). Los items de Yahoo se quedan siempre. Si el filtro deja menos de 8, completar con los de Yahoo sin filtrar.
- **Aceptación:** en el reporte de NVDA no aparecen titulares cuyo sujeto sea otra empresa, y `news_sample` refleja solo lo filtrado.

### 3. La lista de insiders es ruido (grants a $0.00) y la señal se contradice
- **Dónde:** `backend/app/services/insiders.py` y `FundamentalsView.jsx`.
- **Causa:** los "Stock Award(Grant) at price 0.00" dominan la lista. El chip decía "Venta neta de insiders" con "0 compras · 1 ventas" mientras se ven 5 grants grises.
- **Fix:** excluir grants/awards de la lista visible (o agruparlos en una línea "N otorgamientos de acciones"), calcular la señal solo con compras y ventas reales, y con menos de 3 transacciones reales mostrar "Señal débil" en tono slate en vez de compra/venta neta.
- **Aceptación:** ningún grant en la lista principal y el chip nunca afirma venta o compra neta con muestra menor a 3.

### 4. Entidades HTML sin decodificar en StockTwits
- **Dónde:** `backend/app/services/news_sentiment.py`, `_fetch_stocktwits`.
- **Causa:** el body llega con entidades ("S&amp;P 500").
- **Fix:** `html.unescape(body)` antes de recortar.
- **Aceptación:** "S&P 500" se lee correctamente en la tarjeta.

---

## P1 · Usabilidad

### 5. Eventos pasados en "Calendario y catalizadores"
El ex-dividendo y el pago de dividendo ya ocurridos aparecen primero con chip "reciente", en una sección que promete catalizadores próximos. Filtrar `days_until < -5` en `calendar_events.py`, y los pasados que queden moverlos al final con chip "pasado". El próximo earnings debería ser siempre la primera fila.

### 6. Tesis del perfil Conservador contradice el número
Con el precio bajo la SMA 50, la entrada calculada es el precio actual pero la tesis fija dice "entrada en retroceso hacia la media de 50 días". Además Conservador y Agresivo pueden dar la misma entrada. En `recommendation.py`: si `sma50 > price`, usar `price * 0.97` como entrada conservadora y generar la tesis según el caso (retroceso vs precio actual). Aceptación: la tesis siempre describe el nivel que se muestra y la entrada conservadora es menor o igual que la agresiva.

### 7. Tarjeta "Sentimiento con IA" miente antes del primer reporte
En el estado inicial dice "Inactivo · pega tu API key" aunque Claude esté configurado, porque el estado se deriva del último reporte. Exponer `claude_active` en `/api/health` y leerlo al montar la app, o cambiar el copy del estado sin reporte a "Se activa al generar un reporte".

### 8. Datos de opciones con ceros de Yahoo
"Put/Call (open interest): N/D" como stat grande y strikes con "OI 0" (Yahoo reporta OI en cero intradía). Ocultar la stat cuando sea null y omitir "OI" del renglón cuando sea 0, mostrando solo volumen.

### 9. Desequilibrio de columnas en ambas vistas
La columna izquierda termina mucho antes que la derecha (Fundamental: gran hueco bajo "Empresa rentable"). Opción barata: en Fundamental mover "Mapa competitivo" a la izquierda bajo el perfil y dejar insiders solo a la derecha. En Timing, mover "Flujo de opciones" a la derecha bajo noticias.

---

## P2 · Pulido y accesibilidad

10. **Contraste:** `text-slate-400` sobre blanco (~2.8:1) falla WCAG AA en textos de metadatos (timestamps, bylines). Subir a `text-slate-500` el texto informativo y reservar 400 para labels uppercase cortos.
11. **Targets táctiles:** el botón ⓘ mide 20px. Envolverlo con padding táctil (`p-2 -m-2`) para llegar a ~40px sin cambiar el visual.
12. **Daltonismo:** los puntos de sentimiento (verde/rojo) son el único diferenciador en noticias. Añadir signo +/- o forma distinta junto al punto.
13. **Focus visible:** los botones de navegación no tienen `focus-visible:ring`. Añadir anillo estándar a SideItem, tabs y chips.
14. **Nombres largos en tabla de competidores:** "Advanced Micro Devices, Inc." rompe a dos líneas y desalinea filas. `truncate max-w-[16ch]` en el nombre.
15. **Higiene de código:** la key del tono `indigo` en `ui.jsx` ahora pinta azul (renombrar a `blue` en Badge/Bar y sus usos). Los gradientes SVG de `Sparkline` y `LogoMark` repiten ids en la misma página, funciona pero conviene sufijo por instancia.
16. **Copy:** KPI "Señal" es vago, mejor "Recomendación". Chip "reciente" en eventos pasados, mejor "pasado". En la tabla de competidores el header "CREC. INGRESOS" cabe mejor como "CREC. YOY".

---

## Qué NO tocar

- La estructura de dos vistas y el orden de tarjetas funciona: pregunta de negocio primero, timing después.
- Los chips de drivers del score (transparencia del rating) son el diferenciador del producto.
- La pantalla de carga con checklist comunica el trabajo real del backend.
- Los paneles ⓘ por sección resuelven la jerga sin saturar la UI.
