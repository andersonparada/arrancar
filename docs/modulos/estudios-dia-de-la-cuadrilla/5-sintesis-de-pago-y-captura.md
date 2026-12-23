# PL-DIA, «El día de la cuadrilla»: síntesis comprobada para el arquitecto

Solo leí. No corrí pruebas, tsc ni consultas a la base, y no cambié ningún archivo.

**Marcas:** [C] lo comprobé en el código o documento citado. [D] lo deduzco de lo comprobado. [M] viene de un mapa o dictamen y no lo releí.

**Rutas:**
- B = `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b`
- CUA = `/home/aparada/proyectos/arrancar/.claude/worktrees/wf_23a8cea0-0b0-18` (PL-CU, commit 39ea28da, sin unir)
- P = `B/servidor/src/modulos/planilla`, K = `B/servidor/src/modulos/cultivos`, CT = `B/servidor/src/modulos/contabilidad`, PA = `B/servidor/src/modulos/parcelas`, CP = `B/cliente/src/modulos/planilla`
- AG = `/home/aparada/.claude/projects/-home-aparada-proyectos-arrancar/herramientas/al-unir`

## Lo más importante
1. **El sistema no puede pagar hoy lo que pidió el dueño (hora, día o destajo con precio puesto antes).** No existe la hora ordinaria, el precio no tiene vigencia y la novedad no guarda ni precio ni labor. Lo primero es el motor, no la pantalla.
2. **Hay una dependencia circular que ningún mapa vio.** El diseño pide llaves de Cultivos hacia Planilla y también de Planilla hacia Cultivos, y el migrador lo rechaza. Solo puede existir un sentido.
3. **Los mapas y dictámenes no usaron cuatro archivos que ya existen en AG:** `pl-dia-respuestas-del-dueno.md`, `pl-dia-agronomo.md`, `pl-dia-agronomo-precios.md` y `pl-dia-agronomo-cables.md`. Las respuestas del dueño mandan sobre todo lo demás.
4. **Los salarios mínimos de 2027 rigen el 1 de enero y no están cargados.**
5. **Una decisión debe subir al dueño:** el complemento al mínimo (punto 4, L1).

---

## 1. Hechos comprobados

### Motor de Planilla
- [C] Días laborados = solo novedades `dias` y `unidades`. Una tarea cuenta un día entero aunque fuera medio: `P/dominio/calculo/dias.ts:64-72`.
- [C] Quien solo tiene `horas` queda con 0 días. Pierde el séptimo (`P/dominio/calculo/septimo.ts:63-67`), la revisión del mínimo (`minimo.ts:44-45`) y la bonificación (`bonificacion.ts:31-42`).
- [C] El promedio del asueto divide entre días laborados. Sin días, usa el salario diario; sin salario, da cero: `P/dominio/calculo/asuetos.ts:23-29`.
- [C] `horas` hoy significa hora extra. El tope es la jornada máxima menos la ordinaria (diurna 8, mixta 7, nocturna 6): `P/dominio/reglas-de-novedad.ts:37-40, 67-76`. Con tope de 12, 8 horas ordinarias en jornada diurna se rechazan.
- [C] Días en medios y máximo 1 por persona y fecha: `reglas-de-novedad.ts:53-64`. Las unidades no tienen tope: `:95`.
- [C] La gente con sueldo no admite `dias`: `P/aplicacion/preparador-de-novedades.ts:113-116`.
- [C] Conceptos sembrados: JORNAL, DESTAJO y HORAS_EXTRA. No hay hora ordinaria: `P/dominio/conceptos-de-ley.ts:18-24`.
- [C] Orden del precio: condición de la persona, luego `conceptos.valor`, luego salario: `P/dominio/calculo/tarifas.ts:43-54`.
- [C] `conceptos.valor` es `numeric(14,4)` sin vigencia (`P/infraestructura/persistencia/conceptos.tablas.ts:30`) y se lee vivo al calcular (`lector-de-conceptos-de-calculo.drizzle.ts:38-47`).
- [C] La novedad no guarda precio ni labor: `novedades.tablas.ts:24-51`.
- [D] Subir un precio el jueves cambia también lo trabajado de lunes a miércoles. Además, las novedades previas y las ya pagadas se vuelven a valuar para el séptimo (`P/dominio/calculo/motor.ts:34-39`), así que un precio nuevo altera la semana que cruza dos planillas.
- [C] El mínimo se mide como promedio del período: `minimo.ts:44-51`. Bajo el mínimo solo se avisa y se pide motivo, y se puede apagar: `P/dominio/aprobacion-de-planilla.ts:74-83`. No existe un complemento.
- [C] La cuota del IGSS sale de la base real, sin base mínima: `P/dominio/calculo/cuotas.ts:28-32`.
- [C] El libro de salarios calcula horas como días × jornada, y las deja vacías si el **tipo de pago de la persona** es destajo: `P/aplicacion/reportes/libro-de-salarios.ts:72-80, 113`. Con pago mixto saldrá mal [D].
- [C] La boleta muestra concepto y «cantidad × valor», sin fecha ni labor: `P/aplicacion/impresion/boleta-de-pago.ts:39-51`.

