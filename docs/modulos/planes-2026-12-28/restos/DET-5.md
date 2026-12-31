# Restos de DET-5 (2026-12-31)

## DET-5B: comisiones en vacaciones y finiquito

- Pendiente: Complemento del goce «con su sueldo»: no se calcula. A quien comisiona se le impide esa forma, y si la ordinaria ya pagó esos días hay que anularla y registrar el goce «en planilla».
- Pendiente: Las tres preguntas para el representante del usuario (ventana por aniversario, bloquear solo comisión sin historia, aumento de sueldo) se resolvieron con la recomendación del abogado, sin consultarlo.
- Pendiente: No se modela la liquidación complementaria de una comisión ganada después de aprobar el finiquito.
- Pendiente: La contingencia laboral no suma el efecto en las prestaciones de una comisión pagada sin su día de descanso.
- Pendiente: El mes en que se ganó la comisión (ganadaEn) no la cambia de promedio: cuenta la fecha de la novedad.
- Pendiente: Ajustar a mano la línea de comisión de un finiquito no recalcula su sexta parte ni los promedios.
- Pendiente: En el goce, «sueldo más comisión sin ninguna historia» no se detecta porque no hay con qué saber que comisiona; en el finiquito solo se detecta si trae una comisión anotada.
- Pendiente: Error anterior a este paso, no corregido para no cambiar cifras a quien no comisiona: la ventana de 3 meses que cierra el 30 de junio toma además el 31 de marzo (el ejemplo agrícola A da Q3,493.84 y no Q3,456.67). Conviene un paso aparte.
- Pendiente: Cotejar con el texto oficial los artículos y la fórmula por 14/12, y con el contador el IGSS y el ISR de la comisión pagada en el finiquito. No se citan artículos nuevos en los textos de pantalla que agregué.
- Pendiente: Falta el recorrido en navegador: motivo al aprobar, avisos del goce y del recibo, y la cuenta año por año.
- Pendiente: Coordinador: correr la suite completa al integrar y borrar las bases del prefijo t_det5b. En la raíz del worktree quedó una copia de .env (ignorada por git) que usé para generar la migración.
- Pendiente: Quien ingresó el mes anterior a su salida y no tiene recibos ni saldo inicial queda bloqueado (solo comisión) o pide motivo (con sueldo), aunque lo anotado pudiera ser toda su historia. Se aplicó la regla conservadora.
- RESUELTO el hallazgo medio, en su causa. En comisiones-de-la-ventana.ts (líneas 66 a 79), con cero recibos y sin saldo inicial, `avisoDeLaHistoria` da `comision_sin_historia` (o `comision_sin_historia_con_sueldo`) aunque haya comisión en el finiquito. La única excepción es quien ingresó en el mismo mes en que sale. El caso del hallazgo (ingreso 1-jul-2025, salida 31-dic-2026, Q6,000 + Q1,000) ya da el código que revision-de-comisiones.ts convierte en `sin_promedio_de_comision`. Los Q19.44 diarios siguen calculándose, pero no se pueden aprobar. El aviso falso de «se usaron solo los que hay» ya no sale en ese caso.
- Pruebas del arreglo, leídas y no corridas: comisiones.prueba.ts, líneas 140 a 157. Las dos filas sin recibos exigen exactamente `comision_sin_historia` y `comision_sin_historia_con_sueldo`; con la condición anterior saldría `comision_historia_parcial`, así que fallarían. La del ingreso en el mismo mes exige que no haya avisos; antes salía «0 de 1», así que también fallaría.
- Ejemplos rehechos a mano; coinciden con las pruebas. Goce de 17 días: A Q226.67 = Q3,853.33; B Q210 = Q3,570.00; con 3 meses, A Q3,493.84 y B Q3,207.46 (incluyen el 31 de marzo, ya anotado como pendiente). Vacaciones del finiquito: A 15 × 226.67 + 7.56 × 215 = Q5,025.75; B 15 × 210 + 7.56 × 198.33 = Q4,649.73; sin comisión Q4,850.75. Comisión anotada de Q1,200 + Q200: aguinaldo y Bono 14 suben unos Q116.67 cada uno y vacaciones Q29.41. Cuatro meses de Q6,300: Q210 por día.
- No hay prueba por la API de que aprobar un finiquito de solo comisión, sin historia y con una comisión anotada, responda `sin_promedio_de_comision`. La de planilla-comisiones.api.prueba.ts solo cubre la historia parcial con motivo. La cadena se ve correcta al leerla, pero conviene agregarla.
- Quien ingresó a fines de un mes y sale a inicios del siguiente, sin planilla ordinaria aprobada (por ejemplo, del 20 de noviembre al 10 de diciembre), queda bloqueado aunque lo anotado sea toda su historia. La salida es aprobar primero la ordinaria, pero el mensaje solo menciona los saldos iniciales, que quizá no apliquen si ingresó después del corte. Conviene que el mensaje diga las dos salidas.
- Quien cobra solo comisión, entra y sale en el mismo mes y no vendió nada también queda bloqueado si no tiene un recibo aprobado, porque la excepción exige una comisión anotada. La misma salida: aprobar antes su planilla ordinaria.
- El aviso de falta de historia solo se genera si el finiquito incluye vacaciones (finiquito.ts, línea 41). Si la empresa las excluye, el aguinaldo y el Bono 14 de quien cobra solo comisión, sin historia, salen solo con `sin_historial_completo`, que no figura entre los avisos de comisión que bloquean o piden motivo. Es poco común, porque las vacaciones se deben siempre al terminar.
- Sigue pendiente, ya anotado en el diseño: cotejar los artículos con el texto oficial, validar con el contador el IGSS y el ISR de la comisión del finiquito, y hacer el recorrido en navegador. En esta ronda no se consultaron fuentes legales externas ni se halló el dictamen como archivo aparte: se comparó con lo que recogen el diseño y el hallazgo.
- Revisión hecha leyendo el código, sin correr pruebas. El hallazgo de la ronda quedó resuelto en su causa: en `avisoDeLaHistoria` (comisiones-de-la-ventana.ts), sin recibos ni saldo inicial siempre se da `comision_sin_historia` o `comision_sin_historia_con_sueldo`, aunque haya comisión anotada en el finiquito. La única excepción es quien ingresó en el mismo mes en que sale. Las dos pruebas con `soloAnotada` darían `comision_historia_parcial` sin el arreglo, y la del mismo mes cubre la excepción.
- La excepción compara el mes calendario. Quien cobra solo comisión, ingresó el 28 de diciembre y sale el 10 de enero sin planillas aprobadas queda bloqueado hasta cargar un saldo inicial, aunque lo anotado sea toda su historia. Es el lado seguro y tiene salida.
- El promedio de quien no tiene recibos y sí sueldo más una comisión anotada se sigue dividiendo entre toda la ventana, porque `ventanaConDatos` no la recorta. Ahora el aviso lo dice bien («el promedio está incompleto») y aprobar pide motivo.
- Los avisos de historia de comisiones solo salen si el finiquito incluye vacaciones (`avisosDelFiniquito`). Si la empresa las quita de las prestaciones configuradas, el aguinaldo y el Bono 14 de quien cobra solo comisión sin historia se aprueban sin bloqueo ni motivo.
- La aprobación lee los avisos guardados en el recibo. Una planilla de vacaciones o finiquito calculada antes de este cambio y aprobada después sin recalcular no pide el motivo ni se bloquea, y conserva sus cifras anteriores.
- El texto de `comision_en_finiquito` cambió de sentido en el cliente. En un finiquito ya aprobado antes del cambio, la pantalla dirá que la comisión lleva su día de descanso y entra en los promedios, y en ese recibo no fue así. Las cifras guardadas no cambian.
- La prueba «solo comisión sin ningún recibo se dice aparte; con saldo inicial se pregunta si las incluye» solo comprueba la primera mitad de su nombre; lo del saldo inicial se comprueba en otra prueba.
- La prueba por la API cubre el motivo por historia parcial, pero no el rechazo `SinPromedioDeComision` al aprobar ni que el motivo quede en la auditoría.

