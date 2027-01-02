# Dónde quedamos

Última sesión: **2026-12-02/03**. Este archivo se reescribe al final de cada paso.

Se está implementando `docs/modulos/plan-hallazgos-contables.md` en el orden de su
sección «Dependencias y orden de implementación» (código con agentes Sonnet;
decisiones e investigación con Opus).

## Estado al 2026-12-28, 11:00 (lea primero esto; lo de abajo es historia)

- **`main` = `fdb7b4e3`**, publicado. Suite s75: servidor 26,869 (23 saltadas), cliente 8,101, generador 55. Falló una prueba de textos de la
  configuración, corregida antes de publicar (se repitió lo relacionado: 636). Demo con el reloj en el 4 de enero: 175 de 175.
- **Entró en s75** (migraciones `0191` a `0212` de Planilla): dar vacaciones con fechas, pago antes de salir, constancia y finiquito (GOCE-0, GOCE-1,
  GOCE-R, VAC-2a, b y c); constancia de liquidación entera (QA-10); asueto y primer día en una suspensión del IGSS (SUSP-1); día de descanso
  elegible en grupos quincenales y mensuales. Documentos en `planes-2026-12-28/`.
- **SEP-1 unido en `union-c`, sin publicar** (migraciones `0213` a `0216` de Planilla): cada empresa elige si una falta sin justificar rebaja el séptimo
  en proporción (por omisión) o lo quita (`planes-2026-12-28/SEPTIMO-CON-FALTA.md`). Sale con la suite s76.
- **El dueño contestó (2026-12-28):** la finca cuenta la semana de lunes a sábado y descansa el domingo: no hace falta un descanso distinto del cierre.
  A quien entra a media semana se le paga lo devengado entre 6, como hoy.
- **PL-20c-1 unido en `union-c`, sin publicar:** servidor de la planilla de Bono 14 (migraciones `0217` a `0219` de Planilla;
  `planes-2026-12-28/restos/PL-20c-1.md`).
- **QA-12 hecho** (`planes-2026-12-28/QA-12.md`): el séptimo con falta cuadra; falta cómo justificar una falta desde la pantalla.
- **En marcha** (`sep-2-y-bono-c2.js`): SEP-2 (`t_sep2`) y PL-20c-2, pantalla y boleta del Bono 14 (`t_pl20c2`). Después: suite s76 y publicar.
- **En marcha** (`boni-1.js`, `t_boni1`): BONI-1, bonificación una vez por fecha y recargo del día común en asueto o descanso
  (`planes-2026-12-28/ASUETO-TRABAJADO.md`). También va en s76.
- **En marcha** (`gan-camadas.js`): camadas de cerda, servidor (`t_ganc`) y pantallas (`t_ganct`), C1 a C3 de `planes-2026-12-26/GAN-HC.md`.
- **Después:** H3 a H6 y diseño de GA-2.
- **El dueño contestó (2026-12-27): la finca de su papá tiene cerdos y reses.** Qué cambia: `planes-2026-12-26/FINCA-GANADO.md`.
- **El dueño contestó (2026-12-28):** habrá clientes con servidor propio en su intranet (la mayoría de fincas) y otros en la nube. Decidido en
  `planes-2026-12-28/INSTALACION-LOCAL-Y-NUBE.md`. La finca de su papá va **en la nube** y sin contrato;
  los demás clientes firman antes de instalar. **En marcha** (`inst-11-y-12.js`): INST-11, avisos del servidor (`t_inst11`), e INST-12n, copia diaria a
  otro proveedor (`t_inst12`): los dos antes del primer cliente. INST-9, 10, 13 y 14, antes del primer cliente con servidor propio.
- **15:15, publicado en `main` (suite s76: servidor 27,149, cliente 8,167, generador 55, en verde; demo con el reloj en enero, en verde):** SEP-1, SEP-2,
  BONI-1, PL-20c-1, PL-20c-2 (Planilla hasta `0221`), camadas de cerda con su cierre (Ganadería `0037` y `0038`), PLANTILLA-FINCA-2, INST-11 e INST-12n.
  Las pruebas de la demo no van en la suite: correrlas con `probar-en-fecha.sh` antes de publicar cambios de Planilla. Siguiente suite: s77.
- **17:40, publicado en `main` (`69e156e2`):** ASU-EMP, ASU-PROM (Planilla hasta `0228`) y ALTA-CERO. Suite s77 en verde sobre `cbc0b0f4`; después, solo cambió
  Planilla: 5,067 pruebas del servidor y 1,404 del cliente en verde, y la demo con el reloj en enero. En una venta solo de servicios el botón se llama «Rebajar
  servicios». Restos en `planes-2026-12-28/ASUETO-TRABAJADO.md`. **El promedio del asueto tras una semana con recargo es interpretación (certeza media): que lo confirme un
  abogado antes del primer cliente con empleados.**
  QA-15 (asuetos) y QA-16 (finca desde cero por rol) en `planes-2026-12-28/`. En marcha ALTA-ROLES (`alta-roles.js`, `t_altaroles`): lo de QA-16. En marcha QA-17 (`qa-17.js`): lo de
  ASU-PROM en el navegador. Pendiente de ALTA-CERO: opción «no llevaba libros» al cerrar la carga, selector para ligar la factura a la venta de ganado y grupos
  plegables en Enlaces contables. Siguiente suite: s78.
- **18:20:** ALTA-ROLES unido en `union-c`, sin publicar (servidor 2,687 y cliente 2,426 de lo tocado y la demo en enero, en verde). Va en s78 con ALTA-2.
- **18:35:** ALTA-2 unido en `union-c` (Ganadería `0039`; servidor 2,019 y cliente 791 en verde); **s78 en marcha** con ALTA-ROLES y ALTA-2. QA-17
  (`planes-2026-12-28/QA-17.md`) confirmó las cifras de ASU-PROM y halló que «Volver día común» revive novedades anuladas a mano: **ya está en `main`**; en marcha REC-1
  (`rec-1.js`, `t_rec1`). En marcha COMP-1 (`comp-1.js`, `t_comp1`): **no se une sin COMP-2, y a `main` no antes del 15 de febrero**.
  Falta ver en el navegador, a 390 px, lo de ALTA-ROLES y ALTA-2 (QA-18).
- **18:50:** COMP-1 hecho y revisado, en la rama local **`comp`** (no en `union-c`). En marcha COMP-2 y COMP-3 (`comp-2-3.js`, `t_comp2`, `t_comp3`), que parten de ella; al
  terminar, avanzar `comp`. Al unir en febrero: renumerar migraciones (CxC `0050` y `0051`, CxP `0023`, Terceros `0012`).
- **Respuestas del dueño para llevar cada módulo al 100:** `planes-2026-12-28/RESPUESTAS-MODULOS-AL-100.md`. Módulo de factura electrónica con varios certificadores y módulo de Producción (por lote
  y al vender), en diseño (`fel-y-produccion-0.js`); séptimo sobre comisión, sí; el año se reabre mes a mes, sin CA-9b.
- **PUBLICADO en `main` (31-12, 19:55):** suite s90 sobre `3055cf541`, toda en verde (servidor 28,742, cliente 8,648, generador 55) y demo con el reloj en el 4 de enero, 61 de 61; después solo cambiaron documentos. Entraron FEL C18 (CxC `0082` y `0083`, FEL `0010` a `0012`, Libro de ventas `0013` y `0014`) y PRO-8a a 8e (Producción `0008` y `0009`; el módulo no se ofrece hasta su recorrido). Siguiente suite: s91; siguiente prefijo: `t_unc_127`.
- **20:20 (31-12):** en `union-c`, sin publicar: **PL-COM-d** (Planilla `0236` y `0237`), con Planilla, core y sus pruebas de API en verde. Queda su segunda parte: el complemento de las vacaciones «con su sueldo» (`restos/PL-COM-d.md`, punto 3 del dictamen). Siguiente prefijo: `t_unc_129`.
- **20:45 (31-12):** también en `union-c`, sin publicar: **FEL C18C** (CxC `0084`, FEL `0013`), comprobado. En marcha: `cierre-3.js` (PL-COM-e, complemento de vacaciones; luego INV-MERMA con cotejo del contador), `produccion-10.js` (quesería de ejemplo, recorrido y correcciones; VENTA-MONTO ya aprobado en su rama) y `ordenes-4.js` (C6). Siguiente prefijo: `t_unc_131`.
- **21:00 (31-12):** **bloque C de Órdenes de compra completo** (C1 a C6) en la rama `presupuestos` = `e6f68df76`, que ya trae `main` hasta `24e8687fa` con sus migraciones renumeradas (Inventarios `0046` a `0054`, Contabilidad `0049`). **Suite s91 corriendo sobre esa rama**, en el worktree `wf_4c97aaeb-165-5` (no cambiarlo mientras corre). Falta D, que espera a un cliente con varias personas que autoricen, y «Hay que comprar». Restos: `restos/ORD-C5-C6.md` (en esa rama). Lanzado `activos-9.js` (CT-ORI-l).
- **22:00 (31-12):** en `union-c`, sin publicar: **PL-COM-e** (Planilla `0238`), comprobado, y **CT-ORI-l** (Contabilidad `0049`; choca con la `0049` de `presupuestos`: renumerar allá al traer lo nuevo). CT-ORI-v queda obligatorio antes del primer cliente con Activos fijos y Contabilidad. La rama `presupuestos` = `e8c0d2c0b` suma dos arreglos de pantalla que encontró s91. Aprobados en su rama: VENTA-MONTO y la quesería de ejemplo. En marcha: PRO-8G-C (correcciones del recorrido), INV-MERMA y `planilla-conta-1.js` (CT-ORI-p). Después: suite s92 y publicar. Siguiente prefijo: `t_unc_135`.
- **Suite s91 sobre `presupuestos`:** servidor 29,423 y generador 55 en verde; cliente 8,772 en verde y 2 fallas, y una regla de ESLint, las tres corregidas y comprobadas por separado. La rama queda en `a33890fff`. Siguiente prefijo: `t_unc_136`.
- **22:10 (31-12):** unidos en `union-c`: **VENTA-MONTO**, la **quesería de ejemplo** y **PRO-8G-C** (Ventas `0085` y `0086`, renumeradas). La factura de la leche sin Cuentas por pagar sale a LC-DP. Siguen INV-MERMA y CT-ORI-p; en Producción sigue `produccion-11.js`: reporte de rendimiento PRO-8f; la carnicería de ejemplo y su recorrido esperan a INV-MERMA. Comprobado tras la unión (cliente 2,175; API 3,626; módulos del servidor en verde). Siguiente prefijo: `t_unc_139`.
- **22:50 (31-12):** unidos en `union-c`: **INV-MERMA** (Inventarios `0046` a `0049`, Contabilidad `0050`) y **CT-ORI-p** (Planilla `0239`, Contabilidad `0051`). La rama `presupuestos` debe renumerar sus Inventarios `0046` a `0054` y su Contabilidad `0049` al traerlos. Antes de la primera carnicería de régimen general: comparar el art. 14 del AG 213-2013 en la SAT. Comprobándose con `t_unc_139` a `t_unc_142`; después, suite s92 y publicar.
- **23:00 (31-12):** suite **s92** corriendo sobre `4615cd716` (todo menos PRO-8f). Unido y comprobado después: **PRO-8f**, reporte de rendimiento (`981070d9d`). En marcha: `carniceria-1.js` (ejemplo, recorrido y correcciones) y `rendimiento-2.js` (PRO-8F-C, criterio del experto ganadero). PRO-8F-C ya unido y comprobado. Siguiente prefijo: `t_unc_143`.
- **23:50 (31-12): publicado en `main`** todo lo de `4615cd716` más el arreglo de la hoja de la quesería. Suite **s92**: servidor 28,972, cliente 8,727 (la única falla era esa hoja, corregida), generador 55; ensayo de la demo con fecha de enero en verde. En `union-c`, sin publicar: PRO-8f y PRO-8F-C. Siguiente suite: s93. Siguiente prefijo: `t_unc_144`.
- **00:15 (01-01-2027):** unido en `union-c` **CT-ORI-v** (sin migraciones). En marcha: recorrido y correcciones de la carnicería (`carniceria-1.js`). Al terminar: traer `union-c` a `presupuestos` (renumerar Inventarios `0046` a `0054` y Contabilidad `0049`) y suite s93. Siguiente prefijo: `t_unc_146`.
- **00:50 (01-01-2027):** suite **s93** corriendo sobre `8f1985edc` (PRO-8f, PRO-8F-C y CT-ORI-v). La **carnicería de ejemplo** y sus correcciones están en la rama `worktree-wf_5cfb82bf-222-6`, aprobadas en código pero **sin unir**: traen una partida nueva (venta sin factura en régimen general, cuenta 2.1.30) que el contador no había visto y que puede contar dos veces el ingreso si la factura se registra después. `carniceria-2.js` (CARN-D) la valida con el contador y el representante y corrige en ese mismo worktree. Trae Inventarios `0050` y `0051`. Siguiente prefijo: `t_unc_148`.
- **01:30 (01-01-2027):** unida en `union-c` la **carnicería de ejemplo** con CARN-C y CARN-D (Inventarios `0050` y `0051`; la partida de la venta sin factura la confirmó el contador). Lanzados `ventas-d1.js` (D1 y D4: ligar la factura con la venta ya anotada; obligatorio antes de la finca si factura después) y `peso-d2.js` (D2: corrección de peso del lote; obligatorio antes de la primera carnicería). Después D3, D5 y D6 (`restos/CARNICERIA.md` §5). Siguiente prefijo: `t_unc_151`.
- **01:48 (01-01-2027):** **publicado `110c4e4e9`** tras la suite **s93** (servidor 29,019; 5 fallas solo de pruebas, 4 por el cambio de año, ya corregidas; cliente 8,747; generador 55) y la demo de enero 61/61: PRO-8f, PRO-8F-C y CT-ORI-v. La carnicería unida en `union-c` pasa sus pruebas de lo tocado; sale con la suite **s94**, junto con VCJ-9 (`wf_5ff20d0a-ceb`) y PRO-PESO (`wf_f928e728-f72`) si terminan a tiempo. Siguiente prefijo: `t_unc_151`.
- **03:30 (01-01-2027):** **VCJ-9** (A y B) aprobado en código, rama `worktree-wf_5ff20d0a-ceb-10`, **sin unir**: falta que `seguridad` y `arquitecto-de-datos` aprueben las funciones de la liga (condición del representante). Lo hace `ventas-d1-c.js` (VCJ-9-C), que también cierra los restos. Trae CxC `0087`–`0090` y Libro de ventas `0015`. Después: **D1-i** (factura diaria de pequeño contribuyente), antes de la primera tienda de ese régimen. PRO-PESO: servidor aprobado, pantallas en curso.
- **03:40 (01-01-2027):** unido **PRO-PESO** en `union-c` (Inventarios `0052`, Producción `0010`–`0012`, Cultivos `0087`). `peso-d2-c.js` (PRO-PESO-C) agrega las pruebas de dinero que faltaban (mes cerrado de punta a punta, lote hijo, dos personas a la vez, otra empresa y otra bodega), y los restos chicos. Siguiente prefijo: `t_unc_153`.
- **03:45 (01-01-2027):** la unión de PRO-PESO quedó comprobada (API 1,083; módulos 6,229; cliente 1,846; todo en verde). Lanzado `lc-dp.js`: **LC-DP**, «Factura pagada fuera del sistema» (contador, diseño, representante, servidor y pantallas). La suite **s94** espera a VCJ-9-C y PRO-PESO-C.
- **03:55 (01-01-2027):** unido **PRO-PESO-C** en `union-c` (sin migraciones). Antes de la primera carnicería queda por agregar la prueba de anular una venta después de corregir con el mes cerrado (`restos/PRO-PESO.md`). Siguiente prefijo: `t_unc_155`.
- **04:05 (01-01-2027):** unido **VCJ-9** (A, B y C) en `union-c`, aprobado por el contador, `seguridad` y Opus (CxC `0087`–`0092`, Libro de ventas `0015`). Suite **s94** con todo lo unido: carnicería, PRO-PESO y VCJ-9. Lanzado `ventas-d1-i.js` (VCJ-9-D): pruebas reales que faltaban, confirmación del representante y **D1-i**, factura diaria de pequeño contribuyente. Siguiente prefijo: `t_unc_157`.
- **PUBLICADO en `main` = `8b8f8d743` (01-01-2027, 05:12):** carnicería de ejemplo (EJ-CARNICERIA, CARN-C, CARN-D), corrección de peso (PRO-PESO A, B y C) y ligar la factura con la venta (VCJ-9 A, B y C). Suite s94 en verde: servidor 29,185 (34 saltadas), cliente 8,789, generador 55. Demo con el reloj en el 4 de enero, ahora también con carnicería y quesería: 86 de 86. Siguen en marcha `lc-dp.js` (LC-DP-A) y `ventas-d1-i.js` (VCJ-9-D ya aprobado en su rama; D1-I-A programándose). Cuando los dos entren a `union-c`, traer todo a `presupuestos` y renumerar allá una sola vez. Siguiente suite: s95; siguiente prefijo: `t_unc_157`.
- **05:45 (01-01-2027):** LC-DP-A (servidor de «Compras ya pagadas», rama `worktree-wf_5e2c8e26-65c-5`) aprobado por el contador; Opus halló que dos pagos a la vez podían usar el mismo cheque por más de su monto. En marcha `lc-dp-2.js`: esa corrección, pruebas que faltaban y las pantallas (LC-DP-B). Después, **LC-DP-9**: salida automática del dinero guardado, antes del primer cliente con Libro de compras y Ventas y cobros sin Cuentas por pagar. **Pendiente del dueño (no frena):** si se vende el Libro de compras sin los otros tres módulos; se recomienda que sí. D1-I-A (servidor de la factura diaria) aprobado; D1-I-B, sus pantallas, en marcha.
- **05:52 (01-01-2027):** unidos en `union-c`, sin publicar: **VCJ-9-D** y **D1-i**, factura del día del pequeño contribuyente y «Registrar su factura» (CxC `0093` a `0095`; `restos/D1-I.md`). Comprobado tras la unión: tipos, pantallas, módulos y API de ventas en verde. Lanzado `ventas-d3.js`: confirmación del representante, revisión de `seguridad`, arreglos (D1-I-C) y **D3**, reporte del IVA pendiente de documentar con aviso al cerrar. Sigue `lc-dp-2.js`. Siguiente prefijo: `t_unc_159`.
- **07:06 (01-01-2027):** unido en `union-c`, sin publicar: **LC-DP** A y B, «Compras ya pagadas» (Libro de compras `0051` a `0053`, Contabilidad `0052`; `restos/LC-DP.md`). Comprobándose con `t_unc_159` y `t_unc_160`. Lanzado `lc-dp-9.js`: el efectivo pagado baja solo del dinero guardado (LC-DP-9), remates, quesería de ejemplo sin Cuentas por pagar y recorrido. Sigue `ventas-d3.js` (D1-I-C y D3-A aprobados; D3-B en marcha). Después: suite s95 y publicar. Siguiente prefijo: `t_unc_161`.
- **07:25 (01-01-2027):** unidos en `union-c`: **D1-I-C** y **D3**, cierre de la factura del día y reporte «Ventas pendientes de factura» con aviso al cerrar (CxC `0096`). LC-DP comprobado tras la unión. Suite **s95** con todo: VCJ-9-D, D1-i, D3 y LC-DP. Sigue en marcha `lc-dp-9.js`. Siguiente prefijo: `t_unc_161`.
- **PUBLICADO en `main` = `8fa1241de` (01-01-2027, 08:33):** VCJ-9-D, D1-i (factura del día y «Registrar su factura»), D3 («Ventas pendientes de factura») y LC-DP A y B («Compras ya pagadas», apagada de fábrica). Suite s95: servidor 29,368 en verde y 2 fallas de LC-DP, corregidas y repetidas con todo Bancos y Libro de compras; cliente 8,856; generador 55. Demo con el reloj en el 4 de enero, en verde. LC-DP-9 (servidor) aprobado en su rama; LC-DP-10 (pantallas y recorrido) en marcha. Antes de un cliente con Libro de compras y Ventas y cobros sin Cuentas por pagar, debe estar LC-DP-9. Siguiente suite: s96; siguiente prefijo: `t_unc_163`.
- **08:49 (01-01-2027):** unido en `union-c`: **LC-DP-9**, el efectivo de una compra baja solo del dinero guardado, con pantallas, recorrido y guía (CxC `0097` y `0098`, Libro de compras `0054`). LC-DP-10 (pagar desde la caja de un turno) queda para después de la demo; la quesería de ejemplo cambia a «Compras ya pagadas» también después. La rama `presupuestos` = `d7d8d10a1` (local) ya trae s95 con sus migraciones renumeradas (Inventarios `0053` a `0061`, Contabilidad `0053`); cliente y módulos en verde salvo dos cuentas de variables. Lanzado `finca-qa-21.js`: remates y recorrido de la finca desde cero con todo lo nuevo. Después: suite s96 y publicar. Siguiente prefijo: `t_unc_163`.
- **09:16 (01-01-2027):** rama `presupuestos` = `6447b26a5`, subida, con s95 incluida y comprobada: cliente 8,970, módulos 18,991 y API 3,473 (una falla que no es del programa: `cuentas-por-pagar-reportes-rendimiento` pide una base recién creada y falla al repetirla con el mismo prefijo, también en `main`; limpie el prefijo antes de repetirla). Falta traerle LC-DP-9 en la próxima. Siguiente prefijo: `t_unc_164`.
- **10:59 (01-01-2027):** unido en `union-c`: **REMATES-1** y **QA-21 de la finca desde cero** (Libro de ventas `0016`; cifras al centavo, sin fallas que detengan; `restos/QA-21-FINCA.md`). Comprobándose con `t_unc_164` y `t_unc_165`. Lanzados `finca-qa-21-d.js` (`t_qa21d`: seguridad, ganadero y textos) y `lc-dp-11.js` (`t_lcdp11`: lo que falta antes de encender «Compras ya pagadas» a un cliente). Después: suite s96 y publicar.
- **11:21 (01-01-2027):** lo unido por la mañana quedó comprobado (cliente 4,826, módulos 7,996, API 3,530, sin fallas; bases borradas). Unido **QA-21-D** (textos, seguridad y ganadero), todavía sin su comprobación conjunta. Siguen `lc-dp-11.js` y `finca-qa-21-e.js` (`t_qa21e`: puntos 9 y 10, primer mes de la finca). Después, suite s96. Siguiente prefijo: `t_unc_166`.
- **11:43 (01-01-2027):** unidos **QA-21-E** (primer mes de la finca, con la nota del IVA en la renta; cliente 8,894 y servidor 4,506 en verde) y **LC-DP-11** (Libro de compras `0055`, Planilla `0240`; `restos/LC-DP.md`). **Suite s96 lanzada** en `integracion` (`registros/s96`); después, la demo del 4 de enero, publicar y limpiar. Siguiente prefijo: `t_unc_168`.
- **PUBLICADO en `main` = `c85520566` (01-01-2027, 20:05):** LC-DP-9, REMATES-1, QA-21 de la finca desde cero (C, D y E) y LC-DP-11. Suite s96: servidor 29,469, cliente 8,909, generador 55, sin fallas; revisión completa en verde; demo del 4 de enero 87/87. Bases borradas. La sesión se cortó después de la suite y se perdió la carpeta temporal (`r.py`, `cmp.py`). Nada en marcha. Sigue: traer esto a `presupuestos`.
- **20:45 (01-01-2027):** unido en `union-c`, sin publicar: **VISTA-96** (seis textos y datos que faltaban, vistos en el navegador; `restos/QA-21-FINCA.md`). Lanzado `vista-s96-b.js` (`t_v96b`: remates y volver a ver). La rama `presupuestos` ya trae s96 en su worktree (`9f4fc91e4`): cliente 9,023 y módulos 19,038 en verde; API corriendo con `t_pres_5`; falta subirla.
- **21:22 (01-01-2027):** unida **VISTA-96-B** (aprobada, sin publicar). Segunda vista: cinco hallazgos, ninguno de cifras; lanzado `vista-s96-c.js` (`t_v96c`). En `presupuestos` (worktree, `c5631ba91`, sin subir) se corrigió una traba entre ligar y anular una nota de crédito; API repitiéndose con `t_pres_7` y `t_pres_8`.
- **21:51 (01-01-2027):** unida **VISTA-96-C** (aprobada por el contador y Opus, sin publicar): «Registrar su factura» pide el concepto de ingreso que faltaba y el cheque a nombre de otro avisa. Cuando termine la API de `presupuestos`: subirla y lanzar la **suite s97** en `integracion`, con la demo del 4 de enero, y publicar.
- **22:03 (01-01-2027):** rama `presupuestos` = `c5631ba91`, subida, con s96 incluida: cliente 9,023, módulos 19,038 y API 10,921 en verde. **Suite s97 lanzada** en `integracion` (`registros/s97`).
- **PUBLICADO en `main` = `f6672df72` (01-01-2027, 23:02):** VISTA-96, VISTA-96-B y VISTA-96-C. Suite s97: servidor 29,492, cliente 8,924, generador 55, sin fallas; demo del 4 de enero 87/87. Bases borradas. En marcha `vista-s96-d.js` (`t_v96d`): puntos bajos de VISTA-96-C y verla en el navegador. Sigue: traer esto a `presupuestos`. «Pagar de contado» queda para después: el dueño respondió (02-01-2027) que en la finca se compra en efectivo solo de vez en cuando.
- **23:58 (01-01-2027):** unida en `union-c`, aprobada y sin publicar: **VISTA-96-D**. La última vista confirmó cifras y partidas; en marcha `vista-s96-e.js` (`t_v96e`): que una misma factura no respalde dos ventas de ganado, y los bajos. Entra en la próxima suite, s98.
- **00:11 (02-01-2027):** unida en `union-c`, aprobada y sin publicar: **VISTA-96-E** (CxC `0099`, Ganadería `0040`): la venta y su factura son un solo respaldo en las ventas de ganado. **Nada en marcha.** Sigue: suite s98 con VISTA-96-D y E, la demo del 4 de enero y publicar; después, traerlo a `presupuestos`. Siguiente prefijo: `t_unc_168`.
- **PUBLICADO en `main` = `e2b678d20` (02-01-2027, 05:06):** VISTA-96-D y VISTA-96-E. Suite s98: servidor 29,510, cliente 8,935, generador 55, sin fallas; demo del 4 de enero 87/87. Bases borradas. Rama `presupuestos` = `ad240eecc`, subida, con lo mismo (cliente 3,222, módulos 8,933 y API 883 de lo tocado, en verde). En `union-c`, aprobada y sin publicar: **VISTA-98** (pagos a proveedores a 1.1.19, saldo de bodega antes de la apertura y notas sin ligar; `restos/LC-DP.md`), con su comprobación corriendo (`t_unc_168`). En marcha `vista-s98-b.js` (`t_v98b`): una factura de varias ventas puede respaldar varias ventas de ganado, tres detalles de la vista y los textos de VISTA-98. Después: verlo en el navegador, suite s99 y publicar. Siguiente prefijo: `t_unc_169`.
- **05:14 (02-01-2027):** VISTA-98 comprobada en `union-c` (cliente 2,792 y servidor 11,885 de lo tocado, en verde). Unida **VISTA-98-B** (aprobada, sin publicar; Ganadería `0041`): una factura de varias ventas puede respaldar varias ventas de ganado, con candado por empresa al ligar. En marcha `vista-s98-c.js` (`t_v98c`): remates y vista en el navegador; parte de la rama de VISTA-98-B. Después: suite s99, demo del 4 de enero, publicar y traerlo a `presupuestos`.
- **05:54 (02-01-2027):** unidas **VISTA-98-C** y **VISTA-98-D** (aprobadas, sin publicar; sin migraciones). Vista en el navegador de VISTA-98, B y C: cifras y partidas cuadran a mano; D no se ha visto en pantalla. **Suite s99 lanzada** en `integracion` (`registros/s99`), con la demo del 4 de enero. Después: publicar, limpiar y traerlo a `presupuestos` (revisar si choca Ganadería `0041`).
- **PUBLICADO en `main` (02-01-2027, 06:56):** VISTA-98, B, C y D. Suite s99 sobre `028261db1`: servidor 29,543, cliente 8,950, generador 55 y revisión completa en verde; nueve fallas de un mismo archivo (`liga-desde-la-venta.prueba.ts`), porque su factura de ejemplo no traía serie ni número: corregido solo ese archivo y repetido en verde (`956fb610b`), sin repetir la suite. Demo del 4 de enero 87/87 sobre `956fb610b`. Rama `presupuestos` = `9c75843df`, subida, con lo mismo (cliente 3,440, módulos 11,214 y API 2,760 de lo tocado). Bases borradas. **Nada en marcha.** Sigue: ver VISTA-98-D en el navegador; en el Libro de ventas, «Usar las elegidas» todavía registra sin resumen de confirmación; los puntos bajos en `restos/QA-21-FINCA.md` y `restos/LC-DP.md`. Siguiente prefijo: `t_unc_170`; siguiente suite: s100.
- **PUBLICADO en `main` = `a3492a10a` (31-12):** suite s89 con 28,629 del servidor, 8,617 del cliente y 55 del generador en verde; cinco fallas de un mismo archivo, por un motivo de anulación muy corto en la propia prueba (fallaba cuando ganaba el pago), corregidas y repetidas en verde. Demo con el reloj en el 4 de enero: 61 de 61. Aprobados en sus ramas, sin unir: FEL-18A, PRO-8a a 8d, ORD-C3. Programándose: FEL-18B, PRO-8E, ORD-C4. Siguiente suite: s90; siguiente prefijo: `t_unc_126`.
- **18:45 (31-12):** en `union-c`, sin publicar: **FEL C18** completo (CxC `0082` y `0083`, FEL `0010` a `0012`, Libro de ventas `0013` y `0014`); cliente 8,626 y servidor 6,012 en verde. Las pruebas de la API toman «hoy» con `hoyEnGuatemala()` (`pruebas-api/soporte/hoy.ts`): con la hora universal fallaban después de las 18:00. En marcha: `produccion-8.js` (PRO-8E), `cierre-1.js` (PL-COM-d y FEL-18C), `ordenes-3.js` (termina C4; luego C5 y C6, rama `presupuestos` = `08681e7b3` con C3). Siguiente prefijo: `t_unc_127`.
- **18:55 (31-12):** PRO-8a a 8e unido (Producción `0008` y `0009`). **Suite s90 corriendo** sobre `3055cf541`; en verde, demo de enero y publicar. En marcha `produccion-9.js`: VENTA-MONTO, quesería de ejemplo, recorrido PRO-8g y sus correcciones. El dueño contestó INV-MERMA: separar con estudio de un experto. Tras un corte de internet (19:20) los tres trabajos se retomaron con `produccion-10.js`, `cierre-2.js` y `ordenes-4.js` (C4 aprobado; `presupuestos` = `b630496ce`). Luego: INV-MERMA, ejemplo de carnicería y el reporte «Lo que faltó en los conteos».
- **16:30 (31-12):** la suite s88 dio una sola falla (28,625 en verde), ya corregida al unir INV-DUENO. **Suite s89 corriendo** sobre `041f1d276`, que suma INV-DUENO (Inventarios `0045`) y anotar en quintales lo que se lleva en libras; en verde, demo de enero y publicar. Rama `presupuestos` = `d9af7fefc` (Órdenes C1 y C2; sus migraciones de Inventarios `0045` a `0050` se
  renumeran al traer `union-c`). **En marcha:** `produccion-8.js` (PRO-8AB), `fel-10.js` (C18A) y `ordenes-2.js` (C3 y C4; `t_ordc3`, `t_ordc4`).