### Captura y corrección
- [C] La asistencia usa un solo concepto de día, uno de horas y uno de unidades para toda la captura; marcar día y unidades crea dos novedades y paga ambas: `CP/composables/novedades/novedades-de-captura.ts:8-13, 78-88`.
- [C] Lote máximo de 200 (`P/aplicacion/dto/novedad.dto.ts:44`), preparado en serie y releído uno por uno (`registrar-novedades.ts:77, 87-97`).
- [C] En B no existe `bloquearPersonas`; solo está en PL-CU.
- [C] La clave de envío se guarda con PK (empresa, clave): `P/infraestructura/persistencia/operaciones-idempotentes.tablas.ts:23`. Se busca y después se inserta (`registro-de-operaciones.drizzle.ts:9-24`), así que dos envíos simultáneos con la misma clave chocarían en la PK [D].
- [C] Una novedad se anula solo si ninguna planilla la tomó: `P/dominio/novedad.ts:91-95`. Volver a borrador una planilla calculada las libera: `casos-uso/planillas/volver-a-borrador.ts:10-36`.
- [C] La complementaria solo toma novedades no tomadas: `calcular-planilla.ts:28-29`. No hay camino para pagar una diferencia de precio.
- [C] `planilla.montos.ver` abre todos los montos: `P/modulo.ts:77-78`.

### Costo
- [C] Hay un solo costo por recibo, con el destino de la condición: `P/dominio/reparto-de-costo.ts:35-46`.
- [C] La tabla ya trae `modulo_de_rubro`, `labor_id` y `jornales`: `costos-de-recibo.tablas.ts:33-37`.
- [C] Tres consultas duplicarían montos con más de una fila de costo por recibo: `consultas-de-recibos.drizzle.ts:79-87`, `repositorio-de-recibos.drizzle.ts:135-145` y `reportes-de-dinero.drizzle.ts:19-22`.
- [C] `moduloDeRubro: null` está fijo en `P/dominio/eventos-de-planilla.ts:179` y `casos-uso/planillas/reparto-de-provisiones.ts:181`. La transitoria de Contabilidad existe pero nadie la usa: `CT/dominio/hechos/reglas/planilla-lineas.ts:47-52`.
- [C] Labores de Cultivos siempre acredita jornales, prestaciones y cuotas por pagar: `CT/dominio/hechos/reglas/cultivos-jornales.ts:15-38`.

