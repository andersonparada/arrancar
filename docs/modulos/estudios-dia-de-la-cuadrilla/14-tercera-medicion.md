# 14. Tercera medición de El día de la cuadrilla (2026-12-23)

Con PL-DIA-10b. Sin hallazgos altos ni medios. Los minutos son estimados; los toques y los tiempos del sistema, medidos en un celular simulado.

## Tiempos

Tercera medición (2026-12-23). Chromium 1248 sin pantalla, con táctil emulado a 360x740 y 390x844. No se usó un teléfono real. Base propia arrancar_medicion (puerto 5434), API en 3190 y PWA en 5190. Máquina con otros agentes, carga de 1 a 9.

MEDIDO, sistema con red lenta simulada (2 s de latencia, 50 kB/s, sin caché ni service worker), sobre la compilación de producción servida con vite preview, mediana / peor:
- Carga en frío hasta poder elegir cuadrilla (278 kB), 5 intentos: 22.9 s / 22.9 s (antes 22.8 / 23.4).
- Elegir cuadrilla, 5 intentos: 2.37 s / 2.83 s.
- Guardar solo asistencia, 5 intentos: 2.50 s / 4.53 s. Con 6 labores, 2 intentos: 4.89 s y 4.90 s.
- Doble toque en Guardar: una sola petición las 5 veces.

Toques y dígitos CONTADOS (cuadrilla ya recordada; 2 toques más la primera vez). Tiempos de captura ESTIMADOS con 1.5 s por toque, 3 s por buscar un nombre entre 30, 0.5 s por dígito, 1 s por alto de pantalla desplazado (desplazamiento supuesto, no medido), 5 s por persona en cantidades y 4.9 s de guardar. Ninguna persona lo midió ni se comparó con la hoja.
| Flujo | Toques | Dígitos | Estimado | Meta |
|---|---|---|---|---|
| Día repetido con horas y cantidades | 11 (12 si se usa «Faltan cantidades») | 7 | unos 33 s; 58 s con carga en frío | 1 min: cumple justo en frío |
| Día repetido dejando cantidades pendientes | 5 | 2 | unos 20 s | 1 min |
| Propuesta, 30 personas, 6 labores, 2 faltan, horas y total del grupo en 2 labores | 15 | 10 | unos 50 s; 75 s en frío | 3 min: cumple |
| Desde cero (fecha sin días previos, «Marcar a todos»), 6 labores con siembra y lote | 62 (25 son nombres) | 7 | unos 2.8 min; 3.2 en frío | 4 min: cumple |
| Cantidad distinta por persona, 30 a destajo | 37 (29 son «Siguiente») | 60 | unos 2.8 min | 5 min: cumple |
| Faltas y horas (medio día, permiso, falta, 2 h extra) | 14 | 3 | unos 35 s | sin meta |
| Elegir siembra y lote, por labor nueva | 2 | 0 | unos 3 s | sin meta |
| Corregir una cantidad (desde «Abrir lo guardado») | 4 | 2 | unos 13 s | sin meta |
| Anular | 4 más el motivo (mínimo 10 letras) | - | no se estimó | sin meta |

## Diez cuadrillas a la vez

Diez caporales guardando a la vez POR LA API, cada uno con su sesión, cuadrilla de 30 (2 faltan) y 6 labores. Tres rondas separadas en el tiempo:
| Ronda (fecha) | Carga 1/5/15 min | Mediana | Peor | Menor | Respuestas |
|---|---|---|---|---|---|
| 1 (10 dic) | 5.26 / 6.43 / 6.83 | 1056 ms | 1629 ms | 652 ms | 10 x 201 |
| 2 (11 dic) | 3.90 / 3.58 / 5.07 | 851 ms | 1174 ms | 540 ms | 10 x 201 |
| 3 (12 dic) | 1.45 / 2.22 / 3.60 | 856 ms | 1172 ms | 496 ms | 10 x 201 |

Por fecha: 10 días, 300 asistencias, 280 renglones, 280 novedades y 60 labores en Cultivos con 60 números distintos. Cada renglón coincide con lo enviado (persona, cantidad y horas). Dinero de hora y destajo: Q22,635.00 esperado y guardado en cada ronda. Deadlocks: 0. Números de labor repetidos: 0. Personas con más de un día en una fecha: 0. La misma clave enviada dos veces a la vez devuelve el mismo día. Dos claves distintas para la misma cuadrilla y fecha dan una 201 y otra 422 dia_ya_anotado.