- **15:30 (31-12):** unido PRO-7 en `union-c` (`54a32220d`; `restos/PRO-7.md`). **Suite s88 corriendo** sobre ese commit; si sale en verde, demo de enero y publicar. Diseño de un lote que da varios productos aprobado por el representante (`PRODUCCION-VARIOS.md`: primero queserías, después carnicerías). **En marcha:** `produccion-8.js` (INV-DUENO y PRO-8a a 8e; `t_invdue`,
  `t_pro8ab`, `t_pro8cd`, `t_pro8e`), `fel-10.js` (C18) y `ordenes-1.js` (C1 aprobado, va C2). Después de PRO-8e: VENTA-MONTO, ejemplo y recorrido de quesería, INV-MERMA y carnicería.
- **15:15 (31-12), unido en `union-c` (`00b8d9323`), sin publicar y en verde:** Factura electrónica C17 (`restos/FEL-C17.md`, con el dictamen y las decisiones) y PL-COM-c (`restos/PL-COM-c.md`). **En marcha:** `fel-10.js` (C18A y C18B, `t_fel18a`, `t_fel18b`), `produccion-7.js` (`t_pro7`) y `ordenes-1.js` (C1 y C2 en la rama `presupuestos`, `t_ordc1`, `t_ordc2`). La suite
  s88 corre cuando se una Producción o al terminar el día.
- **14:45 (31-12):** el dueño pidió usar «los agentes necesarios» (ya no de uno en uno) y contestó tres preguntas (`RESPUESTAS-MODULOS-AL-100.md`, puntos 14 a 16; **Producción se va a vender pronto**). Unido en `union-c` (`f94a917d1`), sin publicar: DET-5C, en verde. Rama `presupuestos` = `0dee14bb` («Me llegó» completo, B1 a B5; falta la revisión de campo del
  agrónomo). **En marcha:** `fel-9.js` (C17, `t_fel17`), `produccion-7.js` (PRO-7, `t_pro7`, y el diseño de un insumo que da varios productos), `detalles-8.js` (PL-COM-c, `t_plcomc`). Después: órdenes de compra (bloque C, en `presupuestos`) y la suite s88 antes de publicar.
- **13:00 (31-12), unido en `union-c` (`054f7c71`), sin publicar:** DET-5 (comisiones en vacaciones y finiquito, enlaces de fábrica; Planilla `0235`). Revisión en verde, cliente 8,609, servidor 10,962 de los módulos tocados. Dictamen y restos en `restos/DET-5.md`. **En marcha, uno a la vez:** `detalles-7.js`
  (DET-5C: el promedio de 3 meses tomaba un día de más; `t_det5c`). Después `me-llego-3.js` (B5, parte de `…c65-13`), y la suite s88 antes de publicar.
- **11:35 (31-12), publicado:** `main` = `56ec63ab`. Trae Factura electrónica completa con el simulador (C9 a C16, apagada). Suite s87: 28,541 de 28,543 en verde; las dos que fallaron se corrigieron (orden de líneas iguales en la boleta, y una prueba que caía en el asueto del 1 de enero) y se
  repitió Planilla completa (4,968) y la demo de enero (61). **En marcha, uno a la vez:** `detalles-6.js` (comisiones en vacaciones y finiquito; enlaces de préstamos y vista en el navegador; `t_det5b`, `t_det5a`). Después: «Me llegó» B5 en la rama `presupuestos`.
- **10:15 (31-12):** recorrido C16 de Factura electrónica hecho y sus correcciones unidas en `union-c` (sin errores de dinero ni de permisos; restos en `restos/FEL-C16.md`). **Suite s87 corriendo** con C9 a C16. Después de publicar sigue `detalles-5.js`.
- **09:00 (31-12), unido en `union-c`:** Factura electrónica C13, C14 y C15 (Cuentas por cobrar hasta `0081`, facturacion-fel hasta `0009`; restos en `restos/FEL-C13-a-C15.md`). **Sigue:** recorrido C16 (`fel-8.js`, `t_fel16`), suite s87, demo de enero y publicar.
- **31-12, el dueño pidió continuar.** Sigue un trabajo y un agente a la vez. **En marcha:** `fel-7.js` (terminar C13 y C14, y C15; `t_fel13`, `t_fel15`), en lugar de `fel-6.js`.
- **12:25 (29-12), en pausa a pedido del dueño hasta el jueves 31 de diciembre: no lanzar nada antes.** `main` = `d6d94774`, publicado. `union-c` tiene además Factura electrónica C9 a C12, con sus pruebas en verde y sin suite completa (sería la s87). Al volver, un trabajo y un agente a la vez:
  1. `fel-6.js`: los restos de C11 y C12 y C13 están escritos; falta C14 (cambio de certificador). Están en `worktree-wf_6b4bfd1e-86a-2`, **sin terminar de entregar y sin revisar**; terminar, revisar y seguir con C15. La respuesta del representante está en `restos/FEL-C11-y-C12.md`.
  2. Recorrido C16 (texto en `fel-4.js`), suite s87, demo de enero y publicar.
  3. `detalles-5.js` y «Me llegó» B5 (`worktree-wf_f3bcdd48-c65-13`, a medias; va a la rama `presupuestos`).
- **11:45 (29-12), unido en `union-c`:** Factura electrónica C11 y C12 (Cuentas por cobrar `0069` a `0075`, Contabilidad `0048`; restos en `restos/FEL-C11-y-C12.md`). **En marcha, uno a la vez:** `fel-6.js` (C13 a C15; `t_fel13`, `t_fel15`). Después: recorrido C16, suite s87 y publicar.
- **09:10 (29-12), publicado:** `main` = `d6d94774` (suite s86 en verde: servidor 28,374, cliente 8,553, generador 55; demo de enero 61 de 61). Trae Producción completa (apagada) y los detalles 4A y 4B. **Unido después en `union-c`:** Factura electrónica C9 y C10 (Cuentas por cobrar `0067` y
  `0068`; restos en `restos/FEL-C9-y-C10.md`). **En marcha, uno a la vez:** `fel-5.js` (C11 y C12; `t_fel11`, `t_fel12`).
- **08:20 (29-12):** Producción completa unida en `union-c` (PRO-6 y correcciones del recorrido; pendientes en `planes-2026-12-28/PRO-QA.md`). **Suite s86 corriendo** con esto y los detalles 4A y 4B. Al salir en verde y publicarse, sigue Factura electrónica (C9 y C10 por unir, C11 en adelante).
- **Desde el 29-12, a pedido del dueño («dale de uno en uno»): un solo trabajo y un solo agente a la vez.** Orden: Producción (hecha), Factura electrónica, detalles 5 y «Me llegó». `main` = `1b7c2c54`. `union-c` tiene además los detalles 4A y 4B, con sus pruebas en verde y sin suite completa (sería la s86). Para retomar:
  - **Factura electrónica:** C9 y C10 aprobados en `worktree-wf_728429d2-5ac-9` (sin unir; sus migraciones de Cuentas por cobrar se renumeran desde `0067`). C11 a medias en `worktree-wf_728429d2-5ac-13`. Faltan C12 a C16. Guion: `fel-4.js`.
  - **Producción:** PRO-6 aprobado en `worktree-wf_561d985e-5cd-1` (sin unir). Las correcciones del recorrido, a medias y sin revisar, en `worktree-wf_561d985e-5cd-8`; informe en `planes-2026-12-28/PRO-QA-INFORME.md`. Guion: `produccion-4.js`.
  - **«Me llegó»:** B1 a B4 aprobados en `worktree-wf_f3bcdd48-c65-7`; B5 (pantallas) a medias y sin revisar en `worktree-wf_f3bcdd48-c65-13`. Van a la rama `presupuestos`, no a `main` antes del 15 de febrero. Guion: `me-llego-2.js`.
  - **Detalles 5:** no se programó nada (comisiones en vacaciones y finiquito, enlaces de préstamos, ver en el navegador los detalles 4). Guion: `detalles-5.js`.
- **07:55 (29-12), unido en `union-c` para s86:** `detalles-4.js` (Libro de compras `0050`, comprobada con datos: conserva los enlaces; Cuentas por cobrar `0065` y `0066`; Planilla `0233` y `0234`; restos y dictámenes en `restos/DET-4.md`): aportes y retiros de
  socios de fábrica, una factura por varios recibos, notas del balance, aviso del asueto por venir y reserva fija en el recibo. **En marcha:** `detalles-5.js` (`t_det5a`, `t_det5b`), `fel-4.js`, `produccion-4.js` y `me-llego-2.js`. Lo que `fel-4.js` agregue a
  Cuentas por cobrar se renumera desde `0067`.
- **07:25 (29-12), publicado:** `main` = `1b7c2c54` (suite s85 en verde: servidor 28,301, cliente 8,527, generador 55; demo de enero comprobada). Trae Factura electrónica C3, C4, C5 y C8 y Producción PRO-5, 5c y 4d (los dos módulos, apagados).
- **06:30 (29-12), unido en `union-c`:** Producción PRO-5, PRO-5c y PRO-4d (Producción `0005` a `0007`; restos en `restos/PRO-5-a-PRO-QA.md`). **Suite s85 corriendo** con esto y Factura electrónica C3, C4, C5 y C8. **En marcha:** `produccion-4.js` (PRO-6: el estado de
  costo no cuadraba con traslados entre bodegas; luego el recorrido PRO-QA; `t_pro10`, `t_pro11`), `fel-4.js`, `me-llego-2.js` y `detalles-4.js`.
- **06:00 (29-12), unido en `union-c` para s85:** Factura electrónica C3, C4, C5 y C8 (Cuentas por cobrar `0060` a `0064`, facturacion-fel `0006` y `0007`, Libro de ventas `0012`; restos en `restos/FEL-C3-a-C8.md`): con el simulador se vende de
  punta a punta. **En marcha:** `fel-4.js` (cruce con recetas y C9 a C16; `t_fel9` a `t_fel16`), `me-llego-2.js` (corrige B3; B4 y B5; `t_mll3` a `t_mll5`), `produccion-3.js` (4d, 6, QA) y `detalles-4.js`.
- **05:12 (29-12), publicado:** `main` = `2f2838d0` (suite s84 en verde: servidor 28,135, cliente 8,484, generador 55; demo de enero 61 de 61). Trae mapa de parcelas, «Ya me dieron la factura», medio asueto a destajo, Factura electrónica
  B7, C1, C2, C6 y C7, Producción PRO-1 a PRO-4c (apagada) y QA-21. **En marcha:** `fel-3.js` (C3 a C5 aprobados, falta C8), `produccion-3.js` (PRO-5 y 5c aprobados), `me-llego.js` (B2 aprobado) y `detalles-4.js` (`t_det4a`, `t_det4b`).
  **Preguntas al dueño, sin frenar:** ¿avisar o impedir al aprobar una planilla con un asueto que aún no llega? (recomendado: avisar); ¿el aporte de un socio va directo a capital? (recomendado: sí, lo valida el contador).
- **04:20 (29-12):** s83 no sirvió: una prueba del cliente (`contrasena-pendiente`) no terminaba y dos dobles del límite de solicitudes estaban incompletos; corregidos (no eran fallas de la aplicación). **QA-21 unido** (`planes-2026-12-28/QA-21.md`):
  cifras al centavo y sin fallos de permisos. **Suite s84 corriendo** con todo `union-c`, hasta Producción PRO-4c y QA-21. Si el cliente no termina en 15 minutos, mirar primero si una prueba quedó en un ciclo.
- **03:50 (29-12):** la rama **`presupuestos`** (local y origin, `97603db8`) tiene Presupuestos completo (A1 a A7, QA-20; restos en `restos/PRES-A6S-A7-QA-20.md`) y `union-c` al día. No va a `main` antes del 15-02-2027.
  **En marcha sobre ella:** `me-llego.js` (bloque B, recibir antes de la factura; `t_mll2` a `t_mll5`). Después, bloque C, Órdenes de compra.
- **03:45 (29-12), unido en `union-c` para s84 (después de s83):** Producción PRO-1 a PRO-4c con su contabilidad (Contabilidad `0047`; Cuentas por cobrar `0058` y `0059`; módulo `produccion`, apagado). Restos en `restos/PRO-2d-a-PRO-4.md`.
  **No ofrecer Producción a una empresa con Contabilidad antes de PRO-5.** **En marcha:** `produccion-3.js` (PRO-5, 5c, 4d, 6 y PRO-QA; `t_pro7` a `t_pro11`). Al unir `fel-3.js`, sus migraciones de Ventas van desde `0060`.
- **02:45 (29-12):** unidos PL-MED (medio asueto a destajo por lo producido) y FAC-LLEGA («Ya me dieron la factura»; Libro de compras `0048` y `0049`). Restos en `restos/PL-MED-y-FAC-LLEGA.md`. **Suite s83 corriendo** en `integracion` y
  **QA-21** (`qa-21.js`, solo lectura en `integracion-b`; corrige con `t_qa21`) sobre comisiones, intereses, mapa, medio asueto, factura que llega después y estados financieros.
- **02:15 (29-12), unido en `union-c` para s83:** Factura electrónica B7, C1, C2, C6 y C7 (facturacion-fel `0004` y `0005`, Cuentas por cobrar `0052` a `0057`, Contabilidad `0045` y `0046`; restos en `restos/FEL-C1-a-C8.md`).
  Vender con certificador aún no se puede: falta C3 a C5. **En marcha:** `fel-3.js` (C3, C4, C5 y C8, uno por ciclo; `t_fel3`, `t_fel4`, `t_fel5`, `t_fel8`). Luego C9 a C16.
- **01:35 (29-12), publicado:** `main` = `fd667569` (suite s82 en verde: servidor 27,718, cliente 8,267, generador 55; demo de enero 61 de 61). Trae cierre anual CA-8 a CA-12, CA-DET-2 y 3, compra con recibo, Factura electrónica A y B,
  comisiones, intereses por mora, INST-9 y 10.
  **Unido en `union-c` para s83:** mapa de parcelas completo (PA-6 a PA-6k; Parcelas `0008` a `0010`) y PRO-0 (Inventarios `0042` y `0043`).
  **En marcha:** `fel-2.js` (C3 en adelante, `t_felc*`), `presupuestos-d.js` (`t_presi`, `t_presh`, `t_qa20`), `produccion-2.js` (PRO-2d, PRO-3, PRO-4; `t_pro3` a `t_pro6`; rama `produccion`, no va a `main` sin PRO-3) y
  `dinero-3.js` (medio asueto a destajo y «Ya me dieron la factura»; `t_plmed`, `t_facll`).
- **00:30 (29-12):** la suite s81 pasó de su hora límite por exceso de carga y halló un nombre movido en la hoja de la demo (corregido). La reemplaza **s82**, con todo `union-c`, hasta CA-DET-2 y CA-DET-3 (`LIMITE_DE_CORRIDA=6600`).
  Pendiente de Planilla, antes del primer cliente con destajo: el arreglo de fondo del medio asueto (`restos/CA-DET-2-y-3.md`).
- **00:05 (29-12), unido en `union-c` para la suite s82:** INST-9/10, PL-COM (Planilla `0230` a `0232`) y VCJ-15 (Cuentas por cobrar `0050`, `0051`; al unir `comp` y Factura electrónica C hay que renumerar). Restos en
  `restos/PL-COM-VCJ-15-PA-6.md`. **En marcha:** `pa-6b.js` (plano con costo acotado, KML y tabla de coordenadas; `t_pa6r`, `t_pa6i`). PA-6 v2 no se une hasta que cierre ese hallazgo.
  **Preguntas al dueño, sin frenar:** ¿a quien gana sueldo más comisión se le paga también el asueto de la comisión? (hoy solo se avisa). **Antes de encender intereses con un cliente real:** abogado mercantil revisa el pacto y el tope.
- **00:05 (29-12), en marcha:** `presupuestos-c.js` (A6 con el consumo rehecho por orden de sucesos, lo no previsto, A7 y QA-20; `t_presg`, `t_presh`, `t_qa20`). La rama `presupuestos` tiene A1 a A5 aprobados y **A6 con un
  error abierto en el reparto de lo movido** (`restos/PRES-A4-a-A7.md`).
- **23:35, unido en `union-c`, después de s81:** INST-9 e INST-10 (archivo de versión firmado; HTTPS en la red del cliente), y `sync -f` en `infra/respaldo/respaldo.sh`. Restos en `restos/INST-9-y-10.md`. **Del dueño, antes del
  primer cliente con servidor propio:** crear la llave de firma con su frase, dominio y máquina pequeña para acme-dns. Falta INST-14 (piloto) e INST-15 (`instalar`).
- **Restos en esta PC:** `sync` global quedó colgado en WSL (3 procesos) y dos contenedores de prueba de INST-9 no se dejan borrar (`arrancar-inst9v-respaldo-1`, `arrancar-inst9-respaldo-run-9f8b68e4d69a`). No estorban; se
  quitan al reiniciar WSL, **solo con permiso del dueño**. Órdenes en `restos/INST-9-y-10.md`.
- **23:25, en marcha:** `ca-detalles-2.js` (CA-DET-2, estados e impreso; CA-DET-3, detalles antes de febrero; `t_cadet2`, `t_cadet3`), según `planes-2026-12-28/DICTAMEN-ESTADOS-E-IMPRESION.md`. **No imprimir Estados
  Financieros en definitivo antes de CA-DET-2.**
- **23:20, en marcha:** suite **s81** (CA-8 a CA-12, CA-DET, QA-19, RECIBO-1 y Factura electrónica A y B, apagada de fábrica); `fel-2.js` (C1 a C8 y B7; `t_felc1` a `t_felc3`) y `produccion-1.js` (PRO-0 a PRO-2c;
  `t_pro0` a `t_pro2`). Dependencia nueva `@xmldom/xmldom` 0.9.12: ya está en `node_modules` de la carpeta principal; al publicar en producción la instala el `Dockerfile`. Diseños: `planes-2026-12-28/FACTURA-ELECTRONICA.md` y `PRODUCCION.md`.
  **Preguntas al dueño, sin frenar:** documentos de la SAT, manual del certificador, y si piensa vender a una carnicería o lechería (varios productos de uno solo). Por decidir con el contador: C6 y C8 de `QA-19.md`.
- **22:25, publicado en `main` (`e3536b2c`):** DETALLES-18 y CA-4 a CA-7. Suite s80 en verde: servidor 27,326, cliente 8,226, generador 55; demo de enero 18/18.
- **22:25, unido en `union-c`, sin publicar:** CA-8 a CA-12 (Contabilidad `0044`; servidor 3,842 y cliente 547 en verde). **En marcha:** `ca-detalles.js` (CA-DET, QA-19 y sus arreglos; `t_cadet`, `t_qa19`) y
  `modulos-100-1.js` (PL-COM, VCJ-15 y PA-6 v2, con dictámenes antes; `t_plcom`, `t_vcj15`, `t_pa6`). RECIBO-1 aprobado. La siguiente suite, s81, espera a varios de estos.
- **22:05, en marcha:** suite **s80** (`e3536b2c`: DETALLES-18 y CA-4 a CA-7) y Presupuestos A4 a A7 (`presupuestos-b.js`; `t_presc` a `t_presf`). **Presupuestos A1 a A3 hechos y revisados en la rama `presupuestos`** (también en origin; no va a
  `main` antes del 15-02-2027); restos en `planes-2026-12-28/restos/PRES-A1-a-A3.md`. CA-8 aprobado; corre CA-11.
- **21:30, en marcha:** `fel-1.js`: diseño definitivo de Factura electrónica y sus tandas A y B (`t_fela`, `t_felb`), diseño definitivo de Producción (guardar en `planes-2026-12-28/PRODUCCION.md`) y RECIBO-1
  (`t_recibo`). Borradores en `planes-2026-12-28/borradores/`. **Del dueño para la factura real:** manual de un certificador y, del portal de la SAT, la resolución vigente, «Reglas y Validaciones» y los esquemas.
- **21:10, publicado en `main` (`0b55ae9e`):** REC-1 y CA-1. Suite s79 en verde: servidor 27,257, cliente 8,216, generador 55. **«Volver día común» ya se puede mostrar en la demo.**
- **21:15, en marcha:** CA-8 a CA-12 (`ca-8-12.js`, `t_ca8`, `t_ca11`) y Presupuestos A1 a A3 (`presupuestos-a.js`, `t_presa`, `t_presb`; rama aparte). Unidos en `union-c`, sin publicar: DETALLES-18 y CA-4
  a CA-7 (Contabilidad `0042` y `0043`), para la suite s80.
- **Aprobado por el dueño (2026-12-28, 21:05):** Presupuestos y Órdenes de compra (`planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md`), en rama aparte y a `main` desde el 15 de febrero. **Orden de los módulos nuevos:**
  Factura electrónica → Presupuestos → «Me llegó» (recibir antes de la factura; solo pasa con la tabacalera, la finca no lo necesita) → Órdenes de compra y Producción.
- **20:25, en marcha:** INST-9 e INST-10 (`inst-9-10.js`), para clientes con servidor propio; la finca, que va en la nube, no los necesita.
- **20:20:** CA-1 unido en `union-c` (Contabilidad `0039` a `0041`). **Suite s79 en marcha** con REC-1 y CA-1; al salir en verde, publicar. En marcha `qa18-y-ca2.js`: DETALLES-18 (`t_det18`,
  lo de `QA-18.md`) y CA-4 a CA-7 (`t_ca4`, `t_ca6`). **COMP-2 y COMP-3 hechos y revisados en la rama `comp`** (también en el repositorio remoto); falta un paso corto con `restos/COMP-2-3.md` y la
  prueba de un mes contable cerrado, antes del 15 de febrero. Al unir, renumerar también las migraciones de Contabilidad si chocan.
- **19:48:** REC-1 unido en `union-c` (Planilla `0229`), sin publicar: «Volver día común» restituye solo lo que anuló su recargo y el séptimo cuenta un asueto creado tarde. Resto de
  interés: medio asueto ya recargado que pasa a día entero solo dice «ya está anotado»; debe explicar que se anulan las 4 horas en Novedades y se anotan las 8.
- **19:30, publicado en `main` (`83798d08`):** ALTA-ROLES y ALTA-2 (Ganadería `0039`). Suite s78 en verde: servidor 27,218, cliente 8,211, generador 55; demo con el reloj en
  enero, en verde. En marcha QA-18 (`qa-18.js`): esas pantallas en el navegador, a 390 px. Siguiente suite: s79, con REC-1 y CA-1.
- **18:55:** diseño del cierre anual en `planes-2026-12-28/CIERRE-ANUAL.md`. En marcha CA-1a a CA-3a (`ca-1.js`, `t_ca1`), lo que va antes de abrir la primera empresa; el resto
  (CA-3b a CA-14), a más tardar en septiembre de 2027. **Pregunta al dueño, sin urgencia (P-4):** ¿se permite reabrir solo el cierre del año con meses posteriores ya cerrados?
  Recomendado: sí, con motivo. **Cola de programación, según se libere la memoria:** CA-4 a CA-7, INST-9 e INST-10, PL-20d.
- **Demo:** 0 pasos; sus datos sirven del 4 al 31 de enero de 2027. La base `arrancar_demo` se borró al apagar la máquina el 26 de
  diciembre: hay que cargarla otra vez (`demo:cargar`) el día en que se enseñe, del 4 de enero en adelante: antes no sirve.
- **Primer cliente (finca):** 34 de 36 trabajos publicados; los otros 2 dependen del dueño (servidor en la nube y celular real).

## Estado para retomar (se actualiza en cada unión a `main`)

Actualizado: **2026-12-22** (noche). Si otra sesión o cuenta retoma, empiece aquí y siga con la entrada «En marcha» más abajo.

**CT-ORI-ST (2026-12-26), en su rama:** CT-ORI-s programado y CT-ORI-t cerrado con pruebas; faltan las confirmaciones de `diseno-contabilidad.md`, «CT-ORI-ST hecho».

**Cómo se trabaja:**
- **Agentes:** cada paso lo programa Sonnet (`programador-backend`/`-frontend`) en su worktree, con revisión adversarial de Opus
  (o de `seguridad`). Luego Sonnet corrige lo alto y lo medio. Los agentes corren `npm run revisar` y solo las pruebas de lo
  que tocan.
- **Integración:** el coordinador une en `.claude/worktrees/integracion` (rama `integracion`, `git reset --hard main` y
  `git merge --no-ff` de cada rama). Los conflictos de código los resuelve a mano; los de `docs/PLAN.md`, conservando las dos
  entradas. Después corre `npm run revisar` y `BD_PRUEBAS=arrancar_pruebas_int npm run probar`, que tarda unos 10 min y debe
  dar **0 skipped**. Al final: `git merge --ff-only integracion` en main, `bd:migrar` y `git push origin main`.
- **Commits** sin Co-Authored-By.
- **Clientes:** el usuario **no tiene clientes todavía** (2026-11-19). No se frena nada esperando datos reales; lo que solo un
  cliente puede confirmar se revisa con el primero que lo use.

**`main`:** cierre del 2026-11-23. Suite: servidor 8931, cliente 2508, generador 46 (sin saltadas). Avance por pasos: 75 de 247 (30 %).

**En `main` desde el 2026-11-18:**
- **Bancos:**
  - BS-2 a BS-9, BS-R1 y BS-R2, con la QA BS-8 corregida.
  - Impresión de cheques IC-1 a IC-10. Falta IC-11, QA con papel real.
  - AP-0: posfechados sin ligar.
- **Cuentas por pagar:** CP4 y CP5 completos.
- **Correo:** completo.
- **Núcleo:**
  - RLS de escritura y de lectura de empresas (R-1 a R-5).
  - Registro de eventos CT-0a (core 0036), primer paso de Contabilidad.
  - **Ojo:** las pruebas que siembran `core.empresas` o `core.empresa_usuarios` usan `bdPropietario`.
- **Multimoneda:**
  - MM-1 a MM-5 y la Adenda B, con las correcciones de su QA: la carga corre fuera de la solicitud y el ingreso manual no acepta fechas
    futuras.
  - La carga automática sigue **apagada**. Antes de encenderla falta MM-3d: C-5 y `curl` desde producción.
- **Terceros:** VC-0a, clientes para ventas (0010); es el primer paso de Cuentas por cobrar y Ventas.
- **Empresas:** PA-0a, inmuebles (0014); es el primer paso de Parcelas.
- **Activos fijos:**
  - Servidor AF-1 a AF-8: mejoras en 0007; traslados con boleta, sin migración.
  - Cliente AF-1c, AF-2c, AF-3c, AFI-2c, AF-5c y AF-6c.
  - Correcciones de su QA.
- **Inventarios:** INV-0 a INV-5 (recepciones en 0005, y la orden `cambiar_marca_de_inventario` del libro).
- **Caja chica:** CC-1 a CC-10, con servidor, pantallas y reportes. Falta CC-11 (QA).
- **Cuentas por liquidar:** CL-1 a CL-6, con la QA CL-7 hecha. Le quedan **dos medios sin corregir**:
  - un rol sin `terceros.ver` no puede elegir beneficiario y no se le explica por qué;
  - CL-R1 suma con signo un anticipo gastado de más.
- **Diseños validados con las respuestas del usuario:** Cuentas por cobrar y Ventas, Contabilidad, Bancos aprobaciones y tarjeta, y
  Parcelas.

**Decisiones del usuario del 2026-11-19:**
- **Adenda B de Multimoneda:** aceptada completa. Promedio del cruce como política contable, sin cargar si compra y venta
  difieren más de 3 %. Convención por moneda fijada por migración. Euro = código 24. Dirección `banguat.gob.gt` sin www. Se
  agrega PLN. Sin consulta a la SAT.
- **Recomendaciones aceptadas en todos los puntos:** Cuentas por cobrar y Ventas (VC-P1 a VC-P24), Contabilidad (CT-P1 a
  CT-P18), Bancos aprobaciones y tarjeta (§16) y Parcelas (PA-1 a PA-19).

