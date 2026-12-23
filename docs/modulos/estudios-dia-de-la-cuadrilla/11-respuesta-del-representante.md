# Respuesta del representante del usuario

## Respuesta del representante del usuario (2026-12-23): «El día de la cuadrilla» y centros de costo

El dueño puede revisarla y cambiarla. Sale de sus respuestas del 2026-12-23 (estudio 1), de los dos diseños y de los dictámenes de `agronomo-guatemala`, `abogado-laboral-guatemala`, `contador-guatemala` y `seguridad`. Solo se leyó código y documentos; no se corrieron pruebas. Los hallazgos de gravedad alta de los cuatro dictámenes se adoptan como están.

«Demo» quiere decir antes de la demo; «cliente», obligatorio antes del primer cliente al que le toque.

### 1. Preguntas de producto: decididas

| # | Pregunta | Decisión y motivo | ¿Configurable? | Cuándo |
|---|---|---|---|---|
| 1 | ¿Cuadrilla obligatoria? | **Sí.** El primer paso propone nombre, finca, grupo y puesto cuando solo hay uno. No exige encargado, porque el dueño que anota no es trabajador. Una sola regla y poca captura | La cuadrilla es fija: da la finca, el grupo de pago y quién anota. `planilla.cuadrillas.encargado_obligatorio` pasa a `false`, con el aviso «Falta decir quién la dirige» | Demo |
| 2 | ¿«Total del grupo»? | **Entra.** Sirve a todo rubro, y sin él se paga mal: 180 cajas a cada uno, en vez de 180 entre todos. Siempre se ve la suma | La forma de la labor propone «Cada uno lo suyo» (predeterminado) o «Total del grupo», y el caporal lo cambia con un toque. El reparto usa `planilla.cuadrillas.reparto_de_unidades` (partes iguales) | Demo |
| 3 | ¿«Cada uno en lo suyo»? | **Entra, junto con pantes y cables.** Sin él, el caporal de una bananera tarda casi 8 minutos y la meta es de 3 a 5 | Es una opción de la tarjeta. No se ve si la finca no tiene divisiones | Demo, bloque 2 |
| 4 | ¿Qué sale para hacerles espacio? | **Los Excel de labores y precios y de zonas, y el conteo de racimos (CC-9).** Todo vuelve antes del cliente: el dueño pidió que cada empresa elija entre racimos por cable o solo el total | Conteo: «¿Cuentan los racimos por cable?», por empresa, apagado | Cliente |
| 5 | Lluvia: ¿día completo o decide cada empresa? | **Día completo, con causa propia.** Es lo que recomienda el abogado y lo conservador. Como hay fincas que pagan solo lo trabajado, después se admiten las dos prácticas | `planilla.dias.pago_por_lluvia` = `dia_completo` (predeterminado) o `lo_trabajado`; cuenta y empresa, auditada, con motivo y con el aviso que dicte el abogado. Fijo: falta de material u orden de la empresa paga el día completo | Demo sin interruptor. Interruptor: cliente |
| 6 | ¿Asueto y domingo completos en la demo? | **No.** Se guarda como «Trabajo en asueto o descanso: lo revisa la oficina» y nunca se paga como día común. Impide aprobar hasta que la oficina lo atienda, con motivo. El guion evita domingos y el 1 de enero | Fijo: el recargo es de ley, y PE-4 ya lo aprobó | Pendiente: demo. Cálculo completo, en paso propio: cliente |
| 7 | ¿Mano de obra estimada con cargas o solo el pago directo? | **Con cargas**, marcada «por confirmar». Se muestran tres cifras: costo registrado, mano de obra estimada y total con lo estimado. Solo así sale el costo por caja | Se reutilizan `cultivos.jornales.factor_de_prestaciones` y `…factor_de_cuotas_patronales`, para no pedirlos dos veces. Si están en 0, la pantalla dice que faltan las cargas y no da costo por caja | Demo. Si no alcanza: pago directo en renglón aparte, sin sumarlo y sin costo por caja |
| 8 | 31 de diciembre con labores sin planilla aprobada | **Una de tres:** cortar la planilla al 31, registrar la estimación con su reversa, o constancia del contador con motivo. Entre meses, solo aviso. Sigue el patrón del cierre, que pide motivo y no bloquea | Fijo en diciembre, porque cambia el ISR del año. La constancia cubre lo poco importante | Cliente (PL-11c) |
| 9 | ¿«De Planilla» bloqueada en empresas reales? | **Sí, hasta unir PL-11b y PL-11c.** No se ve ni se elige; solo la activa el guion de la demo. Sin eso, la cosecha entra barata y la ganancia sale inflada | Fijo mientras falte. Después, por empresa y con fecha | Demo |
| 10 | Mano de obra de menos de 3 personas, sin permiso de montos | **Se junta en «Mano de obra de grupos pequeños».** El dueño y la oficina, con su permiso, ven todo | Fijo en 3: si se pudiera bajar, dejaría de proteger salarios | Cliente. En la demo, el estimado no sale en la labor |
| 11 | ¿Motivo al corregir un día? | **Solo si corrige otra persona o si la planilla ya está calculada.** El caporal que arregla su propio error no pierde tiempo; la auditoría guarda lo anterior | Esos dos casos son fijos. Después, la empresa podrá pedirlo siempre | Demo |
| 12 | Aviso de «demasiado costo repartido» | **Desde 40 %.** Solo avisa | Sí: empresa e instalación | Demo, bloque 2 |
| 13 | Costo sin cruce entre cable y pante | **«Sin ubicar».** No se inventa una precisión que nadie midió | Fijo. Quien quiera repartirlo registra el cruce, que tiene «Partes iguales» | Demo, bloque 2 |
| 14 | Zonas (cable, válvula, motor) | **Apagadas.** Quien no las usa no las ve | `parcelas.zonas.activas`, por empresa | Demo, bloque 2 |
| 15 | Labores de banano y plátano con botón | **Sí**, con «Corte de banano» aparte del «Corte» general. Botones iguales para tabaco, milpa y papaya, que son los cultivos de la finca de referencia | Cada botón crea solo lo que falta, editable y sin precio | Banano: demo. Los otros: demo si solo son listas; si no, los siembra el guion y quedan para cliente |
| 16 | ¿«Siembra» o «ciclo»? | **«Siembra», en todo Cultivos y de una sola vez, en CU-TXT.** Cumple lo decidido hoy: el agrónomo lo recomendó. Mientras tanto, las pantallas nuevas muestran el nombre («Papaya 2026»). El Excel acepta también los títulos viejos | Fijo: es un texto | Cliente (CU-TXT) |
| 17 | Barra «28 presentes, igual que el sábado 9» y conteo de días guardados sin tocar la asistencia | **Sí.** No agrega toques y ayuda contra personas inventadas. El agrónomo no respondió esta pregunta: la confirma al revisar pantallas en PL-DIA-10 | Fijo: solo informa | Barra y marca: demo. Datos en la ficha de aprobación: cliente |