### Cultivos
- [C] **`cultivos.jornales.origen` se puede configurar, pero nadie la lee** (`K/configuracion.ts:25`). `registrar-labor.ts:63-85` siempre carga el costo. Elegir «De Planilla» hoy duplicaría el costo cuando Planilla también lo contabilice.
- [C] Hay una sola tarifa diaria por empresa: `K/configuracion.ts:15-23`.
- [C] `labores` exige siembra (`K/infraestructura/persistencia/labores.tablas.ts:42`) y admite una sola parcela (`:44`). Jornales en medios: `:117`.
- [C] `trabajadores_de_labor` no tiene horas, unidades ni enlace con Planilla: `trabajadores-de-labor.tablas.ts:11-29`. `jornaleros` tampoco enlaza: `jornaleros.tablas.ts:11-25`.
- [C] `tipos_de_labor` no tiene forma de pago, unidad ni precio: `tipos-de-labor.tablas.ts:9-24`.
- [C] El auxiliar de costos no tiene origen `planilla`, exige siembra y es único por origen, documento, siembra y reversa: `costos-del-ciclo.tablas.ts:23-39, 65, 117`. La lista de orígenes también está fija en SQL: `K/migraciones/0026…sql:13, 125`; la 0029 redefine parte.
- [C] La bolsa común suma asignaciones y depreciación y resta repartos; no recibe jornales: `bolsa-de-la-localidad.drizzle.ts:21-28`.
- [C] El cierre de siembra solo rechaza labores con fecha **posterior**: `K/aplicacion/casos-uso/cierres/fecha-del-cierre.ts:36-37`. Una labor anterior sin costo de Planilla no lo impide. **Esto corrige al mapa 3.**
- [C] Registrar una labor bloquea la siembra (`repositorio-ciclos.drizzle.ts:25-28`) y el correlativo hasta el final (`B/servidor/src/core/compartido/infraestructura/correlativos-postgres.ts:12-36`, que acepta reservar varios).
- [C] No existen en el código `jornales_del_periodo`, `asignar_costo_de_planilla`, `anular_costo_de_planilla`, `vincular_jornalero`, `labor_por_anular` ni `posible_doble_costo`. PL-0c, PL-JC y PL-11 no están hechos.

### Dependencia circular (hallazgo nuevo)
- [C] El migrador cuenta `usaTablasDe` y lanza «Dependencia circular»: `B/servidor/src/core/base-datos/migrador.ts:36-62`.
- [C] El diseño pide Cultivos → Planilla (`B/docs/modulos/diseno-planilla.md:627-641, 1947-1953`), y el código anuncia Planilla → Cultivos (`P/modulo.ts:33-34`, `costos-de-recibo.tablas.ts:17-18`).

### Cables y pantes
- [C] Parcelas es un solo árbol por madre, de hasta 5 niveles, con nombre único por localidad: `PA/…/parcelas.restricciones.ts:43-47, 55, 83`. El tope por omisión es 3 y solo se cambia por instalación: `PA/configuracion.ts:53-60`.
- [C] No hay tipos Cable ni Pante: `PA/dominio/tipos-de-parcela-iniciales.ts:2-9`.
- [D] Un solo árbol no puede representar dos divisiones que no coinciden, que es lo que respondió el dueño.

### PL-CU (sin unir)
- [C] El candado ordena las personas por id (`CUA/servidor/src/modulos/planilla/infraestructura/persistencia/bloquear-personas.ts`). El orden completo es jornada, planillas de la fecha y personas: `CUA/…/repartir-jornada.ts:40-41, 81-99`.
- [C] Una jornada lleva un solo concepto de unidades y exige cuadrilla: `CUA/…/jornadas-de-cuadrilla.tablas.ts:25-38`.
- [C] El pago sale del tipo de la persona, no de la labor, y no hay hora: `CUA/…/dominio/cuadrillas/pago-del-asistente.ts:17-22`.
- [C] Cada tarea ocupa 0.5 o 1 jornal: `CUA/…/plan-del-reparto.ts:68-79`. Un destajista con tres labores no cabe.
- [C] Sus migraciones 0084-0086 chocan con B, que ya va en 0094.

### Mínimos 2027
- [C] Solo está sembrado 2026 (`P/migraciones/0001_semilla_de_cifras_2026.sql:17`); ninguna otra migración inserta mínimos.
- [C, fuente web] Acuerdo Gubernativo 244-2026, publicado el 22-12-2026. No lo cotejé contra el Diario de Centro América.

| Actividad | Depto. de Guatemala | Resto del país |
|---|---|---|
| Agrícola | Q132.12 | Q126.36 |
| No agrícola | Q142.11 | Q135.53 |
| Exportadora y maquila | Q118.83 | Q112.25 |