**2026-12-21 (noche) — flujo `wf_215d1554-e1b` terminó (128 agentes); seis pasos en `main`.** Resultado en
`herramientas/tanda-2026-12-21b.json` y hallazgos abiertos en `abiertos-2026-12-21b.json` (carpeta de herramientas del proyecto en `~/.claude`).
- **Aprobados y en main** (suite s30 con 8 workers, 57 min: servidor 2221 archivos / 18953 pruebas, cliente 801 / 5784, generador 6 / 55):
  CU-7f, CU-8 y CU-9 (servidor; Cultivos `0038`–`0041`, `0042`–`0051` y `0052`–`0053`, sin renumerar), PL-8dc, AY-6 (con la consulta
  al contador) y AY-8.
- **Ajustes al unir:** `libro-de-compras/ayuda.ts` (AY-6) lleva las marcas `// generador: ayuda` y `vacios` que exige AY-8; la prueba
  de retiros abiertos fecha el retiro con el día de Guatemala (fallaba después de las 18:00, cuando la base ya está en el día UTC
  siguiente). `planilla-novedades-excel-exceso` dio un 409 al crear un usuario en la corrida completa y pasó sola: vigilar.
- **Por corregir** (siguiente tanda): CU-8c (rótulo «Sin absorber» invertido), CU-10 (reportes que cortan en silencio por alcance de
  bodegas; rentabilidad por parcela resta todo el costo), CU-CT (decisión 5 sin servidor, regla A/B/C sin prueba con PostgreSQL,
  ejercicio del origen por la fecha del hecho y no por el de la partida), PL-8f (orden y saldo de las líneas ajustadas a mano).
- **Bloqueado:** CU-10c (espera CU-10 y CU-8c).
- **Pendientes anotados por los agentes:** paso nuevo CT-INV (roles de inventario y costo de ventas; cinco filas de §9.3 más dos agregadas dependen de
  él) y CU-CT-b; cliente de la carga inicial de CU-9 y «corregir saldo inicial»; la consulta `saldosInicialesAl` de Activos fijos
  falla en PostgreSQL (GROUP BY de `fecha_de_inicio_de_uso`) al pedir `saldos_de_auxiliares` con Activos fijos activo.
- **Tanda `arrancar-tanda-2026-12-21c.js` (flujo `wf_4030c791-353`), cortada al reiniciar la app.** Alcanzó a aprobar **CU-8c y CU-7g**,
  ya en `main` (Cultivos `0054`; suite s31: servidor 2224 archivos / 18974 pruebas, cliente 813 / 5851, generador 6 / 55). Dos archivos
  pasaron del límite de 60 s al arrancar, con los agentes corriendo a la vez, y pasaron solos.
- **Suite en dos carriles:** `suite.sh` corre el servidor a la vez que revisar, cliente y generador (69 min con los agentes trabajando).
- **En curso:** flujo `wf_a67473f7-93a` (script `arrancar-tanda-2026-12-21d.js`, base `d8ca5eb2`), que sigue cada paso donde quedó: CU-10
  (decidir y corregir), CU-CT (revisar), PL-8f (corregir), PL-8d (terminar de programar en `wf_4030c791-353-20`; copia en la rama
  `pl-8d-parcial`) y después CU-10c. Los dictámenes ya emitidos están en `herramientas/estado-2026-12-21c.json`.
- **2026-12-22 (madrugada): en `main` CU-10 (servidor), CU-CT-a y AF-SALDOS** (la consulta `saldosInicialesAl` de Activos fijos). Cultivos
  llega a la `0056` (CU-10 `0055`; CU-CT-a pasó de `0055` a `0056`) y Contabilidad a la `0019`. Suite s32: servidor 2264 archivos, cliente
  813 / 5851, generador 6 / 55. Cinco archivos del servidor fallaron y pasaron al repetirlos: dos por falta de memoria (OOM) y tres con
  su prueba corregida (enlace de otros ingresos y llaves de pérdidas de CU-CT; tres usuarios creados a la vez que chocaban en el nombre).
- **También en `main`: PL-8f** (embargos, anticipos y descuentos en el finiquito; Planilla `0067`–`0076`) **y CU-10c** (pantallas de los trece
  reportes de Cultivos). Suite s33: servidor 2300 archivos / 19491 pruebas, cliente 818 / 5896, generador 6 / 55; un fallo por un prefijo al
  azar que formaba una palabra prohibida, corregido. De CU-10c queda: `pruebas-qa` en el navegador (impresión ancha, celular, modo oscuro),
  nombres en vez de códigos en el Excel y quitar `sin_precio_para_valor_neto` del texto; van con CU-QA.
- **También en `main`: CT-ORI** (protección del origen contable; Contabilidad `0020`, Cultivos `0057` y `0058`) **y GAN-9d** (pantalla del cierre
  de Ganadería). Suite s34 en verde: servidor 2304 archivos / 19532 pruebas, cliente 819 / 5901, generador 6 / 55.
- **También en `main`: AY-7c** (Configuración por módulo; toda opción nueva de una variable lleva su nombre en `etiquetas-de-configuracion.ts`
  del módulo), **GAN-5d, GAN-7d y GAN-12d** (Ganadería `0025` y `0026`). Suite s36, la primera en memoria (42 min con 8 workers y agentes a
  la vez): servidor 2307 archivos / 19561 pruebas, cliente 825 / 5930, generador 6 / 55; el único fallo era el nombre que faltaba.
- **También en `main`: PL-8d** (Planilla `0077` a `0083`, Bancos `0051`, Contabilidad `0021`), **GAN-12e** y **CT-INV-a** (Contabilidad
  `0022`, Inventarios `0029` a `0031`, Libro de compras `0045`). Suite s37 (35 min con 8 workers): servidor 2355 archivos / 19915 pruebas,
  cliente 830 / 5969, generador 6 / 55; sus dos fallos eran pruebas de Bancos que no conocían los dos conceptos nuevos de PL-8d.
- **CT-INV-c sigue pendiente** (sistema periódico; antes del primer cliente que lo pida). Con VCJ-12, la venta en espera con fecha anterior
  al inicio contable.
- **También en `main`: CU-CT-b** (Cultivos `0059` a `0061`), **CT-INV-ac** y **CT-ORI-b** (Contabilidad `0023` y `0024`). Suite s38, en verde
  a la primera (6 workers): servidor 2372 archivos / 20019 pruebas, cliente 833 / 5983, generador 6 / 55.
- **También en `main`: VCJ-4i, CXC-3b, CT-INV-b, CT-ORI-c y CT-ORI-e** (Ventas y cobros `0013`, Contabilidad `0025` a `0027`, Inventarios
  `0032` a `0034`, Activos fijos `0016`). Suite s39: en verde a la primera (56 min con 6 workers y los agentes trabajando): servidor 2416 archivos / 20263 pruebas, cliente 839 / 6025, generador 6 / 55. Quedan 3 pruebas `it.fails` (errores conocidos de antes) y 2 saltadas a propósito.
- **También en `main`: CXC-4 y CXC-4c** (saldo a favor y su devolución; Ventas y cobros `0014` a `0016`), **CT-ORI-ec** y **CT-ORI-d** (Libro de compras `0046`).
  Suite s40, en verde a la primera (77 min con 6 workers, con los agentes trabajando): servidor 2436 archivos / 20388 pruebas, cliente 843 / 6054,
  generador 6 / 55.
- **Suite s41 (2026-12-23, 6 workers, con los agentes trabajando): 30 minutos** (la s40 tardó 77), con las herramientas nuevas. Dos fallos, los dos del cambio
  de `vaciarTablas` (dos pruebas leían la auditoría sin orden), ya corregidos en `integracion-b`. **Nada sube a `main` hasta que la s42 salga en verde.**
- **En `main` (2026-12-23, suite s42, 23 min):** QA-R, CT-INV-bc, las herramientas de pruebas y CXC-6 con CXC-6c (saldos iniciales de clientes, cuenta de apertura y
  cierre de la carga; Ventas y cobros `0017` y `0018`). Servidor 2,454 archivos / 20,522 pruebas; cliente 851 / 6,124; generador 6 / 55.