Además, esta vez DIEZ NAVEGADORES tocando «Guardar» a la vez (13 dic, carga 1.43 / 2.36 / 3.71, sin red lenta): mediana 1.16 s, peor 1.43 s, sin errores; 10 días, 300 asistencias, 280 renglones y 60 labores con 60 números.

## Hallazgos

- **Comprobación: corregidos.** Los hallazgos del estudio 13, comprobados uno por uno en el navegador.
1 (Alta, toque en «Ponerles lo mismo»): corregido; se aplicó a todas las alturas probadas en 360 y 390.
2 (salto al abrir otra tarjeta): corregido; la cabecera queda en y=68 en 7 cambios seguidos.
3 (barra alta): corregido; 184 px con horas pendientes, 204 con lugar pendiente; el menú de la persona y «Hizo horas extra» se ven.
4 (fecha atrasada): corregido; 0 de 30 sin marcar (0 de 12 en la cuadrilla nueva) con explicación.
5 (sesión vencida): corregido; dice la hora del último borrador, vuelve a la cuadrilla y conserva el 12; lo escrito después se pierde, como está documentado.
6 (falta al recargar a los 3 s): corregido.
7 («Poner las horas» bajo otros mensajes): corregido.
8 (foco en horas extra y menú): corregido.
9 («¿Dónde?» al fondo y lugar cerrado sin haberlo tenido): corregido.
10 (permisos en la cuenta): corregido.
11 (foco tapado y Escape): corregido; ningún elemento del día quedó tapado en 1366 ni en 360.
12 (concordancia): corregido, «Faltan 191 labores por pagar».
- **Comprobación: flujos.** Bien: propuesta y día repetido; desde cero; 30 personas y 6 labores; faltas, permiso, medio día, horas extra y «Nadie trabajó»; destajo por persona (1365 cajas = Q5,460.00); total del grupo (1000 cajas = Q4,000.00; 2400 sartas = Q3,600.00); 4,5 guardado como 4.50 = Q18.00; siembra y lote; corregir y anular (anula sus 6 labores y las novedades); sin conexión; respuesta perdida (misma clave, sin duplicar); cambio antes de reintentar y día anotado por otro («Abrir y comparar»); borrador; fecha futura, fuera de vigencia y vacía; dos labores que no caben en el día (avisa junto a cada persona); modo oscuro (celular y escritorio); Contabilidad apagado con Cultivos prendido (crea labores); Cultivos apagado (sin labores nuevas, menú en Planilla, anular no las menciona); caporal y «solo anotar» (403 en labores, precios, planillas, trabajadores, cuadrillas y novedades; /sin-permiso en pantalla; sin montos en la pantalla del día).
Menores de PL-DIA-9: falta decir dónde tiene control; cuotas y prestaciones dicen «Falta configurar»; el aviso de porcentajes y «costo por unidad» están bien; «Trabajo general» escogido vuelve al día siguiente sin preguntar; anular nombra Cultivos solo si está activo. En la pestaña Costos solo se ve «Costo registrado».
- **Baja.** Cantidad en cero o negativa: se bloquea Guardar, pero el mensaje habla de formato («Revise los números de Corte · por caja: se escriben como 12 o 12.50») y no dice que debe ser mayor que cero. Quien escribe 0 porque alguien no hizo nada no sabe que debe dejarlo en blanco. _Pasos:_ Día de una cuadrilla, abrir «Corte · por caja», escribir 0 o -5 en una persona. Se esperaba «escriba más de cero o déjelo en blanco». Captura 58d-cero-360.png.
- **Baja.** «Faltan cantidades» de la barra no lleva a la labor, solo al texto del final del día. «Poner las horas» sí lleva a la casilla. Para llenar hay que tocar después la tarjeta. _Pasos:_ Cuadrilla 1 con propuesta, poner las horas y tocar «Faltan cantidades». Captura 04-faltan-cantidades-360.png.
- **Baja.** «Así quedó guardado» (Abrir y comparar) lista a la gente guardada («…: vino») sin marcar en qué difiere de lo que tiene el caporal. Con 30 personas hay que buscar la diferencia a mano. Solo revisé la parte de la gente visible al abrir. _Pasos:_ Guardar perdiendo la respuesta, marcar «Faltó» a la primera persona, reintentar y tocar «Abrir y comparar». Captura 54-comparar-360.png.
- **Baja.** El aviso tras guardar dice «Falta la cantidad (sarta) de 5 persona(s) en Ensarte», con «persona(s)» y la unidad entre paréntesis. _Pasos:_ Guardar un día con destajo sin cantidades.
- **Baja (general, no es de este paso).** En celular, el menú lateral cerrado sigue recibiendo el foco del teclado fuera de la pantalla (x negativa): «Cerrar menú», «Inicio», «Cultivos». _Pasos:_ 360 px, abrir /planilla/dia y pulsar Tab: después de «Abrir menú» el foco entra en el menú oculto.
- **Informativo.** Con la respuesta perdida la barra dice «Todavía no se ha guardado», aunque el servidor sí guardó. El texto es el del diseño (§11.3) y el reintento no duplica. Sigue pendiente de §19.15 que «Guardado» no muestra el número de la labor nacida en Cultivos.