**Labor pagada por día a menos que el jornal pactado** (hallazgo del abogado). Se completa hasta el jornal con `planilla.minimo.piso_del_jornal`, encendida. Es el contrato de cada persona y no depende de la respuesta del dueño del punto 1 de «Escalar». Va en la demo. Al apagarla deja aviso, motivo y contingencia, como el complemento al mínimo.

### 2. Preguntas de los especialistas: se adopta su respuesta

| Tema | Queda | Quién lo dijo | Cuándo |
|---|---|---|---|
| Medio día a destajo | Cuenta medio para bonificación y promedio, solo en lo que nace del día. Si lo cortó la empresa, cuenta entero, también para la bonificación | Contador y abogado | Demo |
| Causa del día incompleto | Tres causas, por persona: «Se fue o así se acordó», «Llovió» y «Faltó material o lo mandó la empresa». Se pregunta también cuando faltan horas | Agrónomo, abogado y contador | Demo |
| Hora extra | Nunca bajo 1.5 veces la mayor de tres: hora de la labor, hora del jornal pactado y hora mínima | Abogado y contador | Demo |
| Palabras del caporal | «Todo el día», «Medio día», «Un rato» y «horas extra». No se muestran cuartos | Agrónomo | Demo |
| Horas que hoy se rechazan | Se guardan «por revisar» y no dejan aprobar | Abogado y agrónomo | Demo |
| Terreno dividido en parte | Lo que falta sigue contando, con aviso de cuánto falta por dividir | Agrónomo | Cuenta: demo. Aviso: cliente |
| Cruce que suma menos de 100 % | Se admite, con el resto «sin ubicar» | Agrónomo | Cliente (CC-11) |
| Cables sin racimos ni superficie | Partes iguales, con su leyenda; no sirve para comparar cables | Agrónomo | Demo, bloque 2 |
| Siembra por finca, sección o fecha | Una por finca en la demo. CC-12, antes del primer bananero | Agrónomo | Demo / cliente |
| Días entre vueltas | Deshije 42, con fuente. Deshoje y embolse 7, fertilización 30 y malezas 45: son práctica, y el botón los propone editables | Agrónomo | Demo, bloque 2 |
| Peso fijo y reparto al leer | Se acepta para las labores. «Toda la siembra» y «Desde los cables» usan el área de hoy, y el reporte lo dice | Contador | Demo, bloque 2 |
| Costo por caja «provisional» | Solo con siembras en producción de ese cultivo y mano de obra con cargas | Contador | Demo, bloque 2 |
| Permiso de anotar el día | Basta para registrar la labor en Cultivos, y su descripción lo dice | Seguridad | Demo |
| Estimado de una labor | Exige `cultivos.costos.ver` y `planilla.montos.ver` | Seguridad | Se quita de la demo |
| Costo estimado completo por finca | Se acepta, si la función comprueba que el usuario ve esa finca | Seguridad | Demo |
| Quien pone un precio | No aprueba la planilla que lo usa, salvo `planilla.aprobacion.misma_persona` | Seguridad | Demo |
| Cotejo del Acuerdo 244-2026 | Lo hace `contador-guatemala` con el texto oficial, antes del 1 de enero. PL-MIN27 se carga ya, con la fuente marcada «por cotejar» | Asignado aquí | Demo |