- **En marcha (2026-12-23, 08:20): una sola tanda, `herramientas/arrancar-tanda-2026-12-23s.js`** (flujo `wf_b1f4f159-003`, estado en `estado-2026-12-23.json`). Continúa lo que
  cortó el límite semanal de uso a las 02:40; lo que estaba sin confirmar quedó en commits «WIP a media corrección» de cada rama:
  - Se corrigen y revisan: PL-8g, VCJ-8, VCJ-6, CXC-5, VCJ-4j, CXC-7, CXC-1s, PL-CU, AB-8 y AUD-1. Solo se revisan: CU-CT-c, CU-5de y CT-ORI-f. Se termina QA-R2.
  - Se programan: INV-5d e INV-SF (diseño ya validado), AF-3d (CT-ORI-g ya está hecho), LV-9, CP-FI y R-6; y, al aprobarse su anterior, PL-10d, VCJ-7, CXC-8, CU-7h y CU-AR.
  - Se corrige y valida el diseño de CXC-4d, CU-5g y CU-9d; este último se programa enseguida.
  - **En `main` (2026-12-23, suite s44: servidor 2,526 archivos / 20,926 pruebas, cliente 865 / 6,198, generador 6 / 55; la de rendimiento de pagos no
    alcanzó a sembrar en 2 minutos y pasó sola; ya se arregló, de 140 a 39 s):** CXC-7 (reportes de cartera; Ventas y cobros `0019`) y PL-8g parte A (anticipos, entregas y reintegros de Planilla; Planilla `0084` a
    `0094` y Contabilidad `0029`).
  - **También en `main` (s44):** VCJ-4j (qué pasó con la mercadería de una venta anulada; Ventas y cobros `0020`, Inventarios `0036`). Menor: avisar antes de abrir «Anular» a quien
    registró el ajuste, y probar que quien no ve la bodega recibe vacíos los documentos de la venta.
  - **En `main` (2026-12-23, suite s45: servidor 2,560 archivos / 21,133 pruebas, cliente 871 / 6,220, generador 6 / 55; tres fallos de tiempo con la máquina saturada, que pasaron al repetirse solos):** CXC-1s («Por cobrar sin cartera»; Ventas y cobros `0021`, Libro de ventas `0009`), CU-5de (renta que se paga con cosecha; Cultivos `0062` y `0063`, Parcelas `0007`; faltan sus pantallas, CU-5dec), CU-JOR («De Planilla» ya no se ofrece) y R-6 (Core
    `0042`, Planilla `0095`). Al unir CXC-1s se corrigieron los reportes de CXC-7: lo ingresado después de emitido contaba desde su emisión y el estado de cuenta no cuadraba con el saldo.
    **CU-9d** (saldo inicial de un ciclo con cargos y cambio de la fecha de inicio; Cultivos `0064`) va detrás, en la suite s46.
    De CU-9d salieron cinco pasos: **CT-FI-a, CT-FI-b y CT-FI-c** entran en la lista cerrada como uno solo (al cambiar la fecha de inicio, una deuda puede quedar fuera de la contabilidad);
    EM-2.14 (rastro del cambio) y EM-2.15 (aviso) van a «Después», aunque antes del primer cliente en producción.
  - **Después de la s46, en integración o en su rama (2026-12-23, 12:55):** MOD-VIS-1 y 2 ya están en `union-c`, con sus pruebas en verde. **LV-9** (mes en que se resta el IVA retenido; Libro de ventas
    `0010`) también, con sus pruebas en verde. **CXC-5** (Ventas y cobros `0023` y `0024`; rama `wf_91a848cf-77d-8`) e **INV-SF** (Contabilidad `0030`, Inventarios `0038`; rama `wf_b1f4f159-003-101`) tienen integración unida a mano y un
    agente cierra en cada una las reglas acordadas al juntarlas con la anulación de ventas (`wf_3c92d817-42b` y `wf_4db9a77d-136`). **CC-3** (labores por cultivo, con lo menor de MOD-VIS-2) en curso (`wf_acec70aa-91b`).
    **s48 publicada en `main`** (`f5e32d4b`, 16:10; servidor 2,786 archivos / 22,581 pruebas, cliente 938 / 6,606, generador 6 / 55): lo de la lista de abajo menos VCJ-7. Única falla: una prueba de PL-8g que esperaba el enlace de la caja, que con CT-ORI-g ya no hace falta (`diseno-planilla.md` §37.31, 2).
    **Ya en `union-c` para la s49:** VCJ-7 y **PA-DIVb** (pantallas de los lotes que cubre un contrato). **En marcha (16:20):** PL-DIA-5b (`cuadrilla-cuarta-ola.js`), PL-DESC-a (`pl-desc-a.js`), MOD-VIS-4 y MOD-VIS-5 (`modulos-apagados-4-y-5.js`), CU-5dec y CT-FI (`renta-y-fecha-de-inicio.js`). AF-3d espera a MOD-VIS-5, que toca las mismas pantallas; MOD-VIS-3, a PL-DIA-5b.
    Menor de PA-DIVb: escribir el número de contrato igual en todas las pantallas («12-2026»), la nota en gris cuando todo está bien, «La renta es una sola por todo el contrato» bajo «Lotes que cubre», y pruebas del enlace entre piezas en «Renta en especie» y en la pestaña Contratos.
    **Paso nuevo, antes del primer cliente en producción: CT-ORI-m** (reconocer el IVA declarado, la nota en «otros ingresos» y el faltante por la partida original y no por el enlace de hoy); en diseño.
    **Unido en `union-c` (16:35): MOD-VIS-5** y el diseño de **CT-ORI-m** (deja la reclasificación bancaria en **CT-ORI-n**, también antes del primer cliente). La prueba `nombres-de-modulos` del cliente falla hasta unir MOD-VIS-4, que ya trae el arreglo.
    **Entra a la lista cerrada (da cifras malas): CT-LOC.** Las partidas automáticas juntan en una línea lo de localidades distintas y el gasto por localidad sale mal. En marcha con AF-3d y la consulta de CT-ORI-m (`localidad-activos-y-consulta.js`). PL-DESC-a, en su cierre (`wf_32337e24-f4f`).
    **Unidos en `union-c` (16:45): CU-5dec** (pantallas de la renta que se paga con cosecha; falta verlas en el navegador) y **CT-FI** (fecha de inicio en Contabilidad, sin migración; el contador confirmó P-1, P-2, P-4 y el caso 14). CT-FI tiene un cierre corto en marcha, en su misma rama: pruebas que faltaban, la nota de Activos fijos y exigir ver todos los fondos al armar la apertura.
    Menor de CU-5dec: prueba del `catch` de `usar-devengo-de-renta.ts`; apagar la confirmación al cambiar de producto; el monto junto a la renta rebajada; «quintales» en plural en la tarjeta del contrato.
    Después de CT-LOC se puede lanzar CT-ORI-h. **Diseño ajustado (2026-12-23)** con los dos dictámenes y la respuesta del representante: h1, h2 y h3. Antes de programar h1, el contador relee V-2 y V-3; antes de h2, V-1 y V-4 (`diseno-contabilidad.md`, sección 12 del diseño).
    **Unidos en `union-c` (17:15):** **MOD-VIS-4** (sin marcar los permisos de caja con Bancos: queda para «Después»), **PL-DIA-5a y 5b** (Planilla `0107` a `0111`), **PL-DESC-a** (Planilla `0112`) y el cierre de **CT-FI**. Planilla entera en verde: 3,195 pruebas.
    **Entra a la lista cerrada (da cifras malas, ya estaba en `main`): PL-RANGO.** En dos funciones de Planilla, `desde` y `hasta` se leen como columnas y no como parámetros: el tope mensual de un descuento suma todos los meses, y los días sin DPI, todos los años.
    **En marcha (17:15):** `cuadrilla-quinta-ola.js` (PL-DIA-6a y luego 6b, PL-DIA-7a, PL-DIA-11) y `planilla-rangos-y-modulos.js` (PL-RANGO y MOD-VIS-3). Las migraciones nuevas de Planilla siguen a la `0112` y chocarán entre ellas: se renumeran al unir.
    Menor de 5b: una fiesta local de día completo el 24 o 31 de diciembre cede ante el medio asueto de ley (PL-ASU; pregunta al contador). Menor de PL-DESC-a: no dejar cambiar la fecha ancla de un grupo con planillas aprobadas. Menor de CT-FI: la nota de Activos fijos sobre una factura del sistema anterior rebaja el gasto aunque sea de otro año (a CT-ORI-n); la vista previa del inicio no dice que con ese usuario no se puede armar.
    **Unidos en `union-c` (17:35):** **CT-LOC**, **AF-3d** (servidor y pantallas; Activos fijos `0019`) y el diseño de **CT-ORI-m**, ya validado por el contador y confirmado por el representante (nada para el dueño; antes de programar H11, preguntar al contador si el punto 5 se prueba en la salida antes que en el reparto; va después de CT-ORI-h). **En diseño:** CT-ORI-h y CU-7h (`disenar-ct-ori-h-y-cu-7h`).
    Menor de AF-3d: en `usar-descartadas.ts`, la tarjeta devuelta sigue activa mientras recarga; la bandeja dice «No hay líneas» si falla la carga; textos de la nota de crédito anterior al inicio, por ver con el contador; probar en el navegador.
    Menor de CT-LOC: el Haber de `mano_de_obra_por_asignar` en `planilla-lineas.ts` no lleva la localidad (a PL-11b).
    **Unidos en `union-c` (18:15):** **PL-RANGO** (Planilla `0113`), **MOD-VIS-3**, **PL-DIA-11** (Planilla `0114`) y los diseños de **CT-ORI-h** (parte en h1, h2 y h3) y **CU-7h** (se sigue desde `worktree-wf_b1f4f159-003-232`). Planilla en verde: 3,237 pruebas del servidor y 798 del cliente.
    **Nuevo, antes del primer cliente con Planilla: PL-SEPT.** El séptimo todavía se puede pagar dos veces al cambiar de grupo de pago si la semanal no está aprobada, si el cambio cae a media semana o si los grupos empiezan la semana en otro día (`diseno-dia-de-la-cuadrilla.md` §26). El recibo avisa. En la demo no se cambia a nadie de grupo a media semana.
    **Unidos en `union-c` (19:12):** ARC-1, PL-DIA-6b, 8a y 8b, CU-7h y PL-8b con PL-8f-B. Migraciones: Planilla hasta la `0122`, Cultivos hasta la `0076`. Falta verlos en el navegador.
    **PL-DIA-8c, nuevo (sin él, la mano de obra completada sigue «incompleta»):** recalcular el costo estimado al completar un precio, una cantidad o una revisión.
    **Nuevos, antes del primer cliente con Planilla:** PL-8h (un finiquito por relación, en lote) y PL-10e (rehacer un finiquito con el mes del IGSS presentado); `diseno-planilla.md` §40.
    **Publicado en main (2026-12-23, 23:35), suite s51 en verde** (servidor 23,577 pruebas, 7 omitidas; cliente 6,915; generador 55; 36 min): commit `6cab409d`, con CXC-DG-A, CXC-5d, CXC-6d completo, PL-DIA-10 y 10b, PL-IRTRA, DEMO-1 y DEMO-3.
    **LISTA DE LA DEMO, con nombres (2026-12-23, 18:15).** Es la que manda; se tacha aquí:
    - *Planilla: terminado (2026-12-23).* PL-IRTRA (Planilla `0126`, casilla por empresa). Menores para antes del primer cliente: avisar «calcule de nuevo las planillas sin aprobar» al cambiar la casilla del IRTRA o del INTECAP; una prueba con la casilla apagada hasta la partida, la declaración y la contingencia. PL-INTECAP (solo sobre permanentes en el agro), antes del primer cliente agropecuario con 10 o más permanentes.
    - **La lista de pasos de la demo quedó en cero el 2026-12-23.** Faltan las empresas de ejemplo.
    - *Empresas de ejemplo:* DEMO-1 (falta el celular real), DEMO-3 (comercio), DEMO-2 (finca), DEMO-4 (oficina) y DEMO-5 (hoja para la reunión) unidos. **DEMO-6 en marcha:** el primer recorrido (`docs/modulos/estudio-recorrido-de-la-demo.md`) dejó 12 hallazgos altos. Se corrigen en cuatro partes: DEMO-6a (ventas, caja e inventario), 6b (planilla y cultivos), 6c (compras, Contabilidad y Bancos, con CT-TER-A) y 6d (inicio), **las cuatro unidas**; también unidas 6e (datos, guiones y hoja) y 6f (menores que importan de las revisiones). **DEMO-6g** unida (auditoría de caja, trabajador en Cuadraturas y el centavo del estimado). **Segundo recorrido hecho:** 6 hallazgos altos nuevos, en el mismo estudio. **Unidas 6h a 6k:** once formularios rotos por los campos de número (retiro de efectivo, saldo inicial de activos fijos y otros), Libro de ventas, Inicio, artículo sugerido, factura tardía conciliada en Cuadraturas, y guion y hoja. **Tercer recorrido hecho:** los tres guiones se completan; quedan 3 hallazgos altos de la hoja (medio día, T-1 y dónde está el dinero guardado) y 1 del reporte de Rotación, que no cuenta las ventas. **Unidas 6l (la hoja da el camino exacto de cada paso) y 6m (Rotación cuenta las ventas, y detalles).** **Publicado en main el 2026-12-24 a las 04:40 (`ccc39e4a`, suite s52: 23,767 del servidor y 7,040 del cliente; tres pruebas de Activos fijos esperaban el viejo «0-0001» y se actualizaron).** **Ensayo con el reloj en el 4 de enero: hecho.** Los tres guiones se completan con la hoja; un solo hallazgo alto (4C1: «1,000.00» se lee como cero en Cobrar). **DEMO-6n unido y comprobado en pantalla: la lista de la demo está en cero. Publicado en main el 2026-12-24 (`a0d6f0ee`, suite s53 en verde).** Para la reunión: cargar con la fecha real desde el 4 de enero, probar en un celular Android con cable y saber dónde se enseña. **Publicado en main el 2026-12-24 (`b421e625`, suite s56: 23,903 del servidor; cuatro archivos de prueba de Activos fijos no daban el motivo que SOP-1b exige y se actualizaron):** SOP-1b (Cuentas por pagar `0020`, Cuentas por liquidar `0004`, Activos fijos `0020`), CT-ORI-m (Contabilidad `0034`) y PG-9, los tres sin lo de Planilla. **Cuando se una PL-EMB-1, en Planilla:** `planilla.calculo.dias_por_mes` y `planilla.pagos.permitir_cobro_al_custodio` pasan a `auditada`, y sus 10 `Promise.all` se corrigen. **Publicado en main el 2026-12-24 (`235cc1fa`, suite s57: 24,074 del servidor, 7,216 del cliente y 55 del generador; falló un archivo por un ayudante de pruebas, corregido):** CT-ORI-n (Contabilidad `0035`), CT-ORI-u (regenerar un mes ya no borra lo contabilizado después) y SOP-1c (core `0046` a `0050`). **Publicado en main el 2026-12-24 (`b7a440c1`, suite s58: 24,270 del servidor, 7,278 del cliente y 55 del generador, más la demo completa; falló solo la guardia de rutas de soporte, corregida: soporte no retira solicitudes de embargos):** PL-EMB-1, pasos 1 a 3, **SOP-1d** (sesión con la contraseña vieja, pantallas de soporte; visto en pantalla sin fallas graves), que entra en la publicación siguiente. También unidos **SOP-1e** (core `0051`: «Sin contraseña» en Usuarios, topes, ids en mayúsculas) y **CT-REP** (botón «Volver a procesar»). **Bajos que quedan:** Planilla no pasa `:usuarioId` a minúsculas (al unir EMB-1); con más de 2,000 pendientes el resumen no dice que hay más; `apertura_sin_enlace` muestra el identificador; «Enlaces contables» no enseña los inactivos sin enlace. **Pregunta para el dueño (E-1, antes del primer cliente):** qué se exige para devolver una cuenta cuando nadie de la empresa puede entrar; recomendación: procedimiento fuera de la aplicación, solo a cargo del dueño del producto, con documentos revisados por un abogado. **Al publicar en producción:** revisar que el archivo de `RUTA_CONFIG_INSTALACION` no traiga las siete variables que pasaron a ser solo de empresa. **Publicado en main el 2026-12-24 (`9adde29e`, suite s54 en verde): NUM-2, NUM-2b, NUM-2c, PL-CHQ y PL-CHQ-b.** **NUM-2 y NUM-2b unidos y vistos en pantalla, sin fallas graves.** **NUM-2c unido** (ningún total se calcula con una cifra mal escrita; falta verlo en la aplicación real y pasar la revisión común a los pesos de manga, ventas, compras y destete, leche y suministros de Ganadería). **PL-CHQ y PL-CHQ-b unidos** (Cuentas por pagar `0019`): lo anulado entre dos meses se deshace todo en el mismo mes, y un mes cerrado no se toca. **PL-EMB partido en tres** (`diseno-planilla.md` §43): EMB-1 paga lo claro y frena lo dudoso, EMB-2 resuelve los cambios (los dos antes del primer cliente con Planilla) y EMB-3, consignación y cheque, después. **EMB-1, pasos 1 a 3: publicados** (Planilla `0128` a `0137`), vistos en pantalla dos veces sin fallas altas. **Publicado en main el 2026-12-24 (`ae9e4c4e`, suite s59 en verde: 24322/7289/55 de servidor, cliente y generador, más la demo completa):** los textos que corrigió el abogado y los restos de esos pasos con los pendientes de Planilla (dos variables auditadas, sin `Promise.all`, ids en minúsculas). También **el paso 4** (Planilla `0138` a `0140`: mide lo que está en disputa, con tope de 16 órdenes y 64 combinaciones). **Publicado en main el 2026-12-24 (`70504753`, suite s60 en verde: 24384/7302/55 de servidor, cliente y generador, más la demo completa):** CXC-TOPE (la empresa cambia el tope del cobro directo; subirlo pide a otra persona) y CT-TER-B (la nota y el cheque llevan tercero; Bancos `0053`, Cultivos `0077`). También sus restos, vistos en pantalla a 1366 y 360 px (el auxiliar cuadra entre rangos seguidos). Pendientes menores: con documentos opuestos que suman cero, el enlace a Bancos no abre «desde siempre»; medir el auxiliar con muchas líneas; una prueba de API que compare terceros más «sin tercero» con el Mayor en rangos seguidos; y `filtrosDeLaRuta` acepta fechas imposibles escritas a mano. **Pasos 5a a 7 de §43.16 aprobados y unidos en `integracion-b`, sin publicar** (Planilla `0141` a `0143`): terminar, pagar, liberar y contabilizar. Faltan los pasos 8 a 11 de §43.14 (informes, dos de pantallas y la prueba de punta a punta); notas para ellos en los pendientes del diseño. **Respuestas del dueño (2026-12-24), mandan sobre lo que este documento dé por pendiente:** el primer cliente será **la finca de su papá**; **aceptó el recorte** de `lista-primer-cliente-finca.md`, que manda sobre lo «obligatorio antes del primer cliente» de este documento y de `PLAN.md`; esa finca **lleva su contabilidad dentro de Arrancar** (los 15 pasos de la pregunta 16 quedaron en **2 antes del primer cierre**: VCJ-12 corta y un recorrido con cierre; ver el final de la lista); la demo se muestra en su computadora; P-10, la reserva para indemnizaciones nace apagada con aviso (paso **PL-PROV-0**, hecho y unido, Planilla `0144`; falta verlo en pantalla); consulta con un abogado litigante, no por ahora; D-1, soporte sigue autorizando en Cuentas por pagar. Siguen sin respuesta: E-1, el celular con cable y si cada empresa de la demo se muestra al estar lista. **Unido en `integracion-b`, sin publicar:** CXC-DG-A2 (reportes del dinero guardado). **Rumbo al primer cliente (una finca):** la lista cerrada está en `docs/modulos/lista-primer-cliente-finca.md`: **16 trabajos antes del primer día** y 14 en el primer mes; quedan 15 (hecho: PL-PROV-0). **Publicado en main `073e6320` (2026-12-24, suite s61: servidor 24,670, cliente 7,314, generador 55 y demo completa 167; una prueba de renta fallaba al azar por un identificador con «175»: corregida y repetida):** PL-EMB-1 5a a 7, CXC-DG-A2 y PL-PROV-0. **En marcha:** la tanda 1 y SUITE-2027 (flujo `finca-tanda-1`), CXC-DG-C corta (completa y unida sin publicar, Ventas y cobros `0039` a `0041`); unidos sin publicar CU-9c, PL-11a, PL-11b, PL-11c corta y SUITE-2027 y DEMO-COSTO-REAL (la hoja de la demo con el costo registrado, comprobada a mano); unidos sin publicar: R-7, INST-1 a 4 con su cierre y VCJ-9 corta (Libro de ventas `0011`); VCJ-9 corta completa (Ventas y cobros `0042` y `0043`) y FINCA-RESTOS. **Todo esto está publicado en main `10c00644` (2026-12-25, suite s62: servidor 24906, cliente 7401, generador 55 y demo completa 173).** VCJ-12 corta completa y unida en `integracion-b` (Contabilidad `0036` a `0038`), publicada. CXC-DG-G completa y unida (Cuentas por pagar `0021` y `0022`, Ventas y cobros `0044`), con sus restos (umbral antes de retenciones, candados de Planilla). Unido y publicado: INST-8 y FINCA-ENSAYO (página «Ventas», aviso de corte sin presupuesto, nota de mano de obra; guía con los roles). También unidos: PL-ASU completo (Planilla `0151` a `0153`) y FINCA-MENSAJES. El ensayo hasta cerrar el mes cuadra al centavo; corregido lo que halló (el efectivo del primer día no entra en el inventario inicial, anular en un mes cerrado, exportar reportes; CIERRE-AYUDAS y CIERRE-CIFRAS ya unidas; CIERRE-MARCAS ya unida, con los Excel sugeridos en `docs/plantillas/`). FINCA-QA-1 y DEMO-OFICINA también unidas. **Publicado en main (2026-12-25, 05:58), suite s63** (servidor 25,125 pruebas más una con la cifra vieja del umbral, corregida y repetida con las 199 de Caja chica; cliente 7,482; generador 55; demo completa 173): commit `21b290c0`. De los 16 trabajos de antes del primer día, 14 publicados; faltan INST-6 y el recorrido en el Android, que esperan el servidor y el teléfono. **Después de publicar:** el ensayo del cierre se repitió con los Excel sugeridos y cuadra al centavo. Unidos, sin publicar: EM-2.14, EM-2.15 y PL-MES-1 (PL-8g-R corta y PL-CU-FI; Planilla `0154` a `0157`). También unidos, sin publicar: CIERRE-PUENTE, COBROS-QA, PL-ASU-QA (Planilla `0158`), PL-DIA-12 con PL-DIA-19 corta, e INST-5. También unidos sin publicar CU-5g y CU-5gc (Cultivos `0083`, `0084`), PL-IGSS-MIN corta (Planilla `0159`–`0161`) y DETALLES-QA. Unidos también PL-11c el resto (Cultivos `0085`, Planilla `0162`) y PRUEBAS-MES. Unidos MES-CIERRE, CU-CT-d, BOLSA-DOBLE, PAGO-EFECTIVO (cierra CXC-DG-D, revisado por seguridad) y CUADRE-12; escrita la guía del IGSS (`docs/guias/`) y resuelta E-1. Unido CIERRE-2 (hallazgos medios de seguridad y del recorrido). **Publicado en main (2026-12-25, suite s64 y demo completa en verde).** **Unidos sin publicar (2026-12-26):** EMB-8 a 10 (de PL-EMB-1 falta el paso 11), CT-INV-d y CT-ORI-q. Unidos también SEMANA-QA (Planilla `0163`) y EMB-11 (PL-EMB-1 completo). «Antes del primer día» pasa de 16 a 18 trabajos. Unidos también SABADO-2 (Planilla `0164`–`0165`) y CORREGIR-PAGO (`0166`–`0167`), sin publicar. Unido REMATES (límite de 31 días hacia atrás para el día de entrega, horas de más, permisos de Oficina); recorrido en pantalla sin hallazgos altos. **Publicado en main (2026-12-26, suite s65):** SEMANA-QA, EMB-8 a 11, CT-INV-d, CT-ORI-q, SABADO-2, CORREGIR-PAGO y REMATES. La suite dejó 5 fallos de pruebas (fechas de ejemplo y una marca de ayuda), corregidos y repetidos en verde con todo Planilla y Contabilidad. Unidos sin publicar ISR-MES y COBRO-SOLO. **Publicado el 2026-12-26 (`5ae96258`, suite s66):** ISR-MES, COBRO-SOLO, ALTA-CAMPO, ALTA-HOJA, BLOQUEO-30, COSTO-ANULADO y ALTA-3. El tercer ensayo del alta no dejó fallos altos. **Publicado el 2026-12-26 (`2943c3dd`, suite s67: servidor 25,654, cliente 7,743, sin fallos):** ALTA-4 (core `0052`), R-7 (revisión de seguridad), CT-ORI-s y t, CU-CT-e y f, CC-COB con CC-R2, VCJ-6b (Inventarios `0039`) y GAN-ARc. La demo pide volver a cargarse por la `0052`. **Publicado el 2026-12-27 (`fe2fd0a4`, suite s68: servidor 25,701, cliente 7,759, sin fallos):** LOTES-UX, DETALLES-6 y PL-EMB-2 (Planilla `0169` a `0173`; queda PL-EMB-2b). **Unidos en `union-c`, sin publicar:** CT-ORI-r1 y r2a, INV-5f y e (Inventarios `0040` y `0041`), GAN-E a (Ganadería `0027` y `0028`), GAN-E b1 a b4 (solo servidor, sin pantallas; `0029` a `0031`) y VCJ-14 con pantallas (CxC `0045` a `0047`). La base de la demo hay que recargarla (`demo:cargar`): vivía en memoria y se borró al apagar Ubuntu 22 el 2026-12-26. **En marcha con el flujo `tercera-vuelta.js`:** correcciones de dinero de VCJ-14 (antes de publicar), GAN-E b5 a b8, PL-EMB-2b (primera entrega) y CT-ORI-r2b; planes en `docs/modulos/planes-2026-12-26/`. También un recorrido en navegador de lo nuevo. INV-5f ya corrige la cifra de «Rebajar costo» al publicarse. Del primer mes solo queda LV-4-REAL (espera un archivo real de la SAT). Falta la suite s64 y la demo completa antes de publicar. Diseño de CXC-DG-C y CXC-DG-E, que ya está en la lista (CXC-DG-E, solo si lo usa). **Antes de abrir el registro a clientes:** ceder el hilo de Node al calcular planillas con muchas personas y muchas órdenes. PL-EMB-2 debe incluir devolver lo retenido por error, sin exigir resolución. **Por ver en pantalla:** los restos (recibo, Excel, finiquito, resoluciones anuladas). **Para el dueño:** el gasto de consultar a un abogado litigante civil y de familia (y al CENADOJ) antes del primer cliente con Planilla. **PL-ORD unido** (orden fijo de los descuentos, `diseno-planilla.md` §42; el representante confirma sus cinco decisiones; la hora de recepción y el lugar fijado por el juez llevan migración, antes del primer cliente con dos embargos). Menores de 6m para después: pruebas de rotación con combo, pedido, producción y obra; decir en el aviso que los consumos incluyen producción. **PL-ORD**, antes del primer cliente con embargos o varios préstamos: Planilla lee los descuentos sin orden y puede cambiar a quién se le paga; el desempate de embargos lo dicta el abogado. Después, suite completa y publicar. Decisiones, menores y lo que queda para «Después», en ese mismo estudio. CT-TER-B va antes del primer cliente con Contabilidad sin Ventas y cobros. **PG-9:** quitar los `Promise.all` dentro de una transacción antes de subir a pg 9 (lista en la entrega de DEMO-5, abajo). De DEMO-4: la nota de crédito de Bancos no lleva tercero y el auxiliar de Clientes no baja al cobrar (**CT-TER**, diseñado en `diseno-contabilidad.md`); Planilla avisa en las cuadraturas de una empresa sin empleados; falta comparar el resultado y el patrimonio de B y las cuentas de gasto de A una por una. De DEMO-2: **una empresa nueva no puede calcular planillas** porque `planilla.provisiones.indemnizacion` nace en «fiscal» y no hay porcentaje cargado (resuelto en **PL-PROV**, Planilla `0127`: cifra 8.33 %. **Pregunta al dueño, no frena nada:** ¿la reserva nace apagada, «ninguna» con aviso —lo recomendado—, o encendida como él decidió en P-10 el 2026-12-02? Dictamen en `docs/modulos/estudio-provision-de-indemnizacion.md`); cargar de verdad con fecha de enero; el fungicida de papaya va en «Control fitosanitario»; una prueba que altere la ganancia y el costo; la segunda fumigación de M-1 no lleva producto. De DEMO-3: el tope del cobro directo pasa a la pantalla «Controles de ventas y caja» en **CXC-TOPE**, antes del primer cliente que use Ventas y cobros (al final de `diseno-ventas-y-caja.md`; lo decidió el representante); averiguar en DEMO-5 la advertencia de pg «already executing a query» durante la carga; fijar con cifras escritas los seis márgenes.
    - *PG-9:* **hecho el 2026-12-24 (sin migración).** En `servidor/src/modulos/` ya no hay consultas lanzadas a la vez: `await` una tras otra o `unoPorUno`, y ESLint prohíbe `Promise.all`, `allSettled` y `any` (`docs/ARQUITECTURA.md` §4.1). Decisiones: también se quitaron los que corrían fuera de una transacción (una sola regla, sin casos); solo verificar una credencial y reducir una foto siguen a la vez (`aLaVezSinCompartirConexion`: como mucho uno consulta); las pruebas y sus dobles quedan fuera de la regla. Planilla quedó hecha el mismo día (restos de PL-EMB-1) y su excepción se quitó de `eslint.config.js`. La regla no ve una promesa guardada sin esperar.
    - *Cuadrilla: terminada (2026-12-23).* PL-DIA-7b, 8c, 9, 10 y 10b unidos; la tercera medición no dejó hallazgos altos ni medios (estudio 14). Falta un teléfono real y un caporal. Los menores del estudio 14 van en PL-DIA-22, después de la demo; primero: segundo día de un cuaderno atrasado, «sin marcar» en la barra, borrador al marcar «Vino», fecha recordada con otra cuadrilla y las cuatro pruebas que faltan.
    - *Antes de cualquier cliente: terminados (2026-12-23).* CXC-5d (Ventas y cobros `0038`) y CXC-6d completo. Unidos también CXC-DG-B (Ventas y cobros `0032` a `0034`, core `0044` y `0045`), CXC-DG-A (`0035` a `0037`), CT-ORI-h1, h2, h3, CT-ORI-i y SOP-1 (2026-12-23).
    - **Total: 3.** No cuentan los que solo hacen falta antes del primer cliente **que use** cierta función: VCJ-6b, CXC-5v, CXC-5t, AF-3e, CT-ORI-j, l, m, n, p, q, r, s y t, INV-OBR, INV-5e, INV-5f, CU-5f, CU-5g, CU-5gc, CU-7i, CU-7j, CU-9c, AUD-1b, CXC-DG-A2 (lo que CXC-DG-A dejó pendiente y el diseño pide, antes de cualquier cliente en producción: reporte de «No se cobró» por vendedor y por quien autorizó, ventas de contado anuladas con su medio, faltantes por persona, lo registrado después del corte, aviso «Quizá ya se depositó», cifras del apartado 12 por API, corregir con el mes conciliado o cerrado, relleno de `0035` y `0036`, y no mostrar `excesoSobreLoGuardado` ni `sobreElTopeDeHoy` a quien solo tiene `cobros.ver`), CXC-DG-C (salidas y conteo del dinero guardado, antes CXC-4e y 4g), CXC-DG-D y CXC-DG-E, SOP-1b y SOP-1c (los dos antes de cualquier cliente en producción, no de la demo), CXC-3b-R2 (lo que CXC-3b-R dejó anotado al final de `diseno-ventas-y-caja.md`), PL-8h, PL-10e, PL-SEPT, PL-DESC-b, PL-DESC-c y los demás del plan.
    - Pregunta al dueño: si la demo espera a los 3 o solo a la cuadrilla y a las empresas de ejemplo.
    **Unidos en `union-c` después (15:25), publicados con la s48:** PL-DIA-2b (Planilla `0106`), PA-DIVa (sin migración), PL-DIA-4 (pantallas de labores y precios), VCJ-6 (Ventas y cobros `0025` a `0027`), CXC-8
    (castigos), CU-AR (Cultivos `0071` y `0072`) y CT-ORI-g (Contabilidad `0031`, Activos fijos `0017` y `0018`). Al unir CT-ORI-g, un solo `GeneradorDeHecho` arma las partidas de cada hecho (absorbió a `PartidasDelHecho`) y
    una línea con su cuenta ya conocida no exige el enlace del rol. **VCJ-7** (reportes de ventas y caja) unido a las 15:55 con Core `0043`; va en la suite s49. Falta probar en el navegador sus secciones nuevas y, como menor, decir en «Lotes vencidos autorizados» si la venta se anuló después. **PL-DIA-5a** aprobado por Opus y seguridad (`worktree-wf_816b384d-da9-2`, Planilla `0107` y `0108`): espera a **PL-DIA-5b**, ya en marcha junto con **PA-DIVb**. De 5a, antes del primer cliente: el mínimo del día debe usar el departamento del lugar de trabajo y no el de la condición (§19.6). Ya se pueden lanzar MOD-VIS-5, AF-3d y CT-ORI-h; MOD-VIS-4 también, con VCJ-7 dentro.
    Menores para su paso: de PL-DIA-2b, bajar a mano un complemento no avisa lo que queda sin pagar y un monto proporcional de la condición no paga el día de descanso (decidido, `diseno-dia-de-la-cuadrilla.md` §24: **PL-DESC-a** antes de la demo; PL-DESC-b y PL-DESC-c antes del primer cliente con Planilla; PL-COM-a y PL-COM-b antes del primero que pague comisiones; **pregunta al dueño**: la sexta parte de la comisión con sueldo mensual), los dos antes del
    primer cliente; de PA-DIVa, a PA-DIVb: «Renta en especie» debe ofrecer las siembras en divisiones, agrupar los avisos por contrato y nombrar «y 2 más»; de VCJ-6: ordenar las líneas por id antes de bloquearlas y bloquear el menú al
    borrarlo o cambiarle la fecha; de CXC-8: una sola unión del ajuste con su cobro en `saldos.sql.ts` y agrupar `regimenQueRige` por mes; de CT-ORI-g, probar por la ruta de pantalla los rubros aceptados de cada procedencia.
    **Unidos en `union-c` tras la s47 (14:40):** PL-DIA-2a (Planilla `0102` y `0103`), CC-2 (sin migración) y PL-DIA-3 (Planilla `0104` y `0105`); pruebas de los módulos en verde, falta la suite completa. **En curso, tercera ola:**
    PL-DIA-2b y PA-DIVa (guion `cuadrilla-tercera-ola-a.js`) y PL-DIA-4 y PL-DIA-5a (`cuadrilla-tercera-ola-b.js`); **5a no se une sin 5b**. Menor de PL-DIA-3: al anular un precio de finca ya pasado puede rechazar de más (`rebajasQueDejaria`), avisar al inactivar una forma si hay otra más barata, y cotejar las citas legales del dictamen. MOD-VIS-4 espera a CXC-8, VCJ-6 y VCJ-7, que tocan las mismas pantallas. **PL-DIA-2b debe entrar antes de que un cliente apague el complemento.**
    Menor de CC-2: el mensaje de «no cabe» debe decir la fecha y las siembras que suman, y salir en la unidad de la empresa también sin divisiones; la primera medición de un terreno ya dividido no avisa; dos pruebas no distinguen el arreglo; evaluar cada terreno una vez por siembra.
    **s46 publicada en `main`** (`c3498993`, 13:15). Unidos después en `union-c`: **CXC-5** (Ventas y cobros `0023` y `0024`), **INV-SF** (Contabilidad `0030`, Inventarios `0038`) y **CC-3** (Cultivos `0070`); **publicados en `main` con la s47** (`ab00a837`, 14:20; 22,022 pruebas del servidor), junto con MOD-VIS-1 y 2, LV-9, PL-DIA-1, CP-FI y QA-R2.
    **Reanudados a las 14:25** en otro flujo (instrucciones en `herramientas/reanudar-2026-12-23/`, fuera del repositorio) los pasos que se detuvieron a las 13:41 para bajar la carga, con el avance en un commit «En curso» de cada rama `worktree-wf_b1f4f159-003-…`: CT-ORI-g (`132`, tercera corrección), CXC-8 (`275`, tercera corrección), CU-AR (`346`, segunda corrección)
    y VCJ-7 (`379`, a medio programar). VCJ-6 (`worktree-wf_91a848cf-77d-9`, `85a3b492`) espera su cuarta corrección: falta parte de la prueba 10 del punto 12. CU-7h ya está programado (ver arriba).
    **Desde hoy la suite completa corre una vez al día**, cuando el dueño no usa la computadora; de día, pruebas de lo tocado y de lo relacionado, de una en una.
    Menor de CC-3: decir «(inactiva)» en la labor que ya existe apagada, «se paga por caja» en vez de «unidad: caja», una línea con los otros nombres de cada labor, Secado como transformación, y ofrecer «Corte para silo» si el destino Silo está activo.
    Para MOD-VIS-4: «Débito en Bancos» en la ficha del cobro, «No se anota nada en Bancos» y la nota de la comisión en la ventana del rechazo salen aunque Bancos esté apagado.
    También unidos en `union-c` (13:05): **PL-DIA-1** (motor del día de la cuadrilla; Planilla `0100` y `0101`), **CP-FI** (la fecha de inicio no se mueve si un saldo inicial ya se movió) y **QA-R2** (Bancos no ofrece lo que se rechazaría;
    Cultivos `0069`). **Segunda ola de la cuadrilla en curso** (`wf_0d4e6655-a86`): PL-DIA-2a, PL-DIA-3 y CC-2. Menor: de PL-DIA-1, a PL-DIA-11 el libro de salarios (días y horas de verdad trabajados, y las horas de quien va a destajo si se conocen) y a
    PL-DIA-5a que `registradoEn` cuente horas ordinarias y partes del día; de QA-R2, «Blanquear» se ofrece en un cheque de una solicitud aprobada o pasado a otro formulario y la base lo rechazaría (Bancos, ya era así);
    de CP-FI, un paso de Bancos: no conciliar un mes anterior a la fecha de inicio (tampoco al autorizar), que también evita reaplicar a un saldo inicial un cheque conciliado antes.
  - **Unidos el 2026-12-23 al mediodía, van en la suite s46:** CU-CT-c (Cultivos `0065` a `0068`; medido: se queda, con CU-CT-j de mejora antes del primer cliente), PL-MIN27 (Planilla `0096`) y VCJ-8 (Ventas
    y cobros `0022`; al unirla, los avisos de recibos llevan la fecha de cada aplicación, como pide CXC-1s). Menor de VCJ-8: el texto «Ver la venta» sin la parte de
    anular para quien no puede anular, que «Reintentar» conserve lo escrito y que el aviso de existencias mire los componentes de un combo.
    **PL-CU con PL-CUc** (cuadrillas: jornada, reparto y alta rápida; Planilla `0097` a `0099`) también va en la s46; de aquí sale toda «El día de la cuadrilla». Menor: el aviso «Falta decir quién la dirige» sale
    también en la ficha de una cuadrilla cerrada; un NIT repetido en el alta sale como aviso general y no junto a la persona. A PL-DIA: el aviso «repartida y sin pagar».
    **PL-10d** (la declaración del IGSS y el ISR retenido ocultan cifras y acciones a quien ve solo parte del personal; sin migración) e **INV-5d con INV-5dc** (causa del descarte de una compra; Inventarios
    `0037`; antes del primer cliente la sigue CT-ORI-k) también van en la s46. Menor de PL-10d: en `CLAUDE.md`, «Recursos de auditoría sensibles», falta la regla `exigeVerTodo` / `vistosPorEntero` (pedir permiso al dueño).
    **CP-FI:** decidido por el representante; falta agregar una frase al mensaje y dos pruebas del cheque posfechado (hallazgos de su primera revisión), y una pregunta al dueño que no la detiene: fechar hacia atrás la anulación
    de una cuenta de apertura (`CP5-a`; el contador y el representante recomiendan que sí).
    **CC-1** (la superficie cultivable de la finca ya no cuenta dos veces el terreno y sus divisiones; sin migración) también va en la s46. Menor, a CC-1b: tolerancia del 1 % en el aviso, código del terreno en el texto,
    división sin medir, no avisar con la base «solo lo sembrado», y que la ayuda del uso diga que caminos y drenes van como «infraestructura».
    La próxima migración de Planilla es `0100` y la de Inventarios, `0038`; LV-9, desde Libro de ventas `0010`.
  - **Menor de CXC-7 (a CXC-6d o CXC-5):** el saldo a favor inicial sale como «Pago de más» y la cuenta de apertura como «Cobro» en el estado de cuenta; «Sin factura» debe decir «Por
    liquidar» en empresas no inscritas; el Excel de «Cobros realizados» y «Castigos» muestra claves internas; un cheque rechazado se describe como «anulado»; el filtro de cliente vuelve
    al cambiar de reporte; probar el tope de 2,000 líneas y las liberaciones por nota con PostgreSQL.
  - **Menor de PL-8g (a PL-8g-R):** proteger también `anulado_por` en el disparador; `pg_temp` en las funciones de `0085`, `0086` y `0090` (lo cubre R-6); el reintegro de un
    recontratado no sale en «Novedades de descuentos sin tomar» ni en «Contingencia laboral» hasta su finiquito; textos de la lista de reintegros y de «Devolverlo con el finiquito»;
    prueba de `avisosDeQuienQuedaFuera`; borrar `planilla.hay_descuentos_cerrados_despues_de`, sin uso; prueba en el navegador con y sin Bancos.
  - **CXC-7:** `arquitecto-de-datos` confirmó sus índices con volumen (`al-unir/cxc-7.md`). Dos pasos nuevos, sin prisa: **BD-JIT**, medir y decidir si se apaga el JIT de PostgreSQL
    para la aplicación (se lleva más de la mitad del tiempo de los reportes de empresa entera); **CXC-7r**, calcular el saldo una sola vez por documento en `documentosConSaldoAl`.
  - **Al unir:** condiciones de `seguridad` con código ya probado en `herramientas/al-unir/` (`vcj-8.md`, `cxc-5.md`, `vcj-4j.md`). CU-CT-c: correr antes la medición de volumen
    (`MEDIR_SALIDAS=1000`). Al unir quedaron como Cultivos `0065` a `0068`.
  - **En `main` (2026-12-23, suite s43: servidor 2,466 archivos / 20,597 pruebas, cliente 855 / 6,134, generador 6 / 55; una prueba de tiempo de Bancos,
    `bancos-saldos-por-cuenta-rendimiento`, dio 1,527 ms de 1,500 con la máquina cargada y pasó las cuatro veces que se corrió sola):** CT-ORI-f (Contabilidad `0028`), AB-8 (controles de Bancos con motivo y rastro permanente, Bancos `0052`), AUD-1 (lo mismo en Inventarios `0035`,
    Caja chica `0009` y Libro de compras `0047`) y los arreglos de las herramientas de pruebas (`29471b80`, `013f3919`): una ruta de prueba mal escrita da
    error, las trazas se traducen en el proceso que falla, y las colas ya no pierden una corrida cortada con `| head`, no aceptan un resultado si el código cambió mientras corría y
    detienen a la hora lo que se queda dando vueltas. No se repartieron a los worktrees en marcha: los reciben al unirse.
  - **Paso nuevo CXC-4g:** dar salida al dinero guardado sin caja ni banco (al banco, a un gasto, al dueño, a un fondo de caja, otra). Lo pidió el diseño de
    CXC-4d; necesita su propio diseño con contador y seguridad, va detrás de CXC-3e y antes o junto con CXC-4e.
  - **CXC-DG, diseño ajustado (2026-12-23), sin programar:** CXC-3e, 3f, 4d, 4e, 4f y 4g quedan en tres pasos, con la respuesta del representante ya anotada en `diseno-ventas-y-caja.md`,
    «CXC-DG: diseño (2026-12-23)». **CXC-DG-B** (cobro directo, constancia y dueño) se puede programar. **CXC-DG-A** (saldo, depósito y anular ventas), cuando `seguridad` y el contador relean los apartados 3 a 5.
    **CXC-DG-C** (salidas y conteo), cuando revisen el 9. Tres preguntas nuevas en el apartado 14: dos al representante y una al contador; ninguna es para el dueño.
  - **Obligatorios con condición, nuevos (CXC-DG):** **CXC-DG-C**, antes de la primera empresa que reciba efectivo o cheques sin caja, tenga o no Bancos (se pregunta en la guía de alta; la demo no lo espera).
    **CXC-DG-D** (nombre propuesto), pagar jornales con lo cobrado cuando hay Bancos, antes del primero que lo haga. **CXC-DG-E** (nombre propuesto), devolver por Bancos al anular una venta de contado sin caja, antes de la
    primera empresa con Bancos que venda así.
  - **Para retomar si se corta:** ver con `herramientas/avance.py <flujo>` en qué quedó cada paso, guardar lo de sus worktrees y escribir una tanda
    de continuación (`resumeFromRunId` repite pasos terminados). Las uniones se ensayan con `herramientas/ensayar.sh <rama…>`.
- **INV-5d (2026-12-23):** hecho (la nota de una factura del mismo año ya va al gasto; pruebas 49 a 54 en verde). Listo para unirse con INV-5dc;
  salen juntos a producción.
- **Después:** CXC-3b-R (tras VCJ-8), VCJ-9, VCJ-11 a VCJ-15, CT-INV-c, PL-8b, las filas PL-8f-*, PL-FTa, PL-0c con PL-JC, PL-11 y PL-GA, CU-9c y las pruebas en el navegador
  (CU-QA, CT-QA, PL-QA, VC-QA y VCJ-QA).
- **De la revisión de CXC-8 (2026-12-23), entran en lo que se termina antes de la demo:** **CXC-3b-R** (los movimientos sobre un
  saldo reabierto cuentan desde el día en que caben; da cifras malas) y **ARC-1** (nuevo, core: firma de la imagen antes de sharp,
  por el SVG que agota la memoria; obligatorio antes del primer cliente). Detalle en `diseno-ventas-y-caja.md`, «revisión de CXC-8
  y CXC-8c».
- **Rumbo a la demo (el dueño, 2026-12-23):** «si no queda nada mas por terminar pasamos a la demo, si no terminemos los procesos por favor»; la quiere para finca, comercio y oficina
  contable. **Decidido (2026-12-23): la primera demo no espera a cables y pantes.** Estimado: del **2 al 4 de enero** la primera; cables y pantes, del 5 al 7. Primero se cierran **44 pasos**: los 34 que quedan de «Obligatorio antes del primer cliente» y 10 en marcha (VCJ-8, VCJ-6, CXC-5, CXC-8, CXC-7, CXC-1s, PL-CU, CU-5de, CU-7h y
  CU-AR). El estimado del 30 de diciembre **ya no vale** (lo sabe el dueño): entraron PL-DIA, los
  centros de costo, PA-DIV y MOD-VIS. El diseño de la cuadrilla ya terminó (`diseno-dia-de-la-cuadrilla.md` y `diseno-centros-de-costo.md`, pasos por oleadas en el estudio 12): 21 pasos para la primera demo y 9 para la segunda. **Cuenta: tras la s45 quedan 38 de los 44** (unos 32 con la s46), más los pasos nuevos.
  - **Lista cerrada:** un hallazgo nuevo entra en ella solo si da cifras malas, pierde datos o abre un hueco de seguridad; lo demás va a «Después».
  - **Al cerrarla:** tres empresas de ejemplo con datos de varios meses (`--demo` hoy solo crea una cuenta vacía), recorrido en el navegador de cada una y corrección de lo que estorbe.
  - **Paso DEMO, diseñado (2026-12-23), DEMO-1 programado:** `docs/modulos/diseno-empresas-de-ejemplo.md`. Base propia `arrancar_demo` cargada por la API, comprobación automática y los tres guiones. Sin migraciones. Corregido el mismo día con los cuatro dictámenes y la decisión del representante. Un paso
    a la vez: DEMO-1, DEMO-3 (comercio), DEMO-2 (finca), DEMO-4 (oficina), DEMO-5 y DEMO-6. El contador, el agrónomo y el abogado laboral ya revisaron las tablas (punto 18 del diseño): la finca va sin IRTRA y, antes de DEMO-2, necesita el paso de Planilla **PL-IRTRA**, por confirmar con el representante. Nada frena DEMO-1. Al dueño: D1 y D2, y prestar un
    celular Android con cable. Solo la oficina lleva Contabilidad, y sus ventas van con tres partidas manuales al mes hasta VCJ-12.
- **Captura rápida, decidido por el dueño (2026-12-23): entra antes de la demo.** Un caporal con 15 a 30 personas y labores distintas cada día debe anotar todo en minutos. Hoy la
  asistencia se marca con un toque, pero las labores van aparte (un formulario por labor, y los nombres se anotan dos veces). Paso nuevo **PL-DIA, «El día de la cuadrilla»**: una sola
  pantalla de celular que guarda asistencia, pago y costo por labor, con la gente propuesta como el día anterior. Meta: 30 personas con 6 labores en unos 3 minutos, medida en un celular,
  y una prueba con varios caporales guardando a la vez. Adelanta PL-0c, PL-JC y PL-11, que estaban en «Después». **La labor se anota una sola vez** (pregunta del dueño, mismo día): con Cultivos es de Cultivos y alimenta a Planilla,
  que calcula el pago y devuelve el costo a la siembra; sin Cultivos (construcción, limpieza, carga), se anota en Planilla con la misma pantalla. Se abre desde los dos menús.
  **Precios por labor, requisito del dueño (mismo día):** «las labores se pagan por hora, día, o por destajo. todo esos precios los deben configurar antes para decidir como pagarlos». Hoy Planilla
  tiene las tres formas, pero el precio va en la persona o el puesto, y Cultivos tiene una sola tarifa diaria por empresa. Falta el precio por labor, con su forma, unidad y vigencia;
  el caporal no escribe precios.
  **Centros de costo, requisito del dueño (mismo día):** «por favor tomar mucho en cuenta el tema de los centros de costos en el tema de los cultivos, regularmente las fincas tienen cables, y pantes
  (en el caso de banano y platano)». Parcelas ya admite el árbol finca, cable y pante (hasta 5 niveles, tipos configurables) y la labor lleva una parcela opcional, pero el costo se acumula por
  siembra. **Respuestas del dueño:** cables y pantes son **divisiones aparte** que no coinciden (el cable saca la fruta,
  el pante es para las labores): hacen falta dos formas de dividir la misma tierra; saber la fruta por cable depende de la finca (admitir racimos por cable o solo el total, con costo estimado);
  la tarea terminada temprano vale el jornal o se paga por unidad, según la labor. Estudios en `docs/modulos/estudios-dia-de-la-cuadrilla/` (manda el 1).
  **Salario mínimo, decidido por el dueño (mismo día, cambia P-12 b):** si el destajo o las horas no llegan al mínimo, el sistema **paga la diferencia** como «Complemento al salario mínimo», encendido; apagarlo queda registrado. Se decide por cuenta y por empresa (manda la empresa); la cifra legal es una sola para la instalación, la carga Soporte y nadie la aplaza (confirmado).
  **Hallazgos que entran a la lista cerrada (cifras malas):** (1) los salarios mínimos de 2027 (Acuerdo Gubernativo 244-2026) rigen el 1 de enero y no están cargados: **PL-MIN27** (en curso con CU-JOR, `wf_cdc66ec2-956`); (2) `cultivos.jornales.origen` ofrece «De Planilla»
  y nadie la lee: duplicaría el costo; se oculta hasta PL-11; (3) la superficie útil de la finca suma la parcela madre y sus hijas, y baja lo repartido a cada siembra (`superficie-util-de-la-finca-en-mediador.ts:17-29`); con PA-DIV. **El dueño pide consultar siempre al agrónomo** en lo de campo: antes de diseñar, al validar el diseño y al revisar las pantallas. Orden: práctica (`agronomo-guatemala`, hecho), diseño de datos y de
  pantalla, visto bueno de `abogado-laboral-guatemala` y `seguridad`, y programar tras PL-CU. El complemento al mínimo cubre también al jornal (dueño, 2026-12-23).