## DET-5A: enlaces de fábrica y vista en el navegador

- Pendiente: Los conceptos de Bancos de una empresa nueva se siembran la primera vez que se entra a Bancos; hasta entonces no salen enlaces propuestos (venía de antes, visto en el navegador). No probé cómo se comporta en ese caso la importación del Excel con filas de concepto.
- Pendiente: Los enlaces propuestos se aceptan uno por uno; falta decidir si conviene enlazar varios a la vez.
- Pendiente: No se manda el IVA de la FEL al escoger la factura de la bandeja de la SAT, y el aviso «sin NIT» mira el NIT guardado en el recibo, no el de la ficha del proveedor.
- Pendiente: Sin prueba: fecha por recibo de ejercicios distintos en una misma factura, el candado de quitar-respaldo y la reserva de intereses cobrada por caja o mostrador.
- Pendiente: En una sociedad solo se advierte que no acepte aporte y retiro; el juego de enlaces para sociedad (CA-3b) sigue sin hacer.
- Pendiente: El aviso del mes se vio en claro a 390 px; en oscuro ya no quedaban recibos pendientes en ese mes para volver a verlo.
- Pendiente: El coordinador borra las bases de prueba del prefijo t_det5a: BD_PRUEBAS=t_det5a npm run bd:limpiar-pruebas -w servidor.
- Pendiente: No se comprobó el arreglo en el navegador ni en un celular; lo cubre la prueba del composable.
- Alcance: sin consola, no corrí `git diff`; localicé el cambio por la sección «DET-5A, hecho» de docs/modulos/diseno-planilla.md y leí los archivos completos del worktree. No corrí pruebas ni vi las pantallas. No abrí los .xlsx (binarios), pero contabilidad-sugeridos.api.prueba.ts importa el de sin-cultivos y exige que después no quede ninguna propuesta.
- Hallazgo de la ronda, resuelto en su causa: /home/aparada/proyectos/arrancar/.claude/worktrees/wf_97c002a2-e91-8/cliente/src/modulos/libro-de-compras/composables/documentos/usar-respuesta-a-la-vista.ts solo desplaza si hay problema o revisión, y la ventana lo usa. La prueba «no se desplaza al limpiarse» (problema y revisión por separado) fallaría si se quita la condición. No hay prueba de la ventana montada.
- Enlaces contra el dictamen (docs/modulos/planes-2026-12-28/restos/DET-4.md, líneas 40 y 41): coinciden los cinco. Préstamo recibido y Pago de préstamo a 2.1.20, Comisiones bancarias a 5.1.15, Intereses ganados a 4.2.02 y Anticipo a proveedores a 1.1.19. Las cuentas existen en la nomenclatura, son de detalle, no piden tercero y tienen la naturaleza y el rubro correctos. «Impuestos» sigue a mano, como pedía el dictamen. En intereses con ISR retenido, el ingreso va por el bruto y el ISR a 6.1.02.
- Balance rehecho a mano con cifras mías (coincide). Préstamo de 100,000: Debe 1.1.02 / Haber 2.1.20; activo 100,000 = pasivo 100,000. Pago de 12,000 con 2,000 de intereses: Debe 2.1.20 12,000 / Haber 1.1.02 12,000; banco 88,000 = préstamo 88,000. Cuadra, pero la deuda queda 2,000 corta y falta ese gasto hasta la partida del contador: Debe 5.1.16 2,000 / Haber 2.1.20 2,000. Después: 88,000 = préstamo 90,000 - pérdida 2,000. La advertencia al enlazar y el punto 15 de la hoja de firma lo dicen, así que es lo que acordó el dictamen.
- Si nadie separa los intereses, al terminar de pagar «Préstamos a corto plazo» queda en negativo. La nota de servidor/src/modulos/contabilidad/aplicacion/casos-uso/estados/notas-del-balance.ts lo señala, pero lo atribuye a «una cuenta por clasificar» y no menciona intereses sin separar. Conviene agregar esa causa para los préstamos.
- Al registrar en Bancos un «Pago de préstamo» nada recuerda separar los intereses: solo se dice al aceptar el enlace y en la hoja de firma. Un concepto sugerido «Intereses de préstamos» enlazado a 5.1.16, usado en el desglose del pago, evitaría la partida mensual. Es opinión mía y decisión de producto, no un error de este paso.
- docs/modulos/lista-primer-cliente-finca.md, paso 3: trae la partida para corregir lo que cayó en 1.1.24 solo de aporte y retiro. Faltan las de los cinco nuevos: préstamo recibido, Debe 1.1.24 / Haber 2.1.20; pago de préstamo, Debe 2.1.20 / Haber 1.1.24; comisiones, Debe 5.1.15 / Haber 1.1.24; intereses ganados, Debe 1.1.24 / Haber 4.2.02; anticipo, Debe 1.1.19 / Haber 1.1.24.
- No hallé una prueba que contabilice un préstamo y su pago con los enlaces de fábrica y revise el balance; las que vi comprueban el código de cuenta propuesto y las reglas genéricas de Bancos.
- sugeridos/archivos.ts, punto 13: sigue citando 2.1.28 y 1.1.30 para sociedades sin decir que la nomenclatura sugerida no trae esas cuentas y hay que crearlas antes (bajo ya anotado en DET-4A).
- Hallazgo de la ronda: resuelto en su causa. /home/aparada/proyectos/arrancar/.claude/worktrees/wf_97c002a2-e91-8/cliente/src/modulos/libro-de-compras/composables/documentos/usar-respuesta-a-la-vista.ts solo desplaza si hay problema o revisión. usar-respuesta-a-la-vista.prueba.ts comprueba que no se desplaza al limpiarse cualquiera de los dos, y fallaría con el watch anterior. Lo comprobé leyendo; no corrí pruebas.
- Si la persona vuelve a pulsar «Revisar» sin cambiar nada y el servidor responde el mismo mensaje, el watch no se dispara porque el valor es igual. Si ya había subido, el aviso no se le vuelve a llevar a la vista (usar-respuesta-a-la-vista.ts y usar-factura-de-recibo.ts).
- Ninguna prueba cubre que VentanaDeFacturaDeRecibo.vue use el composable con su `ref="respuesta"`: la prueba es solo del composable.
- El tope de «Marcar todos» (50) y la casilla deshabilitada al llenarse, en OtrosRecibosDeLaFactura.vue, no tienen prueba. El 50 está repetido en el texto `primeros` de textos-de-respaldo.ts y en MAXIMO_DE_OTROS_RECIBOS; coincide con el máximo del servidor.
- guardarSiSigue, en usar-propuestas-de-enlace.ts, vuelve a consultar antes de guardar, pero la comprobación es del cliente. Queda una ventana muy corta en la que otra persona puede enlazar entre la consulta y el guardado. Además, solo está probada la función pura sigueEnLaLista, no que se deje de guardar.

