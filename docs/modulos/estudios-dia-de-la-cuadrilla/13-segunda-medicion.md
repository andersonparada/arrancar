# 13. Segunda medición de El día de la cuadrilla (2026-12-23)

Con las correcciones de PL-DIA-10. Los minutos son estimados; los toques y los tiempos del sistema, medidos en un celular simulado.

## Tiempos

MEDIDO en Chromium 1248 sin pantalla con táctil, a 360x740 y 390x844. No se usó un teléfono real. Máquina de 22 núcleos, carga de 4.6 a 8.2 con otros agentes.

Sistema con red lenta simulada (2 s de latencia, 50 kB/s, sin caché ni service worker), 5 intentos, mediana / peor:
- Carga en frío hasta poder elegir cuadrilla (270 kB): 22.8 s / 23.4 s.
- Elegir cuadrilla hasta ver la pantalla: 2.48 s / 2.87 s.
- Guardar: 4.86 s / 4.90 s. El doble toque mandó una sola petición las 5 veces.

Toques contados (con la cuadrilla ya recordada; sumar 2 toques la primera vez):
| Flujo | Toques | Dígitos | Pantallas y desplazamiento | Estimado de captura | Meta |
|---|---|---|---|---|---|
| Día repetido con horas y cantidades | 11 | 7 | 1 pantalla de 4.4 altos | unos 37 s (60 s con carga en frío) | 1 min: cumple justo en frío |
| Día repetido dejando cantidades pendientes | 5 | 2 | 1 pantalla | menos de 25 s | 1 min |
| Propuesta, 30 personas, 6 labores, 2 faltan, horas y total del grupo | 17 | 8 | 1 pantalla | unos 50 s (75 s en frío) | 3 min: cumple |
| Desde cero, 6 labores con siembra y lote, 30 personas | 61 (25 son nombres) | 8 | 1 pantalla, mucho desplazamiento | unos 2.8 min (3.2 en frío) | 4 min: cumple |
| Cantidad distinta por persona, 30 a destajo | 36 (29 son «Siguiente») | 60 | 1 pantalla | unos 2.75 min | 5 min: cumple |
| Faltas y horas (medio día, permiso, falta, 2 h extra) | 15 | 3 | 1 pantalla | no se estimó aparte | sin meta |
| Elegir siembra y lote, por labor nueva | 2 | 0 | dentro de la tarjeta | unos 3 s | sin meta |
| Corregir una cantidad | 5 | 2 | 1 pantalla | unos 15 s | sin meta |
| Anular | 4 más el motivo | 35 letras | ventana | no se estimó | sin meta |

ESTIMADO (ninguna persona lo midió ni se comparó con la hoja): 1.5 s por toque conocido, 3 s por buscar un nombre entre 30, 0.5 s por dígito, 1 s por alto de pantalla desplazado (supuesto: unas 12, 13 y 30 pantallas en los tres primeros flujos), 5 s por persona en cantidades, más los 4.9 s de guardar. El desplazamiento que registra el guion está inflado y no se usó tal cual.

RESULTADOS POR FLUJO:
| Flujo | Resultado |
|---|---|
| Propuesta y día repetido; la cuadrilla se recuerda al recargar | Bien |
| 30 personas y 6 labores; las faltas salen solas de las tarjetas | Bien |
| Desde cero; falta de lugar bloquea Guardar y dice cuál | Bien (una tarjeta sin personas se descarta al guardar) |
| Faltas, medio día con causa, permiso, horas extra, nadie trabajó | Bien en los datos; errores de pantalla en hallazgos |
| Cantidad por persona (suma 1365 = 31..60 en la base) | Bien |
| Siembra y lote | Bien |
| Corregir y anular (motivo mínimo de 10 letras; anula sus 6 labores en Cultivos) | Bien |
| Dinero de hora, destajo y día revisado contra la base | Bien |
| Cantidad rara, negativa (bloquea), en blanco (avisa), fecha futura y fuera de vigencia | Bien |
| Sin conexión, respuesta perdida (misma clave, sin duplicar), cambiar y reintentar (sale «Abrir y comparar») | Bien |
| Borrador: cerrar tarjeta, recargar, «Seguir donde me quedé» | Bien, salvo recargar antes de 15 s |
| Sesión vencida | Error |
| Cultivos y Contabilidad apagados (juntos): sin siembras, no crea labores, el menú pasa a Planilla | Bien |
| Permisos: caporal y «solo anotar» (403 en labores, planillas, trabajadores; sin precios ni sueldos en la pantalla del día) | Bien |
| Modo oscuro | Bien |
| Teclado y foco | Orden y foco visibles; la barra tapa el elemento enfocado |

## Diez cuadrillas a la vez