- **Mostrar solo lo de los módulos activos, requisito del dueño (2026-12-23):** «hay cosas que por ejemplo en cultivos no se deberían de mostrar si no tiene algún modulo activo como el de
  ganadería por ejemplo». Regla: lo que solo sirve con otro módulo se oculta si está apagado; lo que sirve sin él se queda, sin mandar a un módulo que la empresa no tiene; los datos ya
  registrados no se ocultan. Paso nuevo **MOD-VIS**; importa para la demo porque las tres empresas tienen módulos distintos.
  **Estudio hecho** (`docs/modulos/estudio-modulos-apagados.md`, seis grupos de módulos). Agrónomo: silo, forraje y ensilado se siembran **inactivos** sin Ganadería (hay quien los vende sin tener ganado); «Destino», solo donde aplica.
  Antes de la demo: MOD-VIS-1 (base común) y 2 (Cultivos y Parcelas), **unidos en integración** (2026-12-23); 3 (Planilla) ya se puede lanzar; 4 (Inventarios y Ventas y cobros) espera a CXC-5; 5 (Contabilidad y Libros), a CT-ORI-g y LV-9.
  Quedan de 1 y 2, menores: entrada de auditoría al activar silo y forraje (`activarDeGanado`), con el rubro de la labor si quedó inactivo; prueba con PostgreSQL de `parcelasDePastoreo` y `cultivosConDestino`; columna «Consumido por otro módulo»;
  frase de `ListaDeDestinos.vue:30` cuando lo apagado es otro destino; el producto de un cultivo con artículo inactivo no deja guardar los demás (`productos-de-cultivo.ts:122`); «Correos enviados» no aparece en el menú sin Cuentas por pagar aunque haya
  correos pendientes; «Falta un módulo» no dice cuál; el rol no muestra el permiso guardado sin su módulo; el agrónomo confirma cuándo se pide «Destino». El perfil de la finca de la demo lleva Cuentas por pagar y Ventas y cobros. Pasos nuevos: CU-SEM (después) y LC-DP.
  Después de la demo: 6 (Bancos y afines), 7 (Ganadería) y 8 (prueba por perfil). Para el contador: pasar a producción una plantación sin Activos fijos y anotar el pago de ISR e IGSS sin Bancos.
- **Agrónomo sobre CU-9d, CU-5de y CU-CT-c (2026-12-23):** ninguno se frena (`herramientas/al-unir/agronomo-cu-ct-c-cu-5de-cu-9d.md` de la memoria del coordinador).
  - **Entra a la lista cerrada (da cifras malas): PA-DIV.** Si el contrato de renta está en el terreno entero y se siembra en sus divisiones, la renta no entra al costo ni avisa
    (`consultas-contratos.drizzle.ts:28-35`, `contratos-del-cierre.ts:49-51`). El contrato de una parcela debe cubrir sus divisiones, salvo que la división tenga el suyo; también en la
    revisión de contratos que se traslapan y en el control del área sembrada (`validador-de-area-sembrada.ts:83-97`: la madre y la hija se pueden sembrar a la vez sin aviso).
    Antes de cables y pantes, y de la demo. El representante decidió: manda el contrato más cercano que rija ese día (estudio 8). **CU-5dec entra también a la lista cerrada** (sin él, editar un contrato importado le quita
    el producto o la unidad). Nuevos para después de la demo y antes del primer cliente con Cultivos: CU-9e (aumentar el saldo inicial con cosechas, si el contador lo valida) y CU-TXT (palabras de finca).
  - **Después:** parte del dueño apartada en el campo (R-2); textos de «corte» y «devengar» (con CU-5dec); mano de obra que llega con la siembra
    cerrada (C-1, requisito de PL-DIA); cierre por año en banano y plátano (C-2); notas del reporte por parcela (C-3).
- **La suite en enero de 2027:** varias pruebas usan fechas fijas de 2026 junto con la fecha de hoy. Antes del 31 de diciembre hay que correr la suite con el reloj en enero y corregir las
  que fallen (una ya se corrigió al unir VCJ-4j).
- **Obligatorio antes del primer cliente:** CU-8r (con Cultivos y renta en especie: cerrar un ciclo sin ver los contratos; después de la demo), CU-7i y CU-7j (con renta en especie), VCJ-6b (vender y entregar de varios lotes en una línea; antes del primero que venda artículos con lotes), CXC-FE (fechas improbables en saldos iniciales y ventas; después de la demo y fuera de la lista que se cierra antes de ella), SOP-1 (soporte solo consulta y configura en lo que mueve dinero; VCJ-8, punto 33. Con el inventario de `seguridad` se le pregunta al dueño si soporte deja de autorizar en Cuentas por pagar), LV-9 (mes en que se resta la retención de IVA; hecho el 2026-12-23, servidor y pantallas, falta unirlo), VCJ-4j, VCJ-7 (reporte «Cobrado sin caja ni banco»), CXC-DG-A y CXC-DG-B (reemplazan a CXC-3e, 3f, 4d y 4f; CXC-DG-C, D y E, con su condición, arriba), CXC-6d («Otro cargo» es una deuda sin factura, y el punto 28 de VCJ-8: mover la fecha de inicio con ventas fiadas con saldo), CP-FI (Cuentas por pagar: que mover la fecha de inicio no deje pagos, notas aplicadas o ajustes de un saldo inicial antes de la fecha nueva), AB-8, R-6 (núcleo: que un tipo temporal no pueda correr código como el dueño de la base; `diseno-rls-de-core.md`), CT-ORI-f, CT-ORI-g, CT-ORI-h1, CT-ORI-h2, CT-ORI-h3, CT-ORI-s (IVA de un mes declarado y reabierto), CT-ORI-t (compra anulada en un mes posterior al de su partida), CT-ORI-i, CT-ORI-k (la nota de una compra anterior rebaja el gasto), QA-R2, PL-8g (parte A), PL-8b, PL-8f-B, PL-10d y CXC-5d; el nombre del cliente y de
  quien recibió guardados en el recibo (CXC-3b-R). Antes del primero que reciba cheques en caja o mostrador, CXC-5v. Con Contabilidad, anular lo que recogió la apertura, por módulo: Planilla, CT-ORI-p; Cultivos, CT-ORI-q; Multimoneda, Inventarios, Caja chica, Cuentas por liquidar y los saldos iniciales de Cuentas por pagar, CT-ORI-r. Antes del primero que use Activos fijos, AF-3d y AF-3e; Activos fijos con Contabilidad, CT-ORI-v (propuesto: anular un costo manual con el enlace de la procedencia cambiado; CT-ORI-l, el costo manual de un año anterior, quedó hecho el 31-12); Inventarios, INV-5d, INV-5dc (INV-SF e INV-SFc, soporte y factura del faltante, hechos el 2026-12-23 en su rama, ya con integración unida y las correcciones de la revisión; de INV-SF quedan las citas de ley de las salidas especiales y la marca de una donación entre familiares, de VCJ-4j) y que aprobar un ajuste reciba la versión que se vio y responda 409 si cambió (B-1 de INV-SF, sin paso todavía); Inventarios con Activos fijos, INV-OBR (costo de una obra en uso); INV-5d e INV-5dc (juntos a producción), INV-5e (nota de crédito sobre mercadería del saldo inicial o un flete repartido), INV-5f (descartar el resto de una línea), lo que queda de INV-SF; Inventarios con Activos fijos y Contabilidad, CT-ORI-j; Cultivos, CU-5f, CU-5g, CU-5gc, CU-9d, CU-9c, INV-5d e INV-5dc; Caja chica, AUD-1b (motivo obligatorio al cambiar el tope de un fondo); del primero con historia, el paso de Cuentas por pagar, todavía sin clave, para que «Cuenta de apertura» acepte una factura del Libro anterior al inicio y ya pagada (`diseno-inventarios.md`, respuesta de INV-5d, punto 7); de cada módulo, el motivo al cambiar sus variables de control (AUD-1 y CXC-3b-R; tabla del visto bueno en `diseno-ventas-y-caja.md`); y con
  Cultivos, Inventarios y Contabilidad, también CU-CT-c. Antes de la primera que cobre con tarjeta y esté en el régimen general del IVA, CXC-5t (hasta entonces su IVA por pagar sale en Arrancar más alto que el real; en la demo de comercio, o se dice que la retención de IVA de una venta con tarjeta todavía no se anota, o no se muestra esa declaración).
  Cultivos, Inventarios y Contabilidad, también CU-CT-c. De core, antes del primer cliente y sin paso todavía: borrar los documentos subidos y nunca ligados (7 días por
  omisión) y un tope de documentos sin ligar por usuario, configurables por instalación y sin tocar `inventarios.archivos_desligados` (M-1 de INV-SF, en `diseno-inventarios.md`).
- **Después, sin urgencia (P-1 de INV-SF):** abrir solo para leer los documentos anteriores de un soporte, en Inventarios y Cultivos, con permiso propio.
  Cultivos, Inventarios y Contabilidad, también CU-CT-j (acelerar CU-CT-c) y CU-CT-d (fecha de las anulaciones).
- **Avance al 2026-12-22, 21:00: unos 413 de 516 pasos (80 %).** Lo que más falta: Ventas y cobros.
- La memoria es común con Ubuntu-24.04 (web-laravel), que se cerró el 2026-12-22 a las 14:39 por falta de memoria. WSL tiene ahora 22 GB; `suite.sh`
  usa 4 workers por omisión y exige 8 GB disponibles. **Siempre 4, y nada pesado del coordinador a la par** (2026-12-23: con 6 y las pruebas de una unión a la vez, el dueño notó la computadora saturada
  y a las 11:40 la memoria se agotó y cerró el asistente de PHP de su editor). La cola de agentes queda en 2 turnos mientras corra la suite.
- **Paso pequeño, en cualquier momento:** arreglar «el plan de R1» de Cuentas por pagar (`reindex table` de las tablas sembradas antes del `analyze`, en `soporte/volumen-de-reportes.ts`); se acepta
  con dos corridas seguidas con el mismo prefijo. Mientras tanto, si falla en una base reutilizada, se repite en una recién creada (`diseno-rls-de-core.md`, R-6 §5).
- **Núcleo R-6, hecho** con el visto bueno de `seguridad`; la regla ya está en `CLAUDE.md` (autorizada por el dueño el 2026-12-23). En `main` desde la s45.
- **Al unir después de R-6:** quien une agrega las firmas de las funciones `security definer` nuevas en el mismo commit de la unión (regla en `diseno-rls-de-core.md`, respuesta de R-6).
- **Menor, sin paso todavía (revisiones de CU-CT-b y CT-INV-ac):**
  - Inventarios: el reporte «Ajustes y faltantes» da por soportado un faltante con número **o** archivo; la ficha y la partida exigen los dos
    (`lecturas-de-periodo.drizzle.ts`). Los `siFalta` de los roles no tienen prueba que los ligue con la regla.
  - Contabilidad: el texto y el total de «Hechos sin partida» cuentan lo que nunca llevará partida; sin `contabilidad.cuentas.ver` cada
    enlace dice «No hay cuentas que sirvan»; el filtro de cuentas no aplica `soloIngresos`; «No se detiene nada» no mira si la cuenta de
    respaldo está enlazada.
  - Cultivos: comentarios de `ajustes-de-division.tablas.ts` y de `ReglaDeInicioDeProduccionAnulado`; frase de las anulaciones en §9.3; centavos
    de `parte-del-iva.ts` con muchas partes mínimas; pruebas de «Deterioro del cierre» en 0.00 y de volver a cerrar con fecha anterior;
    `deterioro_de_produccion_agricola` como tarea explícita de CU-CT-c.
  - Navegador (pruebas-qa): hoja de costo con la columna nueva, y enlaces en celular y modo oscuro.
- **Menor de VCJ-4i:** recogido en VCJ-6 (2026-12-23). Vender dos lotes del mismo artículo en una venta quedó en **VCJ-6b**.
- **Menor de CXC-3b (paso nuevo CXC-3b-R, cuando VCJ-8 esté en `main`; toca los mismos archivos):**
  - **CXC-3b-R se hizo en parte (2026-12-23):** lo que sigue abierto de esta lista y de «Menor de CXC-4» está en `diseno-ventas-y-caja.md`,
    «CXC-3b-R: decisiones y pendientes».
  - Los pagos del turno se leen con tres consultas por recibo y la lista se corta en 200 sin avisar; el orden de los candados al numerar dos recibos no es
    el de §25.4; un medio propio que no es efectivo no se ofrece y no se explica; comentario viejo de `RegularizacionConCastigo`; prueba del servidor de
    `pideReferencia` en efectivo. Para VCJ-9: la factura no puede ser anterior a los comprobantes que sustituye (`traslado-de-deuda.ts`).
- **CXC-5d y CXC-6d: hechos y unidos (2026-12-23).** Pruebas de API que faltan, antes del primer cliente (CXC-5d-P): casos 4, 9 segunda mitad, 11, 13, 14 no inscrita, 16 y 18; notas y retenciones sobre «Dinero devuelto»; la retención de un saldo inicial no entra en el ISR mensual; importe con miles en el aviso; «Marcar todos» sobre el máximo de la cuenta de apertura; consulta en serie de `listar-cargos-para-apertura.ts`; subtotal de castigos de «Dinero devuelto» en VCJ-12. Orden: CXC-6d A a D; CXC-5d, con CXC-3b-R unido; al final, CXC-6d E, F y los nombres del estado de cuenta. Todo antes del
  primer cliente. Detalle al final de `docs/modulos/diseno-ventas-y-caja.md`.
- **Menor de CXC-6 (lo recoge CXC-6d, salvo lo que nombra a otro paso):**
  - Retención: corregir un saldo inicial le da otro id, y la regla «una retención vigente por regla y saldo» ya no ve la que dejó un cobro anulado: se puede
    informar otra igual (`retenciones-de-saldos-iniciales.ts`). **Decidido (representante, 2026-12-23):** se rechaza solo si se prueba que es la misma (estuvo aplicada a un saldo
    inicial del cliente hoy anulado, con igual regla, referencia y tipo de documento); en lo parecido se avisa y se acepta. Una de ISR mal
    escrita con el mes de la factura declarado no se puede corregir ni anular sin reabrir el mes (`periodo-de-aplicacion.ts`; resuelto en LV-9: esa retención no la bloquea ningún mes).
  - Ficha: un saldo inicial de Q11,200.00 cargado con Q1,200.00 muestra cobrado Q0.00: falta «Cobrado o rebajado antes de la fecha de inicio». La de una cuenta
    de apertura dice «Monto recibido» y «Facturas que cubrió con dinero», aunque no entra dinero.
  - La cuenta de apertura trae los 200 cargos más recientes y de ahí escoge los de saldo inicial, que son los más viejos (`usar-apertura.ts`); con solo el permiso
    `cobros.aplicar-a-apertura` no puede leerlos. `ListarSaldosIniciales` pagina en memoria y la exportación relee toda la lista por página.
  - Tipos: una factura vieja de pequeño contribuyente solo se puede cargar como «Factura» y el recibo no la distingue.
  - Pantallas y textos: la tarjeta de un saldo a favor no dice su clase de recibo; el estado vacío invita a cargar con la carga cerrada; «0 documentos de 1 cliente»
    en el cuadre; «saldo(s) inicial(es)»; `EmpresaSinDatosFiscales` dice «antes de registrar ventas» también al informar una retención.
  - Pruebas: aislamiento entre dos empresas de la misma cuenta; que la retención de un saldo inicial no entre en el ISR mensual; el código del error al usar el
    documento de otro cliente.
- **Menor de CXC-4 (lo recoge CXC-3b-R, salvo lo que nombra a otro paso):**
  - Anular un cobro directo de un día anterior pide `pagos.anular-turno-cerrado` a quien anula, pero no a quien autoriza; en ventas, a los dos.
  - **El dueño respondió (2026-12-23):** (1) devolver dinero recibido sin caja ni banco: «si es el dueño puede hacerlo sin problema»; un empleado solo, no. Falta diseñar en CXC-4f cómo se
    sabe quién es el dueño (`diseno-ventas-y-caja.md`, punto 17). (2) Retención de IVA de clientes privados: **mes de la factura**. LV-9 ya sale con `factura` como predeterminado y sus pruebas lo dicen.
  - **Pregunta para el dueño, sin prisa:** si depositar menos de lo cobrado debe pedir a otra persona desde el primer día. Recomendado: no, basta el motivo (lo que decidió el 2 de diciembre).
  - Pantallas: «Perdonar» al cobrar no resta lo ya perdonado en la factura; si no se
    pueden leer los ajustes, la lista sale vacía sin decirlo; la ventana de autorización no aclara que la única persona con el permiso puede escribir sus
    credenciales; la ficha de la devolución no dice quién la registró, quién la autorizó ni cuándo se anuló, y repite la llave de dos notas «sin número»;
    la ayuda de «Perdonar» no aclara que no rebaja la venta ni el IVA; falta el aviso «Se factura» al retener un anticipo (§24.10-F6).
  - Servidor: la lista de devoluciones hace una consulta por fila; la causa `baja_de_abono` no tiene caso de uso; la ficha del cargo sustituido muestra como anulados los ajustes trasladados.
  - Pruebas: que quien cobró no autorice la devolución que pide otra persona; «Devuelto en efectivo sin recibo por depositar» distinto de cero; devolver
    en una empresa sin Bancos; pedir la autorización por la ruta con un usuario sin cajas; `autorizadora_de_operacion` con otra empresa; dos usos a la vez.
  - **CXC-7 (hecho en el paso CXC-7 y su revisión):** devolver, aplicar y cruzar ya no aceptan una fecha anterior al día en que el saldo quedó libre.
  - **VCJ-9** (detalle en su fila de §24.5): el cruce que queda vigente al trasladar su aplicación; quitar una aplicación trasladada anula de más las
    diferencias perdonadas; y el traslado debe bloquear los cobros antes que los cargos.
  - **VCJ-8 unida con esta base (2026-12-23):** «se anula desde su recibo» quedó devuelto y el recibo sigue la versión de la base. Tiene el visto bueno de
    `seguridad` a la política de la venta directa; su migración es la `0022`.
  - **Al unir CXC-5 (hecho, 2026-12-23):** unido con `integracion-b` y con VCJ-8; sus migraciones son `0023` y `0024` de Ventas y cobros (la función solo se
    reescribe con `create or replace`) y `seguridad` ya revisó `turno_con_el_cheque`. Las reglas de unión quedaron programadas y probadas (ver «CXC-5:
    reglas de unión con VCJ-8, programadas» en el diseño). Falta decidir la forma de `cobro_anulado` (ahí mismo, antes de VCJ-12).
  - **VCJ-17:** el cobro de una venta que se certifica debe nacer en la misma transacción que su cargo; si no, el recibo dirá «Anticipo».
  - **VCJ-12:** `cobro_anulado` ya dice lo que revierte; falta decidir su forma ante el saldo aplicado después (nota del diseño) y contabilizar el
    anticipo aplicado al entregar por un solo aviso (`saldo_a_favor_aplicado` o `venta_entregada.anticiposAplicados`).
- **Menor de CT-INV-bc:** solo queda el choque de `regla-de-iva.ts` al unir VCJ-4j.
- **Menor de CT-ORI-ec:** la ayuda de C-6 habla de «balance» también sin Contabilidad, y ninguna prueba fija su texto; el mensaje de
  `mejora_anterior_a_una_nota` no dice con qué fecha volver a aplicar la nota; la tarjeta de la nota no muestra el exceso solo fiscal; la ventana se titula
  «Anular mejora» también para una nota de crédito. Sumar la pestaña Mejoras a CT-QA.
- **Menor de QA-R (lo recoge QA-R2):**
  - Pago sustituto deshecho: al deshacer la decisión de un cheque de apertura anulado, la nota queda sin origen, pero la decisión la sigue citando. Bancos ofrece
    «Eliminar» y la base lo rechaza con un mensaje genérico (`movimientos-ligados.consulta.ts` de Cuentas por pagar). Es el mismo hueco que «Cultivos con la
    asignación ya anulada».
  - `puedeCorregir` (`acciones-posibles.ts` de Bancos) no mira si el mes está conciliado: ofrece «Editar» y el servidor lo rechaza. El dato ya está en
    `HechosDeUnMovimiento`.
  - Cheques caducos: si el lote solo trae cheques de Cuentas por pagar, el aviso no dice que el lote entero puede rechazarse. «Sin clasificar»: con «Solo con
    sugerencia» encendido y sin filas, dice que no queda nada y esconde el interruptor.
  - Lo que Cultivos impide está escrito en su raíz de composición (`composicion/asignaciones.ts`); va en su dominio, con prueba unitaria. El TSDoc de
    `Movimiento` quedó encima de `LigaDeMovimiento` (`movimientos.api.ts` del cliente).
  - Medir el reporte grande de movimientos: la pregunta va a todos los módulos y Cultivos consulta una vez por movimiento.
  - Navegador: tarjeta de la nota, «Sin clasificar», lote de cheques caducos, ficha del pago con nota conciliada y quitar la marca, a 390 px y en modo oscuro.
- **CT-ORI-g hecho (2026-12-23), servidor y pantallas.** Ver «CT-ORI-g: servidor programado» y «CT-ORI-g: pantallas programadas» en
  `diseno-contabilidad.md`. Falta probarlo en el navegador (390 px y modo oscuro). Corregidos los hallazgos de la revisión con C-8 (se rechaza), A-1 y A-2; el aviso
  «Se puede aplicar a un activo desde…» queda para AF-3d.
- **Menor de CT-INV-b, CT-ORI-c y CT-ORI-e:**
  - Inventarios: completar el soporte de una línea antigua sin `movimientoId` daría un 500 (`soporte-posterior.consultas.ts`; solo datos previos).
  - Contabilidad: un flete en espera por `obra_en_uso` que se anula deja dos hechos en error (anotarlo en §CT-INV-b.8); `contarHechosConAviso` cuenta
    hechos con la partida anulada; la descripción de `ajuste_de_lo_salido` no dice que la donación y lo de otro módulo no cambian; comentario de
    `volverAPendiente` fuera de lugar; falta la prueba de que Cultivos ignora las diferencias nuevas de `costo_recalculado` v2.
  - El aviso de B-P7 (flete de un insumo ya aplicado con el ciclo abierto) no está programado: va en CU-CT-c.
  - CT-ORI-c: la prueba «registradas tarde se deshacen» busca el alta por un campo que no es el de la partida; falta la del límite `cerrado_en <`
    `iniciada_en`; textos viejos en la introducción de su diseño.
  - CT-ORI-e: faltan la prueba 21 (otra empresa), la variante de la 15 con inicio el 16 de abril y la cuadratura tras dividir; al dividir un activo con
    exceso fiscal el cierre repite el aviso; la constante `dejaron` de `hallazgos-del-cierre.ts` tiene un nombre que no dice lo que guarda.
- **Worktrees:** el 2026-12-22 se borraron 311 que ya estaban en `main` (pedido del dueño); los otros 22 ya se revisaron: son versiones
  anteriores de pasos rehechos en `main` y archivos de prueba; también se borraron, con su permiso (sus ramas siguen).
- **Paso nuevo PL-10d** (decidido por el representante el 2026-12-22, `diseno-planilla.md` §32): quien ve solo parte del personal no ve los
  totales de toda la empresa en las declaraciones del IGSS y del ISR ni las prepara, presenta o paga, salvo que la empresa lo permita en su
  configuración. Se lanza cuando PL-8d y PL-8g suelten Planilla; antes del primer cliente.
- **Corte del 2026-12-22, 10:32 (Windows se reinició):** las tandas 22b y 22g se detuvieron. Estado: GAN-12d aprobado
  (`wf_08f985e4-f2b-3`); GAN-12e a medias (`…-24`, WIP confirmado); CT-INV en la ronda 3 (`wf_36759346-812-12`, WIP confirmado); PL-8d en
  la ronda 2 (`wf_4030c791-353-20`); la suite s35 falló sin registro y se repite con GAN-12d. Sigue la tanda `arrancar-tanda-2026-12-22h.js`. Lleva PL-8d, PL-8g,
  PL-10d, CT-INV, CU-CT-b y GAN-12e; su estado está en `herramientas/estado-2026-12-22h.json`.
- **Pruebas en memoria:** PostgreSQL de pruebas en el 5434 (`npm run bd:levantar`) y WSL con 22 GB (`.wslconfig` de Windows).
- **Antes del corte:** tanda `arrancar-tanda-2026-12-22b.js` (base `06cc88c0`, que es `main` con PL-8f): PL-8d (última corrección: la novedad
  pendiente al terminar la relación traba la planilla; renumerar detrás de PL-8f) y detrás PL-8g (fila nueva con lo que PL-8d dejó); CT-INV
  (roles de inventario y costo de ventas) y detrás CU-CT-b; y CT-ORI (protección del origen contable).
- **En paralelo:** tanda `arrancar-tanda-2026-12-22g.js` (base `b0598fdb`, tres agentes a la vez): AY-7c (Configuración por módulo), GAN-9d
  (pantalla del cierre), GAN-12d y GAN-12e (conteo y potrero obligatorio), GAN-5d y GAN-7d.
- **Memoria de la máquina:** ESLint y los tipos van por turno con `herramientas/con-memoria.sh`; el PostgreSQL de desarrollo usa
  `synchronous_commit=off` y `max_wal_size=4GB` (ya aplicado en caliente y en `infra/docker-compose.dev.yml`).
- **Ojo al retomar un flujo cortado:** `resumeFromRunId` repitió pasos terminados (los pasos corren a la vez y el orden de las llamadas
  cambia). Es mejor un script de continuación con el estado de cada paso, como el `21d`.
- **Al unir:** CU-8c, CU-10 y CU-CT traen cada una una `0054` de Cultivos; CU-CT y PL-8d, una `0019` de Contabilidad; PL-8f y PL-8d,
  Planilla desde la `0067`. Queda la de CU-8c y se renumeran las demás.

**2026-12-21 (tarde) — flujo `wf_a81afef1-b2e` terminó (159 agentes); siete pasos en `main`.** Resultado en
`herramientas/tanda-2026-12-21.json` y hallazgos abiertos en `abiertos-2026-12-21.json` (carpeta de herramientas del proyecto en `~/.claude`).
- **Aprobados y en main** (suite s43: servidor 2162 archivos / 18593 pruebas, cliente 796 / 5730, generador 4 / 46): PL-CT (con la
  revisión de seguridad del enmascarado), PL-EL, PL-8d (servidor), PL-FTd, PL-NX, AY-5 y AY-4.
- **Migraciones de Planilla renumeradas al unir:** PL-EL `0050`–`0055`, PL-CT `0056`–`0060` (y Contabilidad `0015`–`0018`), PL-8d
  `0061`–`0065`, PL-FTd `0066`. Herramienta nueva: `renumerar.py` (anexa como manuales y pasa el snapshot generado a la última).
- **Ajustes al unir:** pruebas de reingreso con `confirmoRenunciaEscritaYVoluntaria` (PL-EL), exportar novedades pide ver montos en el
  contrato de montos (PL-NX), relleno de la `0065` en la prueba de causa del cierre, y `plataforma-alta-cifras-de-ley` devuelve las
  cifras de la semilla al terminar (vaciaba la tabla del worker y tumbaba las pruebas siguientes).
- **Pendiente nuevo:** con PL-CT unido, un abono en efectivo a un anticipo (PL-8d) baja el saldo en Planilla pero Contabilidad no lo
  recibe (`planilla.abono_registrado`/`abono_anulado` sin publicar, §37.12 punto 2). Va en la siguiente tanda de PL-8d.
- **Por corregir** (siguiente tanda): CU-7f (prueba de API del valor neto), PL-8f (5 hallazgos: reparto por fuente en el recibo, aviso
  de embargo de una relación anterior con alcance limitado, registrar embargos notificados después del fin, piso del `total_con_piso`
  en el finiquito, candado al aprobar), PL-8dc («otro igual» copia la constancia), AY-6 (consulta única al contador de los textos
  fiscales y texto de `PASO_SIN_REGIMEN_FISCAL`), AY-8 (el generador vuelve a insertar la ayuda al regenerar).
- **Bloqueados por CU-7f:** CU-8, CU-8c, CU-9, CU-10, CU-10c, CU-CT.
- **Lanzado:** flujo `wf_215d1554-e1b` (script `arrancar-tanda-2026-12-21b.js`, base `1f949e1e`) con esas correcciones y la cadena de
  Cultivos detrás de CU-7f.
- **Suite:** `herramientas/suite.sh` ahora usa 8 workers (`TRABAJADORES`) y `SIN_REVISAR=1` si la revisión ya se corrió (la s43 tardó
  65 min con 3 workers).

**2026-12-21 — pruebas más rápidas y flujo `wf_a81afef1-b2e` en marcha** (script `arrancar-tanda-2026-12-21.js`, base
`241c4370`). El usuario aprobó las cuatro mejoras de tiempo (ver la bitácora de `docs/PLAN.md`):
- los agentes usan `npm run revisar:rapido` y `npm run probar:cola`;
- los revisores no corren pruebas;
- PostgreSQL de desarrollo con más candados;
- un prefijo de bases por paso.