Fuentes: [AGN](https://agn.gt/asi-quedan-los-montos-del-salario-minimo-para-2027-en-guatemala) y [Vescco](https://vescco.tax/blog/salario-minimo-2027-en-guatemala-tabla-oficial-acuerdo-244-2026/).

---

## 2. Reglas que el diseño debe cumplir

**Pago y precios**
1. Separar tres cosas: día trabajado (máximo 1 por persona y fecha), pago por labor y reparto del costo.
2. Cada labor se paga por hora, día o destajo, con precio puesto antes por la oficina. Lleva forma, unidad, cuatro decimales y «vigente desde». Un precio usado no se edita: se crea otra vigencia.
3. El renglón copia forma, unidad y precio de la **fecha trabajada**, y el motor usa esa copia.
4. La hora ordinaria es distinta de la extra. Suma fracción de día hasta 1; el exceso de jornada lo convierte en extra el sistema, no el caporal.
5. Sin precio se guarda como «precio pendiente», nunca Q0, y bloquea calcular y aprobar.
6. El caporal no escribe precios. Los montos no deben salir en la respuesta, la auditoría ni el resultado guardado de la clave de envío para quien no puede verlos.
7. Una tarea terminada temprano vale el jornal o se paga por unidad según la labor (dueño).
8. El recibo detalla fecha, labor, forma, cantidad, precio y monto.

**Captura**

9. Se propone el último día trabajado de la cuadrilla (el lunes propone el sábado), con gente y labores, nunca cantidades. La propuesta no paga nada hasta guardar.
10. Primero la labor y luego las personas; «Todos los que quedan»; contador «26 de 28 con labor».
11. Todo se guarda en una transacción con clave de envío. Orden de candados: planillas de la fecha, personas por id, siembras por id y correlativo reservado de una vez.
12. Las lecturas van en lote, no una por persona.
13. Corregir deja rastro y solo se permite mientras ninguna planilla haya tomado el día.
14. La auditoría de precios y de correcciones es permanente.

**Costo**

15. Una sola puerta de costo por fecha: o Cultivos o Planilla, nunca las dos.
16. El pago directo va entero a su labor. Los criterios del contador para lo demás [M]: séptimo según lo devengado en la semana, bonificación por día, cuotas y provisiones según la base aportada. Los centavos cuadran exactos.
17. Al anotar, el costo es estimado y sin partida; al aprobar la planilla, real. La transitoria queda en cero por planilla.
18. Cada planilla y labor generan su propio documento de costo, por el único del auxiliar.
19. No se cierra una siembra con labores sin costo de Planilla.
20. Sin Cultivos, y en cualquier rubro, funciona la misma pantalla: Planilla no puede exigir siembra.

---

## 3. Contradicciones y cuál prevalece

| Tema | Choque | Prevalece |
|---|---|---|
| Precio | Por persona o puesto (diseño anterior) / por labor (dueño, 23-12) | El dueño. La persona conserva su jornal como valor propuesto |
| Formas de pago | P-8 decía día y destajo / hora, día y destajo | El dueño |
| Cables y pantes | Agrónomo: cable > pante en un árbol / dueño: «son divisiones aparte» | El dueño |
| Costo por labor | Proporcional a jornales (`diseno-planilla.md` §3.14) / directo a su labor (contador) | El contador |
| Momento del pago | Planilla «trae» jornales al calcular / «se guarda una vez» | Se guarda una vez: las novedades nacen en la misma transacción |
| Dónde vive | Pantalla en Planilla (agrónomo) / labor en Cultivos (dueño) | Ambas: captura y precios en Planilla; la labor la registra Cultivos por orden del mediador |
| Llaves | Dos sentidos | Solo Cultivos → Planilla. En Planilla `labor_id` queda sin llave y validado por orden; corregir el comentario de `P/modulo.ts:34` |
| Tarifa | La de Cultivos incluye bonificación (`diseno-cultivos.md` §3.9) / Planilla la suma aparte | Con Planilla, el precio es solo salario |
| Jornalero | Absorber (CU-P28) / vincular | Vincular |
| Fracciones | Cuartos (agrónomo) / medios (S14) | Pago en medios; cuartos solo para repartir costo |
| Orden de pasos | `DONDE-QUEDAMOS.md` pone PL-0c, PL-JC y PL-11 en «Después» y también adelantados | Adelantados (dueño, 23-12) |
| Mínimo | Abogado: pagar complemento / contador: proponer y confirmar / dueño (P-12 b): solo avisar | **Sin resolver: escalar (L1)** |

---

## 4. Decisiones abiertas
Salvo L1, van al especialista y luego al `representante-del-usuario`.

### De producto
- **P1. Base de datos del día.** a) Ampliar la jornada de PL-CU. b) Tablas propias. **Recomiendo b**, reutilizando cuadrilla, candado, sugeridos y alta rápida: la jornada de PL-CU admite un solo concepto y un pago por persona. Anotar/Repartir queda para contratistas y gente sin nombre, con bloqueo para no pagar por ambos caminos.
- **P2. Catálogo de labores.** a) En Cultivos. b) En Planilla, enlazado con el tipo de labor de Cultivos. **Recomiendo b**, porque sirve a todo rubro.
- **P3. Excepciones de precio.** a) Solo precio general. b) General más excepción por finca, siembra o lote. **Recomiendo b**, con solo el general en la demo.
- **P4. Dos formas para una labor.** **Recomiendo** permitirlo: el caporal ve dos tarjetas ya configuradas.
- **P5. ¿Ve el caporal el precio del destajo?** **Recomiendo** un permiso propio, apagado al inicio, y nunca jornales ni totales.
- **P6. Presente sin labor.** a) Impedir guardar. b) Guardar con aviso. **Recomiendo b.**
- **P7. Borrador.** **Recomiendo** guardarlo en el servidor: la app no guarda datos sin conexión.
- **P8. Hasta cuándo corrige el caporal.** **Recomiendo** hasta que una planilla tome el día; después, la oficina devuelve la planilla a borrador.
- **P9. Cables y pantes en la demo.** a) Una sola división. b) Las dos divisiones completas. **Recomiendo a**, dejando previsto que una labor tenga varias parcelas, y diseñar la segunda división aparte. No debe presentarse como terminado.
- **P10. Cultivos sin Planilla.** **Recomiendo** dejarlo como está para la demo y sumar hora y destajo después.
- **P11. Valor «De Planilla» en Cultivos.** **Recomiendo** ocultarlo ya y activarlo por fecha cuando el enlace exista.