## DET-5C: el promedio de tres meses

- Pendiente: Un borrador de finiquito o de vacaciones calculado antes de este cambio conserva sus cifras y avisos hasta que se vuelva a calcular.
- Pendiente: Falta el recorrido en navegador de los textos nuevos.
- Pendiente: Siguen los pendientes de DET-5B (complemento del goce «con su sueldo», liquidación complementaria de comisiones, cotejo de artículos con el texto oficial, IGSS e ISR con el contador).
- Pendiente: Coordinador: correr la suite completa al integrar y borrar las bases del prefijo t_det5c.
- Alcance: sin consola no pude correr `git diff`. Ubiqué el cambio por la sección «DET-5C, hecho» de docs/modulos/diseno-planilla.md y comparé con union-c fechas.ts, finiquito.ts, comisiones-de-la-ventana.ts y los textos de aviso de comisión del cliente. El resto lo leí solo en la rama. Un archivo cambiado que el diseño no mencione se me pudo pasar. No corrí pruebas ni consulté fuentes legales externas.
- Ejemplos agrícolas rehechos a mano; coinciden con el dictamen y con las pruebas. Goce de 17 días, ventana del 1-abr al 30-jun-2026: A, 18,300 ÷ 3 ÷ 30 = 203.3333 × 17 = Q3,456.67; B, 16,800 ÷ 3 ÷ 30 = 186.6667 × 17 = Q3,173.33. Con el día de más, A daba 18,496.77 ÷ 90 × 17 = Q3,493.84.
- Cierres de mes rehechos a mano, persona A, 3 meses. Al 28-feb-2026: dic a feb, 19,700 ÷ 90 = Q218.89 por día (antes Q224.44, porque tomaba el 29 y el 30 de noviembre). Al 30-abr-2026: feb a abr, Q203.33 (antes Q205.52, con el 31 de enero). Al 30-nov-2026: sep a nov, Q226.67 (antes Q229.10, con el 31 de agosto). También el 30-sep-2026: jul a sep, Q226.67, igual que antes. La función nueva da el día 1 en los cuatro.
- Las dos cifras de suspensiones que cambiaron en suspension-en-las-vacaciones.prueba.ts están bien. Q100.74 = (4,700 × 61/47 + 9,000 × 30/91) ÷ 90. Q106.59 = (10,800 × 30/91 + 9,000 × 61/91) ÷ 90. Con 92 días daban Q101.47 y Q106.52.
- docs/modulos/diseno-planilla.md, «DET-5C, hecho», describe mal qué cierres fallaban. Con 3 meses eran febrero, abril, junio y noviembre. Septiembre no fallaba, porque del 30 de junio más un día sale el 1 de julio. Con 12 meses fallaba el 28 de febrero del año POSTERIOR a un bisiesto (28-feb-2029 empezaba el 29-feb-2028), no el del anterior. El código corrige todos; solo hay que corregir el texto.
- ventana-a-fin-de-mes.prueba.ts, bloque «casos que fallaban»: tres de las seis filas ya daban bien antes (30-sep-2027 con 3 meses, y 28-feb-2027 y 29-feb-2028 con 12). El recorrido de 2027 y 2028 sí cubre abril y noviembre, pero ninguna prueba cubre el único caso de 12 meses que fallaba. Conviene agregar 2029-02-28 con 12 meses, que debe empezar el 2028-03-01.
- En un cierre que no es fin de mes, la ventana sigue de fecha a fecha y los recibos mensuales se reparten por días. Por eso el promedio de un sueldo constante puede variar unos centavos, y los cierres del 28 al 30 de mayo empiezan todos el 1 de marzo. Es anterior a este paso y está dicho en el diseño.
- Los avisos sin vacaciones están bien: miran desde el período en curso del aguinaldo o Bono 14, o desde uno anterior que se deba, sin pasar de la antigüedad. A quien no comisiona no le agregan nada. Falta una prueba del período anterior todavía debido (por ejemplo, salida en enero con el aguinaldo de diciembre a noviembre sin pagar y recibos solo desde octubre).
- En el goce, el error que devuelve el servidor (GoceSinPromedioDeComision, errores-de-vacaciones.ts) dice «o apruebe las planillas de los meses que ya trabajó», y los avisos nuevos dicen «aprobar antes su planilla ordinaria». Dicen lo mismo con distinta redacción; conviene igualarlos.
- Siguen pendientes, ya anotados: recalcular los borradores hechos antes del cambio, el recorrido en navegador de los textos nuevos, cotejar los artículos con el texto oficial, y validar con el contador el IGSS y el ISR de la comisión del finiquito.
- Los meses afectados están mal descritos en docs/modulos/diseno-planilla.md («DET-5C, hecho», causa). Con 3 meses, la ventana vieja fallaba al cierre de febrero, abril, junio y noviembre. Septiembre ya daba bien (30 de junio más un día = 1 de julio). Con 12 meses fallaba al 28 de febrero del año POSTERIOR a un bisiesto (28-feb-2029 empezaba el 29-feb-2028), no del anterior. Lo comprobé recorriendo los cierres de mes con la fórmula vieja y la nueva. El código está bien; falta corregir el texto.
- En ventana-a-fin-de-mes.prueba.ts, el recorrido de 2027 y 2028 con 12 meses no incluye el único caso de 12 meses que cambia (fin el 2029-02-28 debe empezar el 2028-03-01). Sus pruebas de 12 meses pasarían también sin el arreglo. Conviene agregar esa fila; las de 3 meses sí fallan sin el cambio.
- En el mismo archivo, «casos que fallaban» incluye tres filas que ya daban bien antes: 2027-09-30 con 3 meses, y 2027-02-28 y 2028-02-29 con 12. Faltan las que sí fallaban: 30 de abril y 30 de noviembre con 3 meses.
- Aviso que falta en un caso raro (finiquito.ts, ventanaDeLasAnuales): solo comisión, sin vacaciones en el finiquito, salida del 1 de diciembre al 31 de enero (o del 1 al 15 de julio) y con recibos solo del período en curso. El período anterior calcula cero por falta de historia, no entra en la ventana del aviso y sale solo «sin_historial_completo», que no bloquea ni pide motivo. Antes del cambio tampoco avisaba.
- Una complementaria, o el séptimo por completar de una semana con goce, vuelve a valorar el diario del goce con la ventana nueva aunque la planilla de vacaciones ya esté aprobada (goces-del-calculo.ts). Los recibos aprobados no cambian, pero un documento nuevo de quien no va a sueldo puede traer una diferencia pequeña si su ventana cerraba en uno de los meses corregidos. Conviene anotarlo en el diseño.
- Los borradores calculados antes del cambio conservan cifras y avisos viejos, y se pueden aprobar sin recalcular: la aprobación lee los avisos guardados en el recibo. El diseño ya anota lo de las cifras, pero no que tampoco llevarán los avisos nuevos.
- La prueba por la API de «solo comisión y sin historia no se aprueba» ya daba el código sin_promedio_de_comision antes de este paso; sin el cambio solo falla por el texto del mensaje. Los avisos sin vacaciones se prueban solo en el dominio: no hay prueba por la API de un finiquito con planilla.finiquito.prestaciones sin vacaciones que se rechace al aprobar.
- Alcance de la revisión: leí el código y no corrí pruebas. Rehíce a mano Q100.74 y Q106.59 y coinciden. Fuera del 28 de febrero posterior a un bisiesto, la ventana de 12 meses da el mismo inicio que antes. El paso no toca permisos, RLS, transacciones, candados, migraciones ni consultas.