La tanda:
- **CU-7f** (programar), y sobre él **CU-8** (corregir), seguidos de CU-8c, CU-9, CU-10, CU-10c y CU-CT.
- **Correcciones:** PL-CT (con la revisión de seguridad del enmascarado), PL-EL y AY-5.
- **Programar:** PL-8f, PL-8d, PL-8dc, PL-FTd, PL-NX, AY-4, AY-6 y AY-8.
- **Queda fuera por ahora:** PL-FTa (adjuntos firmados; muchas filas que hay que consolidar primero).

**2026-12-16 — flujo `wf_7b3b3ab3-23c` terminó (113 agentes).** El dueño pidió **no lanzar nada más hasta su revisión**. El
resultado está en `herramientas/tanda-2026-12-16b.json` y los hallazgos abiertos, en `abiertos-2026-12-16b.json`.
- **Aprobados y en main** (suite s42 en verde: servidor 18148, cliente 5600, generador 46): PL-8c, PL-FTc, PL-12, PL-12c, AY-3 y AY-9. AY-9 ya tiene el
  dictamen de `arquitecto-de-datos`.
- **Ajustes al unir:**
  - La `0047_fecha_de_retencion_del_isr` de PL-12 pasó a **`0049`** detrás de la 0047 y la 0048 de PL-FTc. El SQL no
    cambió y el diseño ya cita el número nuevo.
  - Los avisos de embargos y los del finiquito comparten los tipos de `avisos-de-embargos.ts`.
  - La ruta y el menú de «Planilla del período» pasaron a `reportes-del-modulo.ts`, porque `modulo.ts` quedaba en 201
    líneas.
- **PL-8f:** decisión del representante, tomada con el dictamen del abogado laboral. Embargos y saldo de anticipos en el
  finiquito, con el dato `en_la_liquidacion` y cuatro claves auditadas. Se anotó al final de `diseno-planilla.md` y como
  fila pendiente de la tabla de pasos. Nada se programó.
- **Por corregir:**
  - **CU-8:** espera a **CU-7f**. CU-7f (copia de la configuración en el ciclo) aún no está programado. CU-8 se une
    después de CU-7f, rebasado sobre él, con el cierre leyendo `copia_del_ciclo`. Hay que programar CU-7f primero.
  - **PL-CT:** falta que `seguridad` revise el enmascarado del embargo en el código. El diseño lo pone como condición para
    unir.
  - **PL-EL:** eliminar la ficha todavía sirve de oráculo, en contra de §34.17 nº 3. La rama es `wf_7b3b3ab3-23c-42`.
  - **AY-5:** el estado vacío de inmuebles todavía dice «documento de propiedad». La rama es `wf_7b3b3ab3-23c-57`.
- **Bloqueados:**
  - CU-8c, CU-9, CU-10, CU-10c y CU-CT, por CU-8.
  - AY-4, AY-6 y AY-8, por AY-5.

**2026-12-16 (mañana) — el dueño pidió continuar: flujo `wf_7b3b3ab3-23c` en marcha** (script
`arrancar-tanda-2026-12-16.js`, base `6e735dbc`). Lo que hace:
- **Corrige** CU-8, PL-8c, PL-FTc, PL-12, PL-CT y AY-3, en sus worktrees de abajo.
- **AY-9:** primero el dictamen de `arquitecto-de-datos` sobre `core.estado_de_alta_de_la_cuenta`, después la corrección.
- **Sigue las cadenas:** CU-8c, CU-9, CU-10, CU-10c y CU-CT; PL-12c; AY-5, AY-4, AY-6 y AY-8.
- **Programa PL-EL** (embarazo y lactancia): primero el dictamen de `seguridad`, después el diseño de datos y por último el
  código.
- **PL-8f:** solo pide el dictamen del abogado y la decisión del representante sobre si los embargos y los saldos de
  anticipos alcanzan al finiquito.

**2026-12-16 — flujo `wf_8cc3558b-f40` terminó (135 agentes).** Resultado en `herramientas/tanda-2026-12-16.json`.
- **Aprobados y en main** (suite s41 en verde; una prueba de PL-9 dependía del orden de dos entradas de auditoría con el mismo `creado_en` y se corrigió): CU-7c, GAN-11, GAN-11c, PL-FT (con las respuestas del dueño: P-31
  borrada, PL-EL anotado como paso nuevo) y PL-8.
- **PL-8 renumerada a mano** detrás de PL-FT (`planilla/0036-0042`): `0043_descuentos_programados` generada (antigua 0036 +
  0040, mismo estado final, comparado) y `0044-0046` a mano con SQL idéntico. Conflictos de código resueltos a mano
  conservando ambos lados (`motor.ts`: periodo de prestación de PL-FT + descuentos con `dias` de PL-8; mapeador con
  `descuentoProgramadoId` dentro de `pasaTalCual`; soporte `prepararPlanilla` acepta `jornalDelPuesto` y los cambios del
  alta). Dos ajustes de tipos tras unir: `recalcularCuotasDeFiniquito` devuelve `avisosDeEmbargos: []` (el finiquito limita
  sus descuentos por su cuenta y no aplica los embargos de PL-8: **pendiente de decidir con el abogado si los embargos
  alcanzan al finiquito**) y la prueba `rotulo-de-embargos` recibe `computos`.
- **Base de desarrollo:** tenía sobrantes de una corrida vieja de la rama de PL-8 (tabla `planilla.descuentos_programados`,
  5 funciones y las columnas `afecta_base_embargable` de `conceptos` y `lineas_de_recibo`), **todo vacío (0 filas)**; se
  quitaron y `bd:migrar` aplicó 0036-0046.
- **Por corregir** (hallazgos en `herramientas/abiertos-2026-12-16.json`, sin lanzar por pedido del dueño): CU-8 (tope del
  principal en su valor neto al cosechar; fecha de la reversa al anular el inicio de producción), PL-8c, PL-FTc
  (constancia original), PL-12 (retiros abiertos en «Sueldos pagados y por pagar»), PL-CT (uno alto: doble gasto con corte
  al 31-12). Esperan: CU-8c, CU-9, CU-10, CU-10c, CU-CT, PL-12c.

**2026-12-16 — flujo de la ayuda `wf_110f9bab-dfa` terminó (53 agentes).** Resultado en `herramientas/tanda-ayuda-1.json`.
- **El dueño pidió (2026-12-15, noche): terminar lo que corre y NO lanzar flujos nuevos hasta que él revise.** Solo se
  integra lo aprobado.
- **Aprobados y en main** (suite s40 en verde; una prueba de AY-2 que guardaba «CF» por la API se ajustó a mano tras AY-7): AY-0, AY-1 (con el paso fiscal de AY-6 en el servidor), AY-2 y
  AY-7 (con AY-7b). Sin migraciones.
- **Por corregir** (hallazgos en `herramientas/abiertos-ayuda-1.json`): AY-3 (`AvisoDeRequisito`/`EstadoVacio` con
  'soporte' no muestran el contacto de soporte) y AY-9 (falta el dictamen de `arquitecto-de-datos` sobre
  `core.estado_de_alta_de_la_cuenta`). Esperan: AY-4, AY-5, AY-6 (cliente) y AY-8; después AY-7c y AY-10 en adelante.
  Ramas: AY-3 `worktree-wf_110f9bab-dfa-9`, AY-9 `worktree-wf_110f9bab-dfa-31`.

**2026-12-15 (noche) — ayuda dentro de la app y Configuración por módulo.**
- El dueño revisó la app en el navegador y dijo que le da dudas cómo usarla. Diseño `docs/modulos/diseno-ayuda.md`
  (flujo `wf_969e3e97-2cb`, revisado por representante, contador y seguridad) **aprobado por el dueño (2026-12-15)**;
  en integración `c9b4aebd`. Le dieron dudas **todas** las pantallas; el contacto de soporte lo define después.
- **Flujo `wf_110f9bab-dfa`** (guion `workflows/scripts/arrancar-ayuda-1.js`, 4 agentes a la vez): AY-0, AY-1, AY-2, AY-3,
  AY-4, AY-5, AY-6, AY-7 (con AY-7b: Configuración no envía el `motivo` de las auditadas), AY-8 y AY-9. Quedan AY-7c
  (selectores de opciones fijas, después de la agrupación) y AY-10 en adelante (un paso por módulo, todos).
- **Configuración por módulo** (flujo `wf_3db624fb-0ad`, pedido del dueño): aprobada por Opus y en main.
  Menores para AY-7c: `contabilidad.marco_por_omision` (clave de dos partes) sale con subtítulo «Marco por omision»;
  sobran 'servidor' y 'usuarios' en `GRUPOS_DE_CONFIGURACION` y 'correo' en `PREFIJOS_GENERALES`; el `<select>` de
  celular no deshabilita módulos sin coincidencias; faltan pruebas de `nombresDeModulos` y de `?modulo=`.
- Al levantar `npm run dev`, `docker compose up -d` recreó el contenedor de PostgreSQL y cortó la suite s39: hay que
  repetirla. La máquina anda corta de memoria (el OOM mató un node de pruebas).

**2026-12-15 (tarde) — flujo `wf_6a845f71-baa` terminó (92 agentes).** Resultado en `herramientas/tanda-2026-12-15b.json`.
- **Aprobados y en main** (suite s39 en verde tras repetir solos los 167 archivos cortados por el reinicio de PostgreSQL y 6 por memoria compartida): CU-7 (con CU-7e; `cultivos/0030-0037`), GAN-12c, PL-10 y
  PL-10c (`planilla/0031-0035`). Numeración ya en orden, sin renumerar.
- **Respuestas del dueño (2026-12-15)** a la pregunta escalada de PL-FT: (1) sí se registrarán embarazo y lactancia, en un
  paso aparte nuevo **PL-EL** (revisado por seguridad, permiso propio, solo tres fechas, sin diagnóstico); mientras tanto, casilla
  de confirmación al terminar. (2) Se **borra** la opción P-31 (no pagar vacaciones con menos de 150 días).
- **Flujo `wf_8cc3558b-f40`** (guion `workflows/scripts/arrancar-tanda-2026-12-15b.js`; hallazgos en
  `herramientas/abiertos-2026-12-15b.json`): corrige CU-7c, CU-8 (renta en errores sin `costos.ver`, contratos por parcela,
  reabrir con parcela ocupada), GAN-11 (indicadores fuera del período), PL-8 (topes de embargos ajustados a mano) y PL-FT (las
  respuestas del dueño, finiquito con saldos iniciales, pantallas rotas, meses de la ventana); sigue CU-8c, CU-9, CU-10, CU-10c,
  CU-CT, GAN-11c, PL-8c, PL-FTc, PL-12, PL-12c y PL-CT. PL-EL queda por diseñar.

**2026-12-15 — flujo `wf_907cba8d-845` terminó.** Resultado en `herramientas/tanda-2026-12-15.json`.
- **Aprobados y en main** (`292e0a7a`; suite s38 en verde: 23 archivos del servidor fallaron por carga y pasaron solos, 170 pruebas): CU-6e, GAN-9c, GAN-12, PL-9, PL-9c y PL-13. GAN-12 traía la
  base como commit simple (sin merge): en lo de Cultivos se tomó lo de integración. PL-13 renumerada a `planilla/0027-0030`
  (la `0027` lleva el SQL de sus antiguas 0023 y 0024 seguidas: drizzle las generaba juntas en un orden inválido).
- **Flujo `wf_6a845f71-baa`** (guion `workflows/scripts/arrancar-tanda-2026-12-15.js`; hallazgos en
  `herramientas/abiertos-2026-12-15.json`): antes de cada ronda de corrección consulta a los especialistas del módulo y al
  representante. Corrige CU-7 (dictamen del contador del punto 12), GAN-11, GAN-12c, PL-8, PL-10 (mes del ISR) y PL-FT; sigue
  CU-7c, CU-8, CU-8c, CU-9, CU-10, CU-10c, CU-CT, GAN-11c, PL-8c, PL-10c, PL-FTc, PL-12, PL-12c y PL-CT.

**2026-12-14 (noche) — flujo `wf_6544fac8-9ec` terminó (84 agentes).** Resultado en `herramientas/tanda-2026-12-14b.json`.
- **Aprobados y en main** (`e51b1b6f`; suite s37 en verde tras repetir solos los 119 archivos que cayeron por memoria compartida): CU-5dc, CU-6dc, CU-6f, GAN-9,
  GAN-AR, GAN-6d, GAN-7d, PL-3c, PL-6c. La migración de CU-6f se renumeró a mano a `cultivos/0023` (SQL idéntico).
- **Flujo `wf_907cba8d-845`** (guion `workflows/scripts/arrancar-tanda-2026-12-14c.js`; hallazgos en
  `herramientas/abiertos-2026-12-14c.json`): corrige CU-6e (contador y representante sobre P1-P6), GAN-9c, GAN-12, PL-9
  (seguridad y representante sobre los controles del retiro), PL-FT y PL-13 (contador sobre la revisión del cierre); después
  sigue CU-7 (agrónomo), CU-7c, CU-8, CU-8c, CU-9, CU-10, CU-10c, CU-CT (contador), GAN-12c, GAN-11, GAN-11c, PL-9c, PL-8,
  PL-8c, PL-10, PL-10c, PL-FTc, PL-12, PL-12c y PL-CT (contador). Si se corta, reanudar con `resumeFromRunId`.
- La base de desarrollo tenía tablas de ramas viejas en `ganaderia` (42P07 al migrar): con permiso del dueño (2026-12-15) se
  borró el esquema, su historial `drizzle.migraciones_ganaderia` y sus filas de `core.recursos_de_auditoria_permanente`, y se
  migró de nuevo. Los agentes no deben correr `bd:migrar` contra la base `arrancar` desde sus ramas.

**2026-12-14 (tarde) — tanda `wf_b99a8ebb-1f4` terminó (123 agentes).** Resultado en `herramientas/tanda-2026-12-14.json`.
- **Aprobados y en main** (`ba834d49`, suite s36 en verde; los 23 archivos que fallaron por carga pasaron solos): GAN-6c, MM-B2b, CU-5d,
  CU-6c, CU-6d, CU-6b, CU-6bc, GAN-8c, GAN-5d, INV-GA, GAN-10, GAN-10c, PL-0ac, PL-1c, PL-PUc, PL-7, PL-1b. Migraciones
  renumeradas a mano (SQL idéntico, regenerado): INV-GA → `inventarios/0028`; CU-5d → `cultivos/0018-0019`; CU-6b →
  `cultivos/0020-0021`. La segunda fila «CU-6e» (reapertura de Activos fijos) pasó a **CU-6f**.
- **Flujo `wf_6544fac8-9ec`** (guion `workflows/scripts/arrancar-tanda-2026-12-14b-wf_6544fac8-9ec.js`; hallazgos en
  `herramientas/abiertos-2026-12-14b.json`; todos traen la base `6764dad5`): corrige CU-5dc (servidor y cliente, con decisión
  contable de los bajos de CU-5d), CU-6dc (presupuesto del origen al dividir), CU-7 (tras CU-6e; cosecha de coproducto sola, con
  el agrónomo), GAN-9, PL-3c, PL-9 y PL-FT (partición PL-FTa y aguinaldo/Bono 14, con el abogado laboral); programa CU-6e (con
  diseño de datos del arquitecto), CU-6f, CU-7c, GAN-9c, GAN-12, GAN-12c, GAN-AR, GAN-6d, GAN-7d, PL-6c, PL-9c, PL-8, PL-8c,
  PL-10, PL-10c, PL-FTc y PL-13. Si se corta, reanudar con `resumeFromRunId`.
- Siguen después: GAN-11 (tras GAN-12), PL-12 (tras PL-10), PL-CT (tras PL-9 y PL-10, con el contador), PL-11 (pregunta P-11),
  CU-8..CU-10 y CU-CT.

**2026-12-14 — se retoma tras la pausa (la sesión anterior se cerró y sus flujos se detuvieron).**
- **YA EN MAIN (`e47aae21`):** MM al día 2, CU-5, CU-5c, CU-6, GAN-8 y GAN-9a. Suite s35 en verde (servidor 16310,
  cliente 4545, generador 46).
- **GAN-6c listo para unir** (`worktree-wf_511bad1e-357-1`, hasta `22043d92`): el choque con GAN-7c en la Manga se resolvió a
  mano (la Manga elige actividad y la de sanidad la fija; barra «Pesaje y reproducción»/«Aplicar sanidad» según permisos y
  `jornadas.crear`); Opus: unir. Pendiente anotado GAN-7d («En retiro» en Pendientes). Va en la tanda siguiente.
- **Flujo `wf_b99a8ebb-1f4`** (guion en `workflows/scripts/arrancar-tanda-2026-12-14-wf_b99a8ebb-1f4.js`; hallazgos abiertos en
  `herramientas/abiertos-2026-12-14.json`): corrige CU-5d, CU-6c, CU-6d (antes, contador y representante deciden el traslado de
  costo de la división), GAN-8c, GAN-9 y MM-B2b; programa CU-5dc, CU-6b, CU-6bc, CU-6dc, CU-7, CU-7c; GAN-9c, GAN-5d, GAN-12,
  GAN-12c, INV-GA, GAN-10, GAN-10c; PL-0ac, PL-1c, PL-PUc, PL-3c, PL-6c, PL-7, PL-1b, PL-9, PL-9c, PL-8, PL-8c, PL-10,
  PL-10c, PL-FT, PL-FTc. Hasta 7 agentes pesados a la vez. Si se corta, reanudar con `resumeFromRunId`.

**2026-12-09 23:05 — pausa hasta mañana. `main` en `0907e642` + docs.** Para retomar:
- **Planilla completa (PL-0a..PL-6, PL-CR) YA ESTÁ EN MAIN** (suite: servidor 15873, cliente 4447, generador 46; 6 archivos por
  memoria compartida pasan solos; S15 clasifica los lectores de Cuentas por cobrar). Siguiente: lanzar PL-1b, PL-FT y PL-FTc (§23.5). Bajos de PL-CR a anotar: escala del art. 67 sin líneas previas
  puede pagar un escalón de más; prueba de punta a punta del retiro de efectivo de CxP; fecha de envío a la DGT ≥ celebración.
- **Cultivos** `wf_cd45ee7c-7f7`: CU-5 aprobado (rama `worktree-wf_62192648-097-3`); en curso CU-5c, CU-5d, CU-6; siguen CU-5dc,
  CU-6c, CU-6d, CU-6dc, CU-7, CU-7c (guion `cu6.js`).
- **Ganadería** `wf_511bad1e-357` terminó. **Listos para unir:** GAN-6c (`worktree-wf_511bad1e-357-1`), GAN-8 (`-357-2`) y GAN-9a
  (`-357-10`). **Corregir antes:** GAN-8c (`-357-9`): con leche en botellas, las cantidades se pasan a litros y se redondean una por
  una, y las sumas del cliente no cuadran con las del servidor. GAN-9 (`-357-15`): `libro-de-ventas.buscar_autorizacion` no filtra
  el tipo de documento (se puede ligar una venta a una nota de crédito) y `cuantasExisten` no revisa el estado o el tipo del documento
  del Libro de compras. Falta GAN-9c. Detalle en `abiertos-gan8.json` del scratchpad (o en el journal del flujo).
- **Multimoneda** `wf_7f04443c-44d` terminó: **MM al día 2 aprobado, listo para unir** (rama `worktree-wf_7f04443c-44d-1`, trae
  MM-C2..C6, MM-B4). **MM-B2b + U-1..U-9** (rama `worktree-wf_7f04443c-44d-3`) queda en «corregir antes» tras dos rondas: (1) U-7
  carrera en la devolución de obra (leer lo devuelto después del candado de artículos, con prueba de concurrencia); (2) U-7 sin pantallas
  (devolución de obra y reclasificar costo de activo) ni pendiente anotado; (3) U-6 `usoDeLaObra` no debe venir preseleccionado cuando
  `inventarios.salidas.exigir_uso_de_la_obra` está encendida. Bajos: anotar en el diseño lo no programado del dictamen.
- Si la sesión se cerró, los flujos se detuvieron: reanudar con `resumeFromRunId` (guiones en el scratchpad de la sesión) o relanzar
  desde las ramas aprobadas.

**2026-12-09 21:45 — `main` en `0907e642`.** Unido INV-CT0a3: todos los casos de uso de Inventarios (unos 24) y 4 de Libro de ventas
publican dentro de la unidad de trabajo; Terceros y Empresas siguen con el bus después de confirmar (eventos de cuenta). Suite: 43 archivos
cayeron por memoria compartida del entorno y pasan solos. CU-5 vuelve a corrección (prueba falsa de bajas del libro y montos en USD) en
`wf_cd45ee7c-7f7`, que ahora incluye CU-5d y CU-5dc (renta en especie en paso propio, decisión del representante) antes de CU-7.

**2026-12-09 17:30 — `main` en `336fec74`.** Unidos además GAN-5c, GAN-6, GAN-7c, CU-3c, CU-4, CU-4c (conflictos de Inventarios
resueltos a mano: publicar dentro de la transacción y lógica de Activos fijos de main). Suite: servidor 14959, cliente 4444, generador 46
(8 archivos por memoria compartida, pasan solos). Cadenas: PL-CR corrige con PL-0b unido (`wf_51a700b9-75d`); Planilla PL-0..PL-6 aprobada,
se une con PL-CR. MM-B2b se programa sobre MM al día 2 aprobado (`wf_7f04443c-44d`). GAN-8/9a/9/9c (`wf_511bad1e-357`). CU-5 corrige y
sigue CU-5c..CU-7c (`wf_a38f5141-702`). INV-CT0a3: eventos de Inventarios dentro de la transacción (`wf_fb076a76-289`, pedido del usuario).

**2026-12-09 15:10 — `main` en `e43411a1`.** Unidos: CORE-30J (traslado del 30 de junio), Ganadería GAN-4, GAN-4c, GAN-5, GAN-7;
Cultivos CU-2, CU-2c, CU-3; base de Multimoneda puesta al día (MM-B1..B5, TC-5/8, MM-C1, AB-5/6, INV-AF, AFI-9, AFI-4c). Suite:
servidor 14829, cliente 4325, generador 46 (4 archivos con «out of shared memory», pasan solos). Cadenas: Multimoneda C2/C3/C4/C6/B4/C5
al día con main y luego MM-B2b + U-1..U-9 (`wf_7f04443c-44d`); Planilla corrige PL-6 y sigue PL-CR (`wf_447ffb86-938`); Ganadería corrige
GAN-5c y GAN-6 y sigue GAN-6c/7c (`wf_fadffb80-de6`); Cultivos CU-3c, CU-4, CU-4c, CU-5, CU-5c (`wf_62192648-097`). Planilla PL-3/4/5
aprobados sin unir (se une tras PL-CR).

**2026-12-09 09:00.** Agentes nuevos: `representante-del-usuario` (decide por el dueño; escala solo lo suyo), `abogado-laboral-guatemala`,
`experto-ganadero`, `agronomo-guatemala`. Regla del dueño: **todo depende de la configuración** (decisiones = predeterminados
configurables; cifras de ley = parámetros por vigencia). Planilla: dictamen laboral, §22.13 (PE-1..PE-8), PE-6 = PL-FT en v1 y
§23 (cambios de datos + diseño de PL-FT, dictámenes y P-29..P-40) en main. Aprobado sin unir: CORE-30J (`worktree-wf_206baae9-364-2`).
Planilla aprobada sin unir: PL-3 `-90a-33`, PL-4 `-594-3`. Cadenas: PL-5 corrige y sigue PL-6 (`wf_40f83df4-ea6`); después
**PL-CR** (correcciones §23.1 sobre la rama de PL-6) y recién entonces se une Planilla; luego PL-1b, PL-FT, PL-FTc. GAN-4 y CU-2
corrigen (`wf_22db1344-fca`); MM-B4 y luego MM-C5 (`wf_b4098681-fe9`); MM-C2 `-706-42` y MM-C6 `-64` aprobados; puesta al día de
Multimoneda con main (`wf_ddd13bc2-8ea`). Pendiente de programar tras unir Multimoneda: MM-B2b y U-1..U-9.

**`main` 2026-12-09 (`9630de42`): unido Ganadería GAN-1a, GAN-1, GAN-1e, GAN-1c, GAN-2, GAN-2e, GAN-2c y GAN-3, y Cultivos CU-0a a
CU-0d, CU-1 y CU-1c**, más el dictamen de Planilla §22.12 (P-25 a P-28) y el de Multimoneda/tarjeta/Inventarios
(`dictamen-multimoneda-2026-12-09.md`, U-1 a U-9, y aprobaciones en quetzales). Suite: servidor 14156, cliente 4187, generador 46.
La máquina se reinició a las ~04:00 (scratchpad borrado; `unir.sh` recreado). Flujos activos al 12-09 07:30:
- Ganadería y Cultivos (`wf_34823def-525`, guion `scratchpad/gc4.js`): corrige GAN-4 (`-064-15`) y CU-2 (`-064-18`), sigue GAN-4c..7c y CU-2c..4c.
- Planilla (`wf_306053fc-594`): PL-3 y PL-4 aprobados, programa PL-5. Aprobados sin unir: PL-0a `-90a-1`, 0b `-2`, 0d `-3`, 0e `-4`,
  0f `-5`, PL-1 `-21`, PL-2 `-27`, PL-PU `-28`. **Antes de unir Planilla:** paso de correcciones del contador §22.12 (art. 67 9→3
  meses y umbral estricto, fuentes, embargo 10 %, conceptos de Bancos: quitar sugeridos duplicados, grupo «Retenciones de planilla
  pagadas», faltantes en un grupo, leyenda del flujo).
- Multimoneda correcciones (`wf_20c84073-d18`): MM-C2 `-706-42` y MM-B4 `-49`, luego MM-C6 `-64` y MM-C5 `-73`.
- Multimoneda al día (`wf_ddd13bc2-8ea`): une con main MM-B1/B2/B3/B5 (`-36`,`-37`), TC-5/TC-8 (`-18`), MM-C1 (`-30`), AB-5 (`-3`),
  AB-6 (`-4`), INV-AF+AFI-9 (`-5`), AFI-4c (`-6`). MM-C3 `-59` y MM-C4 `-63` aprobados pero contienen MM-C2 sin corregir.
- Por programar cuando Multimoneda quede unido: MM-B2b (aprobaciones en quetzales) y las respuestas U-1 a U-9.

**`main` 2026-12-09 (`a18a6e5f`): unido Ventas y cobros al día** — VYC-F2 (caja exige Bancos), CXC-3d (efectivo directo ligado
a su depósito; depositarlo o anular el depósito exige la función Cartera), CXC-2c (pantalla Aplicar nota de crédito) y VCJ-10
(depósito del turno confirmado en Bancos). Antes, `e89cfe64`: cheques IC-17 e IC-19 unidos con IC-18. Suite: servidor 13689,
cliente 4088, generador 46 (dos archivos fallaron por «out of shared memory» y pasaron solos).
Flujos activos al 12-09 01:47: Multimoneda/Bancos/Inventarios (`wf_85a83d5d-706`, revisa MM-C4), Ganadería y Cultivos
(`wf_532d60d2-064`, GAN-4, CU-1c, CU-2), Planilla (`wf_92c85289-90a`, revisa PL-3). Aprobados sin unir: GAN-1a `-5e7-1`, GAN-1
`-5e7-18`, GAN-1e `-89c-4`, GAN-1c `-89c-6`, CU-0a `-89c-3`, CU-0b `-5e7-3`, CU-0c `-5e7-4`, CU-0d `-5e7-5`.

**`main` 2026-12-08 (`bd7f8df3`): unido Contabilidad CT-0a3, CT-0c, CT-0d, CT-5, CT-11, CT-12; cheques IC-12 a IC-16 e IC-18;
Inventarios VCJ-3 y REC-2.** Suite: servidor 13614, cliente 3937, generador 46, sin saltadas. Pendientes de unir: IC-17 e IC-19 (unión
con IC-18 en `wf_772d1fc2-f08`), VYC-F2+CXC-3d+CXC-2c+VCJ-10 (puesta al día en `wf_bb0ffcb2-d30`, worktree `wf_f9c949df-9aa-3`),
Ganadería GAN-1a/1/1c y Cultivos CU-0a..0d aprobados (cadena `wf_532d60d2-064` corrige GAN-2 y CU-1 y sigue).

**`main` 2026-12-08 (`9390e8d1`): unido Ventas y cobros** (cuatro carriles VYC-F, VCJ-1/1c/4/4c, VCJ-2/3b/5, CXC-1..3 con
pantallas; VYC-0B, VYC-0L y cheques de apertura anulados) con el arreglo de las 8 fallas. Suite: servidor 13201, cliente 3833,
generador 46 (un archivo falló por «out of shared memory» y pasó solo).

**2026-12-08 (en curso). Flujos activos; si se cortan, reanudar con `resumeFromRunId` en la misma sesión o desde sus ramas:**
- Arreglo de las 8 fallas de integración (`wf_dfbc813e-f7f`, worktree `wf_0048e765-96e-1`, parte del WIP 045db2c4). Al aprobarse:
  suite completa en integración, unir a main, push, limpiar `arrancar_pruebas_int`.
- Reanudados: Contabilidad y cheques (`wf_dad6eedf-569`), Multimoneda/Bancos/Inventarios (`wf_85a83d5d-706`), Ventas y cobros
  VYC-F2/CXC-3d/CXC-2c (`wf_4763107a-1ef`).
- VCJ-3 (`worktree-wf_7e2d1585-aed-1`) y REC-2 (`-aed-3`, contiene VCJ-3) **aprobados**.
- Ganadería y Cultivos, cadena nueva (`wf_f838166c-89c`): GAN-1a `-5e7-1`, CU-0c `-5e7-4`, CU-0d `-5e7-5` aprobados; revisa GAN-1
  `-5e7-18`, corrige CU-0b `-5e7-3` (WIP bf921ff9); CU-0a parte de REC-2; sigue GAN-1e/2e y GAN-2..7c, CU-1..4c.