## Sin probar

- Teléfono real: teclado abierto, selección al tocar, foco en iOS, nombres muy largos y fecha en día/mes (en el emulador sale mm/dd/aaaa)
- Tiempos con una persona y comparación contra la hoja o el cuaderno (pregunta 2 del dueño sigue abierta)
- Aplicación instalada con service worker (se bloqueó) y red 3G real; diez navegadores a la vez con red lenta
- Persona ya incluida en una planilla (candado al corregir), planilla aprobada, meses cerrados y motivo obligatorio al corregir
- Alta rápida de persona, «Agregar a alguien», prestados, asueto y descanso
- No recalculé a mano la mano de obra estimada de la siembra (Q150,678.21 de salario en la pestaña Costos)
- Nombre «Costo real» en el reporte Hoja de costo y en el cierre de ciclo
- La prueba de «enSiembra» de PL-DIA-9 (menor 8): no la volví a revisar
- Recibo, libro de salarios, imprimir y exportar (la pantalla del día no los tiene)
- «Cada uno en lo suyo», pantes y cables (PL-DIA-9b)
- No escribí ni corrí pruebas Vitest: el encargo era medir sin cambiar el código y los hallazgos nuevos son menores
- Entorno limpiado: detuve solo mis procesos (API, PWA y guion) por su número, borré solo arrancar_medicion y los archivos con claves; 3190, 3193 (puerto local de mi guion de control) y 5190 quedaron libres; no toqué 3100, 5180 ni contenedores

## Menores de la revisión del código (Opus y agrónomo)