**Sigue abierta** la pregunta del abogado al agrónomo sobre el sábado: nadie la contestó. La respuesta «Es el horario normal de ese día» va antes del primer cliente al que le toque, y el guion no usa sábados de medio día.

### 3. Choques entre especialistas

1. **Cuál es el día de descanso.** El agrónomo dice el séptimo día trabajado en la semana; el abogado, el último día de la semana de trabajo de la persona. Lo define el abogado al diseñar el paso del recargo. En la demo se avisa en cualquiera de los dos casos.
2. **«Cada uno en lo suyo» contra el mínimo de 3 personas.** Si cada quien tiene su pante, casi todos los pantes tendrán una sola persona, y quien no ve montos encontrará casi todo junto en «grupos pequeños». Manda `seguridad`. Quien no ve montos conserva «Vuelta de labores», que no lleva dinero. `seguridad` confirma este caso antes de CC-10.
3. **«Enfermo o en el IGSS» en la pantalla del caporal.** Lo pide el agrónomo, pero es un dato de salud y `seguridad` no lo vio. No entra en la demo: el caporal marca «Faltó» o «Pidió permiso», y la oficina clasifica. «Hoy no le tocaba» sí se aprueba, antes del cliente.
4. **Los dos diseños se contradicen** sobre sumar el estimado. Rige el punto 7 de la primera tabla, y se escribe igual en ambos.

### 4. Lo mínimo para la demo

**Bloque 1: finca, comercio y oficina**
- PL-MIN27.
- PL-DIA-1 a PL-DIA-7, sin Excel y con las correcciones marcadas «demo».
- PL-DIA-8 y PL-DIA-9, con la siembra completa o un solo lote.
- PL-DIA-10.
- CC-1, CC-2, PA-DIV y CC-3.