- Planilla: dictamen del contador §22, modelo ajustado §22.10 y respuestas P-18 a P-24 en main; programando PL-0a..PL-6
  (`wf_92c85289-90a`). Pendientes del contador sin bloquear PL-0a: lista del art. 127, tipo de contrato por temporada,
  bonificación del medio asueto, trabajo en asueto.
- GP-10 = régimen pecuario y procesamiento de leche opcionales por empresa.

**Cierre del 2026-12-03 (madrugada). El usuario pidió cancelar todo y seguir mañana; retomar aquí.**
- **`main`:** sin código nuevo desde `d5603ccb`; sí docs: diseños aprobados de **Ganadería** (`diseno-ganaderia.md`, §21 y §22.12
  respuestas, §22 adenda de otras especies: fase 2 ovejas, cabras, equinos y burros primero, luego cerdos y aves), **Cultivos**
  (`diseno-cultivos.md`, §21, §22 adenda de la finca real —tabaco, milpa silo/grano, papaya, venta a coyotes, jornaleros con o sin
  IGSS— y §22.11) y **Planilla** (`diseno-planilla.md`: puestos, jornaleros, cuadrillas propias o de contratista, alta sin DPI
  hasta 30 días por persona al año, servicios por Libro de compras y CP; §21.11). CLAUDE.md: cada agente borra sus bases al terminar.
- **`integracion` (sin unir a main):** cheques de apertura anulados con prescripción (`7f8-18`), VYC-0B/VYC-0L (la única de
  cuentas bancarias ya venía con tarjetas: sin migración) y los cuatro carriles de Ventas y cobros corregidos (`724-38`, `-59`,
  `-67`, `-70`). La suite dio **8 fallas reales** (funciones sin declarar en ~100 clases de cuentas-por-cobrar, pruebas de factura
  especial sin confirmación de VYC-0L, constancias de retención de CP en null, libro y reportes del Libro de ventas). El arreglo
  (`wf_0048e765-96e`) se canceló sin terminar: **relanzarlo primero mañana**, suite completa y unir a main.
- **Flujos cancelados (ramas con trabajo; revisar veredicto de Opus en cada journal antes de unir):**
  - Contabilidad y cheques (`wf_dad6eedf-569`): CT-12 `-3`, CT-0d `-2`, IC-12 `-4`, IC-14 `-21` aprobados; CT-0a3 `-1`, CT-0c
    `-22`, CT-11 `-23`, IC-13 `-12`, IC-16 `-5` en corrección; faltan CT-5, IC-15, IC-17, IC-18, IC-19.
  - Multimoneda, tarjeta, Bancos e Inventarios (`wf_85a83d5d-706`): MM-B1 `-1`/`-20`, TC-5 `-2`, INV-AF+AFI-9 `-5`, AFI-4c `-6`
    aprobados o casi; AB-5 `-3`, AB-6 `-4`, TC-8 `-18`, MM-C1 `-30` en corrección; faltan MM-B2..B5 y MM-C2..C6.
  - Ganadería y Cultivos (`wf_535ed3f2-5e7`): GAN-1a `-1`, GAN-1 `-18`, CU-0b `-3`, CU-0c `-4`, CU-0d `-5`. **CU-0a estaba bloqueado**
    porque faltaban VCJ-3 y REC-2 de Inventarios.
  - VCJ-3 (`wf_7e2d1585-aed-1`) aprobado por Opus; REC-2 sin empezar. Después: CU-0a y la cadena de Cultivos con la adenda §22.
  - Ventas y cobros (`wf_4763107a-1ef`): VYC-F2 (caja exige Bancos) `-1` y CXC-3d (efectivo directo ligado al depósito) `-2` en
    corrección; CXC-2c (pantalla Aplicar nota de crédito) sin empezar.
  - Ganadería tiene que sumar GAN-1e y GAN-2e (adenda de especies §22) porque GAN-1 se programó antes de la adenda.
- **Decisiones del usuario de hoy:** caja exige Bancos (fiar y cobrar sin Bancos sí); efectivo directo se liga a su depósito;
  pantalla para aplicar notas de crédito; segunda persona: contraseña puesta por otro no autoriza hasta cambiarla; apagar caja o
  existencias exige ver todas las cajas; segundo conteo del día anula el anterior; prescripción con plazos y «Prescrito».
- **PostgreSQL:** se cayó por /dev/shm de 64 MB (el contenedor nunca se recreó); se recreó con `shm_size: 1gb` (ya activo). Se
  borraron ~990 bases de prueba sin uso.

**Cierre del 2026-11-30 (noche). El usuario pidió terminar por hoy; retomar aquí.**
- **`main` (`d5603ccb`, con push y migraciones):** Contabilidad CT-7 y CT-7c (cierre mensual), CT-8 y CT-8c (reportes), CT-9 y CT-9c
  (estados financieros y marco por ejercicio, con el dictamen del contador sobre la NIIF 2015/2025 y los resultados de la apertura),
  CT-10 y CT-10c (impresión de libros con folios); VCJ-0b y VCJ-0c (Inventarios sin Libro de compras); AB-4 (aprobaciones en CP y Caja
  chica: quien autorizó no paga); avisos de Parcelas de la QA; pruebas de QA de Bancos, CP, Parcelas y Libro de ventas. Suite:
  servidor 12279, cliente 3603, generador 46. Las pruebas de impresión y del Mayor por período fijan el reloj en enero de 2027
  (cierran hasta el 13 de 2026). Avance: unos **194 de 287 pasos (68 %)**.
- **Ventas y cobros (`wf_62f86a4e-724`), sin unir:** todos los pasos del flujo terminaron; 7 con veredicto «unir» limpio y 7 con
  hallazgos medios o altos abiertos (VYC-F, VCJ-1, VCJ-4c, VCJ-5c, CXC-3, CXC-3c). Ramas, hallazgos y pendientes en
  `docs/modulos/pendientes-ventas-y-cobros-2026-11-30.md`. **Mañana:** lanzar las correcciones (Sonnet) con revisión de Opus, unir la
  última rama de cada carril a integración, suite completa y `main`.
- **Pregunta para el usuario (VYC-F):** a los usuarios que nunca cambiaron la contraseña que les puso el administrador, ¿se les
  deja autorizar como «segunda persona»? (recomendado: no, hasta que la cambien ellos mismos). También confirmar
  `requiere_ver_todas_las_cajas` para apagar caja o existencias, y qué pasa con un segundo conteo periódico el mismo día.
- **Cheques de apertura anulados (CP):** rama `worktree-wf_96181711-7f8-18` con los textos cotejados por el contador; falta que el
  usuario confirme P-C (mostrar los plazos de prescripción de 5 y 2 años) y P-D (ofrecer «Prescrito») antes de unir.
- **Hallazgos bajos sin corregir:** CT-10 repite a mano el máximo de 120 caracteres por celda del PDF (`texto-en-filas.ts`);
  Parcelas no avisa el uso de una madre con `hasta` futuro ni la superficie de nietas sin medición intermedia; AB-4 pide concepto
  al ligar una nota de débito automático ya existente.

**Unido a `main` el 2026-11-30 (madrugada), dos bloques, suite verde (servidor 11360, cliente 3390, generador 46):** Inventarios
INV-6c a INV-14 con INV-13/13c y la QA corregida; Parcelas PA-2 a PA-5 con pantallas; Activos fijos AF-10, AFI-7, AF-10c, AF-9c; Libro de
ventas LV-3 a LV-6 con pantallas; Multimoneda MM-D1 y MM-D2; Contabilidad CT-3, CT-3c, CT-4, CT-6 y CT-6c. Las disputas del Libro de
compras publican ahora sus eventos dentro de la transacción (regla del publicador de Contabilidad). Avance: 163 de 289 pasos (56 %).
- **En curso:** `arrancar-cuatro-cadenas-nuevas` (`wf_b6892d5f-3aa`), `arrancar-contabilidad-inventarios-qa` (`wf_229f5f67-bc3`: CT-7 a
  CT-10 con pantallas y respuestas P-1 a P-7 —P-3 b, el resto recomendadas—, VCJ-0b y VCJ-0c, QA de Bancos y CP y de Parcelas y Libro de
  ventas) y `arrancar-libro-de-ventas-cierre` (`wf_d9cfe5e6-e22`: LV-5r con VC-P25 = c y VC-P24 = No, VYC-0 y LV-C).

**Unido a `main` el 2026-11-29 (noche), suite verde (servidor 9934, cliente 2815, generador 46):** bandeja de la carga inicial de
Cuentas por pagar (AP-4a, 4b, 4, 5 y 6), Caja chica CC-12 (disputa en Libro de compras), CC-13 y CC-13c, aprobaciones de Bancos AB-1, 2, 3 y
5, AFI-6 y AFI-6c, etiquetas QR AF-11c (dependencia `uqr`), MM-6, VYC-P, NUM-0 y VYC-S0, y los diseños de numeración de control,
certificaciones FEL, importación de ventas (§25 de Ventas y cobros) y formatos de cheque en capas (§13 de impresión de cheques). Avance:
118 de 289 pasos (41 %).
- **En curso:** `arrancar-consolidar-y-corregir` (`wf_65bf7fd4-fa2`: Inventarios, Parcelas, reportes y bajas de Activos fijos, Libro de
  ventas, Contabilidad y MM-D1/D2, cada cadena junta en una rama y corregida) y `arrancar-cuatro-cadenas-nuevas` (`wf_b6892d5f-3aa`: VYC-E1 a
  E3, TC-1 a TC-4 con TC-6 y TC-7, MM-L1 a L3, AF-12 con AFI-8 y AF-12c).
- **PostgreSQL de desarrollo:** `max_parallel_workers_per_gather = 0` (ALTER SYSTEM) porque `/dev/shm` era de 64 MB y se llenó con las
  pruebas en paralelo; el compose ya pide `shm_size: 1gb`, que se aplica al recrear el contenedor (entonces se puede volver a 2).

**Retomado el 2026-11-29.** Se borraron 1,401 bases de prueba sobrantes (26 GB → 0.26 GB; quedan `arrancar`, `arrancar_pruebas` y las
`arrancar_pruebas_int_*`). La red de Docker de desarrollo usa la subred fija `172.31.250.0/24`. Workflows en curso (run id para reanudar en la
misma sesión):
- `arrancar-reanudar-pausa-24` (`wf_3453e463-0b9`): termina los cinco worktrees con cambios sin commit, revisa con Opus lo corregido y sigue
  las cadenas: Inventarios (punta INV-9 a 14, INV-10c, INV-12c, luego INV-13 y 13c y la QA), Parcelas (PA-3 a 5, PA-3c, PA-5c), AB-3, AF-10,
  AF-9c, AFI-6 → AFI-6c, LV-3 → LV-3c y LV-4 a LV-6, CT-3 → CT-4 y CT-3c → CT-6, CC-13 → CC-13c.
- `arrancar-resoluciones-de-numeracion` (`wf_0ae1aadc-f0b`): diseño §25 de numeración de control sin FEL (sin rango ni vigencia, aclaración
  del usuario) y serie FEL visible solo al certificar; contador, arquitecto y seguridad.
- `arrancar-frentes-libres` (`wf_10ed42a1-a3c`): Multimoneda MM-6 y MM-D1 → MM-D2; §24.10 de Ventas y cobros con los dos dictámenes.
- `arrancar-cp-bandeja-de-apertura` (`wf_89a32924-2cc`): AP-4a → AP-4b → AP-4 con AP-5 y AP-6. Respuestas del usuario del 2026-11-29 a §19 del
  diseño de aprobaciones: P-1 b, P-2 b, P-3 b con `pago_a_proveedor`, P-4 b, P-5 b.

**Pausa del 2026-11-25 (madrugada), a pedido del usuario.** Se detuvieron los tres workflows. **Nada de lo siguiente está en `main`**; cada paso
vive en su rama. Al retomar: revisar con Opus lo «corregido después de la última revisión», terminar lo detenido, y unir por cadena en
`integracion` (cada rama de una cadena contiene la anterior; las pantallas salen de la rama de su paso). Ojo: estos worktrees quedaron con
cambios **sin commit** de agentes detenidos a media corrección: `wf_002a1ede-0ec-41` (INV-12c), `wf_e5ea3971-420-61` (PA-5c),
`wf_c690a7c8-0ab-1` (LV-3), `wf_c690a7c8-0ab-21` y `wf_c690a7c8-0ab-27`: revisarlos antes de seguir (completar o descartar).

Ya en `main` el 2026-11-24: las cuatro cadenas retenidas, AF-9b y la pantalla de NIT (suite: servidor 9584, cliente 2692, generador 46).
Dictámenes de diseño de Ventas y cobros guardados: `dictamen-ventas-y-cobros-liquidaciones-2026-11-24.md` (contador) y
`revision-seguridad-preparar-empresa-2026-11-24.md` (seguridad); falta llevar sus correcciones al diseño §24.

**Inventarios** (run `wf_002a1ede-0ec`):

- INV-6c: revisado, listo para unir; rama `worktree-wf_002a1ede-0ec-1`
- INV-7c: revisado, listo para unir; rama `worktree-wf_002a1ede-0ec-2`
- INV-8c: revisado, listo para unir; rama `worktree-wf_002a1ede-0ec-3`
- INV-9: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_002a1ede-0ec-4`
- INV-9c: revisado, listo para unir; rama `worktree-wf_002a1ede-0ec-18`
- INV-10: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_002a1ede-0ec-19`
- INV-10c: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_002a1ede-0ec-27`
- INV-11: revisado, listo para unir; rama `worktree-wf_002a1ede-0ec-28`
- INV-11c: revisado, listo para unir; rama `worktree-wf_002a1ede-0ec-32`
- INV-12: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_002a1ede-0ec-33`
- INV-12c: detenido en «corregir1»; rama `worktree-wf_002a1ede-0ec-41`
- INV-14: detenido en «corregir1»; rama `worktree-wf_002a1ede-0ec-42`

**Parcelas, aprobaciones de Bancos y reportes de Activos fijos** (run `wf_e5ea3971-420`):

- disparador: terminado (documento, sin revisión); rama `—`
- liquidaciones: terminado (documento, sin revisión); rama `—`
- PA-2: revisado, listo para unir; rama `worktree-wf_e5ea3971-420-3`
- AB-1: revisado, listo para unir; rama `worktree-wf_e5ea3971-420-4`
- AF-10 con AFI-7: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_e5ea3971-420-5`
- PA-2c: revisado, listo para unir; rama `worktree-wf_e5ea3971-420-10`
- PA-3: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_e5ea3971-420-11`
- AB-2: revisado, listo para unir; rama `worktree-wf_e5ea3971-420-14`
- AF-10c con AFI-7c: revisado, listo para unir; rama `worktree-wf_e5ea3971-420-17`
- AB-3: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_e5ea3971-420-27`
- PA-3c: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_e5ea3971-420-29`
- PA-4: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_e5ea3971-420-30`
- PA-4c: revisado, listo para unir; rama `worktree-wf_e5ea3971-420-42`
- PA-AR: revisado, listo para unir; rama `worktree-wf_e5ea3971-420-43`
- AB-5: revisado, listo para unir; rama `worktree-wf_e5ea3971-420-46`
- PA-ARc: revisado, listo para unir; rama `worktree-wf_e5ea3971-420-54`
- PA-5: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_e5ea3971-420-55`
- PA-5c: detenido en «corregir1»; rama `worktree-wf_e5ea3971-420-61`

**Libro de ventas, Contabilidad, bajas de Activos fijos y Caja chica** (run `wf_c690a7c8-0ab`):

- LV-3: detenido en «corregir2»; rama `worktree-wf_c690a7c8-0ab-1`
- CT-3: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_c690a7c8-0ab-2`
- disputa: terminado (documento, sin revisión); rama `worktree-wf_c690a7c8-0ab-3`
- AF-9c: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_c690a7c8-0ab-4`
- AFI-6: corregido después de la última revisión; falta revisarlo; rama `worktree-wf_c690a7c8-0ab-5`
- CC-12 disputa: revisado, listo para unir; rama `worktree-wf_c690a7c8-0ab-6`
- CC-13: detenido en «programar»; rama `—`
- CT-3c: detenido en «programar»; rama `—`
- CT-4: detenido en «corregir1»; rama `worktree-wf_c690a7c8-0ab-28`
- AFI-6c: detenido en «programar»; rama `—`


- **No se lanzaron** por chocar con lo que corre o esperar al usuario: Multimoneda MM-B/L/C (migraciones de Bancos, Libro y CP), tarjeta TC-1 a
  TC-9 (Bancos, después de AB), AP-4a a AP-6 (esperan P-1 a P-5 de §19 del diseño de aprobaciones), CT-3 en adelante (tras `ct`), LV-3 (tras
  `lv`), VCJ-0b (migración de Inventarios, tras la cadena INV) y AFI-6, AF-9c y AF-12 (tras AF-9b).

**Cierre del 2026-11-23 (noche).** En `main`, con suite completa en verde: CL-7 corregida; INV-6, 7 y 8; INV-2c, 4c y 5c; AFI-3, resto de
AFI-4, AF-9 y AFI-5; AF-7c y AF-8c; VC-0b y VC-0a cliente; AP-1, 2 y 3; PA-0b, PA-1 y PA-1c; VCJ-0a y VCJ-0d (falta su pantalla: pedir
el motivo al quitar o cambiar el NIT).

**Retenidas en su rama, sin unir** (detalle, decisiones y lo no corregido en `docs/modulos/pendientes-tanda-9.md`):

| Cadena | Pasos | Rama | Falta |
|---|---|---|---|
| `cc` | CC-11 | `worktree-wf_3c37cfe1-206-43` | 1 alto y 2 medios; 3 decisiones del usuario |
| `vcc` | VC-0c1, VC-0c2, VC-0c (Libro 0040) | `worktree-wf_3c37cfe1-206-54` | 1 medio; 1 decisión |
| `lv` | VC-0d, LV-1, LV-2, LV-1c, LV-2c | `worktree-wf_3c37cfe1-206-111` | 3 medios; 1 decisión |
| `ct` | CT-0e, 0f, 1, 2, 1c, 2c | `worktree-wf_3c37cfe1-206-100` | 2 medios; 1 decisión |

Activos fijos ya está en `main`, pero tiene **2 decisiones del usuario** sobre la venta de un bien de control (hoy se rechaza).

**Al retomar:** preguntar las decisiones de `pendientes-tanda-9.md`; corregir las cuatro cadenas con revisión de Opus; unirlas en
`integracion` trayendo `main` antes (revisar journals, `bd:generar` y la suite de los tres paquetes). Inventarios **no** depende de ellas:
se puede lanzar ya INV-6c a INV-14.

**Avisos del 2026-11-23:**
- El puente huérfano de Docker que tapaba el puerto 5433 ya lo borró el usuario. Si vuelve el `ECONNRESET`, revisar `ip route` por dos
  rutas a `172.19.0.0/16`.
- `npm run probar` se detiene si falla el servidor: entonces cliente y generador **no corrieron**.
- Las pruebas que siembran con `current_date` (UTC) pueden fallar después de las 18:00 de Guatemala; usar `HOY`.

**Ventas/Caja (aprobado el 2026-11-23, `docs/modulos/diseno-ventas-y-caja.md`):** no hay módulo Caseta. Ventas/Caja usa **formas de venta**:
con FEL es formal; sin FEL es de control e informal; una empresa puede tener ambas. Lleva recibos de pago, crédito, turnos, recetas y
producción (módulo `produccion`). VJ-P1 a VJ-P17 aceptadas con la opción recomendada. **Workflow `arrancar-ventas-caja-1`:** VCJ-0a →
VCJ-0d, desde `base-vcj`. VCJ-0a ya está en `main`; VCJ-0d, hecho y probado, se une después de VC-0b (Bancos 0039).
**Decisión 2026-11-23:** Ventas/Caja y Cuentas por cobrar son **un solo módulo, «Ventas y cobros»** (clave `cuentas-por-cobrar`), con
Inventarios opcional. Diseño en `diseno-ventas-y-caja.md` §24 (pasos en §24.5, revisión en §24.8, respuestas VU-P en §24.9). VCJ-1 ya
no espera a INV-8; solo la descarga (VCJ-3 y VCJ-4i) sigue detrás de VCJ-0b. Prioridad del usuario: **sacar Inventarios**.

**Siguientes pasos al retomar** (prioridad del usuario: **sacar Inventarios**):
1. Decisiones y correcciones de las cuatro cadenas retenidas (arriba), en paralelo con Inventarios.
2. **Inventarios:** INV-6c, INV-7c e INV-8c; INV-9 a INV-12 con sus pantallas (en orden cuando toquen las mismas tablas); INV-13, INV-14,
   INV-AF, AFI-9 e INV-QA. P-1, P-3 e INV-A16 ya están respondidas (a). INV-P14 sigue en la recomendación c, antes de INV-13.
3. **Ventas y cobros** (§24.5 del diseño): VCJ-0b tras INV-8. Antes de programar: el contador valida la tabla de liquidaciones ampliada
   (§24.8-B), seguridad revisa el disparador `preparar_empresa` sobre `core.empresas`, y se coteja el Criterio SAT 1-2023 antes de CXC-3.
4. **Después:** AF-9c y siguientes, LV-3 en adelante, CT-0a2, CT-0a3 y CT-3, AP-4 y AB-1 a AB-6, TC-1, PA-2, MM-B/L/C, MM-3d e IC-11.

**Pendientes anotados:**
- **CC-4:** un comprobante con una reposición anulada ya no se puede devolver a la bandeja ni eliminar en el libro; da error
  propio. Revisar si conviene permitirlo conservando el historial.
- **AF-3:** `descartes_de_lineas` se borra en cascada con su línea, a diferencia de §5.5 del diseño.
- **Impresión de cheques:** que CP devuelva `chequeId` en el pago y el retiro.
- **Del usuario, fuera de la app:** frase FEL 9-22 con la SAT; probar el visor de PDF en Firefox y Safari.

Si la sesión se corta, busque la rama `worktree-agent-*` más reciente con commits fuera de `main` para cada paso.

### Cuentas por pagar (≈ 85 %)

| Parte | Diseño (en `docs/modulos/`) | Hecho | Falta |
|---|---|---|---|
| U8 saldos iniciales | `diseno-u8-…` | todo, con QA | — |
| CP2 notas de crédito | `diseno-cp2-…` | todo, con QA | — |
| CP3 contraseñas | `diseno-cp3-…` | todo, con QA | — |
| U8-l facturas del sistema anterior | `diseno-u8l-…` | todo, con QA y correcciones | — |
| CP4 pagos | `diseno-cp4-pagos.md` + adenda `diseno-cp4-pagos-en-efectivo.md` | servidor: B1, B2a, B2b, EB, V1, 1 a 8, E1 a E3; cliente de Bancos B3a | CP4-9 a CP4-11 (**pantallas de pagos**), CP4-E4 y E5 (recibos y pantallas de efectivo), CP4-B3b (Bancos, conciliación), CP4-12 (QA) |
| CP5 reportes | `diseno-cp5-reportes.md` | CP5-1 a CP5-4, CP5-6 a CP5-8, CP5-10 | CP5-5 (efectivo y transitoria, servidor), CP5-9 (pantallas de pagos y control), CP5-11 (QA) |

Pendientes menores anotados: enlaces de R1/R2 al estado de cuenta (CP5-8); el origen de un movimiento de Bancos como
enlace al pago (llega con CP4-10; la ficha del pago ya existe en el servidor con CP4-8); unificar `EncabezadoDeImpresion` y `TotalesDelReporte` (copias en `core` y en
Cuentas por pagar, CP5-10); que el servidor devuelva el aviso de fecha de inicio (EM-1).

### Bancos

- **H2: terminado** (pasos 1 a 7). QA en `informe-qa-h2-2026-11-18.md`: sin errores que bloqueen, 8 observaciones
  menores (monto negativo en «Difiere en», formato del mensaje de diferencia, texto para `.pdf` que no es PDF, tuteo en
  `demasiadas_subidas`, cuadro cortado a 380 px, alineación de «Ver»; y dos de peso: impresión en modo oscuro y huella
  inestable). Falta probar a mano el visor en Firefox y Safari reales y con un PDF real de banco.
- **Bancos, segunda parte:** diseño aprobado (`diseno-bancos-segunda-parte.md`, dictamen
  `dictamen-bancos-segunda-parte-2026-11-16.md`). **BS-1 hecho** (datos, migración `0034`, con un puente en
  `RepositorioMovimientosDrizzle.agregar` que crea la cabecera `saldo_global` hasta que BS-2 lo reemplace); siguen BS-2 a BS-9, BS-R1,
  BS-R2 y EM-2 (orden en §14). Diseños cortos pendientes: CP-AP (cheque de apertura anulado; incluye N-2, ligar el
  posfechado de apertura a su factura, con el contador), aprobaciones, impresión de cheques.

### Siguiente (cuando el usuario diga)

1. CP4-9 a CP4-11, pantallas de pagos (el servidor ya está completo para la lista, la ficha y el comprobante).
2. BS-2 (casos de uso de saldos iniciales por partidas; quita el puente de BS-1).
3. CP4-E4 y E5, CP5-5 y CP5-9; luego QA CP4-12 y CP5-11.

### Esperan al usuario

- Frase FEL 9-22 (ver «Pendiente del usuario»).
- Probar a mano el visor de PDF de H2 en Firefox y Safari reales (también en el celular).
- Respuestas de los diseños nuevos (Multimoneda, Caja chica, aviso por correo, plazo de crédito, EM-2, impresión de cheques)
  cuando lleguen.
- Decididos el 2026-11-18 (ver bitácora de `PLAN.md`): Caddy, `nombreOriginal`, huella, impresión en claro, bandeja de DTE
  (errores 4, 5 y 6 de la QA del 2026-11-08) y `git push` (lo hace el coordinador).

### Avisos técnicos

- **Dependencias y worktrees:** los worktrees están dentro del repositorio y Node resuelve los paquetes que les falten desde
  el `node_modules` del checkout principal (el de integración incluso lo enlaza), así que las pruebas **no detectan** un
  `package-lock.json` roto. Toda rama que cambie `package.json` o el lock se prueba también en un **clon limpio fuera del
  repositorio** con `npm ci`, `npm ci --omit=dev -w servidor` (como el Dockerfile) y el servidor arrancado.

- **Migraciones y fechas (todos los módulos):** el migrador de Drizzle solo aplica las migraciones con `when` mayor que el de
  la última aplicada y no compara hashes. Al unir dos ramas que agregan migraciones al mismo módulo, la de fecha anterior se
  saltaría sin aviso (también en producción). El coordinador revisa el `when` de cada migración unida y lo corrige antes de
  pasar a `main`.

- qpdf 12.4.2 está en `~/.local/opt/qpdf/bin/qpdf` y el `.env` de la raíz lo indica en `RUTA_QPDF`; los worktrees no
  tienen `.env` (git lo ignora), así que buscan `/usr/bin/qpdf`. Arreglo: `sudo ln -sf ~/.local/opt/qpdf/bin/qpdf
  /usr/bin/qpdf` (lo corre el usuario) o copiar el `.env` al worktree.

- Si `localhost:5433` da `ECONNRESET`: puentes de Docker huérfanos (`sudo ip link delete br-…` o `wsl --shutdown`).
- La prueba de rendimiento de Cuentas por pagar necesita `analyze` de todas las tablas que siembra.
- Hay muchos worktrees viejos en `.claude/worktrees/` ya unidos a `main`; se pueden borrar los que no tengan cambios ni
  commits fuera de `main`.

## Hecho (en `main`)

- Bancos B6 y B7, selector con buscador, superacceso, configuración solo del
  superacceso y L0 Mediator (detalle en `docs/modulos/bancos.md` y
  `docs/ARQUITECTURA.md` §4.8).
- **H1a** (`4935dce`): la auditoría nunca se depura antes de 60 meses (piso en
  `core.depurar_auditoria`); `core.auditoria.meses_de_conservacion` en 60
  (`min 60`, `max 240`); la llave de la auditoría a la cuenta pasó de `cascade` a
  `restrict`. **Efecto:** hoy no se puede borrar una cuenta con auditoría hasta que
  exista el proceso de baja de un cliente, que borrará la auditoría explícitamente.
- **H1b** (`8216c36`): corregir una nota o el saldo inicial de Bancos deja rastro
  (`corregir`, con el estado anterior).
- **H1c** (`943d9fc`): respaldo mensual conservado 60 meses (`MESES_RETENCION_MENSUAL`)
  y guía para copiarlo fuera del servidor en `docs/PLAN.md`.
- **A1** (`1cb46c3`, `1c8299c`): importar Excel valida el zip antes de exceljs (tope
  50 MB descomprimido, 5 MB por archivo, sin macros) y limita a 10 solicitudes por
  minuto por usuario (5 importaciones con su ensayo).
- **H4** (`edd157d`): número de cuenta único por empresa, banco y número normalizado.
- **H9a/H9b** (`fbe62d9`, `6356d78`, solo servidor): `core.correlativos` sin huecos
  por rollback, reinicio anual configurable por empresa
  (`core.correlativos.reinicio_anual`, apagado); número en notas, inversos y
  transferencias; datos existentes numerados; `GET /api/bancos/correlativos` con los
  huecos explicados por la auditoría. **Cuidado:** el journal de migraciones de
  bancos tiene `when` hasta 1790700200000 (2026-09-29 16:43 UTC); una migración nueva
  de bancos debe llevar un `when` mayor o el migrador la salta.
- **H9 cliente** (`0426398`): número en Notas, Transferencias y Movimientos; reporte
  de Correlativos (imprimir y exportar).
- **H3a** (`38ac358`, `77c478b`): catálogo `bancos.conceptos` editable, semilla con 5
  de sistema y 11 sugeridos, Excel, pantalla en Administración de Bancos.