### Legales (abogado)
- **L1. Complemento al mínimo. ESCALAR AL DUEÑO:** es dinero, tiene riesgo legal y cambia su P-12. a) Solo avisar. b) Proponer y que la oficina confirme. c) Calcularlo y pagarlo, encendido por omisión. **Recomiendo c**, con auditoría si se apaga. Falta fijar si se mide por día o por semana.
- **L2. Jornal pactado como piso del destajo.** **Recomiendo** que nadie gane menos que su jornal, salvo acuerdo escrito.
- **L3. Día y destajo el mismo día.** Sumar o pagar lo mayor. **Recomiendo** que lo defina cada labor y mostrarlo antes de guardar.
- **L4. Horas que forman un día.** **Recomiendo** según la jornada de la persona (8, 7 o 6), no un 8 fijo.
- **L5. Bajar un precio.** **Recomiendo** solo con vigencia futura y motivo.
- **L6. Pendientes de criterio:** día incompleto y su causa, falta «por clasificar», cobro de lo pagado de más y horas extra en labor peligrosa.

### Contables (contador)
- **C1. Qué incluye el precio.** **Recomiendo** solo salario; séptimo y bonificación aparte, dicho en la pantalla de precios.
- **C2. Siembra que cierra con planilla pendiente.** **Recomiendo** bloquear el cierre y decir qué falta.
- **C3. Labores de fin de mes sin planilla aprobada.** **Recomiendo** un aviso de cierre: hoy solo cubre reintegros y condonaciones (`P/…/avisos-de-cierre.drizzle.ts:10-34`).
- **C4. Trabajo general sin siembra.** **Recomiendo** destino por tipo de labor: bolsa común, gasto o activo en construcción.
- **C5. Base mínima del IGSS** (exp. 6688-2022) [M]. Requiere dictamen antes de tocar cuotas.
- **C6. Costo por caja y por racimo.** El dueño dijo que depende de la finca. **Recomiendo** que cada empresa elija y que lo estimado salga marcado.
- **C7. Medio día a destajo** en bonificación y séptimo: hoy cuenta entero.