**Bloque 2: bananera**
- CC-4 a CC-8b, sin Excel.
- «Cada uno en lo suyo».
- CC-10a y CC-10b.

**Si hay que recortar, en este orden:**
1. PL-DIA-11: se muestra el recibo de hoy.
2. El costo por caja.
3. El bloque 2 completo, solo si el dueño lo acepta (punto 3 de «Escalar»).

No se recortan el motor de pago, los complementos, el piso de la hora extra ni las causas por persona: sin ellos, la propia demo paga mal.

**Antes del primer cliente**
- *Todo cliente con Planilla:*
  - asueto y descanso con recargo;
  - PL-DIA-11 a PL-DIA-14;
  - cuota mínima del IGSS (PL-IGSS-MIN);
  - Excel de labores y precios;
  - interruptor de la lluvia;
  - cantidad pendiente, que entra en la demo si alcanza;
  - dos fincas en un día.
- *Con Cultivos y Planilla:* PL-JC y PL-11a a PL-11c. Sin PL-11 habría que anotar la labor dos veces, y el dueño pidió anotarla una sola.
- *Con cables y pantes:* CC-9, CC-11 a CC-14 y Excel de zonas.
- *Con Cultivos:* CC-18 y CU-TXT.

**Después:** excepciones de precio por siembra, lote y persona; mover costo entre siembras; CC-15 a CC-17; exigir motivo en toda corrección.

### Escalar al dueño

**1. ¿El complemento al salario mínimo cubre también a quien cobra solo por jornal, si su jornal está bajo el mínimo?**
- *Por qué le toca:* es dinero y cambia lo que queda de P-12. Usted decidió pagar la diferencia en destajo y horas; para el jornal sigue vigente «avisar y pedir motivo». El abogado dice que la ley no distingue. Desde el 1 de enero, un jornal de Q119.21 queda Q7.15 por día debajo del mínimo agrícola del resto del país.
- *Recomiendo:* **sí, encendido**, y que cada empresa pueda apagarlo con motivo, igual que lo ya decidido.
- *Mientras responde, no se frena nada:* el motor se programa para los tres casos. `planilla.minimo.complemento` pasa a tener tres valores: `todos`, `destajo_y_horas` y `apagado`. Queda en `destajo_y_horas`, y el jornal bajo el mínimo conserva su aviso, su motivo y su contingencia. Si dice que sí, solo cambia el predeterminado. La demo usa jornales de Q126.36 o más, o de Q132.12 o más si la finca está en el departamento de Guatemala.

**2. ¿Puede conseguir la hoja real de un día de una bananera (la del caporal y la de la empacadora) y a un caporal por 20 minutos?**
- *Recomiendo:* sí, antes de cerrar PL-DIA-7, y tapando nombres y DPI. Si la bananera tarda, sirven una hoja del cuaderno de su papá y un caporal suyo.
- *De paso:* ¿en la finca de su papá el sábado se trabaja medio día, y se paga medio o completo?
- *Si no se consigue:* se sigue con lo que dijo el agrónomo.

**3. ¿La primera demo espera a cables y pantes?** Usted pidió la captura rápida antes de la demo y que se tomaran muy en cuenta los cables y pantes. Juntos agregan muchos pasos, y la fecha estimada del 30 de diciembre se calculó antes de tener este diseño.
- *Recomiendo:* ver primero el bloque 1 y mostrar cables y pantes en una segunda vuelta, antes de enseñarlo a un bananero. La fecha nueva la da el coordinador.
- *Mientras responde:* se programa el bloque 1, que hace falta en los dos casos.

**4. Sin prisa: ¿el plátano que dura más de 3 años viene propuesto como plantación?** El contador lo recomienda (estudio 7), pero cambia su respuesta CU-P27, donde aceptó «ciclo productivo» para plátano.
- *Recomiendo:* sí, antes del primer cliente de plátano. Cada empresa puede cambiarlo.