- **H6a** (`a7f217d`, `6b1deb1`): reporte de cheques caducos (7 meses configurable).
- **Fecha de hoy en la hora de Guatemala** (`c8f2a59`): puerto `Reloj` con
  `core.regional.zona_horaria`.
- **H3b** (`9abdbdb`, `f04b9c7`): concepto obligatorio en notas y cheques, migración
  determinista (lo demás a «Sin clasificar»), inversos heredan, reclasificar en lote
  con auditoría, bandeja `/bancos/sin-clasificar`. Pendiente por P1, P6 y P8:
  `cheque_caduco`, columnas de origen, `causa_de_anulacion` y conceptos nuevos.
- **H3c** (`92a08f0`, `0431b0c`): reportes Flujo de efectivo (método directo, control
  de cuadre) y Movimientos por concepto.
- **H5a** (`7f24d18`, `14de3ca`): esquema propio `empresas` (el migrador aplica los
  esenciales antes que los demás); `empresas.datos_fiscales` y
  `empresas.cargas_iniciales` con cerrar y reabrir (motivo y auditoría), órdenes del
  mediador `empresas.obtener_carga_inicial` y `empresas.obtener_datos_de_empresa`, y
  secciones en el formulario de Empresas. **Revisar:** el agente creó la bandera
  `soloAccesoTotal` para `reabrir` (eliminada después, ver «Permisos por acción»).
- Pruebas: servidor 851, cliente 231, generador 46.
- Investigaciones cerradas:
  - `docs/modulos/seguridad-de-archivos.md` (agente de seguridad).
  - `docs/modulos/validacion-h7-h11-retenciones.md` (contador).
  - `docs/modulos/concepto-de-notas-y-cheques.md` (contador, para H3b).
  - HEIC de iPhone con sharp (`c091a8d`, al final de `seguridad-de-archivos.md`): los
    binarios de sharp **no** decodifican HEVC; se recomienda aceptar solo JPEG, PNG y
    WebP y que iOS entregue JPEG (sin `image/heic` en `accept`). Falta que el usuario
    lo confirme.
  - Mínimo de la retención del 5 % (`e97c5e4`, al final de
    `validacion-h7-h11-retenciones.md`): solo facturas **mayores a Q2,500.00** (art. 49
    del AG 5-2013). Falta leer el texto oficial del Minfin para descartar reformas.
- **Planes corregidos** (`a540ca9`): Libro de compras, Cuentas por pagar y la «Revisión
  contable» de `docs/HOJA-DE-RUTA.md`, con la validación del contador y las respuestas
  del 2026-09-29 (punto 7 de «Siguiente», salvo programar).

## En curso (2026-09-29)

- **Ajustes de conceptos, servidor** (punto 3): **hecho** (`a49021e`): origen en
  movimientos (P6), `causa_de_anulacion` del cheque y sin `cheque_caduco` (P1), 8
  sugeridos nuevos y «Cheque rechazado» en «Cobros a clientes» (P8, P5), «Pago a
  proveedores» solo sin Cuentas por pagar (P3). Migraciones `0021` y `0022` de bancos.
  Pruebas del servidor: 883. **P7** (sugerencias en «Sin clasificar») queda sin hacer:
  falta definir cómo normalizar el beneficiario (propuesta: último concepto activo y
  compatible del mismo beneficiario, sin mayúsculas ni acentos).
- **Ajustes de conceptos, cliente**: **hecho**: causa de anulación en cheques, origen
  en notas y en el reporte de movimientos, «Pago a proveedores» en el cheque manual solo
  sin Cuentas por pagar (con `sesion.moduloActivo`). Pruebas del cliente: 238. El Excel y
  la impresión del reporte aún no llevan el origen.
- **Diseño de H5b/H5c** (punto 2): **hecho** en `docs/modulos/diseno-accesos-por-modulo.md`
  (11 pasos). `core.accesos_datos` está vacía y nada la usa: se elimina sin migrar datos.
- **H5b pasos 1 y 2**: **hechos**. `core/base-datos/alcance.ts` (`AlcanceDeRegistros` y
  las políticas que arma el core con la tabla de accesos de cada módulo), disparador
  `core.asignar_registro_al_creador`, se quitó `core.accesos_datos` (migraciones `0013` y
  `0014` de core), acciones `asignar` y `quitar` en la auditoría, y excepción de ESLint:
  de `empresas` solo se importan `*.tablas.js` y solo desde `infraestructura/`. Pruebas
  del servidor: 896. **Paso 3 hecho** (tipos de localidad, servidor, con el generador): catálogo
  `empresas.tipos_de_localidad` con Excel, eliminar con auditoría, semilla al crear la
  empresa o al abrir el catálogo vacío; migraciones `0003` y `0004` de empresas. Pruebas
  del servidor: 916. El cliente quedó generado sin ajustar (paso 4: botón eliminar y
  nombre a 60). Siguen los pasos 4 a 11 del diseño (tipos de localidad, localidades,
  ventana de accesos y departamentos); los pasos 5, 7 y 8 esperan respuestas del
  usuario.

- **Permisos por acción** (PLAN §3.5): hecho el 2026-09-29. `gestionar` quedó separado en
  `crear`, `editar` y `eliminar` en todos los módulos, el generador y el cliente, con una
  migración por módulo para los roles; `soloAccesoTotal` se eliminó.

- **Llaves entre esquemas** (PLAN §3.2): hecho el 2026-09-29. Excepción de ESLint
  generalizada a los `*.tablas.js` de cualquier módulo (solo desde `infraestructura/`) y
  prueba `core/base-datos/llaves-entre-esquemas.prueba.ts`.

- **Permisos por acción y llaves entre esquemas**: **hecho** (`9f830c2`). Pruebas:
  servidor 918, cliente 240, generador 46.

### Respuestas del usuario (2026-09-29, tarde)

- **HEIC:** llegan como JPEG (sin HEIC en el servidor ni en `accept`).
- **P7:** sugerir con un cálculo estadístico mejor que «el último concepto» (frecuencia
  por beneficiario, ponderada…): **lo diseña el arquitecto** con alternativas.
- **Asignar localidades:** la ventana de asignación muestra todas las localidades solo
  ahí, sin dar acceso a ellas; quien asigna puede asignarse a sí mismo.
- **Permisos directos a usuarios:** además de los del rol, se pueden asignar permisos
  a un usuario; **solo suman**. Un permiso vale para **toda la cuenta** (lo que el
  usuario puede hacer); **qué datos ve** lo decide aparte el acceso a cada empresa y
  el alcance por registro (p. ej. puede abrir la ventana de cheques, pero solo anula
  cheques de las empresas y cuentas bancarias a las que tiene acceso). El rol ya no se
  asigna por empresa (`empresa_usuarios.rol_id` se eliminó en `core 0018`).

- **Permisos directos a usuarios:** P1–P4 y L1 **hechos** (diseño en
  `docs/modulos/diseno-permisos-por-usuario.md`): varios roles por usuario en la
  cuenta más permisos directos (solo suman), la empresa solo decide dónde entra,
  permiso `usuarios.asignar-permisos`, auditoría, ventana de usuarios con empresas y
  roles, y página «Permisos de <usuario>» con el origen de cada permiso. Pruebas:
  servidor 948, cliente 252, generador 46. Sin probar en el navegador. Faltan
  los pasos 5 a 11 de H5b (localidades con `permisoAsignar` y la ventana).
- **No hay nada en producción** (dicho por el usuario el 2026-09-29): las migraciones
  de datos no necesitan cuidar casos reales, solo no romper la base de desarrollo.

Forma de trabajo: cada avance va en commit a la rama; a `main` solo entra lo terminado
y probado (pruebas del servidor, ESLint y `tsc` en verde).

## Cierre de la sesión (2026-09-29, noche)

Todo lo terminado y probado está en `main`: servidor 1108, cliente 275 y generador 46
pruebas, sin errores de ESLint ni de tipos.

- **P7 servidor hecho** (`8a81b6d`): sugerencias de concepto por votos ponderados
  (diseño en `docs/modulos/diseno-sugerencias-de-concepto.md`), aceptar en lote,
  sugerir al capturar y reclasificar cheques (`bancos.cheques.reclasificar`).
- **QA en el navegador hecho** (`8d35f98`): informe en
  `docs/modulos/informe-qa-2026-09-29.md`; los dos errores altos de la ventana de
  accesos quedaron corregidos.
- **Retomados y terminados** (a pedido del usuario): **arreglo de la conciliación** (la
  primera conciliación de una cuenta ya no cuenta dos veces el saldo inicial: el saldo
  inicial del banco es 0 y el «Saldo inicial» es un documento más que se marca) y monto
  que no cabe en `numeric(14,2)` responde 400; **pantallas de P7** (bandeja con %, «por
  qué», «Usar» y aceptar en lote con casilla; sugerencia al capturar notas y cheques;
  «Reclasificar» en el reporte de Movimientos). Pruebas: servidor 1110, cliente 300,
  generador 46. Las pantallas de P7 no se han visto en el navegador.

## Avance (2026-09-29, tarde-noche, agentes en paralelo)

- **Errores medios y bajos de QA** (`4f3dfb1`): nombres únicos sin mayúsculas ni acentos
  (`core.nombre_normalizado` en roles, localidades, tipos, departamentos, bancos, cuentas,
  conceptos y categorías), inversos de transferencia fuera de «Notas», número de la
  transferencia en el reporte, mensajes de validación claros, limitador en español,
  **contraseña actual al cambiar la propia**. Sin cambiar (falta decisión): la primera
  conciliación en cualquier mes (B5 lo permite a propósito) y las fechas futuras.
- **Archivos X1 y F1** (`b720266`, `f035cac`): fórmulas de Excel sin valor o con error
  se informan por celda; fotos por su formato real (JPEG, PNG, WebP), HEIC rechazado con
  ayuda, 100 MP, 30 subidas por minuto.
- **H6b y H8** (`b826aba`, `a3c17d6`, migraciones de bancos renumeradas a `0028` y
  `0029`): anular en lote cheques caducos (`bancos.cheques-caducos.anular`, todo o nada,
  nota inversa a fecha común, causa `caducidad`); notas de intereses con interés bruto e
  ISR retenido (ISR propuesto al 10 %, `bancos.intereses.tasa_isr`) y reporte «Intereses
  y retenciones» con Excel.
- **Planes nuevos:** `docs/modulos/plan-archivos-y-h2.md` (con respuestas del usuario) y
  `docs/modulos/diseno-datos-libro-de-compras.md` (preguntas en su §16).
- Pruebas: servidor 1178, cliente 313, generador 46. Cada agente que programa usa su
  propia copia (worktree) y su base de pruebas (`BD_PRUEBAS`).

## Cierre del 2026-09-29 (consolidado sin correr pruebas, a pedido del usuario)

En `main`, además de lo anterior:
- **H6b y H8** (anular en lote cheques caducos; intereses con ISR retenido y su reporte).
- **Aviso de fecha futura** en notas, transferencias y saldos iniciales, y «Cheque
  posfechado» en cheques (`b5f3c6f`).
- **Archivos F2 y F3** (`a59fd50`, `90ee390`, migración core `0021`): `core.archivos`
  con documentos y dueño, `/archivos/:id` solo imágenes sin dueño, foto de Clientes
  verificada, PDF inspeccionado con qpdf (`InspectorQpdf`, `DocumentosProtegidos`,
  `prlimit`), qpdf en el `Dockerfile` y `RUTA_QPDF`. El agente lo probó en su copia
  (servidor 1246, cliente 313, generador 46); tras unirlo a `main` no se volvió a correr.
- Decisiones del contador y del usuario sobre retenciones en
  `docs/modulos/validacion-h7-h11-retenciones.md` (casilla SAT desmarcada no calcula
  retenciones, riesgo aceptado; IDP en la base del ISR configurable por empresa).

- **Libro de compras L1 hecho** (`b1bb5f4` … L1-6): servidor (L1-1 a L1-4: unique en
  `terceros.proveedores`, módulo `libro-de-compras`, secciones aportadas a Empresas y
  Proveedores con avisos del mediador, datos fiscales de empresa y proveedor con
  auditoría; migraciones terceros `0007` y libro-de-compras `0000`–`0001`; opción `modulo`
  en `proteger()`) y cliente (L1-5: `SeccionesAportadas` en Empresas y Proveedores,
  `SeccionesEnLaFicha` en el proveedor; L1-6: servicio de lectura, secciones de empresa y
  de proveedor con su ficha, valores por omisión en `datos-fiscales-de-*.ts` con pruebas).
  Pruebas tras la unión: servidor 1286, cliente 343, generador 46. **Sin menú todavía**: L2
  agrega las pantallas del módulo. Pendiente de probar en el navegador.

## Sesión del 2026-11-01

Todo en `main` y en origin (último `24bd85f`): servidor 3292, cliente 820 y generador 46 pruebas.
Ninguna pantalla nueva se ha visto aún en el navegador.

- **Cuentas por pagar CP1-4 a CP1-10:** días de crédito (contar desde la recepción, U14 b), bandeja, lista y
  ficha con acciones calculadas por el servidor, completar y autorizar en lote (máx. 100, todo o nada) con
  separación de funciones (`autorizar-propios`), desautorizar, cambiar vencimiento, anular y eliminar desde
  aquí; pantallas Bandeja, Documentos por pagar y su ficha, y sección en Proveedores.
- **Libro de compras, bandeja de DTE de la SAT (L4-4b, L4-6, L4-7, L4-11, L4-12, U15):** la SAT entrega la
  consulta como **.xls (Excel 97-2003)**: lector propio CFB + BIFF8 en `core/intercambio` (sin dependencias;
  informe en `docs/modulos/evaluacion-lectura-xls.md`), importar a la bandeja (`POST
  /api/libro-de-compras/dte-recibidos/importar`, todo o nada, migración libro-de-compras `0031`), pantalla
  «DTE de la SAT» (pendientes, completar, confirmar con vista previa, descartar, conciliación por mes) y botón
  «Cargar el archivo de la SAT». Montos con `core.regional.decimales_montos` (mínimo 2); fecha sin zona en
  hora de Guatemala.
- **Formularios (L5-2c):** rubro «Compras sin derecho a crédito»; mapa de rubros a casillas de varios a uno y
  de uno a varios; pestaña «Como en el formulario» del SAT-2237 con nombres **sin confirmar**; página «Datos
  para el SAT-2046» con la guía (App FEL preelaborada o Declaraguate). Informe en
  `docs/modulos/investigacion-sat-2237-y-2046.md`: desde sep-2026 el SAT-2237 se genera en la **Agencia
  Virtual**, no en Declaraguate.

## Sesión del 2026-11-01 (noche) al 2026-11-07

Todo en `main` (último `97735a8`), **sin subir a origin**. Pruebas: cliente 839, generador 46; servidor 3373 en la última
corrida completa (antes del QA final; tras él falta correrla: ver «Siguiente» 1).

- **QA en el navegador** de CP1-11, L4-14 y L5-10: `docs/modulos/informe-qa-2026-11-01.md` (1 alto, 4 medios, 10 bajos).
- **Proveedor nuevo desde «DTE de la SAT»** (error 1): diseño en `docs/modulos/diseno-proveedor-nuevo-desde-dte.md`
  (PN-1 a PN-6 hechos). Se crea al confirmar con el tipo de persona y el nombre que el usuario revisa en una tarjeta
  por NIT; la propuesta parte nombres con la regla sacada del **archivo real de la SAT** del usuario (`consulta.xls`,
  fuera del repositorio: formato del RTU de 4 comas, `NOMBRES , APELLIDOS`, por palabras); nombre tal cual (mayúsculas).
- **Errores medios 2 y 3** de Cuentas por pagar: `documento_ya_autorizado`; `GET /api/cuentas-por-pagar/proveedores`.
- **Errores 4 y 5** (validados por el contador, §7 y §8 del diseño): fechas futuras de constancia y de pago rechazadas
  (aviso si el pago es anterior al cierre del mes); el entero guarda `impuesto` (> 0) y `multa`, `intereses`, `mora`
  (migración libro-de-compras `0032`), total calculado; estado y exceso comparan solo el impuesto.
- **QA final con el archivo real**: `docs/modulos/informe-qa-2026-11-01-b.md`. Corregidos: columnas sin monto del
  archivo real (código de establecimiento, NIT del certificador) que bloqueaban confirmar; desborde en celular de la
  bandeja; confirmación escondida tras la ventana al corregir un pago.

## Sesión del 2026-11-08 (sin el usuario, en /loop)

Todo en `main` (último `452d7d6`), **sin subir a origin** (el modo automático no permite `git push`: lo hace el
usuario). Pruebas completas en verde: servidor 3383, cliente 865, generador 46. **Nada de esto se vio en el navegador.**

- Medios del QA final: la vista previa marca `dte_anulado_en_la_sat`; el resumen de «Confirmar» cuenta y suma solo lo
  registrable (NCRE restando, «documentos») y la NCRE muestra «A favor».
- Bajos del cliente: `grid-cols-1` en 74 archivos, burbujas de fecha en español (`utilidades/validacion-nativa.ts`),
  vencimiento como texto sin permiso, encabezado que no parte el título, subtítulo del libro con el mes.
- Bajos del servidor: nombre del grupo de retenciones sin «(5 %)», hoja «Anulados» con hora de Guatemala y causa en
  texto, `anulacion` en la ficha de Cuentas por pagar (y su bloque en el cliente; «anulado por» sale como id),
  número de boleta como se escribió (migración libro-de-compras `0033`), mensaje de archivo vacío neutro,
  `proveedor_nuevo_sin_permiso` con `accion`, categoría «No va en el libro» en la conciliación (RDON), avisos sin repetir.
- «Abrir en el formulario» desde la bandeja de la SAT (formulario precargado con `?desdeDte=`).
- Anular desde Cuentas por pagar devuelve y muestra los avisos de Libro de compras (contrato
  `libro-de-compras.anular_documento` → `{ avisos }`).
- **Unicidad por cuenta** (decisión del usuario, 2026-11-08): la autorización FEL y NIT+tipo+serie+número de los
  documentos vigentes son únicos en la cuenta, ya no en toda la instalación (migración libro-de-compras `0034`; el
  `0033_snapshot` había quedado con la restricción vieja del entero y el `0034_snapshot` ya la trae al día). Dos cuentas
  con empresas del mismo NIT registran el mismo DTE; en la misma cuenta la fila sigue `bloqueado`. Pruebas: servidor
  3385, cliente 865, generador 46.
- «Anulado por» en la ficha de Cuentas por pagar muestra el nombre (`anuladoPorNombre`; «Usuario no disponible» si no
  se puede leer). Pruebas: servidor 3385, cliente 866, generador 46.
- **Aviso de NIT repetido** (decisión del usuario: avisar sin impedir): `POST`/`PUT /api/empresas` devuelven `avisos`
  si otra empresa de la cuenta (activa o inactiva) tiene el mismo NIT; no nombra a la otra; el cliente lo muestra con
  `usarAvisos().info`. Los avisos largos duran más (`core/almacenes/duracion-de-aviso.ts`, hasta 20 s). `Nit.formateado()`
  nuevo en el servidor. Pruebas: servidor 3393, cliente 868, generador 46.

## Siguiente

1. **El usuario:** `git push origin main`.
2. **QA del 2026-11-08 hecha** (Playwright, 380/320 px a 1920, claro y oscuro): todo bien, incluidos el aviso de NIT,
   la unicidad por cuenta, el RTU con 4 comas, dos tandas de 100 y el lote de constancias. Errores 1, 2, 3, 5, 7 y 8
   corregidos en `main` (formulario por contenedor, aviso de DTE anulado al «Abrir en el formulario», pendientes vivos y
   título según tipo, avisos agrupados, NIT con guion, archivo vacío). **Falta:** ver a la vista el formulario de
   registro por contenedor (768–1920 px); el informe quedó sin commit en el worktree `agent-a19777c26d783baf6`
   (el clasificador negó el commit; revisarlo y decidir); decidir el error 4 (dos totales distintos en la barra de
   marcados y en «Confirmar») y el 6 (la selección de la bandeja se limpia al cambiar de página).
4. «Anulado por» en la ficha de Libro de compras (hoy no se muestra; su DTO solo trae el id), si se quiere.
6. **Decisiones del usuario del dictamen del contador** (`docs/modulos/dictamen-pendientes-libro-de-compras-2026-11-08.md`,
   preguntas P-2 a P-8): formulario y boleta SAT-2000 en el entero; aviso de declarar el SAT-2340 en cero; `mora` con
   aviso; hacer ya L4-13 (L4-f); régimen electrónico de pequeño contribuyente como histórico (el SAT-2241 no se
   programa); captura del SAT-2237 de la Agencia Virtual; tope del pequeño contribuyente configurable por año.
   L4-2b quedó cerrado («no va»).
7. **Cuentas por pagar después de CP1:** U8 diseñado (`docs/modulos/diseno-u8-saldos-iniciales-cuentas-por-pagar.md`)
   y validado por el contador (`dictamen-u8-saldos-iniciales-2026-11-08.md`, «correcto con ajustes»: quitar la
   solución provisional de §9.3, U8-l antes de producción, retenciones por practicar). **El usuario respondió el
   2026-11-08** (§11 del diseño): todas las recomendaciones, retenciones por practicar con la opción B, cuadre que
   bloquea con salida auditada cuando exista Contabilidad, solo quetzales. El diseño quedó **aprobado, listo para
   programar** con los cambios del dictamen aplicados: 12 pasos (§10; servidor U8-1 a U8-8, incluido el aviso de Libro
   de compras para facturas anteriores a la fecha de inicio; cliente U8-9 a U8-11, incluido Empresas; QA U8-12).
   Pendiente sin frenar: P-U8-1 (DTE anteriores a la fecha de inicio en la bandeja). U8-l (notas sobre facturas de
   antes del corte) va en Libro de compras después de U8 y antes de producción con una empresa con historia.
   **En curso:** U8-1 (datos), U8-2 (dos orígenes), **Servidor de U8 completo** (U8-1 a U8-8) y U8-9 en `main` con todas las pruebas en verde (servidor 3569, cliente 882, generador 46). U8-10 (ventana de Administración) y U8-11 (Empresas) también en `main`: **U8 programado completo**. QA U8-12 hecha (`docs/modulos/informe-qa-u8-2026-11-12.md`: sin errores de dinero ni de seguridad; pendientes de gravedad baja en corrección). **Decidido el 2026-11-12** (bitácora de PLAN): emisión de un saldo inicial hasta 10 años antes de la fecha de inicio; ensayo del Excel en una sola pasada para todos los recursos; adjuntos de CP2 más adelante; P-U8-1: DTE anteriores a la fecha de inicio marcados y fuera de la conciliación (con U8-l, en diseño). **CP2 en programación:** CP2-1 (datos), CP2-2 (saldo libre y reglas de baja) y CP2-3 (aplicar y quitar a mano), CP2-4 (ajustes) y CP2-5 (pantalla Notas de crédito) en `main` con todas las pruebas en verde (servidor 3755, cliente 939, generador 46); CP2-6 (ventanas) y CP2-7 (QA, `informe-qa-cp2-2026-11-13.md`): **CP2 completo**, con detalles menores de la QA en corrección. CP3-1 a CP3-6 (servidor completo y lista y nueva contraseña) en `main`; CP3-7 (ficha e impresión) en curso, falta CP3-8 (QA). CP4-B1 y CP4-B2a (Bancos) en `main`; CP4-1 (datos de pagos) en curso; CP4-B2b y B3 esperan el cliente de H2b de la otra sesión. U8l-2 y U8l-3 (Cuentas por pagar) en `main`; U8l-4 (Libro) en curso. Pruebas: servidor 4089, cliente 1014, generador 46. **CP4 (pagos) diseñado y aprobado** (`diseno-cp4-pagos.md`, dictamen `dictamen-cp4-2026-11-13.md`); sus pasos de Bancos van después de H2b de la otra sesión. **U8-l** diseñado y aprobado (`diseno-u8l-notas-sobre-facturas-anteriores.md`); P1-1, P1-2 y U8l-1 en `main`; U8l-2 en adelante esperan a CP3-1.
   Después: CP2, CP3, CP4 y CP5. **CP2 y CP3 diseñados** (`diseno-cp2-notas-de-credito.md`,
   `diseno-cp3-contrasenas.md`) y validados por el contador (`dictamen-cp2-cp3-2026-11-08.md`, «correcto con
   ajustes»: quitar la causa «liquidado fuera del sistema», lista de causas con efecto, límites de fecha por
   recepción, regla del cargo con aplicaciones manuales, aviso de bancarización, fecha de las aplicaciones de la
   contraseña, leyenda «recibido para revisión», original y copia, «REIMPRESIÓN»). **El usuario respondió el 2026-11-08:**
   acepta todas las recomendaciones (CP2-a a i, CP3-a a k y las depuradas del dictamen); «liquidado fuera del
   sistema» se quita y el reintegro va en CP4 (que acepta también efectivo); anular o eliminar un cargo con
   aplicaciones manuales se rechaza con el mensaje «quite primero la aplicación de la nota N». Los dos diseños quedaron
   **aprobados, listos para programar con el flujo `cuatro-planes.js`** con los cambios del dictamen aplicados: CP2 en 7 pasos (migración `0004`) y
   CP3 en 8 (migración `0006`, desde CP2-2), después de U8. Pendientes sin frenar: P-CP2-1 (¿adjuntos para el acuerdo y el
   ajuste?), P-CP2-2 (tope de «diferencia menor» por omisión Q25) y P-CP3-1 (fecha de una contraseña con saldos
   iniciales).
8. **Bancos H2** (`docs/modulos/diseno-h2-evidencia-de-conciliacion.md`, con las respuestas del usuario y las notas
   de implementación de cada paso al final). **En `main` al 2026-11-14:**
   - Paso 1 (core) y **H2a** (pasos 2 y 3: saldo transcrito, servidor y cliente; migración de bancos `0030`).
   - **Fila de revisión de PDF y limpieza diaria de huérfanos** (core; plan y notas en
     `docs/modulos/plan-h2-cola-de-qpdf-y-huerfanos.md`; migración de core `0023`; variable `DEPURAR_HUERFANOS`).
   - **H2b servidor** (paso 4: archivo del estado de cuenta; migración de bancos `0031`; variable
     `bancos.conciliaciones.exigir_estado_de_cuenta`), con los arreglos de la revisión de seguridad (subidas de un
     solo archivo sin campos de texto en todo el core, bloqueo al eliminar, autorizar y devolver, límite de subidas
     común).
   - Pruebas tras la última unión: servidor 3900, cliente 972, `revisar` limpio. **Nada de H2 se ha visto en el
     navegador.** Las migraciones core `0023` y bancos `0030` y `0031` no están aplicadas a la base de desarrollo:
     `npm run bd:migrar -w servidor`.
   **Sigue (en este orden):**
   1. **Paso 5, cliente de H2b: hecho** (2026-11-16): `EstadoDeCuentaAdjunto`, `VisorDeEstadoDeCuenta`,
      `ColumnaDelEstadoDeCuenta`, `usar-estado-de-cuenta`, dos columnas en `ConciliarCuenta`, ícono en la lista y el
      motivo «falta el archivo» en `faltaParaTerminar`. Sin ver aún en el navegador (paso 7).
   2. **Paso 6, documentación: hecho** (2026-11-18): `bancos.md` (sección H2), `plan-hallazgos-contables.md` y `plan-archivos-y-h2.md`.
   3. **Paso 7, QA en el navegador: hecho** (2026-11-18, `docs/modulos/informe-qa-h2-2026-11-18.md`): sin errores que bloqueen,
      8 observaciones menores; PDF visible en el `iframe` en Chromium con la CSP global. **Falta a mano** probar el visor en
      Firefox y Safari reales (Playwright no trae visor de PDF en Firefox y WebKit no arranca aquí) y con un PDF real de banco.
   **Decisiones pendientes del usuario** (ninguna frena nada): tope de tamaño de solicitud en Caddy (~20 MB para toda la
   instalación); si algún navegador no muestra el PDF dentro de la página, CSP propia de esa respuesta o solo «Abrir en otra
   pestaña»; el nombre original del archivo se conserva 60 meses en la auditoría (seguridad recomienda conservarlo); qué «huella»
   mostrar (hoy la del PDF normalizado por qpdf, que cambia en cada subida; la de lo recibido no se ve); si hace falta el botón de
   desmarcar para Cuentas por pagar dentro de la conciliación (hoy solo servidor); impresión en modo oscuro de toda la app
   (`@media print`).
9. **Con el módulo de Ventas (futuro):** cálculo del SAT-2046 y aviso del límite anual (ya no Q150,000: 125 salarios mínimos no agrícolas, Q500,285 en 2026).

Forma de trabajo que funcionó: cada agente en su propio worktree (`.claude/worktrees/<nombre>`) con su base de pruebas
(`BD_PRUEBAS`) y el `.env` copiado (para `RUTA_QPDF`); se une a `main` con las pruebas completas en verde. Si
`localhost:5433` da `ECONNRESET`, son puentes de Docker huérfanos (borrarlos en esta WSL o `wsl --shutdown`).

## Pendiente del usuario (fuera de la app)

- **P-U8l-1, frase FEL 9-22:** bajar del portal FEL de la SAT (con sesión) las «Reglas y Validaciones» vigentes y el
  catálogo de frases y escenarios, o preguntar a la mesa de ayuda de la SAT el texto y el efecto del escenario 22 en
  las NCRE emitidas desde el tercer mes siguiente al de la factura. El portal técnico respondió 403 a los agentes.

## Preguntas abiertas para el usuario

Ninguna que bloquee. Todas las del 2026-09-29 están respondidas y registradas en los
planes de cada módulo, `diseno-accesos-por-modulo.md`, `diseno-permisos-por-usuario.md`
y `validacion-h7-h11-retenciones.md`. Queda anotado un riesgo aceptado por el usuario:
la retención del 5 % se fija al registrar la factura, aunque el momento legal de
practicarla sea el pago o el acreditamiento (art. 48 de la Ley del IVA).