Diez caporales guardando a la vez POR LA API (no diez navegadores), cada uno con su sesión, cuadrilla de 30 con 2 faltas y 6 labores. Tres rondas seguidas (fechas 10, 11 y 12 de diciembre):
| Ronda | Carga (1/5/15 min) | Mediana | Peor | Menor | Respuestas |
|---|---|---|---|---|---|
| 1 | 5.91 / 6.56 / 7.66 | 1074 ms | 1467 ms | 640 ms | 10 x 201 |
| 2 | 5.91 / 6.56 / 7.66 | 612 ms | 841 ms | 378 ms | 10 x 201 |
| 3 | 5.91 / 6.56 / 7.66 | 708 ms | 994 ms | 425 ms | 10 x 201 |
Por fecha: 10 días, 300 asistencias, 280 renglones, 280 novedades y 60 labores en Cultivos con 60 números distintos. Cada renglón coincide con lo enviado (persona, forma, cantidad y horas). Dinero de hora y destajo: 22,635.00 esperado y guardado en cada ronda. Deadlocks: 0. Números de labor repetidos: 0. Personas con más de un día en una fecha: 0. La misma clave enviada dos veces a la vez devuelve el mismo día. Dos claves a la vez para la misma cuadrilla y fecha: una 201 y otra 422 dia_ya_anotado.

## Hallazgos

- **Alta.** En celular se pierde el toque en «Ponerles lo mismo» cuando el botón está en la parte baja. Al tocarlo, la casilla pierde el foco, la barra vuelve a quedar fija encima del botón antes del clic y no pasa nada: las cantidades siguen vacías y el número queda en la casilla. Se esperaba que se aplicara. No mandó ningún guardado accidental. Visto en Chromium con táctil emulado, falta confirmarlo en teléfono. _Pasos:_ 360x740, abrir «Corte · por caja», desplazar hasta que «Ponerles lo mismo» quede a 500 px o más del borde superior, escribir en «Misma cantidad a todos» y tocar el botón. Con el botón a 350 o 480 px se aplica; a 500, 560, 640 o 690 px no. Causa probable en BarraDeGuardar.vue: max-lg:group-has-[input[inputmode=decimal]:focus]/dia:static. Capturas 55 y 56.
- **Media.** Con una tarjeta abierta, tocar la cabecera de la siguiente deja al usuario al final de la lista de la nueva: su cabecera queda unos 1,500 px arriba, sin ver lugar ni cantidades. Se esperaba ver la cabecera de la tarjeta tocada. Se repite en cada labor. _Pasos:_ Cuadrilla 1, abrir Riego (o Limpia) y tocar «Corte · por caja»; luego tocar «Ensarte · por sarta». Posición medida de la cabecera: -1532 px y -1510 px. Captura 07b-al-abrir-ensarte-con-otra-abierta-360.png.
- **Media.** La barra de abajo ocupa de 256 a 300 px (35 a 41 % de 360x740; 30 % de 390x844) cuando hay avisos. Tapa las opciones de lugar al abrir una tarjeta, la pregunta del medio día y el botón «Hizo horas extra» del menú de la persona, que parece no existir. _Pasos:_ 390x844, elegir cuadrilla con horas pendientes y tocar el primer nombre: la barra empieza en y=588 y «Hizo horas extra» está en y=648. Capturas 34-menu-persona-tapado-390.png, 02 y 43.
- **Media.** Una fecha anterior al primer día anotado se trata como «Primer día de esta cuadrilla», aunque la cuadrilla tiene días posteriores. Si comparte finca y grupo, lista 300 personas sin marcar (18,520 px de alto). Se esperaba la gente de la cuadrilla. Afecta a quien pasa el cuaderno atrasado. _Pasos:_ Cuadrilla 2 (días 19, 21, 22 y 23), poner fecha 16/12: «¿Quién vino? 0 de 300». Con «Cuadrilla nueva» (día 23), poner 22/12: dice «Es el primer día de esta cuadrilla». Captura 22-fecha-sin-dias-previos-390.png.
- **Media.** Sesión vencida: la pantalla salta sola a iniciar sesión sin ningún mensaje y al entrar lleva a Inicio, no al día. El §11.3 pide «Vuelva a entrar. Lo último guardado en el borrador es de las …». Lo escrito después del último borrador se pierde. _Pasos:_ Capturar un día, dejar vencer la sesión (se borraron las cookies) y seguir escribiendo: el PUT del borrador responde 401 y redirige a /iniciar-sesion. Capturas 61 y 62.
- **Media.** Una falta marcada se pierde al recargar antes de 15 segundos sin haber cerrado una tarjeta: vuelve «30 de 30» y no ofrece borrador. Ya estaba anotado como pendiente en §19.16. _Pasos:_ Cuadrilla 3, marcar a Byron como «Faltó», esperar 3 s y recargar. No se envió ningún borrador. Captura 58.
- **Baja.** La barra muestra «Poner las horas» bajo mensajes que no son de horas. Con «Nadie trabajó» el botón queda y no hace nada. Con un lugar pendiente aparece bajo «Diga dónde se hizo…». _Pasos:_ Cuadrilla 5, «Nadie trabajó» y tocar «Poner las horas»: la pantalla no cambia. Captura 41-nadie-trabajo-390.png.
- **Baja.** Al tocar «Hizo horas extra» el foco no pasa a la casilla de horas (queda en el cuerpo de la página) y el menú de la persona no se cierra al elegir. Ya anotado como pendiente. _Pasos:_ Tocar un nombre y luego «Hizo horas extra». Captura 35-horas-extra-390.png.
- **Baja.** «No Dónde» queda al fondo de la tarjeta: con Cultivos apagado el campo «¿Dónde? (opcional)» sale después de las 30 personas. El botón «Dejar como trabajo general», que la barra manda tocar, también. Además, a una tarjeta que nunca tuvo lugar se le dice «el lugar donde se hizo ya está cerrado». _Pasos:_ Apagar Cultivos y agregar una labor (captura 78). Para el segundo caso: borrador con «Falta decir dónde» y reabrirlo sin siembras (simulado cambiando la respuesta de /pantalla a siembras vacías; capturas 90 y 91).
- **Baja.** La cuenta de la barra no dice los permisos: «28 vinieron, 1 faltó» sobre 30 personas. El resumen ya guardado sí dice «Con permiso». _Pasos:_ Marcar un «Pidió permiso», un «Faltó» y un «Medio día». Capturas 38 y 39.
- **Baja.** Teclado: el elemento enfocado queda escondido detrás de la barra fija, también en escritorio de 1366x768. Escape no cierra el menú de la persona. _Pasos:_ Abrir Corte con Enter y tabular: el primer radio de siembra recibe el foco bajo la barra. Captura 71-escritorio-foco-siembra.png.
- **Baja.** Concordancia en la pestaña Costos de la siembra: «Falta pagar en la planilla 241 labores». _Pasos:_ Cultivos, Ciclos, Tabaco 2026, pestaña Costos. Captura 83-ciclo-costos-390.png.
- **Informativo.** Menores de PL-DIA-9 en pantalla. (1) Falta decir dónde sin control: resuelto, hay botón, con el reparo de ubicación y texto de arriba. (2) Desglose con Q0.00 frente a «Sin calcular»: resuelto, todo dice «Sin calcular». (3) Dos nombres para el costo: en la ficha solo se ve «Costo registrado»; no vi «Costo real del ciclo». (4) «Faltan los porcentajes de cuotas patronales y prestaciones»: resuelto. (5) «costo por unidad»: resuelto. (6) Labor siempre general: escogida «Trabajo general» el 13, el 14 vuelve así sin preguntar, 0 toques. (7) Anular dice que también anula las labores en Cultivos, y no lo dice con Cultivos apagado: resuelto. (8) Prueba de que la tarjeta pasa enSiembra: existe en pantalla-del-dia.prueba.ts (leída, no corrida).