- Faltan pruebas que fallarían sin el código en cuatro correcciones: (1) sesión vencida (recordarElDia/tomarElDia, motivoDeSalida, `volver` en enrutador.ts); (2) el borrador que se manda al marcar «Faltó», permiso o «quitarlo de hoy»; (3) mostrarLaTarjeta al abrir otra labor; (4) la barra que ya no cambia de sitio con el foco. Las dos primeras se pueden probar en pantalla-del-dia-en-marcha.prueba.ts; las otras dos piden navegador.
- Las pruebas nuevas de seleccionarAlEntrar en ir-a-la-casilla.prueba.ts cubren código que ya existía y que este paso no cambió: no prueban ninguna corrección de PL-DIA-10b.
- AsistenciaDelDia.vue (elegir y verLaPregunta): al marcar «Medio día» a alguien del final de la lista, mientras no haya causa común, el menú se cierra y la pantalla sube hasta la pregunta de arriba; hay que volver a bajar. Antes la causa se podía contestar en el mismo menú de la persona. Si su causa es distinta a la de los demás, cuesta un toque más. Es intencional, pero es un salto nuevo; se evitaría dejando el menú abierto con «Medio día».
- AsistenciaDelDia.vue: corregir una falta marcada por error («Vino» o «Medio día») no manda el borrador al momento, solo a los 15 segundos. Como la falta ya se guardó, al recargar antes se ofrece un borrador con la falta equivocada.
- usar-dia-de-cuadrilla.ts (usarCuadrillaYFecha): la fecha recordada se aplica aunque la cuadrilla recordada no esté en la lista. Si en la misma pestaña entra otro usuario o se cambia de empresa, puede abrirse otra cuadrilla con la fecha vieja en lugar de hoy. Convendría usar la fecha solo si se encontró la cuadrilla, o guardar también usuario y empresa.
- Si la sesión vence sin nada pendiente de guardar (por ejemplo, al cambiar de fecha después de un borrador ya aceptado), solo se anota el mensaje general y no se recuerda el día: vuelve a la pantalla, pero con la última cuadrilla y la fecha de hoy. No se pierde el borrador.
- Al cerrar sesión a propósito con cambios sin guardar, el envío que sale al desmontar la pantalla responde 401 y la pantalla de entrada muestra «Vuelva a entrar…», además de dejar recordado el día.
- Lo escrito después del último borrador aceptado se sigue perdiendo al vencer la sesión. Está dicho en pantalla y anotado como pendiente en PL-DIA-22 (§19.17).
- Confirmar una cantidad rara cuesta un toque más, porque primero hay que ir al aviso desde la barra. No impide guardar.
- LaboresDelDia.vue: al abrir una labor siempre se lleva su cabecera arriba, también en escritorio con dos columnas y aunque ya se viera entera; ahí la lista de asistencia se mueve sin necesidad.
- antes-del-dia.sql.ts: si los días anteriores tienen gente anotada pero nadie presente (todos faltaron), ultimoConGente y gentePosteriorDesde salen nulos y la pantalla dice «Primer día de esta cuadrilla» aunque no lo es. Caso raro y solo de texto.
- Cuaderno atrasado, segundo día (servidor/src/modulos/planilla/infraestructura/persistencia/personas-propuestas.sql.ts): el primer día anotado (p. ej. el 16) trae la gente de los días posteriores sin marcar. Quien se deja sin marcar no viaja. El 17 ya hay un día anterior, así que la lista sale solo de él: quien no vino el 16 desaparece y hay que buscarlo en «Agregar a alguien». No daña datos, pero cuesta toques. Propuesta: sumar los posteriores (sin marcar) mientras haya menos de cinco días anteriores.
- Cuaderno atrasado: el aviso solo dice «toque a quienes vinieron», y la barra no dice cuántos quedan sin marcar. Una falta apuntada en el cuaderno puede quedar sin anotar, y a quien gana sueldo fijo no se le vería. Propuesta: en la barra, «28 vinieron, 2 sin marcar», y en el aviso, «si alguien faltó o pidió permiso, márquelo también».
- Cuaderno atrasado: quien aparece en días posteriores pero tiene fecha de ingreso después del día que se anota se quita sin decirlo. En finca es común que el alta se haga días después de empezar a trabajar, y el caporal lo verá en el cuaderno y no en la lista. Propuesta: una nota como «No salen porque su ingreso es posterior: …».
- Cuaderno atrasado de varias semanas: «Guardar martes 12», «desde el martes 19» y «El lunes 5 vinieron 28» no dicen el mes. Propuesta: agregarlo cuando no sea el mes actual (cliente/src/modulos/planilla/composables/dia/textos-del-dia.ts, diaCorto).
- antes-del-dia.sql.ts: ultimoConGente pide alguien presente en esa finca; gentePosteriorDesde cuenta cualquier asistencia vigente en cualquier finca. Si la cuadrilla solo tiene días anteriores en otra finca, o con puras faltas, la pantalla dice «Primer día de esta cuadrilla» sin serlo. Caso raro y solo de texto.
- La falta, el permiso y «quitarlo de hoy» mandan el borrador al momento, pero «Vino», «Marcar a todos», el medio día y «Nadie trabajó» esperan 15 segundos que se reinician con cada cambio. Al marcar 30 personas seguidas en un día atrasado, una recarga puede perder toda la lista.
- Sesión vencida: «Lo último guardado en el borrador es de las 5:40 p. m.» no dice la fecha. Si el borrador es de ayer, parece de hoy; textoDelBorrador ya resuelve ese caso y se puede copiar (cliente/src/modulos/planilla/composables/dia/fallos-del-envio.ts).
- Al marcar el primer medio día, la pantalla sube a la pregunta «¿Por qué fue medio día?». Si la persona estaba al final de una lista de 30, el caporal tiene que volver a bajar después de contestar. Ocurre una vez por día.
- La barra muestra un solo aviso: con una cantidad rara dice «Revise una cantidad» y no menciona que también faltan cantidades. Los dos se ven al final del día. Propuesta: «Revise una cantidad y faltan otras».
- «Falta decir dónde y no hay qué elegir» se entiende, pero para un caporal es más claro «Falta decir dónde, y ahora no hay siembras abiertas para escoger».