---

## Dictamen laboral: comisiones en vacaciones y finiquito

**Veredicto: correcto con ajustes.**
- La base ya es la correcta: la comisión y su sexta parte entran en los promedios.
- Hay cuatro huecos que pagan de menos: el goce «con su sueldo», la comisión anotada en el finiquito, los años pendientes y la historia parcial.
- Revisé el código por lectura, sin correr pruebas.

### Qué pude leer y qué no

| Fuente | Qué leí |
|---|---|
| [CT art. 82](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-82) y [CT art. 126](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-126) | Resumen de copia no oficial. El 82: promedio de los últimos seis meses o del tiempo menor trabajado. El 126: a quien cobra por obra o comisión se le suma una sexta parte de lo devengado en la semana. |
| CT art. 134 ([copia](http://leydeguatemala.com/codigo-de-trabajo/para-calcular-el-salario-que-el-trabajador/4929/)) | Fragmentos citados por el buscador; la página no abrió. Promedio de lo ordinario y extraordinario de los últimos 3 meses (agrícola o ganadera) o del último año (las demás), contados desde que se adquiere el derecho. Se paga por anticipado. |
| [Decreto 42-92](https://prestaciones.gt/leyes/bono-14) arts. 1 a 6 | Resumen de copia no oficial. Art. 2: promedio del año que termina en junio. Art. 4: cuenta para la indemnización en proporción a seis meses. Art. 6: no entra en el aguinaldo. |
| [Decreto 76-78](https://codicegt.com/ley-aguinaldo/) arts. 1, 2, 5 y 9 | Resumen; el 9, por fragmentos de otras copias. Cuenta para la indemnización en proporción a seis meses. |
| **No leí** | El Diario de Centro América; los arts. 88, 90, 127, 129, 131, 133 y 136 del CT (los que cito vienen del diseño); ninguna sentencia que resuelva cómo promediar comisiones en vacaciones. |
| Expediente 26-2015, Sala Primera | Solo extractos. El Estado, como parte, alegó que las ventajas económicas suben solo la indemnización. No vi qué resolvió la Sala y no trata de comisiones. |

**No cite artículos en pantalla hasta cotejarlos con el texto oficial.**

### 1. Promedio de las vacaciones

| Punto | Regla | Tipo y certeza |
|---|---|---|
| Qué entra | Sueldo, comisión, sexta parte, asueto de la comisión, complemento al mínimo y horas extra. No entra la bonificación incentivo de ley. | Ley (art. 134) y opinión; alta |
| Desde cuándo | Los 12 meses (3 en agrícola o ganadera) que terminan el día antes del aniversario en que se ganó el derecho. No se cuentan desde el día de salida. | Ley; alta |
| Goce antes de cumplir el año | Hasta el día antes de salir | Opinión; media |
| Fecha de la comisión | Cuenta cuando se devenga según el contrato, no cuando se paga | Ley («devengadas»); el momento exacto depende del contrato; media |
| Fórmula | Σ de la ventana ÷ meses ÷ 30 × días calendario del goce | Práctica; media |
| Sexta parte | Ya va dentro del promedio. **No se suma otra vez** sobre las vacaciones. | Opinión; alta |

**Qué hace hoy el sistema**
- **Goce pagado en «planilla»: bien.** `diario-del-goce.ts` promedia la base de vacaciones, que incluye la comisión, y cierra la ventana en el aniversario. El pendiente «no promedian las comisiones» no aplica a esta vía. No vi una prueba que lo cubra: hay que agregarla.
- **Goce «con su sueldo»: mal.** Solo queda pagado el sueldo de esos días. Falta un complemento: promedio diario total × días, menos sueldo ÷ 30 × días, si es positivo.

### 2. Finiquito

| Prestación | Cómo entra la comisión, con su sexta parte | Hoy |
|---|---|---|
| Indemnización | Promedio de los últimos 6 meses, más la doceava de aguinaldo y la de Bono 14, por el tiempo servido. Certeza alta en el promedio; media en la fórmula × 14/12. | No se calcula, solo avisa. **Puede seguir así**, pero el aviso debe decir que la base incluye comisiones y sexta parte. |
| Aguinaldo | Σ de lo ordinario desde el 1 de diciembre ÷ 12. Con sueldo, el mayor entre eso y el sueldo proporcional. Certeza media-alta: la ley dice «salario ordinario» y no nombra la comisión. | Bien |
| Bono 14 | Igual, desde el 1 de julio. Certeza alta. | Bien |
| Vacaciones del año en curso | Promedio de los 12 (o 3) meses anteriores a la fecha de fin | Bien |
| Vacaciones de años ya cumplidos | Según la letra del art. 134, cada año con la ventana de su aniversario. Certeza media. | Usa la ventana de la fecha de fin para todo. Paga de menos si las comisiones bajaron. |
| Comisión anotada en el propio finiquito | Lleva su sexta parte y **entra en todas las bases** según la fecha en que se devengó | **Mal:** no calcula la sexta parte ni la suma a los promedios |

- La sexta parte del finiquito sigue la regla de la planilla: fija para solo comisión; con sueldo por mes o quincena, según `planilla.septimo.comision_con_sueldo`.
- Si esa variable está apagada, los promedios también salen bajos. La contingencia debe sumar ese efecto, no solo la sexta parte.
- Una comisión que se devenga después de aprobar el finiquito exige una liquidación complementaria, con su efecto en las prestaciones.

### 3. Ejemplos

**Supuestos:** empresa no agrícola; ingreso el 1-jul-2025; todos los meses sobre el mínimo; sin asuetos ni bonificación incentivo; divisor 365.

| Total mensual (sueldo + comisión + sexta parte) | Jul-dic 2025 | Ene-jun 2026 | Jul-dic 2026 |
|---|---|---|---|
| **A. Sueldo Q4,000 más comisión** | 4,000 + 3,000 + 500 = **7,500** | 4,000 + 1,800 + 300 = **6,100** | 4,000 + 2,400 + 400 = **6,800** |
| **B. Solo comisión** | 6,000 + 1,000 = **7,000** | 4,800 + 800 = **5,600** | 5,400 + 900 = **6,300** |

**Goce del 3 al 19 de agosto de 2026** (15 días hábiles, 17 calendario). Ventana: 1-jul-2025 al 30-jun-2026.

| | A | B |
|---|---|---|
| Promedio mensual | 81,600 ÷ 12 = 6,800 | 75,600 ÷ 12 = 6,300 |
| Diario | 226.6667 | 210.00 |
| **Pago** | **Q3,853.33** | **Q3,570.00** |
| Si la empresa fuera agrícola (abr-jun) | Q3,456.67 | Q3,173.33 |
| «Con su sueldo» | Pagó Q2,266.67; **faltan Q1,586.67** | No se admite (correcto) |

**Finiquito al 31-dic-2026**, despido injustificado, sin vacaciones gozadas y con el aguinaldo dic-2025 a nov-2026 ya pagado. Tiempo servido: 549 días.

| | A | B |
|---|---|---|
| Indemnización: promedio × 14/12 × 549/365 | 6,800 → **Q11,932.60** | 6,300 → **Q11,055.21** |
| Aguinaldo de diciembre: Σ ÷ 12 | **Q566.67** | **Q525.00** |
| Bono 14 jul-dic: Σ ÷ 12 | 40,800 ÷ 12 = **Q3,400.00** | 37,800 ÷ 12 = **Q3,150.00** |
| Vacaciones, como hoy: 22.5616 días con la ventana de 2026 | × 215.00 = Q4,850.75 | × 198.3333 = Q4,474.73 |
| **Vacaciones, recomendado:** 15 días con la ventana de su aniversario y 7.5616 con la de 2026 | **Q5,025.75** | **Q4,649.73** |

El aguinaldo completo dic-2025 a nov-2026 habría sido Q6,508.33 en A y Q6,008.33 en B.

**Comisión de Q1,200 devengada en diciembre y anotada en el finiquito de A.** Hoy se pagan solo los Q1,200. Falta:
- Sexta parte: Q200.00
- Aguinaldo: Q116.67
- Bono 14: Q116.67
- Vacaciones: Q87.74 (con la ventana de 2026 para los 22.5616 días)
- **Total: Q521.08**, y la indemnización sube Q409.45.

### 4. Avisos cuando falta historia

**Hueco principal.** El goce solo avisa si la ventana está totalmente vacía. Con 4 de 12 meses y sin saldo inicial, divide esos 4 entre 12. En B, con Q6,300 al mes, daría Q2,100 en vez de Q6,300; el mínimo lo sube, pero sigue mal y sin aviso.

| Caso | Qué hacer | Texto propuesto |
|---|---|---|
| Historia parcial, sin saldo inicial | Avisar. No dividir entre meses sin datos: pedir el promedio anterior. Si no lo hay, promediar los meses con datos, como provisional y con motivo al aprobar. | «Solo hay pagos de {n} de los {m} meses que se promedian. Agregue lo que ganó antes, con comisiones y su día de descanso.» |
| Solo comisión, sin ninguna historia | **No aprobar** sin un promedio declarado; el mínimo no lo sustituye | «No hay comisiones anteriores para promediar. Escriba su promedio antes de pagar.» |
| Sueldo y comisión, sin historia | Avisar y pedir motivo: el sueldo solo no basta | «Se usó solo el sueldo. Faltan las comisiones de los meses anteriores.» |
| Mes sin comisión anotada en quien suele tenerla | Avisar: puede ser cero u olvido | «{mes} no tiene comisión. Confirme si no hubo.» |
| Saldo inicial de quien cobra comisión | Preguntar si los promedios de vacaciones y de seis meses, y lo ordinario desde diciembre y julio, incluyen comisión y sexta parte | «¿Estas cifras incluyen las comisiones y su día de descanso?» |
| Menos de seis meses de historia al despedir | Avisar en el finiquito | «La indemnización se calcula con los últimos seis meses, incluidas las comisiones. Faltan {n}.» |
| Comisión del período sin sexta parte | Avisar y sumar a la contingencia el efecto en las prestaciones | «Estas comisiones se pagaron sin el día de descanso; los promedios pueden salir bajos.» |

- Quien trabajó menos que la ventana porque ingresó después **no** tiene historia faltante: se promedia el tiempo trabajado, como ya hace el sistema.
- La constancia de liquidación debe llevar impreso el aviso de historia incompleta. Hoy ya existe el general, `sin_historial_completo`.

### Orden de arreglo

Todo antes del primer cliente que pague comisiones; no frena a una finca sin vendedores.
1. Sexta parte de la comisión del finiquito y su entrada en todas las bases.
2. Complemento del goce «con su sueldo». Mientras tanto, impedir esa forma de pago a quien tenga comisiones en la ventana.
3. Detección de historia parcial y bloqueo de solo comisión sin historia.
4. Ventana por aniversario para los años pendientes.
5. Pruebas con las cifras de este dictamen.

### Preguntas para el representante del usuario

| Pregunta | Recomendación |
|---|---|
| ¿Años pendientes con la ventana de su aniversario? Cambia la interpretación de §23.7.3, fila 7 | **Sí.** Si falta esa historia, usar la de la fecha de fin, con aviso |
| ¿Bloquear o solo avisar en solo comisión sin historia? | **Bloquear** hasta declarar el promedio |
| Tras un aumento, ¿sueldo nuevo más promedio de comisiones? | **No por omisión.** La ley pide promedio y el sistema ya paga el mayor entre promedio y sueldo |

**Por confirmar:** el texto oficial de los artículos citados, el criterio del MINTRAB sobre la fórmula × 14/12 y, con el contador, el IGSS y el ISR de la comisión pagada en el finiquito.