## Sin probar

- Teléfono real: teclado abierto, nombres largos, selección al tocar, fecha en formato día/mes y el toque perdido de «Ponerles lo mismo»
- Tiempos con una persona y comparación contra la hoja o el cuaderno
- Diez navegadores a la vez (la simultaneidad se midió por la API) y tres rondas separadas en el tiempo (fueron seguidas, con la misma carga)
- Aplicación instalada con service worker (se bloqueó) y red 3G real
- Persona ya incluida en una planilla (candado al corregir), planilla aprobada, meses cerrados y el motivo obligatorio al corregir
- Alta rápida de persona, «Agregar a alguien», prestados, asueto y descanso
- Contabilidad apagado con Cultivos prendido (solo se apagaron juntos)
- Nombre «Costo real» en el reporte Hoja de costo y en el cierre de ciclo: aparece en el código, no se vio en pantalla
- Recibo, libro de salarios, imprimir y exportar (la pantalla del día no tiene; los demás no eran de este paso)
- «Cada uno en lo suyo», pantes y cables (PL-DIA-9b)
- No se escribieron ni corrieron pruebas Vitest porque el encargo era medir sin cambiar el código; el toque perdido y la posición al abrir otra tarjeta necesitan una prueba en navegador
- Entorno limpiado: procesos propios detenidos (API, PWA y guion), base arrancar_medicion borrada, puertos 3190 y 5190 libres; no se tocó 3100, 5180 ni los contenedores