---

## 5. División en pasos

**Antes de empezar**
- Unir PL-CU: migraciones renumeradas desde 0095, conservando el SQL a mano de 0085 y 0086, y prueba a 360 px.
- Unir las ramas de Cultivos CU-CT-c (0062-0066) y CU-5de (0062), que chocan entre sí.
- Cargar los mínimos 2027. Es independiente y urgente.

**Mínimo para la demo**

| Paso | Contenido | Depende de |
|---|---|---|
| D0 | Diseño y adenda PL-0c; revisión de agrónomo, abogado, contador y **seguridad** | PL-CU |
| D1 | Motor: hora ordinaria, fracción de día y precio copiado en la novedad. Pruebas de séptimo, asueto, bonificación, mínimo, libro de salarios, finiquito y complementaria | D0 |
| D2 | Catálogo de labores y precios con vigencia: permisos, auditoría y Excel de importar y exportar | D0 |
| D3 | Tablas del día, guardar y corregir: RLS por empresa y alcance, clave, candados y lote | D1, D2 |
| D4 | Pantalla de celular | D3 |
| D5 | Enlace con Cultivos: vínculo jornalero–trabajador, labor de solo cantidades, origen por fecha y costo «estimado, por confirmar» | D3, ramas de Cultivos |
| D6 | Recibo con detalle por labor | D1, D3 |
| D7 | Medición en celular y con varios caporales a la vez | D4, D5 |

Metas del agrónomo para D7: día repetido, 1 min; 30 personas y 6 labores con propuesta, 3 min; desde cero, 4 min.

**Antes del primer cliente**
1. PL-11: costo real por labor, corrección de las tres consultas que duplican, regla contable y transitoria en cero.
2. Cierre de siembra y avisos de fin de mes.
3. Complemento al mínimo, según responda el dueño.
4. Diferencia de precio por complementaria.
5. Excepciones de precio por finca, siembra y lote.
6. Cables y pantes: dos divisiones, labor en varias parcelas y costo por nivel.
7. Ganadería con el mismo enlace, y hora y destajo en Cultivos sin Planilla.

En la demo, el costo por labor debe decir «estimado»: el real no existe hasta PL-11.

---

## 6. Lo que nadie revisó
- **Seguridad:** no hay dictamen sobre PL-DIA (montos en respuestas, permiso del destajo, alta rápida desde el celular).
- **Alcance por localidad:** persona, grupo y labor en localidades distintas.
- **Velocidad real:** nada se midió en celular, con mala señal ni con diez caporales guardando a la vez. El candado de siembra y el correlativo pueden hacer fila.
- **Entrada desde los dos menús:** los módulos del cliente no pueden importarse entre sí (`B/eslint.config.js:129-140`). Falta decidir cómo Cultivos abre una pantalla de Planilla.
- **Apagar Planilla o Cultivos** con días ya anotados y origen «Planilla».
- **Semana partida** entre dos planillas con dos precios.
- **Lector de cifras:** `P/aplicacion/lector-de-cifras.ts:29-36` pide el historial en cada llamada; no comprobé si algo lo guarda en memoria.
- **Fuentes legales:** ni el Acuerdo 244-2026 ni los artículos citados por los dictámenes se cotejaron con el texto oficial.
- **Dictámenes incompletos:** abogado y contador opinaron sin las respuestas del dueño sobre cables, pantes y tareas. Hay que volver a pasarles esos puntos.
- **Sin releer por mí:** Ganadería, recibos muy largos y el enlace de cajas pagadas con la cosecha.
- **Los archivos de AG están fuera del repositorio.** Conviene pasar su contenido al diseño para que no se pierda.
