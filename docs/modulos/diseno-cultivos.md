# Diseño de Cultivos — arquitecto de datos, 2026-12-02

_Agente `arquitecto-de-datos`. Base contable y fiscal: el dictamen del contador del 2026-12-02 sobre Cultivos (y los
puntos de Ganadería), que se cita como «dictamen §n» y cuyas decisiones C1 a C9 se respetan. Lo que el arquitecto no
comparte del dictamen, o que el código ya resolvió de otra forma, va marcado **[corrige el dictamen]**. Aterriza el punto 9 de
`docs/HOJA-DE-RUTA.md` («Parcelas primero y después Ganadería y Cultivos») y la línea «Siembras» de `PLAN.md` §6._

Cultivos es un **módulo de rubro** activable. Los módulos generales no dependen de él y él **no calcula impuestos**: el
costo de lo que compra ya llega con el IVA no acreditable incluido (Libro de compras e Inventarios lo resuelven según el
régimen de la empresa en la fecha), y la venta de la cosecha va por Ventas y cobros con el régimen que rija ese día.

**Ya decidido y que no se vuelve a preguntar:**

| Tema | Decisión | Fuente |
|---|---|---|
| Orden y dependencia | Cultivos depende de Parcelas; los generales no dependen de Cultivos | `HOJA-DE-RUTA.md` punto 9; `diseno-parcelas.md` §0 |
| Parcela sin dinero | Los costos por parcela los capturan Cultivos y Ganadería, no columnas «parcela» en el libro, Caja chica o Bancos | PA-10 a (respondida 2026-11-19) |
| Área sembrada | Cultivos revisa que el área sembrada quepa en la superficie útil con la orden `parcelas.obtener_parcela_en_fecha` y los avisos `superficie_por_cambiar`, `uso_por_cerrar`, `parcela_por_inactivar` y `parcela_por_eliminar` (ya programados) | `parcelas.contratos.ts` |
| Unidades de superficie | m² en la base; cuerda de N varas por empresa (`parcelas.unidades.varas_por_lado_de_cuerda`) y unidad para mostrar (`parcelas.unidades.unidad_para_mostrar`) ya existen en Parcelas | `diseno-parcelas.md` §3.3, PA-5 b. **Resuelve C7 del dictamen** en lo de superficie |
| Unidad de la cosecha | La da el artículo de Inventarios (unidad base y conversiones: quintal, arroba, libra, caja, saco) | `diseno-inventarios.md` §3.4 |
| Inventario de insumos y de cosecha | Inventarios, con las clases reservadas `salida_a_produccion` y `entrada_de_produccion` y las columnas `modulo_de_origen` y `documento_de_origen_id` (idempotencia) | `diseno-ventas-y-caja.md` §7.1, pasos VCJ-3 y REC-2 |
| Variación por compra con fecha anterior | La entrada de producción queda fija; la diferencia es variación (opción A validada por el contador para Producción) | `diseno-ventas-y-caja.md` §8.5 |
| Plantación productiva en Activos fijos | Clase «Plantaciones productivas» al 15 % ya sembrada (inciso `plantaciones`); biológicos al costo con depreciación fiscal en Activos fijos, el resto en los módulos de rubro | AF-P9 b; `activos-fijos/dominio/clases-iniciales.ts` |
| Contabilidad por eventos | Registro de eventos del core + aviso `core.eventos_registrados` dentro de la transacción; reglas por nombre de evento; roles de cuenta en `contabilidad.contratos.ts` | `diseno-contabilidad.md` §3.2 y §3.9 |
| Configuración | Solo niveles empresa e instalación, declarada en el `modulo.ts` | Encargo |

## 0. La propuesta en una página

- **Un módulo nuevo**, `cultivos` (esquema `cultivos`), con `dependeDe: ['parcelas', 'inventarios']` (CU-P4) y
  `usaTablasDe: ['libro-de-compras', 'bancos', 'activos-fijos', 'cuentas-por-cobrar']` (leer y poner llaves a líneas de
  compra, movimientos bancarios, activos y líneas de venta, que pueden estar apagados).
- **El ciclo es la unidad de costo** (dictamen §7). Tres clases: **anual** (milpa, frijol, tabaco, hortalizas: el ciclo
  entero es producción en proceso), **formación** (una plantación permanente hasta que produce: se capitaliza) y
  **campaña** (la cosecha de un año de una plantación que ya produce). Un ciclo es de **una localidad**, ocupa una o
  varias parcelas de ella con su área sembrada, y no pasa de la superficie útil.
- **Plantación** (café, caña, aguacate, cardamomo): ficha propia con su historia (sembrada, en formación, en producción,
  retirada). Al empezar a producir, su costo de formación **se traslada a Activos fijos** (clase Plantaciones productivas,
  15 %) por una orden nueva de ese módulo (C3 b).
- **Cada costo entra al ciclo por una sola puerta y nunca se cuenta dos veces** (C4 b): un auxiliar de costos por ciclo
  (`costos_del_ciclo`) recibe, con su **rubro** (preparación de tierra, siembra, fertilización…):
  - **jornales** de las labores (planilla de campo informal mientras no exista Planilla; CU-P2);
  - **insumos aplicados**: salida de bodega `salida_a_produccion` de Inventarios, valuada con su método;
  - **costos asignados**: una línea del Libro de compras o un movimiento de Bancos que ya existen, que se **asignan** al
    ciclo (no son gastos nuevos: Contabilidad reclasifica);
  - **repartos** mensuales de costos comunes de la finca (riego, administrador, maquinaria) por **superficie útil
    cultivable** × días: la parte del área no sembrada va a gasto como costo no absorbido (NIIF Pymes 13.9; C5 b, CU-P5,
    CU-P16);
  - **depreciación** del mes de la plantación productiva (a su campaña) y de la maquinaria propia (a la bolsa de la
    localidad), por un cargo que reclasifica el gasto de depreciación de Activos fijos (NIIF Pymes 13.8; CU-P17);
  - **saldos iniciales** de la carga inicial.
- **Presupuesto de inversión** por ciclo y rubro y mes, para comparar con lo real por manzana y por quintal. No es
  contable.
- **Cosecha**: entra a Inventarios como `entrada_de_produccion` con un **costo provisional** y un **lote del ciclo**; al
  **cerrar el ciclo** se liquida el costo real y la diferencia se reparte entre lo que queda en bodega y lo ya vendido con
  la orden de costo de Inventarios (C1 a en v1: al costo; valor razonable en fase 2, CU-P1). **Esto cambia la recomendación
  del dictamen** (C1 c: configurable con el costo por omisión) y **se aparta a sabiendas de la NIIF Pymes 34.9** si el
  ejercicio usa el marco `niif_pymes`: Contabilidad lo avisa y el contador ajusta a mano al cierre hasta CT-14 (CU-P18).
- **Pérdidas del cultivo en pie** (sequía, plaga, granizo) con motivo, superficie y **acta** adjunta (C6 b): salen del
  ciclo a gasto y quedan en auditoría permanente. Las pérdidas de cosecha ya en bodega van por los ajustes de Inventarios,
  que ya piden soporte y avisan del IVA.
- **Rentabilidad** realizada (ventas de los lotes del ciclo menos su costo) y estimada (lo que queda en bodega a precio de
  referencia), sin mezclarlas, por ciclo, parcela, cultivo y localidad (dictamen §7).
- **Celular primero** en Operación: «Registrar labor», «Aplicar insumos», «Registrar cosecha» y «Registrar pérdida» en una
  pantalla cada una, con el último ciclo y la fecha de hoy ya puestos y «Otra igual» al guardar.
- **Contabilidad** contabiliza los eventos de Cultivos con roles nuevos (`cultivos_en_proceso`, `plantaciones_en_formacion`,
  `jornales_por_pagar`, `cargas_laborales_por_pagar`, `costos_agricolas_por_distribuir`, `costos_agricolas_no_absorbidos`,
  `perdidas_agricolas`, `variacion_de_produccion_agricola`; `ingresos_por_produccion_en_formacion` si CU-P13 = a).
  Regla general nueva: **un documento de Inventarios o de Activos fijos creado por otro módulo lo contabiliza su origen**.
- **Fuera de v1**: valor razonable (C1 b, C2 b), anticipos de habilitación y entregas a beneficio, ingenio o tabacalera
  (C9), costo por horas de máquina, beneficiado y transformación (Producción, sección 13), mapas por ciclo, riego por turnos,
  y (según CU-P14) la renta en especie y la aparcería.

## 1. Lo encontrado en el código y la base (verificado contra `main` el 2026-12-02)

1. **Módulos instalados** (`modulos/indice.ts`): core, empresas, terceros, bancos, libro-de-compras, cuentas-por-pagar,
   caja-chica, cuentas-por-liquidar, activos-fijos, inventarios, multimoneda, parcelas, libro-de-ventas, contabilidad y
   cuentas-por-cobrar (que es «Ventas y cobros»; sus carriles VCJ y VYC están en ramas sin unir,
   `pendientes-ventas-y-cobros-2026-11-30.md`). **No existen** `produccion`, `planilla`, `ganaderia` ni `cultivos`.
2. **Parcelas** (`dependeDe: ['terceros']`): `parcelas.parcelas` con `(id, empresa_id)` y `(id, empresa_id, localidad_id)`
   únicos, superficie útil en m², usos con exclusión (`cultivo_anual`, `cultivo_permanente`…), contratos con renta en
   dinero o especie. La orden y los cuatro avisos para Cultivos ya están en `core/contratos/parcelas.contratos.ts`. El aviso
   `parcelas.parcela_guardada` (secciones aportadas) **no** se programó.
3. **Inventarios** (`dependeDe: []`, `usaTablasDe: ['libro-de-compras']`): kardex con documentos, movimientos, lotes,
   bodegas con alcance propio (`inventarios.bodegas`), tipos de inventario `mercaderia`, `materia_prima`, `suministros`,
   `producto_en_proceso`, `producto_terminado`, `repuestos`, `empaques`. Destinos de salida por consumo: `gasto`,
   `obra_de_activo_fijo`, `mantenimiento_de_activo_fijo`, `consumo_interno` (migración `0022`). **Todavía no** existen
   las clases `salida_a_produccion` ni `entrada_de_produccion`, ni las columnas `modulo_de_origen` y
   `documento_de_origen_id`, ni ninguna orden para que otro módulo saque o meta mercadería: están diseñadas en
   `diseno-ventas-y-caja.md` §7.1 (pasos **VCJ-3** y **REC-2**). El costo adicional y la rebaja (`costo_ajustado`, §7.5)
   ya reparten entre lo que queda (`absorbido`) y lo ya salido (`aResultados`): es el mecanismo que Cultivos necesita para
   liquidar el costo real de la cosecha.
4. **Libro de compras**: `lineas_de_documento` con único `(id, documento_id, empresa_id)`, destino de las llaves de
   Inventarios y Activos fijos (`costos.llaves-y-reglas.ts`, `descartes`). Datos fiscales de la empresa con regímenes
   `general`, `pequeno_contribuyente`, `primario`, `pecuario`… y la orden `libro-de-compras.regimen_en_la_fecha`.
   **[corrige el dictamen C8]**: el régimen primario y pecuario **ya está** en el catálogo de Libro de compras (`primario`,
   `pecuario`) y en Libro de ventas (`primario_pecuario`, con su factura `FARP`/`FPEC`); Cultivos **no necesita** leer el
   régimen, porque el costo le llega ya con el IVA no acreditable. Queda anotado (§19) que los dos libros nombran distinto
   el mismo régimen.
5. **Activos fijos**: clase sembrada «Plantaciones productivas» (inciso `plantaciones`, 15 %) y «Reproductores» (25 %, con
   valor como ganado común). No hay orden para que otro módulo dé de alta un activo; la `activos-fijos.dar_de_baja` para
   Ganadería y Cultivos quedó anotada como R-8 de su diseño, sin programar.
6. **Contabilidad**: CT-0 a CT-10 en `main`. Reglas por evento en `contabilidad/dominio/hechos/reglas/` (hoy solo Libro de
   compras y Cuentas por pagar). Las de Inventarios y Activos fijos **no** están programadas. Roles en `ROLES_DE_CUENTA`
   (`core/contratos/contabilidad.contratos.ts`). Marco por ejercicio (`contabilidad.marcos`: `niif_pymes` o `base_fiscal`).
   Cualquier módulo activo puede escuchar `core.eventos_registrados` **dentro** de la transacción del que publica.
7. **Alcance por localidad**: `ALCANCE_DE_LOCALIDADES` (`empresas/infraestructura/persistencia/alcance-de-localidades.ts`)
   con `politicaPorAlcance` y permiso `empresas.localidades.ver-todas`; Parcelas lo usa sin alcance propio (PA-16 b).
   (Revisado el 2026-12-02 por la observación S-15 de `seguridad`: la constante **sí** está en ese archivo; la tabla de
   accesos está en `accesos-a-localidades.tablas.ts`.)
10. **Terceros**: `terceros.terceros` no tiene único `(id, cuenta_id)` (sí `clientes` y `proveedores`); `core.archivos`
    tiene `archivos_id_empresa_unico`. `AdjuntadorDeDocumento` **borra el archivo anterior** al reemplazar (S-9 f).
11. **Libro de compras y `bancos.movimientos`** solo tienen `politicaPorEmpresa()` (sin alcance): la RLS no frena a quien
    entra a Cultivos sin los permisos de esos módulos (S-2).
8. **Privilegios restringidos**: hoy clasifican tablas `core` y Ventas y cobros (`restricciones-de-ventas-y-cobros.ts`).
9. **Base de desarrollo (solo leída)**: no hay esquema `cultivos`; no hay datos que convertir. No hay clientes (al
   2026-11-19).

## 2. Alcance

| Entra en v1 | No entra (y dónde va) |
|---|---|
| Catálogos: cultivos (anual, permanente, semipermanente), variedades, productos de cosecha (artículos de Inventarios con su papel: principal, coproducto, subproducto), rubros de costo, tipos de labor, datos fitosanitarios del insumo (carencia) | Recetas y transformación (beneficio, secado industrial, molienda): **Producción** (sección 13) |
| Plantaciones permanentes con sus parcelas, formación y paso a producción (traslado a Activos fijos), retiro | El cálculo de la depreciación de la plantación y de la maquinaria: **Activos fijos** |
| Cargo de la depreciación del mes al ciclo (plantación → su campaña; maquinaria → bolsa), §3.4 | Cargo automático por horas de máquina: v2 |
| Cosechas de un ciclo de formación (si CU-P13 = a) a valor de referencia contra ingreso | Renta en especie y aparcería (si CU-P14 = c): el costo de esos ciclos sale bajo, con aviso |
| Ciclos anual, formación y campaña, con parcelas y área sembrada, fechas, producción esperada, estados | Valor razonable del cultivo en pie (C2 b) y de la cosecha (C1 b): fase 2, con el diferido de Contabilidad (CT-14) |
| Presupuesto por rubro y mes, copiado de otro ciclo o importado de Excel | |
| Labores con jornales (cuadrilla o por trabajador), máquina y horas como dato | Pago y prestaciones del jornalero: **Planilla** (futuro); costo por hora de máquina: v2 (CU-P5 c) |
| Aplicación de insumos (salida de bodega), con dosis por área, aplicador, carencia y aviso al cosechar | Receta de aplicación (mezclas de tanque) y órdenes de trabajo: v2 |
| Asignación de líneas del Libro de compras y de movimientos de Bancos a un ciclo o a la bolsa común de la finca | Columnas «ciclo» en el libro o en Bancos (PA-10 a lo prohíbe) |
| Reparto mensual de la bolsa común por superficie útil cultivable × días (lo no sembrado a gasto) | Reparto por horas de máquina o por jornales (v2) |
| Cosechas parciales con lote del ciclo y costo provisional; cierre del ciclo con el costo real | Entregas a beneficio, ingenio o tabacalera con precio posterior y anticipos de habilitación (C9): v2 |
| Pérdidas del cultivo en pie con acta | Seguro agrícola y su indemnización: v2 (es una cuenta por cobrar) |
| Rentabilidad realizada y estimada; los 9 reportes del dictamen §8 que tocan a Cultivos | Conciliación libro–fiscal del valor razonable (reporte 8): fase 2 |
| Carga inicial: ciclos en curso y plantaciones en formación con su costo acumulado al corte | |

## 3. Modelo

### 3.1 Qué es cada cosa

| Concepto | Qué es | Dónde vive |
|---|---|---|
| **Cultivo** | Especie que la empresa siembra (Maíz, Café, Tabaco…), con su clase y sus productos de cosecha | `cultivos`, `variedades`, `productos_de_cultivo` |
| **Rubro** | Agrupador del costo y del presupuesto (Preparación de tierra, Siembra, Fertilización, Control fitosanitario, Labores culturales, Cosecha, Arrendamiento, Riego, Transporte, Otros) | `rubros` |
| **Tipo de labor** | Chapeo, Siembra, Fertilización, Fumigación, Corte…, con su rubro por omisión | `tipos_de_labor` |
| **Datos fitosanitarios** | Por artículo de Inventarios: ingrediente activo, registro, días de carencia y de reingreso | `datos_de_insumos` |
| **Plantación** | Un cultivo permanente sembrado en una o varias parcelas de una localidad, con su historia | `plantaciones`, `parcelas_de_plantaciones` |
| **Ciclo** | La unidad de costo: anual, formación o campaña | `ciclos`, `parcelas_de_ciclos` |
| **Presupuesto** | Lo planeado por rubro, mes y concepto | `renglones_de_presupuesto` |
| **Labor** | Trabajo hecho en una fecha, con jornales y máquina | `labores`, `trabajadores_de_labor` |
| **Aplicación** | Insumos sacados de bodega para un ciclo | `aplicaciones`, `renglones_de_aplicacion` |
| **Asignación** | Parte de una compra o de un movimiento bancario que se carga a un ciclo o a la bolsa común | `asignaciones` |
| **Reparto** | La bolsa común de un mes de una localidad, repartida entre sus ciclos | `repartos`, `lineas_de_reparto` |
| **Cosecha** | Lo cosechado en una fecha, que entra a bodega | `cosechas`, `renglones_de_cosecha` |
| **Pérdida** | Baja del cultivo en pie por siniestro | `perdidas` |
| **Cierre** | La liquidación del costo real del ciclo | `cierres_de_ciclo` |
| **Auxiliar de costos** | Una fila por cada peso que entra o sale del ciclo, con su origen | `costos_del_ciclo` |

### 3.2 Clases de cultivo y de ciclo

| `cultivos.clase` | Ejemplos | Ciclos que admite |
|---|---|---|
| `anual` | Maíz, frijol, tabaco, tomate, papa, hortalizas | `anual` |
| `permanente` | Café, aguacate, cítricos, cardamomo, macadamia | `formacion` y `campana` (sobre una plantación) |
| `semipermanente` | Caña (soca), plátano, piña | `formacion` (la siembra) y `campana` (cada corte), como los permanentes |

```
Plantación:  en_formacion ──(iniciar producción: traslado a Activos fijos)──► en_produccion ──(retirar)──► retirada
                  │                                                               │
            ciclo «formación» (se capitaliza)                        ciclos «campaña» (uno por año de cosecha)

Ciclo:  planificado ──(registrar siembra o primera labor)──► en_curso ──(cerrar)──► cerrado
            │                                                    │                     │
            └──(anular, sin movimientos)──► anulado              │            (reabrir, período abierto)
                                                                 └──(pérdida total)──► se cierra con la pérdida
```

- **Anual**: siembra → labores → cosechas → cierre. Todo su costo es **producción en proceso** (rol `cultivos_en_proceso`)
  y pasa a la cosecha.
- **Formación**: desde la siembra de la plantación hasta que produce. Su costo **no** va a ninguna cosecha: se acumula en
  `plantaciones_en_formacion` y, al **iniciar producción**, se traslada entero a Activos fijos (dictamen §3.1, art. 28:
  15 %). Una formación puede durar varios años: es **un** ciclo largo, con presupuesto por mes.
  - **Cosechas antes de la producción comercial** (café, aguacate; pendiente de CU-P13): si se aceptan, una cosecha de un
    ciclo de formación entra a Inventarios a su **valor de referencia menos costos de venta** (NIIF Pymes 34.9) contra el
    ingreso `ingresos_por_produccion_en_formacion`, **sin** rebajar el costo que se capitaliza y sin fila en el auxiliar
    (no sale costo del ciclo). Su venta está gravada como cualquier otra. Sin CU-P13 = a, `RegistrarCosecha` rechaza un
    ciclo de formación (`cosecha_en_formacion`).
  - **Cuándo empieza a producir** (respuesta del contador a §18.7): la depreciación empieza cuando la plantación es capaz
    de dar producción comercial (NIIF Pymes 17.20), no con la primera flor. `cultivos.meses_de_formacion` (orientativo:
    café ~36, aguacate 48–60, caña el primer corte) solo **avisa** si la fecha que pone el usuario se aparta; la fecha es
    una política contable documentada. Fiscalmente, el 15 % del art. 28 se aplica desde que la plantación genera rentas
    gravadas (certeza M).
- **Campaña**: un año de cosecha de una plantación en producción. Su costo (mantenimiento, fertilización, corte) es costo
  de su cosecha (dictamen §3.1, «mantenimiento de la plantación ya productiva»). La depreciación de la plantación la
  **calcula** Activos fijos y **llega a la campaña** en v1 por un cargo por depreciación (§3.4, origen `depreciacion`); la
  que cae en meses sin campaña abierta queda como gasto (NIIF Pymes 13.8; LAT art. 41, «costo de producción»).
- **Presentación con la NIIF** (corrección 8 del contador): el cultivo en pie es **activo biológico** (sección 34), no
  inventario, y va en su propia línea del balance (4.2); la plantación en formación es activo biológico no corriente o, con
  la tercera edición, propiedad, planta y equipo en construcción (sección 17). «En proceso» es el nombre **fiscal** (LAT
  art. 42 num. 3). Los roles y la semilla de cuentas lo dicen (§4.3).
- **Fruto que cuelga al cierre del ejercicio** (tercera edición de la NIIF para las Pymes): con el modelo del costo es el
  costo acumulado de la campaña en curso; sale en el reporte «Cultivos en proceso al cierre» (§13).

### 3.3 Área sembrada

- Un ciclo pertenece a **una localidad** y ocupa una o varias de sus parcelas (`parcelas_de_ciclos`) con el **área
  sembrada en m²** de cada una (escrita en la unidad que el usuario elija y convertida con la función de Parcelas, copiada
  en `dominio/superficie.ts` como hizo el cliente de Parcelas, con las mismas pruebas).
- **Regla** (dominio, con bloqueo): en cada parcela, la suma del área de los ciclos **abiertos** (`planificado` o
  `en_curso`) que se traslapan en fechas no pasa de la **superficie útil** que da `parcelas.obtener_parcela_en_fecha`.
  Excepción: un ciclo marcado **asociado** (`asociado_a_ciclo_id`: un cultivo distinto **con costos propios** intercalado,
  como el plátano o la sombra del café) no suma. **Regla de la milpa** (corrección 15; pendiente de CU-P19): la milpa es
  **un** ciclo del cultivo «Milpa (maíz y frijol)» con coproductos; el ciclo asociado **no** se usa para el frijol de la
  milpa. **Base de reparto del asociado**: como no suma área, entra al reparto de la bolsa con el área que declara en
  `parcelas_de_ciclos` multiplicada por `factor_de_ocupacion` (0–1, por omisión 0: no recibe bolsa) y ese mismo factor
  rebaja la base del ciclo principal, para no repartir dos veces el mismo m² (§5.12). Para
  que dos registros simultáneos no pasen los dos, el caso de uso toma `pg_advisory_xact_lock(hashtext('cultivos.parcela:' ||
  parcela_id))` por cada parcela, en orden de id.
- **Uso**: la parcela debe tener en la fecha de siembra un uso `cultivo_anual` (ciclo anual) o `cultivo_permanente`
  (formación y campaña). Si no, error `parcela_sin_uso_de_cultivo` con el uso que tiene; el usuario lo cambia en Parcelas.
- **Avisos de Parcelas que Cultivos escucha** (los cuatro ya existen):
  - `parcela_por_inactivar` y `parcela_por_eliminar`: error `parcela_con_ciclo_abierto` (o con plantación vigente).
  - `uso_por_cerrar`: error si un ciclo abierto de esa parcela sigue después de `hasta`.
  - `superficie_por_cambiar`: error `area_sembrada_mayor_que_util` si los ciclos abiertos ya no caben.

### 3.4 Cómo entra cada costo (una sola puerta, C4 b)

| Origen | Quién lo registra | Qué guarda Cultivos | Contrapartida contable (§9.3) |
|---|---|---|---|
| Jornales de una labor | Cultivos (planilla de campo, CU-P2 a) | `labores.costo_de_jornales` = jornales × tarifa | `jornales_por_pagar` (pasivo que el pago en Bancos, Caja chica o Cuentas por liquidar cancela) |
| Insumo de bodega | Cultivos pide a Inventarios `registrar_salida_a_produccion` | `aplicaciones` con el documento y el costo que responde Inventarios | Inventario del tipo del artículo |
| Factura del Libro de compras (arrendamiento, flete, labor alquilada, insumo comprado para aplicar directo) | El libro; Cultivos solo **asigna** una parte o toda la línea | `asignaciones` con llave a la línea | `gasto_por_concepto` del concepto de la línea (reclasificación) |
| Movimiento de Bancos sin factura (pago a un no inscrito, flete pagado por transferencia) | Bancos; Cultivos solo asigna | `asignaciones` con llave al movimiento | `concepto_bancario` del concepto del movimiento (reclasificación) |
| Costo común de la finca | Asignación a la **bolsa** de la localidad (sin ciclo) y reparto mensual | `asignaciones` sin ciclo, `repartos` | Bolsa: `costos_agricolas_por_distribuir`; reparto: de la bolsa al ciclo y lo no sembrado a `costos_agricolas_no_absorbidos` |
| Depreciación del mes (plantación productiva o maquinaria propia) | Cultivos, con la depreciación del mes que da Activos fijos (orden `activos-fijos.depreciacion_del_mes`) | `cargos_por_depreciacion` (§5.11 b): plantación → su campaña abierta; maquinaria → bolsa de la localidad | Debe en proceso / en formación / bolsa; Haber `gasto_de_depreciacion` de la clase (reclasificación) |
| Renta en especie (si CU-P14 = a) | Cultivos, con el contrato de Parcelas | `asignaciones` con origen `renta_en_especie` (cantidad × valor de mercado, devengada por mes) | Debe en proceso / bolsa; Haber `renta_en_especie_por_pagar`; la entrega es una venta con factura por Ventas y cobros |
| Saldo inicial | Carga inicial | `costos_del_ciclo` con origen `saldo_inicial` | Apertura (Contabilidad pide el saldo por `saldos_de_auxiliares`) |

- **Jornales y doble conteo** (corrección 1 del contador): con `cultivos.jornales.origen = cultivos`, el jornal ya entra
  por la labor contra `jornales_por_pagar`, y su pago en Bancos o Caja chica **solo cancela el pasivo**. La bandeja **no**
  ofrece los movimientos cuyo concepto bancario está ligado al rol `jornales_por_pagar` (o `cargas_laborales_por_pagar`);
  `AsignarCosto` los rechaza con `movimiento_de_jornales_no_asignable` aunque lleguen por la API.
- **Fecha de la asignación** (corrección 2): por omisión es la **fecha del documento** (línea del libro) o **del
  movimiento** (Bancos), sin pasar de la fecha de cierre del ciclo (base de acumulación, NIIF Pymes 2.36 y 13.5). Si ese
  período contable (`contabilidad.estado_de_la_fecha`) o el mes de Inventarios ya está cerrado, se usa la **primera fecha
  abierta** y la respuesta trae el aviso `fecha_movida_a_periodo_abierto` con la fecha original. El reporte «Cultivos en
  proceso al cierre» lista aparte las líneas del período que siguen sin asignar (§13).
- **Aviso fijo en la bandeja** al asignar un movimiento de Bancos o una línea sin factura (corrección 3; texto, la regla no
  cambia): «Un costo sin factura o sin Factura Especial no es deducible del ISR. Si le pagó a un productor o trabajador no
  inscrito, debió emitir Factura Especial y retener IVA e ISR (Ley del IVA art. 52)».
- **Misma localidad** (S-2 b): si el documento de compra tiene localidad, solo se asigna a ciclos o a la bolsa de **esa**
  localidad (`asignacion_de_otra_localidad`). Un movimiento de Bancos sin localidad se asigna a cualquiera que el usuario
  vea.

- **Qué líneas del libro se pueden asignar**: las de un documento vigente que **no** entraron a Inventarios (sin
  movimiento de recepción vigente ni marca de inventario pendiente) ni se capitalizaron en Activos fijos (sin costo vigente),
  hasta su `costoDeLinea` (lo que ya incluye el IVA no acreditable). La suma de asignaciones vigentes de una línea no pasa
  de su costo (dominio, con la línea bloqueada por `for share` de su documento y un candado consultivo por línea).
- **Lo que no se asigna** (dictamen §3.1): administración general, ventas, intereses del crédito agrícola (sección 25.2:
  siempre gasto). Corrección 16 (recomendada, optativa; CU-P24): el concepto de gasto del Libro de compras (y el concepto
  bancario) lleva una marca `no_asignable_a_produccion boolean not null default false` y `AsignarCosto` **bloquea**
  (`concepto_no_asignable`). Sin la marca, queda el aviso por nombre.
- **Oyentes que no dependen de la localidad del operador** (S-1): si el libro anula o elimina un documento con líneas
  asignadas, Cultivos **rechaza** (escucha `libro-de-compras.documento_por_anular` y `…_por_eliminar`, como Inventarios):
  primero se anula la asignación. Igual con `bancos.movimiento_por_cambiar`. Quien anula la factura puede no ver la
  localidad del ciclo, así que el oyente **no** consulta las tablas con su RLS: llama a funciones `security definer`
  acotadas a `current_setting('app.empresa_id')`, sin `execute` para `public` (solo `arrancar_app`), que devuelven solo un
  conteo o los ids, sin montos:
  - `cultivos.asignaciones_vigentes_de_linea(linea_id uuid) returns integer`;
  - `cultivos.asignaciones_vigentes_de_movimiento(movimiento_id uuid) returns integer`;
  - `cultivos.aplicaciones_de_movimientos(ids uuid[]) returns table (aplicacion_id uuid, ciclo_id uuid, estado_del_ciclo text)`
    (para el recálculo).
  El mensaje del rechazo no nombra el ciclo ni su localidad («El documento tiene costos asignados en Cultivos; anule
  primero la asignación»).
- **La línea bloqueada**: `for share` exige `update` sobre la tabla y aplica sus políticas de `update` (PostgreSQL 16,
  cláusula de bloqueo). `arrancar_app` tiene `update` en `libro_de_compras.documentos`; el paso CU-5 lo confirma con una
  prueba. Si alguna vez se le quita, el candado consultivo por línea basta solo.

### 3.5 El auxiliar de costos

`costos_del_ciclo` es al ciclo lo que el kardex al artículo: **una fila por cada efecto**, con signo, que nunca se borra.
Toda pantalla y reporte de costos lee de ahí; las tablas de origen guardan el detalle.

| `origen` | Signo | Fila de origen |
|---|---|---|
| `saldo_inicial` | + | `ciclos` (carga) |
| `jornales` | + | `labores` |
| `insumos` | + | `aplicaciones` |
| `asignacion` | + | `asignaciones` |
| `reparto` | + | `lineas_de_reparto` |
| `depreciacion` | + | `cargos_por_depreciacion` (plantación a su campaña; la de maquinaria llega por el reparto de la bolsa) |
| `renta_en_especie` | + | `asignaciones` con ese origen (solo si CU-P14 = a) |
| `recalculo_de_insumos` | ± | `recalculos_de_insumos` (diferencia del recálculo de Inventarios mientras el ciclo está abierto) |
| `cosecha` | − | `cosechas` (costo provisional) |
| `perdida` | − | `perdidas` |
| `liquidacion` | ± | `cierres_de_ciclo` (diferencia entre lo real y lo provisional) |
| `traslado_a_activo` | − | `plantaciones` (formación → Activos fijos) |

Anular un origen agrega la **fila contraria** (no borra), con la fecha de la anulación. Un ciclo cerrado tiene saldo cero.

**Costo real** (corrección 14): la suma de las filas de **cargo** del auxiliar (`saldo_inicial`, `jornales`, `insumos`,
`asignacion`, `reparto`, `depreciacion`, `renta_en_especie`, `recalculo_de_insumos`, con sus reversas), **sin** restar
`perdida`, `cosecha` ni `traslado_a_activo`. Así la pérdida se resta una sola vez en la liquidación (§5.15).

### 3.6 Cosecha, costo provisional y cierre

1. **Registrar cosecha** (`entrada_de_produccion` en Inventarios): por renglón, artículo (un producto del cultivo),
   cantidad y unidad, calidad (texto corto: «primera», «segunda»), bodega y **lote del ciclo** (código = código del ciclo,
   creado la primera vez; CU-P7).
2. **Costo provisional** (CU-P6 a): `costo unitario = (costo acumulado + presupuesto pendiente) ÷ producción esperada
   pendiente`, en la unidad base del producto principal, con el presupuesto y la producción esperada del ciclo. Sin
   presupuesto o sin producción esperada, el costo acumulado a la fecha ÷ lo cosechado hasta la fecha. Lo calcula el
   dominio (`dominio/costo-provisional.ts`, puro, con pruebas) y se guarda: no se recalcula al cambiar el presupuesto.
   **Presupuesto pendiente** (corrección 13): `max(presupuesto total − costo real a la fecha, presupuesto de los meses
   posteriores a la fecha de la cosecha, 0)`. Es un costo estándar que se liquida al cierre (NIIF Pymes 13.16; LAT art. 41,
   «costo de producción»), aceptable solo si la liquidación se hace (R-4).
3. **Productos conjuntos** (CU-P10 b; validado por el contador, corrección 15, respuesta a §18.2): los **coproductos**
   (maíz y frijol de la milpa) se reparten el costo por su valor de referencia relativo **al momento de la separación** (el
   `precio_de_referencia` vigente en la fecha de la cosecha, que se copia al renglón; no el de hoy); los **subproductos**
   (rastrojo, broza) entran a su valor de referencia menos costos de venta, que **rebaja** el costo de los principales
   **solo si son de poca importancia** (NIIF Pymes 13.10). Si un subproducto deja de ser de poca importancia, se cambia su
   papel a `coproducto` en el catálogo (auditado). El dominio avisa (`subproducto_importante`) si el valor de los
   subproductos de una cosecha pasa del 10 % del total (umbral de aviso, no de regla).
4. **Cerrar el ciclo** (`CerrarCiclo`): suma el costo real (§3.5), resta lo provisional ya cosechado y las pérdidas, y la
   **diferencia** se manda a Inventarios con la orden nueva `inventarios.ajustar_costo_de_origen` (un costo adicional o una
   rebaja repartida por valor entre las entradas de producción del ciclo): Inventarios reparte entre lo que queda en bodega
   (`absorbido`) y lo ya vendido o consumido (`aResultados`), con el mismo motor de §7.5. Una formación se cierra **solo**
   al iniciar producción (traslado) o con pérdida total.
   - **Fecha del cierre** (corrección 13): por omisión, hoy; se acepta la de la **última cosecha** si cae en un período
     contable y un mes de Inventarios abiertos, para que la liquidación caiga en el mismo ejercicio que las ventas.
   - **Ciclos que cruzan el 31-dic con cosecha vendida**: `contabilidad.revisar_cierre` (o el reporte, si Contabilidad está
     apagada) avisa «Ciclo abierto con cosecha vendida: la diferencia del cierre caerá en el ejercicio siguiente».
   - **Deterioro** (corrección 9): con el modelo del costo, el ciclo y la cosecha se someten a deterioro (NIIF Pymes 34.8,
     13.19 y sección 27). La hoja de costo y «Cultivos en proceso al cierre» comparan `costo acumulado + presupuesto
     pendiente` contra `producción esperada × precio de referencia − costos de venta` y muestran **«Deterioro posible»**.
     Cultivos no ajusta: el ajuste es una partida de Contabilidad. Fiscalmente la provisión no es deducible hasta que la
     pérdida se realiza (diferencia temporaria, certeza M).
   - **Marco NIIF** (corrección 7): si el ejercicio de la fecha usa `niif_pymes` y Cultivos está activo, Contabilidad
     muestra en el cierre del ejercicio «La cosecha está al costo; para la NIIF hace falta un ajuste de cierre al valor
     razonable» (NIIF Pymes 34.9). El contador hace la partida manual hasta CT-14.
5. **Después del cierre**, un recálculo de Inventarios que cambie el costo de un insumo aplicado (compra con fecha
   anterior) **no** reabre el ciclo: la diferencia es **variación** (`variacion_de_produccion_agricola`), como en Producción
   (opción A del contador, §8.5 de Ventas y cobros). Mientras el ciclo está abierto, la diferencia entra al auxiliar
   (`recalculo_de_insumos`) y la absorbe la liquidación.
6. **Reabrir** (`ReabrirCiclo`, permiso propio): solo si la fecha del cierre está en un período contable abierto
   (`contabilidad.estado_de_la_fecha`, si Contabilidad está activa) y el mes de Inventarios está abierto; revierte el ajuste
   con `inventarios.anular_documento_de_origen`.

### 3.7 Plantación: de la formación a Activos fijos (C3 b)

- `IniciarProduccion` (fecha, vida útil propuesta por la clase): cierra el ciclo de formación, pide a Activos fijos la orden
  nueva `activos-fijos.recibir_activo_de_origen` (`{ modulo: 'cultivos', origenId: plantacionId, claseIncisoFiscal:
  'plantaciones', descripcion, localidadId, fechaDisponible, costoCentavos }` → `{ activoId }`), guarda `activo_fijo_id` y
  pasa la plantación a `en_produccion`. El auxiliar recibe `traslado_a_activo` por el saldo. Desde ahí, Activos fijos
  deprecia (contable y fiscal al 15 %).
- **Con Activos fijos apagado** (CU-P3): se rechaza con `requiere_activos_fijos` (recomendado), para no tener una plantación
  productiva sin depreciar.
- **Deshacer**: `AnularInicioDeProduccion` solo si Activos fijos acepta `activos-fijos.anular_activo_de_origen` (sin
  depreciación cerrada) y el período está abierto; reabre la formación.
- **Retirar** la plantación (renovación, zoca, plaga): Cultivos la marca `retirada` y pide `activos-fijos.dar_de_baja` (R-8
  de Activos fijos) con la causa. Sin ciclos de campaña abiertos.
- **Permisos de las órdenes** (S-8; pendiente de CU-P23): la orden a Activos fijos **no** revisa permisos de ese módulo;
  basta `cultivos.plantaciones.iniciar-produccion` o `.retirar`. A cambio: la auditoría y el evento de Activos fijos llevan
  `modulo_de_origen`, `origen_id` y el usuario; `activo_de_otro_modulo` impide editar el costo, anular o dar de baja desde
  Activos fijos. Lo mismo con las órdenes a Inventarios (sacar insumos y meter cosecha sin `inventarios.*.crear`): el
  documento queda con `modulo_de_origen = 'cultivos'` y solo Cultivos lo anula (S-21 de Inventarios).

### 3.8 Pérdidas del cultivo en pie (C6 b)

- Causa (`sequia`, `exceso_de_lluvia`, `granizo`, `helada`, `plaga`, `enfermedad`, `incendio`, `robo`, `otra` con detalle),
  fecha, parcelas y superficie afectada, **porcentaje del costo acumulado** que se da de baja (o monto escrito, con tope del
  saldo), documento de soporte (`acta_notarial`, `acta_de_la_sat`, `denuncia`, `informe_tecnico`, `ninguno`) y su archivo.
- El monto sale del ciclo (`perdida`) a gasto (`perdidas_agricolas`): es pérdida anormal, no costo de la cosecha (dictamen
  §3.1, sección 13.13).
- **Mermas normales** (corrección 11 a): las previstas en el rendimiento **no** son pérdida: se ven como menor rendimiento y
  siguen siendo costo de la cosecha. La pantalla lo dice: «Registre aquí solo lo anormal (siniestro). La merma normal ya
  está en el rendimiento esperado».
- **Aviso del IVA** (corrección 11 b y c; respuesta a §18.3, certeza B: la regla alcanza al cultivo en pie, porque es
  existencia en proceso, LAT art. 42 num. 3, y el IVA de los insumos aplicados ya se tomó como crédito). Sale cuando el
  soporte es `ninguno` **o solo** `informe_tecnico` (un informe técnico solo no cumple la Ley del IVA art. 3 num. 7). Para
  `robo` el soporte esperado es `denuncia`; para las demás causas, `acta_notarial` o `acta_de_la_sat`. Texto: «Sin acta
  notarial (sequía, granizo, plaga u otro caso fortuito) o sin denuncia (robo), la SAT puede tratar la pérdida como
  faltante gravado con IVA y negar su deducción en el ISR. Levante el acta pronto, con fotos y el informe del agrónomo como
  anexos». No bloquea (C6 b).
- **Anular una pérdida no borra el acta** (corrección 11 d; S-9): la pérdida anulada conserva `archivo_id`, no acepta acta
  nueva (`perdida_anulada`) y la anulación se audita con el DTO completo.
- **Pérdida total**: con 100 % se ofrece cerrar el ciclo en el mismo acto.

### 3.9 Jornales (CU-P2)

- La labor guarda **jornales** (días-persona, `numeric(8,2)`, en medios jornales) y la **tarifa** (por omisión, la variable
  de empresa `cultivos.jornales.tarifa_diaria`). Cambiarla exige `cultivos.costos.ver` (y `cultivos.labores.cambiar-tarifa`
  si CU-P21 = b); si llega `tarifa` sin permiso, `tarifa_sin_permiso` (400), nunca se ignora en silencio (S-4). El costo es
  jornales × tarifa. Opcionalmente, el detalle por trabajador (`trabajadores_de_labor`: nombre o tercero, DPI opcional
  como respaldo, jornales, monto) para el reporte de pago de la cuadrilla.
- **La tarifa** (respuesta del contador a §18.6, certeza M): es lo que de verdad se paga por jornal, **incluida** la parte
  proporcional de la bonificación incentivo de Q250 al mes (Decreto 37-2001), que es costo aunque no sea salario para las
  prestaciones. La ayuda de `tarifa_diaria` lo dice.
- **Cargas laborales** (corrección 6; **reemplazado por §22.1**, ver CU-P28): variable de empresa `cultivos.jornales.factor_de_carga_laboral`
  (porcentaje `numeric(5,2)`, 0 por omisión). Con planilla formal, la referencia es cuota patronal IGSS 10.67 %, IRTRA 1 %,
  INTECAP 1 %, aguinaldo 8.33 % (Decreto 76-78), bono 14 8.33 % (Decreto 42-92), vacaciones 4.17 % e indemnización 9.72 %
  (Código de Trabajo art. 82), todos de certeza M y aplicables solo a la parte salarial. La labor guarda
  `carga_laboral = round(costo_de_jornales × factor, 2)` (con la fila `jornales` del auxiliar por el total) y Contabilidad
  la acredita a `cargas_laborales_por_pagar` (provisión). Con factor 0, la ficha y la hoja de costo dicen «El costo del
  jornal no incluye cuotas ni prestaciones».
- Contablemente es un **devengo**: el ciclo contra `jornales_por_pagar`. El pago, hecho en Bancos, Caja chica o Cuentas
  por liquidar con un concepto ligado a ese mismo pasivo, lo cancela; el reporte «Jornales devengados y pagados» muestra la
  diferencia (si alguien paga con un concepto de gasto, el pasivo no baja y salta a la vista). Ese pago **no** es asignable
  en la bandeja (§3.4).
- Texto fijo en la pantalla (dictamen §5, corrección 6): «Un jornal pagado sin planilla registrada en el IGSS puede no ser
  deducible del ISR y no libera a la empresa de las cuotas ni de las prestaciones laborales». La ayuda añade: «La planilla
  de campo no sustituye el libro de salarios que exige el Código de Trabajo art. 102 al patrono con 10 o más
  trabajadores» (M).
- Cuando exista **Planilla**, la variable `cultivos.jornales.origen` (`cultivos` | `planilla`) cambia a `planilla`: la labor
  solo guarda cantidades y el costo lo asigna Planilla por una orden; nunca los dos (C4).

## 4. Cambios fuera del módulo

### 4.1 Inventarios (paso CU-0a; depende de VCJ-3 y REC-2)

- Usa lo que ya diseñaron VCJ-3 y REC-2: clases `salida_a_produccion` y `entrada_de_produccion`, columnas `modulo_de_origen`
  y `documento_de_origen_id` con el único parcial que hace idempotente la orden, `anular_documento_de_origen`, el aviso
  `inventarios.documento_por_anular` y la regla «un documento con origen solo lo anula su origen» (S-21).
- **Orden nueva** `inventarios.ajustar_costo_de_origen`: `{ modulo, documentoDeOrigenId (el cierre), fecha, entradas:
  documentoIds de entrada_de_produccion, montoCentavos con signo, base: 'valor' }` → `{ documentoId, repartos:
  [{ movimientoDeEntradaId, absorbidoCentavos, aResultadosCentavos }] }`. Crea un `costo_adicional` (monto positivo) o una
  `rebaja_de_costo` (negativo) con `modulo_de_origen`, reusando §7.5. Migración: el check de origen admite esas dos clases
  con origen.
- **Falla cerrada** (S-7): Inventarios comprueba que **cada** id de `entradas` existe, se ve con la RLS de la transacción,
  es `entrada_de_produccion` vigente, tiene `modulo_de_origen = modulo` y pertenece al mismo origen (Cultivos manda también
  `origenDeLasEntradas: cosechaIds` del ciclo, e Inventarios compara contra `documento_de_origen_id`). Si alguno falla o no
  se ve (bodega fuera del alcance del operador), error `entradas_de_origen_invalidas` y **ningún** ajuste parcial. Lo mismo
  `anular_documento_de_origen` (solo el documento cuyo `modulo_de_origen` y `documento_de_origen_id` coinciden). Pruebas
  negativas: documento de otro módulo, de otro ciclo y no visible. Consecuencia: cerrar un ciclo exige ver todas las bodegas
  donde entró su cosecha (el error lo explica sin nombrar las bodegas).
- **Lote**: la orden de entrada acepta `lote: { codigo }` y crea el lote si no existe (único `(articulo_id, upper(codigo))`).
  El artículo de cosecha debe manejar lotes si CU-P7 = a.
- **Contabilidad** (regla general, CU-0c): un documento de Inventarios con `modulo_de_origen` **no** se contabiliza desde el
  evento de Inventarios, sino desde el del origen (que trae los renglones con tipo de inventario y costo). Lo mismo para los
  recálculos de esos documentos: los contabiliza el origen.

### 4.2 Activos fijos (paso CU-0b)

- Columnas nuevas en `activos_fijos.activos`: `modulo_de_origen text null`, `origen_id uuid null` (sin llave, como Bancos),
  check «las dos o ninguna», único parcial `(empresa_id, modulo_de_origen, origen_id) where … not null and estado <>
  'anulado'` (idempotencia).
- Órdenes nuevas: `activos-fijos.recibir_activo_de_origen` (alta disponible con su costo y sin pasar por la bandeja del
  libro), `activos-fijos.anular_activo_de_origen` (solo sin depreciación cerrada) y `activos-fijos.dar_de_baja` (R-8, con
  `modulo_de_origen`). Un activo con origen no se anula ni se edita en costo desde Activos fijos (`activo_de_otro_modulo`).
- El evento `activos-fijos.activo_capitalizado` lleva `moduloDeOrigen`; Contabilidad no lo contabiliza si viene (§4.1).
- `anular_activo_de_origen` y `dar_de_baja` solo actúan si `modulo_de_origen` y `origen_id` coinciden con los del
  llamador (S-7), con pruebas negativas.
- **Orden nueva** `activos-fijos.depreciacion_del_mes` (`{ activoIds?, localidadId?, mes }` → `[{ activoId, claseIncisoFiscal,
  localidadId, montoCentavos, cerrada }]`, corrección 4): la depreciación contable del mes por activo, para que Cultivos la
  cargue. Si Activos fijos aún no calcula la del mes, responde `cerrada: false` y Cultivos no carga.

**Hecho en CU-0b (2026-12-02) y decisiones** (migración `activos-fijos/0013_cu_0b_origen`):

- **Tablas**: `activos.modulo_de_origen` y `origen_id` (check «las dos o ninguna», `modulo_de_origen` de 1 a 60), único parcial
  `activos_origen_unico (empresa_id, modulo_de_origen, origen_id) where modulo_de_origen is not null`. **Se quitó** `estado <>
  'anulado'` del único: un activo no tiene estado anulado; anular **borra** el activo (como `EliminarActivo`) y deja la
  auditoría `anular` con la ficha y los costos como estaban y el motivo, así que el origen puede volver a entregarse. Origen de
  costo nuevo `de_otro_modulo` (check `costos_origen` ampliado; clase de costo `construccion`, va al libro fiscal).
- **Órdenes** (`core/contratos/activos-fijos-origen.contratos.ts`, atendidas en `composicion/ordenes-de-origen.ts`, sin permisos
  de Activos fijos, CU-P23 a): `recibir_activo_de_origen` crea el activo del balance de la primera clase activa del inciso
  (siembra las clases sugeridas si la empresa aún no las tiene), con un solo costo, y lo pone «disponible para uso» en
  `fechaDisponible` con los parámetros de su clase; es **idempotente** por `(modulo, origenId)`. `anular_activo_de_origen`
  exige motivo, ningún cierre que haya usado sus tramos (`activo_con_libros_usados`), el mes del uso abierto y sin movimientos
  (traslados, mejoras, bajas, divisiones, componentes: `activo_con_movimientos`). `dar_de_baja` usa el mismo `RegistradorDeBajas`
  (acta numerada y cifras congeladas) con la opción interna `desdeOrigen`; rechaza `venta` y causas inventadas (`baja_invalida`).
- **Depreciación del mes** (`depreciacion_del_mes`): lee las cuotas **vigentes del libro contable**. Mes cerrado
  (`mes <= último cerrado`): `cerrada: true` con lo depreciado (0 si el activo no tuvo cuota). Mes sin cerrar: `cerrada: false` y
  `montoCentavos: 0` (no adelanta un cálculo que puede cambiar). Con `activoIds` responde un renglón por activo existente; sin
  ellos, uno por activo con cuota. `localidadId` filtra por la localidad del centro de costo de la cuota (la del activo si no hay).
- **Todo se busca por el módulo y el origen juntos** (S-7): con módulo ajeno, otro registro, un activo creado en Activos fijos o
  de otra empresa, las órdenes responden `no_encontrado` sin decir más (pruebas negativas en
  `pruebas-api/activos-fijos-origen.api.prueba.ts`).
- **Bloqueo `activo_de_otro_modulo`** (422) desde Activos fijos: eliminar, quitar de uso, sumar o anular costos (manual y
  capitalizar a un existente), registrar mejoras y cambiar el valor fiscal, dividir, dar de baja o vender, y anular la baja.
  Se deja permitido (a propósito): editar datos descriptivos, trasladar, marcar ocioso y revisar la estimación contable.
- **Evento**: `activos-fijos.activo_capitalizado` lleva `moduloDeOrigen` (`null` si nació en Activos fijos). Activos fijos aún
  publica con el publicador del bus (no el de `core.registro_de_eventos`): la migración al registro le toca a CT-0a.

- **Corrección tras la revisión (2026-12-02)**: `EliminarSaldoInicial` ahora exige `exigirSinOrigenAjeno` (`activo_de_otro_modulo`) y
  origen `saldo_inicial` (si no, `no_encontrado`), con prueba negativa en `activos-fijos-origen.api.prueba.ts`. Trazabilidad del origen
  (§3.7): `ActivoDto`/`ActivoFichaDto` exponen `moduloDeOrigen` y `origenId` (llegan al `anterior` de la auditoría `anular`) y el evento
  `activo_capitalizado` lleva `origenId`. El acta de `dar_de_baja` sigue sin ellos: pendiente, por conservador.

### 4.3 Contabilidad (paso CU-0c, y CU-CT con las reglas)

- `ROLES_DE_CUENTA` suma: `cultivos_en_proceso` (activo; llave: cultivo), `plantaciones_en_formacion` (activo; llave:
  cultivo), `jornales_por_pagar` (pasivo), `costos_agricolas_por_distribuir` (activo transitorio; llave: localidad),
  `perdidas_agricolas` (gasto), `variacion_de_produccion_agricola` (resultado), y por las revisiones del 2026-12-02:
  `costos_agricolas_no_absorbidos` (gasto; llave: localidad), `cargas_laborales_por_pagar` (pasivo de provisión; **se quitó en CU-CT-a**, ver `prestaciones_por_pagar` y `cuotas_patronales_por_pagar`),
  `ingresos_por_produccion_en_formacion` (ingreso; solo si CU-P13 = a) y `renta_en_especie_por_pagar` (pasivo; solo si
  CU-P14 = a). Cultivos responde `contabilidad.llaves_de_enlace` con sus cultivos y las localidades, y
  `contabilidad.saldos_de_auxiliares` con los saldos de los roles de balance.
- **Nombre y presentación** (corrección 8): el rol `cultivos_en_proceso` se documenta como «Activos biológicos corrientes
  (cultivo en pie; fiscal: producción en proceso, LAT art. 42 num. 3)» y `plantaciones_en_formacion` como «Plantaciones en
  desarrollo (activo biológico no corriente o PPE en construcción, sección 17)». Así se llaman en la semilla de cuentas.
- **Bolsa en cero al 31-dic** (corrección 5): `contabilidad.revisar_cierre` pregunta a Cultivos y avisa si
  `costos_agricolas_por_distribuir` tiene saldo; lo que queda se manda a `costos_agricolas_no_absorbidos` con un reparto de
  cierre (§5.12).
- **Aviso NIIF** (corrección 7, §3.6): en el cierre del ejercicio con marco `niif_pymes` y Cultivos activo.
- Regla general de §4.1 para documentos con origen (Inventarios y Activos fijos).
- Reglas de los eventos de Cultivos (§9.3) en `contabilidad/dominio/hechos/reglas/cultivos-*.ts` (paso CU-CT).

**Lo que se programó en CU-0c (2026-12-02) y difiere de la letra de este diseño o la completa:**

- **Roles**: los diez de arriba entran a `ROLES_DE_CUENTA` (con `ingresos_por_produccion_en_formacion` y `renta_en_especie_por_pagar`
  porque CU-P13 y CU-P14 se aceptaron con «a»; ambos `segunOperacion`). Migración `contabilidad/0014_cu0c_roles_de_cultivos`
  (solo amplía el check `enlaces_rol_valido`). Llaves: `Cultivo` en los dos de activo y `Localidad` en la bolsa y en lo no
  absorbido. Solo `cultivos_en_proceso`, `plantaciones_en_formacion` y `costos_agricolas_por_distribuir` son **de auxiliar**
  (Cultivos registra lo que los aumenta y lo que los extingue); `jornales_por_pagar`, `cargas_laborales_por_pagar` y
  `renta_en_especie_por_pagar` no, porque quien los cancela es Bancos, Caja chica o Ventas y cobros y el contador puede
  necesitar partida manual (CU-9 lo decidió: Cultivos solo responde los tres roles de auxiliar; ver «CU-9 hecho»).
- **Nombres NIIF**: no existe aún la plantilla de cuentas (CT-1p), así que los nombres de la corrección 8 viven en
  `DEFINICIONES_DE_ROLES` (lo que ve la pantalla de enlaces); cuando CT-1p siembre las cuentas debe usarlos.
- **Regla del origen**: `ReglaQueDejaAlOrigen` (decorador, `dominio/hechos/documento-con-origen.ts`) envuelve toda regla de un
  evento `inventarios.*` o `activos-fijos.*`: si los datos traen `moduloDeOrigen` con texto, el hecho queda `sin_partida`
  (también anulaciones y recálculos). Vale desde ya para las reglas de CT-5 y CT-11 sin que cada una lo recuerde. Supone que
  los eventos de esos módulos llevan el campo `moduloDeOrigen` (CU-0a y CU-0b lo agregan).
- **`revisar_cierre`** (`RevisorDelEjercicio`, solo diciembre y período 13): `bolsa_agricola_con_saldo` (aviso) cuando algún
  saldo del rol `costos_agricolas_por_distribuir` que informa Cultivos no es cero (usa la pregunta `saldos_de_auxiliares`, sin
  pregunta nueva), y `niif_cosecha_al_costo` (aviso) cuando el marco del ejercicio es `niif_pymes` y Cultivos está activo.
  Ninguno pide motivo.

### 4.4 Sin cambios (o solo los que piden CU-P14 y CU-P24)

Parcelas (ya tiene todo; si CU-P14 = a, distingue en el contrato `arrendamiento_en_especie` de `aparceria`), Libro de compras
y Bancos (Cultivos solo los lee y escucha sus avisos existentes; si CU-P24 = a, suman la marca `no_asignable_a_produccion`
en sus conceptos, paso CU-0d), Empresas
(Cultivos responde `empresas.revisar_cierre_de_carga` y escucha `fecha_de_inicio_por_cambiar`), Ventas y cobros (Cultivos
solo lee sus líneas de venta para la rentabilidad).

## 5. Datos (esquema `cultivos`)

Todas llevan `id` (`idPrimario`), `empresa_id` (FK a `core.empresas` on delete cascade), `...marcasDeTiempo` y
`...autoria`, y el único `<tabla>_id_empresa_unico (id, empresa_id)` como destino de llaves compuestas. Dinero en
`numeric(14,2)` (centavos enteros en el código); cantidades en `numeric(14,4)` en la unidad base del artículo (diezmilésimas);
superficies en `numeric(14,2)` m² (centésimas); costos unitarios en `numeric(15,6)`. Textos con `textoRecortado`. Anulación
con `restriccionesDeAnulacion` y `fechaDeAnulacionPosterior` (estado, `fecha_de_anulacion`, `anulado_en`, `anulado_por`,
`motivo_de_anulacion`). **RLS**: `politicaPorEmpresa()` en todas; las que llevan `localidad_id` suman
`politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')` (obligatoria, `for all` con `with check`).

**Revisiones del 2026-12-02 que valen para todo §5:**

- **Tablas hijas con localidad** (S-5): `trabajadores_de_labor`, `renglones_de_aplicacion`, `renglones_de_cosecha`,
  `perdidas_de_parcelas`, `recalculos_de_insumos` y `lineas_de_reparto` llevan `localidad_id uuid not null` con la llave
  compuesta al padre `(<padre>_id, empresa_id, localidad_id)` (el padre suma el único `(id, empresa_id, localidad_id)`) y
  la política de alcance. Así ningún reporte depende de unir el padre. Solo los catálogos, `datos_de_insumos` y
  `renglones_de_presupuesto` (que ya lleva localidad) quedan como se dijo.
- **Llaves compuestas con `empresa_id`** (S-13 a): toda llave hacia una tabla de la empresa es compuesta
  `(x_id, empresa_id) → (id, empresa_id)`: `movimiento_id` → `inventarios.movimientos` (`movimientos_id_empresa_unico`),
  `lote_id` → `inventarios.lotes` (`lotes_id_empresa_unico`), `concepto_de_gasto_id` (`conceptos_de_gasto_id_empresa_unico`),
  `bodega_id`, `articulo_id`, `rubro_id`, `tipo_de_labor_id` (únicos `(id, empresa_id)` de Cultivos) y `archivo_id` →
  `core.archivos` (`archivos_id_empresa_unico`). Una prueba recorre las llaves de `cultivos` y falla si alguna hacia una
  tabla con `empresa_id` no lo incluye.
- **`tercero_id`** (S-13 b): `terceros.terceros` no tiene único `(id, cuenta_id)`; la llave queda simple a `terceros.id` y
  el dominio **lee el tercero por la RLS** antes de guardar (`tercero_no_encontrado`). Pendiente anotado (§19): que
  Terceros sume `terceros_id_cuenta_unico` para poder poner la llave compuesta con `cuenta_id`.
- **Únicos que delatan** (S-13 c): `codigo_de_ciclo_repetido` y `codigo_de_plantacion_repetido` dicen solo «Ese código ya
  está en uso en la empresa», sin localidad ni otro dato.
- **Alcance de bodegas** (S-6; pendiente de CU-P22): con la recomendación, `aplicaciones` y `cosechas` suman
  `politicaPorAlcance(ALCANCE_DE_BODEGAS, 'bodega_id')` (como `inventarios.ajustes` y `conteos`) y sus renglones, que
  copian `bodega_id`, la misma.

### 5.1 `cultivos.cultivos`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `nombre` | text | no | 1–80; único normalizado por empresa |
| `clase` | text | no | `in ('anual','permanente','semipermanente')`; no se cambia con ciclos |
| `nombre_cientifico` | text | sí | 1–120 |
| `dias_de_ciclo` | smallint | sí | `between 1 and 3650`; propone la fecha de cosecha |
| `meses_de_formacion` | smallint | sí | `between 1 and 240`; solo para `permanente` y `semipermanente` (check); orientativo, solo avisa al iniciar producción (§3.2) |
| `activo` | boolean | no | `default true` |

Semilla perezosa al listar por primera vez (como los tipos de parcela): Maíz, Frijol, Milpa (maíz y frijol), Tabaco, Café,
Caña de azúcar, Cardamomo, Tomate, Chile pimiento, Papa, Aguacate, Plátano. Sin productos (los artículos son de la empresa).

### 5.2 `cultivos.variedades`

`cultivo_id` (FK compuesta a `cultivos`, on delete cascade), `nombre` 1–80 (único normalizado por cultivo), `activo`.
Único `(id, empresa_id, cultivo_id)` (para que el ciclo no mezcle variedad de otro cultivo).

### 5.3 `cultivos.productos_de_cultivo`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `cultivo_id` | uuid | no | FK compuesta a `cultivos` |
| `articulo_id` | uuid | no | FK compuesta `(articulo_id, empresa_id) → inventarios.articulos (id, empresa_id)`; índice |
| `papel` | text | no | `in ('principal','coproducto','subproducto')`; un solo `principal` por cultivo (único parcial) |
| `precio_de_referencia` | numeric(15,6) | sí | `> 0`, por unidad base; obligatorio para coproductos y subproductos (check) |
| `costos_de_venta_estimados` | numeric(5,2) | sí | `between 0 and 100` (%) para subproductos |

PK `(cultivo_id, articulo_id)`. El artículo debe ser de tipo `producto_terminado` (dominio). El precio de referencia se
actualiza a mano; `GuardarProductosDeCultivo` audita `corregir` con el antes y el después (papel y precio mueven el costo
de la cosecha, S-11 b). El renglón de cosecha **copia** el precio vigente (valor relativo al momento de la separación,
§3.6).

### 5.4 `cultivos.rubros` y `cultivos.tipos_de_labor`

- `rubros`: `nombre` 1–60 único; `orden smallint`; `activo`. Semilla: los diez de §3.1.
- `tipos_de_labor`: `nombre` 1–60 único; `rubro_id` (FK compuesta, obligatoria); `aplica_insumos boolean`; `es_cosecha
  boolean`; `activo`. Semilla: Preparación de suelo, Siembra, Resiembra, Fertilización, Fumigación, Control de malezas,
  Chapeo, Riego, Poda, Corte, Acarreo.

### 5.5 `cultivos.datos_de_insumos` (CU-P12)

PK `(articulo_id, empresa_id)` con FK compuesta a `inventarios.articulos`. `ingrediente_activo` text 1–120 nulo;
`registro` text 1–40 nulo; `dias_de_carencia smallint` nulo `between 0 and 365`; `dias_de_reingreso smallint` nulo
`between 0 and 30`; `categoria_toxicologica` text nulo `in ('ia','ib','ii','iii','iv','u')`; `dosis_por_hectarea
numeric(14,4)` nulo (unidad base). RLS: empresa. `GuardarDatosDeInsumo` audita `corregir` cuando cambia un dato que ya
existía (la carencia sostiene la inocuidad, S-11 b).

### 5.6 `cultivos.plantaciones`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `codigo` | text | no | 1–20, `^[A-Z0-9-]+$`; único por empresa |
| `localidad_id` | uuid | no | FK compuesta a `empresas.localidades (id, empresa_id)`; índice; alcance |
| `cultivo_id`, `variedad_id` | uuid | no / sí | FK compuestas; variedad del mismo cultivo por llave `(variedad_id, empresa_id, cultivo_id)`; el cultivo no es `anual` (dominio) |
| `fecha_de_siembra` | date | no | |
| `plantas` | integer | sí | `> 0` |
| `distanciamiento` | text | sí | 1–40 («2 × 1 m») |
| `estado` | text | no | `in ('en_formacion','en_produccion','retirada')` |
| `fecha_de_inicio_de_produccion` | date | sí | `(estado <> 'en_formacion') = (… is not null)`; `>= fecha_de_siembra` |
| `activo_fijo_id` | uuid | sí | FK compuesta a `activos_fijos.activos (id, empresa_id)` (`usaTablasDe`); índice parcial; obligatorio en `en_produccion` salvo carga inicial con la plantación ya en Activos fijos (dominio) |
| `fecha_de_retiro`, `causa_de_retiro` | date, text | sí | los dos con `retirada` |
| `observaciones` | text | sí | 1–500 |

Único `(id, empresa_id, localidad_id)` (destino de ciclos). `parcelas_de_plantaciones`: PK `(plantacion_id, parcela_id)`,
`empresa_id`, `localidad_id`, FK compuestas `(plantacion_id, empresa_id, localidad_id) → plantaciones` (cascade) y
`(parcela_id, empresa_id, localidad_id) → parcelas.parcelas (id, empresa_id, localidad_id)` (**la parcela es de la misma
localidad por llave**); `superficie_m2 numeric(14,2) not null > 0`. Índice `(parcela_id)`. RLS: empresa + alcance.

### 5.7 `cultivos.ciclos`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `codigo` | text | no | 1–20, `^[A-Z0-9-]+$`; único por empresa (es el código del lote de la cosecha) |
| `nombre` | text | no | 1–120 |
| `localidad_id` | uuid | no | FK compuesta a localidades; alcance |
| `clase` | text | no | `in ('anual','formacion','campana')` |
| `cultivo_id`, `variedad_id` | uuid | no / sí | Como en plantaciones |
| `plantacion_id` | uuid | sí | FK compuesta `(plantacion_id, empresa_id, localidad_id) → plantaciones`; check `(clase = 'anual') = (plantacion_id is null)`; único parcial `(plantacion_id) where clase = 'formacion' and estado <> 'anulado'` (una formación por plantación) |
| `asociado_a_ciclo_id` | uuid | sí | FK compuesta `(…, empresa_id, localidad_id) → ciclos`; `<> id` |
| `fecha_de_siembra_planeada`, `fecha_de_siembra` | date | no / sí | |
| `fecha_de_cosecha_esperada` | date | sí | `>= fecha_de_siembra_planeada` |
| `produccion_esperada` | numeric(14,4) | sí | `> 0`, en la unidad base del producto principal |
| `estado` | text | no | `in ('planificado','en_curso','cerrado','anulado')` + anulación completa |
| `fecha_de_cierre` | date | sí | `(estado = 'cerrado') = (… is not null)` |
| `saldo_inicial_en` | date | sí | Fecha de corte si viene de la carga inicial |
| `observaciones` | text | sí | 1–500 |

Únicos `(id, empresa_id, localidad_id)`. Índices `(empresa_id, localidad_id, estado)`, `(cultivo_id)`, `(plantacion_id)
where not null`. Una campaña exige plantación `en_produccion` en su fecha de siembra (dominio).

`parcelas_de_ciclos`: PK `(ciclo_id, parcela_id)`, `empresa_id`, `localidad_id`, FK compuestas a `ciclos` (cascade solo
mientras el ciclo esté `planificado`: el dominio no quita parcelas de un ciclo con costos) y a `parcelas.parcelas (id,
empresa_id, localidad_id)`; `area_sembrada_m2 numeric(14,2) not null > 0`; `cantidad_original numeric(16,4)`,
`unidad_original`, `varas_por_lado_de_cuerda` (como `parcelas.mediciones`); `factor_de_ocupacion numeric(3,2) not null default 1` (`between 0
and 1`; en un ciclo asociado, la parte del m² que ocupa para el reparto, §3.3). Índice `(parcela_id)`. RLS: empresa + alcance.
La llave a `ciclos` es **`no action`** (no cascade): `EliminarCiclo` borra primero sus parcelas en la misma transacción
(S-10 b).

### 5.8 `cultivos.renglones_de_presupuesto`

`ciclo_id`, `localidad_id` (FK compuesta a ciclos; alcance); `rubro_id` (FK); `tipo_de_labor_id` nulo; `articulo_id`
nulo (FK a `inventarios.articulos`); `concepto` text 1–120; `mes date` (check `extract(day from mes) = 1`); `cantidad
numeric(14,4)` nulo; `unidad` text 1–20 nulo; `costo_unitario numeric(15,6)` nulo; `monto numeric(14,2) not null >= 0`
(check: si hay cantidad y costo unitario, `monto = round(cantidad × costo_unitario, 2)`). Índice `(ciclo_id, mes)`. Se
editan y eliminan libremente mientras el ciclo no esté cerrado (no es contable); eliminar audita. Duplicar desde otro
ciclo (Prototype, `PLAN.md` §3.8) desplaza los meses según la fecha de siembra.

### 5.9 `cultivos.labores` y `cultivos.trabajadores_de_labor`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `numero` | integer | no | Correlativo por empresa y año (`Correlativos`); único |
| `ciclo_id`, `localidad_id` | uuid | no | FK compuesta a ciclos; alcance |
| `parcela_id` | uuid | sí | FK compuesta a `parcelas_de_ciclos (ciclo_id, parcela_id)`: solo una parcela del ciclo |
| `fecha` | date | no | `>= fecha de siembra planeada − 120 días` (dominio: preparación de suelo antes de sembrar) y no futura |
| `tipo_de_labor_id`, `rubro_id` | uuid | no | FK; el rubro se propone del tipo |
| `jornales` | numeric(8,2) | no | `>= 0`, múltiplo de 0.5 (check `jornales * 2 = trunc(jornales * 2)`) |
| `tarifa` | numeric(14,2) | sí | `>= 0`; `(jornales > 0) = (tarifa is not null)` |
| `costo_de_jornales` | numeric(14,2) | no | `= round(jornales × coalesce(tarifa, 0), 2)` (check) |
| `factor_de_carga_laboral` | numeric(5,2) | no | `default 0`, `between 0 and 100`; copia de la variable al registrar (§3.9) |
| `carga_laboral` | numeric(14,2) | no | `= round(costo_de_jornales × factor_de_carga_laboral / 100, 2)` (check) |
| `activo_fijo_id` | uuid | sí | Máquina (FK compuesta a `activos_fijos.activos`, `usaTablasDe`) |
| `horas_de_maquina` | numeric(8,2) | sí | `> 0`; los dos o ninguno |
| `area_trabajada_m2` | numeric(14,2) | sí | `> 0` |
| `observaciones` | text | sí | 1–300 |
| anulación completa | | | `vigente` / `anulada` |

`trabajadores_de_labor`: `labor_id`, `localidad_id` (FK compuesta `(labor_id, empresa_id, localidad_id)`, cascade), `tercero_id`
nulo (FK a `terceros.terceros`, el dominio lo lee por la RLS) o `nombre` text 1–120 (check: uno de los dos), `dpi` char(13)
nulo (objeto de valor `Dpi`; respaldo del pago, corrección 6), `jornales numeric(8,2) > 0`, `monto numeric(14,2)`. Check de
dominio: Σ jornales del detalle = jornales de la labor. RLS: empresa + alcance (S-5).

### 5.10 `cultivos.aplicaciones` y `cultivos.renglones_de_aplicacion`

`aplicaciones`: `numero`; `ciclo_id`, `localidad_id`; `labor_id` nulo (FK compuesta a labores, la labor de fumigar);
`parcela_id` nulo (como en labores); `fecha`; `bodega_id` (FK compuesta a `inventarios.bodegas`); `documento_de_inventario_id`
(FK compuesta a `inventarios.documentos (id, empresa_id)`, **no** nulo; único); `costo_total numeric(14,2)` (lo que
respondió Inventarios; **solo** lo cambia la función del recálculo, que deja su fila en `recalculos_de_insumos`, S-10 d);
`aplicador` text 1–120 nulo;
`responsable_tecnico` text 1–120 nulo; `area_tratada_m2` nulo; `carencia_hasta date` nulo (la mayor fecha + días de
carencia de sus renglones; la calcula el dominio); anulación completa.

`renglones_de_aplicacion`: `aplicacion_id`, `localidad_id`, `bodega_id` (FK compuesta al padre, cascade; S-5, S-6),
`articulo_id`, `lote_id` nulo (FK compuesta a `inventarios.lotes`), `cantidad
numeric(14,4) > 0`, `cantidad_original`, `unidad_original_id`, `movimiento_id` (FK a `inventarios.movimientos`, único),
`costo numeric(14,2)`, `dosis_por_hectarea numeric(14,4)` (calculada, informativa), `dias_de_carencia smallint` (copia).
Índices `(ciclo_id, fecha)`, `(articulo_id)`.

### 5.11 `cultivos.asignaciones`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `numero` | integer | no | Correlativo |
| `fecha` | date | no | **Corregido** (corrección 2): por omisión la del documento o del movimiento, sin pasar de la fecha de cierre del ciclo; si su período está cerrado, la primera fecha abierta (§3.4) |
| `fecha_del_origen` | date | no | Copia de la fecha del documento o del movimiento (para el reporte de lo no asignado y para explicar el corrimiento) |
| `localidad_id` | uuid | no | Alcance |
| `ciclo_id` | uuid | sí | FK compuesta `(ciclo_id, empresa_id, localidad_id)`; nulo = **bolsa común** de la localidad |
| `rubro_id` | uuid | no | |
| `origen` | text | no | `in ('linea_de_compra','movimiento_bancario')`; `'renta_en_especie'` solo si CU-P14 = a (con `contrato_id` FK compuesta a `parcelas.contratos`, `cantidad numeric(14,4)`, `articulo_id` y `valor_unitario numeric(15,6)`) |
| `linea_de_documento_id`, `documento_de_compra_id` | uuid | sí | FK compuesta a `libro_de_compras.lineas_de_documento (id, documento_id, empresa_id)`; `(origen = 'linea_de_compra') = (… is not null)` |
| `movimiento_bancario_id` | uuid | sí | FK compuesta a `bancos.movimientos (id, empresa_id)`; idem con `movimiento_bancario` |
| `monto` | numeric(14,2) | no | `> 0` |
| `concepto_de_gasto_id` | uuid | sí | Copia del concepto de la línea (para la reclasificación); FK al libro |
| `observaciones` | text | sí | 1–300 |
| anulación completa | | | |

Índices parciales `(linea_de_documento_id) where estado = 'vigente'`, `(movimiento_bancario_id) where …`, `(ciclo_id,
fecha)`, `(localidad_id, fecha) where ciclo_id is null` (bolsa). Regla de dominio: Σ vigente por línea ≤ `costoDeLinea`; por
movimiento ≤ su monto de egreso; movimiento con concepto ligado a `jornales_por_pagar` no se asigna; documento con
localidad solo a esa localidad (§3.4).

**CU-5de (hecho, 2026-12-22):** la renta en especie suma `forma_de_renta`, `periodicidad`, `porcentaje_de_cosecha`, `unidad`
y `una_vez_por_ciclo`, el check del ciclo obligatorio, el único por contrato y ciclo y dos índices. Detalle en «CU-5de: diseño de
datos (2026-12-22)».

### 5.11 b `cultivos.cargos_por_depreciacion` (corrección 4)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `activo_fijo_id` | uuid | no | FK compuesta a `activos_fijos.activos (id, empresa_id)`; índice |
| `mes` | date | no | Día 1 (check) |
| `localidad_id` | uuid | no | Alcance; la del activo |
| `ciclo_id` | uuid | sí | FK compuesta `(ciclo_id, empresa_id, localidad_id)`: la campaña abierta de la plantación; nulo = bolsa de la localidad (maquinaria) |
| `rubro_id` | uuid | no | FK compuesta; por omisión «Otros» (plantación) o «Preparación de tierra» (maquinaria), editable |
| `monto` | numeric(14,2) | no | `> 0`; ≤ la depreciación del mes que da `activos-fijos.depreciacion_del_mes` (dominio) |
| `forma` | text | no | `in ('automatica','manual')`: automática cuando la orden responde; manual con el activo y el mes como mínimo v1 |
| anulación completa | | | |

Único parcial `(empresa_id, activo_fijo_id, mes) where estado = 'vigente'`. RLS: empresa + alcance. Un activo que es la
plantación de una campaña abierta va a esa campaña; si en ese mes no hay campaña abierta, **no** se carga (queda gasto).
`RegistrarCargosDeDepreciacion` (localidad, mes) propone uno por activo de la localidad con su monto y el usuario
confirma. Privilegios como `asignaciones`.

### 5.12 `cultivos.repartos` y `cultivos.lineas_de_reparto`

`repartos`: `localidad_id`; `mes date` (día 1); `base` `in ('superficie_util_por_dias','solo_sembrado','manual')`; `de_cierre
boolean not null default false` (el de diciembre que vacía la bolsa); `monto numeric(14,2) > 0` (lo que había en la bolsa
de ese mes, o menos); `superficie_util_m2 numeric(14,2)` (la suma de la superficie útil de las parcelas de la localidad con
uso `cultivo_anual` o `cultivo_permanente` en el mes, por `parcelas.obtener_parcela_en_fecha`); `monto_no_absorbido
numeric(14,2) not null default 0 >= 0`; anulación completa. Check: Σ líneas + `monto_no_absorbido` = `monto` (dominio).
Único parcial `(empresa_id, localidad_id, mes) where estado = 'vigente' and not de_cierre`.

`lineas_de_reparto`: `reparto_id`, `localidad_id` (FK compuesta al padre, cascade; S-5), `ciclo_id` (misma localidad por
llave), `base_calculada numeric(18,4)` (m² sembrados × `factor_de_ocupacion` × días del ciclo en el mes), `monto
numeric(14,2) > 0`; último renglón absorbe el redondeo. Solo entran ciclos abiertos en el mes (y la formación también: su
parte se capitaliza).

**Base** (corrección 5, NIIF Pymes 13.9; pendiente de CU-P16): con `superficie_util_por_dias` (por omisión), cada ciclo
recibe `monto × base_del_ciclo ÷ (superficie útil × días del mes)` y la parte del área no sembrada es `monto_no_absorbido`,
que va a gasto (`costos_agricolas_no_absorbidos`). Con `solo_sembrado` (opción de gestión), el denominador es la suma de
las bases de los ciclos y la pantalla avisa «Esta base se aparta de la NIIF para las Pymes 13.9: el costo de la tierra en
descanso se carga a lo sembrado». **Al cierre del ejercicio**, lo que quede en la bolsa va a gasto con un reparto
`de_cierre` (todo a `monto_no_absorbido`); `costos_agricolas_por_distribuir` debe quedar en cero al 31-dic.

### 5.13 `cultivos.cosechas` y `cultivos.renglones_de_cosecha`

`cosechas`: `numero`; `ciclo_id`, `localidad_id`; `parcela_id` nulo; `fecha`; `bodega_id`; `documento_de_inventario_id`
(FK, único, no nulo); `costo_total numeric(14,2)` (provisional); `valuacion text not null default 'costo'` `in
('costo','valor_de_referencia')` (la segunda solo en un ciclo de formación, si CU-P13 = a: no deja fila en el auxiliar y
Contabilidad la acredita a `ingresos_por_produccion_en_formacion`); `aviso_de_carencia boolean` (se cosechó antes de
`carencia_hasta` de alguna aplicación vigente: queda marcado y sale en el reporte); anulación completa.

`renglones_de_cosecha`: `cosecha_id`, `localidad_id`, `bodega_id` (FK compuesta al padre, cascade; S-5, S-6); `articulo_id`
(debe ser producto del cultivo del ciclo, dominio); `papel` (copia); `precio_de_referencia numeric(15,6)` nulo (copia del
catálogo en la fecha, base del reparto conjunto, §3.6); `lote_id` (FK compuesta a `inventarios.lotes`); `cantidad
numeric(14,4) > 0`; `cantidad_original`, `unidad_original_id`; `calidad` text 1–40 nulo; `costo_unitario_provisional
numeric(15,6)`; `costo numeric(14,2)`; `movimiento_id` (FK compuesta a `inventarios.movimientos`, único). Índices
`(ciclo_id, fecha)`, `(articulo_id, lote_id)`.

### 5.14 `cultivos.perdidas`

`numero`; `ciclo_id`, `localidad_id`; `fecha`; `causa` (lista de §3.8) y `detalle` (obligatorio con `otra`);
`superficie_afectada_m2 numeric(14,2) > 0`; `porcentaje numeric(5,2)` nulo `between 0.01 and 100`; `monto numeric(14,2) >
0`; `soporte` `in ('acta_notarial','acta_de_la_sat','denuncia','informe_tecnico','ninguno')`; `referencia_del_soporte`
text 1–120 nulo; `archivo_id` uuid nulo con llave **compuesta** `(archivo_id, empresa_id) → core.archivos (id, empresa_id)`
(`archivos_id_empresa_unico`, A-9) y disparador `before insert or update of archivo_id` que exige `recurso_dueno =
'cultivos.perdidas'` (S-9 b); único parcial; `archivo_sha256 char(64)` nulo (copia, para la auditoría permanente, S-9 f);
anulación completa. `perdidas_de_parcelas` (PK `(perdida_id, parcela_id)`, `localidad_id`, FK compuesta al padre y a
`parcelas_de_ciclos`, `superficie_m2`; S-5).

**Acta** (S-9; paso CU-AR): se sube con `AdjuntadorDeDocumento` (`core/compartido/aplicacion/documento-adjunto.ts`) sobre
`DocumentosProtegidos` (PDF revisado por qpdf; fotos decodificadas y recodificadas por sharp, sin EXIF ni GPS), con
`limitarSubidas` (30/min por usuario) y el tope de tamaño del core; sin revisión propia. `GET …/:id/acta` sirve con
`DocumentoAdjuntoAbierto` (nombre armado por el servidor, `Content-Disposition: attachment`, `X-Content-Type-Options:
nosniff`), nunca por `/archivos/:id`. Subir o reemplazar audita `adjuntar`; quitar, `quitar`. Una pérdida `anulada` no
acepta acta nueva. **Reemplazo** (pendiente de CU-P25): `AdjuntadorDeDocumento` hoy borra el archivo anterior; con la
recomendación, si la pérdida está vigente con evento contabilizado, el archivo anterior **no** se borra (se desliga y queda
con `recurso_dueno` y su `sha256` en la auditoría permanente), y quitar el acta de una pérdida vigente queda prohibido
(solo reemplazar).

### 5.15 `cultivos.cierres_de_ciclo`

`ciclo_id`, `localidad_id`; `fecha`; `costo_real numeric(14,2)`; `costo_provisional numeric(14,2)`; `perdidas
numeric(14,2)`; `diferencia numeric(14,2)` (con signo; check `diferencia = costo_real − costo_provisional − perdidas`, donde
`costo_real` es la suma de los **cargos** del auxiliar sin restar pérdidas, §3.5, corrección 14);
`documento_de_inventario_id` nulo (el ajuste; nulo si la diferencia es cero o es una formación); `absorbido numeric(14,2)`,
`a_resultados numeric(14,2)` (lo que respondió Inventarios); `estado in ('vigente','revertido')` + anulación (la reapertura).
Único parcial `(ciclo_id) where estado = 'vigente'`.

### 5.16 `cultivos.costos_del_ciclo` (el auxiliar)

> Excepción: la reapertura de un cierre y la anulación del inicio de producción revierten en la fecha del hecho revertido, no en la de la anulación (CU-8, cuarta revisión y revisión del 2026-12-16).

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `ciclo_id`, `localidad_id` | uuid | no | FK compuesta; alcance |
| `fecha` | date | no | |
| `rubro_id` | uuid | sí | Nulo solo en `cosecha`, `perdida`, `liquidacion`, `traslado_a_activo` (check) |
| `origen` | text | no | Lista de §3.5 |
| `origen_id` | uuid | no | La fila de origen (sin llave: varias tablas, como `bancos.movimientos`) |
| `monto` | numeric(14,2) | no | `<> 0`, con signo según el origen (check por origen) |
| `es_reversa` | boolean | no | `default false`; la fila contraria de una anulación |
| `parcela_id` | uuid | sí | Para la rentabilidad por parcela |

Único `(origen, origen_id, es_reversa)` (idempotencia). Índices `(ciclo_id, fecha)`, `(empresa_id, localidad_id, fecha)`,
`(parcela_id) where not null`. **Sin `update` ni `delete`** para `arrancar_app` (§5.18). Costo por parcela: la fila sin
parcela se reparte entre las parcelas del ciclo por área sembrada (en la consulta del reporte, no en la tabla).

### 5.17 `cultivos.recalculos_de_insumos`

`aplicacion_id`, `localidad_id` (FK compuesta a la aplicación; S-5), `movimiento_id`, `evento_id` (del registro de eventos
del core; único con `movimiento_id`), `fecha`, `diferencia numeric(14,2)`, `tratamiento in ('al_ciclo','a_variacion')`,
`articulo_id` (para que Contabilidad use el inventario del tipo del insumo, §9.3). Guarda cada diferencia que llegó por
`inventarios.costo_recalculado` (§9.1).

**Escritura sin depender del operador** (S-1): quien registra la compra con fecha anterior puede no ver la localidad del
ciclo. El oyente lee con `cultivos.aplicaciones_de_movimientos(ids)` y escribe con
`cultivos.registrar_recalculo_de_insumo(aplicacion_id, movimiento_id, evento_id, fecha, diferencia)`, `security definer`,
acotada a `app.empresa_id`, sin `execute` para `public`: inserta solo la fila de `recalculos_de_insumos`, la fila del
auxiliar con origen `recalculo_de_insumos` (si el ciclo está abierto) y actualiza `aplicaciones.costo_total`; nada más.
Pruebas con un operador sin la localidad: la anulación de la factura se rechaza y el recálculo llega al auxiliar.

### 5.18 Privilegios (`RESTRICCIONES_DE_PRIVILEGIOS`, nuevo `restricciones-de-cultivos.ts`)

El módulo **clasifica todas sus tablas** (regla de `CLAUDE.md`):

| Tablas | Sin | `update` solo en |
|---|---|---|
| `costos_del_ciclo`, `recalculos_de_insumos`, `lineas_de_reparto`, `renglones_de_aplicacion`, `renglones_de_cosecha`, `trabajadores_de_labor`, `perdidas_de_parcelas` | `update`, `delete` | — |
| `labores`, `aplicaciones`, `asignaciones`, `cargos_por_depreciacion`, `repartos`, `cosechas`, `perdidas`, `cierres_de_ciclo` | `delete` | columnas de anulación (y `archivo_id`, `archivo_sha256` en pérdidas). `aplicaciones.costo_total` **no**: solo lo cambia la función del recálculo (S-10 d) |
| `ciclos`, `plantaciones` | **`delete`** | todas salvo `id`, `empresa_id`, `codigo`, `clase`, `localidad_id`, `cultivo_id` |
| Catálogos, `renglones_de_presupuesto`, `parcelas_de_ciclos`, `parcelas_de_plantaciones`, `datos_de_insumos` | — | — |

**Revisado por S-10:**

- (a) `clase`, `localidad_id` y `cultivo_id` de un ciclo **nunca** cambian (se mantiene la restricción): `EditarCiclo` no
  los acepta; si se equivocó, se elimina (planificado sin nada) o se anula y se crea otro.
- (b) `ciclos` y `plantaciones` quedan **sin `delete`** para `arrancar_app`: `EliminarCiclo` y `EliminarPlantacion` llaman a
  `cultivos.eliminar_ciclo(id)` / `cultivos.eliminar_plantacion(id)`, `security definer`, acotadas a `app.empresa_id` y a
  la localidad visible (revisan `ALCANCE_DE_LOCALIDADES` con las mismas funciones del alcance), que comprueban que no hay
  **ninguna** fila en el auxiliar, labores, aplicaciones, asignaciones, cargos, cosechas, pérdidas, cierres ni
  `renglones_de_presupuesto` con monto, y borran en orden `parcelas_de_ciclos` → presupuesto → ciclo. Todas las llaves
  desde tablas con costo hacia `ciclos`/`plantaciones` son `no action` (incluidas `costos_del_ciclo`, `cierres_de_ciclo`,
  `renglones_de_presupuesto` y `parcelas_de_ciclos`), y una prueba las recorre en el catálogo de PostgreSQL. Así un fallo
  futuro de una llave no borra historia contable.
- (c) `datos_de_insumos`, catálogos y presupuesto sin restricción: correcto (los cambios con efecto se auditan).
- (e) La prueba de privilegios (CU-3 y cada paso que sume tablas) cubre **todas** las tablas de esta tabla, no solo el
  auxiliar.

### 5.19 Migraciones y datos existentes

- `cultivos/migraciones/0000_cu1_catalogos`, `0001_cu2_plantaciones_y_ciclos`, `0002_cu3_labores_y_auxiliar`,
  `0003_cu4_aplicaciones`, `0004_cu5_asignaciones`, `0005_cu6_repartos`, `0006_cu7_cosechas_y_perdidas`,
  `0007_cu8_cierres`, `0008_cu6b_cargos_por_depreciacion`, y una `--custom` por paso para la auditoría permanente
  (`core.recursos_de_auditoria_permanente`: `cultivos.ciclos` (incluye cierres y reaperturas, S-11 c), `cultivos.plantaciones`,
  `cultivos.cosechas`, `cultivos.perdidas`, `cultivos.asignaciones`, `cultivos.repartos`, `cultivos.cargos-por-depreciacion`
  y `cultivos.aplicaciones`, S-11 e) y para las funciones `security definer` (§3.4, §5.17, §5.18) con su `revoke execute
  … from public` y `grant execute … to arrancar_app`.
- Inventarios (`00xx_cu0a_ajuste_de_origen`), Activos fijos (`00xx_cu0b_activos_de_origen`) y Contabilidad (roles en
  código, sin migración salvo que algún rol pida semilla de enlace).
- **No hay datos que convertir**: ni el esquema existe ni hay clientes. La prueba de llaves entre esquemas
  (`llaves-entre-esquemas.prueba.ts`) debe aceptar las de Cultivos hacia `parcelas` e `inventarios` (`dependeDe`) y hacia
  `libro_de_compras`, `bancos`, `activos_fijos` y `cuentas_por_cobrar` (`usaTablasDe`).

## 6. Reglas (un caso de uso por acción)

### 6.1 Catálogos

`CrearCultivo`, `EditarCultivo` (no cambia la clase con ciclos), `InactivarCultivo`/`ReactivarCultivo`, `EliminarCultivo`
(sin ciclos ni plantaciones; `cultivo_en_uso`), `GuardarProductosDeCultivo` (un principal; artículos de tipo
`producto_terminado`, activos; con lotes si CU-P7 = a), y lo mismo para variedades, rubros, tipos de labor y
`GuardarDatosDeInsumo`.

### 6.2 Plantaciones

`CrearPlantacion` (parcelas con uso `cultivo_permanente` en la fecha de siembra; abre su ciclo de formación salvo carga
inicial en producción), `EditarPlantacion` (datos descriptivos), `IniciarProduccion`, `AnularInicioDeProduccion`,
`RetirarPlantacion`, `EliminarPlantacion` (sin ciclos con movimientos).

### 6.3 Ciclos y presupuesto

`CrearCiclo` (§3.3), `EditarCiclo` (**nunca** cambia clase, localidad ni cultivo, S-10 a; las parcelas y áreas sí, con la
regla de área; con movimientos se audita `corregir` con las parcelas y el área de antes, S-11 b), `RegistrarSiembra` (fecha
real; pasa a `en_curso`; también lo hace la primera labor, aplicación o asignación), `AnularCiclo` (sin filas en el
auxiliar), `EliminarCiclo` (`planificado`, sin nada; por la función de §5.18), `CerrarCiclo` (§3.6: cosecha registrada o
pérdida total; ninguna aplicación o labor con fecha posterior; con la orden de ajuste; fecha por omisión hoy o la de la
última cosecha si su período está abierto; en una formación con cosechas a valor de referencia, estas no cuentan como
cosecha del cierre),
`ReabrirCiclo`, `GuardarRenglonDePresupuesto`, `EliminarRenglonDePresupuesto`, `CopiarPresupuesto` (desde otro ciclo),
`ImportarPresupuesto` (Excel).

### 6.4 Operación

- `RegistrarLabor` / `AnularLabor`: tarifa por omisión de configuración; si llega `tarifa` sin `cultivos.costos.ver` (y sin
  `cultivos.labores.cambiar-tarifa` si CU-P21 = b), error `tarifa_sin_permiso` (400), no se ignora (S-4). Copia el factor de
  carga laboral. Fila `jornales` en el auxiliar por `costo_de_jornales + carga_laboral`.
- `RegistrarAplicacion` / `AnularAplicacion`: pide `inventarios.registrar_salida_a_produccion` (`modulo: 'cultivos'`,
  `documentoDeOrigenId: aplicacionId`, bodega, renglones) con la RLS de la bodega del usuario (si no la ve, Inventarios
  responde «no encontrado»); guarda movimientos y costo; calcula dosis y carencia. Anular pide
  `inventarios.anular_documento_de_origen`.
- `AsignarCosto` / `AnularAsignacion`: §3.4. `ListarPorAsignar` (bandeja): líneas del libro de la empresa con saldo por
  asignar, filtradas por fecha, proveedor, concepto y localidad del documento si la tiene; movimientos de Bancos de egreso
  sin factura, **sin** los de conceptos ligados a `jornales_por_pagar` o `cargas_laborales_por_pagar` (corrección 1).
  **Permisos en el caso de uso** (S-2; `proteger` admite uno solo): además de `cultivos.asignaciones.*`, exigen
  `cultivos.costos.ver`; la parte del libro exige `libro-de-compras.documentos.ver` y la de Bancos `bancos.movimientos.ver`
  (con `sesion.puede`, por una vista tipo `VistaDelKardex`) salvo que CU-P20 = b. Sin el permiso del módulo dueño, esa
  parte de la bandeja no se ofrece y `AsignarCosto` responde `sin_permiso_del_origen` (403).
- `RegistrarCargosDeDepreciacion` / `AnularCargoDeDepreciacion` (§5.11 b), con los mismos permisos de costos.
- `RegistrarReparto` / `AnularReparto`: calcula la base (§5.12); pasar a `manual` o corregir montos exige `costos.ver` (S-4)
  y audita `corregir` con la propuesta y lo confirmado (S-11 b).
- `RegistrarCosecha` / `AnularCosecha` (Inventarios rechaza si la cosecha ya salió: `existencia_negativa`).
- `RegistrarPerdida` / `AnularPerdida` / `AdjuntarActa` / `QuitarActa`: `monto` escrito (en vez de porcentaje) exige
  `costos.ver` (`monto_sin_permiso`, S-4); el error `perdida_mayor_que_saldo` no lleva el saldo en `detalles` si el usuario
  no tiene `costos.ver` (S-3).

### 6.5 Validaciones comunes

- **Fecha**: no futura; no anterior a la fecha de inicio de la empresa salvo la carga inicial; en un mes de Inventarios
  cerrado lo rechaza Inventarios; si Contabilidad está activa y el período está cerrado, la anulación lo veta Contabilidad
  (§3.2 de su diseño).
- **Ciclo**: `en_curso` o `planificado` (que pasa a `en_curso`); nunca `cerrado` ni `anulado`.
- **Concurrencia**: cada caso de uso que escribe en el auxiliar bloquea el ciclo (`select … for update` en `ciclos`).

## 7. Cálculos (dominio puro, con pruebas)

| Archivo | Qué | Pruebas mínimas |
|---|---|---|
| `dominio/superficie.ts` | Conversión de unidades (copia de Parcelas) | Las de `diseno-parcelas.md` §7 |
| `dominio/area-disponible.ts` | Área libre de una parcela en un rango de fechas con ciclos abiertos y asociados | Traslapes en los bordes; asociado que no suma |
| `dominio/costo-provisional.ts` | §3.6 punto 2, en millonésimas con `BigInt` | Sin presupuesto; cosecha que pasa lo esperado; última cosecha |
| `dominio/reparto-conjunto.ts` | Coproductos por valor relativo; subproductos a valor neto que rebaja | Milpa maíz/frijol; café con broza; redondeo en el último |
| `dominio/reparto-de-bolsa.ts` | Superficie útil × días; parte no absorbida; `solo_sembrado`; asociado con factor | Ciclo que empieza a medio mes; ciclo cerrado a medio mes; media finca en descanso (la mitad a no absorbido); reparto de cierre; asociado con factor 0 y 0.5 |
| `dominio/liquidacion.ts` | Diferencia del cierre, con `costo_real` = cargos sin restar pérdidas | **Pérdida parcial que demuestra que no se resta dos veces**; cosecha sin costo acumulado |
| `dominio/presupuesto-pendiente.ts` | `max(total − real, meses posteriores, 0)` | Real que pasa el presupuesto; cosecha en el último mes |
| `dominio/deterioro.ts` | Costo + pendiente contra producción × precio − costos de venta | Sin precio de referencia (no avisa); justo en el límite |
| `dominio/fecha-de-asignacion.ts` | Fecha del origen acotada al cierre del ciclo y al primer período abierto | Factura de diciembre asignada en enero con diciembre abierto y cerrado |
| `dominio/rendimiento.ts` | Cantidad ÷ área en la unidad para mostrar (qq/mz, kg/ha) | Cuerdas de 25 y 40 varas |
| `dominio/rentabilidad.ts` | Realizada y estimada (§13) | Ciclo con todo vendido; con la mitad; sin precio de referencia |
| `dominio/carencia.ts` | Fecha hasta la que no se cosecha | Varios insumos; carencia cero |

## 8. Carga inicial (EM-2)

- **Ciclos en curso al corte**: Excel (Administración → Ciclos) con código, cultivo, localidad, parcelas y área, fechas,
  producción esperada y **costo acumulado al corte por rubro** → `ciclos.saldo_inicial_en` y filas `saldo_inicial`.
- **Plantaciones**: en formación con su costo acumulado (saldo inicial de su ciclo de formación) o en producción ligadas a un
  activo que ya existe en Activos fijos (selector).
- **Cosecha en bodega**: por los saldos iniciales de Inventarios (no es de Cultivos).
- **Jornales por pagar al corte**: Contabilidad (apertura); Cultivos no los guarda.
- Cultivos **responde** `empresas.revisar_cierre_de_carga` (avisos: ciclos en curso sin saldo inicial, plantaciones en
  producción sin activo) y `contabilidad.saldos_de_auxiliares` (saldo por rol y llave a la fecha), y **escucha**
  `empresas.fecha_de_inicio_por_cambiar` (rechaza si un saldo inicial queda con un corte que no es anterior a la fecha nueva o
  si quedan registros vigentes con costo antes de ella; CU-9d).

## 9. Integración (`core/contratos/cultivos.contratos.ts`)

### 9.1 Mediador

| Mensaje | Tipo | Cultivos | Para qué |
|---|---|---|---|
| `parcelas.obtener_parcela_en_fecha` | orden | pide | Uso y superficie útil |
| `parcelas.parcela_por_inactivar`, `parcela_por_eliminar`, `uso_por_cerrar`, `superficie_por_cambiar` | aviso | escucha | §3.3 |
| `inventarios.registrar_salida_a_produccion`, `registrar_entrada_de_produccion`, `anular_documento_de_origen` | orden | pide | Aplicaciones y cosechas (VCJ-3, REC-2) |
| `inventarios.ajustar_costo_de_origen` | orden | pide | Cierre (nueva, CU-0a) |
| `inventarios.documento_por_anular` | aviso | escucha | Mensaje claro («Anúlelo desde Cultivos»); la regla no depende de él (S-21) |
| `core.eventos_registrados` | aviso | escucha | Toma `inventarios.costo_recalculado` de documentos con origen `cultivos` **dentro** de la transacción (no se pierde): al ciclo si está abierto, a variación si está cerrado; publica `cultivos.insumos_recalculados`. Lee y escribe por funciones `security definer` (§5.17, S-1), no con la RLS del operador |
| `activos-fijos.recibir_activo_de_origen`, `anular_activo_de_origen`, `dar_de_baja` | orden | pide | Plantaciones (CU-0b) |
| `activos-fijos.depreciacion_del_mes` | orden | pide | Cargos por depreciación (CU-0b, corrección 4) |
| `libro-de-compras.documento_por_anular`, `documento_por_eliminar` | aviso | escucha | Rechaza con asignaciones vigentes, leyendo por la función `security definer` (S-1) |
| `bancos.movimiento_por_cambiar` | aviso | escucha | Idem |
| `contabilidad.estado_de_la_fecha` | orden | pide | Reabrir ciclo; fecha de la asignación y del cierre (§3.4, §3.6) |
| `contabilidad.revisar_cierre` | pregunta | responde | Bolsa con saldo al 31-dic; ciclos abiertos con cosecha vendida; marco NIIF con cosecha al costo |
| `contabilidad.llaves_de_enlace`, `saldos_de_auxiliares` | pregunta | responde | §4.3 |
| `empresas.revisar_cierre_de_carga` | pregunta | responde | §8 |

Si un módulo de `usaTablasDe` está apagado, su parte no se ofrece (bandeja del libro o de Bancos, máquina de Activos fijos) y
la ruta responde `requiere_<modulo>`; los avisos de un módulo apagado no llegan, por eso las llaves (`no action`) son la
protección real.

### 9.2 Eventos (por `PublicadorDeEventos`, dentro de la transacción; dinero en centavos)

Todos llevan `empresaId`, `localidadId`, `cicloId`, `cultivoId`, `claseDeCiclo` y `fecha`.

> Excepción: la reapertura de un cierre y la anulación del inicio de producción revierten en la fecha del hecho revertido, no en la de la anulación (CU-8, cuarta revisión y revisión del 2026-12-16). `CicloReabierto` sale con `cierre.fecha`; `InicioDeProduccionAnulado`, con la fecha del inicio.

| Evento | Datos propios |
|---|---|
| `cultivos.jornales_devengados` / `jornales_anulados` | `laborId`, `montoCentavos` (sin la carga), `jornalesSinIgssCentavos`, `prestacionesCentavos`, `cuotasPatronalesCentavos`, `cargaLaboralCentavos` |
| `cultivos.depreciacion_cargada` / `cargo_de_depreciacion_anulado` | `cargoId`, `activoFijoId`, `claseDeActivoId`, `aBolsa`, `montoCentavos` |
| `cultivos.insumos_aplicados` / `aplicacion_anulada` | `aplicacionId`, `documentoDeInventarioId`, renglones `{ movimientoId, articuloId, tipoDeInventario, costoCentavos, variacionCentavos }` |
| `cultivos.insumos_recalculados` | `aplicacionId`, `diferenciaCentavos`, `tratamiento` (`al_ciclo` / `a_variacion`) |
| `cultivos.costo_asignado` / `asignacion_anulada` | `asignacionId`, `origen`, `conceptoDeGastoId` o `conceptoBancarioId`, `fechaDelOrigen`, `aBolsa`, `montoCentavos`, `baseCentavos`, `ivaNoAcreditableCentavos` |
| `cultivos.reparto_registrado` / `reparto_anulado` | `repartoId`, `mes`, `deCierre`, `noAbsorbidoCentavos`, líneas `{ cicloId, cultivoId, claseDeCiclo, montoCentavos }` |
| `cultivos.cosecha_registrada` / `cosecha_anulada` | `cosechaId`, `documentoDeInventarioId`, `valuacion`, renglones con tipo de inventario y costo |
| `cultivos.perdida_registrada` / `perdida_anulada` | `perdidaId`, `causa`, `soporte`, `conActa`, `montoCentavos` |
| `cultivos.ciclo_cerrado` / `ciclo_reabierto` | `cierreId`, `diferenciaCentavos`, `absorbidoCentavos`, `aResultadosCentavos`, `documentoDeInventarioId` |
| `cultivos.plantacion_en_produccion` / `inicio_de_produccion_anulado` | `plantacionId`, `activoFijoId`, `claseDeActivoId`, `montoCentavos` |
| `cultivos.plantacion_retirada` | `plantacionId`, `activoFijoId`, `causa` |

### 9.3 Partidas que hará Contabilidad (paso CU-CT; las valida el contador)

| Evento | Debe | Haber |
|---|---|---|
| Jornales | `cultivos_en_proceso` (o `plantaciones_en_formacion` si es formación) por el jornal más su carga | `jornales_por_pagar` por el jornal (`montoCentavos`, sin la carga), `prestaciones_por_pagar` y `cuotas_patronales_por_pagar` (no se comparten con Planilla). **Hecho en CU-CT-a** |
| Cargo por depreciación | En proceso / en formación (plantación) o `costos_agricolas_por_distribuir` (maquinaria) | Con la `localidadId` del cargo; depende de dónde quedó el cierre del mes cargado (regla A/B/C de «CU-CT: cuarta revisión»): partida vigente del mismo ejercicio, gasto de depreciación de la clase del activo; de un ejercicio anterior, `otros_ingresos`; recogido por la apertura o sin cierre que lo explique, `apertura_por_regularizar`; con el hecho del cierre pendiente o con error, espera. **Hecho en CU-CT-a** |
| Insumos aplicados | En proceso / en formación | Inventario del tipo del artículo |
| Costo asignado a un ciclo | En proceso / en formación | `gasto_por_concepto` (concepto de la línea) o `concepto_bancario` por `baseCentavos`, e `iva_no_acreditable` por `ivaNoAcreditableCentavos`; el Haber depende de dónde quedó el origen (regla A/B/C de «CU-CT: hallazgos de la revisión»): partida vigente del mismo ejercicio, al gasto; de un ejercicio anterior, todo a `otros_ingresos`; recogido por la apertura, todo a `apertura_por_regularizar`; con el hecho del origen pendiente o con error, espera. **Hecho en CU-CT-a** |
| Costo asignado a la bolsa | `costos_agricolas_por_distribuir` | Idem |
| Reparto | En proceso / en formación por ciclo; `costos_agricolas_no_absorbidos` por la parte no sembrada y el de cierre | `costos_agricolas_por_distribuir`. **Hecho en CU-CT-a** |
| Cosecha | Inventario `producto_terminado` | `cultivos_en_proceso` |
| Cosecha de un ciclo de formación (si CU-P13 = a) | Inventario `producto_terminado` (valor de referencia − costos de venta) | `ingresos_por_produccion_en_formacion` |
| Pérdida | `perdidas_agricolas` (llave `con_acta` o `sin_acta`; por omisión la misma cuenta) | En proceso / en formación. Siempre a gasto; nunca genera sola un débito de IVA (queda como aviso). **Hecho en CU-CT-a** |
| Cierre con diferencia positiva | Inventario (absorbido) y, por lo salido (a resultados), **la cuenta del destino de cada salida**: costo de ventas por lo vendido; gasto o costo del destino por consumo interno o autoconsumo (corrección 18) | `cultivos_en_proceso` (al revés si es negativa) |
| Aplicación anulada | Inventario del tipo del insumo, por costo más variación | «En proceso» por el costo y variación por la variación; con variación negativa, al Debe («CU-CT: respuesta del representante»). **Hecho en CU-CT-b** |
| Cosecha con valuación `otros_ingresos` | Inventario del tipo del producto | `otros_ingresos_de_subproductos` (sin enlace, `otros_ingresos`). **Hecho en CU-CT-b**, con las otras dos valuaciones de la cosecha |
| Recálculo a variación | `variacion_de_produccion_agricola` | Inventario **del tipo del insumo recalculado** (no el de la cosecha; corrección 18), o al revés. En espera hasta CU-CT-c |
| Ajuste de división a variación / desde variación | Variación y «en proceso» del ciclo que cede, o «en proceso» del que recibe y variación; con monto negativo, al revés. **Hecho en CU-CT-a** | |
| Plantación en producción | `activo_fijo` (clase Plantaciones) | `plantaciones_en_formacion`. Es la única partida del traslado: la puesta en uso de Activos fijos de un activo con módulo de origen no lleva partida. **Hecho en CU-CT-b** |
| Plantación retirada | **Cultivos no hace partida**: la baja la contabiliza Activos fijos | — |
| Renta en especie (si CU-P14 = a) | En proceso / bolsa | `renta_en_especie_por_pagar`, con el arrendador (`arrendadorTerceroId`) como tercero (la entrega facturada por Ventas y cobros cancela el pasivo). **Hecho en CU-CT-a** |

Las anulaciones son la partida contraria con la fecha de la anulación. Los costos de venta de la cosecha los contabiliza la
regla de `salida_por_venta` (Ventas y cobros), no Cultivos.

Una excepción (CT-ORI-c, 2026-12-22): el inicio de producción que ya recogió la apertura de la contabilidad no se anula,
con Contabilidad activa o apagada (`diseno-contabilidad.md`, «CT-ORI-c: diseño de datos»).

## 10. Permisos, auditoría, errores y configuración

### 10.1 Permisos (PLAN §3.5; ninguno `soloSuperacceso`)

| Recurso | Permisos |
|---|---|
| Cultivos (con variedades y productos) | `cultivos.cultivos.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Rubros | `cultivos.rubros.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Tipos de labor | `cultivos.tipos-de-labor.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Datos de insumos | `cultivos.datos-de-insumos.ver`, `.editar`, `.importar`, `.exportar` |
| Plantaciones | `cultivos.plantaciones.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar`, `.iniciar-produccion` (incluye anularlo), `.retirar` |
| Ciclos | `cultivos.ciclos.ver`, `.crear`, `.editar` (presupuesto incluido), `.eliminar`, `.anular`, `.importar`, `.exportar`, `.cerrar`, `.reabrir`, **`.cargar-saldo-inicial`** (S-3: crea costo contable sin documento; lo exige el Excel de ciclos con costo al corte, además de `.importar` y `costos.ver`) |
| Labores | `cultivos.labores.ver`, `.crear`, `.anular`; `.cambiar-tarifa` si CU-P21 = b |
| Aplicaciones | `cultivos.aplicaciones.ver`, `.crear`, `.anular` |
| Asignaciones, cargos y repartos | `cultivos.asignaciones.ver`, `.crear`, `.anular`; `cultivos.cargos-por-depreciacion.ver`, `.crear`, `.anular`; `cultivos.repartos.ver`, `.crear`, `.anular` (todos exigen además `costos.ver` en el caso de uso, S-2 c) |
| Cosechas | `cultivos.cosechas.ver`, `.crear`, `.anular` |
| Pérdidas | `cultivos.perdidas.ver`, `.crear`, `.anular` (incluye adjuntar y reemplazar el acta) |
| Dinero | **`cultivos.costos.ver`** (CU-P9): sin él, los DTO de ciclos, labores, aplicaciones y cosechas salen sin montos ni tarifas y no se ven presupuesto, asignaciones, repartos, cierres ni rentabilidad |
| Reportes | `cultivos.reportes.ver`, `.exportar` (los de dinero exigen además `costos.ver`) |

Alcance: el de `empresas.localidades` (sin `recursosConAlcance` propio), más el de bodegas de Inventarios al aplicar y
cosechar (y en `aplicaciones`/`cosechas` si CU-P22 = a).

**`cultivos.costos.ver` ruta por ruta** (S-3). `proteger` exige un solo permiso: el segundo lo revisa el caso de uso. Cada
fila lleva una prueba con un usuario sin `costos.ver`.

| Ruta | Sin `costos.ver` |
|---|---|
| `GET /cultivos/ciclos`, `GET …/:id`, labores, aplicaciones, cosechas, pérdidas (listas y fichas) | Sale sin montos, tarifas, costos unitarios ni % del presupuesto (DTO recortado) |
| `GET …/:id/costos` (auxiliar), `GET/POST/DELETE …/presupuesto[/:renglonId]`, `…/presupuesto/copiar`, `…/presupuesto/importar` | 403 |
| `GET …/:id/cierre`, `POST …/:id/cerrar`, `…/reabrir` | Cerrar y reabrir se permiten con su permiso (no muestran montos); el detalle del cierre, 403 |
| Exportar ciclos | Sin columnas de costo; con `costo acumulado al corte` exige `costos.ver` |
| Importar ciclos con costo al corte | 403 si falta `costos.ver` o `.cargar-saldo-inicial` |
| `GET /cultivos/campo/recientes` | Sin % del presupuesto |
| `/cultivos/por-asignar`, asignaciones, cargos por depreciación, repartos (todo) | 403 |
| Reportes de dinero (hoja de costo, movimiento, en proceso al cierre, rentabilidad, jornales con montos) y su `…/exportar` | 403; jornales sin montos sí |
| `POST /cultivos/labores` con `tarifa`, `POST /cultivos/perdidas` con `monto`, reparto `manual` | 400 `tarifa_sin_permiso` / `monto_sin_permiso` |
| Errores con montos (`perdida_mayor_que_saldo`, `bolsa_sin_saldo`, `asignacion_mayor_que_la_linea`) | Mismo código, `detalles` sin montos ni porcentajes |
| Eventos | Llevan montos, pero no llegan al cliente |

### 10.2 Auditoría (en la unidad de trabajo; `core.auditoria` solo se agrega)

| Caso de uso | `recurso` | `accion` | `anterior` |
|---|---|---|---|
`anterior` es siempre el **DTO completo, con montos**, sin importar la vista del operador (S-11 a): el caso de uso lo arma
con el mapeador completo, no con el DTO recortado por `costos.ver`.

| Caso de uso | `recurso` | `accion` | `anterior` |
|---|---|---|---|
| Inactivar, reactivar, eliminar un catálogo; `GuardarProductosDeCultivo` (papel o precio) y `GuardarDatosDeInsumo` (dato que ya existía) | `cultivos.<plural>` | según la acción / `corregir` | DTO de antes y de después |
| Eliminar, anular plantación | `cultivos.plantaciones` | `eliminar` / `anular` | DTO con parcelas |
| Iniciar producción / anular el inicio de producción / retirar | `cultivos.plantaciones` | `cerrar` (cierra la formación) / `reabrir` (vuelve a formación) / `inactivar` (retiro, con la causa) | DTO con parcelas y el activo (S-11 d: acciones del catálogo `AccionAuditada`, sin sumar nuevas) |
| Eliminar, anular, cerrar, reabrir ciclo; quitar una parcela | `cultivos.ciclos` | `eliminar` / `anular` / `cerrar` / `reabrir` / `quitar` | DTO con parcelas y totales; en `cerrar` y `reabrir`, también el cierre (S-11 c: **el cierre se audita solo como `cultivos.ciclos`**; no existe el recurso `cultivos.cierres`) |
| Editar un ciclo con movimientos (parcelas o área) | `cultivos.ciclos` | `corregir` | Parcelas y área de antes |
| Eliminar un renglón de presupuesto | `cultivos.ciclos` | `eliminar` | El renglón |
| Anular labor, aplicación, asignación, cargo por depreciación, reparto, cosecha, pérdida | `cultivos.<plural>` | `anular` | DTO |
| Cambiar la tarifa por omisión o el monto de un reparto a `manual` | `cultivos.labores` / `cultivos.repartos` | `corregir` | Lo propuesto y lo confirmado |
| Subir o reemplazar el acta | `cultivos.perdidas` | `adjuntar` | DTO con el archivo anterior y su `sha256` |
| Quitar el acta de una pérdida (solo si CU-P25 lo permite) | `cultivos.perdidas` | `quitar` | DTO con el archivo y su `sha256` |

Permanentes: `cultivos.ciclos` (con cierres), `cultivos.plantaciones`, `cultivos.cosechas`, `cultivos.perdidas` (el acta
sostiene el IVA), `cultivos.asignaciones`, `cultivos.cargos-por-depreciacion` y `cultivos.repartos` (reclasifican gasto
contable) y `cultivos.aplicaciones` (registro fitosanitario para BPA) (S-11 e).

### 10.3 Errores nuevos (código propio, familias del core)

`DatoInvalido`: `codigo_de_ciclo_repetido`, `variedad_de_otro_cultivo`, `producto_no_es_del_cultivo`,
`articulo_sin_lotes`, `jornales_no_son_medios`, `tarifa_sin_permiso`, `monto_sin_permiso`, `soporte_otra_sin_detalle`,
`tercero_no_encontrado` (en realidad `RecursoNoEncontrado`), `codigo_de_plantacion_repetido`.
`AccesoDenegado` (403): `sin_permiso_del_origen`, `sin_permiso_de_costos`.
`ReglaDeNegocioInfringida` (nuevos por las revisiones): `movimiento_de_jornales_no_asignable`, `asignacion_de_otra_localidad`,
`concepto_no_asignable` (si CU-P24 = a), `cosecha_en_formacion` (si CU-P13 = b), `perdida_anulada`,
`depreciacion_no_disponible`, `cargo_de_depreciacion_repetido`, `campana_no_abierta_en_el_mes`,
`entradas_de_origen_invalidas` (Inventarios). Avisos (no errores): `fecha_movida_a_periodo_abierto`,
`subproducto_importante`, `deterioro_posible`, `perdida_sin_acta`, `meses_de_formacion_distintos`.
`ReglaDeNegocioInfringida`: `parcela_sin_uso_de_cultivo`, `area_sembrada_mayor_que_util`, `parcela_con_ciclo_abierto`,
`ciclo_no_abierto`, `ciclo_con_movimientos`, `ciclo_sin_cosecha`, `costos_posteriores_al_cierre`, `plantacion_no_productiva`,
`formacion_ya_abierta`, `asignacion_mayor_que_la_linea`, `linea_no_asignable` (inventariada o capitalizada),
`documento_con_asignaciones`, `movimiento_con_asignaciones`, `reparto_repetido`, `bolsa_sin_saldo`, `perdida_mayor_que_saldo`,
`activo_de_otro_modulo` (Activos fijos), `requiere_activos_fijos`, `requiere_libro_de_compras`, `requiere_bancos`,
`cultivo_en_uso`, `rubro_en_uso`, `tipo_de_labor_en_uso`. De CU-9d: `saldo_inicial_con_costo_salido` (reemplaza a
`saldo_inicial_con_movimientos`) y `fecha_de_inicio_con_costos_de_cultivos`.

### 10.4 Configuración (`configuracion.ts`; solo `empresa` e `instalacion`)

| Clave | Nivel | Por omisión | Para qué |
|---|---|---|---|
| `cultivos.jornales.tarifa_diaria` | empresa | sin valor (se exige al primer jornal con costo) | Propone la tarifa; texto de ayuda con el salario mínimo agrícola vigente y la bonificación (dictamen §5) |
| `cultivos.jornales.origen` | empresa | `cultivos` | `planilla` cuando exista Planilla (§3.9) |
| `cultivos.jornales.factor_de_carga_laboral` | empresa | `0` | **Reemplazada** por `factor_de_prestaciones`, `factor_de_cuotas_patronales`, `bonificacion_diaria`, `salario_minimo_agricola_diario` y `cuotas_de_referencia` (§22.1) |
| `cultivos.cosecha.valuacion` | empresa | `costo` | Reservada: `valor_razonable` en fase 2 (CU-P1) |
| `cultivos.cosecha.costo_provisional` | empresa | `estimado` | `estimado` (§3.6) o `acumulado` |
| `cultivos.reparto.base` | empresa | `superficie_util_por_dias` | Base por omisión del reparto; `solo_sembrado` con aviso de NIIF 13.9 (CU-P16) |
| `cultivos.carencia.bloquear_cosecha` | empresa | `false` | Con `true`, cosechar antes de la carencia es error y no aviso |
| `cultivos.presupuesto.porcentaje_de_desviacion` | empresa, instalación | `10` | Resalta rubros que se pasan |
| `cultivos.ciclos.dias_para_cerrar` | empresa, instalación | `60` | Aviso «Ciclo sin cerrar» tras la última cosecha |

## 11. API (todas con `proteger({ permiso })`; dinero y cantidades como texto)

| Método y ruta | Permiso |
|---|---|
| CRUD y Excel de `/cultivos/cultivos` (con `…/:id/variedades`, `…/:id/productos`), `/cultivos/rubros`, `/cultivos/tipos-de-labor`, `/cultivos/datos-de-insumos` | `cultivos.<plural>.*` |
| `GET/POST /cultivos/plantaciones`, `GET/PUT/DELETE …/:id`, `POST …/:id/iniciar-produccion`, `…/:id/anular-inicio`, `…/:id/retirar`, Excel | `cultivos.plantaciones.*` |
| `GET/POST /cultivos/ciclos` (filtros: localidad, cultivo, clase, estado, parcela, año), `GET/PUT/DELETE …/:id`, `POST …/:id/siembra`, `/anular`, `/cerrar`, `/reabrir`; `GET …/:id/costos` (auxiliar), `GET/POST/DELETE …/:id/presupuesto[/:renglonId]`, `POST …/:id/presupuesto/copiar`, `…/presupuesto/importar`; Excel de ciclos con saldo inicial | `cultivos.ciclos.*` (montos con `costos.ver`) |
| `GET /cultivos/ciclos/:cicloId/saldo-inicial` (CU-9d), `POST …/saldo-inicial`, `/corregir` y `/anular` | `cultivos.ciclos.cargar-saldo-inicial` y `cultivos.costos.ver` |
| `GET/POST /cultivos/labores`, `POST …/:id/anular`; `GET /cultivos/campo/recientes` (ciclos, tipos de labor y bodegas usados por el usuario en los últimos 30 días) | `cultivos.labores.*` |
| `GET/POST /cultivos/aplicaciones`, `POST …/:id/anular` | `cultivos.aplicaciones.*` |
| `GET /cultivos/por-asignar` (bandeja), `GET/POST /cultivos/asignaciones`, `POST …/:id/anular` | `cultivos.asignaciones.*` (+ `costos.ver` y el `.ver` del módulo dueño en el caso de uso, S-2) |
| `GET /cultivos/cargos-por-depreciacion/propuesta?localidad&mes`, `GET/POST /cultivos/cargos-por-depreciacion`, `POST …/:id/anular` | `cultivos.cargos-por-depreciacion.*` (+ `costos.ver`) |
| `GET /cultivos/repartos/propuesta?localidad&mes`, `GET/POST /cultivos/repartos`, `POST …/:id/anular` | `cultivos.repartos.*` (+ `costos.ver`) |
| `GET/POST /cultivos/cosechas`, `POST …/:id/anular` | `cultivos.cosechas.*` |
| `GET/POST /cultivos/perdidas`, `POST …/:id/anular`, `POST/GET/DELETE …/:id/acta` (multipart) | `cultivos.perdidas.*` |
| `GET /cultivos/reportes/<reporte>` y `…/exportar` | `cultivos.reportes.*` |

El acta usa `AdjuntadorDeDocumento` con `DocumentosProtegidos` (PDF con qpdf y fotos con sharp), `limitarSubidas` y
`recurso_dueno = 'cultivos.perdidas'`; se sirve con `DocumentoAdjuntoAbierto` y nunca por `/archivos/:id` (§5.14, S-9).
`GET /cultivos/campo/recientes` saca las bodegas solo de lo que la RLS de Inventarios deja ver (S-6). El segundo permiso
de cada ruta (`costos.ver`, `.cargar-saldo-inicial`, el del módulo dueño) lo revisa el caso de uso, porque `proteger`
admite uno solo (tabla de §10.1).

## 12. Cliente (`cliente/src/modulos/cultivos/`)

| Sección | Pantalla | Forma |
|---|---|---|
| Operación | **Campo** (inicio del módulo en el celular) | Cuatro botones grandes: Labor, Insumos, Cosecha, Pérdida. Debajo, los ciclos abiertos que el usuario usó hace poco como tarjetas (código, cultivo, parcelas, días desde la siembra, % del presupuesto si ve costos) |
| Operación | **Registrar labor** | Una columna: ciclo (el último, cambiable con buscador), fecha (hoy), tipo de labor en fichas con los 6 más usados, parcela (si el ciclo tiene más de una), jornales con botones −/+ de medio en medio, «Más datos» plegado (máquina y horas, área, trabajadores, observaciones). Guardar → aviso con el número y **«Otra igual»** (copia ciclo, tipo y fecha). Meta: 3 toques y un número |
| Operación | **Aplicar insumos** | Ciclo, bodega (la última), renglones artículo + cantidad + unidad con la dosis por manzana calculada en vivo y la carencia («No cosechar antes del 14/01»), aplicador. Puede salir de una labor de fumigación |
| Operación | **Registrar cosecha** | Ciclo, bodega, producto (el principal ya elegido), cantidad + unidad (qq), calidad; muestra lo cosechado acumulado y el rendimiento por manzana; aviso de carencia |
| Operación | **Registrar pérdida** | Ciclo, causa en fichas, parcelas y superficie, porcentaje, soporte y foto del acta. Texto «Registre aquí solo lo anormal…» y aviso del IVA si el soporte es `ninguno` o solo `informe_tecnico` (§3.8) |
| Operación | **Labores**, **Aplicaciones**, **Cosechas**, **Pérdidas** | Listas con filtros (ciclo, fecha, localidad) y anular |
| Operación | **Asignar costos** | Bandeja (como la de Activos fijos): líneas del libro y movimientos por asignar; elegir ciclo o «Bolsa de la finca», rubro y monto (todo o parte). Solo con `costos.ver`. Aviso fijo de deducibilidad (Ley del IVA art. 52, §3.4) y aviso cuando la fecha se corre al primer período abierto |
| Operación | **Cargos por depreciación** | Por localidad y mes: propuesta con la depreciación de cada activo (plantación → campaña; maquinaria → bolsa), confirmar |
| Operación | **Repartos** | Por localidad y mes: propuesta calculada (lo sembrado y lo no absorbido), editar y confirmar; aviso de NIIF 13.9 con `solo_sembrado` |
| Administración | **Ciclos** (con Excel) | Lista por localidad y estado; formulario en página (`CamposDeCiclo`) con parcelas y área (calculadora de superficie de Parcelas); ficha con pestañas Resumen (área, fechas, costo vs presupuesto, rendimiento, avisos), Presupuesto (tabla rubro × mes, copiar, importar), Costos (auxiliar por rubro y origen), Labores, Insumos, Cosechas, Pérdidas, Cierre |
| Administración | **Plantaciones** (con Excel) | Recurso completo; ficha con su formación, campañas y activo fijo |
| Administración | **Cultivos**, **Rubros**, **Tipos de labor**, **Datos de insumos** (con Excel) | Catálogos del generador; Cultivos con variedades y productos en la ficha |
| Reportes | §13 | Imprimir y exportar |

Notas: composables `usarCampo`, `usarRegistroDeLabor`, `usarCiclo`, `usarBandejaDeCostos`; lógica pura en
`edicion-de-labor.ts`, `edicion-de-presupuesto.ts`, `edicion-de-superficie.ts` (la de Parcelas) y `edicion-de-cosecha.ts`
con pruebas. El módulo **no funciona sin conexión** (el service worker no guarda datos): en el campo sin señal hay que
anotar y registrar después. Riesgo anotado en §15.

## 13. Reportes (sección Reportes: imprimir y exportar)

| Reporte | Contenido | Dictamen §8 |
|---|---|---|
| Hoja de costo del ciclo | Por rubro: presupuesto, real, diferencia, costo por manzana y por quintal; producción y rendimiento; «Deterioro posible» (§3.6); leyenda si el jornal no incluye cargas laborales | 1 |
| **Movimiento de activos biológicos al costo (NIIF Pymes 34.10)** | Por cultivo (clase de activo biológico): saldo inicial, costos por origen, cosechas, pérdidas, traslados a Activos fijos, saldo final; cuadra con el auxiliar y, con Contabilidad, con el Mayor | 2 |
| Cultivos en proceso al cierre | A una fecha: ciclo, parcelas, superficie, costo acumulado; para el Libro de inventarios y el reporte semestral (LAT art. 42 num. 3, «producción en proceso»). Aparte: **líneas del período sin asignar** (libro y Bancos, por fecha del origen), saldo de la bolsa, ciclos abiertos con cosecha vendida y «Deterioro posible» | 3 |
| Conciliación de insumos | Aplicado por ciclo contra salidas `salida_a_produccion` de Inventarios, por artículo y mes | 4 |
| Jornales | Por labor, ciclo, parcela y trabajador; devengados contra pagados (saldo de `jornales_por_pagar` si Contabilidad está activa) | 5 |
| Pérdidas con su soporte | Fecha, causa, monto, soporte y acta; las que no tienen acta, aparte | 6 |
| Rentabilidad | Por ciclo, parcela, cultivo y localidad: ingresos realizados (ventas de los lotes del ciclo, de Ventas y cobros), costo de lo vendido, margen realizado; existencia del lote × precio de referencia (estimado) aparte | 9 |
| Rendimientos | Cantidad por manzana o hectárea por ciclo, variedad, parcela y año | — |
| Registro de aplicaciones | Fecha, parcela, producto, ingrediente activo, dosis, aplicador, carencia; cosechas dentro de la carencia (para BPA y compradores) | §5 |

El reporte 7 (liquidaciones de beneficio e ingenio, anticipos) y el 8 (conciliación del valor razonable) son de fase 2.
La rentabilidad **realizada** necesita Ventas y cobros; sin él solo sale la estimada. **Ventas de otras cajas** (S-14;
pendiente de CU-P26): con la recomendación, la rentabilidad lee `cuentas_por_cobrar.lineas_de_venta` **con la RLS de
cajas** del usuario y advierte «Solo incluye las ventas de las cajas que usted ve» cuando no tiene todas.

**Alcance en los reportes** (S-5): las tablas hijas llevan `localidad_id` y su política, así que «Jornales por
trabajador», «Conciliación de insumos» y «Registro de aplicaciones» no muestran otras localidades aunque no unan al padre;
igual cada uno tiene su prueba con un usuario de una sola localidad.

## 14. Excel (según la sección del menú)

- **Administración** (importa y exporta, con permisos `.importar`/`.exportar`): cultivos (con productos por nombre de
  artículo), variedades, rubros, tipos de labor, datos de insumos, plantaciones (con parcelas por código), **ciclos** (con
  parcelas, área en la unidad escrita y costo acumulado al corte por rubro para la carga inicial) y **presupuesto** de un
  ciclo. Todo o nada, hasta 5,000 filas, por el mismo caso de uso que el formulario; referencias por código o nombre.
- **Presupuesto** (S-12 a): `POST …/:id/presupuesto/importar` usa el **mismo motor** de `core/intercambio` (5 MB,
  `ValidadorDeXlsx`, 5,000 filas, todo o nada, ensayo, 10 solicitudes por minuto por usuario) aunque no sea una ruta de
  `rutasDeIntercambio` (se registra con sus piezas); exige `cultivos.ciclos.importar` **y** `costos.ver`.
- **Ciclos con costo al corte**: además `.cargar-saldo-inicial` (§10.1).
- **Referencias fuera del alcance** (S-12 b): parcelas, artículos, terceros y localidades se buscan dentro de la RLS del
  operador; lo que no ve sale como «no existe» en su fila y columna, nunca como 42501 (500).
- **Exportar** (S-12 c): exceljs escribe celdas de texto (no fórmulas), así un nombre u observación que empieza con `=`,
  `+`, `-` o `@` no se ejecuta (CWE-1236). Si algún reporte se exporta en CSV, se neutralizan esos prefijos.
- **Operación** (labores, aplicaciones, cosechas, asignaciones, cargos, repartos, pérdidas): **sin Excel**.
- **Reportes**: imprimir y exportar.

## 15. Convivencia y riesgos

| # | Riesgo | Mitigación |
|---|---|---|
| R-1 | Doble conteo (jornal pagado como gasto y devengado en la labor; insumo comprado como gasto y además aplicado de bodega) | Una sola puerta por costo (§3.4); la línea inventariada no es asignable; el pago de jornales (concepto ligado a `jornales_por_pagar`) no es asignable; reporte de jornales devengados y pagados |
| R-2 | Inventarios sin VCJ-3 ni REC-2 | CU-4 y CU-7 dependen de REC-2; CU-1 a CU-3 y CU-5 no |
| R-3 | Recálculo de Inventarios perdido | Se toma de `core.eventos_registrados` dentro de la transacción, no del bus |
| R-4 | Ciclo que nunca se cierra | Aviso a los `dias_para_cerrar`; el reporte de cultivos en proceso lo muestra |
| R-5 | Sin conexión en el campo | La app no guarda datos sin conexión (decisión de `CLAUDE.md`). Registro rápido para cargar al volver; «Otra igual» y fecha editable |
| R-6 | Volumen: miles de labores por finca y año | Índices `(ciclo_id, fecha)`; el auxiliar se suma por ciclo con índice; sin cachés |
| R-7 | Cambio de régimen o marco a mitad del ciclo | Cultivos no depende de ninguno: el costo llega resuelto |
| R-8 | Ganadería consume maíz de un ciclo | Será salida de Inventarios con origen `ganaderia` (traslado interno al costo, dictamen §4); Cultivos no interviene |
| R-8 b | Retiro de cosecha para el dueño o su familia (corrección 19; no es de Cultivos) | Es hecho generador del IVA (Ley del IVA art. 3 num. 6): va por **Ventas y cobros con factura**, no como `consumo_interno` de Inventarios. La milpa propia que se da al ganado propio sí es traslado al costo (R-8) |
| R-10 | Oyente o reporte que corre con la RLS de un operador sin la localidad (S-1, S-5) | Funciones `security definer` acotadas para los oyentes; `localidad_id` en las tablas hijas; pruebas con un usuario de una sola localidad |
| R-11 | Costo subvaluado por depreciación o renta en especie que no entran | Cargos por depreciación en v1 (§5.11 b); renta en especie según CU-P14, con aviso si queda fuera |
| R-12 | Bolsa con saldo al 31-dic o costo inflado por tierra en descanso | Reparto sobre superficie útil y reparto de cierre (§5.12); aviso en `revisar_cierre` |
| R-9 | Dos empresas de la cuenta con la misma finca | Cada una sus ciclos (como Parcelas PA-14) |

## 16. Pasos (un commit cada uno; servidor y cliente por separado, con pruebas)

**«Depende de»** = pasos que deben estar en `main`. **«Espera»** = respuesta del usuario (§17) o validación del contador
(§18) sin la cual el paso no se cierra.

| Paso | Qué | Quién | Depende de | Espera |
|---|---|---|---|---|
| **CU-0a** | Inventarios: orden `ajustar_costo_de_origen`, lote en la entrada de producción, check de origen en costo adicional y rebaja; pruebas de reparto absorbido/a resultados con origen | backend | REC-2 (y VCJ-3) | — |
| **CU-0b** | Activos fijos: columnas de origen, `recibir_activo_de_origen`, `anular_activo_de_origen`, `dar_de_baja` (R-8), `depreciacion_del_mes`, bloqueo `activo_de_otro_modulo`; evento con `moduloDeOrigen`; pruebas negativas de origen (S-7) | backend | AF en `main` | CU-P3, CU-P17, CU-P23 |
| **CU-0c** | Contabilidad: roles nuevos (incluidos `costos_agricolas_no_absorbidos`, `prestaciones_por_pagar` y `cuotas_patronales_por_pagar`, §22.1), nombres NIIF en la semilla, regla «el documento con origen lo contabiliza su origen», aviso del marco NIIF y de la bolsa en `revisar_cierre` | backend | CT en `main` | — |
| **CU-0b** | **Hecho (2026-12-02; decisiones en §4.2).** Activos fijos: columnas de origen, `recibir_activo_de_origen`, `anular_activo_de_origen`, `dar_de_baja` (R-8), `depreciacion_del_mes`, bloqueo `activo_de_otro_modulo`; evento con `moduloDeOrigen`; pruebas negativas de origen (S-7) | backend | AF en `main` | CU-P3, CU-P17, CU-P23 |
| **CU-0c** | Contabilidad: roles nuevos (incluidos `costos_agricolas_no_absorbidos` y `cargas_laborales_por_pagar`), nombres NIIF en la semilla, regla «el documento con origen lo contabiliza su origen», aviso del marco NIIF y de la bolsa en `revisar_cierre` | backend | CT en `main` | — |
| **CU-0c** (**hecho** 2026-12-02: decisiones en §4.3) | Contabilidad: roles nuevos (incluidos `costos_agricolas_no_absorbidos` y `cargas_laborales_por_pagar`), nombres NIIF en la semilla, regla «el documento con origen lo contabiliza su origen», aviso del marco NIIF y de la bolsa en `revisar_cierre` | backend | CT en `main` | — |
| CU-0d | Libro de compras y Bancos: marca `no_asignable_a_produccion` en los conceptos | backend | — | CU-P24 |
| **CU-1** | Esqueleto `cultivos` (`dependeDe`, `usaTablasDe`), configuración (con los factores de §22.1), permisos, catálogos (`0000`) con semillas (Papaya, rubros y tipos de labor de §22.4), `tratamiento_de_siembra`, destinos, productos con destino, `cuenta_en_produccion` y merma, **jornaleros**, datos de insumos, Excel, `restricciones-de-cultivos.ts`; prueba de llaves entre esquemas | backend | — | CU-P4, CU-P27, CU-P28 |
| CU-1c | Catálogos (generador), Cultivos con variedades, productos y tratamiento; Destinos y Jornaleros (§22.8) | frontend | CU-1 | — |
| **CU-2** | Plantaciones, ciclos (con clase `productivo`, `destino_id` y `dividido_de_ciclo_id`, §22.2 y §22.3), parcelas de ciclos, presupuesto (`0001`); área y uso con la orden de Parcelas, candado por parcela, los cuatro avisos de Parcelas; copiar e importar presupuesto; Excel de ciclos y plantaciones (sin saldo inicial); pruebas de concurrencia (dos ciclos a la vez en la misma parcela) | backend | CU-1 | CU-P10 (productos) |
| **CU-0d** (hecho 2026-12-02) | Libro de compras y Bancos: marca `no_asignable_a_produccion` en los conceptos | backend | — | CU-P24 = a (aceptada) |
| **CU-1** | Esqueleto `cultivos` (`dependeDe`, `usaTablasDe`), configuración, permisos, catálogos (`0000`) con semillas, datos de insumos, Excel, `restricciones-de-cultivos.ts`; prueba de llaves entre esquemas | backend | — | CU-P4 |
| CU-1c | Catálogos (generador), Cultivos con variedades y productos | frontend | CU-1 | — |
| **CU-2** | Plantaciones, ciclos, parcelas de ciclos, presupuesto (`0001`); área y uso con la orden de Parcelas, candado por parcela, los cuatro avisos de Parcelas; copiar e importar presupuesto; Excel de ciclos y plantaciones (sin saldo inicial); pruebas de concurrencia (dos ciclos a la vez en la misma parcela) | backend | CU-1 | CU-P10 (productos) |
| **CU-1** | **Hecho (servidor, 2026-12-08; decisiones al final).** Esqueleto `cultivos` (`dependeDe`, `usaTablasDe`), configuración (con los factores de §22.1), permisos, catálogos (`0000`) con semillas (Papaya, rubros y tipos de labor de §22.4), `tratamiento_de_siembra`, destinos, productos con destino, `cuenta_en_produccion` y merma, **jornaleros**, datos de insumos, Excel, `restricciones-de-cultivos.ts`; prueba de llaves entre esquemas | backend | — | CU-P4, CU-P27, CU-P28 |
| CU-1c | **Hecho (2026-12-09; decisiones al final).** Catálogos (generador), Cultivos con variedades, productos y tratamiento; Destinos y Jornaleros (§22.8) | frontend | CU-1 | — |
| **CU-2** | Plantaciones, ciclos (con clase `productivo`, `destino_id` y `dividido_de_ciclo_id`, §22.2 y §22.3), parcelas de ciclos, presupuesto (`0001`); área y uso con la orden de Parcelas, candado por parcela, los cuatro avisos de Parcelas; copiar e importar presupuesto; Excel de ciclos y plantaciones (sin saldo inicial); `cultivo_en_uso` y `destino_en_uso` con plantaciones y ciclos; pruebas de concurrencia (dos ciclos a la vez en la misma parcela) | backend | CU-1 | CU-P10 (productos) |
| CU-2c | **Hecho (2026-12-09; decisiones al final).** Plantaciones y Ciclos (lista, formulario con calculadora de superficie, ficha con Resumen y Presupuesto) | frontend | CU-2, CU-1c | — |
| **CU-3** | Auxiliar `costos_del_ciclo` (único con `ciclo_id`, §22.3), labores (prestaciones y cuotas sobre el salario sin bonificación, jornales en el IGSS, avisos de §22.1) y trabajadores con jornalero, afiliación y `localidad_id` (`0002`), eventos de jornales, `GET /campo/recientes`; tabla de `costos.ver` ruta por ruta (§10.1) con su prueba; funciones de eliminar ciclo y plantación; prueba de privilegios de **todas** las tablas de §5.18; `tipo_de_labor_en_uso` y `jornalero_en_uso` con las labores | backend | CU-2 | CU-P2, CU-P9, CU-P21, CU-P28 |
| CU-3c | **Hecho (2026-12-09; decisiones al final).** Campo y Registrar labor (celular, con jornales en el IGSS y jornaleros, §22.8), lista de labores, pestañas Labores y Costos | frontend | CU-3, CU-2c | — |
| **CU-4** | Aplicaciones (`0003`) con las órdenes de Inventarios, carencia, escucha de `core.eventos_registrados` (recálculos) por las funciones `security definer` e `inventarios.documento_por_anular`; prueba con un operador sin la localidad (S-1) | backend | CU-3, REC-2 | CU-P12, CU-P22 |
| CU-4c | **Hecho (2026-12-09; decisiones al final).** Aplicar insumos y lista, pestaña Insumos del ciclo | frontend | CU-4, CU-3c | — |
| **CU-5** | Asignaciones y bandeja (`0004`) con fecha del origen, misma localidad, sin pagos de jornales, permisos del módulo dueño; avisos del libro y de Bancos por funciones `security definer` (prueba con un operador sin la localidad); `requiere_*` con los módulos apagados | backend | CU-3 | CU-P20 |
| **CU-5d** | **Hecho (servidor, 2026-12-09; decisiones al final).** Renta en especie (CU-P14 = a): origen `renta_en_especie` en `asignaciones` (`contrato_id` FK compuesta a `parcelas.contratos`, `cantidad`, `articulo_id`, `valor_unitario`), devengo mensual valuado a mercado, `renta_en_especie_por_pagar` y el aviso de R-11 en los costos del ciclo mientras no esté (parcela con contrato en especie: «el costo de este ciclo no incluye la renta en especie») | backend | CU-5, CU-0c | CU-P14 |
| **CU-5dc** | **Hecho (2026-12-14; decisiones al final).** Pantalla de la renta en especie, corregida con la respuesta del 2026-12-14 (vida del ciclo, porcentaje y «por cosecha» por ciclo, artículo, prórroga) | frontend | CU-5d, CU-5c | CU-P14 |
| CU-5de | **Hecho en el servidor.** La revisión de `arquitecto-de-datos` (punto 5 de la respuesta del 2026-12-23) salió «unir», sin nada alto ni medio; sus migraciones quedan como `0062`, `0063` y Parcelas `0007`. A CU-5dp: índice por `contrato_id` en `ajustes_de_renta_al_cerrar` y quitar `cosechado_del_articulo_por_fecha`, sin uso. Programado en el servidor (2026-12-23; «CU-5de hecho» y las respuestas del representante del 2026-12-22 y 2026-12-23). Renta en especie, lo que falta de la respuesta del 2026-12-14: en la base, el check «ciclo obligatorio» con porcentaje y `por_cosecha` y el único `(contrato_id, ciclo_id)` en porcentaje con `a_la_cosecha` (hoy lo hace el dominio bajo el candado del contrato, porque `asignaciones` no guarda la forma de renta; lo planifica `arquitecto-de-datos`); `parcelas.contratos.articulo_id` (v2) con llave a `inventarios.articulos` en `usaTablasDe` para comparar unidad y artículo sin depender del texto. Diseño de datos: «CU-5de: diseño de datos (2026-12-22)» | backend | CU-5dc | — |
| **CU-5f** | **Pendiente.** El gasto de una compra emitida antes del inicio de la empresa entra al ciclo o a la bolsa común con la fecha de efecto (la mayor entre emisión e inicio) y, si ese mes ya cerró en Contabilidad o Inventarios, con el primer día abierto contado desde ella; la emisión queda en `fecha_del_origen`. Se rechazan por su fecha real, con el mes abierto o cerrado, los pagos de Bancos anteriores al inicio (la bandeja y los reportes dejan de ofrecerlos) y la renta en especie de un mes terminado antes; la labor solo cambia de mensaje. Si el destino trae saldo inicial, o la línea está apartada en Inventarios, la ventana pregunta si el gasto ya está contado ahí y el servidor exige la respuesta (`compra_anterior_sin_respuesta`); clave `cultivos.asignaciones.respuesta_en_compra_anterior` (`ninguna` predeterminado o `faltaba`; empresa e instalación). Aviso `compra_anterior_al_inicio`, marca «Anterior a la fecha de inicio» en la bandeja y «Líneas del período sin asignar» por fecha de efecto. Sin migración. Tres commits que se unen juntos: fecha y rechazos; pregunta, clave, aviso, bandeja y reportes; cliente. Pruebas: los 30 casos de la respuesta (enero abierto y cerrado en cada módulo, ciclo y bolsa, monto parcial, carga preparada antes del inicio, anulación, ciclo sin saldo, división, línea apartada, sin respuesta no se guarda nada, los tres rechazos, renta del mes de inicio, asientos con PostgreSQL con la contabilidad desde el mismo día y después, cambio de año, pequeño contribuyente, bandeja y reportes por rango, permisos y ventana). Ver «Respuesta del representante del usuario (2026-12-22): CU-5f, fecha del gasto de una compra anterior al inicio de la empresa». **Antes del primer cliente que use Cultivos** Además, de CU-9d (respuesta del 2026-12-23 a los hallazgos de su revisión): su caso 15 (saldo y asignación a la vez) y el último tramo de su caso 38 (asignar otra vez la compra con «No, faltaba», con fecha 01/02/2027, hasta que el ciclo quede en Q21,600.00). | backend + frontend | CU-5, CU-5d, CU-9 y CT-ORI-d (hechos). Se programa después de unir CU-5de, que toca los mismos archivos; no espera a INV-5d, CU-5g ni CU-9d | — |
| **CU-5g** | **Pendiente; antes del primer cliente que use Cultivos.** «Sí, ya está contado»: registra que toda o parte de una línea de compra ya está en el saldo inicial y la saca del gasto. Guarda monto, destino, quién y cuándo; se deshace con motivo y auditoría; sale de la bandeja y de «Líneas del período sin asignar»; no suma en el ciclo, la bolsa ni la apertura; mientras esté vigente, la compra no se anula ni se elimina. En compras posteriores al inicio se puede marcar, sin obligar (flete de diciembre con factura del 05/01/2027). Partida con la fecha de CU-5f: Debe `apertura_por_regularizar`; Haber gasto del concepto e `iva_no_acreditable`, u `otros_ingresos` si la compra es de un ejercicio anterior; sin partida si la apertura recogió la compra; en espera si la compra está pendiente. Agrega `ya_contado` a la clave y quita el «avise a su contador». Pruebas: Q800.00 completos (el ciclo sigue en Q25,000.00; Debe la transitoria 800.00, Haber gasto 800.00); Q700.00 ya contados y Q100.00 al ciclo (Q25,100.00); deshacer deja cada cuenta en cero; otro ejercicio; recogida por la apertura; compra pendiente; pequeño contribuyente; mes cerrado; Contabilidad apagada y reproceso. Lo diseña `arquitecto-de-datos` (lleva migración) y lo valida `contador-guatemala` | backend + frontend | CU-5f | — |
| CU-5dec | Pantallas de CU-5de, **en la misma tanda que el servidor**. Contrato: elegir el artículo y la unidad de Inventarios según `parcelas.contratos.pedir_articulo` (el artículo propone el producto y la unidad base; sin Inventarios, solo el texto; el formulario manda siempre lo que el contrato ya tenía, aunque esté inactivo o no se muestre) y verlos en la ficha. Devengar: propone el artículo del contrato antes que el de la última renta, pide confirmar si es otro y, en porcentaje, nombra la unidad base del artículo en vez de «unidades». Asignaciones: la cantidad y el valor con su unidad, y el porcentaje pactado. Además (respuesta del 2026-12-22): confirmar la misma unidad al editar el contrato (`confirmarMismaUnidad`); en el cierre, el producto usado, la confirmación por contrato (`confirmarArticuloDistinto`) y la salida cuando la empresa bloquea; en un contrato en porcentaje, la ayuda «Si no elige, la renta se calcula con el producto principal de cada siembra»; y en el servidor, que `unidad_de_renta_distinta` salga solo en la primera renta del contrato con ese artículo y no cada mes. Además (respuesta del 2026-12-23, punto 7): el cierre registra el mismo precio que propone (también sin `cultivos.costos.ver`, sin mostrarlo), y quitar del catálogo un producto con cosechas en ciclos abiertos avisa. Obligatorio antes del primer cliente que use Parcelas o Cultivos | frontend | CU-5de | — |
| **CU-5dp** | **Pendiente. Obligatorio antes del primer cliente con renta en porcentaje.** Calidades y varios productos (el contrato dice si paga de un producto o de toda la cosecha; las calidades de un mismo producto cuentan juntas; tope, saldo y único por contrato, ciclo y artículo; valuación por promedio ponderado o por calidad, la elige el diseño); lo que falta de renta al cerrar con `a_la_cosecha` lo propone el cierre y se puede bajar con motivo (`ajuste_al_cerrar`); e Inventarios deja de cambiar la unidad base de un artículo con renta devengada. Lo diseña `arquitecto-de-datos` y lo validan `contador-guatemala` y `agronomo-guatemala`; después de CU-7h y CU-5f | backend | CU-5de, CU-7h | — |
| **CU-5dpc** | **Pendiente.** Pantallas de CU-5dp | frontend | CU-5dp | — |
| CU-5c | **Hecho (2026-12-09; decisiones al final).** Asignar costos (bandeja) con los avisos | frontend | CU-5 | — |
| **CU-6** | **Hecho (servidor, 2026-12-09; decisiones al final).** Bolsa común y repartos (`0005`) sobre superficie útil, no absorbido y reparto de cierre | backend | CU-5 | CU-P5, CU-P16 |
| **CU-6b** | **Hecho (servidor, 2026-12-14; decisiones al final).** Cargos por depreciación (`0008`), con el activo dedicado repartido entre ciclos (§22.4) | backend | CU-6, CU-0b | CU-P17 |
| **CU-6d** | **Hecho (servidor, 2026-12-10; decisiones al final).** Dividir ciclo (`0009`): `divisiones_de_ciclo`, renglones por rubro, origen `traslado_entre_ciclos`, `AnularDivision`, permiso `.dividir`; pruebas de redondeo, de costo real y con un usuario de una sola localidad (§22.3) | backend | CU-6 | — |
| **CU-6e** | **Hecho (servidor, 2026-12-14; decisiones al final).** Reparto del costo que llega tarde a un ciclo dividido (§22.3, respuesta del 2026-12-14): ajustes `traslado_entre_ciclos` por anulaciones, recálculos de insumos y registros con fecha anterior a la división, tabla de ajustes de la división (la diseña `arquitecto-de-datos`), configuración `cultivos.divisiones.costo_anterior_a_la_division` (`repartir` o `al_origen`, auditada), ciclo cerrado (recálculo a `variacion_de_produccion_agricola`, operación manual rechazada) y hoja de costo con la leyenda del ajuste. Diseño de datos: «CU-6e: diseño de datos (2026-12-14)». **Corregido con la respuesta del 2026-12-14 (CU-6e-P1 a P6, en «CU-6e hecho»):** el ciclo nuevo abierto recibe su parte cuando el origen está cerrado (`desde_variacion`, `0028`; en cadena, `0029`: un ciclo cerrado en medio de la cadena pasa su parte al siguiente abierto), los eventos de variación llevan el ciclo que cede y el que recibe, y la leyenda del redondeo se decide por renglón. **Pendientes:** consumo de los eventos en CU-CT; con `ReabrirCiclo`, la partida contraria al anular lo que fue a variación; la leyenda «Ajuste de redondeo de la división con el ciclo X» en la hoja de costo (pantalla) | backend | CU-6d | — |
| CU-6dc | **Hecho (2026-12-14; decisiones al final).** Dividir en la ficha del ciclo; el origen rebaja su presupuesto y el nuevo lo recibe si se pide, de todos los meses | frontend | CU-6d, CU-2c | — |
| **CU-6f** | **Hecho (servidor, 2026-12-14; decisiones al final).** Reapertura de un mes de Activos fijos con cargos vigentes de Cultivos (§22.4, CU-6b): veto de Cultivos sobre `activos-fijos.depreciacion_reabierta` (o anulación de los cargos con `cultivos.depreciacion.al_reabrir_activos_fijos`); Activos fijos no cambia salvo el motivo en el evento | backend | CU-6b | — |
| CU-6bc | **Hecho (cliente, 2026-12-14; decisiones al final).** Cargos por depreciación (pantalla) | frontend | CU-6b, CU-6c | — |
| CU-6c | **Hecho (2026-12-10; decisiones al final).** Repartos | frontend | CU-6 | — |
| **CU-7** | **Hecho (servidor, 2026-12-14; decisiones al final).** Cosechas con costo provisional (presupuesto pendiente definido) y productos conjuntos con precio copiado, calidades por valor relativo, destino del ciclo, método de medición, volumen, merma normal y humedad (§22.3, §22.4), cosechas de formación si CU-P13 = a, pérdidas sin archivo con los avisos (`0030` a `0034`, y `0037` de las calidades); la renta en porcentaje pasa a tope duro (% del contrato × cosecha del ciclo en las parcelas del contrato; el ajuste de la renta estimada por mes va en el cierre, CU-8) y el aviso R-11 en porcentaje se afina con la cosecha registrada (CU-5dc) **No se une a main sin CU-7e** (respuesta del 2026-12-15): los dos entran juntos. La confirmación del `contador-guatemala` del punto 12 ya está (respuesta del 2026-12-15, «confirmación del contador»): se pueden unir, con los ajustes en CU-7f, CU-7c y CU-8. CU-6e ya está en la rama (se trajo la rama aprobada) | backend | CU-4, CU-0a, CU-5d, CU-6e | CU-P6, CU-P7, CU-P8, CU-P13, CU-P19, CU-P22, CU-P29 |
| **CU-7e** | **Hecho (servidor, 2026-12-15; «CU-7e hecho» al final).** Producción esperada por coproducto en el ciclo (tabla `cultivos.producciones_esperadas`, formulario `GET/PUT /cultivos/ciclos/:id/producciones-esperadas` y Excel por ciclo; `0035` y `0036`) contada en equivalentes del principal en el costo provisional de la cosecha; avisos `sin_produccion_esperada` y `coproducto_sin_produccion_esperada`; configuración `cultivos.cosechas.sin_produccion_esperada` (`avisar` o `bloquear`). **Pendientes:** la anulación de una división no devuelve al origen la producción esperada de coproductos que cedió (CU-8); la confirmación del `contador-guatemala` del punto 12 **ya está** (CU-7 y CU-7e se pueden unir; sus ajustes van en CU-7f, CU-7c y CU-8); `costo_cero` y `otros_ingresos` en `subproducto_tras_cierre` (CU-7f o CU-7c); la pantalla de la producción esperada (CU-7c) | backend | CU-7 | — |
| **CU-7c** | **Hecho con pendientes (cliente, 2026-12-15; «CU-7c hecho» al final; pendientes allí y en la fila CU-7f).** Registrar cosecha (método de medición, calculadora de volumen, un renglón por calidad) y pérdida, listas, pestañas; la producción esperada por coproducto del ciclo (formulario y Excel); muestra los avisos `subproducto_sin_saldo`, `subproducto_importante` (el texto que mande el servidor; su cálculo sobre el valor neto es de CU-7f), `coproducto_sin_produccion_esperada` y el de falta de producción esperada (`sin_produccion_esperada`), y la guía del subproducto con el ciclo cerrado (con `rechazar`: venta directa en Ventas con IVA según el régimen e ISR, o reabrir el ciclo cuando exista CU-8; nunca la entrada manual de Inventarios ni «donación recibida»; en la pestaña Cosechas del ciclo cerrado y bajo el selector de ciclo de Registrar cosecha); quien solo cosecha o registra pérdidas recibe sus ciclos y productos de `GET /cultivos/catalogos` sin ver ciclos, cultivos ni costos; la ayuda del precio de referencia del catálogo de productos del cultivo dice «precio en finca (lo que paga el comprador en la finca), no de mayorista»; la ayuda de `otros_ingresos` con la advertencia del 31 de diciembre es de CU-7f (el valor aún no existe); Campo y su entrada del menú se abren con cualquiera de los permisos de registrar (segunda revisión, 2026-12-15); no se muestra el artículo de la Ley de Actualización Tributaria sobre la consistencia del método hasta que el contador verifique su número | frontend | CU-7, CU-4c | — |
| **CU-7f** | **Hecho (servidor, 2026-12-21; «CU-7f hecho» al final, con decisiones y pendientes; las migraciones son `0038` a `0041`; segunda revisión aplicada, respuesta del 2026-12-21 al final: precio de referencia exigido con `costo_cero` y `sin_valor`, sin aviso `subproducto_importante` con `otros_ingresos`, fecha dd/mm/aaaa, prueba de API con valor neto y bruto; pendientes: campo de precio en cosecha (CU-7g), decisión 5 de esa respuesta (CU-8); la parte de cliente pasa a CU-7g, respuesta del 2026-12-21).** Configuración fija por ciclo (ajuste C, respuesta del 2026-12-15): en la primera cosecha el ciclo copia `coproducto_aparte`, `subproducto_aparte` y `sin_produccion_esperada` (columnas en el ciclo y su migración) y los usa en todos sus cortes; un cambio de configuración rige para los ciclos sin cosechas. Se suman `costo_cero` (solo subproducto de poca importancia; si pasa del umbral se rechaza con el mensaje de la decisión 6 del 2026-12-14) y `otros_ingresos` (valor neto sin tope de saldo, contra la cuenta «Otros ingresos: subproductos de ciclos cerrados» configurada por empresa; sin ella no se puede elegir) **[Corregido en CU-CT-a, respuesta del 2026-12-21 (P2): Cultivos no guarda ninguna cuenta; el rol `otros_ingresos_de_subproductos` de Contabilidad la reemplaza, con `otros_ingresos` si no está enlazado, y «sin la cuenta no se puede elegir» pasa a «sin el enlace del rol no se puede elegir»; la columna `cosechas.cuenta_de_otros_ingresos_id` y la clave `cuenta_otros_ingresos_subproductos` ya no existen]** en `cultivos.cosechas.subproducto_tras_cierre` (`rechazar` sigue predeterminado), en este paso o en CU-7c. Si toca `reparto-conjunto.ts`, adelanta ahí el tope del principal en su valor neto realizable (ajuste A). **Orden (respuesta del 2026-12-15, hallazgos de CU-7c, decisión 3): se une CU-7c antes que CU-7f, con tres condiciones: (a) CU-7f se une antes de CU-8; (b) CU-7f se une antes de que una empresa real registre cosechas; (c) la migración de CU-7f llena las columnas de configuración copiada en los ciclos que ya tienen cosechas, con la configuración vigente al migrar.** **Pendientes que trae de CU-7c (decisiones 2 y 4 de esa respuesta):** (1) el aviso `subproducto_importante` se calcula con el valor neto del subproducto (precio de referencia menos `costos_de_venta_estimados`, nulo = 0) dividido entre el valor cosechado del ciclo también neto de los costos de venta de cada renglón (NIIF para las Pymes 13.10); umbral `cultivos.cosechas.umbral_subproducto_importante` sin cambio (10 %, cuenta y empresa); sin campo nuevo; (2) la ayuda de `otros_ingresos` lleva la advertencia del 31 de diciembre (adelanto de renta), sin citar el artículo (decisión 10); (3) el mensaje del servidor de `subproducto_de_ciclo_cerrado` ya se corrigió en CU-7c (segunda revisión, 2026-12-15: «…no recibe subproductos después del cierre. Véndalo directo en Ventas como otro ingreso.», sin «a costo cero»); con CU-8 se le suma «o reabra el ciclo»; (4) con `costo_cero` u `otros_ingresos`, Registrar cosecha ofrece también ciclos cerrados en un grupo «Cerrados (solo subproductos)», solo los cerrados hace hasta N días (clave nueva `cultivos.cosechas.dias_subproducto_tras_cierre`, cuenta y empresa, 90 por omisión), y al elegir uno solo ofrece los productos con papel de subproducto; con `rechazar` no se ofrecen y queda la guía; en Pérdidas nunca se ofrecen ciclos cerrados (fijo); (5) la guía de la pestaña del ciclo cerrado deja de mostrarse con esos valores (ya lo hace `guiaTrasCierreActiva`) | backend | CU-7, CU-7e | — |
| **CU-7g** | **Hecho (cliente, 2026-12-21): los puntos (1), (2) y (3) los hizo CU-8c; el (5) y las descripciones, CU-7g; el (4) se decidió no programarlo (ver «CU-7g hecho» al final).** Cliente de CU-7f, en paralelo con el servidor de CU-8 y sin detenerlo; **condición: se une antes de que una empresa real registre cosechas (la (a) se quitó en la respuesta del 2026-12-21 a los hallazgos de CU-8)** (hasta entonces no hay riesgo: el predeterminado es `rechazar` y no hay clientes). Contenido: (1) en el selector de ciclo de Registrar cosecha, el grupo «Cerrados (solo subproductos)», que lee `ciclosCerradosParaSubproductos` y `productosDeCiclosCerrados`; cada ciclo muestra «se puede anotar hasta el {fecha}» y al elegir uno solo se ofrecen productos con papel de subproducto; con `rechazar` queda la guía actual; (2) la pantalla de la cuenta de otros ingresos: solo ofrece cuentas de resultados, de detalle, activas y acreedoras, no deja elegir `otros_ingresos` sin esa cuenta y muestra la ayuda con la advertencia del 31 de diciembre; (3) el aviso, sin bloquear, en la configuración cuando `subproducto_aparte = rechazar` y `subproducto_tras_cierre` es distinto de `rechazar`; (4) opcional: si el producto no tiene precio de referencia, Registrar cosecha lo pide en un solo campo en Q por unidad (respuesta del 2026-12-21, decisión 1); (5) mostrar el texto de `subproducto_fuera_de_ventana` y de `subproducto_importante_tras_cierre` tal como lo manda el servidor. En el servidor basta el rechazo al cosechar (`cuenta_de_otros_ingresos_invalida`); si el core permite algún día validar una clave contra la base al guardarla, se suma esa validación **[Corregido por CU-CT-a (P2) al integrar: ya no hay editor de la cuenta; la empresa la elige con el enlace del rol `otros_ingresos_de_subproductos` en Contabilidad; ver «CU-CT: cuarta revisión», decisión 3]** | frontend | CU-7f, CU-7c | — |
| **CU-8** | **Hecho (servidor, 2026-12-15; «CU-8 hecho» al final; migraciones `0042` a `0045`; cuarta revisión (reapertura) en «CU-8: cuarta revisión, reapertura»; hallazgos de la revisión del 2026-12-16 en «CU-8: hallazgos de la revisión de Opus (2026-12-16)»; revisión del 2026-12-16 (tope del principal, fecha de la reversa del inicio, cuadre del cierre; sin migraciones) en «CU-8: revisión del 2026-12-16»; correcciones de la revisión en «CU-8: hallazgos de la revisión» y «CU-8: segunda revisión» al final; migraciones `0046` y `0047` de la segunda revisión; tercera revisión en «CU-8: tercera revisión», migración `0048`; pendientes de la segunda revisión: CU-CT (destino contable de la renta bajada a 0, gasto de la pérdida parcial en formación, cuenta del deterioro y acta de CU-AR ligada al cierre), CU-8c (fecha sugerida, baja de la renta a 0 y vista sin valores) y el paso de Compras y Planilla: que la asignación al ciclo lleve la fecha en que se prestó el servicio).** Cierre y reapertura (`0007`), con el ajuste de la renta en porcentaje estimada por mes contra la cosecha real (`estimado_mensual_con_ajuste`) y la revisión de anular una cosecha de la que ya se devengó renta; con `costo_real` sin restar pérdidas (y con `traslado_entre_ciclos`), ajuste de la diferencia entre las entradas de principal y coproductos por su valor de referencia copiado (no por su costo provisional; las de subproducto no se tocan, respuesta del 2026-12-14, CU-7 punto 8). **Criterio de aceptación (respuestas del 2026-12-15, CU-7 y confirmación del contador; corrige la decisión 8 del 2026-12-14):** costo conjunto final = costo real − pérdidas − valor neto de los subproductos; se reparte entre todas las entradas de principal y coproductos por su valor de referencia copiado (cantidad × precio); a Inventarios va, por entrada, la diferencia entre el costo final y el provisional; los subproductos no se tocan. **Requisito:** el tope del principal en su valor neto realizable (ajuste A): el tope de cada renglón es su valor neto realizable, sin piso en el costo provisional: si el costo final queda por debajo del provisional sale como `rebaja_de_costo` y lo que no cabe se suma al deterioro del ciclo (`deterioro_del_ciclo`, origen propio del auxiliar; CU-CT lo llevará a un gasto configurado por empresa). **Aviso al cerrar** si el cultivo tiene subproductos y el ciclo no tiene cosechas de ellos: «¿Ya salió el rastrojo? Si lo va a vender, regístrelo antes de cerrar» (no bloquea; se apaga por empresa con `cultivos.cierre.avisar_subproducto_pendiente`, encendido por omisión), cierre del ciclo `productivo` sin Activos fijos, fecha de la última cosecha, deterioro; plantación en producción con aviso de `meses_de_formacion`, anular el inicio y retiro | backend | CU-7, CU-7f (**rebasado sobre CU-7f el 2026-12-21; orden de unión: primero CU-7f y después este paso**; migraciones `0042` a `0050`, detrás de las `0038` a `0041` de CU-7f; ver «CU-8: rebasado sobre CU-7f (2026-12-21)» al final: el cierre lee la configuración copiada en el ciclo o la copia, ajuste A comprobado, lo recibido tras el cierre fuera del costo conjunto, mensaje con «reabra el ciclo», `0049` con relleno de los cierres existentes y `0050`; **pendientes:** la deducibilidad del `deterioro_del_ciclo` para ISR se decide en CU-CT, tras cotejar el Decreto 10-2012 (decisión 8); el tope por renglón del cierre queda anotado para CU-CT y para quien audite (decisión 7); hallazgos de la revisión de Opus aplicados el 2026-12-21, ver «CU-8: hallazgos de la revisión de CU-8 rebasado»: journal en orden (`0050` con `when` mayor), disparador de las tres columnas del ciclo (`0051`), aviso al reabrir `cosechas_tras_cierre_fuera_del_costo`, pruebas del siniestro total; **pendientes:** CU-8c (marca «Recibida tras el cierre» en la pestaña Cosechas, y mostrar el aviso de reabrir), CU-10 y CU-10c (peso de lo recibido tras el cierre sobre lo cosechado, solo con `cultivos.costos.ver`)), CU-0a, CU-0b | CU-P3, CU-P23 |
| CU-8c | **Hecho (cliente, 2026-12-21; «CU-8c hecho» al final, con decisiones y pendientes).** Cerrar y reabrir el ciclo desde su ficha (propuesta en vivo, fecha sugerida, precios en finca, ajuste de la renta con baja y motivo, avisos), pestaña «Cierre», marca «Recibida tras el cierre» en Cosechas, iniciar producción, anular el inicio y retirar la plantación, grupo «Cerrados (solo subproductos)» en Registrar cosecha, editor de la cuenta de otros ingresos y de `subproducto_tras_cierre` con la advertencia del 31 de diciembre, y el camino «reabrir el ciclo» de la guía del subproducto. **Pendientes:** `sin_precio_para_valor_neto` solo se muestra como aviso del servidor; hallazgos de la revisión de Opus aplicados el 2026-12-21 (fecha del último devengo, precio propuesto, número de contrato, reversiones, vista sin `costos.ver`, campos que pide el error; ver «CU-8c: hallazgos de la revisión de Opus»), y la segunda vuelta de la revisión (no cerrar con propuesta vieja y precios de la cosecha con su unidad; ver «CU-8c: hallazgos de la revisión de Opus, segunda vuelta»), con pendiente para Parcelas (precio pactado de la renta en especie); tercera vuelta aplicada el 2026-12-21 (rótulos del cierre, porcentaje congelado con la migración `0054`, precio propuesto, mes del devengo, arrendante, «Reintentar»; ver «CU-8c: hallazgos de la revisión de Opus, tercera vuelta») | frontend | CU-8, CU-7c, CU-7f | — |
| **CU-9** | **Hecho (servidor, 2026-12-21; «CU-9 hecho» al final, con decisiones y pendientes; migraciones `0052` y `0053`). Con la respuesta del 2026-12-21 a los hallazgos de la revisión: corregir y quitar el saldo inicial, desligar el activo, montos reservados en la revisión y en la apertura, avisos sin el recorte de localidad y pruebas de la bolsa común y del Excel sin permisos. **Pendiente de otros pasos:** el filtro de cifras de los cierres guardados (paso de Empresas, compartido con Planilla PL-13); el rol sugerido de contador con `cultivos.costos.ver` (cuando se definan los roles de fábrica); `seguridad` revisa las rutas nuevas; el cliente de la carga inicial; la acción «revertir inicio de producción» (no entra en CU-9). El estado del ciclo al quitar el saldo y la reapertura de la carga con un mes cerrado: «CU-9d: diseño de datos (2026-12-23)», puntos 5 y 12.** Carga inicial: saldo inicial en el Excel de ciclos y en `POST …/ciclos/:id/saldo-inicial`, plantaciones con activo existente (`POST …/plantaciones/:id/ligar-activo`), `revisar_cierre_de_carga`, `saldos_de_auxiliares`, `llaves_de_enlace`, `fecha_de_inicio_por_cambiar` | backend | CU-8 | — |
| **CU-9c** | **Antes del primer cliente que use Cultivos; se programa después de CU-9d.** Cliente de la carga inicial (respuesta del 2026-12-21 a los hallazgos de CU-8c, decisión 9): saldo inicial del ciclo con fecha de corte, renglones por rubro y total (los montos solo con `costos.ver`); corregir el saldo con motivo y quitarlo; ligar y desligar el activo en la plantación, con la advertencia de que el costo queda en Activos fijos y no se duplica en Cultivos; las columnas nuevas del Excel de ciclos. **Pendiente:** sale después del filtro de cifras de los cierres guardados (Empresas, compartido con PL-13) y de la revisión pendiente de `seguridad` de CU-9. Abre con la lectura nueva de CU-9d y muestra sus avisos, también `cosechas_sin_costo` (cosechas que entraron en Q0.00). Ayuda: el ajuste que se pide al contador no toca los cultivos en proceso, va contra la existencia, el costo de ventas o el resultado; y al mover la fecha de inicio con aplicaciones o cosechas se revisa también el saldo inicial de la bodega («CU-9d: diseño de datos (2026-12-23)», punto 12). Con su parte de servidor (P-7 cerrada): con la carga cerrada, la lectura del saldo inicial da solo la cantidad y el total de las compras anteriores, por destino; la descripción del permiso `cultivos.ciclos.cargar-saldo-inicial` dice que muestra las compras anteriores de la bolsa común de su localidad; y la prueba del punto 4 si CU-5f no la trajo. De preferencia, después de CT-FI-b y CT-FI-c | frontend | CU-9, CU-9d | — |
| **CU-9d** | **Hecho (servidor, 2026-12-23; «CU-9d hecho», al final, con decisiones y pendientes; migración `0064`).** Antes del primer cliente que use Cultivos. Migración solo de funciones. (a) Cargar, corregir y quitar el saldo inicial de un ciclo que ya tiene cargos, con la carga abierta y si todavía no ha salido costo (cosecha, pérdida, división, cierre o inicio de producción); `GET /cultivos/ciclos/:cicloId/saldo-inicial` y la respuesta muestran las compras anteriores ya cargadas, para no sumarlas otra vez; aviso si hay cosechas que entraron en Q0.00. (b) Rechazar la captura o el cambio de la fecha de inicio de la empresa si deja antes de ella un registro vigente con costo, por su fecha real; el mensaje dice cómo corregir el saldo y, si la contabilidad ya empezó, que se hable antes con el contador; lo anulado no cuenta, tampoco en la apertura, los reportes ni el costeo de cosechas. (c) La revisión del cierre de la carga avisa, sin bloquear, de las compras anteriores cargadas aparte del saldo y de los cortes que no son el día anterior al inicio, y pide motivo si quedan costos anteriores al inicio; el corte también se avisa al cargarlo, corregirlo e importarlo. Con CU-5g, el saldo no baja de lo marcado «ya está contado»: lo programa el que se una de segundo. Cuatro commits y 42 casos de prueba, entre ellos: el camino completo de mover el inicio al 01/02/2027 (saldo de Q21,300.00 al 31/01/2027 y ciclo en Q21,600.00 con la compra asignada otra vez); ciclo de Q25,000.00 con un cargo de Q300.00, corregido a Q25,800.00 (queda en Q26,100.00); ciclo sin saldo con un cargo de Q800.00, al que se le cargan Q25,000.00 (Q25,800.00); con una cosecha y con la carga cerrada, rechazado; inicio del 01/01/2027 al 01/02/2027 con un costo del 01/01/2027, rechazado, y permitido si está anulado; usuario de una sola localidad. Validado por `contador-guatemala`, con sus correcciones ya aplicadas; `seguridad` confirma P-7 antes de unir | backend | CU-5f, CU-9 | — |
| **CU-AR** | Acta de la pérdida con `AdjuntadorDeDocumento`, llave compuesta a `core.archivos`, `sha256`, sin borrar el anterior si CU-P25 = a | backend + frontend | CU-7 | CU-P25 |
| **CU-10** | **Hecho (servidor, 2026-12-21; «CU-10 hecho» al final, con decisiones y pendientes; migración `0055`, la parcela de la cosecha). Hallazgos de la revisión de Opus corregidos el 2026-12-21 (tercera revisión: corte por bodegas y rentabilidad por parcela con el costo de lo vendido, ver «CU-10: hallazgos de la tercera revisión»; pendiente: CU-10c muestra leyendas y columnas de gestión; cuarta revisión, la pérdida restada del costo de cada parcela, en «CU-10: hallazgos de la cuarta revisión»; pendiente: CU-10c muestra «Pérdida registrada», «Costo neto» y «Pérdida total»; confirmado en «CU-10: confirmación del corte por bodegas y de la rentabilidad por parcela»); quinta revisión corregida (pérdidas y traslados fuera del deterioro, aviso tras pérdida, tope común de reportes, exportar pide ver y ventas de control pide `ventas.ver`; ver «CU-10: hallazgos de la quinta revisión»; pendiente de `seguridad`: el límite por reporte de Planilla y si exportar pide ver en los demás módulos): ver «CU-10: hallazgos de la revisión de Opus» y «CU-10: hallazgos de la segunda revisión de Opus» (deterioro con el principal del destino, parcelas con cosechas, conciliación por localidad y «Otras salidas de estos insumos»; pendiente: ajustes y conteos en esa sección): ingresos de la rentabilidad sin IVA y en quetzales, devoluciones, superficie en la unidad de la empresa, rendimientos y rentabilidad por parcela, ciclos abiertos con cosecha vendida, conciliación solo de Cultivos, deterioro posible y sus pruebas. sexta revisión corregida (la diferencia del cierre sobre lo vendido entra al margen; ver «CU-10: hallazgos de la sexta revisión»; pendientes: CU-10c y CU-CT-b). Pendientes de este paso: la rentabilidad resta las notas de crédito sin devolución cuando llegue VCJ-14; la prueba con un tipo de cambio distinto de 1 cuando Ventas acepte otra moneda; la pantalla de la cosecha con su parcela (CU-7c/CU-8c).**  Reportes de §13 (rentabilidad lee `cuentas_por_cobrar.lineas_de_venta` por el lote), con las líneas sin asignar y el deterioro, más «Jornales sin IGSS», «Balance de producción» y «Salidas de cosecha sin documento» (§22.1, §22.7); prueba de cada reporte con un usuario de una sola localidad **Pendiente de la respuesta del 2026-12-21 a los hallazgos de CU-8:** el reporte da, solo con `cultivos.costos.ver`, el peso neto de cada cosecha recibida tras el cierre sobre lo cosechado del ciclo y señala las que pasan `cultivos.cosechas.umbral_subproducto_importante` (pueden ser en realidad un coproducto); sin configuración nueva. Séptima revisión corregida (sin «Deterioro posible» en ciclos cerrados a `hasta`, migración `0055`; ver «CU-10: hallazgos de la séptima revisión»; pendientes: CU-10c y la columna «Deterioro del cierre» en CU-CT-b). Octava revisión corregida (en tránsito interno en el balance y en la existencia estimada, «Cosecha sin parcela», ciclos que salen, deterioro del período, totales de las secciones, notas sin números de norma; ver «CU-10: hallazgos de la octava revisión»; pendientes: CU-10c, CU-7h e Inventarios). | backend | CU-9 | CU-P26, CU-P30 |
| **CU-10c** | **Hecho (cliente y subtotal del servidor, 2026-12-22; «CU-10c hecho» al final, con decisiones y pendientes; sin migraciones).** Pantallas de reportes; muestra lo recibido tras el cierre que pasa del umbral (pendiente de la respuesta del 2026-12-21 a los hallazgos de CU-8) y, en la rentabilidad por parcela, las columnas «Pérdida registrada» y «Costo neto» y la marca «Pérdida total»; además, los avisos de alcance, las leyendas de las cifras vacías, las columnas de gestión y la marca «Sin cosecha» (ver «CU-10: confirmación del corte por bodegas y de la rentabilidad por parcela»); de la quinta revisión: la nota de pérdidas y la leyenda nueva del deterioro, la ayuda del campo de producción esperada («Después de una pérdida, corríjala con lo que espera cosechar del área que quedó»), la sección de ventas de control sin permiso y ofrecer exportar solo con `.ver` y `.exportar`; de la sexta revisión: las dos columnas de ajuste del cierre, la marca «Costo provisional», las notas y las leyendas, y en la ayuda «Para ver el resultado completo de un ciclo, elija un período que incluya sus ventas y su cierre»; de la séptima revisión: la celda vacía y la nota de cerrados, y en la ayuda de «Deterioro posible» «Si ya no va a gastar más, cierre el ciclo o corrija el presupuesto»; de la octava revisión: la columna «En tránsito interno» con sus notas y leyenda, la marca «Cosecha sin parcela», el título «Deterioro reconocido en el período», la fila de total de las secciones con su rótulo (la API ya trae `totales` y `rotuloDeTotales` por sección) y el subtotal por ciclo en la sección por parcela, solo para ciclos con más de una parcela (servidor, pantalla y Excel) | frontend + backend (subtotal) | CU-10 | — |
| **CU-7h** | La parcela al registrar la cosecha (octava revisión de CU-10, punto 11): con una sola parcela se llena sola y queda a la vista; con varias, selector con «No sé / varias parcelas»; clave `cultivos.cosechas.pedir_parcela` = `opcional` (predeterminado), `obligatoria` (sin «No sé» y el servidor rechaza) o `no_pedir`; no se rellenan cosechas ya anotadas. `agronomo-guatemala` y `contador-guatemala` revisan si la renta en especie por contrato debe usar la parcela anotada en vez del reparto por área | backend + frontend | CU-10, CU-8c | — |
| Inventarios (fuera de Cultivos) | Revisar con `contador-guatemala` `lecturas-de-existencias-valuadas.drizzle.ts`: depende del valor actual de `inventarios.traslados.con_transito` y busca la entrada con la seguridad del usuario (a quien solo ve el origen le mostraría en tránsito lo ya recibido). CU-10 no copió esa consulta tal cual | backend | — | — |
| **CU-CT** | Reglas de Contabilidad de §9.3 (con el destino de lo salido en el cierre y el inventario del insumo en la variación). Pendiente de CU-10 (sexta revisión), para **CU-CT-c**: el reparto exacto por salida del ajuste del cierre, que la rentabilidad pasa a usar, y separar el deterioro de lo ya vendido. Hecho en CU-CT-b (pedido por la séptima revisión de CU-10): columna «Deterioro del cierre» en la hoja de costo (servidor y pantalla; de `deterioro_del_ciclo` neto de reversas hasta `hasta`, en positivo; `0.00` si cerró sin deterioro y vacío sin cierre a esa fecha; solo con `cultivos.costos.ver`) y que la nota de ciclos cerrados remita a ella | backend | CU-0c, CU-8, CU-6f | — |
| **CU-CT-a** | **Hecho (servidor, 2026-12-21; «CU-CT-a hecho» al final, con decisiones y pendientes; migración de Cultivos `0056` (renumerada al traer CU-9, CU-8c y CU-10) y de Contabilidad `0019`).** Reglas de Contabilidad de §9.3 que no dependen de Inventarios: jornales con `prestaciones_por_pagar` y `cuotas_patronales_por_pagar` (sin `cargas_laborales_por_pagar`) y `jornalesSinIgssCentavos`; depreciación con `localidadId` en el Haber y, al anular por la reapertura de Activos fijos, con la fecha del cargo; asignaciones con la partición del IVA no acreditable y la regla del ejercicio cerrado; reparto de la bolsa; renta en especie con el arrendador; pérdida con llave por soporte (`con_acta` / `sin_acta`); ajustes de división a y desde variación. Corrige CU-7f (P2): el rol `otros_ingresos_de_subproductos` reemplaza la cuenta configurada. **Corregido (2026-12-21, «CU-CT: hallazgos de la revisión»):** el Haber del costo asignado sigue la regla A/B/C con la partida real del origen (evento con `origenDocumentoId`, sin `fechaDelOrigen`). **Segunda revisión (2026-12-21, «CU-CT: segunda revisión hecho»):** el ejercicio se compara con la fecha de efecto de las partidas, el estado del origen se busca por la llave exacta, `sin_partida` va a la transitoria, pruebas de API con PostgreSQL y el aviso de servidor (pregunta `contabilidad.fecha_de_inicio` y clave `cultivos.asignaciones.avisar_origen_anterior_al_inicio`, empresa e instalación, `true`). **Tercera revisión (2026-12-21, «CU-CT: tercera revisión hecho»):** el replaneo respeta el inicio de la contabilidad y los roles `otros_ingresos` y `apertura_por_regularizar` salen en la pantalla de enlaces con sus módulos. **Cuarta revisión (2026-12-21, «CU-CT: cuarta revisión hecho»):** el Haber de la depreciación cargada sigue la regla A/B/C con el cierre del mes, una cancelación anterior al inicio deshace la partida vigente, el aviso de anterior al inicio cubre los cargos por depreciación y el cliente ya no pide la cuenta de otros ingresos. **Pendiente:** CT-ORI; al volver a encender Cultivos, avisar de las asignaciones vigentes con el origen anulado; en los reportes fiscales, el abono a `otros_ingresos` por un gasto de un ejercicio anterior (depreciación y costo asignado) es reclasificación, no venta ni renta bruta, sin IVA ni FEL; cotejar los artículos 21, 23, 25 y 35 del Decreto 10-2012 y las secciones 13.8 y 17.18 de la NIIF para las Pymes con el texto oficial (`contador-guatemala`; mientras tanto no se muestran en pantalla); la anulación o eliminación del origen con Cultivos apagado quedó decidida (se bloquea; paso CT-ORI) | backend | CU-0c, CU-6f, CU-7f | — |
| **CT-INV** | **CT-INV-a hecho 2026-12-22 (servidor), validado por `contador-guatemala`; CT-INV-b hecho 2026-12-22 (servidor; ver «CT-INV-b: hecho»)** (`diseno-contabilidad.md`, «CT-INV-a: hecho» y «CT-INV-b: diseño de datos»; el contrato de `porSalida` que usa CU-CT-b está en §CT-INV-b.5). Se parte en CT-INV-a (compra, puente, recepción, entradas, salidas, faltantes, deterioro y anulaciones), CT-INV-b (reparto por salida, costos adicionales y recálculos) y CT-INV-c (sistema periódico). Dependen de él cinco filas de §9.3 más las dos agregadas (aplicación anulada y cosecha a otros ingresos); «plantación en producción» no depende | backend | — | — |
| **CU-CT-b** | **Hecho (servidor, 2026-12-22; «CU-CT-b hecho» «CU-CT-b: respuesta del representante a la revisión» y «CU-CT-b: segunda respuesta» al final, con decisiones y pendientes; migraciones de Cultivos `0059` a `0061`).** Insumos aplicados y `aplicacion_anulada`, las tres valuaciones de la cosecha, plantación en producción y su anulación, ajuste de la renta en porcentaje al cierre y columna «Deterioro del cierre»; con la revisión, el ajuste (b) (al reabrir vuelve lo llevado a variación por divisiones), el rechazo temporal `aplicacion_con_recalculo_repartido`, el cierre con diferencia 0 en espera y sus pruebas; con la segunda revisión, lo recibido desde variación no cuenta como trasladado, los textos del aviso de la reapertura y la puesta en uso sin partida para activos de otro módulo. El cierre, la reapertura y el recálculo quedan visibles en espera: pasan a CU-CT-c | backend | CT-INV-a, CU-8, CU-CT-a | — |
| **CU-CT-c** | **Pendiente (después de CT-INV-b, ya hecho). Antes del primer cliente que use Cultivos, Inventarios y Contabilidad.** Partidas del cierre y la reapertura (contrato con `entradas[]`, `salidas[]` y deterioro, separando lo ya salido), del deterioro (`deterioro_de_produccion_agricola`) y del recálculo de insumos; reparto exacto por salida para la rentabilidad. De la respuesta a la revisión de CU-CT-b: el caso inverso del ajuste (b) (al reabrir X vuelve su recálculo llegado con él cerrado, menos lo que ya recibieron los ciclos nuevos) y quitar el rechazo temporal `aplicacion_con_recalculo_repartido`; reabrir solo Z con Y cerrado: su parte vuelve de variación, sin dársela otra vez al reabrir Y; al reprocesar un cierre en espera se **vuelve a planear** la partida (la de hoy solo lleva el deterioro); `ciclo_cerrado` sube a la versión 2 con `entradas[]` y `salidas[]`, el hecho de versión 1 sigue `en_espera` con un detalle que pide reabrir y volver a cerrar (si el mes ya cerró, Inventarios calcula el reparto de esos documentos), sin copiar `ReglaDeInventarios` para la versión 1. La parte ya vendida del cierre espera a VCJ-12. **Flete de un insumo ya aplicado (B-P7 de CT-INV-b):** Cultivos toma `porSalida` de `costo_ajustado` y de los repartos recalculados (con el ciclo abierto, al ciclo o a la plantación en formación; con el ciclo cerrado, a variación) y Contabilidad cambia en el mismo paso; regla fija; lo planifica `arquitecto-de-datos`. Mientras tanto, aviso sin bloqueo si el ciclo sigue abierto: «Parte de este flete es de insumos ya aplicados a una siembra. No sumará al costo de la siembra», con la ayuda «Si el insumo ya se aplicó, asigne el flete directo al ciclo desde el Libro de compras; no lo registre también como costo adicional». Los textos los declara Cultivos: Inventarios no supone siembras | backend | CT-INV-b, CU-CT-b | — |
| **CT-ORI** | **Hecho (servidor, 2026-12-22; «CT-ORI hecho» en `diseno-contabilidad.md`, con decisiones y pendientes; migraciones de Cultivos `0057` y `0058` y de Contabilidad `0020`; validado por `contador-guatemala`; pendientes: ayuda en pantalla de la partida de ajuste y cotejo del Decreto 10-2012, art. 25).** Protección del origen contable: no se anula, elimina ni reabre un origen con costo asignado o cargo vigente aunque Cultivos esté apagado; segunda defensa con error propio en la bandeja y en el cierre; no se reabre un mes de depreciación que recogió la apertura; aviso al apagar Cultivos. Ver «CU-CT: cuarta revisión», decisiones 5 y 6. Lo planifica `arquitecto-de-datos` y lo valida `contador-guatemala`. Incluye comprobar que el error `23503`, al eliminar un origen con asignaciones y Cultivos apagado, salga con un mensaje entendible | backend | CU-CT-a | — |
| **CT-ORI-b** | **Hecho (2026-12-22; «CT-ORI-b hecho» en `diseno-contabilidad.md`, con la respuesta del representante a los hallazgos de la revisión; migraciones de Contabilidad `0023` y `0024`; validado por `contador-guatemala`, correcto con ajustes, ya aplicados); obligatorio antes del primer cliente en producción.** Apertura de Activos fijos con el auxiliar completo: costo, construcciones en curso y depreciación acumulada al día anterior al inicio, con el mismo criterio que la cuadratura. No cuenta dos veces lo que ya tiene partida propia vigente (un cierre registrado tarde). La vista previa separa «carga inicial» de «movimientos posteriores». Pruebas: el mayor iguala al auxiliar el día del inicio con meses cerrados antes, activos comprados antes, un cierre tardío y apertura armada de nuevo, y un activo dado de baja antes. Al terminar se revisa si el mensaje de `mes_en_la_apertura` puede ser más preciso. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala` | backend + frontend chico | CT-ORI | — |
| **CT-ORI-c** | **Hecho (servidor, 2026-12-22; «CT-ORI-c hecho» en `diseno-contabilidad.md`, con decisiones y pendientes; migración de Contabilidad `0027`; C-1 y C-2 validadas por `contador-guatemala`, con el ajuste de C-1 programado); obligatorio antes del primer cliente en producción.** No se deshace una baja, una venta, una puesta en uso ni un alta de origen que recogió la apertura, por cualquier camino y con Contabilidad activa o apagada. Pruebas: cada camino bloqueado con su mensaje (incluye un terreno y un activo anulado desde su módulo de origen), sin que cambie el activo ni queden auditoría o evento; una baja anterior al inicio sin partida de apertura del módulo, también bloqueada; permitido lo registrado tarde, el bien de control y el activo cuyo costo se capitalizó todo después del corte; el borrado completo de una empresa sigue funcionando; la salida completa (reabrir la carga, corregir, cerrar) cuadra. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-b, hallazgos de la revisión», decisión 4 | backend | CT-ORI-b | — |
| **CT-ORI-d** | **Pendiente; obligatorio antes del primer cliente en producción.** Activos fijos informa en la apertura las compras por capitalizar (`puente_compras_de_activos`), y la línea de activo fijo carga la puente por el costo completo en la compra y en la nota. La cuadratura mensual de la puente sigue diferida. Pruebas: factura anterior capitalizada después (la puente termina en cero), capitalizada en parte, nota de crédito pendiente, línea descartada, bien de control, pequeño contribuyente sin crédito fiscal, IVA no acreditable con y sin cuenta propia, factura registrada tarde con la apertura rearmada, y carga sin movimientos posteriores (cero). Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 5 | backend | CT-ORI-b | — |
| **CT-ORI-e** | **Hecho (2026-12-22); pantallas en CT-ORI-ec (hecho el 2026-12-22); obligatorio antes del primer cliente en producción.** Sin cambios en Cultivos; detalle en `diseno-contabilidad.md`; validado por `contador-guatemala`; C-6 respondida (la mejora que suma con fecha anterior a una nota con exceso se rechaza). Exceso contable de una nota de crédito (Activos fijos y Contabilidad): se mide contra cero, rebaja la acumulada contable del auxiliar y se devuelve al anular la nota. Pruebas: el valor en libros nunca es negativo; nota y luego baja (la partida cuadra); nota y luego anulación; nota antes y después del inicio contable; valor en libros entre cero y el residual, sin ingreso. Se corrige la prueba de `tramos-de-cambio.prueba.ts` que espera un exceso contra el residual. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 3 | backend | CT-ORI-b | — |

| **CT-ORI-d** | **Hecho (2026-12-22); validado por `contador-guatemala`, correcto con ajustes, ya programados; obligatorio antes del primer cliente en producción.** Migración de Libro de compras `0046` (índice); Contabilidad y Activos fijos sin migración. Sin cambios en Cultivos. Activos fijos informa en la apertura las compras por capitalizar (`puente_compras_de_activos`); la compra y la nota de activo fijo cargan la puente por el costo completo (C-1 como se recomendó); las notas sin marca no entran (su partida va en CT-ORI-g); descartes y bienes de control cuentan como estén al armar; la puente solo admite propiedad, planta y equipo u otros activos; avisos al armar y al devolver una línea descartada antes de armar (también en pantalla). La cuadratura mensual de la puente sigue diferida. Decisiones y pendientes en «CT-ORI-d programado (2026-12-22)» de `diseno-contabilidad.md`. Prueba 23 (empresa y contabilidad desde el mismo día) y unitaria del corte. Las compras anteriores al inicio de la empresa quedan pendientes en AF-3d (capitalizarlas desde la bandeja), CT-ORI-g e INV-5d (causa al descartarlas). La fecha con que Cultivos carga el gasto de una compra anterior va en CU-5f (`diseno-cultivos.md`), antes del primer cliente que use Cultivos. Pendiente de `contador-guatemala`: cotejo de la Ley del IVA (art. 20) y del Decreto 10-2012 (arts. 23 e, 25 y 26). Ver `diseno-contabilidad.md`, «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, prueba de la fecha de efecto y compras anteriores al inicio de la empresa» | backend y cliente | CT-ORI-b | — |
| **CT-ORI-e** | **Hecho (2026-12-22), sin pantallas; obligatorio antes del primer cliente en producción.** Sin cambios en Cultivos; detalle en `diseno-contabilidad.md`; validado por `contador-guatemala`; C-6 respondida (la mejora que suma con fecha anterior a una nota con exceso se rechaza); pendiente, antes del primer cliente en producción: el paso 6 (pantalla: línea del exceso, aviso al anular una nota y ayuda de C-1 a C-4 y C-6). Exceso contable de una nota de crédito (Activos fijos y Contabilidad): se mide contra cero, rebaja la acumulada contable del auxiliar y se devuelve al anular la nota. Pruebas: el valor en libros nunca es negativo; nota y luego baja (la partida cuadra); nota y luego anulación; nota antes y después del inicio contable; valor en libros entre cero y el residual, sin ingreso. Se corrige la prueba de `tramos-de-cambio.prueba.ts` que espera un exceso contra el residual. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 3 | backend | CT-ORI-b | — |
| **CT-ORI-f** | **Hecho (servidor, 2026-12-22; «CT-ORI-f hecho» en `diseno-contabilidad.md`, con decisiones y pendientes; migración de Contabilidad `0028`), con el paso 5 (P-5); obligatorio antes del primer cliente en producción.** Sin pantallas. Sin cambios en Cultivos. No se reabre la carga inicial con la apertura armada y Contabilidad apagada (P-2); no se elimina un activo con un costo anulado en un día distinto del que contó (P-3); no se cancela ni se rearma la apertura si un módulo que la tiene vigente está apagado (P-4). P-3 vale también al eliminar un saldo inicial y al anular una división (P-5), con los costos en la auditoría; los textos piden el módulo a soporte. Pruebas. P-2: rechazada con su mensaje sin que cambien la carga, la auditoría ni los eventos; permitida sin contabilidad iniciada, con la apertura cancelada y con Contabilidad activa; la salida completa cuadra; Contabilidad apagada con la carga ya reabierta y vuelta a activar. P-3: anulado el mismo día se elimina; anulado otro día se rechaza con la apertura armada, con la carga reabierta, sin contabilidad iniciada y con Contabilidad apagada; al rearmar, construcciones en curso queda en cero. P-4: rechazo que nombra el módulo al reabrir la carga y al cambiar la fecha o el caso del inicio; permitido con el módulo activo; aviso en el cierre si se apagó con la carga reabierta. Además, el borrado completo de una empresa sigue funcionando. Ver en `diseno-contabilidad.md` «Respuesta del representante del usuario (2026-12-22): CT-ORI-c, P-1 a P-4, C-1 y C-2» y, en `diseno-contabilidad.md`, «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8» | backend | CT-ORI-c | — |
| **CT-ORI-g** | **Pendiente; obligatorio antes del primer cliente en producción.** La puente de compras de activos se salda sola: aplicar a un activo una nota de crédito sin marca, descartar una línea, devolverla, llevarla a bien de control y deshacerlo llevan su partida (regla A/B/C); lo hecho antes de armar la apertura no, si ella recogió la compra; si la compra tiene partida propia, sí. Los eventos de capitalización, mejora y costo anulado dicen de qué documento y línea viene cada costo. Concepto de gasto en las ventanas de descarte y de bien de control; causa al descartar una compra emitida antes del inicio de la empresa, con su clave (`activos-fijos.bandeja.causa_al_descartar_compra_anterior`); aviso de la nota sin marca con su clave; el Libro de compras propone en la nota la marca de su factura; se retira el aviso al devolver. Definidos los costos manuales, la puente entra en la cuadratura mensual; al entrar, la puente cuenta el bien de control por sus fechas (`creado_en` y `anulado_en`); la apertura lo sigue contando como esté al armar. Pruebas: nota sin marca del mismo ejercicio, de otro, recogida por la apertura y pendiente; aplicar y anular la nota; descartar y devolver antes y después de armar, y con la apertura rearmada; bien de control que se deshace; ida y vuelta con cada cuenta en cero; sin crédito fiscal; IVA no acreditable con cuenta propia; aviso encendido y apagado; cuadratura sin diferencia con compras por capitalizar y con una diferencia real; Activos fijos apagado; Contabilidad apagada y reproceso. Además: con la contabilidad desde el inicio de la empresa, descartar antes de armar con cada causa (la puente queda en cero y, con «Ya está en los saldos iniciales», el gasto no cambia) y devolver (la cuenta que cargó el descarte vuelve a cero); nota de crédito con cada causa; los tres valores de la clave. Además: bien de control con un costo anulado en otro mes: no se elimina, y ni la puente ni el gasto de un mes pasado cambian. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, P-1, P-2, C-1 a C-3 y desviaciones», decisión 2. Ver también la respuesta sobre compras anteriores al inicio de la empresa, decisiones 3 y 4 (`diseno-contabilidad.md`, «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, prueba de la fecha de efecto y compras anteriores al inicio de la empresa») | backend + frontend chico | CT-ORI-d | — |
| **CT-ORI-h** | **Pendiente; obligatorio antes del primer cliente en producción.** Anular lo que recogió la apertura lleva su partida con la fecha de la anulación: compras y notas de crédito, lo que se anula antes o junto con ellas, y Bancos. Eliminar la compra se rechaza. Las dos puentes cuentan el documento por la fecha de su anulación. Detalle visible en los demás módulos y tabla de lo que falta. Pruebas con PostgreSQL: las tres causas; gasto, activo sin capitalizar, activo con el costo anulado después del inicio, mercadería sin recibir y nota de crédito; línea descartada o llevada a control antes y después de armar; marca de inventario cambiada; con pago, recepción, comprobante de Caja chica o gasto de Cuentas por liquidar de antes del corte; cheque de antes del inicio anulado después; período declarado o no; con y sin crédito fiscal; con y sin retenciones; mes cerrado; anulada antes y después de armar; apertura rearmada sin contar dos veces; registrada tarde, anulada y luego rearmada; enlace faltante visible; Contabilidad apagada y reproceso; eliminar rechazado con Contabilidad activa y apagada, y permitido sin apertura armada; el borrado completo de una empresa sigue funcionando. En cada anulación el mayor coincide con el auxiliar. **De CU-9d (respuesta del 2026-12-23, punto 2, en `diseno-cultivos.md`):** un hecho de Cultivos anterior al inicio de la empresa, anulado antes de armar la apertura, no lleva partida; anulado con ella armada, sí, con la fecha de la anulación; si la apertura se cancela y se arma otra vez, esa partida se anula, y en los documentos de los demás módulos se conserva. Vale para el detalle visible en Cultivos y para la fila que le toque después. Tres pruebas más, con saldo de Q25,000.00, labor de Q800.00 del 10/01/2027 e inicio el 01/02/2027: anulada antes de armar (apertura de Q25,000.00, sin partida); anulada el 05/03/2027 con la apertura armada en Q25,800.00 (partida por Q800.00); y con la apertura armada otra vez (Q25,000.00, con esa partida anulada). Su diseño dice qué muestra la cuadratura de un mes intermedio que siga abierto (febrero, en el ejemplo). Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 3 | backend | CT-ORI-f, CT-ORI-g | — |
| **CT-ORI-i** | **Pendiente; obligatorio antes del primer cliente en producción.** Con la apertura sin armar no se imprime ningún libro en definitivo (`apertura_sin_armar`, 422); la copia sí, con una leyenda. El cierre del ejercicio, cuando se programe, lleva la misma regla. La revisión del cierre de la carga y la vista previa nombran también al módulo apagado que solo tenía registros tardíos, y avisan, con el módulo y el monto, de la compra tardía con líneas de activo fijo o de inventario de un módulo apagado. Pruebas: los cuatro libros rechazados con la carga abierta, con la apertura cancelada y por falta de enlaces, sin gastar folios ni dejar meses definitivos; permitidos al armarla, también sin saldos que llevar; la copia con su leyenda; los dos avisos cuando salen y cuando no. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», decisiones 3 y 5 | backend | CT-ORI-f | — |
| **CT-ORI-j** | **Pendiente; antes del primer cliente con Inventarios, Activos fijos y Contabilidad.** Salida de Inventarios a una obra, anulada en otro mes: el auxiliar sigue contando el costo hasta el día antes de anularlo y el mayor ya no lo tiene. El auxiliar debe seguir al mayor: si la partida se anuló, el costo no cuenta en ningún corte; si se reversó porque el mes estaba cerrado, cuenta hasta el día antes de la reversa (`costoSql` y su copia en la `0027`, con una migración nueva). Pruebas: primero, una que reproduzca el descuadre; anulada dos meses después, con el mes de la salida abierto y cerrado en Contabilidad; la cuadratura de cada mes sin diferencias; salida anterior al inicio de la contabilidad, con la apertura rearmada y sin rearmar; eliminar el activo. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 6 | backend | CT-ORI-f | — |
| **CU-JOR** | **Hecho (servidor, 2026-12-23).** `cultivos.jornales.origen` ofrecía «De Planilla» y ningún código la leía: elegirla no hacía nada y, si además se registraba el jornal, el costo se contaba dos veces. Queda declarada sin niveles: no se lista ni se puede fijar (`nivel_no_permitido`), y un `planilla` ya guardado se ignora y rige `cultivos`. La clave, sus opciones y sus etiquetas se conservan; PL-DIA y PL-11 la usan y PL-11 le devuelve el nivel `empresa`. Reemplaza lo que dicen §3.9 y §10.4 mientras no exista PL-11 | backend | — | — |
| CU-QA | Punta a punta: catálogo → plantación de café en formación → papaya como ciclo productivo → milpa anual en dos parcelas con cuerdas dividida en silo y grano → tabaco con calidades → labores desde el celular con jornaleros con y sin IGSS → labores desde el celular → aplicación con carencia → asignar una factura de arrendamiento y repartir la bolsa → cosechas parciales → venta → cierre con ajuste → rentabilidad; usuario de una sola localidad sin `costos.ver` | pruebas-qa | todo | — |

**Primer paso programable: CU-1** (no depende de nada ni de Inventarios con origen). Pueden ir en paralelo CU-0b y CU-0c.
CU-4 y CU-7 esperan a REC-2, que está detrás de VCJ-3 en Ventas y cobros: si Ventas sigue retenido, conviene adelantar
REC-2 (no depende de las pantallas de Ventas).


> **Respuesta del representante del usuario (2026-12-09) — renta en especie en un paso propio (CU-5d).** Se acepta que la renta en especie (CU-P14 = a) salga de CU-5 a un paso propio, **CU-5d** (backend, después de CU-5 y **antes de CU-7**). La decisión del dueño (la renta en especie entra al costo del ciclo, a valor de mercado y devengada por mes, contra `renta_en_especie_por_pagar`; la entrega es una venta con factura por Ventas y cobros) no cambia. Solo cambia el orden de los pasos, como ya se hizo con CU-6b y CU-6d. Va antes de CU-7 porque el costo provisional de las cosechas parciales (CU-P6 = a) usa lo acumulado: si la renta entrara después, las cosechas ya registradas quedarían con un costo bajo (R-11) y habría que ajustarlas. Condiciones: (1) CU-7 depende de CU-5d; (2) migración nueva de Cultivos, sin editar la `0004`; amplía el check de `origen` de `asignaciones` con `renta_en_especie` y suma `contrato_id` (llave compuesta a `parcelas.contratos`), `cantidad`, `articulo_id` y `valor_unitario`; (3) su pantalla va en CU-5dc (frontend, después de CU-5d y CU-5c); (4) CU-QA prueba una parcela arrendada pagada en quintales de maíz. Nota: antes de mover alcance entre pasos, el programador lo consulta, aunque no cambie nada de fondo. Decidida, no se escala; el dueño puede cambiarla.

## 17. Preguntas para el usuario

| # | Pregunta | Opciones | Recomendación | Paso |
|---|---|---|---|---|
| CU-P1 | (C1, C2; dictamen §10 pregunta 1) ¿Alguna empresa se audita con NIIF para las Pymes? ¿Con qué valor entra la cosecha a bodega? | a) Solo al costo de producción (fiscal, art. 41); b) configurable: costo o valor razonable menos costos de venta; c) al costo en v1 y el valor razonable en fase 2, junto con el impuesto diferido | **c**: el costo es lo que pide la SAT y lo que hace casi toda pyme; el valor razonable obliga a la conciliación fiscal y al diferido, que Contabilidad aún no tiene (CT-14). La variable ya queda reservada | CU-7 |
| CU-P2 | (C4; pregunta 3) ¿Cómo se pagan hoy los jornales y qué hace Cultivos con ellos? | a) Cultivos registra los jornales de cada labor como planilla de campo (devengo contra «Jornales por pagar»; el pago en Bancos o Caja chica cancela ese pasivo); b) Cultivos solo cuenta días-jornal y el costo sale de asignar los pagos; c) esperar el módulo Planilla | **a**, y al llegar Planilla se pasa a ella con una variable. Es lo que el encargado sabe anotar en el campo y no cuenta dos veces si el pago se liga al pasivo | CU-3 |
| CU-P3 | (C3; pregunta 2) ¿Qué cultivos permanentes tienen, y qué pasa si Activos fijos está apagado al empezar a producir? | a) Exigir Activos fijos para iniciar producción; b) dejar la plantación en Cultivos sin depreciar, con aviso | **a**: una plantación productiva sin depreciar infla el activo y la renta | CU-0b, CU-8 |
| CU-P4 | ¿Cultivos exige Inventarios? | a) Sí (`dependeDe`): insumos y cosecha siempre por bodega; b) no: sin Inventarios, la cosecha es solo un dato y los insumos se asignan de facturas | **a**: Inventarios ya funciona sin Libro de compras, así que un productor informal lo puede encender; b duplicaría un inventario dentro de Cultivos | CU-1 |
| CU-P5 | (C5) ¿Se reparten los costos comunes de la finca? | a) No en v1; b) bolsa por finca y reparto mensual por superficie y días (la base exacta, en CU-P16); c) b más horas de máquina | **b** en v1, **c** en v2: sin reparto la rentabilidad sale inflada; las horas de máquina ya se anotan en la labor | CU-6 |
| CU-P6 | ¿Con qué costo entra cada cosecha parcial (café en varios cortes, tomate)? | a) Costo estimado: (acumulado + presupuesto pendiente) ÷ producción esperada pendiente, y el cierre ajusta; b) el acumulado a la fecha ÷ lo cosechado; c) todo a cero hasta el cierre | **a**: reparte parejo entre cortes; b carga todo el costo a los primeros cortes; c deja la bodega sin valor meses | CU-7 |
| CU-P7 | ¿Se sigue la cosecha por un lote del ciclo hasta la venta? | a) Sí: el artículo de cosecha maneja lotes y la rentabilidad realizada es exacta; b) no: se estima con el precio promedio de venta del artículo en el período | **a**: es la única forma de tener la rentabilidad realizada por ciclo, y sirve para trazabilidad ante el comprador | CU-1, CU-7 |
| CU-P8 | (C6) ¿Cómo se registra la pérdida del cultivo en pie? | a) Baja libre; b) con causa, superficie y soporte; aviso de IVA si falta el acta; c) b sin dejar registrar sin acta | **b** (dictamen) | CU-7 |
| CU-P9 | ¿El encargado de campo ve los montos? | a) Sí, todos los que registran ven costos; b) permiso aparte `cultivos.costos.ver`: sin él se registra sin ver dinero | **b**, como `parcelas.contratos.ver` | CU-3 |
| CU-P10 | ¿Un ciclo puede dar varios productos (milpa: maíz y frijol; café con broza)? | a) Uno solo por ciclo; b) varios: coproductos por valor de referencia, subproductos que rebajan el costo | **b**, sujeto a la validación del contador (§18) | CU-2, CU-7 |
| CU-P11 | (C9; pregunta 4) ¿Venden a beneficio, ingenio o tabacalera con anticipos de habilitación o precio posterior? | a) Fase 2; b) en v1 | **a**, salvo que haya un cliente tabacalero listo: es Cuentas por cobrar y Cuentas por pagar más inventario, y merece su propio diseño | — |
| CU-P12 | ¿Registro fitosanitario (ingrediente, carencia, aplicador) en v1? | a) Sí, con aviso al cosechar dentro de la carencia (bloqueo configurable); b) fase 2 | **a**: cuesta poco y es lo que auditan exportadores y BPA | CU-4 |
| CU-P13 | (Corrección 10) ¿Sus plantaciones (café, aguacate u otras) dan cosechas antes de la producción comercial? Si es así, ¿se registran en v1 con valor de referencia contra un ingreso? | a) Sí: la cosecha de un ciclo de formación entra a bodega a valor de referencia − costos de venta contra «Ingresos por producción en formación», sin rebajar lo capitalizado (NIIF 34.9); b) no en v1: se rechaza y se registra por un ajuste de entrada de Inventarios | **a** si hay café o aguacate jóvenes (es común); cuesta una columna y una regla. **b** si solo siembran anuales | CU-7 |
| CU-P14 | (Corrección 12) ¿Tienen tierras alquiladas con pago en especie (quintales al dueño) o en aparcería o medianía? | a) En v1: renta en especie como costo del ciclo valuada a mercado y devengada (origen `renta_en_especie`), entrega como venta con factura; aparcería: la parte del dueño no entra como producto y Parcelas distingue los dos contratos; b) solo aparcería en v1 (no mueve dinero: la cosecha se registra neta); c) fuera de v1, sabiendo que el costo de esos ciclos sale bajo, con aviso en la ficha | **a** si alguna empresa lo usa hoy; si no, **c** con el aviso. **b** sola no sirve si hay renta en especie | CU-5, CU-7 |
| CU-P15 | (Corrección 6) Los jornaleros, ¿están inscritos en el IGSS y reciben prestaciones? ¿El costo del jornal suma un porcentaje de cargas laborales? | a) Sí: variable `factor_de_carga_laboral` por empresa (referencia ~43 % con planilla formal: IGSS 10.67, IRTRA 1, INTECAP 1, aguinaldo 8.33, bono 14 8.33, vacaciones 4.17, indemnización 9.72) contra una provisión; b) solo lo que se paga en efectivo (factor 0) y la ficha avisa que el costo excluye esas cargas | **a con 0 por omisión**: la empresa con planilla formal lo pone, la informal lo deja en 0 y ve el aviso. El contador valida el porcentaje de cada empresa | CU-3 |
| CU-P16 | (Corrección 5) Cuando una parte de la finca está en descanso, ¿el costo común se reparte sobre toda la superficie cultivable o solo sobre lo sembrado? | a) Sobre la superficie útil cultivable; la parte no sembrada va a gasto (NIIF 13.9); b) solo sobre lo sembrado; c) a por omisión y b como opción de gestión por empresa, con aviso | **c**: cumple la NIIF por omisión y deja la opción de gestión a quien la quiera, avisando | CU-6 |
| CU-P17 | (Corrección 4) ¿Hay maquinaria propia (tractor, bomba) cuya depreciación debe cargarse a los ciclos desde v1? | a) Sí: cargos por depreciación del mes (maquinaria → bolsa; plantación → campaña), con la orden de Activos fijos; b) solo la plantación productiva a su campaña; c) nada en v1 (la cosecha queda subvaluada) | **a**: el mismo mecanismo sirve para los dos y evita subvaluar la cosecha (NIIF 13.8, LAT art. 41) | CU-0b, CU-6b |
| CU-P18 | (Corrección 7) ¿Alguna empresa que use Cultivos llevará un ejercicio con el marco NIIF para las Pymes antes de que exista el valor razonable (CT-14)? | a) Sí, y acepta que el contador haga a mano el ajuste de la cosecha al valor razonable al cierre (con el aviso de Contabilidad); b) sí, y necesita el valor razonable en v1 (adelanta CT-14 y C1 b); c) no: todas llevan base fiscal | **a** (o **c**): v1 al costo se aparta de la NIIF 34.9 a sabiendas y lo dice; **b** adelanta el diferido, que es un proyecto aparte | CU-0c, CU-7 |
| CU-P19 | (Corrección 15) ¿La milpa se registra como un solo ciclo que da maíz y frijol, o como dos ciclos? | a) Un ciclo del cultivo «Milpa» con coproductos maíz y frijol (el costo se reparte por valor de referencia al cosechar); b) dos ciclos (maíz y frijol asociado) con costos separados, y cada labor se carga a uno | **a**: las labores de la milpa son comunes y no se pueden separar en el campo; el ciclo asociado queda para cultivos con costos propios | CU-2, CU-7 |
| CU-P20 | (S-2 a) ¿Basta `cultivos.asignaciones.ver` para ver en la bandeja las facturas y los egresos de la empresa? | a) No: además el `.ver` de Libro de compras y de Bancos (y `costos.ver`); b) sí, documentado: quien asigna costos puede ver compras y egresos | **a**: si no, la bandeja abre el libro y Bancos a quien no tiene esos permisos | CU-5 |
| CU-P21 | (S-4) ¿Cambiar la tarifa del jornal necesita un permiso propio? | a) Basta `costos.ver`; b) permiso `cultivos.labores.cambiar-tarifa` (ver montos y fijar el costo son derechos distintos) | **b**: el encargado puede ver costos sin poder subir la tarifa de una labor | CU-3 |
| CU-P22 | (S-6) ¿Ver la localidad basta para ver lo que se aplicó y cosechó en ella, aunque no vea la bodega? | a) No: `aplicaciones`, `cosechas` y sus renglones suman la política del alcance de bodegas; b) sí, documentado | **a**: Cultivos no debe mostrar lo que Inventarios oculta. Consecuencia: el encargado de campo necesita la bodega para ver sus aplicaciones | CU-4, CU-7 |
| CU-P23 | (S-8) Las órdenes de Cultivos a Activos fijos e Inventarios, ¿revisan los permisos de esos módulos? | a) No: basta el permiso de Cultivos; el documento o activo queda con `modulo_de_origen` y el usuario en su auditoría, y solo Cultivos lo anula; b) sí: iniciar producción exige además `activos-fijos.activos.crear` y aplicar insumos `inventarios.*.crear` | **a**: el encargado de campo no debe necesitar permisos de bodega ni de activos para registrar su trabajo, y el bloqueo `activo_de_otro_modulo` cierra el otro lado | CU-0b, CU-8 |
| CU-P24 | (Corrección 16, optativa) ¿Se marca en el concepto de gasto o bancario que no es asignable a producción (intereses, administración, ventas)? | a) Sí, marca que bloquea (paso CU-0d en Libro de compras y Bancos); b) solo aviso por el nombre | **a**: los intereses son siempre gasto (NIIF 25.2) y un aviso por nombre se pasa por alto | CU-0d, CU-5 |
| CU-P25 | (S-9 f) Al reemplazar el acta de una pérdida ya contabilizada, ¿se conserva el archivo anterior? | a) Sí: no se borra (queda desligado con su `sha256` en la auditoría permanente) y quitar el acta de una pérdida vigente se prohíbe; b) se borra y la auditoría guarda solo su `sha256` | **a**: el acta sostiene el IVA y la deducción; el costo de guardar un PDF es mínimo. Pide un ajuste pequeño a `AdjuntadorDeDocumento` (opción de no borrar) | CU-AR |
| CU-P26 | (S-14) La rentabilidad con datos de Ventas y cobros, ¿con qué ventas se calcula? | a) Con la RLS de cajas del usuario y el aviso «Solo incluye las ventas de las cajas que usted ve»; b) con una función `security definer` que suma todas (ve ingresos que Ventas le oculta) | **a**: no abre lo que Ventas protege; quien necesita la rentabilidad completa recibe todas las cajas | CU-10 |

Las preguntas 5 (ICT) y 6 (cuerda) del dictamen **no cambian este diseño**: Cultivos no calcula impuestos, y la cuerda ya se
configura por empresa en Parcelas. Se le pueden hacer al usuario para la configuración de su empresa.

## 18. Para validar con el contador antes de programar

**Respondido por el contador el 2026-12-02** (veredicto: correcto con ajustes; ver «Revisiones»):

1. **Costo provisional y liquidación**: aceptable (NIIF 13.16, LAT art. 41) con el presupuesto pendiente definido y la
   liquidación hecha (§3.6 punto 2).
2. **Productos conjuntos**: correcto (13.10), con valor relativo al momento de la separación y subproducto solo si es de
   poca importancia (§3.6 punto 3).
3. **Pérdida del cultivo en pie y el IVA**: la regla alcanza al cultivo en pie (certeza B); texto del aviso en §3.8.
4. **Renta en especie y aparcería**: dos contratos distintos (certeza B); queda como CU-P14.
5. **Partidas de §9.3**: con los dos ajustes de la corrección 18 (aplicados).
6. **Jornal informal**: tarifa con la bonificación proporcional; cargas laborales como CU-P15; texto del aviso en §3.9.
7. **Cuándo empieza a producir**: cuando es capaz de dar producción comercial (17.20); `meses_de_formacion` solo avisa.

**Queda para el contador** (al programar CU-CT): el porcentaje de cargas laborales de cada empresa que lo active, y la
partida manual del ajuste a valor razonable cuando el marco sea NIIF (CU-P18).

## 19. Pendientes que este diseño deja anotados

- El régimen primario y pecuario se llama `primario` y `pecuario` en Libro de compras y `primario_pecuario` en Libro de
  ventas: conviene un solo catálogo o una equivalencia documentada (no es de Cultivos).
- Ganadería usará el mismo patrón (órdenes de Inventarios con origen, activo de origen en Activos fijos para reproductores,
  regla «lo contabiliza el origen»): su diseño debe partir de §4 de este.
- Fase 2: valor razonable (C1 b, C2 b) con el diferido de CT-14; liquidaciones de beneficio, ingenio y tabacalera con
  anticipos de habilitación (C9); costo por hora de máquina; cargo de depreciación sin confirmación manual (evento mensual
  de Activos fijos); indemnización de seguro agrícola; mapa del ciclo con los polígonos de Parcelas (PA-6).
- **Terceros**: sumar `terceros_id_cuenta_unico (id, cuenta_id)` en `terceros.terceros` para que las llaves desde otros
  módulos garanticen la cuenta (S-13 b).
- **Core**: `AdjuntadorDeDocumento` con opción de conservar el archivo anterior (si CU-P25 = a).
- **Retiro de cosecha para el dueño o su familia**: por Ventas y cobros con factura (Ley del IVA art. 3 num. 6), no como
  `consumo_interno`; conviene que Inventarios lo advierta en ese destino (corrección 19).
- **Deterioro**: Contabilidad no tiene aún una regla para la provisión por valor neto realizable ni su diferencia
  temporaria; hoy es partida manual.

## 20. Revisiones (2026-12-02)

Dictamen del contador sobre este diseño (**correcto con ajustes**; acepta las correcciones del arquitecto a C7 y C8) y
revisión de `seguridad` (S-1 a S-15). Lo aplicado:

| Observación | Dónde | Qué cambió |
|---|---|---|
| Contador 1 (doble conteo del jornal) | §3.4, §6.4, §15 R-1 | Fuera el ejemplo «jornal por transferencia»; la bandeja no ofrece pagos de `jornales_por_pagar`; error `movimiento_de_jornales_no_asignable` |
| Contador 2 (fecha de la asignación) | §3.4, §5.11, §7, §13 | Fecha del documento o movimiento, acotada al cierre del ciclo y al primer período abierto con aviso; `fecha_del_origen`; reporte con lo no asignado del período |
| Contador 3 (aviso de deducibilidad) | §3.4, §12 | Aviso fijo con la Ley del IVA art. 52 |
| Contador 4 (depreciación) | §0, §2, §3.2, §3.4, §3.5, §4.2, §5.11 b, §9, §16 | Tabla `cargos_por_depreciacion`, origen `depreciacion`, orden `activos-fijos.depreciacion_del_mes`, paso CU-6b; CU-P17 |
| Contador 5 (capacidad normal) | §0, §5.12, §4.3, §10.4 | Base superficie útil × días, `monto_no_absorbido`, reparto de cierre, rol `costos_agricolas_no_absorbidos`, opción `solo_sembrado` con aviso; CU-P16 |
| Contador 6 (jornal) | §3.9, §5.9, §10.4 | Bonificación en la tarifa, `factor_de_carga_laboral` y rol `cargas_laborales_por_pagar`, textos nuevos, art. 102, DPI; CU-P15 |
| Contador 7 (marco NIIF) | §0, §3.6, §4.3 | Dicho que v1 se aparta de la 34.9 y del C1 c; aviso de Contabilidad; CU-P18 |
| Contador 8 (presentación) | §3.2, §4.3, §13 | Nombres NIIF en roles y semilla; reporte 2 renombrado |
| Contador 9 (deterioro) | §3.6, §7, §13, §19 | Aviso «Deterioro posible» en hoja de costo y cultivos al cierre; ajuste en Contabilidad |
| Contador 10 (cosechas en formación) | §2, §3.2, §5.13, §9.3 | `cosechas.valuacion`, rol `ingresos_por_produccion_en_formacion`; CU-P13 |
| Contador 11 (pérdidas) | §3.8, §12 | Mermas normales; aviso también con solo informe técnico; texto nuevo; el acta no se borra al anular |
| Contador 12 (renta en especie, aparcería) | §0, §2, §3.4, §4.4, §5.11, §9.3 | Origen `renta_en_especie` condicionado; CU-P14 |
| Contador 13 (presupuesto pendiente, 31-dic) | §3.6, §6.3, §7 | Fórmula definida; fecha del cierre en la última cosecha; aviso en el cierre del ejercicio |
| Contador 14 (`costo_real`) | §3.5, §5.15, §7 | Definido como suma de cargos; prueba de pérdida parcial |
| Contador 15 (conjuntos y milpa) | §3.3, §3.6, §5.3, §5.13, §5.7 | Precio copiado a la cosecha; subproducto solo si es menor (aviso del 10 %); milpa = un ciclo con coproductos; `factor_de_ocupacion` del asociado; CU-P19 |
| Contador 16 (no asignable) | §3.4, §4.4, §16 | Marca en el concepto, paso CU-0d; CU-P24 |
| Contador 17 (inicio de producción) | §3.2, §5.1 | `meses_de_formacion` orientativo |
| Contador 18 (partidas) | §9.3 | Variación contra el inventario del insumo; cierre contra el destino de lo salido |
| Contador 19 (retiro para el dueño) | §15 R-8 b, §19 | Anotado: Ventas y cobros con factura |
| S-1 (oyentes sin la localidad) | §3.4, §5.17, §9.1, §16 | Funciones `security definer` acotadas para leer y para escribir el recálculo; pruebas con operador sin la localidad |
| S-2 (bandeja) | §3.4, §6.4, §11 | `.ver` del módulo dueño y `costos.ver` en el caso de uso; misma localidad; CU-P20 |
| S-3 (`costos.ver`) | §10.1, §14 | Tabla ruta por ruta; permiso `.cargar-saldo-inicial`; errores sin montos |
| S-4 (tarifa) | §3.9, §6.4 | `tarifa_sin_permiso` y `monto_sin_permiso` en vez de ignorar; manual exige `costos.ver`; CU-P21 |
| S-5 (tablas hijas) | §5 (general), §5.9, §5.10, §5.12, §5.13, §5.14, §5.17, §13 | `localidad_id` con llave compuesta al padre y política de alcance en todas |
| S-6 (bodegas) | §5 (general), §5.10, §5.13, §11 | `politicaPorAlcance(ALCANCE_DE_BODEGAS)` con la recomendación; `campo/recientes` por la RLS de Inventarios; CU-P22 |
| S-7 (falla cerrada) | §4.1, §4.2 | Validación de todas las entradas y del origen; `entradas_de_origen_invalidas`; pruebas negativas |
| S-8 (órdenes sin permisos de otro módulo) | §3.7 | Escrito como decisión pendiente con la recomendación; CU-P23 |
| S-9 (acta) | §5.14, §10.2, §11, §16 | `AdjuntadorDeDocumento`, llave compuesta, disparador de `recurso_dueno`, `sha256`, `adjuntar`/`quitar`, anulada sin acta nueva; CU-P25 |
| S-10 (privilegios) | §5.7, §5.18, §6.3 | Clase/localidad/cultivo nunca cambian; sin `delete` en ciclos y plantaciones (funciones); `parcelas_de_ciclos` sin cascade; `costo_total` solo por la función; prueba de todas las tablas |
| S-11 (auditoría) | §10.2, §5.3, §5.5, §5.19 | DTO completo; casos que faltaban; cierres como `cultivos.ciclos`; acciones del catálogo; más recursos permanentes |
| S-12 (Excel) | §14 | Motor común para el presupuesto; referencias fuera del alcance como «no existe»; celdas de texto |
| S-13 (llaves) | §5 (general) | Llaves compuestas con `empresa_id`; tercero leído por RLS (pendiente Terceros en §19); mensajes de únicos sin datos |
| S-14 (rentabilidad) | §13 | Con la RLS de cajas y aviso; CU-P26 |
| S-15 (texto) | §1 punto 7, §6.4, §10.1 | **No aplicado en lo de la ruta**: verificado que `ALCANCE_DE_LOCALIDADES` sí está en `alcance-de-localidades.ts`. Aplicado: errores y avisos sin códigos, montos ni áreas de lo que el usuario no ve |

## 21. Respuestas del usuario (2026-12-02)

- **Todas las recomendaciones aceptadas** (CU-P1 a CU-P26), con lo que el usuario dijo de sus fincas:
  - **Hay plantaciones** (café, aguacate…): CU-P3 = a (exigir Activos fijos para iniciar producción) y **CU-P13 = a** (las cosechas
    de formación entran a bodega a valor de referencia menos costos de venta contra «Ingresos por producción en formación»).
  - **Hay renta en especie o aparcería:** **CU-P14 = a** en v1 (renta en especie como costo del ciclo, valuada a mercado y devengada;
    la entrega se factura como venta; aparcería: la parte del dueño no entra como producto; Parcelas distingue los dos contratos).
  - **Hay jornaleros con IGSS:** **CU-P15 = a**, variable `factor_de_carga_laboral` por empresa (0 % por omisión; el contador fija el
    de cada empresa).
  - **Hay ventas a beneficio, ingenio o tabacalera con anticipos:** CU-P11 queda en **fase 2 con diseño propio** (es cartera, cuentas
    por pagar e inventario); se prioriza al terminar la v1 de Cultivos.

## 22. Adenda: caso de una finca real (2026-12-02)

**El caso.** Una finca familiar siembra tabaco, milpa (una parte se corta para silo y otra se deja para grano), papaya y
otros cultivos. Vende en la finca a coyotes e intermediarios, sin contrato ni anticipos (no es CU-P11). En la misma empresa
hay jornaleros afiliados al IGSS y jornaleros sin afiliar. El usuario lo dijo así: «no siempre se paga IGSS ya que son
formales las empresas»; se entiende «ya que **no** siempre son formales». El contador lo dictaminó el mismo día:
**correcto con ajustes**. Esta adenda manda sobre lo anterior donde lo contradiga: §3.2, §3.3, §3.6, §3.9, §5.1, §5.3,
§5.9, §5.11 b, §5.13, §9.3, §10.4 y §16.

Certezas del dictamen: **A**, texto legal leído; **M**, norma conocida sin texto verificado; **B**, fuente secundaria o
discutible. Los avisos con certeza B (régimen primario, NIT obligatorio, numeral de la LAT sobre deducibilidad) se programan
con su texto, pero el contador los confirma en la fuente oficial antes de CU-3 y CU-7.

### 22.1 Cargas laborales por trabajador (reemplaza el factor único de §3.9; vuelve a preguntar CU-P15)

**Qué estaba mal** (dictamen §5):
1. Un solo `factor_de_carga_laboral` por empresa no distingue al afiliado del no afiliado.
2. El factor se aplicaba sobre `costo_de_jornales`, que incluye la bonificación incentivo. La bonificación no es base de
   las prestaciones ni de las cuotas (Decreto 37-2001), así que la carga salía inflada.

**Regla nueva**:
- Las **prestaciones** (aguinaldo, bono 14, vacaciones e indemnización) se deben a **todo** trabajador, esté o no en el
  IGSS.
- Las **cuotas patronales** (IGSS, IRTRA e INTECAP) se calculan **solo sobre los afiliados**.
- La base de las dos es el **salario sin la bonificación**.
- La cuota laboral (4.83 %) no es de Cultivos: se descuenta del salario y la llevará Planilla.

```
base por jornal   = max(tarifa − bonificacion_diaria, 0)
prestaciones      = round(jornales × base × factor_de_prestaciones ÷ 100, 2)                  (todos)
cuotas_patronales = round(jornales_con_igss × base × factor_de_cuotas_patronales ÷ 100, 2)   (solo afiliados)
carga_laboral     = prestaciones + cuotas_patronales
```

**Configuración** (cambia §10.4; solo los niveles empresa e instalación; se declara en `configuracion.ts`):

| Clave | Nivel | Por omisión | Para qué |
|---|---|---|---|
| `cultivos.jornales.factor_de_prestaciones` | empresa | `0` | % de prestaciones sobre la base, para todos (referencia: 30.55 = 8.33 + 8.33 + 4.17 + 9.72, M) |
| `cultivos.jornales.factor_de_cuotas_patronales` | empresa | `0` | % de cuotas sobre la base, **solo afiliados** (referencia: 12.67 = IGSS 10.67 + IRTRA 1 + INTECAP 1, M) |
| `cultivos.jornales.bonificacion_diaria` | empresa | sin valor | Parte de la tarifa que es bonificación incentivo (Q250 ÷ días del mes). Se **exige** cuando algún factor es mayor que 0 (`bonificacion_no_configurada`) |
| `cultivos.jornales.salario_minimo_agricola_diario` | empresa, instalación | sin valor | Sin bonificación. Con valor, avisa cuando la base queda por debajo |
| `cultivos.jornales.cuotas_de_referencia` | instalación | `12.67` | Solo para estimar en el reporte «Jornales sin IGSS» la cuota que no se paga |

Sale la variable `cultivos.jornales.factor_de_carga_laboral`. No hay datos que convertir porque el esquema no existe.

**Afiliación por trabajador** (pendiente de CU-P28, con su recomendación):
- Catálogo nuevo **`cultivos.jornaleros`**: `politicaPorEmpresa()`, sin localidad, porque un jornalero trabaja en varias
  fincas.

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `nombre` | text | no | 1–120 |
| `dpi` | char(13) | sí | Objeto de valor `Dpi`; único parcial normalizado por empresa `where dpi is not null` |
| `tercero_id` | uuid | sí | Llave simple a `terceros.terceros`; el dominio lo lee por la RLS (S-13 b) |
| `afiliado_igss` | boolean | no | `default false` |
| `numero_de_afiliacion` | text | sí | 1–20, solo dígitos; check `numero_de_afiliacion is null or afiliado_igss` |
| `factor_propio` | numeric(5,2) | sí | `between 0 and 100`. Solo si CU-P28 = b: reemplaza la suma de los dos factores de la empresa para este trabajador |
| `activo` | boolean | no | `default true` |

  - Índices: `(empresa_id, activo)` y `(tercero_id) where not null`.
  - Permisos `cultivos.jornaleros.ver`, `.crear`, `.editar` (incluye inactivar y reactivar), `.eliminar`, `.importar` y
    `.exportar`. Ver el DPI y el número de afiliación exige `.ver`.
  - Se elimina solo si no tiene labores (`jornalero_en_uso`). Eliminar, inactivar y reactivar auditan con el DTO. Cambiar
    `afiliado_igss` o `factor_propio` audita `corregir`, con el antes y el después, porque cambia la carga de las labores
    **futuras**. Las labores ya registradas copian el dato y no cambian.
  - Excel: va en **Administración**, así que importa y exporta.
  - Cuando exista Planilla, ella será la dueña de los trabajadores, y este catálogo pasará a ella con una migración de
    datos (anotado en §22.9).

- **`cultivos.trabajadores_de_labor`** (cambia §5.9):
  - Lleva `jornalero_id` (FK compuesta `(jornalero_id, empresa_id)`), `tercero_id` o `nombre`, y un check de **uno de los
    tres**.
  - `afiliado_igss boolean not null` es copia del jornalero o se escribe si se usó nombre libre.
  - `factor_aplicado numeric(5,2) not null`.
  - `prestaciones` y `cuotas_patronales` son `numeric(14,2) not null`.
  - Índice `(jornalero_id) where not null`.
- **`cultivos.labores`** (cambia §5.9): quitar `factor_de_carga_laboral` y agregar:

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `bonificacion_diaria` | numeric(14,2) | no | `default 0`, `>= 0`; copia de la variable; check `bonificacion_diaria <= coalesce(tarifa, 0)` |
| `jornales_con_igss` | numeric(8,2) | no | `default 0`, `between 0 and jornales`, múltiplo de 0.5 |
| `factor_de_prestaciones`, `factor_de_cuotas_patronales` | numeric(5,2) | no | `default 0`, `between 0 and 100`; copias |
| `prestaciones`, `cuotas_patronales` | numeric(14,2) | no | `>= 0` |
| `carga_laboral` | numeric(14,2) | no | Check `= prestaciones + cuotas_patronales` (cambia el check de §5.9) |

  - **Sin detalle de trabajadores**: el formulario pregunta «¿Cuántos jornales son de trabajadores en el IGSS?» (por
    omisión 0). Los checks de SQL cubren las dos fórmulas de arriba.
  - **Con detalle**: el dominio exige que `jornales_con_igss` sea igual a la suma de los jornales de los renglones
    afiliados, y que la carga de la labor sea igual a la suma de la carga de sus renglones (el último renglón absorbe el
    redondeo).
  - Con `factor_propio` (si CU-P28 = b), la carga de ese renglón usa su factor y la de la labor es la suma.
- **Auxiliar**: sin cambio. La fila `jornales` sigue siendo `costo_de_jornales + carga_laboral`.
- **Contabilidad** (dictamen, corrección 8; cambia §4.3, §9.3 y CU-0c): el rol `cargas_laborales_por_pagar` se divide en
  **`prestaciones_por_pagar`** y **`cuotas_patronales_por_pagar`**. La partida de la labor acredita cada una por su monto.
  La bandeja (§3.4, §6.4) excluye los movimientos ligados a cualquiera de los dos roles.
- **Avisos** (no bloquean; texto del dictamen):
  1. Labor con `jornales_con_igss < jornales` (o renglones sin afiliar): «La ley obliga a inscribir en el IGSS a todo
     trabajador desde el primero (AG 9-2023). El IGSS puede cobrar las cuotas atrasadas con recargos, y el salario sin
     planilla del IGSS puede no ser deducible del ISR».
  2. Siempre que `factor_de_prestaciones = 0`: «Las prestaciones (aguinaldo, bono 14, vacaciones, indemnización) se deben
     aunque el trabajador no esté en el IGSS; el costo de este jornal no las incluye». Reemplaza la leyenda de §3.9.
  3. Base por debajo de `salario_minimo_agricola_diario`: «La tarifa sin bonificación es menor que el salario mínimo
     agrícola».
  4. El del libro de salarios (art. 102), que ya está en §3.9.
- **Reporte nuevo «Jornales sin IGSS»** (§13, sección Reportes, imprime y exporta):
  - Por mes, localidad, ciclo y jornalero: jornales sin afiliar, base y **cuota patronal omitida estimada** (base ×
    `factor_de_cuotas_patronales`, o `cuotas_de_referencia` si el factor es 0).
  - Lo usa el contador para evaluar una provisión o una nota de pasivo contingente (NIIF Pymes 21.4 y 21.15). **No genera
    partida**: el dictamen desaconseja cargar al ciclo la cuota que no se paga.
  - Exige `cultivos.reportes.ver` y `costos.ver`. Prueba con un usuario de una sola localidad.

### 22.2 Papaya y plantas productoras de vida corta (cambia §3.2, §5.1, §5.7 y CU-P3)

Según el dictamen §1, la papaya es una **planta productora**: da fruta de 12 a 24 meses después de 7 a 9 meses de
formación. Formarla en `formacion` → Activos fijos → `campana` es desproporcionado.

- **`cultivos.cultivos.tratamiento_de_siembra`** text nulo, `in ('plantacion','ciclo_productivo')`, con el check
  `(clase = 'anual') = (tratamiento_de_siembra is null)`.
  - Por omisión es `plantacion` en `permanente` y `semipermanente`.
  - No se cambia si el cultivo tiene plantaciones o ciclos (`tratamiento_en_uso`).
  - La ayuda dice: «Ciclo productivo: para plantas de vida corta (papaya, piña, maracuyá; hasta unos 3 años). Es la
    política contable de la empresa; documéntela con su contador».
- **Clase de ciclo nueva `productivo`** (§5.7):
  - `clase in ('anual','formacion','campana','productivo')`.
  - El check de la plantación pasa a ser `(clase in ('anual','productivo')) = (plantacion_id is null)`.
  - El dominio exige que el cultivo del ciclo sea `ciclo_productivo` para `productivo`, y `plantacion` para `formacion` o
    `campana`.
  - Va **de la siembra a la renovación**: un solo ciclo largo, sin plantación, sin Activos fijos y sin traslado.
  - Uso de la parcela: admite `cultivo_permanente` y `cultivo_anual` (§3.3).
  - Todo su costo, también el de formación, va a las cosechas con el costo provisional de §3.6. La
    `produccion_esperada` es la de **toda la vida** de la plantación.
  - Para la NIIF equivale a depreciar por unidades de producción (17.22). Para el ISR es costo de producción (LAT
    arts. 41 y 42 num. 3); certeza M.
  - Se cierra como un anual. La regla de §3.6 sobre ciclos que cruzan el 31-dic aplica tal cual. Si la producción esperada
    cambia mucho a mitad de la vida, el usuario la corrige: afecta las cosechas siguientes y la liquidación absorbe lo
    demás (`EditarCiclo` audita `corregir`).
- **CU-P3 = a** (exigir Activos fijos) aplica **solo** a `plantacion`. `IniciarProduccion` no existe para
  `ciclo_productivo`.
- **Semilla** (§5.1): se suma **Papaya** (`semipermanente`, `ciclo_productivo`). Piña y Plátano pasan a `ciclo_productivo`
  si CU-P27 = a.
- **Calidades de la papaya** (primera, segunda, rechazo): como el tabaco (§22.4).

### 22.3 Milpa: silo y grano son destinos, no coproductos (cambia §3.3, §3.5, §3.6, §5.3 y §5.7)

El dictamen §2 dice que el surco que se corta para silo ya no da grano. Silo y grano son **destinos alternativos por
área**: comparten el costo hasta que se decide qué se corta y después cada uno lleva el suyo. El frijol intercalado sigue
siendo coproducto en los dos (CU-P19 = a no cambia) y el rastrojo del grano sigue siendo subproducto.

**Catálogo nuevo `cultivos.destinos`** (`politicaPorEmpresa()`):
- Columnas: `nombre` 1–40, único normalizado por empresa, y `activo`.
- Semilla perezosa: Grano, Silo, Forraje verde, Elote.
- Permisos: los de `cultivos.cultivos.*`, porque es parte del catálogo de cultivos.
- Excel en Administración.

**Columnas nuevas**:

| Tabla | Columna | Tipo | Nulo | Regla |
|---|---|---|---|---|
| `productos_de_cultivo` | `destino_id` | uuid | sí | FK compuesta `(destino_id, empresa_id)`. Nulo = el producto sale en cualquier destino (el frijol de la milpa). Índice |
| `productos_de_cultivo` | `cuenta_en_produccion` | boolean | no | `default false`; `true` en el principal (check). Ver §22.4 |
| `productos_de_cultivo` | `merma_normal_pct` | numeric(5,2) | sí | `between 0 and 90`; merma normal esperada después de la cosecha (fermentación del silo). Propone la de la cosecha |
| `ciclos` | `destino_id` | uuid | sí | FK compuesta; nulo = sin destino definido |
| `ciclos` | `dividido_de_ciclo_id` | uuid | sí | FK compuesta `(…, empresa_id, localidad_id) → ciclos`; `<> id`; índice parcial |

- La PK de `productos_de_cultivo` deja de ser `(cultivo_id, articulo_id)`: pasa a ser un `id` con un único
  `(cultivo_id, articulo_id, coalesce(destino_id, '00000000-0000-0000-0000-000000000000'))`. Así el mismo artículo puede
  ser principal en un destino y subproducto en otro.
- El único parcial del principal pasa a ser `(cultivo_id, destino_id) nulls not distinct where papel = 'principal'`
  (PostgreSQL 16).
- `RegistrarCosecha` solo acepta productos sin destino o del destino del ciclo (`producto_de_otro_destino`).

**Dos formas de registrarlo**:
1. **Se decide al sembrar**: dos ciclos desde el inicio, cada uno con su destino, sus parcelas y su área. No necesita nada
   nuevo.
2. **Se decide después**, que es lo normal: caso de uso nuevo **`DividirCiclo`**.
   - Recibe el ciclo de origen, la fecha de la decisión, el destino nuevo, las parcelas y el área que pasan, la
     producción esperada del ciclo nuevo y, si se quiere, la del origen corregida.
   - En una transacción:
     - bloquea el ciclo de origen (`for update`) y toma el candado de cada parcela (§3.3);
     - crea el ciclo nuevo (misma localidad, cultivo y variedad, `en_curso`, `dividido_de_ciclo_id` = el origen) y
       **rebaja** `area_sembrada_m2` de las parcelas del origen;
     - pasa el **costo acumulado a la fecha, rubro por rubro**, en proporción a los m² que pasan (área trasladada ÷ área
       del origen). El último rubro absorbe el redondeo.
   - Reglas:
     - el origen está `en_curso`, es `anual` y **no tiene cosechas vigentes** (`ciclo_con_cosechas`);
     - la fecha no es anterior a la última fila del auxiliar del origen;
     - el área que pasa es mayor que 0 y menor que la del origen.
   - Permisos: `cultivos.ciclos.dividir` (nuevo) y `costos.ver`, porque mueve dinero.
   - Auditoría `dividir`, con el origen como estaba (incluido su presupuesto).
   - Se deshace con `AnularDivision`: solo si el ciclo nuevo no tiene más filas que la del traslado.
   - El presupuesto del origen **siempre se rebaja** en la proporción de la división (la misma del costo) y la pantalla
     ofrece copiar al nuevo exactamente lo rebajado: se reparten **todos los meses**, no solo los que faltan (respuesta
     del representante del usuario del 2026-12-14 en «CU-6dc hecho»; Prototype, como `CopiarPresupuesto`).

**Tablas nuevas** (migración `0009_cu6d_division_de_ciclos`):
- **`cultivos.divisiones_de_ciclo`**:
  - `ciclo_de_origen_id` y `ciclo_nuevo_id` (FK compuestas con `localidad_id`), `localidad_id` (alcance), `fecha`,
    `area_trasladada_m2 numeric(14,2) > 0`, `area_del_origen_m2 numeric(14,2)` (check `area_trasladada_m2 <
    area_del_origen_m2`) y `monto numeric(14,2) >= 0`, con la anulación completa.
  - Único parcial `(ciclo_nuevo_id) where estado = 'vigente'`.
- **`cultivos.renglones_de_division`**:
  - `division_id` y `localidad_id` (FK compuesta al padre, cascade; S-5), `rubro_id` y `monto numeric(14,2) > 0`.
  - El dominio exige que la suma de los renglones sea igual al `monto` de la división.
- RLS de las dos: empresa + alcance. Privilegios como `asignaciones` (§5.18): sin `delete`; `update` solo en las columnas
  de la anulación.

**Auxiliar** (§3.5, §5.16):
- Origen nuevo **`traslado_entre_ciclos`** (±): una fila − en el origen y una + en el nuevo por cada renglón de la
  división.
- Como los dos lados comparten `origen_id` (el renglón), el único del auxiliar pasa a ser `(origen, origen_id, ciclo_id,
  es_reversa)`.
- El **costo real** (§3.5) suma `traslado_entre_ciclos` con su signo: es un cargo que sale de un ciclo y entra al otro. Si
  no se sumara, el origen liquidaría un costo que ya no es suyo.
- La hoja de costo lo muestra en su rubro, con la leyenda «Traslado al ciclo X» o «Traslado desde el ciclo X».
- Contabilidad: **sin partida**, porque las dos cuentas son `cultivos_en_proceso`. Si algún día hay una cuenta por
  cultivo, se reclasifica (anotado para CU-CT).

Después de la división, cada ciclo recibe la bolsa con su propia área (§5.12) y lleva sus labores directas:
- **silo**: picado, plástico, melaza o inoculante, compactación y acarreo;
- **grano**: tapisca, desgrane y secado.

**Medición del silo** (dictamen §2; cambia §5.13; vale para toda cosecha):

| Columna de `renglones_de_cosecha` | Tipo | Nulo | Regla |
|---|---|---|---|
| `metodo_de_medicion` | text | no | `default 'bascula'`, `in ('bascula','volumen','conteo','estimado')` |
| `volumen_m3`, `densidad_t_m3` | numeric(12,3), numeric(6,3) | sí | Los dos con `volumen` (check); densidad `between 0.1 and 2`. El dominio calcula la cantidad bruta = volumen × densidad, convertida a la unidad base |
| `merma_normal_pct` | numeric(5,2) | sí | Propuesta del producto. La cantidad que entra es la bruta × (1 − merma) |
| `cantidad_bruta` | numeric(14,4) | sí | `>= cantidad`; nula si no hay merma |
| `humedad_pct` | numeric(5,2) | sí | `between 0 and 100`; informativa (grano, tabaco) |
| `boleta_de_bascula` | text | sí | 1–40 |

- La **merma normal de fermentación** (de 10 % a 20 %, cifra técnica B) se descuenta **al registrar** la cosecha. El costo
  no baja, así que **sube el costo unitario**, que es lo que pide la sección 13.13 para la merma normal.
- Lo podrido o con moho fuera de lo normal se registra después como faltante en Inventarios con su causa (§22.5) y va a
  gasto.
- El costo provisional (§3.6) del silo se expresa en toneladas del silo ya fermentado.

**Uso del silo** (Cultivos no interviene, solo Inventarios):
- **Ganado propio de la misma empresa**: Ganadería lo saca por GAN-10 (`registrar_salida_para_otro_modulo`) al costo
  promedio, sin IVA y sin utilidad interna (Ley del IVA art. 3 num. 6, certeza A; NIIF sección 23).
- **Venta a un vecino**: por Ventas y cobros, con factura.
- **Animales del dueño**: es retiro y va por Ventas y cobros con factura, con base no menor que el costo (R-8 b).
- **Otra empresa de la cuenta**: es una venta con factura.
- **Pendiente para Ganadería** (INV-GA): confirmar que la salida acepta artículos `producto_terminado`, porque el producto
  de una cosecha lo es (§5.3).

**Respuesta del representante del usuario (2026-12-14), CU-6d: costo que llega tarde a un ciclo dividido**

Hallazgo: la división guarda una foto del costo a su fecha. Lo que después se anula, se recalcula o se registra con fecha anterior en el ciclo de origen cae entero en el origen. El silo y el grano quedan mal medidos, un rubro del origen puede quedar negativo y el ciclo nuevo conserva un costo que ya no existe.

Resumen del dictamen del contador: el reparto proporcional por área de §22.3 está bien. Lo que falla es tomar el costo como una foto. Todo lo gastado hasta la división es costo común de los dos ciclos, y la división es el punto de separación. Por eso lo que decide a qué ciclo va un costo es el período al que pertenece, no el día en que se registra. La base es NIIF para las PYMES: 13.6 a 13.8, distribución racional y coherente; 10.7, uniformidad; y 34.8 a 34.10, modelo del costo. También el Código de Comercio, art. 368, y el Decreto 10-2012, arts. 21 y 41. El contador recomienda (b), repartir, y descarta (a), bloquear, como regla general: el recálculo llega por evento de Inventarios y no se puede bloquear, la división queda trabada porque el ciclo nuevo enseguida tiene labores propias, y lleva a registrar correcciones con fechas falsas. Los números de párrafo de la NIIF están pendientes de verificar contra el PDF oficial.

Decisiones:
1. **Camino (b), repartir, como valor predeterminado.**
   - Se reparte todo costo cuya **fecha del hecho original** sea igual o anterior a la fecha de la división, aunque se registre después:
     - una anulación (aunque su fila contraria lleve la fecha del día en que se anula);
     - un recálculo de insumos (cuenta la fecha de la aplicación);
     - una labor registrada después con fecha anterior.
   - Se usa la proporción guardada (`area_trasladada_m2 / area_del_origen_m2`) con la regla de redondeo de `traslado-de-costos.ts`. Para cada rubro, ajuste = redondeo(proporción × costo del origen con fecha igual o anterior a la división, sin contar los traslados de esta división) − lo ya trasladado. Así no se acumulan centavos.
   - El ajuste se registra como un par de filas `traslado_entre_ciclos`:
     - fecha: la mayor entre la fecha de la fila que lo causa y la de la división;
     - en la misma transacción que el movimiento que lo causa, también dentro de la función `security definer` del recálculo (§5.17);
     - rastreable hasta el movimiento que lo causó y hasta la división;
     - en la hoja de costo, con la leyenda «Ajuste de la división con el ciclo X por <labor o aplicación> del <fecha>».
   - Si hay varias divisiones (repetidas o en cadena), se aplican en orden cronológico.
   - La tabla de ajustes de la división (o una solución equivalente, porque el `origen_id` del auxiliar hoy es el renglón de la división) la diseña `arquitecto-de-datos`.
2. **Configurable**: `cultivos.divisiones.costo_anterior_a_la_division`, en los niveles cuenta y empresa, con los valores `repartir` (predeterminado) o `al_origen`.
   - `auditada: true`, con motivo obligatorio.
   - Rige solo hacia adelante: no reprocesa ajustes ya hechos.
   - El recurso de auditoría se agrega a `core.recursos_de_auditoria_permanente`.
   - No se ofrece «bloquear» como política general.
3. **Fijo (protege controles y cierres)**:
   - Con `al_origen`, se rechaza un movimiento que deje negativo un rubro del origen.
   - Si el otro ciclo ya está cerrado:
     - lo que viene de un **recálculo** va a `variacion_de_produccion_agricola`, igual que en §3.6.5;
     - una **operación manual** en el origen se rechaza con el mensaje «El ciclo X, que salió de este, ya está cerrado. Reábralo o registre la corrección con fecha posterior a la división».
   - El ciclo nuevo no acepta movimientos con fecha anterior a su división. Lo del período compartido se registra en el origen y se reparte.
4. **Fecha de la división (fijo)**:
   - no puede ser futura (según la hora de Guatemala);
   - no puede ser anterior a la siembra del origen ni a la fecha de inicio o del saldo inicial de la empresa en el sistema;
   - no puede ser anterior a la última fila del auxiliar del origen (se mantiene la regla actual).
   - Si además no puede ser anterior a un reparto de cierre del mes posterior en la localidad, lo define `arquitecto-de-datos`.
5. **Primer hallazgo (asociados)**: `AnularDivision` se rechaza si el ciclo nuevo tiene asociados abiertos, igual que `AnularCiclo` (integridad del área, §3.3).
6. **Momento**:
   - Antes de unir CU-6d: los puntos 4 y 5, la regla del ciclo nuevo y la salvaguarda contra rubros negativos.
   - El reparto completo (puntos 1 y 2) va en el paso inmediato **CU-6e**. CU-7 (cosechas) depende de CU-6e y no se une sin él, porque ahí el error empieza a llegar al inventario.

Por qué: se acepta la recomendación argumentada del contador. Es lo contablemente correcto y aplica la misma política a hechos iguales. No hay clientes todavía, así que se elige lo correcto y se deja configurable. Solo queda fijo lo que protege un control o un cierre ya hecho. El dueño puede cambiar esta decisión.

- **Hecho en CU-6d (2026-12-14)**: fecha (futura, anterior a la siembra del origen o al inicio de la empresa: `division_invalida`); `AnularDivision` rechaza asociados abiertos; el ciclo nuevo rechaza costos con fecha anterior a su división (`movimiento_anterior_a_la_division`, en `AuxiliarDeCostosDrizzle` con `GuardasDeDivision`); el origen rechaza una anulación que deje un rubro negativo (`rubro_del_origen_negativo`); el reparto de la bolsa no incluye al ciclo nuevo en meses anteriores a su división. Lo que queda para CU-6e: el reparto del costo tardío, la configuración, el recálculo de Inventarios (que escribe en SQL y no pasa por esas guardas) y el ciclo ya cerrado.
- **Hecho en CU-6e (2026-12-14)**: el reparto completo de los puntos 1 a 3 (ajustes por anulaciones, recálculos y registros con fecha anterior a la división; política `repartir` o `al_origen` fijada en cada división; ciclo nuevo cerrado), con la salvaguarda del rubro negativo solo con `al_origen`. Ver «CU-6e hecho».

### 22.4 Tabaco: curado, peso seco y calidades (cambia §3.6 punto 3, §5.3, §5.4 y §5.11 b)

- **El curado se queda dentro del ciclo** (dictamen §3):
  - Rubro nuevo **«Curado y clasificación»**: leña, ensartado, jornales y la depreciación de la galera o el horno.
  - **La cosecha se registra al salir curada y clasificada**, pesada en seco. La hoja verde no se registra, porque nadie
    la pesa.
  - La `produccion_esperada` del ciclo y el costo provisional van en **kilos o libras de tabaco curado**. La ayuda del
    campo lo dice: «Producción esperada en la unidad en que se vende: tabaco curado, grano a la humedad de referencia,
    silo en toneladas fermentadas».
  - La pérdida de 80 % a 90 % de peso al curar no se registra en ningún lado: es parte del proceso.
- **Semilla** (§5.4):
  - Rubros nuevos: «Curado y clasificación» y «Ensilado».
  - Tipos de labor nuevos: Corte de hoja, Ensartado, Curado, Clasificación, Picado y ensilado.
  - `tipos_de_labor` suma **`es_transformacion boolean not null default false`**, `true` en Curado y en Picado y ensilado
    (§22.6).
- **Calidades con precio distinto** (dictamen §3; vale también para la papaya y el café):
  - Cada calidad es **un artículo distinto** con papel `principal` o `coproducto`, su `precio_de_referencia` y
    **`cuenta_en_produccion = true`**. Por ejemplo, Tabaco primera es el principal y Tabaco segunda, tercera y bajera son
    coproductos.
  - La columna `calidad` (texto) se queda solo para calidades **sin** precio distinto.
  - Costo provisional de una cosecha:
    1. Total = costo unitario provisional × la suma de las cantidades de los renglones con `cuenta_en_produccion`,
       convertidas a la unidad base del principal. Si no son convertibles, error `calidades_en_unidades_distintas` en
       `GuardarProductosDeCultivo`.
    2. Ese total se reparte entre los renglones **por valor relativo** (cantidad × precio copiado, 13.10).
    3. Los coproductos sin `cuenta_en_produccion` (el frijol de la milpa) y los subproductos siguen la regla de §3.6
       punto 3.
    4. La `produccion_esperada` del ciclo cuenta el total de todas las calidades en esa misma unidad, así que una calidad
       no lleva producción esperada propia en `producciones_esperadas` (cuarta corrección de CU-7).
- **Merma o ganancia de humedad en bodega**: después de entrar a bodega, el tabaco gana o pierde peso. Es un ajuste
  **normal de cantidad sin valor** que recalcula el costo unitario. Hoy Inventarios no lo tiene (P-3 = a): ver CU-P29.
- **Galera, horno o silo de obra** (cambia §5.11 b): un activo **dedicado** puede cargar su depreciación del mes **directo
  a uno o varios ciclos** `anual` o `productivo` en curso de su localidad, no solo a la bolsa.
  - El único parcial pasa a ser `(empresa_id, activo_fijo_id, mes, ciclo_id) nulls not distinct where estado =
    'vigente'`.
  - El dominio exige que la suma de los cargos vigentes del activo en el mes no pase de su depreciación del mes, con un
    candado consultivo por activo.
  - `RegistrarCargosDeDepreciacion` propone la bolsa y el usuario puede repartir entre ciclos.
- **Leña sin factura**: la cubre el aviso de §3.4 (factura especial, Ley del IVA art. 52).

### 22.5 Inventarios: lo que este caso le pide

1. **Merma o ganancia normal de cantidad sin valor** (tabaco que se seca, silo que fermenta después de la entrada): ver
   CU-P29. Con la recomendación, **no** se toca Inventarios en v1:
   - la merma normal previsible se descuenta al registrar la cosecha (`merma_normal_pct`, §22.3);
   - la cosecha del tabaco se registra ya curada y estable;
   - lo que falte después en un conteo sale como faltante con su causa (P-3 = a).
2. **Descarga por peso físico** en la venta (§22.7): no le pide nada a Inventarios. Ventas manda la cantidad física.

### 22.6 Aviso del régimen primario (dictamen §2 y §3, corrección 11; certeza B)

- Se muestra en la ficha del ciclo y al registrar una labor cuando:
  - `libro-de-compras.regimen_en_la_fecha` responde `primario` (o `primario_pecuario`; ver §19 sobre los nombres), y
  - el ciclo tiene labores de un tipo con `es_transformacion`.
- Texto: «El curado o el ensilado para vender puede ser transformación que saca la venta del régimen primario
  (Reglamento, Acuerdo Gubernativo 54-2026). Consulte a su contador».
- Si Libro de compras está apagado, no hay aviso. No bloquea.

### 22.7 Venta a coyotes e intermediarios (es de Ventas y cobros; Cultivos solo lee)

Cultivos no vende: la cosecha sale de bodega por Ventas y cobros (§2). El dictamen §4 le pide a **Ventas y cobros** (queda
anotado para su adenda; ver CU-P30):
- **Pesaje en la venta**:
  - peso bruto y báscula (la de la finca o la del comprador), con la boleta como soporte;
  - tara (costales);
  - descuentos por humedad, impurezas y calidad (%);
  - peso liquidado, precio por unidad (quintal, libra o arroba) y total.
  - Los descuentos constan **en la misma factura** y rebajan la base del IVA. Un ajuste posterior va con nota de crédito
    FEL.
  - **Inventarios descarga el peso físico (bruto − tara)**, no el liquidado: la diferencia es precio, no merma. Si se
    descarga el liquidado, aparece un faltante falso.
- **Documento**:
  - La empresa inscrita emite **su** factura FEL (o la de pequeño contribuyente, o la del régimen primario).
  - La **factura especial recibida** (ya diseñada en V-L1 de Ventas y cobros) solo cabe si la empresa **no** está
    inscrita, o si el comprador es exportador (Ley del IVA art. 52 A).
  - Aviso nuevo: si la empresa inscrita registra una factura especial recibida de un comprador que no es exportador: «Si
    su empresa está inscrita, debe emitir su propia factura; la factura especial la emite el comprador solo a quien no
    está inscrito».
- **NIT**: si se confirma la reforma del Código Tributario art. 120 (Decreto 31-2024, certeza B), la venta sin NIT pide
  el CUI del comprador.
- **Aviso de precio bajo**: la línea de venta cuyo precio queda muy por debajo del precio de referencia. Ventas lo pide
  por una consulta del mediador nueva, `cultivos.precio_de_referencia(articuloId)`.

**Reportes nuevos de Cultivos** (§13), que leen Inventarios por el **lote del ciclo** (CU-P7 = a):
- **Balance de producción** por ciclo y lote: cosechado − vendido (salidas por venta) − consumido (otro módulo o
  producción) − otras salidas − existencia − en tránsito interno = **diferencia**. Una diferencia distinta de cero quiere
  decir que Cultivos e Inventarios no cuadran; lo que falta en la bodega sale en «Otras salidas» al contar (CU-10,
  octava revisión).
- **Salidas de cosecha sin documento**: salidas del lote que no son venta, consumo de otro módulo ni salida a
  producción (faltantes, consumo interno, ajustes), y ventas de control sin regularizar desde el día siguiente. Es el
  mismo control que Ganadería tiene con las ventas de ganado.
- Los dos leen con la RLS de bodegas y de cajas del usuario y avisan cuando no las ve todas (como CU-P26).

### 22.8 Pantallas

| Pantalla | Cambio |
|---|---|
| Cultivo (ficha y formulario) | Tratamiento de la siembra con su ayuda. En los productos: destino, «Cuenta en la producción» y merma normal |
| Destinos y Jornaleros (Administración) | Catálogos nuevos con lista, ventana y Excel (generador). Jornaleros con afiliación, número y, si CU-P28 = b, factor propio |
| Ciclo (ficha) | Destino y «Dividido de» o «Dividido en». Botón **Dividir** (con `cultivos.ciclos.dividir`), que abre una ventana con fecha, destino, parcelas y área, y muestra el monto que pasa solo con `costos.ver`. Aviso del régimen primario |
| Registrar labor (celular) | «Jornales en el IGSS» cuando no hay detalle. En el detalle se elige el jornalero, se ve su afiliación y se avisa si no está afiliado. Avisos 1 a 3 de §22.1 |
| Registrar cosecha | Método de medición. Con volumen, una calculadora (m³ × densidad) y la merma propuesta. Un renglón por calidad. Boleta de báscula y humedad |
| Cargos por depreciación | Repartir un activo entre la bolsa y ciclos |
| Reportes | «Jornales sin IGSS», «Balance de producción» y «Salidas de cosecha sin documento». La hoja de costo cambia la leyenda de cargas (§22.1, aviso 2) |

### 22.9 Permisos, auditoría, migraciones y pendientes

- **Permisos nuevos**: `cultivos.jornaleros.*` (seis, §22.1) y `cultivos.ciclos.dividir`. Ninguno es `soloSuperacceso`.
- **Auditoría permanente**: se suma `cultivos.divisiones-de-ciclo` a la migración `--custom` de §5.19. Los jornaleros se
  auditan con la retención normal.
- **Migraciones**: como el esquema no existe, todo entra en las migraciones ya previstas:
  - `0000` (destinos, jornaleros, columnas de cultivos, productos y tipos de labor);
  - `0001` (clase `productivo`, `destino_id` y `dividido_de_ciclo_id` en ciclos);
  - `0002` (labores y trabajadores);
  - `0006` (cosechas);
  - `0008` (cargos).

  La única migración nueva es `0009_cu6d_division_de_ciclos`. `restricciones-de-cultivos.ts` clasifica las tres tablas
  nuevas.
- **Pendientes** (se suman a §19):
  - Ventas y cobros: pesaje en la venta y aviso de factura especial a una empresa inscrita (§22.7, CU-P30).
  - Ganadería: INV-GA debe aceptar `producto_terminado`.
  - Planilla: absorberá `cultivos.jornaleros` y la cuota laboral.
  - El contador confirma en la fuente oficial las certezas B antes de CU-3 y CU-7.

### 22.10 Preguntas

| # | Pregunta | Opciones | Recomendación | Paso |
|---|---|---|---|---|
| CU-P27 | Papaya (y piña, plátano): ¿cuánto dura la plantación antes de renovarla y cómo se lleva su costo? | a) `ciclo_productivo`: un ciclo de la siembra a la renovación, sin Activos fijos, con el costo repartido sobre la producción de toda su vida; b) `plantacion`: formación → Activos fijos → campañas, como el café; c) los dos disponibles por cultivo, a por omisión en papaya, piña y plátano | **c**: la papaya dura 2–3 años y crear un activo con depreciación del 15 % deja entre 55 % y 70 % sin depreciar al arrancarla (dictamen §1). Quien prefiera la plantación la elige en el cultivo. Es política contable de cada empresa | CU-1, CU-2 |
| CU-P28 | (Reemplaza CU-P15) ¿Cómo se registra si cada jornalero está en el IGSS? | a) Catálogo `jornaleros` con IGSS sí/no; dos factores de la empresa (prestaciones a todos y cuotas solo a afiliados, 0 % por omisión) sobre el salario sin la bonificación; sin detalle, la labor dice cuántos jornales son de afiliados; b) a, más un **factor propio** opcional por jornalero que reemplaza los de la empresa; c) solo el dato «en el IGSS» en el renglón de la labor, sin catálogo | **a**: separa lo que la ley separa (las prestaciones a todos, las cuotas a los afiliados), el catálogo evita escribir el DPI cada día y Planilla lo heredará. **b** solo si hay trabajadores con un acuerdo distinto (por ejemplo, un contratista); complica la carga y su revisión | CU-1, CU-3 |
| CU-P29 | Mermas normales **después** de entrar a bodega (el tabaco que pierde humedad, el silo que sigue fermentando): ¿Inventarios necesita un ajuste de cantidad sin valor? | a) No en v1: la merma previsible se descuenta al registrar la cosecha (`merma_normal_pct`), el tabaco se cosecha ya curado y lo que falte en un conteo es faltante con causa (P-3 = a de Inventarios); b) sí: causa nueva en Inventarios «merma normal de producto agrícola», solo para artículos marcados con un tope de %, que baja la cantidad sin bajar el valor (sube el costo unitario); reabre P-3 y pide un paso CU-0e | **a**: cubre lo normal sin tocar Inventarios ni la regla del IVA del art. 3 num. 7 (P-3). Si en la práctica los conteos dan faltantes recurrentes de humedad, se pasa a **b** con dictamen del contador | CU-7 (b: CU-0e) |
| CU-P30 | Venta a coyotes por peso (bruto, tara, descuento por humedad o calidad, peso liquidado): ¿dónde se registra el pesaje? | a) En Ventas y cobros: la línea de venta suma `cantidad_fisica` (lo que descarga Inventarios) y un detalle de pesaje (bruto, tara, descuentos, boleta); sirve también para ganado y café; b) boleta de pesaje en Cultivos ligada a la venta; c) fuera de v1: se factura el peso liquidado y la diferencia se ajusta en Inventarios | **a**: la venta y la descarga son de Ventas y cobros, y otros rubros venden igual por peso. **c** crea faltantes falsos cada semana. Es un paso de la adenda de Ventas y cobros, no de Cultivos | Adenda de Ventas y cobros; CU-10 lo lee |

### 22.11 Respuestas del usuario (2026-12-02)

- **CU-P27 = c**, con una precisión del usuario («el sistema no lo sabe todo»): **los tiempos de cada cultivo los configura la
  empresa**. La semilla de la instalación trae los cultivos comunes de Guatemala (tabaco, maíz, frijol, milpa, papaya, piña,
  plátano, café, aguacate, caña, tomate, chile…) con valores **sugeridos** y editables: tratamiento (`ciclo_productivo` por omisión
  para papaya, piña y plátano; `plantacion` para café y aguacate), días de formación, días a la primera cosecha, vida productiva,
  unidad y rendimiento esperado. Cada empresa los cambia o agrega los suyos; el sistema nunca impone un tiempo (solo avisa con lo
  configurado). La semilla se copia a la empresa al encender el módulo y no se vuelve a pisar.
- **CU-P28 = a:** catálogo de jornaleros con IGSS sí/no y los dos factores de la empresa (0 % por omisión). Planilla lo absorberá.
- **CU-P29 = a:** la merma normal se descuenta al cosechar y lo que falte en un conteo es faltante con causa.
- **CU-P30 = a:** el pesaje de la venta a intermediarios (bruto, tara, descuentos y peso liquidado) va en la venta de Ventas y
  cobros, que descarga la bodega por el peso físico.
### CU-0d hecho (2026-12-02)

- Columna `no_asignable_a_produccion boolean not null default false` en `libro_de_compras.conceptos_de_gasto` (migración `0044`) y
  `bancos.conceptos` (migración `0043`); viaja en el DTO, el esquema Zod, el Excel de cada recurso, las definiciones del
  generador y los formularios del cliente (un interruptor; sin él, inactivar o editar desde la pantalla la habría apagado).
- Semilla nueva y migración para las empresas ya sembradas (por nombre): solo «Intereses y recargos a proveedores» (Libro de
  compras) y «Comisiones bancarias» (Bancos, concepto sin clave de sistema). Lo demás lo marca cada empresa.
- La marca no se audita aparte: no es borrado ni inactivación. El bloqueo `concepto_no_asignable` lo programa CU-5 en Cultivos.

### CU-1 hecho (2026-12-08, servidor)

- Migración `cultivos/0000_cu1_catalogos`: `cultivos`, `variedades`, `productos_de_cultivo`, `rubros`, `tipos_de_labor`, `destinos`,
  `jornaleros` y `datos_de_insumos`, con llaves compuestas `(x_id, empresa_id)`, nombres únicos normalizados y los checks de §5 y §22.
  `restricciones-de-cultivos.ts` los clasifica sin restricción. La prueba `llaves-de-cultivos.prueba.ts` recorre las llaves.
- **Semilla perezosa, no «al encender el módulo»** (§22.11): no existe un gancho de activación, así que rubros con sus tipos de labor,
  destinos y cultivos con tiempos sugeridos (tratamiento, formación, primera cosecha, vida productiva, unidad y rendimiento; columnas
  nuevas en `cultivos`) se copian la primera vez que la empresa lista cualquiera de ellos. Después no se vuelve a pisar.
- **Eliminar (corrección de la revisión, 2026-12-08)**: `EliminarCultivo`, `EliminarRubro`, `EliminarTipoDeLabor`, `EliminarDestino` y
  `EliminarJornalero` (`DELETE`, 204) auditan `eliminar` con el DTO de antes, en la misma transacción, y se niegan con `*_en_uso` (422)
  si otros registros los usan. Hoy `enUso` comprueba lo que existe (rubro: tipos de labor; destino: productos de cultivo); **CU-2 suma
  plantaciones y ciclos a `cultivo_en_uso` y a `destino_en_uso`, y CU-3 suma las labores a `tipo_de_labor_en_uso` y `jornalero_en_uso`**.
  Eliminar un cultivo borra en cascada sus variedades y productos.
- **Segunda corrección de la revisión**: `EliminarVariedad` (`DELETE …/variedades/:id`, permiso `cultivos.cultivos.eliminar`, `variedad_en_uso`; CU-2 suma plantaciones y ciclos a su `enUso`). Un subproducto no puede contar en la producción (check `productos_de_cultivo_subproducto_no_cuenta`, corregido en la 0000 y en sus fotos, y regla del dominio), para no contarlo dos veces en CU-7.
- **Destinos usan los permisos de `cultivos.cultivos.*`**, como dice §22.3 (se había creado `cultivos.destinos.*` sin consultar; se
  revirtió). Eliminar un destino exige `cultivos.cultivos.eliminar`. Se agregó `.eliminar` a cultivos, rubros, tipos de labor y jornaleros.
- Variedades y productos usan los permisos `cultivos.cultivos.ver` y `.editar`. `GuardarProductosDeCultivo` reemplaza la lista completa y
  audita `corregir` (`cultivos.cultivos`) si cambia papel, precio, destino, merma o lo que cuenta en la producción; exige artículos
  `producto_terminado` activos. `calidades_en_unidades_distintas`: las calidades que cuentan en la producción de un destino deben
  compartir la unidad base (no se usan conversiones todavía).
- Jornaleros: `tercero_id` (llave simple a `terceros.terceros`, migración `0001_cu1_jornaleros_tercero`, con los índices
  `(empresa_id, activo)` y `(tercero_id) where not null`; `terceros` pasa a `usaTablasDe`). Crear y editar exigen que el tercero sea
  visible para la cuenta de la empresa (lo lee por su RLS; si no, 404). El Excel de jornaleros no lleva `tercero_id`. Cambiar
  `afiliado_igss` audita `corregir`. Se omite `factor_propio` (CU-P28 = a).
- **Excel completo en CU-1 (corrección de la revisión)**: cultivos, rubros, tipos de labor, destinos, jornaleros, datos de insumos,
  **variedades** (`/cultivos/variedades`: cultivo por nombre, nombre, activo) y **productos de los cultivos**
  (`/cultivos/productos-de-cultivo`: una fila por producto, con cultivo, artículo por nombre o código y destino por nombre). Ambos
  usan los permisos `cultivos.cultivos.importar` y `.exportar`. Cada fila de productos se **suma** a los que el cultivo ya tiene
  (`AgregarProductoDeCultivo` reutiliza `GuardarProductosDeCultivo`, con sus reglas y su `corregir`), así que en la hoja el producto
  principal de cada destino va antes que sus coproductos. El traslado a CU-2 que se había anotado se revierte: la fila CU-1 vuelve a
  incluir todo su Excel.
- **Siembra de catálogos una sola vez (corrección de la revisión)**: la tabla `cultivos.siembras_de_catalogos` (migración `0002`,
  clave `(empresa_id, catalogo)`) guarda la marca de «ya sembrado» de `rubros`, `destinos` y `cultivos`. Ya no basta con que el catálogo
  tenga filas: si la empresa elimina todo un catálogo, no vuelve a copiarse (§22.11). La migración marca las empresas que ya tenían filas.
  Reclamar la marca (`SemillasDeCultivos.reclamar`) también ordena dos siembras que se cruzan.

### CU-1c hecho (2026-12-09, cliente)

- Módulo `cultivos` del cliente con el generador (cultivos, destinos, rubros, tipos de labor y jornaleros: lista, ventana y Excel).
  El generador repitió permisos de `cultivos.destinos.*` en el servidor; se descartó: los destinos usan `cultivos.cultivos.*` (§22.3).
- **Cultivos**: la tarjeta lleva a la **ficha** (datos, variedades y productos); un cultivo nuevo se registra en ventana y de
  inmediato se abre su ficha. El tratamiento de la siembra trae su ayuda en el formulario. Las variedades se crean, editan y
  eliminan (inactivas al final). Los productos se editan en una ventana con la lista completa (`PUT`), en tarjetas (sin
  desplazamiento horizontal en el celular): artículo (solo productos terminados activos de Inventarios, por nombre), papel con su
  explicación, destino, precio, costos de venta, merma y «cuenta en la producción» (un subproducto no cuenta, se apaga solo). Los
  errores del servidor se reparten por renglón.
- **Eliminar** (con confirmación que resume lo que se lleva y el mensaje del servidor si está en uso) en las listas de rubros,
  tipos de labor, destinos y jornaleros y en la ficha del cultivo y de las variedades.
- Jornaleros conservan `terceroId` al guardar (el cliente aún no lo edita: lo vincula Planilla).
- Datos de insumos: pantalla propia (lista, ventana, Excel) con los permisos `cultivos.datos-de-insumos.*`; el artículo se elige
  solo al registrar y requiere `inventarios.articulos.ver` (la ventana avisa si falta). Excel de variedades y de productos desde
  las tarjetas de la ficha del cultivo, con los permisos de `cultivos.cultivos.importar/exportar`.
- Pendientes: selector de tercero del jornalero.
- Unión con `main` (2026-12-09): la migración de Bancos de CU-0d pasó a `0044` (la `0043` de cheques ya estaba en `main`) y el costo
  `de_otro_modulo` no cuenta como movimiento al anular un activo con origen (la regla de CT-11 lo habría bloqueado).

### CU-2 hecho (2026-12-09, servidor)

- Migraciones `cultivos/0003_cu2_plantaciones_y_ciclos` (plantaciones, ciclos con `clase`, `destino_id`, `dividido_de_ciclo_id` y
  `asociado_a_ciclo_id`, parcelas de plantaciones y de ciclos, renglones de presupuesto; una sola formación viva por plantación) y
  `0004_cu2_auditoria_permanente` (`cultivos.ciclos` y `cultivos.plantaciones` en `core.recursos_de_auditoria_permanente`). La numeración
  no es `0001` como decía la tabla de pasos: CU-1 ya usó `0000` y `0001`/`0002`.
- **Área y uso**: `ValidadorDeAreaSembrada` toma el candado `pg_advisory_xact_lock` por parcela (en orden de id), lee la parcela con la
  orden `parcelas.obtener_parcela_en_fecha` (activa, misma localidad, uso de cultivo que admite la clase, superficie útil medida) y
  rechaza con `area_sembrada_mayor_que_util` (422) lo que no cabe; un ciclo asociado no suma área. Probado con dos ciclos y dos plantaciones
  a la vez en la misma parcela: uno entra y el otro falla.
- **Los cuatro avisos de Parcelas** (`AtenderAvisosDeParcelas`): inactivar, eliminar, cerrar un uso y bajar la superficie útil se niegan si
  hay un ciclo abierto o una plantación vigente que lo impida (`parcela_con_ciclo_abierto`, `area_sembrada_mayor_que_util`).
- **Plantaciones**: al crearla abre su ciclo de formación `F-<código>`; `EditarPlantacion` solo cambia lo descriptivo. Pasar a producción,
  retirar y eliminar ciclo o plantación quedan para CU-3 y CU-8, como estaba planeado.
- **Presupuesto** por ciclo (`/cultivos/ciclos/:cicloId/presupuesto`): el monto es cantidad por costo unitario en centavos enteros; copiar **suma**
  los renglones de otro ciclo desplazando los meses por la diferencia entre las siembras; quitar un renglón audita `eliminar` sobre el ciclo.
  Toda ruta exige además `cultivos.costos.ver` (dos guardias en cadena). El Excel del presupuesto tiene rutas propias por ciclo (el motor
  común no pasa el ciclo de la ruta a `crear`), con los permisos `cultivos.ciclos.importar` y `.exportar`.
- **Excel de ciclos y plantaciones**: una fila por parcela; las filas con el mismo código suman su parcela a lo creado. Sin saldo inicial
  (lo trajo CU-9: ver «CU-9 hecho»). `cultivo_en_uso`, `variedad_en_uso` y `destino_en_uso` ya cuentan plantaciones y ciclos.
- El generador no encajó (sin alcance por localidad ni tablas hijas): se escribió a mano con la forma de Destinos y de Parcelas.
- Anular un ciclo hoy no revisa movimientos (no existen); CU-3 suma ese rechazo.
- Arreglos de la unión con main: Activos fijos publica dentro de la transacción (se quitó `PublicadorEventosTrasConfirmar`), y su
  `tieneMovimientos` ya no cuenta el costo `de_otro_modulo` (si no, `anular_activo_de_origen` fallaba por CT-11).

### CU-3 hecho (2026-12-09, servidor)

Labores y auxiliar de costos, programados en el servidor:

- Tablas `labores`, `trabajadores_de_labor` y `costos_del_ciclo` (solo se agrega; la anulación suma una fila contraria) con RLS por empresa y alcance de localidades; migraciones `0006` (tablas) y `0007` (funciones `security definer`: `eliminar_ciclo`, `eliminar_plantacion`, `tipo_de_labor_en_uso`, `jornalero_en_uso`, `rubro_en_uso`).
- Jornales en medios, dinero en centavos, factores en centésimas. Prestaciones y cuotas patronales se calculan sobre la tarifa sin bonificación; las cuotas solo sobre jornales en el IGSS; el detalle por trabajador reparte exacto y el último renglón absorbe el redondeo. Los avisos (§22.1) salen al registrar.
- La tarifa viene de la configuración de la empresa (`cultivos.jornales.*`); escribir otra exige `cultivos.labores.cambiar-tarifa` y deja lo propuesto y lo confirmado en la auditoría. Sin `costos.ver` la labor viaja sin dinero y `GET /ciclos/:id/costos` responde 403.
- Eventos `cultivos.jornales_devengados` y `cultivos.jornales_anulados` dentro de la transacción; `GET /cultivos/campo/recientes` (sin bodegas hasta CU-4); eliminar ciclo y plantación con auditoría; un ciclo pasa a `en_curso` al registrar su primera labor.
- Decisiones: el trabajador no lleva `tercero_id`; el DTO del ciclo aún no trae montos; el aviso del salario mínimo solo se calcula al registrar; una parcela con labores no se quita del ciclo (`parcela_con_labores`).

### CU-2c hecho (2026-12-09, cliente)

- Pantallas de **Plantaciones** y **Ciclos** (Administración): lista con filtros de localidad y estado y Excel; formulario en página
  (`CamposDePlantacion`, `CamposDeCiclo`) y ficha. La plantación se edita solo en lo descriptivo y su ficha lista su ciclo de
  formación y campañas. La ficha del ciclo tiene **Resumen** (avisos de qué falta hacer, datos, parcelas) y **Presupuesto** (solo con
  `cultivos.costos.ver`), y las acciones **Registrar siembra** (con fecha) y **Anular** (con motivo y resumen de lo que pasa).
- **Calculadora de superficie**: copia de la de Parcelas (`composables/superficie`, con sus pruebas), porque los módulos no se importan
  entre sí. Cada parcela sembrada se escribe en la unidad que el operador lea (cuerdas, manzanas…), con sus m², ha y mz en vivo, la
  superficie útil de la parcela como ayuda y la suma de todas. Cada parcela se elige una sola vez y, al cambiar la localidad, se
  vuelven a elegir. En un ciclo asociado aparece el factor de ocupación.
- **Presupuesto**: tabla rubro por mes con totales (dentro de su propio contenedor con desplazamiento, la página no se desplaza), y
  debajo los renglones de cada rubro en tarjetas para el celular. El monto se muestra calculado mientras se escribe cantidad por costo
  unitario (el que guarda es el servidor). Al elegir una labor el renglón toma su rubro. Quitar confirma con el resumen; copiar de otro
  ciclo avisa que **suma** y que los meses se corren. Excel del presupuesto con los permisos `cultivos.ciclos.importar/exportar`.
- Las acciones de la ficha se muestran según el permiso y el estado que manda el servidor (siembra solo en `planificado`; editar y anular
  mientras esté abierto); el servidor valida igual. Al elegir cultivo en el formulario de plantación solo se ofrecen los que duran (es
  un filtro de la lista, la regla es del servidor).
- Pendientes: el renglón del presupuesto no elige artículo de Inventarios (`articuloId` va vacío); «Dividir» y la hoja de costo
  quedan para CU-6dc y CU-10; sin banderas de acciones posibles en el DTO, el cliente usa el estado.
### CU-3 hecho (2026-12-09, servidor)

### CU-3c hecho (2026-12-09, cliente)

- Tablas `labores`, `trabajadores_de_labor` y `costos_del_ciclo` (solo se agrega; la anulación suma una fila contraria) con RLS por empresa y alcance de localidades; migraciones `0006` (tablas) y `0007` (funciones `security definer`: `eliminar_ciclo`, `eliminar_plantacion`, `tipo_de_labor_en_uso`, `jornalero_en_uso`, `rubro_en_uso`).
- Jornales en medios, dinero en centavos, factores en centésimas. Prestaciones y cuotas patronales se calculan sobre la tarifa sin bonificación; las cuotas solo sobre jornales en el IGSS; el detalle por trabajador reparte exacto y el último renglón absorbe el redondeo. Los avisos (§22.1) salen al registrar.
- La tarifa viene de la configuración de la empresa (`cultivos.jornales.*`); escribir otra exige `cultivos.labores.cambiar-tarifa` y deja lo propuesto y lo confirmado en la auditoría. Sin `costos.ver` la labor viaja sin dinero y `GET /ciclos/:id/costos` responde 403.
- Eventos `cultivos.jornales_devengados` y `cultivos.jornales_anulados` dentro de la transacción; `GET /cultivos/campo/recientes` (sin bodegas hasta CU-4); eliminar ciclo y plantación con auditoría; un ciclo pasa a `en_curso` al registrar su primera labor.
- Decisiones: el trabajador no lleva `tercero_id`; el DTO del ciclo aún no trae montos; el aviso del salario mínimo solo se calcula al registrar; una parcela con labores no se quita del ciclo (`parcela_con_labores`).


- Pantallas: **Campo** (`/cultivos/campo`, botón grande Labor y los ciclos abiertos que el usuario usó hace poco; los botones de Insumos, Cosecha y Pérdida llegan con sus pasos), **Registrar labor** (`/cultivos/campo/labor`, una columna: ciclo, fecha, labor en seis fichas más un selector con buscador, parcela solo si el ciclo tiene varias, jornales con −/+ de medio en medio, «Anotar cada trabajador» con jornalero del catálogo y aviso de quién no está en el IGSS, «Más datos» plegado: máquina y horas, área, tarifa y observaciones), lista de **Labores** (filtros de ciclo, localidad y fechas; anular con resumen y motivo) y, en la ficha del ciclo, las pestañas **Labores** y **Costos** (auxiliar con el costo real, el total por origen y cada fila; solo con `costos.ver`).
- Al guardar se ve el número de la labor con los avisos de §22.1 y los botones **Otra igual** (copia ciclo, parcela, fecha y labor) y **Volver al campo**.
- Cada lista para elegir se pide solo si el usuario puede verla: sin ver ciclos se ofrecen los usados hace poco (sin parcela); sin ver jornaleros no hay detalle por trabajador; sin Activos fijos no hay máquina; la tarifa solo la escribe quien tiene `labores.cambiar-tarifa` y `costos.ver`.
- Servidor: `GET /cultivos/catalogos` entrega localidades, parcelas y tipos de labor a quien ve o registra labores, y los tipos recientes salen por uso (más usados primero).
- Pendientes: el trabajador del detalle se elige del catálogo (no se escribe un nombre suelto); sin el permiso de ver ciclos no se elige la parcela; no hay ficha de una labor (solo la tarjeta).

### CU-4 hecho (2026-12-09, servidor)

Aplicaciones de insumos con salida de Inventarios, carencia, dosis y avisos; recálculo de insumos y anulación con rastro. Dónde el código se aparta del diseño, y por qué:

- **`registrar_recalculo_de_insumo` también actualiza `renglones_de_aplicacion.costo`**, además de `aplicaciones.costo_total` (§5.17 decía «y nada más»; §5.18 y S-10 dejan esa tabla sin update). Se hizo así para que el costo del renglón siga igual al del movimiento recosteado; el update solo lo hace esa función, la aplicación nunca actualiza renglones.
- `aplicaciones` lleva dos columnas más: `rubro_id` (el rubro con que se cargan los costos al auxiliar) y `observaciones`.
- `aplicaciones_de_movimientos` devuelve además `movimiento_id`, `articulo_id` (migración `0012`), `localidad_id`, `cultivo_id` y `clase_de_ciclo`; ninguna es un monto.
- **El oyente de `inventarios.documento_por_anular` (§9.1) no se programó**: Inventarios no publica ese aviso. Mientras, el mensaje lo da `DocumentoDeOtroModulo`.
- **Contrato de eventos para Contabilidad (CU-CT):** `cultivos.insumos_recalculados` lleva `movimientoId`, `articuloId` y `tipoDeInventario` (acreditar el inventario de ese tipo, §9.3). `cultivos.aplicacion_anulada` lleva por renglón `costoCentavos` = lo que cargó el ciclo (costo actual del renglón menos lo llevado a `a_variacion`), igual a la fila contraria del auxiliar, y `variacionCentavos` = lo llevado a variación. Al anular, Inventarios devuelve el insumo al kardex por el costo completo, así que CU-CT debe debitar el inventario por `costoCentavos + variacionCentavos`, acreditar el gasto del ciclo por `costoCentavos` y acreditar `variacion_de_produccion_agricola` por `variacionCentavos` (hoy se da por bueno; **pendiente de validar con `contador-guatemala` antes de CU-CT**). En `insumos_aplicados` la variación es siempre 0.
- **Recálculo dentro de la transacción (corrección de la revisión de CU-4):** Cultivos escucha `core.eventos_registrados`, que solo avisa el `PublicadorDeEventos` del core. Para que `inventarios.costo_recalculado` le llegue, los casos de uso de Inventarios que registran, anulan, corrigen o recalculan (kardex, recepciones, ventas, traslados, ajustes, saldos iniciales, producción, método de costeo, costos adicionales) ahora publican **dentro** de la transacción con `publicadorDeEventos` (que también deja el bus en memoria para después de confirmar). Solo cierres y deterioros siguen con el bus en memoria porque no recalculan costos. Lo prueba un flujo real por la API: una entrada con fecha anterior cambia `aplicaciones.costo_total` y el auxiliar del ciclo.

### CU-4c hecho (2026-12-09, cliente)

- Pantallas: botón **Insumos** en Campo (y «Aplicar insumos en <ciclo>» en cada ciclo reciente), **Aplicar insumos** (`/cultivos/campo/insumos`, una columna: ciclo, fecha, bodega —la última usada—, labor de la que salen (opcional) o «qué se aplica», parcela si el ciclo tiene varias, área tratada con unidad, insumos y quién aplicó; «Más datos» con responsable técnico y observaciones), lista **Aplicaciones** (filtros de ciclo, localidad y fechas; anular con resumen y motivo) y la pestaña **Insumos** en la ficha del ciclo.
- Cada insumo se elige de lo que hay en la bodega (nombre, lote y cantidad disponible, por nombre); la cantidad va siempre en la unidad base del artículo. En vivo: dosis por manzana, la recomendada de la ficha del insumo y aviso si la pasa, aviso si pide más de lo que hay y «No cosechar antes del …» (la mayor carencia). Solo orientan: el servidor calcula y devuelve los avisos que quedan en la aplicación.
- Sin labor, el rubro de costo es el del tipo de labor elegido (solo tipos que aplican insumos); con labor lo toma el servidor de ella. Al guardar se ve el número, lo que salió de la bodega, el costo (solo con `costos.ver`) y los avisos, con «Otra igual» (conserva ciclo, bodega, tipo, área y aplicador) y «Volver al campo».
- Cada lista se pide solo si el usuario puede verla (bodegas, existencias, fichas de insumos, labores); sin ver existencias la pantalla explica por qué no hay insumos que elegir.
- Servidor: `GET /cultivos/catalogos` entrega ciclos abiertos, localidades y tipos de labor también a quien ve o registra aplicaciones.
- Pendientes: la cantidad no se escribe en otra unidad (solo la base); el menú Campo sigue pidiendo `labores.crear` (quien solo aplica entra por Aplicaciones); sin `labores.ver` no hay ciclos ni bodegas «recientes» y se usan los catálogos.

### CU-5 hecho (2026-12-09, servidor)
- Tabla `cultivos.asignaciones` (sin borrado; solo se actualizan las columnas de la anulación) con RLS por empresa y alcance de localidades; migraciones `0013` (tabla) y `0014` (funciones `security definer` acotadas a `app.empresa_id`: cuentan asignaciones vigentes por documento y por movimiento, y reconocen el pago de jornales; también suman las asignaciones, junto con las aplicaciones de CU-4, a `ciclo_con_movimientos` y `rubro_en_uso`).
- Origen `linea_de_compra` o `movimiento_bancario`; la fecha del costo es la del origen (si cae en un período contable cerrado pasa al primer día abierto y el aviso lo dice). Misma localidad entre origen y ciclo; sin ciclo va a la bolsa de una localidad. La suma de lo vigente no pasa del costo (candado `pg_advisory_xact_lock` por origen y `for share` del documento o movimiento).
- No se asigna: inventario, concepto marcado `no_asignable_a_produccion` (CU-0d), nota de crédito ni pago de jornales. Bandeja `GET /cultivos/por-asignar`; asignar y anular con auditoría y fila contraria en el auxiliar; eventos `cultivos.costo_asignado` y `cultivos.asignacion_anulada`.
- Permisos: `costos.ver` más el `.ver` del módulo dueño (`sin_permiso_de_costos`, `sin_permiso_del_origen`); módulos apagados responden `requiere_libro_de_compras` y `requiere_bancos`. El libro y Bancos rechazan anular o eliminar lo asignado (`documento_con_asignaciones`, `movimiento_con_asignaciones`) sin decir el ciclo, probado con un operador sin la localidad. Un ciclo con asignaciones, aunque anuladas, no se elimina.
- Pendiente: los documentos no llevan localidad, el período cerrado solo tiene prueba unitaria, y el cliente (CU-5c).
- Renta en especie (CU-P14 = a) **no se programó en CU-5**: necesita el contrato de Parcelas con su valor de mercado, el devengo mensual y
  el rol contable `renta_en_especie_por_pagar`, que son de otro tamaño; queda como paso propio **CU-5d** (arriba), con el aviso de R-11.
  Decisión del programador (2026-12-09, sin consulta al representante del usuario: revisar), la más simple que respeta la intención de
  la tabla de §21: hasta CU-5d los ciclos en tierra con renta en especie salen con el costo bajo.
- Revisión de Opus (2026-12-09): la asignación rechaza una fecha anterior a la de inicio de la empresa (`asignacion_invalida`; el
  saldo inicial del ciclo ya la cubre) y el libro avisa `linea_por_marcar_como_inventario` antes de poner la marca de inventario:
  Cultivos responde `linea_con_asignaciones` si la línea tiene asignaciones vigentes (cierra el camino descartar, asignar,
  devolver a la bandeja y recibir).
- Segunda revisión de Opus (2026-12-09): Bancos avisa `bancos.movimiento_por_cambiar` siempre (antes salía sin avisar si el
  movimiento no tenía origen ni marca, que es justo lo que Cultivos asigna), también al reclasificar; hay prueba con las rutas
  reales de anular, corregir, reclasificar y eliminar. Contar asignaciones de una línea o de un movimiento toma el mismo candado
  consultivo que `AsignarCosto`, para que la marca de inventario no corra en paralelo con una asignación. Un movimiento que tuvo
  asignaciones (aunque anuladas) ya no se puede eliminar (`en_uso`): queda el rastro.

### CU-5c hecho (2026-12-09, cliente)

- Pantallas: **Asignar costos** (`/cultivos/asignar-costos`, Operación; permiso `asignaciones.crear`) y **Asignaciones** (`/cultivos/asignaciones`, permiso `asignaciones.ver`; lista con filtros de ciclo, localidad y fechas, y anular con resumen y motivo).
- La bandeja son tarjetas (aptas para el celular) en dos secciones, Compras y Pagos de Bancos, que solo salen si el servidor las ofrece (`ofrece`); sin ninguna, el estado vacío explica que hace falta ver el Libro de compras o Bancos. Las fechas se piden al servidor; la búsqueda por proveedor, documento, concepto o beneficiario se aplica en el cliente sobre lo recibido. Lo sin factura lleva la insignia «Sin factura».
- La ventana de asignar propone todo lo que falta por asignar (se puede asignar una parte), recuerda el último destino y rubro para asignar varias seguidas, muestra el aviso fijo de deducibilidad con el texto del servidor, y antes de guardar un resumen («se cargarán Q… al ciclo…, quedan Q… por asignar; no se compra ni se paga nada de nuevo»). El botón queda desactivado mientras algo falte y el texto dice qué. Los avisos que devuelve el servidor (p. ej. fecha movida a un período abierto) se muestran tras guardar. El cliente no adivina reglas: no filtra ciclos por localidad ni por saldo; el servidor responde.
- Servidor: `GET /cultivos/catalogos` también entrega localidades, ciclos abiertos y rubros a quien tiene `asignaciones.ver` o `.crear` (prueba nueva).
- Pendientes: asignar en lote varias líneas a un mismo ciclo; pestaña de asignaciones en la ficha del ciclo; filtro por proveedor y concepto del lado del servidor; la prueba de punta a punta en el navegador (CU-QA).
### CU-6 hecho (2026-12-09, servidor)
- Tablas `cultivos.repartos` y `cultivos.lineas_de_reparto` (migración `0015`; la `0016` suma `repartos` a `rubro_en_uso` y a la auditoría permanente). `repartos` no se borra (solo cambian las columnas de la anulación) y las líneas solo se agregan; RLS por empresa y alcance de localidades.
- **La bolsa no tiene tabla**: su saldo es lo asignado a la bolsa (asignaciones vigentes sin ciclo, con fecha hasta el fin del mes) menos todos los repartos vigentes de la localidad. Un candado consultivo por localidad (`cultivos.bolsa:<id>`) serializa repartos, anulaciones y la anulación de lo asignado a la bolsa. `AnularAsignacion` (CU-5) responde `bolsa_sin_saldo` si lo asignado a la bolsa ya se repartió: primero se anula el reparto.
- **Cálculo** (`dominio/reparto-de-bolsa.ts`, con BigInt, sin flotantes): base del ciclo = Σ (área × factor de ocupación) × días del ciclo en el mes. Con `superficie_util_por_dias` cada ciclo recibe `monto × base ÷ (superficie útil × días del mes)` y lo no sembrado es `monto_no_absorbido` (redondeado hacia abajo; el último renglón absorbe el redondeo de los ciclos, así Σ + no absorbido = monto); con `solo_sembrado` todo va a los ciclos y la respuesta trae el aviso `base_fuera_de_niif`. El principal deja fuera el m² × factor que ocupan sus asociados en la misma parcela. Si lo sembrado pasa de la superficie útil, el denominador es lo sembrado (no queda negativo).
- **Decisiones del programador** (la más simple que respeta la intención; revisar): (1) entran los ciclos `en_curso` de la localidad con siembra real o, sin ella, la planeada, a más tardar el último día del mes; un ciclo ya `cerrado` no recibe (su costo real ya se liquidó), así que conviene repartir antes de cerrarlo; (2) la superficie útil se mide al último día del mes con `parcelas.obtener_parcela_en_fecha` (solo parcelas activas con uso `cultivo_anual` o `cultivo_permanente`); (3) el reparto lleva **un solo rubro** (`rubro_id`, elegido por el usuario) para las filas del auxiliar, porque la bolsa mezcla rubros; (4) la fecha contable es el último día del mes sin pasar de hoy, movida al primer día abierto con el aviso `fecha_movida_a_periodo_abierto` como en las asignaciones; (5) no se reparte un mes que no ha empezado (`reparto_de_mes_futuro`); (6) el de cierre es el de diciembre, lleva todo el saldo (todo a gasto, sin líneas, `base = manual`) y hay uno por localidad y año; (7) el reparto no lleva número correlativo.
- **Manual**: si el cuerpo trae `lineas` (ciclo y monto), el reparto es `manual`, lo no absorbido es `monto − Σ líneas` y se audita `corregir` con la propuesta y lo confirmado. Todo exige `cultivos.costos.ver` (en el caso de uso) además de `cultivos.repartos.ver|crear|anular`.
- Rutas: `GET /cultivos/repartos/propuesta?localidadId&mes[&deCierre]` (sin guardar; con saldo cero va vacía), `GET/POST /cultivos/repartos`, `GET …/:id`, `POST …/:id/anular`. Eventos `cultivos.reparto_registrado` y `cultivos.reparto_anulado` (empresa, localidad, mes, fecha, `deCierre`, `noAbsorbidoCentavos`, líneas con ciclo, cultivo, clase y monto); Contabilidad los escuchará en CU-CT. Anular agrega la fila contraria de cada línea (los ciclos deben seguir abiertos) y audita `anular` (permanente).
- Pendiente: el reparto con horas de máquina (v2); el cliente (CU-6c); `revisar_cierre` ya avisa de la bolsa con saldo por `saldos_de_auxiliares`, que Cultivos responderá en CU-9; CU-6b sumará los cargos por depreciación a la bolsa en `saldoCentavos`.

### CU-6c hecho (2026-12-10, cliente)

- Pantalla **Repartos** (`/cultivos/repartos`, Operación; permisos `repartos.ver` y `costos.ver`; «Repartir la bolsa» con `repartos.crear`, «Anular» con `repartos.anular`). Lista en tarjetas con filtros de localidad y fechas, y los anulados con su motivo.
- La ventana de repartir pide localidad, mes (campo de mes, por omisión el actual), rubro y, si es el caso, «reparto de cierre del año». En cuanto hay localidad y mes pide la propuesta al servidor y muestra el saldo de la bolsa, la base, cada ciclo con su monto (corregible a mano) y lo que va a gasto (no absorbido), más los avisos del servidor (p. ej. la base fuera de NIIF). Si el usuario cambia algún monto, el reparto se manda manual (monto y líneas); si no, el servidor reparte solo. Antes de guardar, un resumen dice cuánto, entre cuántos ciclos y cuánto va a gasto; el botón queda desactivado y el texto dice qué falta (sin saldo, ciclos que suman más que la bolsa, montos mal escritos). Recuerda la última localidad y rubro.
- Anular dice que el costo vuelve a la bolsa, que los ciclos deben seguir abiertos y pide el motivo. El cliente no decide reglas: errores como `bolsa_sin_saldo` o ciclo cerrado se muestran con el mensaje del servidor.
- Servidor: `GET /cultivos/catalogos` también entrega localidades, ciclos y rubros a quien tiene `repartos.ver` o `.crear` (prueba nueva).
- Pendientes: la prueba de punta a punta en el navegador (CU-QA); mostrar el saldo de la bolsa de cada localidad en la lista (el servidor hoy solo lo da dentro de la propuesta).

### CU-6d hecho (2026-12-10, servidor)

- Migración `cultivos/0017_cu6d_division_de_ciclos` (la numeración real del esquema; el `0009` de la tabla es el del plan original): tablas `divisiones_de_ciclo` y `renglones_de_division` (RLS por empresa y localidad; sin `delete`, la primera solo actualiza las columnas de la anulación, la segunda solo se agrega); origen `traslado_entre_ciclos` en el check del auxiliar, con signo libre, dentro de los cargos del costo real; el único del auxiliar pasa a `(origen, origen_id, ciclo_id, es_reversa)`; `cultivos.divisiones-de-ciclo` en la auditoría permanente. El nombre de columna de las áreas lo pone el generador (`area_trasladada_m_2`, como `superficie_util_m_2`).
- Permiso `cultivos.ciclos.dividir` (dividir y deshacer) más `cultivos.costos.ver` en el caso de uso. Rutas: `POST /cultivos/ciclos/:cicloId/dividir`, `GET /cultivos/divisiones[?cicloId]`, `GET …/:id`, `POST …/:id/anular`. Auditoría `dividir` (nueva acción de `AccionAuditada`) con el origen como estaba; la anulación audita la división y también el ciclo nuevo como `anular` de `cultivos.ciclos`.
- **Reparto del costo** (`dominio/traslado-de-costos.ts`, BigInt): cada rubro redondea sobre el acumulado de los anteriores, así los renglones suman exacto el traslado del total (redondeo de mitad hacia arriba) y el último rubro absorbe el redondeo. Solo pasan rubros con saldo a favor; la división sin costo es válida.
- **Decisiones del programador** (revisar): (1) el costo acumulado son los cargos del auxiliar con sus reversas y traslados previos, por rubro (un ciclo que ya es el nuevo de otra división se puede dividir otra vez); (2) «sin cosechas vigentes» se lee del auxiliar (filas `cosecha` sin su reversa) porque la tabla de cosechas llega en CU-7; (3) el ciclo nuevo hereda cultivo, variedad, clase, fechas de siembra y cosecha esperada y el ciclo asociado del origen, y el factor de ocupación de cada parcela; la cantidad escrita de una parcela que conserva solo parte del área se borra (ya no la describe); (4) una parcela con labores no sale entera del origen (`parcela_con_labores`, como al editar) y si el origen es principal de asociados abiertos se revisa que les cabrían; (5) deshacer exige que el ciclo nuevo no tenga más que las filas del traslado ni labores, aplicaciones o asignaciones; anula el ciclo nuevo, le devuelve al origen el área de las parcelas del nuevo (revalidada contra la superficie útil) y agrega las filas contrarias con la fecha de hoy (o la de la división si fuera posterior); (6) sin eventos ni partida contable: las dos cuentas son `cultivos_en_proceso`; (7) el presupuesto del origen se rebaja al dividir y CU-6dc ofrece copiarlo al nuevo (respuesta del 2026-12-14 en «CU-6dc hecho»).
- Pruebas: dominio (traslado, parcelas, división), casos de uso con dobles, privilegios de las dos tablas nuevas y `cultivos-divisiones.api.prueba.ts` (proporción, redondeo, anulación, auditoría, permisos de costos y un usuario de una sola localidad).

### CU-6dc hecho (2026-12-14, cliente)

- Ficha del ciclo: botón «Dividir» (en curso, con `cultivos.ciclos.dividir` y `cultivos.costos.ver`) y pestaña «Divisiones» (solo con `costos.ver`, porque el servidor exige dinero) con tarjetas por división (fecha, área y costo trasladados, rubros, y si se deshizo, cuándo y por qué), enlace al otro ciclo y «Deshacer» con motivo.
- Ventana de dividir: fecha (hoy), código y nombre propuestos, destino, parcelas del origen con «Pasa entera» (en m², sin redondeo) o la cifra en cualquier unidad con su equivalencia en vivo, producción esperada de cada lado y un resumen «pasa el X % del área y del costo acumulado» antes de confirmar. El reparto del costo lo hace el servidor.
- **Decisiones del programador** (revisar): (1) el botón se muestra con el estado `en_curso` (no hay banderas de acciones posibles en el DTO); el servidor rechaza lo demás con su mensaje; (2) la copia proporcional del presupuesto la hace el servidor dentro de `DividirCiclo` (bandera `copiarPresupuesto`, en la misma transacción, con la regla en `dominio/presupuesto-proporcional.ts`): renglones del mes de la división en adelante, con la cantidad (o el monto, si no hay cantidad y costo unitario) multiplicada por área trasladada ÷ área del origen, redondeo de mitad hacia arriba y sin renglones que queden en cero; el cliente solo manda la bandera; (3) la copia es un interruptor encendido, solo para quien puede editar ciclos; (4) ~~el presupuesto del origen no se reduce~~ reemplazada el 2026-12-14: el origen se rebaja siempre y se reparten todos los meses (respuesta del representante, abajo).
- **Pendientes**: (a) hecho: la copia pasó al servidor (corrección de la revisión de Opus); (b) hecho (2026-12-14): la respuesta del representante del usuario está abajo y se programó; (c) prueba en navegador (CU-QA) de dividir con una parcela parcial y otra entera, y de deshacer.

**Respuesta del representante del usuario (2026-12-14), CU-6dc pendiente (b): presupuesto del ciclo de origen al dividir**

Hallazgo: al dividir, el ciclo nuevo recibía una copia proporcional del presupuesto, pero solo de los meses desde la división, y el origen conservaba todo su presupuesto. La parte que pasó se contaba dos veces.

Resumen del dictamen del contador: no es un tema de informes, es un error de cálculo con efecto contable.
- El presupuesto entra en el **costo provisional** de cada cosecha (§3.6 punto 2): (costo acumulado + presupuesto pendiente) ÷ producción esperada pendiente.
- El traslado ya le resta al origen el costo real que pasó, pero el presupuesto total del origen no baja. Su «presupuesto total − real» sube justo en la parte trasladada.
- Con eso el origen sobrevalora el inventario de la cosecha y el costo de lo vendido, da avisos falsos de «Deterioro posible» (§3.6.4), muestra un ahorro que no existe en la hoja de costo y el error se acumula en divisiones en cadena.
- Rebajar solo los meses que faltan tampoco basta. Si el presupuesto es B, el costo real a la fecha R y la proporción p, el pendiente correcto del origen es (1−p)(B−R). Rebajar solo los meses futuros lo deja inflado en p × (presupuesto de los meses pasados), porque el costo real de esos meses sí se fue al ciclo nuevo.
- Base: NIIF para las PYMES 13.16 (el costo estándar se admite si se aproxima al costo), 13.8 (distribución racional y coherente) y 10.7 (uniformidad); Decreto 10-2012, art. 41; Código de Comercio, art. 368. Ninguna ley habla de presupuestos: que el presupuesto se reparta igual que el costo es buena práctica que se desprende de ahí. Los números de párrafo de la NIIF están pendientes de verificar contra el PDF oficial.

Decisiones:
1. **Rebaja fija del origen.** Al dividir, cada renglón del presupuesto del origen se rebaja en la proporción de la división (`area_trasladada_m2 / area_del_origen_m2`, la misma del costo).
   - Se hace siempre, aunque no se copie nada al ciclo nuevo.
   - No se configura, por dos razones: no existe la práctica de contar el presupuesto dos veces, y esa cifra valúa inventario a partir de CU-7. Es un control, como en la respuesta anterior del mismo día.
2. **Se reparten todos los meses**, no solo desde la división. Cambia §22.3: «copiar al nuevo la parte proporcional de los meses que faltan» pasa a «repartir todo el presupuesto en la proporción del área».
   - Es fijo, por coherencia con el traslado del costo acumulado, que también lleva todos los meses.
   - En la vista mensual del ciclo nuevo, los meses anteriores a la división tienen presupuesto pero no costo. Lo explica la leyenda «Traslado desde el ciclo X» de la hoja de costo.
3. **Copia al ciclo nuevo configurable.** Variable `cultivos.divisiones.copiar_presupuesto_al_nuevo`:
   - niveles cuenta y empresa, booleana, predeterminado `true`;
   - no auditada, porque no cambia montos contables;
   - fija el estado inicial del interruptor de la ventana de dividir, que el usuario puede cambiar en cada división (solo quien puede editar ciclos).
   - Encendido: el ciclo nuevo recibe exactamente lo que se rebajó al origen.
   - Apagado: el ciclo nuevo nace sin presupuesto. Es el caso del silo, con labores propias: picado, plástico, compactación.
4. **Se conserva el total.**
   - Lo que queda en el origen = original − copia; no se redondea por separado (como en `traslado-de-costos.ts`).
   - En los renglones con cantidad × costo unitario: cantidad del origen = cantidad original − cantidad copiada, y el monto se recalcula con el check de §5.8.
   - Se mantiene el redondeo de mitad hacia arriba y no se crean renglones en cero.
   - Se admite una diferencia documentada de un centavo en el total, porque el presupuesto no es contable.
5. **Rastro y deshacer.**
   - Por división se guarda qué renglón del origen se rebajó, cuánto, y qué renglón nuevo se creó. La tabla, o columnas equivalentes, la diseña `arquitecto-de-datos`.
   - `AnularDivision` devuelve al origen lo rebajado: suma la diferencia aunque el renglón se haya editado después, y si el renglón se borró, lo recrea.
   - La auditoría `dividir` incluye el presupuesto del origen como estaba.
6. **Después de dividir**, cada ciclo edita su presupuesto como siempre (§5.8).
7. **Cuándo se corrige: antes de unir CU-6dc.** No hay clientes ni datos reales que migrar, así que no se une un error de valuación conocido. Plazo máximo: antes de CU-7, que es cuando el presupuesto empieza a valuar inventario.
   - Cambios: `dominio/presupuesto-proporcional.ts` (todos los meses; la rebaja del origen; quitar «El origen no cambia»), `DividirCiclo`, `AnularDivision`, y aquí la decisión 4 del programador en «CU-6dc hecho».
   - Pruebas:
     - origen + nuevo = presupuesto original, por rubro;
     - presupuesto pendiente de los dos ciclos después de dividir;
     - divisiones en cadena;
     - deshacer devuelve el presupuesto;
     - con el interruptor apagado, el origen igual se rebaja.

Por qué: el dueño prefiere lo correcto en lo contable y lo conservador con la valuación, y acepta la recomendación del especialista cuando viene con argumentos. Además es coherente con la respuesta del 2026-12-14 sobre el costo que llega tarde: el presupuesto se reparte con la misma proporción que el costo. Solo queda fijo lo que protege un control (que no se cuente dos veces lo que valúa inventario); copiar o no al ciclo nuevo es práctica de cada empresa y queda configurable.

- **Programado (2026-12-14, corrección de la revisión de Opus)**: `dominio/presupuesto-proporcional.ts` (`repartirPresupuesto`, todos los meses, sin tocar el renglón recibido) y `dominio/rebaja-de-presupuesto.ts`; tabla `cultivos.rebajas_de_presupuesto` (migración `0022_cu6dc_rebajas_de_presupuesto`, solo se agrega: renglón del origen sin llave porque puede borrarse, renglón nuevo, datos para recrearlo, cantidad y monto rebajados); `DividirCiclo` rebaja siempre (borra el renglón que se queda sin nada) y copia si se pidió; `AnularDivision` devuelve lo rebajado (suma sobre el renglón de hoy; si hoy el renglón tiene cantidad y la rebaja fue de monto, lo convierte a cantidad al costo unitario de hoy; si se borró, lo recrea). La variable `cultivos.divisiones.copiar_presupuesto_al_nuevo` es pública y el cliente la usa para el estado inicial del interruptor. **Decisiones del programador** (revisar): (1) el servidor no lee la variable: `copiarPresupuesto` sigue viniendo en la solicitud (predeterminado `false` en la API); (2) quien no puede editar ciclos no copia, pero el origen se rebaja igual, porque es un control; (3) la copia que ya está en el ciclo nuevo no se borra al deshacer (el ciclo nuevo queda anulado con su presupuesto).

### CU-5d hecho (2026-12-09, servidor)

- Migración `cultivos/0018_cu5d_renta_en_especie` (sin tocar la `0013`): `asignaciones.origen` acepta `renta_en_especie` y suma `contrato_id`
  (llave compuesta `(contrato_id, empresa_id, localidad_id)` a `parcelas.contratos`, que obliga a que el destino sea de la localidad del
  contrato), `mes` (día 1; **columna que el diseño no nombraba**), `cantidad numeric(14,4)`, `articulo_id` (llave a `inventarios.articulos`)
  y `valor_unitario numeric(15,6)`. Un check amarra las columnas al origen (todas con renta, ninguna sin ella) y un único parcial
  `(contrato_id, mes, coalesce(ciclo_id, localidad_id))` vigente impide devengar dos veces el mismo mes en el mismo destino.
- `POST /cultivos/asignaciones/renta-en-especie` (permiso `cultivos.asignaciones.crear`, más `costos.ver` en el caso de uso): el
  usuario escribe contrato, ciclo o localidad de la bolsa, rubro (el sembrado «Arrendamiento»), mes, cantidad, artículo y **valor de
  mercado por unidad**; el monto sale de cantidad × valor con enteros (`BigInt`, mitad hacia arriba), nunca se escribe. La fecha del
  costo es el día 1 del mes, sin pasar del cierre del ciclo y movida al primer día abierto si su período cerró (mismo aviso que las
  compras). Agrega la fila `renta_en_especie` del auxiliar, pone el ciclo en curso y publica `cultivos.renta_en_especie_devengada`.
- Anular usa la ruta de siempre (`/asignaciones/:id/anular`): fila contraria `renta_en_especie`, `cultivos.renta_en_especie_anulada`
  y auditoría en la misma transacción; después el mes se puede devengar de nuevo.
- Parcelas atiende dos órdenes nuevas: `parcelas.obtener_contrato_de_renta` y `parcelas.contratos_en_especie_de_parcelas`. Se aceptan
  contratos recibidos con `especie_cantidad` o `especie_porcentaje` (en este último el usuario escribe la cantidad real del mes),
  no anulados, vigentes ese mes, y con el ciclo ocupando alguna de sus parcelas (la bolsa no pide parcela).
- Aviso de R-11: `GET /cultivos/ciclos/:id/costos` suma `avisos` con `renta_en_especie_sin_devengar` por cada contrato en especie vigente hoy sobre
  las parcelas de un ciclo abierto que aún no tiene renta devengada vigente en él («El costo de este ciclo no incluye la renta en especie…»).
- Decisiones del programador (2026-12-09, sin consulta al representante del usuario: revisar): el valor de mercado lo escribe el
  usuario cada vez (no hay lista de precios de mercado en el sistema); el devengo no se propone solo desde el calendario de cuotas
  (queda para CU-5dc: «Proponer los meses pendientes»); el evento lleva monto y cantidad, y la partida
  (Debe en proceso o bolsa, Haber `renta_en_especie_por_pagar`) la arma Contabilidad en CU-CT. Un contrato con renta devengada no se
  puede borrar (la llave es `no action`).
- Correcciones de la revisión de Opus (2026-12-10, decisiones del programador sin consulta: revisar con el contador y el representante):
  un contrato terminado antes de tiempo deja de devengar desde su `fechaDeTerminacion` (fin efectivo = el menor entre `fechaDeFin` y la
  terminación); solo se devenga un mes ya empezado (hasta el mes en curso; la fecha contable sigue siendo el día 1 del mes: **pendiente
  que el contador diga si es el día 1 o el último día**); con renta `especie_cantidad`, lo devengado en el mes entre todos los destinos
  (ciclos y bolsa) más lo nuevo no pasa de `cantidadPorPeriodo` (`renta_excede_lo_pactado`; con un candado de la base por contrato y mes
  contra la carrera; el porcentaje no tiene tope); devengar exige también `parcelas.contratos.ver` y su módulo activo
  (`sin_permiso_del_origen`), y el aviso de R-11 de los costos solo sale a quien lo tiene.
- Corrección de la revisión de Opus (2026-12-14, decisión del programador sin consulta: **revisar con el contador-guatemala**): el
  tope de `cantidadPorPeriodo` de la renta en cantidad se acumula por **período de la periodicidad del contrato**, contado desde el mes de
  inicio (`dominio/periodo-de-renta.ts`: mensual 1 mes, bimestral 2, trimestral 3, semestral 6, anual 12; `por_cosecha`, `unica` o sin
  periodicidad = todo el contrato). Así un contrato anual de 100 qq no admite 100 qq en cada mes. El aviso `parcelas.contrato_por_cambiar`
  (`ContratoQueQuedara`) lleva ahora `periodicidad`, y editarla también se revisa contra lo ya devengado. En `por_cosecha` ya **no hay tope** (antes todo el
  contrato era un solo período y bloqueaba la segunda cosecha); pendiente del contador: si debe ser por ciclo.
- Corrección de la revisión de Opus (2026-12-14, decisión del programador sin consulta): `EditarCiclo` no deja quitarle al ciclo todas las
  parcelas de un contrato que le devengó renta en especie vigente (`ciclo_con_renta_en_especie`; lee el contrato por el mediador).

### CU-6b hecho (2026-12-14, servidor)

- Tabla `cultivos.cargos_por_depreciacion` (migración `0020`; la `0021` suma los cargos a `rubro_en_uso` y a la auditoría permanente `cultivos.cargos-por-depreciacion`). Sin borrado: solo cambian las columnas de la anulación; RLS por empresa y alcance de localidades. Único parcial `(empresa_id, activo_fijo_id, mes, coalesce(ciclo_id, 0-uuid)) where estado = 'vigente'`: drizzle no expresa `nulls not distinct` en un índice parcial, y el `coalesce` hace lo mismo (la bolsa cuenta como un destino). Los números de migración son `0017` y `0018` (no `0008`): el esquema ya llevaba 16 migraciones cuando se programó el paso.
- **Cargo**: un activo, un mes, un destino. `ciclo_id` nulo = bolsa de la localidad. La **plantación** (activo ligado por `plantaciones.activo_fijo_id`) va siempre a su **campaña abierta** (ciclo `campana` `planificado` o `en_curso` que empezó a más tardar el último día del mes; si hay varias, la más reciente) y sin campaña responde `campana_no_abierta_en_el_mes` (la depreciación queda como gasto). Cualquier otro activo (maquinaria, o dedicado: galera, horno, silo) va a la **bolsa** o, si el usuario elige `cicloId`, a un ciclo `anual` o `productivo` abierto de la misma localidad. Rubro por omisión: «Otros» (plantación) y «Preparación de tierra» (lo demás), editable; si la empresa no tiene ese rubro el cargo pide elegirlo.
- **Monto**: lo que Activos fijos depreció en el mes (`activos-fijos.depreciacion_del_mes`, solo si `cerrada`; si no, `depreciacion_no_disponible`). Sin `monto` el cargo es `automatica` y lleva lo que falta de la depreciación; con `monto` es `manual` (así se reparte un activo dedicado entre la bolsa y varios ciclos). El dominio exige que lo vigente del activo en el mes no pase de su depreciación (`cargo_mayor_que_la_depreciacion`; sin nada por cargar, `cargo_de_depreciacion_repetido`), con un candado consultivo por activo (`cultivos.depreciacion:<activo>`). Un mismo activo y destino no se carga dos veces en el mes (`cargo_de_depreciacion_repetido`).
- **Registrar** (`POST /cultivos/cargos-por-depreciacion`, `{ localidadId, mes, cargos: [{ activoFijoId, cicloId?, rubroId?, monto? }] }`) es todo o nada en una transacción y devuelve un cargo por renglón. Cada cargo a un ciclo agrega una fila `depreciacion` al auxiliar (y pone en curso el ciclo planificado); el de la bolsa no tiene fila. Fecha contable: el último día del mes, movido al primer día abierto con el aviso `fecha_movida_a_periodo_abierto`. Eventos `cultivos.depreciacion_cargada` / `cultivos.cargo_de_depreciacion_anulado` con `cargoId`, `activoFijoId`, `claseDeActivoId`, `aBolsa` y `montoCentavos` (ciclo, cultivo y clase nulos en la bolsa).
- **Propuesta** (`GET …/propuesta?localidadId&mes`, sin guardar): un renglón por cada activo de la localidad con depreciación (el que da la orden de Activos fijos), con lo depreciado, lo ya cargado, lo pendiente, el destino (`campana` o `bolsa`), la campaña, el rubro por omisión y `motivoDeNoCarga` (`mes_sin_cerrar`, `sin_depreciacion`, `ya_cargada`, `campana_no_abierta_en_el_mes`). Si Activos fijos no tiene nada cerrado en esa localidad, la propuesta va vacía con el aviso `sin_depreciacion_cerrada`. **Decisión**: la propuesta lista todos los activos con depreciación de la localidad (Cultivos no sabe cuál es maquinaria de la finca); el usuario confirma solo los que quiere cargar.
- **Anular**: fila contraria en el auxiliar (el ciclo debe seguir abierto), evento y auditoría `anular` permanente con el cargo como estaba. Un cargo a la bolsa cuyo mes ya tiene reparto no se anula sin anular primero el reparto (`bolsa_sin_saldo`); la regla es la misma de las asignaciones y se movió a `exigirBolsaSinDeuda`. **El saldo de la bolsa** (`BolsaDeLaLocalidad.saldoCentavos`) ahora suma lo asignado sin ciclo y los cargos sin ciclo, menos lo repartido.
- Permisos: `cultivos.cargos-por-depreciacion.ver|crear|anular`, y `cultivos.costos.ver` en el caso de uso. Proponer y cargar responden `requiere_activos_fijos` (422) si Activos fijos no está activo en la cuenta; listar, ver y anular no lo necesitan. Cultivos lee `activos_fijos.activos` (código, descripción, clase) solo desde `infraestructura`, por estar en `usaTablasDe`.
- Pruebas: dominio, casos de uso con dobles y API (`cultivos-cargos-de-depreciacion.api.prueba.ts`: propuesta, mes sin cerrar, plantación a su campaña, maquinaria a la bolsa, saldo, repetir, anular con la bolsa ya repartida, auditoría, permisos y Activos fijos apagado). La prueba liga el activo a la plantación y vuelve campaña su ciclo de formación directo en la base, porque el paso a producción es de CU-8.
- Pendiente: la pantalla (CU-6bc); que CU-8 ligue el activo y abra la campaña (hoy solo lo hace la prueba); el reparto por horas de máquina (v2); validar con `contador-guatemala` que el aviso de la depreciación sin campaña quede como gasto sin más partida; Contabilidad (CU-CT) escuchará los dos eventos; si Activos fijos da de baja o vende un activo con cargos vigentes los cargos quedan (la depreciación ya cerrada no cambia), pero Activos fijos no avisa a Cultivos.
- **Reapertura de un mes de Activos fijos con cargos vigentes (decidida y hecha en CU-6f, 2026-12-14).** La regla «lo vigente cargado de un activo en un mes no pasa de su depreciación» (§22.4) solo se revisa al cargar. Activos fijos puede reabrir un mes cerrado: sus cuotas pasan a `vigente = false` y se recalculan al cerrarlo otra vez; Cultivos no recibe aviso y sus cargos quedarían con el monto viejo (Contabilidad reclasificaría de más o de menos). Salidas: (a) Activos fijos no reabre un mes con cargos vigentes de Cultivos, consultándolo por una orden (`cultivos.cargos_vigentes_del_activo`); (b) Activos fijos avisa por evento y Cultivos marca o anula esos cargos; (c) pendiente explícito. **Decisión mientras tanto: (c)**, con la recomendación de **(a)** por ser la más simple y no dejar montos desfasados (el usuario anula el cargo y reabre). Queda **bloqueando a CU-CT**: antes de que Contabilidad escuche `cultivos.depreciacion_cargada`, el paso **CU-6f** (backend, después de CU-6b y antes de CU-CT; se resolvió sin tocar Activos fijos: ver «CU-6f hecho») implementa la salida que dictamine `contador-guatemala`. Pregunta para el contador: ¿se bloquea la reapertura o se ajusta el cargo, y con qué rastro? Hasta entonces no hay código nuevo.

### CU-6c hecho (2026-12-10, cliente)

- Pantalla **Repartos** (`/cultivos/repartos`, Operación; permisos `repartos.ver` y `costos.ver`; «Repartir la bolsa» con `repartos.crear`, «Anular» con `repartos.anular`). Lista en tarjetas con filtros de localidad y fechas, y los anulados con su motivo.
- La ventana de repartir pide localidad, mes (campo de mes, por omisión el actual), rubro y, si es el caso, «reparto de cierre del año». En cuanto hay localidad y mes pide la propuesta al servidor y muestra el saldo de la bolsa, la base, cada ciclo con su monto (corregible a mano) y lo que va a gasto (no absorbido), más los avisos del servidor (p. ej. la base fuera de NIIF). Si el usuario cambia algún monto, el reparto se manda manual (monto y líneas); si no, el servidor reparte solo. Antes de guardar, un resumen dice cuánto, entre cuántos ciclos y cuánto va a gasto; el botón queda desactivado y el texto dice qué falta (sin saldo, ciclos que suman más que la bolsa, montos mal escritos). Recuerda la última localidad y rubro.
- Anular dice que el costo vuelve a la bolsa, que los ciclos deben seguir abiertos y pide el motivo. El cliente no decide reglas: errores como `bolsa_sin_saldo` o ciclo cerrado se muestran con el mensaje del servidor.
- Servidor: `GET /cultivos/catalogos` también entrega localidades, ciclos y rubros a quien tiene `repartos.ver` o `.crear` (prueba nueva).
- Pendientes: la prueba de punta a punta en el navegador (CU-QA); mostrar el saldo de la bolsa de cada localidad en la lista (el servidor hoy solo lo da dentro de la propuesta).

### CU-6bc hecho (2026-12-14, cliente)

- Pantalla **Depreciación** (`/cultivos/depreciacion`, Operación; permisos `cargos-por-depreciacion.ver` y `costos.ver`; «Cargar depreciación del mes» con `.crear`, «Anular» con `.anular`). Lista de tarjetas (aptas para el celular) con filtros de localidad y mes, anulados incluidos con su motivo, y un estado vacío que explica de dónde salen los cargos.
- La ventana de cargar pide localidad y mes (el actual por omisión; recuerda la última localidad) y, en cuanto hay ambos, pide la propuesta al servidor. Cada activo es un renglón con casilla: viene marcado lo que el servidor deja cargar, por todo lo pendiente; lo que no (mes sin cerrar en Activos fijos, ya cargada, sin depreciación, plantación sin campaña abierta) sale sin casilla y con el motivo y qué hacer. Los renglones marcados dejan cambiar el monto, el destino (solo para lo que va a la bolsa: la bolsa común o un ciclo abierto de la localidad; la plantación va a su campaña y no se elige) y el rubro (el que ofrece el servidor; se exige si no hay). Sin tocar el monto no se manda monto (el servidor carga lo que falta); con un monto menor, el cargo es manual y el resto queda pendiente para repetir con otro destino (así se reparte un activo dedicado). El botón dice con palabras qué falta y el resumen dice cuánto, de qué mes y de cuántos activos. Un solo envío, todo o nada.
- Anular dice qué pasa según el destino (el costo del ciclo baja, o el saldo de la bolsa sube y, si ya se repartió, hay que anular primero el reparto) y pide el motivo. Los errores del servidor (`requiere_activos_fijos`, `depreciacion_no_disponible`, `bolsa_sin_saldo`…) se muestran tal cual, sin reglas en el cliente.
- Servidor: `GET /cultivos/catalogos` también entrega localidades, ciclos abiertos y rubros a quien tiene `cargos-por-depreciacion.ver` o `.crear` (prueba nueva en `cultivos-ciclos-para-labor.api.prueba.ts`).
- Pruebas del cliente: edición de cargos (marcas, qué se manda, qué falta) y detalles (tarjeta y anulación).
- Pendientes: la prueba de punta a punta en el navegador (CU-QA); el selector de ciclo de un activo dedicado ofrece todos los ciclos abiertos de la localidad (el catálogo no trae el tipo), así que si se elige uno que no es `anual` o `productivo` el servidor lo rechaza con su mensaje: ofrecer solo los válidos cuando el catálogo traiga el tipo; la pestaña de depreciación en la ficha del ciclo; la acción de Activos fijos «ir a cerrar el mes» desde el motivo `mes_sin_cerrar` (hoy solo se dice que se cierre allá).

### CU-6e: diseño de datos (2026-12-14)

Diseño de `arquitecto-de-datos` para la fila CU-6e de §16: el reparto del costo que llega tarde a un ciclo dividido
(§22.3, respuesta del representante del 2026-12-14, puntos 1 a 4). No cambia nada de lo ya decidido; donde hay que elegir,
se dice la opción tomada y queda la pregunta al final. Migraciones nuevas de Cultivos: `0024` y `0025` (paso 1) y `0026`
(paso 2); Cultivos llega hoy hasta la `0021`.

#### 1. Qué decide a qué ciclo va un costo: `fecha_del_hecho`

El auxiliar solo guarda `fecha` (la fecha contable de la fila). Una anulación lleva la fecha del día en que se anula y un
recálculo de insumos la del día en que llega el evento (`AtenderRecalculoDeInsumos` usa `reloj.hoy`), así que con `fecha`
no se sabe a qué período pertenece el costo. Opciones: (a) deducirla en cada consulta siguiendo la reversa hasta su fila
original y el recálculo hasta su aplicación; (b) guardarla en una columna. **Se toma (b)**: la consulta del reparto queda
en una sola tabla con un índice, y la hoja de costo y los reportes la usan sin repetir la regla.

| Tabla | Columna | Tipo | Nulo | Regla |
|---|---|---|---|---|
| `costos_del_ciclo` | `fecha_del_hecho` | date | no | Check `costos_del_ciclo_hecho_no_posterior`: `fecha_del_hecho <= fecha` |

Cómo se llena (siempre explícita; no hay disparador):
- **Fila normal**: igual a `fecha`.
- **Reversa** (`es_reversa = true`, cualquier origen): la `fecha_del_hecho` de su fila original, la de mismo `origen`,
  `origen_id` y `ciclo_id` con `es_reversa = false`. Si no la encuentra, error inesperado (nunca debe pasar).
- **`recalculo_de_insumos`**: `aplicaciones.fecha` de la aplicación recalculada (lo pide la decisión 1: «cuenta la fecha de la
  aplicación»).
- **Traslados de la división** (los de `DividirCiclo`): la fecha de la división. Los de su anulación, como toda reversa.
- **Ajustes** (§3): la `fecha_del_hecho` del hecho que los causa.

Dónde se calcula: en `AuxiliarDeCostosDrizzle.agregar` (único punto de escritura del servidor). `FilaNuevaDelAuxiliar`
suma `fechaDelHecho?: string`; si no viene, `agregar` la deduce con las reglas de arriba (la reversa la lee en la misma
transacción: es del mismo ciclo, así que el operador la ve). En SQL, la escriben `registrar_recalculo_de_insumo` y la
función del reparto (§4).

Índice nuevo para la base del reparto: `costos_del_ciclo_ciclo_rubro_hecho_idx (ciclo_id, rubro_id, fecha_del_hecho)`.

Único nuevo, destino de la llave del ajuste: `costos_del_ciclo_id_empresa_localidad_unico (id, empresa_id, localidad_id)`.

#### 2. La política se fija en cada división

`cultivos.divisiones.costo_anterior_a_la_division` rige «solo hacia adelante» y «no reprocesa ajustes ya hechos». Opciones:
- **(A) Política por división**: `DividirCiclo` lee la configuración y la guarda en la división; toda la vida de esa división
  usa la misma. Cambiar la configuración solo afecta a las divisiones que se hagan después.
- **(B) Política por hecho**: cada costo tardío toma la que esté vigente el día que se registra. Obliga a marcar en cada
  división qué hechos se quedaron en el origen, y a heredar esa marca en la reversa y en el recálculo del mismo hecho. Si no
  se hereda, un hecho registrado con `al_origen` y anulado con `repartir` le quita al ciclo nuevo una parte que nunca
  recibió.

**Recomendación: (A).** Una división se mide con un solo criterio de principio a fin (uniformidad, NIIF para las PYMES 10.7).
Además, la función del recálculo lee la política de la tabla y no de la configuración, que puede estar en el archivo de la
instalación y que SQL no lee. Pregunta CU-6e-P2.

| Tabla | Columna | Tipo | Nulo | Regla |
|---|---|---|---|---|
| `divisiones_de_ciclo` | `politica_de_costo_tardio` | text | no | `default 'repartir'`; check `divisiones_de_ciclo_politica_valida`: `in ('repartir', 'al_origen')`. No está entre las columnas que la aplicación puede actualizar, así que no se cambia |

Configuración (en `configuracion.ts`, grupo nuevo `DIVISIONES`):

```ts
definirConfiguracion({
  clave: 'cultivos.divisiones.costo_anterior_a_la_division',
  descripcion: 'Qué pasa con un costo que llega tarde a un ciclo dividido (anulación, recálculo o registro con fecha anterior a la división): repartirlo entre los dos ciclos en proporción al área, o dejarlo entero en el ciclo de origen. Rige para las divisiones que se hagan después del cambio.',
  esquema: z.enum(['repartir', 'al_origen']),
  predeterminado: 'repartir',
  niveles: ['empresa', 'instalacion'],
  auditada: true,
});
```

- **Niveles**: la respuesta del representante dice «cuenta y empresa», pero la regla del proyecto para configuración nueva
  es empresa e instalación (como `planilla`). Se propone `['empresa', 'instalacion']`. Pregunta CU-6e-P1.
- `publica`: no. La pantalla de dividir muestra la política que trae la división en su DTO (`politicaDeCostoTardio`).
- `auditada: true`: el core deja la entrada `configurar` en `cultivos.configuracion`. La `0025` agrega
  `('cultivos.configuracion', 'Configuración auditada de Cultivos: decide cómo se reparte el costo entre ciclos divididos')`
  a `core.recursos_de_auditoria_permanente` (`on conflict do nothing`).
- La auditoría `dividir` lleva la división como queda, con su política.

#### 3. Tablas nuevas

**`cultivos.ajustes_de_division`**: una fila por cada vez que un hecho tardío movió costo de una división.

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | `idPrimario()` |
| `empresa_id` | uuid | no | FK `core.empresas` `on delete cascade` |
| `localidad_id` | uuid | no | La de la división (alcance) |
| `division_id` | uuid | no | FK compuesta `(division_id, empresa_id, localidad_id)` → `divisiones_de_ciclo (id, empresa_id, localidad_id)`, `no action` |
| `fila_causante_id` | uuid | no | FK compuesta `(fila_causante_id, empresa_id, localidad_id)` → `costos_del_ciclo (id, empresa_id, localidad_id)`. Es siempre el **hecho de raíz** (nunca una fila de traslado), aunque el ajuste venga en cadena |
| `ajuste_anterior_id` | uuid | sí | FK compuesta `(ajuste_anterior_id, empresa_id, localidad_id)` → `ajustes_de_division (id, empresa_id, localidad_id)`. Con valor cuando el ajuste viene en cadena (el ciclo nuevo de otra división que a su vez se dividió) |
| `fecha` | date | no | Fecha contable del par de filas: la mayor entre la fecha de la fila que lo causa directamente (el hecho o el ajuste anterior) y la de la división |
| `fecha_del_hecho` | date | no | La del hecho de raíz. Check `ajustes_de_division_hecho_no_posterior`: `fecha_del_hecho <= fecha` |
| `tratamiento` | text | no | Check `in ('al_ciclo', 'a_variacion')` |
| `monto` | numeric(14,2) | no | Check `<> 0`. Σ de sus renglones (lo exige la función). Positivo = más costo al ciclo nuevo |
| marcas y autoría | | | `...marcasDeTiempo`, `...autoria` |

- Único `ajustes_de_division_hecho_unico (division_id, fila_causante_id)`: un hecho ajusta una división una sola vez.
- Único `ajustes_de_division_id_empresa_localidad_unico (id, empresa_id, localidad_id)`, destino de las llaves.
- Índices: `ajustes_de_division_causante_idx (fila_causante_id)` y `ajustes_de_division_anterior_idx (ajuste_anterior_id)
  where ajuste_anterior_id is not null`. `division_id` ya lo cubre el único.
- Sin estado ni anulación. Un ajuste no se anula: si el hecho se anula, la reversa es otro hecho y da otro ajuste. Si se
  anula la división, el auxiliar agrega las filas contrarias (§6) y el ajuste queda como historia de una división anulada.

**`cultivos.renglones_de_ajuste_de_division`**: lo que el ajuste movió de cada rubro.

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | `idPrimario()`; es el `origen_id` de las filas del auxiliar |
| `empresa_id` | uuid | no | FK `core.empresas` cascade |
| `ajuste_id` | uuid | no | FK compuesta `(ajuste_id, empresa_id, localidad_id)` → `ajustes_de_division`, `on delete cascade` (como `renglones_de_division`, S-5) |
| `localidad_id` | uuid | no | La del ajuste |
| `rubro_id` | uuid | no | FK compuesta `(rubro_id, empresa_id)` → `rubros`; índice `renglones_de_ajuste_de_division_rubro_idx` |
| `monto` | numeric(14,2) | no | Check `<> 0`, con signo |
| marcas y autoría | | | |

- Único `(ajuste_id, rubro_id)`.

**RLS** de las dos: `politicaPorEmpresa()` y `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`, como
`divisiones_de_ciclo`.

**Privilegios** (`restricciones-de-cultivos.ts`): las dos con `{ sin: ['insert', 'update', 'delete'] }`, porque solo las
escribe la función `security definer` (§4). Es el criterio de S-1: el recálculo corre con la RLS de quien registró la
compra, y así nadie puede escribir un ajuste a mano. `costos_del_ciclo` sigue sin `update` ni `delete`.
`divisiones_de_ciclo` sigue con `actualizarSolo: COLUMNAS_DE_ANULACION`, así que la política no se puede cambiar.

**Filas del auxiliar de un ajuste**: por cada renglón, `origen = 'traslado_entre_ciclos'`, `origen_id` = el renglón,
`es_reversa = false`, `parcela_id` nulo, `fecha` y `fecha_del_hecho` del ajuste:
- en el **origen**: `−monto`;
- en el **nuevo**: `+monto`, solo si el tratamiento es `al_ciclo`. Con `a_variacion` no hay fila en el nuevo (§7).

El único `(origen, origen_id, ciclo_id, es_reversa)` del auxiliar ya admite los dos lados. Lo que separa un traslado de
la división de uno de ajuste es la tabla donde está su `origen_id`: `renglones_de_division` o
`renglones_de_ajuste_de_division`.

#### 4. El cálculo: funciones de la `0026`

Todo el reparto vive en **una sola implementación en SQL**, porque el recálculo ya corre dentro de una función
`security definer` y no puede pasar por el servidor con la RLS del operador (§5.17, S-1). Hacerlo dos veces, una en
TypeScript y otra en SQL, dejaría dos reglas de redondeo que podrían separarse. Las funciones corren como el dueño, con
`search_path = ''`, y la empresa sale de `app.empresa_id`, nunca de un parámetro.

**`cultivos.repartir_costo_tardio(fila uuid) returns void`**: `revoke all from public`, `grant execute to arrancar_app`.
1. Lee la fila del auxiliar (`id = fila`, `empresa_id` = la de la transacción). Sale sin hacer nada si no existe, si su
   origen no está entre los cargos (`ORIGENES_DE_CARGO`), si es `traslado_entre_ciclos` o si no tiene rubro.
2. `select … from cultivos.ciclos where id = <ciclo de la fila> for share`. Este candado cierra la carrera con
   `DividirCiclo`, que bloquea el origen `for update`:
   - si la división se confirma primero, esta transacción espera y después la ve;
   - si la fila se confirma primero, la división espera y su foto ya la incluye.
3. Llama a `cultivos.repartir_en_divisiones(ciclo, fecha_del_hecho, fecha_de_la_fila, fila, null)`.

**`cultivos.repartir_en_divisiones(ciclo uuid, hecho date, fecha_causante date, raiz uuid, anterior uuid) returns void`**
(interna, sin `grant`; el dueño la llama desde la otra función):
- Recorre las divisiones con `ciclo_de_origen_id = ciclo`, `estado = 'vigente'`, `politica_de_costo_tardio = 'repartir'` y
  `fecha >= hecho`, en orden `fecha, creado_en, id`, `for update` (así las divisiones repetidas se aplican en orden
  cronológico y dos hechos tardíos simultáneos no ajustan la misma división a la vez).
- Por cada división `D`:
  1. **Tratamiento**: si el ciclo nuevo está `planificado` o `en_curso`, `al_ciclo`. Si no:
     - el hecho es un `recalculo_de_insumos` (el origen de la fila `raiz`): `a_variacion`;
     - si no, se lanza una excepción. Es una red de seguridad: el servidor ya rechazó la operación antes (§5).
  2. **Base por rubro**: suma de `monto` del auxiliar con `ciclo_id = ciclo`, origen en los cargos, `rubro_id` no nulo y
     `fecha_del_hecho <= D.fecha`, sin las filas de traslado cuyo `origen_id` sea un renglón de `D` o de un ajuste de `D`.
     Sí entran los traslados de otras divisiones: los de una división anterior del mismo origen y los que recibió el
     ciclo cuando él mismo nació de una división.
  3. **Objetivo por rubro**: la regla exacta de `trasladarCostos` (`dominio/traslado-de-costos.ts`), escrita en SQL con
     enteros:
     - rubros en orden de `rubro_id`; solo cuentan los que tienen base mayor que 0, y los demás tienen objetivo 0;
     - `acumulado += base` (en centavos);
     - `hasta = div(2 × acumulado × t + o, 2 × o)`, con `t` y `o` las áreas en centésimas
       (`area_trasladada_m_2 × 100` y `area_del_origen_m_2 × 100`);
     - `objetivo = hasta − hasta_del_rubro_anterior`.

     Así, después de cada ajuste, lo trasladado por la división es exactamente lo que daría `DividirCiclo` hecho hoy con
     todos los costos del período compartido. Esa es la invariante que se prueba.
  4. **Ya trasladado por rubro**: Σ `renglones_de_division.monto` de `D` + Σ `renglones_de_ajuste_de_division.monto` de los
     ajustes de `D`. Se lee de las tablas de la división y no del auxiliar del nuevo, para que lo que fue `a_variacion`
     también cuente.
  5. **Diferencia** = objetivo − ya trasladado, en la unión de los rubros de la base y de lo trasladado. Si todas son 0, no
     se escribe nada. Si no:
     - se inserta el ajuste (`fila_causante_id = raiz`, `ajuste_anterior_id = anterior`,
       `fecha = greatest(fecha_causante, D.fecha)`, `fecha_del_hecho = hecho`);
     - se inserta un renglón por cada rubro con diferencia;
     - se insertan las filas del auxiliar de §3.
  6. **Cadena**: si fue `al_ciclo`, se llama otra vez con
     `(D.ciclo_nuevo_id, hecho, fecha del ajuste, raiz, id del ajuste)`. Las divisiones del ciclo nuevo tienen fecha mayor
     o igual que la de `D`, así que todas cumplen `fecha >= hecho`. Con `a_variacion` no se sigue la cadena: el ciclo
     nuevo cerrado no recibe nada.
- Un ajuste puede mover un centavo en un rubro que el hecho no tocó, porque el redondeo es acumulado. Es lo que pide
  «con la regla de redondeo de `traslado-de-costos.ts`» y «así no se acumulan centavos». La otra lectura, redondear cada
  rubro por separado, deja la diferencia de redondeo del traslado original sin corregir. Pregunta CU-6e-P5.
- Con `al_origen` no se escribe nada: el costo se queda en el origen.

**`cultivos.registrar_recalculo_de_insumo`** (`create or replace`, con la misma firma y el mismo retorno, así que el grant
no cambia):
- el `insert` en `costos_del_ciclo` lleva `fecha_del_hecho = la_aplicacion.fecha` y `returning id`;
- después del `insert` llama a `perform cultivos.repartir_costo_tardio(<id>)`.

La función ya bloquea el ciclo `for update`, que cubre el `for share`. Si el ciclo de origen está cerrado (`a_variacion`),
no hay fila en el auxiliar del origen y la diferencia completa va a variación; **decidido (CU-6e-P3 = b):** el ciclo nuevo abierto recibe su parte con un ajuste `desde_variacion` (ver «CU-6e hecho»).

**`cultivos.ajustes_a_variacion_del_recalculo(movimiento uuid, evento uuid)`**: devuelve
`table (ajuste_id, division_id, ciclo_de_origen_id, ciclo_nuevo_id, localidad_id, fecha, monto)`, con `grant` a
`arrancar_app`.
- Son los ajustes `a_variacion` cuya `fila_causante_id` es la fila del auxiliar del recálculo `(movimiento, evento)`, que
  es único en `recalculos_de_insumos`.
- Solo la usa `AtenderRecalculoDeInsumos` para publicar el evento. Los montos no salen a ninguna respuesta http, como
  `insumos_recalculados`.

**`cultivos.rubro_en_uso`** (`create or replace` desde la versión de la `0021`): suma
`renglones_de_ajuste_de_division`. Hoy ya lo cubre el auxiliar, pero se suma para no depender de eso.

**Llamada desde el servidor**: `AuxiliarDeCostosDrizzle.agregar` hace, en este orden:
1. calcula `fechaDelHecho` (§1);
2. `guardas.comprobar(fila)` (§5);
3. inserta con `returning id`;
4. si el origen es un cargo distinto de `traslado_entre_ciclos`, ejecuta `select cultivos.repartir_costo_tardio(id)`.

Ningún caso de uso cambia: labores, aplicaciones, asignaciones, repartos, depreciación, renta en especie y sus anulaciones
pasan todos por `agregar`.

**Orden de los candados** (para que no haya bloqueos mutuos): ciclo de origen → divisiones de ese origen → ciclo nuevo.
`DividirCiclo` ya lo cumple. **`AnularDivision` cambia**:
1. lee la división sin bloquear para saber su origen;
2. bloquea el origen;
3. bloquea la división y vuelve a comprobar que siga `vigente`;
4. bloquea el ciclo nuevo.

Hoy bloquea la división primero y después los dos ciclos por orden de id, y eso choca con la función, que bloquea el ciclo
antes que la división.

#### 5. Guardas en el servidor (`GuardasDeDivision`)

- **`exigirRubroSinNegativo`: solo con `al_origen`** (bajo de la revisión de CU-6d).
  - Se revisa solo si el ciclo es origen de una división `vigente` con `politica_de_costo_tardio = 'al_origen'` y
    `fecha >= fechaDelHecho` de la fila.
  - Hoy `esOrigenDeDivision` mira cualquier división vigente, sin política ni fecha.
  - Con `repartir` no se revisa: el ajuste devuelve al origen su parte y el rubro queda en
    `base − redondeo(p × base) >= 0`.
  - Con esto, el origen deja de quedar trabado hasta CU-6e.
- **`exigirCiclosNuevosAbiertos`** (nueva; solo filas que no son recálculo, que nunca pasan por aquí):
  - Recorre con un `with recursive` las divisiones `vigente` y `repartir` del ciclo con `fecha >= fechaDelHecho`, y en
    cadena las de sus ciclos nuevos con la misma condición.
  - Si algún ciclo nuevo no está `planificado` ni `en_curso`, rechaza con `CicloDeLaDivisionCerrado`
    (`ReglaDeNegocioInfringida`, código `ciclo_de_la_division_cerrado`): «El ciclo {nombre}, que salió de este, ya está
    cerrado. Reábralo o registre la corrección con fecha posterior a la división».
  - Con `al_origen` no aplica, porque el ciclo nuevo no recibe nada.
- `exigirDespuesDeLaDivision` (ciclo nuevo) no cambia.

#### 6. Anular una división con ajustes

- **Filas contrarias**: `AnularDivision` agrega la reversa (`es_reversa = true`, mismo `origen_id` y ciclo) de **todas** las
  filas de traslado de la división, las de sus renglones y las de los renglones de sus ajustes.
  - `trasladarEnElAuxiliar` suma los renglones de ajuste a `DivisionDeCiclo` (o los lee el repositorio al bloquear).
  - `tieneMovimientosPropios` cuenta las filas de los ajustes de la división como de la división, no como ajenas.
- **Errores nuevos** (`ReglaDeNegocioInfringida`):
  - `division_con_divisiones_posteriores`: el origen tiene otra división `vigente` creada después. Se deshacen en orden
    inverso, porque la proporción de la posterior se calculó con el área que dejó esta. Pregunta CU-6e-P4.
  - `division_con_ajustes_a_variacion`: si la división tiene ajustes `a_variacion`, devolver su fila del origen
    duplicaría lo que ya fue a variación. Hoy no puede pasar, porque anular exige el ciclo nuevo abierto y no existe
    `ReabrirCiclo`. Se deja la regla para cuando exista.

#### 7. Ciclo nuevo cerrado y evento para Contabilidad

- **Recálculo**:
  - El origen sube por todo el recálculo (`insumos_recalculados`, `al_ciclo`).
  - La parte del ciclo nuevo cerrado sale del origen con la fila `−monto` y va a `variacion_de_produccion_agricola`.
  - `AtenderRecalculoDeInsumos`, después de `registrar`, lee `ajustes_a_variacion_del_recalculo` y publica
    **`cultivos.ajuste_de_division_a_variacion`** con `empresaId`, `ajusteId`, `divisionId`, `cicloId` (el origen),
    `cicloNuevoId`, `localidadId`, `fecha`, `montoCentavos` y `tipoDeInventario` (el del insumo, como en la corrección 18).
  - Partida para CU-CT: Debe `variacion_de_produccion_agricola`, Haber `cultivos_en_proceso`. La valida `contador-guatemala`.
- **Ajustes `al_ciclo`**: no hay evento ni partida, porque las dos cuentas son `cultivos_en_proceso`, igual que en la
  división.
- **Operación manual**: se rechaza (§5).

#### 8. Hoja de costo (la leyenda)

`GET /cultivos/ciclos/:id/costos` suma a cada fila `traslado_entre_ciclos` un objeto `traslado`. Se lee con `left join` a
`renglones_de_division`, `renglones_de_ajuste_de_division`, `ajustes_de_division`, `divisiones_de_ciclo`, el otro ciclo y la
fila causante, todo dentro de la RLS del operador: el otro ciclo es de la misma localidad.

```
traslado: {
  divisionId,
  tipo: 'division' | 'ajuste',
  otroCicloId, otroCicloNombre,
  causa: { origen, fechaDelHecho } | null,
}
```

`causa` solo va en los ajustes. La pantalla arma la leyenda:
- traslado: «Traslado al ciclo X» o «Traslado desde el ciclo X» (§22.3);
- ajuste: «Ajuste de la división con el ciclo X por {labor | aplicación | asignación | reparto | depreciación | renta en
  especie | recálculo de insumos} del {fecha}»;
- reversas: «Anulación de …».

`GET /cultivos/divisiones/:id` suma `politicaDeCostoTardio` y la lista de ajustes: fecha, hecho, tratamiento, monto y
renglones. Todo exige `costos.ver`, como hoy.

#### 9. Fecha de la división y repartos de la bolsa (decisión 4)

**No hace falta una regla nueva.** El reparto de un mes deja en el origen una fila con fecha del último día del mes, así
que la regla actual «la fecha no es anterior a la última fila del auxiliar del origen» ya impide dividir dentro de un mes
repartido o antes de él. El reparto de cierre (`deCierre`) no tiene líneas ni filas en los ciclos: manda todo a gasto, y la
división no lo cambia. Un reparto anulado después da una reversa con `fecha_del_hecho` = la del reparto, y se reparte como
cualquier hecho.

#### 10. Migraciones y datos existentes

- **`0024_cu6e_ajustes_de_division`** (generada con `bd:generar`):
  - columna `fecha_del_hecho`, índice y único de `costos_del_ciclo`;
  - `politica_de_costo_tardio` en `divisiones_de_ciclo`;
  - las dos tablas nuevas con sus llaves, checks, índices y políticas.
- **Ajuste de la `0024` antes de aplicarla** (se puede, porque todavía no corre en ningún lado). drizzle-kit escribe
  `add column … not null`, y eso falla si hay filas. El SQL queda así:
  1. `add column "fecha_del_hecho" date` (con nulos);
  2. `update … set fecha_del_hecho = fecha where not es_reversa and origen <> 'recalculo_de_insumos'`;
  3. `update` de los `recalculo_de_insumos` con `aplicaciones.fecha` (por `recalculos_de_insumos.aplicacion_id`, con `origen_id
     = recalculos_de_insumos.id`);
  4. `update` de las reversas con la `fecha_del_hecho` de su original;
  5. `alter column … set not null`;
  6. el check.

  La migración corre como dueño, así que la RLS no la limita. Es la única vez que se tocan filas del auxiliar. Si alguna
  fila rompe el check, la migración falla a propósito: no se tapa con `least`. Hoy la base de desarrollo no tiene filas en
  `costos_del_ciclo` ni en `divisiones_de_ciclo`, y no hay clientes.
- **Divisiones existentes**: quedan con `'repartir'` (el `default`). No se reprocesa nada al migrar. El primer hecho tardío
  de cada una la pone al día, porque el cálculo es completo, y es la decisión del representante (reparto como predeterminado).
- **`0025_cu6e_configuracion`** (custom): la nueva `registrar_recalculo_de_insumo`, que escribe `fecha_del_hecho` pero
  todavía no reparte, y `cultivos.configuracion` en la auditoría permanente. Va en el mismo paso que la `0024`, porque sin
  ella el recálculo fallaría por el `not null`.
- **`0026_cu6e_reparto_del_costo_tardio`** (custom): `repartir_costo_tardio`, `repartir_en_divisiones`,
  `ajustes_a_variacion_del_recalculo`, `rubro_en_uso` y la `registrar_recalculo_de_insumo` que ya llama al reparto.
- `restricciones-de-cultivos.ts`: las dos tablas nuevas. `privilegios-de-cultivos.prueba.ts`:
  - que `arrancar_app` no puede `insert`, `update` ni `delete` en ellas;
  - que puede ejecutar `repartir_costo_tardio` y `ajustes_a_variacion_del_recalculo`;
  - que **no** puede ejecutar `repartir_en_divisiones`.

Sin permisos nuevos (ajustar es consecuencia del movimiento que ya tiene su permiso) ni Excel (es Operación). Los ajustes no
se auditan aparte, porque no eliminan, inactivan ni anulan nada. Su rastro es la tabla, que no se borra, y la auditoría del
movimiento que los causa.

#### 11. Pruebas que pide el paso

1. Labor con fecha anterior a la división, registrada después: hay un par de filas y lo trasladado es igual a
   `trasladarCostos` de la base completa.
2. Anular una labor o aplicación anterior a la división:
   - con `repartir`, el ajuste es negativo y ya no sale `rubro_del_origen_negativo`;
   - con `al_origen`, no hay ajuste y sí sale ese error.
3. Recálculo por una compra con fecha anterior, hecho por un usuario que no ve la localidad del ciclo: el ajuste se hace
   por la función.
4. Ciclo nuevo cerrado:
   - un recálculo da un ajuste `a_variacion`, la fila del origen y el evento;
   - una labor manual se rechaza con `ciclo_de_la_division_cerrado`.
5. Cadena X → Y → Z y dos divisiones del mismo origen: se aplican en orden y se cumple la invariante en cada una.
6. Redondeo con tres rubros, donde un ajuste mueve un centavo en otro rubro.
7. Concurrencia, en los dos órdenes: una labor anterior a la división registrada a la vez que `DividirCiclo`. También una
   asignación (bajo de CU-6d).
8. Configuración:
   - cambiarla pide motivo y deja la auditoría;
   - una división hecha antes del cambio conserva su política.
9. `AnularDivision`:
   - con ajustes, devuelve todo;
   - con una división posterior del origen, se rechaza;
   - después de `al_origen`, todo vuelve al origen.
10. `fecha_del_hecho` de una reversa y de un recálculo; el check `fecha_del_hecho <= fecha`.

#### 12. Pasos (un commit cada uno)

1. **CU-6e-1**:
   - migraciones `0024` y `0025`;
   - tablas en Drizzle y restricciones;
   - `fechaDelHecho` en el puerto y en `AuxiliarDeCostosDrizzle`;
   - configuración declarada;
   - `DividirCiclo` guarda la política;
   - DTO de división con la política;
   - pruebas de privilegios y de `fecha_del_hecho`.
2. **CU-6e-2**:
   - migración `0026`;
   - llamada a `repartir_costo_tardio` desde `agregar`;
   - las guardas de §5;
   - el orden de candados y los cambios de `AnularDivision` de §6;
   - pruebas 1, 2, 5, 6, 7 y 9.
3. **CU-6e-3**: el evento `ajuste_de_division_a_variacion` en `AtenderRecalculoDeInsumos`; pruebas 3 y 4.
4. **CU-6e-4**: `traslado` en `GET /ciclos/:id/costos` y los ajustes en `GET /divisiones/:id`; la prueba 8 y la de la leyenda.
   La pantalla la hace el paso de cliente (CU-6dc o la hoja de costo).

#### 13. Preguntas (van al representante del usuario; P3 y P6, antes al contador)

- **CU-6e-P1**: los niveles de la configuración. **Decidida: (a), `['empresa', 'instalacion']`** (respuesta del representante del
  2026-12-14, abajo en «CU-6e hecho»; corrige la anterior de «cuenta y empresa»).
  - Opciones: (a) `empresa` e `instalacion`; (b) `cuenta` y `empresa`.
- **CU-6e-P2**: cuándo se fija la política. **Decidida: (A), por división, al dividir.**
  - Opciones: (A) por división, al dividir; (B) por hecho, con marcas y herencia.
- **CU-6e-P3**: origen ya cerrado y ciclo nuevo abierto cuando llega un recálculo. **Decidida: (b), el ciclo nuevo abierto
  recibe su parte** (`desde_variacion`).
  - Opciones: (a) todo a variación y el ciclo nuevo sin su parte; (b) el ciclo nuevo recibe su parte proporcional y el
    origen deja todo en variación.
- **CU-6e-P4**: deshacer divisiones en orden inverso (`division_con_divisiones_posteriores`). **Decidida: sí.**
- **CU-6e-P5**: el redondeo del ajuste. **Decidida: (a), acumulado**, como `trasladarCostos`.
  - Opciones: (a) acumulado (puede mover un centavo de otro rubro); (b) por rubro.
- **CU-6e-P6** (contador): la partida del evento `ajuste_de_division_a_variacion` (§7). **Decidida: la partida es correcta**,
  con cinco ajustes al evento.

### CU-6e hecho (2026-12-14, servidor)

**Respuesta del representante del usuario (2026-12-14), CU-6e-P1 a P6.** Esta respuesta resume el dictamen de `contador-guatemala` y lo acepta. El dueño puede revisarla y cambiarla.

Resumen del dictamen del contador:
- **P3:** mandar todo a variación cuando el origen está cerrado y el ciclo nuevo está abierto es incorrecto. Lo que decide a qué ciclo va un costo es el período del hecho, y la variación de §3.6.5 existe solo para el ciclo que ya no puede absorberlo (NIIF para las PYMES 13.8). Además, a dos hechos iguales se les aplica la misma regla (10.7).
- **P6:** la partida es correcta, pero al evento le faltan los datos del ciclo nuevo y hay que precisar el Haber.
- **P1, P2, P4 y P5:** dio su opinión, que se recoge abajo.

- **CU-6e-P3. Decidida: (b), el ciclo nuevo abierto recibe su parte.**
  - Aplica cuando la política de la división es `repartir`, el origen está cerrado, el ciclo nuevo está abierto y la fecha del hecho es igual o anterior a la de la división.
  - En el origen se deja `insumos_recalculados` con `a_variacion` por la diferencia completa, como hoy.
  - En el ciclo nuevo va un ajuste con el tratamiento nuevo `desde_variacion`: una sola fila `+monto` en su auxiliar.
    - Partida: Debe `cultivos_en_proceso` (o `plantaciones_en_formacion`, según la clase del ciclo nuevo), Haber `variacion_de_produccion_agricola`.
    - Monto: redondeo de (diferencia × área trasladada / área del origen), en el rubro del insumo.
  - Si el ciclo nuevo a su vez se dividió, se sigue la cadena con las mismas reglas.
  - Evento nuevo `cultivos.ajuste_de_division_desde_variacion` (o el mismo evento con un campo `sentido`; lo elige `arquitecto-de-datos`).
  - Con `al_origen`, o con los dos ciclos cerrados, todo va a variación, como hoy.
  - **No hay variable nueva.** Lo configurable es la política que ya tiene cada división, y `repartir` es el valor predeterminado. Separar las dos cosas permitiría reglas distintas para hechos iguales.
  - CU-7 y CU-CT no se unen sin este cambio.
  - Por qué: el dueño acepta la recomendación argumentada del especialista. Esto sigue la decisión 1 de §22.3 (el costo va al ciclo según la fecha del hecho) y no deja el costo del ciclo nuevo (por ejemplo, el silo) más bajo de lo real. El efecto fiscal es solo de momento (art. 21 del Decreto 10-2012).
- **CU-6e-P6. Decidida: la partida es correcta** (Debe `variacion_de_produccion_agricola`, Haber en proceso del ciclo que cede). La advertencia del contrato se quita y Contabilidad puede escuchar el evento cuando estén estos cinco ajustes:
  1. El Haber depende de la clase del ciclo que cede: `cultivos_en_proceso` o `plantaciones_en_formacion`, como en la tabla de §9.3.
  2. El evento lleva `cultivoNuevoId`, `claseDeCicloNuevo` y el destino del ciclo nuevo si existe. La variación se analiza con el cultivo del ciclo nuevo.
  3. `cicloId` es el origen de esa división, no la raíz de la cadena. En X → Y → Z, el ciclo que cede es Y; lo confirma una prueba de la cadena.
  4. El signo va documentado en el contrato: si `montoCentavos > 0`, Debe variación y Haber en proceso; si es menor que cero, la partida al revés.
  5. `tipoDeInventario` solo informa: CU-CT no lo usa para abonar inventario, porque eso ya lo hizo `insumos_recalculados`.

  Además:
  - La fecha de la partida es la del recálculo. Si el período contable está cerrado, se aplica la misma regla que a `insumos_recalculados`.
  - Queda pendiente: cuando exista `ReabrirCiclo`, anular una aplicación que tuvo ajustes a variación se resuelve con la partida contraria, para que no quede variación huérfana. Hoy la guarda `ciclo_de_la_division_cerrado` impide llegar a ese caso.
- **CU-6e-P1. Decidida: (a), niveles `['empresa', 'instalacion']`**, que es lo que ya tiene el código.
  - Corrige la respuesta del representante del 2026-12-14 («cuenta y empresa»). Esa respuesta era del representante, no del dueño, así que el representante puede corregirla.
  - Por qué: una política contable es de cada empresa, que es un contribuyente con libros propios (Código de Comercio, arts. 368 y 372; NIIF para las PYMES 10.2 a 10.13). Un nivel cuenta cambiaría de una vez la política de varias empresas. Además, todas las variables nuevas de `docs/PLAN.md` van en empresa e instalación, y la instalación solo da el valor por omisión.
- **CU-6e-P2. Decidida: (A), la política se fija en cada división** (`politica_de_costo_tardio`).
  - Por qué: una misma división se mide con un solo criterio (10.7). Con (B), un hecho registrado con `al_origen` y anulado con `repartir` le quitaría al ciclo nuevo algo que nunca recibió. Además coincide con «rige solo hacia adelante» de la decisión 2 de §22.3.
- **CU-6e-P3 en cadena (2026-12-15, `0029`).** Con un ciclo cerrado en medio de la cadena, su parte se sigue hacia sus divisiones sin ajuste propio (no tiene auxiliar que cambiar) y el primer ciclo abierto la recibe con `desde_variacion`, con el evento del ciclo que cede (el cerrado) al que recibe. Cubre X abierto, Y cerrado, Z abierto, y X y Y cerrados, Z abierto: la misma regla para dos hechos iguales, aplicada a cada división de la cadena. La parte de cada rubro se redondea por separado.
- **CU-6e-P5, leyenda (2026-12-15).** `esDeRedondeo` se calcula por renglón: es `true` cuando el rubro del renglón no es el del hecho que causó el ajuste (el de la fila causante o el de la aplicación del recálculo).
- **CU-6e-P4. Decidida: sí, las divisiones se deshacen en orden inverso** (`division_con_divisiones_posteriores`; es fijo porque protege la integridad de los montos).
  - Por qué: la proporción de la división posterior se calculó con el área que dejó la anterior. Deshacerlas en otro orden deja montos sin sustento.
- **CU-6e-P5. Decidida: (a), redondeo acumulado**, como `trasladarCostos`.
  - Por qué: se cumple la invariante (lo trasladado en total es igual a dividir hoy con todos los costos), y un centavo entre rubros no es importante (NIIF para las PYMES 2.6).
  - Ajuste de presentación: la hoja de costo muestra ese renglón como «Ajuste de redondeo de la división con el ciclo X», para que el contador no lo tome por un error.
  - Se acepta que un ajuste sume cero.

**Cómo quedó en el código (corrección de la revisión de Opus):** migración de Cultivos `0028_cu6e_desde_variacion` (con la regla de los ajustes
`desde_variacion`; `ajustes_de_division.fila_causante_id` puede ser nulo cuando lo causa un recálculo con el origen cerrado,
y `recalculo_id` dice cuál: uno u otro, nunca los dos); `repartir_recalculo_con_origen_cerrado` reparte lo que le queda al
origen por el área de cada división (`repartir`, fecha de la división igual o posterior al hecho, ciclo nuevo abierto) y, si el
ciclo nuevo a su vez se dividió, sigue la cadena con `repartir_en_divisiones`. Se eligió **un evento aparte**,
`cultivos.ajuste_de_division_desde_variacion` (en vez de un campo `sentido`): la partida es la inversa y Contabilidad la escucha
sin ramificar. Los dos eventos llevan `cicloId`, `cultivoId` y `claseDeCiclo` del ciclo que cede y `cicloNuevoId`,
`cultivoNuevoId`, `claseDeCicloNuevo` y `destinoNuevoId` del que recibe; el contrato (`cultivos.contratos.ts`) documenta el signo
y ya no lleva la advertencia. La API de la hoja de costo suma `traslado.esDeRedondeo` (el ajuste suma cero) para la leyenda
«Ajuste de redondeo de la división con el ciclo X». Anular una división con ajustes `a_variacion` o `desde_variacion` sigue
bloqueado (`division_con_ajustes_a_variacion`). Pruebas: `cultivos-divisiones-desde-variacion` (origen cerrado con nuevo abierto,
los dos cerrados, `al_origen`, anulación bloqueada y la cadena X → Y → Z con `cicloId` = Y en la segunda división) y
`atender-recalculo-de-insumos` (los dos eventos y el que cede en cadena).

Se programó el diseño de datos de «CU-6e: diseño de datos (2026-12-14)» en cuatro commits (CU-6e-1 a CU-6e-4). Migraciones de
Cultivos `0024_cu6e_ajustes_de_division`, `0025_cu6e_configuracion` y `0026_cu6e_reparto_del_costo_tardio` (la numeración real; la
tabla de §16 no citaba número).

- **`fecha_del_hecho`** en `costos_del_ciclo` (not null, check `<= fecha`, índice `(ciclo_id, rubro_id, fecha_del_hecho)`, único
  `(id, empresa_id, localidad_id)`). La llena `AuxiliarDeCostosDrizzle.agregar` (fila normal: su fecha; reversa: la de su original) y
  `registrar_recalculo_de_insumo` (la de la aplicación, con `least` contra la fecha del recálculo para no romper el check si la
  aplicación estuviera fechada a futuro). La `0024` rellena las filas existentes antes de poner el `not null`.
- **Política por división** (CU-6e-P2 = A): `divisiones_de_ciclo.politica_de_costo_tardio` (`repartir` por omisión; no está entre
  las columnas actualizables). `DividirCiclo` la lee de `cultivos.divisiones.costo_anterior_a_la_division` (niveles empresa e
  instalación, CU-6e-P1 = a; `auditada`; la `0025` suma `cultivos.configuracion` a la auditoría permanente) y la guarda.
  Las divisiones que ya existían quedan en `repartir`.
- **Tablas** `ajustes_de_division` y `renglones_de_ajuste_de_division` (RLS por empresa y localidad; sin `insert`, `update` ni
  `delete` para `arrancar_app`: solo las escribe la función). **Cambio al diseño:** `ajustes_de_division.monto` no lleva el check
  `<> 0`, porque con el redondeo acumulado los renglones de un ajuste pueden sumar cero (un centavo que pasa de un rubro a otro);
  los renglones sí lo llevan.
- **Reparto en SQL** (`0026`): `repartir_costo_tardio(fila)` (con `grant` a `arrancar_app`; bloquea el ciclo `for share`),
  `repartir_en_divisiones` y `diferencias_de_la_division` (internas, sin `grant`; la segunda es la regla de `traslado-de-costos.ts`
  con enteros y `numeric`), `ajustes_a_variacion_del_recalculo` y `rubro_en_uso` (suma los renglones de ajuste).
  `registrar_recalculo_de_insumo` llama al reparto. `AuxiliarDeCostosDrizzle.agregar` llama a `repartir_costo_tardio` con cada cargo
  que no sea traslado. El ajuste en cadena sigue al ciclo nuevo mientras sea `al_ciclo`.
- **Guardas** (`GuardasDeDivision`): `exigirRubroSinNegativo` solo con una división vigente `al_origen` del origen con fecha
  `>= fecha_del_hecho` (bajo de CU-6d resuelto: con `repartir` el origen ya no queda trabado); `exigirCiclosNuevosAbiertos`
  (`with recursive` sobre las divisiones `repartir`) rechaza con `ciclo_de_la_division_cerrado` una operación manual que llegaría a
  un ciclo nuevo cerrado. El recálculo no pasa por ahí: su parte va a variación.
- **`AnularDivision`**: orden de candados origen → división → ciclo nuevo; devuelve también los renglones de ajuste (los
  `al_ciclo` en los dos ciclos); `division_con_divisiones_posteriores` (CU-6e-P4 = sí) y `division_con_ajustes_a_variacion`
  (hoy inalcanzable porque anular exige el ciclo nuevo abierto y no hay `ReabrirCiclo`). `tieneMovimientosPropios` cuenta las filas de
  los ajustes como de la división.
- **Evento** `cultivos.ajuste_de_division_a_variacion` (`AtenderRecalculoDeInsumos`, `cicloId` = origen, con `cicloNuevoId`,
  `tipoDeInventario` y `montoCentavos` con signo). Partida validada por el contador (CU-6e-P6): Debe `variacion_de_produccion_agricola`, Haber en proceso
  del ciclo que cede (`cultivos_en_proceso` o `plantaciones_en_formacion`); el evento también lleva los datos del ciclo nuevo.
- **Lectura**: `GET /cultivos/ciclos/:id/costos` suma a cada fila `traslado_entre_ciclos` el objeto `traslado` (`divisionId`, `tipo`
  `division` | `ajuste`, `otroCicloId`, `otroCicloNombre`, `causa`) y a toda fila `fechaDelHecho`; `GET /cultivos/divisiones[/:id]`
  suma `politicaDeCostoTardio` y `ajustes` (fecha, hecho, causa, tratamiento, monto y renglones). La leyenda la arma la pantalla.
- **Decisiones**: P1 a P6 ya tienen respuesta (arriba). Dos divisiones del mismo origen con la misma fecha se
  ordenan por `creado_en` e `id`; en ese empate la base de la primera puede incluir el traslado de la segunda (caso límite sin
  prueba). El reparto de la bolsa no cambió (§9 del diseño).
- Pruebas: dominio (política por omisión), `atender-recalculo-de-insumos` (evento a variación), privilegios de las tablas y funciones,
  `cultivos-divisiones-politica`, `cultivos-divisiones-costo-tardio` (reparto de un costo anterior, anulación con `repartir` y
  `al_origen`, cadena X → Y → Z, dos divisiones del mismo origen, redondeo con dos rubros contra `trasladarCostos`, ciclo nuevo
  cerrado, un costo anterior a la vez que dividir, anular con ajustes y con divisiones posteriores) y `cultivos-divisiones-recalculo`
  (recálculo por una compra de quien no ve la localidad, y con el ciclo nuevo cerrado).

**Pendiente de CU-6e**
- **Corrección de la base (migración `0027_cu6e_base_de_la_division`)**: `diferencias_de_la_division` excluye de la base los traslados y
  ajustes de las divisiones posteriores del mismo origen (por `fecha, creado_en, id`), no solo los de la propia; sin eso, desde el
  segundo costo tardío el reparto de varias divisiones quedaba mal. Prueba con dos costos tardíos sobre dos divisiones.
- El consumo de los dos eventos en CU-CT (partida validada, ver arriba). Anular una aplicación que ya tuvo ajustes a variación
  no devuelve esa parte (hoy `insumos_aplicados` no la conoce); cuando exista `ReabrirCiclo`, se resuelve con la partida contraria
  para que no quede variación huérfana (hoy lo impide `ciclo_de_la_division_cerrado`).
- La pantalla de la leyenda («Traslado al ciclo X», «Ajuste de la división con el ciclo X por … del …») y la política en la ventana de
  dividir: van en CU-6dc o en la hoja de costo (el servidor ya entrega `traslado` y `politicaDeCostoTardio`).
- Concurrencia: las pruebas no pueden forzar el entrelazado de dos transacciones por la API; el orden de candados (`for share` del
  reparto contra `for update` de `DividirCiclo`) se probó solo de punta a punta.
- La regla de que la fecha de la división no sea anterior a un reparto de cierre del mes siguiente sigue en `arquitecto-de-datos`.
- La pantalla de la hoja de costo debe mostrar `traslado.esDeRedondeo` como «Ajuste de redondeo de la división con el ciclo X» (CU-6dc o la hoja de costo).
### CU-5dc hecho (2026-12-14, cliente)

- Pantalla **Renta en especie** (`/cultivos/renta-en-especie`, Operación; permiso `asignaciones.crear` más `asignaciones.ver`, `costos.ver` y `parcelas.contratos.ver`, que el servidor exige igual). Es una lista de tarjetas (aptas para el celular) de los contratos recibidos pagados en especie (`especie_cantidad` o `especie_porcentaje`), vigentes y también terminados (un terminado puede tener meses sin devengar; se muestra solo si los tiene). La **aparcería** no se lista: la parte del dueño no se devenga como costo y el servidor la rechaza. El filtro es solo para no mostrar lo que no sirve. Pide además `inventarios.articulos.ver` (ruta y menú), porque los artículos se eligen leyendo Inventarios.
- **Proponer los meses pendientes**: cada tarjeta ofrece como botones los meses sin renta vigente del contrato (hasta 4, los más antiguos primero, y «Otro mes (n más)»). Se propone **cada mes** del contrato sin renta vigente, porque la renta se devenga por mes; la periodicidad (mensual 1, bimestral 2, trimestral 3, semestral 6, anual 12) solo dice si se propone por meses y cuántos meses tiene el período. Los meses van desde el inicio del contrato hasta el mes en curso, o hasta el fin o la terminación si fue antes; en `por_cosecha`, `unica` o sin periodicidad no se propone nada y se elige el mes a mano. Es solo una sugerencia: el servidor valida cada devengo (`meses-de-renta.ts`, con pruebas).
- La ventana **Devengar la renta en especie** trae lo de la última renta vigente del contrato (ciclo o bolsa, rubro, artículo y valor de mercado) y, si es `especie_cantidad`, la cantidad del mes: la del período repartida en partes iguales entre sus meses (hasta cuatro decimales; el último mes del período absorbe el redondeo), para que un mes normal sea revisar y guardar. Con porcentaje de la cosecha la cantidad se escribe. Muestra un resumen antes de guardar (cuánto, a dónde, que queda como deuda con el dueño de la tierra y que no sale nada de la bodega) con el monto **estimado** en el cliente con enteros (cantidad × valor, mitad hacia arriba), solo para informar: el monto lo fija el servidor. Los ciclos que se ofrecen son los abiertos de la localidad del contrato sobre sus parcelas; la bolsa común es la de la localidad del contrato.
- Las rentas devengadas se ven en **Asignaciones** (origen «Renta en especie», con mes, cantidad y valor) y se anulan con la ruta de siempre; el texto de la anulación dice que el mes se puede devengar de nuevo. La pestaña **Costos** del ciclo muestra el aviso R-11 (`renta_en_especie_sin_devengar`) con un botón a la pantalla.
- Lee `/parcelas/contratos` (recibidos y vigentes) y `/inventarios/articulos` con servicios propios de Cultivos, como ya hacen los productos de cosecha.
- Migraciones: al unir CU-5d con CU-6 chocaban los números `0015` y `0016`; las de la renta pasaron a `0018` y `0019` (tras la `0017` de CU-6d), y su snapshot se regeneró.
- Decisiones del programador (sin consulta; **revisar con el contador-guatemala**): repartir en partes iguales por mes la cantidad de un período semestral o anual (elección contable, hoy no configurable); el valor de mercado se escribe cada vez (se recuerda el de la renta anterior); la fecha del costo y la regla de tope siguen siendo las del servidor.
- Pendientes: devengar varios meses de una vez (lote) con un mismo valor; mostrar en la tarjeta lo devengado contra lo pactado del período (tope) antes de guardar, para lo que el servidor tendría que ofrecer ese dato; la prueba de punta a punta en el navegador de una parcela arrendada pagada en quintales (CU-QA); filtro por localidad en la lista.

### CU-5dc corregido (2026-12-14, servidor y cliente)

> Ajuste posterior: el artículo se compara con la renta vigente más reciente del contrato (servidor y cliente igual), no con todas; tras confirmar un cambio, los meses siguientes con el artículo nuevo no vuelven a pedir confirmación.

**Respuesta del representante del usuario (2026-12-14), CU-5dc / CU-5d: renta en especie, los cinco puntos que la revisión de Opus dejó como bajos**

Resumen del dictamen del contador-guatemala: el diseño es correcto, con ajustes. Lo de fondo es que la renta en porcentaje y la de «por cosecha» dependen de la cosecha y no del paso del tiempo (NIIF 16 §38(b); Sección 20 de la NIIF para PYMES). Tratarlas como mensuales permite contar dos veces el mismo costo (punto 4), y eso hay que corregirlo antes de que CU-7 use el costo acumulado. Ya estaba bien: devengar como costo del ciclo o de la bolsa, valuado a mercado, contra `renta_en_especie_por_pagar`; el tope por período de la periodicidad en `especie_cantidad`; repartir por igual entre los meses del período (lineal, NIIF para PYMES 20.15); devengar solo meses que ya empezaron; no devengar la aparcería. Lo fiscal no cambia: la deducción del arrendamiento depende de los documentos, y la entrega en especie se factura como venta (permuta).

Decisiones (valores predeterminados; todo lo configurable va con `definirConfiguracion` a nivel de empresa):

1. **Fecha contable**: el último día del mes, sin pasar de hoy, con la misma función del reparto (`fechaContableDelReparto`). Después se aplican los ajustes que ya existen (cierre del ciclo, primer día abierto). La columna `mes` sigue siendo el día 1, porque identifica el mes. Configurable: `cultivos.renta_en_especie.fecha_contable` = `ultimo_dia` (predeterminado) | `primer_dia`.
2. **Tope de `por_cosecha`**: por temporada. Lo devengado en los ciclos del contrato que se traslapan (de la siembra real o planeada al cierre o a la cosecha esperada) no pasa de `cantidadPorPeriodo`. El destino debe ser un ciclo; la bolsa no se admite, y esto no es configurable porque sin cosecha no hay renta. Dentro del ciclo se puede devengar por mes. Configurable: `cultivos.renta_en_especie.tope_por_cosecha` = `por_temporada` (predeterminado) | `por_ciclo` | `sin_tope_con_aviso`.
3. **Renta en porcentaje**: se devenga una vez por ciclo, en el mes de la cosecha (o en cada corte). La cantidad sale sola: % del contrato × cosecha del ciclo en las parcelas del contrato. Se puede bajar, pero nunca pasar de esa cifra; esto no es configurable porque es aritmética del contrato. Hasta que exista CU-7 se escribe a mano, con un tope blando (solo aviso) sobre % × rendimiento esperado, si existe. Con CU-7 el tope pasa a ser duro y se ajusta la diferencia, siempre antes de valuar la cosecha o al valuarla. Configurable: `cultivos.renta_en_especie.porcentaje` = `a_la_cosecha` (predeterminado) | `estimado_mensual_con_ajuste` (estima por mes y obliga a ajustar contra la cosecha real al cerrar). El aviso R-11 en porcentaje sale solo si hay cosecha registrada y no hay renta.
4. **Vida del ciclo y doble conteo**:
   a) Si el destino es un ciclo, el mes debe caer entre el mes más temprano (de la siembra real o planeada y de su primer costo vigente) y el mes del cierre, o hoy si el ciclo sigue abierto.
   b) Los meses sin ciclo van a la bolsa.
   c) En un mismo contrato y mes no se mezclan ciclos y bolsa si los ciclos ocupan todas las parcelas del contrato. Si ocupan solo algunas, se permite con aviso.
   d) Con los puntos 2 y 3, el porcentaje y `por_cosecha` dejan de depender del mes.
   e) El mes en que se pasa de un ciclo a otro se puede repartir entre los dos, sin prorratear por días.

   b), c) y d) no son configurables: son la integridad del costo. Configurable, solo la severidad de a): `cultivos.renta_en_especie.fuera_de_la_vida_del_ciclo` = `bloquear` (predeterminado) | `avisar`. La vigencia del contrato usa la misma regla de Parcelas, prórroga automática incluida (resuelve el hallazgo medio abierto de CU-5dc).
5. **Artículo y unidad**: la pantalla dice «cantidad en <unidad del contrato>» y «valor de mercado por <unidad del contrato>». Si el artículo cambia entre las rentas vigentes de un contrato, sale un aviso que hay que confirmar. Si la unidad del artículo no coincide con el texto del contrato, sale un aviso, sin bloquear. Configurable: `cultivos.renta_en_especie.articulo_distinto` = `avisar` (predeterminado) | `bloquear`. Para v2 queda pendiente `parcelas.contratos.articulo_id`, con llave a `inventarios.articulos` declarada en `usaTablasDe`, para comparar sin depender del texto.

Cambios de datos (a planificar con `arquitecto-de-datos`):
- `ContratoDeRenta` trae `porcentajeDeCosecha`.
- En porcentaje y en `por_cosecha`, el ciclo es obligatorio (un check, sin bolsa). El único pasa a ser `(contrato_id, ciclo_id)` en porcentaje con `a_la_cosecha`, o por corte cuando exista CU-7.
- Las cinco variables de configuración van a nivel de empresa.

Las rentas ya registradas no se reescriben; las reglas valen para lo nuevo. No hay datos reales.

Por qué: el dueño ya eligió CU-P14 = a (renta en especie devengada como costo del ciclo, §21). Él sigue al especialista cuando trae argumentos y prefiere lo correcto en lo contable. Evitar que el mismo costo se cuente dos veces es un control. El último día del mes ya lo usan el reparto y la depreciación. Y como Arrancar se vende a cualquier empresa, lo que es interpretación queda configurable, y fijo solo lo que es aritmética del contrato o integridad del costo. Decidido por el representante; el dueño puede cambiarlo.

**Lo programado (servidor)**
- `ContratoDeRenta` (core/contratos) suma `porcentajeDeCosecha` y `prorrogaAutomatica`. Con la prórroga, el fin pactado no cierra el contrato: lo usan `finEfectivo` (devengo), el aviso R-11 (`contratoVigenteEn` de Parcelas) y el aviso de cambio de contrato (`ultimoDiaDelContrato`, que antes tomaba el fin pactado y rechazaba editar un contrato prorrogado con renta posterior).
- Configuración: las cinco claves `cultivos.renta_en_especie.*` (empresa), leídas por `ConfiguracionDeRentaEnConfiguracion` como `PoliticaDeRenta`.
- Reglas (dominio): `reglas-de-renta-por-cosecha.ts` (ciclo obligatorio, una vez por ciclo, tope por temporada o ciclo, aviso blando de porcentaje sobre `produccionEsperada`), `vida-de-renta.ts` (vida del ciclo y mezcla de ciclo y bolsa), `reglas-de-articulo-de-renta.ts` (artículo distinto y unidad). `RevisorDeRentaEnEspecie` las ordena en el caso de uso; el orden de los avisos y errores nuevos: `renta_requiere_ciclo`, `porcentaje_ya_devengado_en_el_ciclo`, `renta_fuera_de_la_vida_del_ciclo`, `renta_mezcla_ciclo_y_bolsa`, `articulo_de_renta_por_confirmar` (se confirma con `confirmarArticuloDistinto: true`) y `articulo_de_renta_distinto` (la empresa lo bloquea).
- La fecha contable de la asignación es la del punto 1; `fecha_del_origen` guarda esa fecha y `mes` el día 1.
- El aviso R-11 de un contrato en porcentaje sale solo si el ciclo tiene cosecha vigente en el auxiliar.
- **Decisiones del programador**: (1) sin migración: el check y el único de la base no se pudieron hacer sin una columna con la forma de la renta en `asignaciones`; el dominio lo cumple bajo el candado del contrato y queda como CU-5de; (2) en `por_temporada` «se traslapan» es la intersección de los rangos de los ciclos del contrato (siembra real o planeada a cierre o cosecha esperada; sin fin, abierto); (3) el primer costo vigente del ciclo no cuenta la renta en especie (si no, la primera renta movería su propio inicio); (4) la unidad del artículo se compara con el nombre o el símbolo de su unidad base, sin tildes ni mayúsculas; (5) mezcla de ciclo y bolsa: solo se mira el mismo mes; (6) en `estimado_mensual_con_ajuste` el ajuste contra la cosecha real queda para el cierre (CU-8; ver la segunda corrección de CU-7).

**Lo programado (cliente)**
- La ventana dice «Cantidad en <unidad>» y «Valor de mercado por <unidad>»; con porcentaje o `por_cosecha` no ofrece la bolsa y explica por qué; si el artículo elegido difiere del de la renta anterior, pide confirmarlo (interruptor) y lo manda. La tarjeta de un contrato que depende de la cosecha dice «Por cosecha» y ofrece «Devengar de un ciclo» en vez de meses. La prórroga automática alarga los meses ofrecidos. Los avisos del servidor (unidad, vida del ciclo, mezcla, tope blando) se muestran al devengar, como los demás.

### CU-6f hecho (2026-12-14, servidor)

**Respuesta del representante del usuario (2026-12-14) sobre CU-6f (reapertura de un mes de Activos fijos con cargos vigentes de Cultivos).**

Resumen del dictamen de `contador-guatemala`:
- **(c), dejar los cargos como están**, es incorrecta como estado final. Se capitalizaría una depreciación que ya no existe (NIIF para las Pymes 17.17 y 13.8; Código de Comercio, art. 368). Solo vale como pendiente temporal mientras Contabilidad no escuche `cultivos.depreciacion_cargada`.
- **(b), ajustar el monto del cargo**, es incorrecta: contradice la regla de anular completo, sin editar ni borrar.
- **(a), bloquear**, es correcta. Además se puede hacer sin orden nueva y sin tocar Activos fijos. `ReabrirMes` ya publica `activos-fijos.depreciacion_reabierta` dentro de su transacción, Contabilidad ya lo veta cuando el período está cerrado y Cultivos ya veta avisos de Parcelas y de Bancos con el mismo mecanismo.
- **Anular solo** es válida con condiciones. Vetar el nuevo cierre en vez de la reapertura no se recomienda, porque deja descuadrado el gasto de depreciación entre la reapertura y el nuevo cierre.

**Decisión:**
1. **Salida (a), hecha como veto de Cultivos** sobre `activos-fijos.depreciacion_reabierta`, en vivo y no en el reproceso de eventos. Se descarta la orden `cultivos.cargos_vigentes_del_activo` y **Activos fijos no cambia**: un módulo general no conoce a uno de rubro. En la fila CU-6f de §16 se corrige «toca Activos fijos», y en la nota de CU-6b, «CU-6e» pasa a «CU-6f».
2. **Alcance del veto:** cualquier cargo vigente de ese `mes` en la empresa, de cualquier activo y localidad, a un ciclo o a la bolsa. Se lee con una función `security definer` que no pasa por el alcance de localidades de quien reabre, igual que la de `0019_cu5d_cambio_de_contrato`. Devuelve solo lo necesario para el mensaje.
3. **Mensaje:** «Cultivos ya cargó la depreciación de mm/aaaa a N ciclos o bolsas (activo, localidad, ciclo o bolsa, monto). Anule esos cargos en Cultivos → Cargos por depreciación y vuelva a reabrir». Si alguno no se puede anular porque el ciclo está cerrado o la bolsa ya se repartió, el mensaje lo dice y nombra el reparto o el cierre que hay que anular antes.
4. **Configuración** `cultivos.depreciacion.al_reabrir_activos_fijos` (cuenta y empresa, `auditada: true`, con la entrada en la auditoría permanente de `cultivos.configuracion`). Valores: `bloquear` (**predeterminado**) | `anular_cargos`.
   - Con `anular_cargos`, Cultivos anula en la misma transacción **todos** los cargos vigentes del mes. Cada uno lleva el motivo automático «Depreciación de mm/aaaa reabierta en Activos fijos: <motivo>», su fila contraria en el auxiliar, su auditoría `anular` y su evento `cultivos.cargo_de_depreciacion_anulado`.
   - Solo procede si quien reabre tiene `cultivos.cargos-por-depreciacion.anular`, todos los ciclos destino siguen abiertos y ninguna bolsa de ese mes está repartida. Si falta algo, se veta como con `bloquear`. Nunca se anula una parte.
   - Después del nuevo cierre no se vuelve a cargar solo: la propuesta muestra lo pendiente y el usuario confirma.
5. **Lo que no se configura:** editar el monto de un cargo y dejar cargos vigentes que superen la depreciación vigente.
6. **Cultivos apagado:** se acepta como riesgo documentado y no se pide al core que avise a módulos inactivos. Como resguardo barato, la propuesta de cargos agrega el `motivoDeNoCarga`/aviso `cargado_de_mas` cuando lo vigente de un activo en el mes supera su depreciación vigente. Así lo ve quien vuelva a encender el módulo y puede anular. **[Corregido por «CU-CT: cuarta revisión», decisiones 5 y 6: ya no es un riesgo aceptado; la reapertura de un mes con cargos vigentes se bloquea también con Cultivos apagado (paso CT-ORI)]**
7. **Pruebas:**
   - Veto con un cargo en un ciclo y con un cargo en la bolsa.
   - La reapertura pasa sin cargos o con los cargos ya anulados.
   - El mensaje incluye cargos de localidades fuera del alcance de quien reabre.
   - Con `anular_cargos`: se anulan todos y salen sus eventos; se veta todo si uno no se puede anular o si falta el permiso.
   - El aviso `cargado_de_mas` en la propuesta.
8. **CU-CT:** queda desbloqueado cuando CU-6f esté hecho.

Por qué: acepta la recomendación del especialista. Sigue el antecedente del propio diseño: una factura o un movimiento de Bancos con asignaciones no se anula sin anular primero la asignación. Es lo conservador con el dinero: nunca quedan montos desfasados, se anula con rastro y no se edita, y cada módulo lo anula quien tiene permiso en él. Reabrir es excepcional, porque solo se puede el último mes cerrado (AF-P17 a), así que el costo en clics es bajo. La opción `anular_cargos` responde al criterio de «todo configurable con el predeterminado decidido». El dueño puede cambiar esta respuesta.

**Lo hecho:**
- Migración `0023_cu6f_reapertura_de_activos_fijos` (a mano, `--custom`): la función `security definer` `cultivos.cargos_vigentes_del_mes(date)` (cargos vigentes del mes de la empresa, con activo, localidad, ciclo y su estado y cierre, monto y el primer reparto vigente de la bolsa que los alcanza; sin `execute` para `public`) y la entrada `cultivos.configuracion` en `core.recursos_de_auditoria_permanente`.
- `VetarReaperturaConCargos` (`aplicacion/casos-uso/avisos/`): Cultivos escucha `core.eventos_registrados` (dentro de la transacción de quien reabre) y, ante `activos-fijos.depreciacion_reabierta`, veta con `mes_con_cargos_de_depreciacion_de_cultivos` (422) o, con `anular_cargos`, anula todos. Reglas puras y mensajes en `dominio/reglas-de-reapertura.ts`. `AnularCargoDeDepreciacion.anular` (dentro de la transacción en curso, sin pedir `costos.ver`) comparte el código de la anulación manual.
- **Decisión menor:** el evento `activos-fijos.depreciacion_reabierta` no llevaba el motivo, y el motivo automático de cada anulación lo necesita. Se sumó el campo `motivo` al contrato del evento (`core/contratos/activos-fijos.contratos.ts`) y `ReabrirMes` lo envía; Contabilidad lo ignora. Es el único cambio en Activos fijos (ninguna orden ni regla nueva).
- **Decisión menor:** los niveles de la variable son `empresa` e `instalacion` (regla del proyecto: ninguna variable nueva declara `cuenta`; la API sí permite fijarla en la cuenta). El motivo automático se corta a 300 caracteres (el máximo del motivo de un cargo).
- **Decisión menor:** el mensaje lleva los montos solo si quien reabre tiene `cultivos.costos.ver` (S-2); sin ese permiso nombra activo, localidad y destino. Con `anular_cargos`, que quien reabre no vea la localidad de algún cargo cuenta como «falta alcance» y se veta todo, porque anular pasa por la RLS de localidad (nunca se anula una parte).
- Propuesta de cargos: motivo `cargado_de_mas` (prioritario) y aviso `cargado_de_mas` cuando lo vigente de un activo supera su depreciación vigente.
- Pruebas: dominio, caso de uso con dobles y API (`cultivos-reapertura-de-activos-fijos.api.prueba.ts`: sin cargos, veto con cargo en ciclo y en bolsa, usuario sin alcance ni costos, reapertura tras anular, `anular_cargos` con falta de permiso, de alcance, reparto y ciclo cerrado, anulación completa con motivo, auditoría y eventos, `cargado_de_mas`).
- Pendiente: el cliente no conoce todavía `cargado_de_mas` (`servicios/cargos-de-depreciacion.api.ts` y `detalles-de-cargo.ts`: texto del motivo y del aviso); revisar en CU-QA que la pantalla de reapertura de Activos fijos muestre bien el mensaje del veto (viaja como error 422 del servidor); CU-QA: probar de punta a punta la reapertura con cargos. CU-CT queda desbloqueado.


### CU-7 hecho (2026-12-14, servidor)

Migraciones reales (renumeradas al traer CU-6e: la rama de CU-6e llegó hasta la `0029`) `0030_cu7_cosechas_y_perdidas`, `0031_cu7_auditoria_permanente`, `0032_cu7_carencia_del_ciclo` y `0033_cu7_funciones_de_cosechas` (las `0006` del plan eran un número viejo; detrás de las de CU-6e, `0024` a `0029`). Nuevo: `cosechas` y `renglones_de_cosecha`, `perdidas` y `perdidas_de_parcelas`; permisos `cultivos.cosechas.ver/crear/anular` y `cultivos.perdidas.ver/crear/anular`; rutas `/cultivos/cosechas` y `/cultivos/perdidas`; cuatro eventos (`cosecha_registrada/anulada`, `perdida_registrada/anulada`).

Decisiones del programador:

- Las cantidades se guardan solo en la unidad base del artículo (sin `cantidad_original` ni `unidad_original_id`). Por volumen, el servidor pasa toneladas (volumen × densidad) a la base con la unidad `t`; exige base de masa y unidad tonelada.
- `cosechas` no lleva `parcela_id`. `renglones_de_cosecha` suma `cuenta_en_produccion` y `costos_de_venta_estimados` (copias). `perdidas_de_parcelas` lleva `ciclo_id` para su llave a `parcelas_de_ciclos`.
- Con varios principales o coproductos todos necesitan precio de referencia (`precio_de_referencia_faltante`). El aviso `subproducto_importante` y el costo del coproducto y del subproducto que llegan aparte cambiaron con la respuesta del 2026-12-14 (más abajo).
- Costo provisional (CU-P6 = a) con tope en el saldo; sin presupuesto o sin producción esperada cae al acumulado. Formación (CU-P13 = a): `valor_de_referencia` y sin fila en el auxiliar.
- Carencia (`cultivos.carencia.bloquear_cosecha`): aviso `carencia` o error `cosecha_antes_de_la_carencia`.
- Pérdida: porcentaje del saldo o monto (este pide `costos.ver`); `perdida_mayor_que_saldo` solo informa el saldo a quien ve costos; aviso `perdida_sin_acta`.
- Auditoría permanente de `cultivos.cosechas` y `cultivos.perdidas`.

Pendiente:

- CU-6e (reparto del costo tardío de una división) ya está en esta rama: se trajo la rama aprobada (hallazgo de la dependencia de la revisión de Opus), con sus migraciones `0024` a `0029`; las de CU-7 se regeneraron detrás (`0030` a `0034`, `0035` y `0036` de CU-7e y `0037` de las calidades).
- CU-7c (pantallas), CU-AR (acta de la pérdida: `archivo_id` y `archivo_sha256` llegan en su migración), CU-8 (`ajustar_costo_de_origen` y cierre).
- `GET /cultivos/campo` sin hacer.

Segunda corrección de la revisión de Opus (2026-12-15), renta en porcentaje con cosechas (migración `0034_cu7_cosechado_para_la_renta`, función `cultivos.cosechado_del_articulo`, sin el alcance de bodegas):

- **Tope duro**: con cosecha vigente en el ciclo, la renta en porcentaje no pasa del % del contrato × lo cosechado del artículo de la renta (principal, coproductos y subproductos, en la unidad base) en las parcelas del contrato, contando lo ya devengado; si pasa, `renta_excede_la_cosecha` (422). Sin cosecha sigue el aviso contra la producción esperada (`renta_sobre_lo_esperado`), que con cosecha ya no sale.
- Como las cosechas no llevan parcela, «en las parcelas del contrato» es la parte del área sembrada del ciclo que ocupan esas parcelas (`cosechadoEnLasParcelasDelContrato`). La cantidad de la renta se compara en la unidad base del artículo, igual que el resto de las reglas de renta.
- **R-11 en porcentaje**: ahora decide con `cultivos.ciclo_con_cosechas` (cualquier cosecha vigente, aunque entre a costo cero, sea de formación o con `sin_valor` y no deje fila en el auxiliar), no con las filas `cosecha` del auxiliar.
- **El ajuste de la diferencia** queda así: en `a_la_cosecha` no hay diferencia que ajustar porque la renta solo puede salir contra la cosecha ya registrada (tope duro) y las cosechas posteriores solo suben el tope. El ajuste de la renta estimada por mes (`estimado_mensual_con_ajuste`) contra la cosecha real es del **cierre** y pasa a **CU-8** (así lo dice §5.11: «obliga a ajustar contra la cosecha real al cerrar»); también queda en CU-8 revisar qué pasa si se anula una cosecha de la que ya se devengó renta.
- **Pendiente de respuesta, antes de unir**: (1) la confirmación de `contador-guatemala` del punto 12 (equivalentes con topes, cierre por valor de referencia, subproducto tras el cierre y `sin_valor`) **sigue abierta**: no se pudo pedir desde este paso; (2) mover el punto 4 (producción esperada por coproducto) a la fila CU-7e: **resuelto** con la respuesta del 2026-12-15 (más abajo), que lo acepta y manda unir CU-7 y CU-7e juntos. Antes de eso el costo provisional cuenta los equivalentes del coproducto en la cosecha pero no en la producción esperada pendiente, y absorbe de más hasta el tope del saldo. El coordinador consigue el dictamen y la respuesta del representante, o una respuesta que acepte unir sin ellos, y la anota aquí.

Tercera corrección de la revisión de Opus (2026-12-15), renta en porcentaje con varias cosechas:

- **Un devengo por corte**: con `a_la_cosecha` el porcentaje se devenga una sola vez por ciclo mientras no haya cosechas; con cosecha registrada se devenga en cada mes o corte (un devengo por contrato, mes, ciclo y localidad, como siempre) y el tope duro (% × lo cosechado hasta ese momento, contando lo ya devengado) cuida el total. Así las cosechas posteriores sí suben el tope y la parte de los cortes siguientes se puede devengar (café en 3 cortes al 20 %).
- **`estimado_mensual_con_ajuste`**: el tope duro contra la cosecha parcial no rige; la renta se estima por mes y el tope contra la cosecha real va en el cierre (CU-8).
- **Pruebas**: varios cortes con su renta, y el modo estimado con una cosecha parcial.
- **Pendiente (sin decidir, no se resuelve en código)**: la confirmación del `contador-guatemala` del punto 12 y la respuesta del representante sobre mover el punto 4 a CU-7e siguen abiertas, como dice la nota anterior; ambas están anotadas en la fila CU-7e de la tabla de pasos para que el coordinador las consiga antes de unir.

Cuarta corrección de la revisión de Opus (2026-12-15), calidades, `sin_valor` y división (migración `0037_cu7_calidades_en_la_produccion`, funciones `cultivos.cosechado_del_ciclo` y `cultivos.cosechado_de_coproductos_del_ciclo`):

- **Calidades (§22.4).** Un coproducto con `cuenta_en_produccion = true` es una **calidad**: se suma con el principal en la unidad base y su cantidad entra en la `produccion_esperada` del ciclo (el total de tabaco curado de todas las calidades). Para el costo provisional se trata como el principal: `costo unitario × suma de kilos` repartido por valor relativo, sin el tope en su valor neto de los coproductos. No lleva fila en `cultivos.producciones_esperadas` (`GuardarProduccionesEsperadas` la rechaza con `produccion_esperada_invalida`), no cuenta en equivalentes ni da el aviso `coproducto_sin_produccion_esperada`, y una calidad cosechada sola se costea con el costo unitario del ciclo y no pide el principal. `cosechado_del_ciclo` suma lo cosechado de papel `principal` y de las calidades, y `cosechado_de_coproductos_del_ciclo` deja fuera a las calidades. El frijol de la milpa (`cuenta_en_produccion = false`) sigue con su producción esperada propia en equivalentes. Probado con el tabaco (primera y segunda) y la milpa.
- **`sin_valor` con subproducto importante.** Solo entra a costo cero si es de poca importancia (decisión 9 del 2026-12-14); si pasa del umbral (`cultivos.cosechas.umbral_subproducto_importante`) entra como `valor_neto_con_tope` (su valor neto, con tope en el saldo) y sale el aviso `subproducto_importante`, para no dejar sobrevaluado al principal. No se rechaza la cosecha: el subproducto ya existe y entra a la bodega.
- **Dividir un ciclo.** `DividirCiclo` reparte la producción esperada de cada coproducto entre el origen y el ciclo nuevo en la proporción del área que pasa (mitad hacia arriba, cuatro decimales; lo que quedaría en cero no se anota). El origen conserva el resto. La del principal sigue siendo la que escribe quien divide. La auditoría de la división guarda las producciones esperadas del origen como estaban. **Pendiente:** al anular la división, el origen no recupera la parte de la producción esperada que cedió (igual que la del principal, que ya no se restaura); se anota para CU-8 junto con la reapertura.
- **Pendiente de respuesta, antes de unir (sin decidir, no se resuelve en código):** la confirmación de `contador-guatemala` del punto 12 (equivalentes con topes, cierre por valor de referencia, subproducto tras el cierre con su contrapartida y su ISR, y `sin_valor`) **sigue abierta**; esta corrección no la sustituye. La respuesta del representante del 2026-12-15 (decisión 3) la exige para unir CU-7 y CU-7e; el coordinador debe conseguirla o conseguir una respuesta que acepte unir sin ella, y anotarla aquí. Hasta entonces CU-7 y CU-7e no se unen a main.

Corrección de la revisión de Opus (2026-12-14): (1) el tope de una cosecha o pérdida es el menor entre el saldo a su fecha y el saldo total del ciclo, así una fecha anterior a otra cosecha o pérdida no deja negativo el costo en proceso; (2) la carencia se lee con `cultivos.carencia_del_ciclo` (función `security definer`, migración `0022`, limitada a la empresa activa), para que quien no ve la bodega de un insumo no se salte el aviso ni el bloqueo; (3) pruebas de API de `costos.ver` y del alcance de bodega en `cultivos-cosechas-alcance.api.prueba.ts`.

**Respuesta del representante del usuario (2026-12-14), CU-7: cosecha sin renglones que cuenten en la producción**

Hallazgo: en una cosecha de costo (no de formación), si ningún renglón tiene `cuenta_en_produccion` se rechaza con «Al menos un producto debe contar en la producción del ciclo». Con esa regla no se pueden registrar solas:
- la cosecha del frijol de la milpa (coproducto sin `cuenta_en_produccion`, CU-P19 = a);
- la de un subproducto (rastrojo o broza recogidos después del grano).

Resumen del dictamen del agrónomo:
- **Lo que pasa en el campo.** En el oriente, el frijol de la milpa va en relevo (se siembra después del doblado del maíz) o en asocio. Se arranca en otra fecha que la tapisca: eso es lo normal, no la excepción. El rastrojo se pica, se empaca o se vende «en pie» semanas después.
- **El error de la regla.** Mezcla el rendimiento (para eso sirve `cuenta_en_produccion`) con el costeo, que depende del papel del producto. Además, el resultado cambia según la fecha en que sale el coproducto, y eso no tiene sentido económico.
- **La norma.**
  - NIIF para las Pymes 13.10 (y NIC 2, párr. 14): los costos conjuntos se reparten por valor relativo «en el momento en que los productos pasan a identificarse por separado»; el del frijol es su propio arranque. Los subproductos de poca importancia van a valor neto realizable y rebajan el costo del principal.
  - 34.7 a 34.10 y 13.19: el costo nunca pasa del valor neto realizable.
  - LISR (Decreto 10-2012): el método de reparto debe ser consistente de un período a otro.
  - Ninguna norma exige que el coproducto se coseche el mismo día que el principal.
- **Fuentes.** ICTA y CIMMYT para el relevo y el asocio. Las fechas de cosecha son experiencia de campo del agrónomo.
- **Veredicto.** El reparto conjunto está bien. La regla que rechaza la cosecha es incorrecta en la práctica.

Decisiones:
1. **Cuándo se rechaza.** Solo cuando la cosecha no tiene renglones o todas sus cantidades son 0. Se quita «al menos uno debe contar».
2. **Qué decide el costeo.** El `papel` de cada renglón (principal, coproducto o subproducto). `cuenta_en_produccion` queda solo para el rendimiento (qq/mz) y para la producción esperada del principal y sus calidades (§22.4).
3. **Coproducto, solo o junto con el principal** (predeterminado `equivalente_por_valor`):
   - Costo = cantidad × precio de referencia copiado del coproducto × (costo unitario provisional del principal ÷ precio de referencia del principal).
   - Topes: su valor neto realizable (13.19) y el saldo del ciclo a la fecha.
   - Se usa la misma fórmula si sale el mismo día que el principal, para que el resultado no dependa de la fecha.
   - Sale del auxiliar como fila `cosecha`.
   - Si el cultivo tiene coproductos, `GuardarProductosDeCultivo` exige `precio_de_referencia` en el principal.
4. **Producción esperada por coproducto** (pregunta 5 del agrónomo: sí):
   - En el ciclo, opcional y en la unidad local (por ejemplo, «¿cuántos qq de frijol espera?»).
   - Si se llena, la producción esperada pendiente se cuenta en equivalentes del principal (principal + coproductos × su precio relativo), para no absorber de más.
   - Si no se llena, el tope del saldo frena el exceso y el cierre lo corrige.
5. **Subproducto que llega solo** (predeterminado `valor_neto_con_tope`):
   - Entra a precio copiado menos costos de venta y rebaja el saldo del ciclo.
   - Tiene tope en el saldo a la fecha. Si el tope lo recorta, entra al menor valor y se da el aviso `subproducto_sin_saldo`.
   - En el cierre cuenta como «cosechado».
6. **Ciclo ya cerrado.**
   - Un subproducto se rechaza por omisión, con el mensaje «El ciclo está cerrado: reábralo para registrar esta cosecha o regístrela como entrada en Inventarios». Así no se cambian cierres ya hechos.
   - Un coproducto o un principal se rechaza siempre: hay que reabrir el ciclo.
7. **Aviso `subproducto_importante`.**
   - Se calcula contra el valor acumulado de lo cosechado en el ciclo (cantidad × precio copiado de todos sus renglones), no contra la cosecha suelta.
   - El umbral pasa a configuración: `cultivos.cosechas.umbral_subproducto_importante`, porcentaje, predeterminado 10, niveles cuenta y empresa.
8. **Cierre (CU-8).**
   - El ajuste se reparte entre las entradas de principal y coproductos según su valor de referencia copiado, no según su costo provisional.
   - Las entradas de subproducto no se tocan, porque ya están a su valor neto.
   - Esto queda como requisito de CU-8.
9. **Configurable** (pregunta 6 del agrónomo: sí). Las tres claves son de nivel cuenta y empresa, `auditada: true` con motivo, rigen solo hacia adelante (no recalculan cosechas ya registradas) y su recurso se agrega a `core.recursos_de_auditoria_permanente`:
   - `cultivos.cosechas.coproducto_aparte`: `equivalente_por_valor` (predeterminado), `valor_neto` o `rechazar`.
   - `cultivos.cosechas.subproducto_aparte`: `valor_neto_con_tope` (predeterminado), `sin_valor` (cantidad a costo 0, solo si es de poca importancia, con el aviso del 10 % activo) o `rechazar`.
   - `cultivos.cosechas.subproducto_tras_cierre`: `rechazar` (predeterminado) u `otros_ingresos`. La segunda solo se habilita si el contador define la contrapartida y su tratamiento en el ISR.
10. **Fijo.** No se configuran la fórmula de equivalentes ni el reparto del cierre por valor de referencia: son la aplicación de 13.10 que el contador ya validó en la corrección 15. Tampoco se configuran los topes en el valor neto realizable y en el saldo, porque 13.19 no deja elegir.
11. **El rastrojo pastoreado en el sitio no es cosecha** y no se registra. Si la empresa quiere controlarlo, lo registra como subproducto con destino de consumo interno.
12. **Antes de programar**, `contador-guatemala` confirma las preguntas 1 a 4 del dictamen: los equivalentes con sus topes, el cierre por valor de referencia, el subproducto después del cierre (contrapartida e ISR) y `sin_valor`. Si el contador corrige algo, se sigue su respuesta y se anota aquí. Este dictamen no cambia el bloqueo de CU-7 por CU-6e.

Por qué:
- Cumple CU-P19 = a y la corrección 15, que ya mandaban el frijol a §3.6 punto 3.
- La regla de hoy impide el caso normal de la milpa en grano, como el de la finca de referencia.
- Sigue al especialista con argumentos.
- Es conservador: hay topes en el valor neto y en el saldo, y no se toca un ciclo cerrado.
- Queda configurable por empresa porque las dos prácticas existen.

**Programado (2026-12-15, corrección de la revisión de Opus)**

- `dominio/equivalentes-de-cosecha.ts` (equivalentes del principal por precio relativo), `dominio/reparto-conjunto.ts` (tope del coproducto en su valor neto, lo que sobra pasa al principal; el subproducto recortado por el saldo) y `CosteadorDeCosecha` (el costo lo decide el papel; `costoProvisional` recibe los equivalentes). `exigirCosechaValida` ya no pide un principal o coproducto; la cosecha de un subproducto o un coproducto va sola. El principal y su producción esperada siguen contando con `cuenta_en_produccion`; `cosechado_del_ciclo` suma lo cosechado de papel `principal`.
- Un ciclo cerrado: un subproducto solo da `subproducto_de_ciclo_cerrado` con el mensaje de la decisión 6; cualquier otra cosa, `ciclo_no_abierto`. Los errores `coproducto_sin_principal_rechazado` y `subproducto_solo_rechazado` salen con `rechazar`.
- Aviso `subproducto_importante` contra el valor acumulado (`cultivos.valor_cosechado_del_ciclo`, `security definer`) con el umbral `cultivos.cosechas.umbral_subproducto_importante`; aviso nuevo `subproducto_sin_saldo`. Con `sin_valor` el subproducto entra a costo cero, sin fila en el auxiliar.
- Configuración: `cultivos.cosechas.coproducto_aparte`, `.subproducto_aparte` y `.subproducto_tras_cierre` (auditadas, cuenta y empresa) y `.umbral_subproducto_importante`. El recurso `cultivos.configuracion` ya estaba en `core.recursos_de_auditoria_permanente` (migraciones de CU-6e y CU-6f), así que no hizo falta otra fila.
- `GuardarProductosDeCultivo` exige `precio_de_referencia` en el principal que puede salir con un coproducto (mismo destino o sin destino).
- Corrección de la dependencia: `DividirCiclo` lee las cosechas vigentes con `cultivos.ciclo_con_cosechas` (`security definer`, sin el alcance de bodegas) y no las filas `cosecha` del auxiliar, así una cosecha de costo cero también impide dividir; prueba de API con una cosecha de costo cero.
- **Decisiones del programador** (revisar): (1) en `subproducto_tras_cierre` solo existe el valor `rechazar`; `otros_ingresos` se agregará al esquema cuando el contador defina su contrapartida y su ISR; (2) `coproducto_aparte` y `subproducto_aparte` se aplican solo cuando la cosecha no trae el principal (un coproducto con el principal siempre va por equivalentes, y el subproducto con otros productos rebaja su costo, como antes); (3) el aviso `subproducto_importante` usa el valor de referencia sin restar costos de venta, para todos los renglones con precio; (4) el costo del coproducto con `valor_neto` es su valor neto con tope en el saldo; (5) sin la producción esperada del coproducto (punto 4), el costo del coproducto se suma al del principal y el tope del saldo frena el exceso.
- **Pendiente**: (a) punto 4: guardar y pedir la producción esperada por coproducto en el ciclo (tabla propia, formulario y Excel) y contarla en equivalentes en `costoDeLosEquivalentes`; hoy el pendiente solo cuenta la del principal; (b) punto 8, requisito de CU-8: el ajuste del cierre se reparte entre las entradas de principal y coproductos por su valor de referencia copiado y las de subproducto no se tocan; (c) punto 12: la confirmación de `contador-guatemala` (equivalentes con topes, cierre por valor de referencia, subproducto tras el cierre y `sin_valor`) no se pudo pedir desde este paso: queda en su cola y su respuesta debe anotarse aquí antes de unir; (d) `otros_ingresos` (decisión 9), a la espera del contador; (e) la pantalla (CU-7c) debe mostrar los avisos nuevos y el mensaje del subproducto con el ciclo cerrado.

**Respuesta del representante del usuario (2026-12-15), CU-7: pendientes de la cosecha de un coproducto o un subproducto sin el principal**

Complementa la respuesta del 2026-12-14 sobre CU-7 (decisiones 1 a 12) y no la cambia.

Resumen del dictamen del agrónomo (revisión del 2026-12-15):
- **Veredicto: correcto con ajustes.** La regla «Al menos un producto debe contar en la producción del ciclo» ya se quitó del código. Ahora el costeo depende del papel de cada producto:
  - El coproducto que sale solo se costea por equivalentes del principal, con tope en su valor neto realizable y en el saldo del ciclo.
  - El subproducto que sale solo entra a valor neto, con tope en el saldo.
  - Si el ciclo está cerrado, se rechaza.
  - El rastrojo que se pastorea en el sitio no es cosecha.
- **Fundamento.** NIIF para las Pymes 13.10, 13.19 y 34.7 a 34.10; NIC 2, párr. 14; LISR (método consistente). Para la práctica del campo, ICTA y CIMMYT: en asocio el frijol se arranca antes de la tapisca (a los 75–90 días, contra 120–180 del maíz) y en relevo sale después. Los dos órdenes son normales.
- **Lo que el agrónomo encontró pendiente:**
  - (A) No existe todavía la producción esperada por coproducto. Sin ella el frijol absorbe de más y el maíz entra barato hasta el cierre. En la milpa de grano de la finca de referencia ese es el caso normal.
  - (B) Falta probar el coproducto que sale primero cuando el principal tampoco tiene producción esperada.
  - (C) El rastrojo vendido «en pie» por manzana no tiene cómo registrarse.
  - (D) El cierre por valor de referencia todavía no figura como criterio de CU-8.
  - (E) Falta la confirmación del contador (punto 12).
  - (F) La pantalla CU-7c debe mostrar los avisos nuevos.
  - (G) El aviso `subproducto_importante` se calcula sobre el valor bruto.

Decisiones:
1. **Producción esperada por coproducto (punto 4).** Se programa en la fila CU-7e: tabla propia, formulario y Excel, contada en equivalentes del principal en `costoDeLosEquivalentes`. **CU-7 no se une a main sin CU-7e**: los dos entran juntos.
   - Incluye el aviso `coproducto_sin_produccion_esperada`. Sale al cosechar cuando el cultivo tiene coproductos y el ciclo no tiene su producción esperada.
   - Se acepta el cambio de alcance que pedía la respuesta de CU-5d.
2. **Sin producción esperada**, sea del coproducto o del principal, el sistema avisa y no bloquea.
   - El costo cae al acumulado a la fecha (como ya hace `costoProvisional`), con tope en el valor neto realizable del producto y en el saldo del ciclo. El cierre (CU-8) corrige la diferencia.
   - Se agrega una prueba del coproducto que sale primero sin ninguna producción esperada: nunca se divide entre cero, nunca da un costo negativo, y el aviso dice «Anote la producción esperada del ciclo para repartir mejor el costo».
   - Configurable: `cultivos.cosechas.sin_produccion_esperada`, con `avisar` (predeterminado) o `bloquear`. Niveles cuenta y empresa, `auditada: true`, rige solo hacia adelante.
3. **Confirmación del `contador-guatemala` (punto 12).** Cubre los equivalentes con sus topes, el cierre por valor de referencia, el subproducto después del cierre y `sin_valor`. Sigue siendo **condición para unir** CU-7 y CU-7e. Hasta que responda:
   - `subproducto_tras_cierre` solo admite `rechazar`.
   - `sin_valor` se mantiene, siempre con el aviso del umbral activo.
4. **Rastrojo vendido en pie** (C). No frena CU-7: ya se puede registrar con lo que hay. Mientras el contador no diga otra cosa:
   - Se registra como cosecha de subproducto en la unidad «manzana de rastrojo», con su precio, y se vende enseguida en Ventas. Así rebaja el ciclo y la venta queda registrada.
   - El contador confirma si es subproducto u otro ingreso, qué partida lleva y su efecto en el ISR.
5. **Cierre (D).** En la fila CU-8 se anota como criterio de aceptación: el ajuste se reparte entre las entradas de principal y coproductos por su valor de referencia copiado, y las de subproducto no se tocan.
6. **Pantalla (F).** CU-7c muestra:
   - los avisos `subproducto_sin_saldo`, `subproducto_importante`, `coproducto_sin_produccion_esperada` y el de falta de producción esperada;
   - el mensaje del subproducto con el ciclo cerrado, con un enlace para registrarlo como entrada en Inventarios.
7. **Valor bruto en `subproducto_importante` (G).** Se acepta la decisión 3 del programador porque es un aviso y no una regla. El contador la confirma junto con el punto 12.

Por qué:
- Sigue al especialista, que trae argumentos.
- No une un error de valuación conocido que llega al inventario. Es el mismo criterio de la respuesta de CU-6dc y del bloqueo de CU-7 por CU-6e.
- Avisa en vez de bloquear cuando el riesgo es bajo, porque el cierre corrige la diferencia, y deja el bloqueo como opción por empresa.
- Es conservador con los impuestos: lo fiscal (otros ingresos, ISR, rastrojo en pie) espera al contador.
- No cambia cierres ya hechos.

### CU-7e hecho (2026-12-15, servidor)

Migraciones `0035_cu7e_producciones_esperadas` (tabla `cultivos.producciones_esperadas`: ciclo, coproducto y cantidad en la unidad base de su artículo; única por ciclo y artículo; RLS por empresa y por localidad como el presupuesto) y `0036_cu7e_cosechado_de_coproductos` (función `cultivos.cosechado_de_coproductos_del_ciclo`, `security definer`, sin el alcance de bodegas, solo cosechas vigentes). La tabla se clasifica en `RESTRICCIONES_DE_CULTIVOS` sin restricción (se reemplaza la lista completa, como los productos del cultivo).

- **Formulario y Excel**: `GET` y `PUT /cultivos/ciclos/:cicloId/producciones-esperadas` (`cultivos.ciclos.ver` y `.editar`) y, por ciclo como el presupuesto, `…/exportar`, `…/plantilla` e `…/importar` (`cultivos.ciclos.exportar` e `.importar`). Solo admite coproductos del cultivo para el destino del ciclo, sin repetir y con cantidad mayor que cero (hasta cuatro decimales); el ciclo debe estar abierto. Cambiar o quitar lo que ya había deja la entrada `corregir` en la auditoría de `cultivos.ciclos`, con el antes y el después.
- **Costo**: `produccionEnEquivalentes` (dominio) cuenta la esperada y la cosechada del ciclo en equivalentes del principal (principal más cada coproducto por su precio relativo vigente). `costoDeLosEquivalentes` usa esa producción. Sin la esperada del principal o la de algún coproducto no hay esperada total y el costo cae al acumulado a la fecha (`costoProvisional`), con el tope en el valor neto realizable y en el saldo del ciclo. Lo cosechado de los coproductos también cuenta en equivalentes del acumulado.
- **División entre cero**: `costoProvisional` devuelve cero si el divisor (lo cosechado más lo de esta cosecha, en equivalentes) es cero.
- **Avisos** (solo con el costo provisional `estimado` y una cosecha que se costea por equivalentes): `sin_produccion_esperada` (el ciclo no tiene la del principal) y `coproducto_sin_produccion_esperada` (el cultivo tiene coproductos y el ciclo no anotó la de alguno). Los dos dicen «Anote la producción esperada del ciclo para repartir mejor el costo».
- **Configuración**: `cultivos.cosechas.sin_produccion_esperada` (`avisar` predeterminado, o `bloquear`: error `produccion_esperada_faltante`, 422), niveles cuenta y empresa, `auditada`, rige solo hacia adelante.
- **Pruebas**: el coproducto que sale primero sin ninguna producción esperada (nunca divide entre cero ni da un costo negativo, tope en su valor neto y en el saldo, aviso con el texto pedido), la esperada completa, el bloqueo, el costo acumulado sin avisos, el formulario, la auditoría, los permisos y el Excel.

Decisiones del programador (revisar):

1. Los números de las pruebas de la milpa que antes suponían solo la producción esperada del principal cambian: con la esperada del frijol anotada (20 de 20 en el escenario de prueba) el pendiente cuenta también sus equivalentes (160 y no 100), así que el frijol de 2 qq cuesta Q56.25 y no Q90.00; sin ella el costo cae al acumulado.
2. Los avisos de falta de producción esperada solo salen con el costo provisional `estimado` (con `acumulado` la esperada no se usa) y cuando la cosecha lleva principal o coproducto (una cosecha solo de subproductos o de coproductos a `valor_neto` no usa la esperada).
3. El bloqueo (`bloquear`) rige en los mismos casos que los avisos.
4. La cantidad esperada de un coproducto va en la unidad base de su artículo, como la del principal en el ciclo («la unidad local» de la respuesta).

Pendiente (anotado en la tabla de pasos): la confirmación del contador (punto 12, condición para unir), `otros_ingresos` y el rastrojo vendido en pie (decisión 4, con el contador), el criterio de CU-8 (ya anotado en su fila) y la pantalla de CU-7c.

**Respuesta del representante del usuario (2026-12-15), CU-7 y CU-7e: confirmación del contador (punto 12) y sus ajustes**

Complementa las respuestas del 2026-12-14 (decisiones 1 a 12) y del 2026-12-15 sobre CU-7. Corrige la decisión 8 del 2026-12-14 y la decisión 5 del 2026-12-15, como ya preveía la decisión 12: si el contador corrige algo, se sigue su respuesta. El dueño puede revisar esta respuesta y cambiarla.

Resumen del dictamen de `contador-guatemala` (2026-12-15):
- **Veredicto: correcto con ajustes.** CU-7 y CU-7e se pueden unir a main. Ningún ajuste deja un error de valuación sin corregir: lo corrige el cierre o lo señala el aviso de deterioro de §3.6.4.
- **Pregunta 1, equivalentes: correcto.** Es el método del valor de venta relativo aplicado por unidad. Sus dos topes, en el valor neto realizable y en el saldo, son correctos, y el precio de referencia se copia en la fecha en que el producto se separa. Fundamento: NIIF para las Pymes 13.10 y 27.2 a 27.4, y NIC 2, párr. 14.
- **Ajuste A.** Hoy el exceso que el tope le quita al coproducto pasa al principal, y el principal no tiene tope en su valor neto realizable. En un ciclo con pérdida, eso deja el inventario por encima de lo que vale. Ese exceso es deterioro, no costo (27.2 y 13.19).
- **Pregunta 2, cierre: la fórmula está mal redactada (ajuste B).** Repartir solo la diferencia arrastra la distorsión de los costos provisionales. Lo correcto es recalcular el reparto final sobre el total.
- **Pregunta 3, subproducto después del cierre.** `rechazar` está bien como predeterminado. El contador propone sumar `costo_cero` y `otros_ingresos`, este último con su cuenta configurada.
- **Pregunta 4, `sin_valor`: correcto.** El costo cero solo vale para un subproducto de poca importancia. Si pasa del umbral, el subproducto entra a `valor_neto_con_tope` con el aviso. El 10 % es una convención de la práctica, no de la ley.
- **(G) Aviso sobre el valor bruto.** Es aceptable porque es un aviso, pero lo coherente con 13.10 es el valor neto.
- **Rastrojo vendido en pie.** Contablemente es correcto registrarlo como subproducto.
  - IVA gravado: si se vende, es venta de bienes muebles; si se cobra por dejar pastar ganado ajeno, es prestación de servicio o arrendamiento (Decreto 27-92, arts. 2 y 3).
  - ISR: es renta gravada.
- **Ajuste C.** Las claves de costeo se leen en cada cosecha. Si la empresa cambia una a mitad de ciclo, ese ciclo queda costeado con dos métodos.

Resumen del dictamen de `agronomo-guatemala` (2026-12-15):
- **Veredicto: correcto con ajustes, desde la práctica del campo.** En la milpa de grano el frijol pesa del 30 al 50 % del valor del ciclo, así que es coproducto. El rastrojo pesa del 3 al 8 %, y puede pasar del 10 % en un año de sequía, así que es subproducto y `sin_valor` con su aviso calza.
- **El rastrojo sale casi siempre después de la tapisca**, de 2 a 8 semanas después. Si el encargado cierra el ciclo al terminar de tapiscar, quedará pendiente.
- **Lo que propone:**
  - un aviso al cerrar si queda rastrojo pendiente;
  - que el precio de referencia sea «precio en finca» y no el de mayorista; si no, el tope en el valor neto realizable no frena nada.

Decisiones:
1. **Punto 12 cumplido.** El dictamen del contador es la confirmación que exigía la decisión 12 del 2026-12-14 y la decisión 3 del 2026-12-15. **CU-7 y CU-7e pueden unirse a main** (juntos, como ya estaba decidido), sin esperar los ajustes de abajo.
2. **Cierre (ajuste B; corrige la decisión 8 del 2026-12-14 y la 5 del 2026-12-15).** El criterio de aceptación de CU-8 en §16 queda así:
   - Se calcula el costo conjunto final: costo real del ciclo − pérdidas − valor neto de los subproductos.
   - Ese costo se reparte entre todas las entradas de principal y coproductos según su valor de referencia copiado (cantidad × precio).
   - A Inventarios se manda, por entrada, la diferencia entre el costo final y el provisional.
   - Los subproductos no se tocan.
   - Es fijo: es la aplicación de 13.10.
3. **Tope del principal (ajuste A).** En el reparto de la cosecha, el principal con precio de referencia también lleva tope en su valor neto realizable. Lo que no absorbe nadie se queda en el saldo del ciclo. En el cierre, el saldo que no se pueda asignar sin pasar de los valores netos se informa como «Deterioro posible» (igual que el aviso de §3.6.4) y no se carga a las entradas.
   - Es fijo, porque 27.2 no deja elegir.
   - Es **requisito de CU-8**, como recomienda el contador: hoy solo afecta a ciclos con pérdida y el aviso de deterioro los señala.
   - Si el paso CU-7f toca `reparto-conjunto.ts`, se adelanta ahí.
4. **Configuración fija por ciclo (ajuste C).** En la primera cosecha, el ciclo copia los valores de `coproducto_aparte`, `subproducto_aparte` y `sin_produccion_esperada`, y los usa en todos sus cortes.
   - Un cambio en la configuración rige para los ciclos que todavía no tienen cosechas. Así se precisa la decisión 9 del 2026-12-14 («rige solo hacia adelante»).
   - No frena la unión. Se programa como paso **CU-7f** (columnas en el ciclo y su migración), antes de CU-7c o junto con él, y siempre antes de CU-8.
5. **Subproducto después del cierre** (`cultivos.cosechas.subproducto_tras_cierre`). Sigue siendo de nivel cuenta y empresa, auditada. El predeterminado sigue siendo `rechazar`. Se suman dos valores, en CU-7f o CU-7c:
   - `costo_cero`: entra a la bodega con su cantidad y costo 0, sin fila en el auxiliar; la utilidad sale en la venta, con su factura. Solo procede si el subproducto es de poca importancia (mismo umbral que `sin_valor`). Si pasa del umbral, se rechaza con el mensaje de la decisión 6 del 2026-12-14.
   - `otros_ingresos`: entra al valor neto realizable, sin tope de saldo porque el ciclo ya cerró, contra la cuenta de resultados «Otros ingresos: subproductos de ciclos cerrados». Esa cuenta se configura por empresa, y sin ella este valor no se puede elegir.
   - La ayuda de `otros_ingresos` advierte: en el régimen sobre las utilidades puede adelantar renta si hay un 31 de diciembre entre la cosecha y la venta; que lo confirme el contador de la empresa.
6. **Aviso `subproducto_importante` (G).** Pasa a calcularse sobre el valor neto (precio de referencia menos costos de venta) en CU-7c. Sustituye la decisión 7 del 2026-12-15. El umbral sigue configurable, con 10 % como predeterminado.
7. **Rastrojo vendido en pie.** Se confirma la decisión 4 del 2026-12-15: se registra como cosecha de subproducto («manzana de rastrojo») y se vende en Ventas, gravado con IVA (tarifa del régimen de la empresa, con su FEL) e ISR.
   - Si el ciclo ya cerró, rige `subproducto_tras_cierre`. Con `rechazar`, se vende directo en Ventas como otro ingreso, sin pasar por la bodega.
8. **Aviso de subproducto pendiente al cerrar** (agrónomo), criterio de CU-8.
   - Cuándo sale: el cultivo tiene subproductos y el ciclo no tiene ninguna cosecha de ellos.
   - El texto dice: «¿Ya salió el rastrojo? Si lo va a vender, regístrelo antes de cerrar».
   - Es un aviso, no un bloqueo. Se puede apagar por empresa con `cultivos.cierre.avisar_subproducto_pendiente` (encendido por omisión).
9. **Precio de referencia.** La ayuda del campo en el catálogo de productos del cultivo dice «precio en finca (lo que paga el comprador en la finca), no de mayorista». Se hace en CU-7c o en el paso del catálogo.
10. **Cita de la ley.** No se muestra en pantalla el artículo de la Ley de Actualización Tributaria sobre la consistencia del método hasta que el contador verifique su número en el texto oficial.

Por qué:
- Cumple la decisión 12 del 2026-12-14: se sigue al especialista con argumentos, y las correcciones que hace son contables (13.10, 13.19, 27.2).
- Es conservador con el dinero y los impuestos: tope en el valor neto también para el principal, deterioro separado del costo, y nada que adelante renta por omisión.
- No cambia cierres ni cosechas ya hechos. Fijar el método en el ciclo evita que un cambio de configuración recalcule o mezcle cortes ya registrados.
- Avisa en vez de bloquear donde el riesgo es bajo (rastrojo pendiente, falta de producción esperada).
- Donde hay dos prácticas, deja una opción por empresa (`costo_cero` y `otros_ingresos`); lo que la norma no deja elegir queda fijo.
- No se escala al dueño: no hay gasto ni nada irreversible, no se cambia una decisión suya (las decisiones 7 y 8 que se corrigen eran del representante) y los especialistas coinciden.

### CU-8 hecho (2026-12-15, servidor)

Migraciones `0042_cu8_cierres_de_ciclo` (tabla `cultivos.cierres_de_ciclo`, con RLS de empresa y localidad, sin `delete` y con el único vigente por ciclo) y `0043_cu8_renglones_para_cierre` (función `security definer` `cultivos.renglones_para_cierre(ciclo)`: lee las entradas de las cosechas vigentes con su valor de referencia y su costo provisional sin depender del alcance de bodegas del que cierra).

- **Cierre** (`POST /cultivos/ciclos/:id/cerrar`, permiso `cultivos.ciclos.cerrar`; ver el cierre `GET .../cierre` exige además `cultivos.costos.ver`). Costo conjunto final = costo real - pérdidas - costo de los subproductos; se reparte entre principal y coproductos por su valor de referencia copiado (cantidad por precio) con tope en el valor neto realizable (nunca por debajo del costo provisional); lo que no cabe es «deterioro posible» y no se carga. Los subproductos no se tocan. A Inventarios van dos órdenes `ajustar_costo_de_origen` por cierre, una por signo (`costo_adicional` y `rebaja_de_costo`), con `documentoDeOrigenId` = id del cierre. El auxiliar queda en cero con una fila `liquidacion`. Una formación no se cierra con esta ruta (`cierre_de_formacion`); un ciclo sin cosechas tampoco (`ciclo_sin_cosecha`).
- **Fecha del cierre**: hoy, `fecha`, `enLaFechaDeLaUltimaCosecha` o `enLaFechaDelUltimoMovimiento`; se rechaza futura, anterior a la última cosecha o pérdida, con costos o cosechas de fecha del hecho posterior (`costos_posteriores_al_cierre`, con la lista; segunda revisión) o en un período cerrado de Contabilidad o Inventarios.
- **Reapertura** (`POST .../reabrir`, `cultivos.ciclos.reabrir`, con motivo): anula los documentos del ajuste, devuelve el saldo al auxiliar y deja el cierre en `revertido`; se puede volver a cerrar. Auditoría `cerrar` y `reabrir`.
- **Aviso** `subproducto_pendiente` (no bloquea; `cultivos.cierre.avisar_subproducto_pendiente`, empresa e instalación, `true` por omisión) y `deterioro_posible`.
- **Plantaciones**: `POST /cultivos/plantaciones/:id/iniciar-produccion` (entrega el saldo de la formación a Activos fijos, cierra el ciclo de formación; aviso `meses_de_formacion_distintos` con tolerancia de max(3, un cuarto de los meses esperados)), `.../anular-inicio` y `.../retirar` (baja el activo con causa `otra`); permisos `cultivos.plantaciones.iniciar-produccion` y `.retirar`; sin Activos fijos, `requiere_activos_fijos`. El auxiliar usa como `origen_id` de `traslado_a_activo` el id del activo (así se puede iniciar, deshacer e iniciar otra vez).
- **Inventarios**: la orden `ajustar_costo_de_origen` acepta `partes` opcionales (monto por movimiento de entrada) para respetar el reparto por valor de referencia dentro de un mismo documento de cosecha.
- Pruebas: dominio (`liquidacion-del-cierre.prueba.ts`), Inventarios (`ajustar-costo-de-origen.prueba.ts`), API (`cultivos-cierres.api.prueba.ts`, `cultivos-plantaciones-produccion.api.prueba.ts`) y privilegios.
- **Pendientes y decisiones del programador**: (1) CU-7f no está en la base: el cierre usa la configuración actual, no la copiada en el ciclo; (2) ~~la renta en porcentaje se valida al cerrar, sin ajuste automático~~ (viejo; el modo `automatico` revierte el exceso y devenga el faltante en la misma transacción, con auditoría: ver «CU-8: tercera revisión»); (3) ~~falta revisar la anulación de una cosecha con renta devengada~~ (hecho: `AnularCosecha` usa `revisorDeRenta()`); (4) la producción esperada de coproductos que cedió una división sigue sin devolverse al anular la división; (5) el reparto es por documento de inventario con `partes` y no hay prueba con subproducto cosechado antes del cierre en la API; (6) pantallas (CU-8c), carga inicial (CU-9) y Contabilidad (CU-CT) siguen pendientes.

### CU-8: hallazgos de la revisión (2026-12-15, servidor)

**Respuesta del representante del usuario (2026-12-15), CU-8: hallazgos de la revisión.**

1. **Tope en el valor neto.** El tope de cada renglón es su valor neto realizable, sin piso en el costo provisional. Si el costo final queda por debajo del provisional, sale como `rebaja_de_costo`; lo que no cabe se suma a `deterioroCentavos`. El deterioro queda en el auxiliar con su origen propio `deterioro_del_ciclo` (separado de `liquidacion`) y se guarda en el cierre. CU-CT lo llevará a una cuenta de gasto configurada por empresa. Prueba de dominio obligatoria: provisional mayor que el valor neto.
2. **Pérdida total.** Un ciclo con pérdidas y sin cosecha puede cerrarse; su saldo después de las pérdidas va a `deterioro_del_ciclo`. `ciclo_sin_cosecha` solo si no hay cosecha ni pérdida.
3. **AnularCosecha** usa `revisorDeRenta()`. Si sin esa cosecha lo devengado pasa del % por lo que queda cosechado (solo `a_la_cosecha`), se rechaza con `CosechaConRentaDevengada`: «Ya se devengó renta sobre esta cosecha: registre primero la cosecha corregida o anule o baje estos devengos», con la lista de devengos. Con `estimado_mensual_con_ajuste` no se revisa.
4. **Renta `estimado_mensual_con_ajuste` al cerrar.** Por cada contrato en porcentaje de las parcelas del ciclo, con o sin devengos: diferencia = % por lo cosechado en las parcelas del contrato menos lo devengado (cosechado nulo es 0, así todo lo devengado es exceso). *Exceso*: el cierre genera un devengo de ajuste negativo, en la misma transacción y antes de liquidar, valuado al valor unitario promedio de los devengos del contrato. *Faltante*: el cierre propone un devengo positivo por toda la diferencia; quien cierra puede bajarlo con motivo (auditado); nunca pasa del tope. El ajuste se muestra antes de confirmar, con los avisos, lleva la fecha del cierre y no modifica meses anteriores. Reabrir lo anula. El faltante o contrato sin devengo se valúa con la misma regla del devengo mensual, a la fecha del cierre (lo confirma el contador). Configuración `cultivos.renta_en_especie.ajuste_al_cerrar` = `automatico` (por omisión) o `exigir_manual` (rechaza el cierre mientras haya diferencia y lista los contratos); niveles cuenta y empresa, `auditada: true`. No hay «solo avisar».
5. **Reparto en dos niveles (NIIF 13.10).** Entre artículos por la suma de cantidad por precio copiado; dentro de cada artículo por cantidad en unidad base (mismo costo unitario). Un solo artículo se reparte por cantidad aunque no tenga precio. Con varios artículos y un precio faltante: primero el precio en finca que anota quien cierra (se guarda en el cierre), si no el del catálogo con el aviso `precio_de_referencia_del_catalogo`, si no se rechaza: «Anote el precio de referencia de X para repartir el costo». Nunca por costo provisional.
6. **IniciarProduccion** rechaza la fecha si hay labores, aplicaciones, cargos, asignaciones o cosechas del ciclo de formación posteriores a ella; el error las lista y dice «Pase estos movimientos a la campaña o elija una fecha posterior».
7. **CU-7f** se programa ahora en paralelo (no en este paso). CU-7f se une antes que CU-8 (respuesta del representante del 2026-12-16, hallazgos de CU-8); CU-7c ya está en main (sustituye la salida «si CU-7f se atrasa, CU-8 puede entrar primero…», que ya no sirve). Al unir, el cierre lee la configuración copiada en el ciclo.
8. **Anular una división:** el origen recupera la producción esperada del principal y los coproductos según la foto guardada en la auditoría de la división. Si cambió después de dividir, se conserva la actual y avisa: «La producción esperada del ciclo cambió después de la división; revísela».
9. **Pruebas requeridas** (dominio, casos de uso con dobles y API) de los puntos anteriores.

**Hecho en este paso**

- Migraciones `0044_cu8_ajustes_de_renta_y_deterioro` (tabla `cultivos.ajustes_de_renta_al_cerrar` con cantidad y monto con signo, cantidad propuesta y motivo; únicos cierre + contrato; origenes `deterioro_del_ciclo` y `ajuste_de_renta` del auxiliar; `precios_de_referencia` en el cierre; sin `update` ni `delete`) y `0045_cu8_renglones_con_cantidad` (la función `renglones_para_cierre` devuelve artículo, nombre y cantidad).
- Dominio: `reparto-proporcional.ts`, `liquidacion-del-cierre.ts` (dos niveles, tope sin piso, precios usados), `reglas-de-renta-al-cerrar.ts` y `ajuste-de-renta-al-cerrar.ts`.
- Casos de uso: `PrepararCierre` (flujo: leer, fecha, renta, totales ajustados, liquidar, avisos), `ProponerCierre` (`POST /cultivos/ciclos/:id/cierre/propuesta`, permiso `cultivos.ciclos.cerrar`, no escribe nada), `GuardarElCierre`, `DevolverAlCiclo` (reapertura), y en el cuerpo de cerrar `preciosEnFinca` y `ajustesDeRenta` (cantidad y motivo para bajar).
- Plantaciones: `FormacionConMovimientosPosteriores` (`movimientos_de_formacion_posteriores`). Cosechas: `AnularCosecha` revisa la renta. Divisiones: `FotosDeDivision` lee la auditoría y `RestaurarProduccionesEsperadas` devuelve la producción esperada.
- Pruebas: dominio (liquidación, reglas y ajuste de renta), casos de uso (`casos-uso-de-cierres.prueba.ts`, `casos-uso-de-cierres-renta.prueba.ts`, cosechas con renta, divisiones) y API (`cultivos-cierres.api.prueba.ts`, `cultivos-cierres-renta.api.prueba.ts`, `cultivos-cierres-alcance.api.prueba.ts`, `cultivos-plantaciones-produccion.api.prueba.ts`).

**Decisiones del programador**

- Los ajustes de renta no tocan `asignaciones` (sus checks de signo y el único por contrato y mes): tienen tabla propia atada al cierre y el origen `ajuste_de_renta` en el auxiliar; al reabrir dejan de contar.
- Valor del faltante: el pedido de quien cierra, si no el del último devengo, si no el precio de referencia del principal; sin valor se rechaza con `renta_sin_valor_para_ajustar`. Rubro: el del último devengo, si no el rubro «Arrendamiento», si no `renta_sin_rubro_para_ajustar`.
- `ajuste_al_cerrar` rige con `estimado_mensual_con_ajuste`; con `a_la_cosecha` el exceso rechaza el cierre y el faltante solo avisa.
- El ajuste no emite evento todavía (CU-CT).

**Pendientes para otros pasos**

- CU-7f se une antes que CU-8 (respuesta del representante del 2026-12-16, hallazgos de CU-8); CU-7c ya está en main; al unir, leer la configuración copiada en el ciclo.
- Pantallas del cierre (CU-8c): propuesta con ajustes, precios en finca, bajar el faltante con motivo, `exigir_manual`.
- CU-9 (saldos iniciales) y CU-CT (cuenta de gasto del deterioro configurada por empresa y evento del ajuste de renta).
- ~~Confirmación del `contador-guatemala` de la valuación del faltante o contrato sin devengo.~~ **Cumplida** (respuesta del 2026-12-15, tercera revisión, decisión 9).
- Prueba de API de anular división con y sin edición posterior de la producción esperada (hoy cubierta con dobles).

### CU-8: segunda revisión (2026-12-15, servidor)

**Respuesta del representante del usuario (2026-12-15), CU-8: segunda revisión (permisos de montos, formación perdida, contratos de renta, corte).**

Dictámenes. Los dos especialistas dan el veredicto «correcto con ajustes» y coinciden en los cuatro hallazgos.
- `contador-guatemala` se apoya en NIIF para las Pymes 2.36 (base de acumulación), 13.5, 13.8 y 13.10 (inventarios y costo conjunto), 17.27 y 17.28 (baja en cuentas), la sección 27 (deterioro) y la sección 34; en el Código de Comercio, art. 368; y en la LAT, art. 21 (pérdida comprobada deducible; el numeral está por confirmar) y art. 41 (costo de producción).
- `agronomo-guatemala` aporta la práctica: cafetales o papayas perdidos antes de producir, la renta «a medias» que se cobra por temporada y el curado del tabaco.

1. **Montos sin `cultivos.costos.ver` (S-3/S-4).**
   - En `POST .../cerrar` y `.../cierre/propuesta`, si quien cierra no tiene `cultivos.costos.ver` y manda `ajustesDeRenta[].valorUnitario` o `preciosEnFinca[].precio`, se responde 400 `monto_sin_permiso`.
   - La propuesta y la respuesta de cerrar muestran vacíos `valorUnitario` y los precios de referencia y en finca. Así no se puede deducir el monto que `cierreParaVer` oculta.
   - Bajar la **cantidad** de renta con motivo solo exige `cultivos.ciclos.cerrar`.
   - Sin el permiso se aplican solas las reglas acordadas. Para el valor de la renta: el del último devengo; si no hay, el precio de referencia (cambia en CU-5dec: punto 7 de la respuesta de CU-5de del 2026-12-23). Para los precios: el del catálogo, con el aviso `precio_de_referencia_del_catalogo`.
   - Si aun así falta un valor, se rechaza con este mensaje: «Falta el precio de referencia de X; lo debe anotar quien tenga permiso de ver costos».
   - Es una regla de permisos fija, sin configuración.
   - Pruebas de API: el rechazo y la vista vacía.

2. **Formación con pérdida total (corrige el código; el diseño ya lo decía en §3.6 punto 4 y §6.3).**
   - `CerrarCiclo` acepta un ciclo de formación si tiene pérdida total, es decir, si las pérdidas registradas cubren el 100 % del área del ciclo (`hayPerdidaTotal`).
   - Las pérdidas restan su parte. El resto del saldo va a `deterioro_del_ciclo` y el auxiliar queda en cero. No se crea ningún activo en Activos fijos.
   - Las cosechas a valor de referencia de la formación no cuentan como cosecha del cierre y no se tocan.
   - La plantación pasa a un estado final nuevo, **`perdida`**, con `fecha_de_retiro` igual a la fecha del cierre y la causa. Se usa un estado propio y no `retirada` porque deja más claro el historial de la parcela. Así lo recomienda el agrónomo.
   - La parcela queda libre. Si se resiembra todo el lote, es una plantación nueva.
   - Reabrir el cierre devuelve la plantación a `en_formacion`.
   - Sin pérdida total se sigue rechazando con `cierre_de_formacion`.
   - La prueba de `casos-uso-de-cierres.prueba.ts` (línea 88) se cambia. Falta una prueba de API: un cafetal en formación con pérdida total que se cierra y deja su saldo en `deterioro_del_ciclo`.
   - Sin configuración. La cuenta de gasto del deterioro va en CU-CT.
   - El acta de la pérdida (CU-AR) es el soporte fiscal y queda ligada al cierre para CU-CT.

3. **Contratos de renta en porcentaje al cerrar (corrige `revisor-de-renta-del-cierre`).**
   - Entran los contratos de las parcelas del ciclo cuya vigencia se cruza con la vida del ciclo, desde la siembra real hasta la última cosecha. Entran aunque hayan vencido, tengan o no devengos. La fecha del cierre ya no sirve para escogerlos.
   - La base del % de cada contrato son las cosechas de sus parcelas con fecha dentro de su vigencia. Un contrato que empieza después de la última cosecha tiene base 0 y no genera ajuste.
   - Si una cosecha no cae en ningún contrato y el ciclo sí tuvo uno, se carga al último contrato vencido antes de esa cosecha, con el aviso «La cosecha del [fecha] cae fuera del contrato X; revise si se prorrogó».
   - Quien cierra puede bajar el faltante **hasta 0** con motivo auditado. El aviso es «Renta no devengada por decisión de quien cierra». `cantidadADevengar` acepta 0.
   - Con `exigir_manual`, una baja expresa con motivo (hasta 0 inclusive) cuenta como diferencia resuelta. No obliga a devengar a otro contrato.
   - `cultivos.renta_en_especie.ajuste_al_cerrar` sigue igual, con `automatico` por omisión. No hay clave nueva.
   - Pruebas: un contrato nuevo que no cobra la cosecha anterior, un contrato vencido sin devengos que sí genera faltante, la baja a 0 y `exigir_manual` resuelto con una baja.
   - Pendiente para CU-CT, con el contador: el destino contable de la renta bajada a 0 (perdonada, pagada fuera del sistema o retirada del campo por el dueño).

4. **Corte del período (corrige `exigirFechaLibre`).**
   - La fecha del cierre se rechaza si hay cualquier movimiento del ciclo con fecha del hecho posterior: labores, aplicaciones, cosechas, pérdidas, cargos de depreciación, asignaciones de Compras y de Planilla, repartos y devengos de renta en especie.
   - Se usa `costos.movimientosDespuesDe(cicloId, fecha)`. El error trae la lista, igual que `IniciarProduccion` (decisión 6), con el mensaje «Hay costos después de la fecha elegida (curado, depreciación, renta…): cierre en una fecha posterior o pase esos movimientos a otro ciclo».
   - La propuesta devuelve `fechaSugerida`: la más tardía entre la última cosecha y el último movimiento, si su período está abierto.
   - Se agrega la opción `enLaFechaDelUltimoMovimiento`. `enLaFechaDeLaUltimaCosecha` se conserva, pero se rechaza con la lista si hay algo posterior.
   - Lo que la pantalla propone por omisión es configurable: `cultivos.cierre.fecha_sugerida` = `ultimo_movimiento` (por omisión) u `hoy`, en los niveles empresa y cuenta, pública. La regla del corte no se configura: es un principio contable (NIIF 2.36, 13.5 y 13.8).
   - Tabaco: ya está decidido en §22.4 que la cosecha se registra curada y clasificada. El curado entra antes de la cosecha y no bloquea el cierre.
   - Pruebas de API: un cargo de depreciación y un devengo de renta posteriores a la fecha pedida. Los dos deben rechazarse con la lista.
   - Recomendación para Compras y Planilla (se revisa en su paso, no aquí): que la asignación al ciclo lleve la fecha en que se prestó el servicio y no la de la factura.

5. **Pendiente para CU-CT, con el contador:** si una pérdida parcial grande en formación va a gasto en la fecha del hecho (como hoy) o si la resiembra se capitaliza. Mientras tanto queda como está.

No se escala al dueño: no hay gasto ni nada irreversible, no se cambia ninguna decisión suya y los especialistas coinciden.

**Hecho en este paso**

- Migraciones `0046_cu8_perdida_total_y_baja_de_renta` (estado `perdida` de la plantación con sus checks de inicio de producción y de retiro; la baja de la renta a cero se anota en `ajustes_de_renta_al_cerrar` con cantidad y monto cero) y `0047_cu8_cosechado_por_fecha` (función `security definer` `cultivos.cosechado_del_articulo_por_fecha`, lo cosechado de un artículo día por día).
- Dominio: `Plantacion.perderPorCompleto` y `deshacerPerdida`, `cosechas-por-contrato.ts` (a qué contrato cuenta cada cosecha: los que regían ese día o, si ninguno, el último vencido), `cantidadADevengar` acepta cero, y los errores `MovimientoPosteriorAlCierre` (ahora con la lista, código `costos_posteriores_al_cierre`), `MontoDelCierreSinPermiso` y `PrecioDeReferenciaSinPermiso`.
- Casos de uso: `FechaDelCierre` (elegir y sugerir), `permisos-del-cierre.ts`, `plantacion-del-cierre.ts` (perder y devolver la plantación, con auditoría), `PreparadorDelCierre` (formación con pérdida total) y el revisor de renta por vida del ciclo y vigencia de cada contrato.
- Parcelas: la orden `parcelas.contratos_en_especie_de_parcelas` acepta `hasta` (los contratos que rigieron algún día entre `fecha` y `hasta`, aunque hayan vencido o terminado).
- Configuración: `cultivos.cierre.fecha_sugerida` (`ultimo_movimiento` u `hoy`; cuenta y empresa; pública).
- Pruebas: dominio (`cosechas-por-contrato`, `plantacion`, `ajuste-de-renta-al-cerrar`, vigencia de contrato), casos de uso (`casos-uso-de-cierres-corte`, `-permisos`, `-formacion`, `-contratos`) y API (`cultivos-cierres-correcciones.api.prueba.ts`, `cultivos-cierres-formacion-perdida.api.prueba.ts`).

**Decisiones del programador**

- `hayPerdidaTotal` se calcula con la suma de las superficies afectadas de las pérdidas vigentes contra el área sembrada del ciclo (antes miraba un porcentaje de 100 en una sola pérdida).
- La baja a cero queda como una fila de `ajustes_de_renta_al_cerrar` con cantidad y monto cero y motivo (así queda auditada); no mueve el auxiliar y la reapertura no le hace fila contraria. Si no hay valor unitario de dónde sacarlo, se guarda el mínimo (una millonésima), porque la columna exige un valor positivo.
- Los contratos que ya tienen devengos en el ciclo entran aunque su vigencia no se cruce con la vida del ciclo, para poder revertir lo devengado de más.
- Sin `costos.ver`, el aviso `precio_de_referencia_del_catalogo` no dice el precio.
- `ultimoMovimiento` (que alimenta `fechaSugerida` y `enLaFechaDelUltimoMovimiento`) toma la mayor fecha entre las labores y aplicaciones y todo lo que `movimientosDespuesDe` considera.

**Pendientes para otros pasos**

- CU-CT: destino contable de la renta bajada a 0, gasto de la pérdida parcial en formación (fecha del hecho o capitalizar la resiembra), cuenta de gasto del deterioro y acta de la pérdida (CU-AR) ligada al cierre.
- CU-8c: mostrar `fechaSugerida`, el aviso de la cosecha fuera de contrato, la baja de la renta a cero y la vista sin valores ni precios; el estado `perdida` de la plantación ya está en el cliente.
- Compras y Planilla: que la asignación al ciclo lleve la fecha en que se prestó el servicio y no la de la factura.
- ~~Reabrir el cierre de una formación perdida no revisa que la parcela siga libre.~~ Resuelto en el servidor en la tercera revisión (no en CU-8c).

### CU-8: tercera revisión (2026-12-15, servidor)

**Respuesta del representante del usuario (2026-12-15), CU-8: hallazgos abiertos de la tercera revisión (montos en errores, contrato por parcela, reapertura con parcela ocupada).**

Dictámenes:
- **`seguridad`** confirma que el hallazgo de montos en `detalles` es una fuga (CWE-209, CWE-200, OWASP A01). Pide una lista de lo permitido y pruebas de API sin `costos.ver`. Sobre la reapertura con la parcela ocupada recomienda que «falle cerrado».
- **`contador-guatemala`** da el veredicto «correcto con ajustes».
  - La renta es una obligación de cada contrato sobre su inmueble y se evalúa por parcela (NIIF para las Pymes 2.36, 21.4 y 21.7).
  - Recomienda rechazar la reapertura con la parcela ocupada porque deja dos objetos de costo sobre la misma área (10.19 a 10.21).
  - No acepta recortar el costo conjunto en silencio (13.10).
  - Confirma el orden de valuación del faltante (21.7) y pide un aviso cuando el último devengo tenga más de 90 días.
  - Sin precio de referencia, el cierre debe avisar que no se revisó el valor neto (13.19 y 27.2 a 27.4).
  - Separa el deterioro del costo de ventas (13.20).
  - La estimación del deterioro no es deducible del ISR mientras no se realice. Solo son deducibles las pérdidas comprobadas: Decreto 10-2012, art. 21, num. 17. El literal del art. 23 queda por confirmar.
- **`agronomo-guatemala`** da el veredicto «correcto con ajustes».
  - La tierra se renta por lote y por dueño, y es común levantar la cosecha después de vencido el trato.
  - Reabrir un ciclo anual es una corrección contable cuando el cultivo viejo ya no está en el campo. Por eso lo permite con fechas reales, y avisa si hay traslape porque la siembra en relevo es legítima.
  - Una formación perdida no se reabre si ya hay otra plantación en la parcela.
  - Pide una prueba de papaya en producción sin Activos fijos y que la propuesta devuelva `fechaSugerida` aunque hoy se rechace.

Decisiones:

1. **Errores sin montos (S-3/S-4).**
   - `RentaPasaDeLaCosechaAlCerrar`, `CosechaConRentaDevengada` y `RentaPorAjustarAlCerrar` arman sus `detalles` con una **lista de lo permitido**. Solo llevan `contratoId`, `porcentaje`, `tope` y `devengado` (cantidades) y `devengos[]` con `asignacionId`, `mes` y `cantidad`.
   - No se usa `...` sobre objetos de dominio dentro de un error. Si la pantalla necesita montos, los pide en una consulta que exija `cultivos.costos.ver`.
   - Pruebas de API:
     - Dos pruebas sin `costos.ver`, una por cada error: el cuerpo del 409 no contiene `montoCentavos`, `valorUnitario` ni `valorDeCatalogo`.
     - Una prueba con el permiso.
   - Prueba de dominio: construir cada error con campos de más y comprobar que no salen en `detalles`.
   - Fijo, sin configuración: es la regla de permisos ya acordada.
2. **«Fuera de contrato» por parcela.**
   - Para cada parcela, la cosecha del día, prorrateada por área, cuenta para los contratos **de esa parcela** que rigen ese día.
   - Si ninguno rige, se carga al último contrato vencido **de esa misma parcela**, con el aviso «La cosecha del [fecha] cae fuera del contrato X (parcela P); revise si se prorrogó».
   - Un contrato de varias parcelas se evalúa parcela por parcela.
   - Una parcela que nunca tuvo contrato (tierra propia) da base 0 y no genera aviso.
   - Una cosecha anotada al ciclo entero en un ciclo de varias parcelas se reparte entre ellas por su **área sembrada**. El reparto se dice en la propuesta.
   - No hay clave nueva: siguen `cultivos.renta_en_especie.ajuste_al_cerrar` y la baja hasta 0 con motivo.
   - Pruebas de dominio y de API: dos parcelas, con A vigente y B vencida el 31/10 y una cosecha del 15/11. B debe tener base mayor que 0 y su aviso.
   - Pendiente que no bloquea: `abogado-laboral-guatemala` (o quien vea lo civil) cita el artículo de la prórroga del arrendamiento en el Código Civil (Decreto-Ley 106). La regla solo avisa.
3. **Reabrir con la parcela ocupada.** La regla es del servidor y va en este paso, no en CU-8c.
   - **Ciclo anual:**
     - La ocupación del ciclo reabierto se mide con sus **fechas reales**: de la siembra a la fecha del cierre que se revierte, no a `fechaDeCosechaEsperada`.
     - Con esas fechas pasa por el mismo `validador-de-area-sembrada` que se exige al sembrar. Si pasa, se reabre. Si hay traslape permitido (relevo), sale el aviso «La parcela P ya tiene el ciclo X desde [fecha]».
     - Si no pasa (el área quedaría doble), se rechaza con un 422 `parcela_ocupada_al_reabrir`, con la lista de ciclos y plantaciones que la ocupan.
     - Mientras está reabierto:
       - No cuenta como ocupante después de la fecha del cierre revertido, ni para el validador ni para los prorrateos por superficie (renta, depreciación).
       - Rechaza labores, aplicaciones, cosechas y cargos con fecha del hecho posterior a la siembra del ciclo o la plantación que ocupa ahora la parcela.
   - **Formación `perdida`:** si la parcela ya tiene otra plantación, se **rechaza siempre** con «La parcela P ya tiene la plantación X sembrada el [fecha]; anule o ajuste esa siembra antes de reabrir». Es una regla física del terreno y es fija.
   - **Configuración:** `cultivos.cierre.reabrir_con_parcela_ocupada`.
     - Valores: `por_fechas_reales` (por omisión) o `rechazar` (rechaza toda reapertura de un anual si la parcela tiene otro ciclo o plantación posterior).
     - Niveles cuenta y empresa, `auditada: true`.
   - Pruebas de API:
     - Anual con un ciclo posterior: se reabre con aviso y rechaza un movimiento posterior.
     - Anual con área doble: se rechaza.
     - Formación perdida con plantación nueva: se rechaza.
     - Con `rechazar`.
   - Se confirma que la reapertura deja su auditoría `reabrir` con el estado anterior y que exige `cultivos.ciclos.reabrir`.
4. **Costo conjunto negativo.** Se quita el `Math.max(0, …)`. Antes de guardar se comprueba que lo ajustado más el deterioro sea igual al saldo. Si no da, se rechaza con «El costo de los subproductos o lo anulado pasa del costo del ciclo; revíselo antes de cerrar». Fijo (13.10).
5. **Baja de la renta a cero.** `valor_unitario` acepta 0 cuando la cantidad es 0. Se cambia el check en una migración nueva y no se guardan millonésimas. Fijo.
6. **Propuesta con período cerrado.** `ProponerCierre` devuelve `fechaSugerida` aunque la fecha por omisión se rechace, junto con el motivo del rechazo.
7. **Prueba obligatoria:** cierre de un ciclo `productivo` (papaya con cortes) sin Activos fijos, por API.
8. **Modo `automatico`.** **Corrige** (decisión 4 de la primera respuesta): revierte el exceso y devenga el faltante en la misma transacción, con auditoría. El pendiente «es solo validación» quedó viejo y se borra. La conexión de `revisorDeRenta()` a `AnularCosecha` ya está hecha.
9. **Valuación del faltante.**
   - Queda **cumplida** la confirmación del contador del pendiente de la primera revisión. El orden es: lo que anota quien cierra, luego el último devengo y al final el precio de referencia.
   - En CU-8c, si el último devengo tiene más de N días, la pantalla propone el precio en finca de la cosecha más reciente (o el de referencia vigente hoy: el catálogo no guarda historial; corregido el 2026-12-21, decisión 3 de «CU-8c: hallazgos de la revisión de Opus, tercera vuelta»), editable, con el aviso «El último devengo es del mes de [mes aaaa]; revise el valor».
   - Configuración: `cultivos.renta_en_especie.dias_para_devengo_antiguo` = 90 por omisión, en los niveles empresa y cuenta.
10. **Aviso sin precio.** Un solo artículo sin precio de referencia con costo da el aviso fijo `sin_precio_para_valor_neto` («Sin precio para revisar el valor neto»). No bloquea y va en CU-8c o CU-10.
11. **Para CU-CT:**
    - Presentar por separado el deterioro de las unidades ya vendidas (costo de ventas) y el resto (deterioro del inventario).
    - El deterioro va a una cuenta configurable por empresa con tratamiento fiscal «no deducible» o diferencia temporaria. Las pérdidas con acta (CU-AR) van a una cuenta deducible.
12. **Orden.** Se mantiene la decisión 7: CU-7f se une antes que CU-8 (respuesta del representante del 2026-12-16, hallazgos de CU-8); CU-7c ya está en main. Al unir el cierre lee la configuración copiada en el ciclo.

Por qué:
- Se siguen los especialistas que traen argumentos. Lo contable queda fijo (14 al 21, 13.10).
- Donde el agrónomo y el contador no coincidían, se protege el control (no hay área doble ni prorrateos cruzados) sin cerrar la corrección habitual del trabajo diario (tabaco y luego milpa el mismo año).
- El predeterminado es razonable y deja una opción por empresa para la que quiera ser más estricta.
- No cambia cierres ni registros ya hechos.

No se escala al dueño: no hay gasto ni nada irreversible, no se cambia una decisión suya y el desacuerdo se resolvió con una opción configurable que no tiene riesgo legal.

**Hecho en este paso**

- Migración `0048_cu8_reapertura_y_baja_de_renta`: columna `cultivos.ciclos.fecha_de_cierre_revertido` (la fecha del cierre que se revirtió; se llena al reabrir y se borra al cerrar otra vez; entra a las columnas actualizables de `cultivos.ciclos`) y el check de `valor_unitario` de los ajustes de renta, que acepta 0 cuando la cantidad es 0 (la baja a cero guarda `0.000000`).
- Errores de renta con lista de lo permitido (`datosPermitidosDeRenta` en `errores-de-cierres.ts`); prueba de dominio `errores-de-renta-sin-montos.prueba.ts` y de API `cultivos-cierres-errores-sin-montos.api.prueba.ts` (sin `costos.ver`, dos errores, y con el permiso).
- `cosechadoDelContrato` evalúa parcela por parcela (cosecha repartida por área sembrada, que dice el aviso `cosecha_repartida_por_area`; el aviso `cosecha_fuera_de_contrato` nombra el contrato y la parcela). Pruebas: dominio, casos de uso y `cultivos-cierres-contrato-por-parcela.api.prueba.ts`.
- Reapertura: `ComprobadorDeReapertura` (mismo `ValidadorDeAreaSembrada`, con las fechas reales; `parcela_ocupada_al_reabrir` con la lista de ocupantes, `plantacion_nueva_en_la_parcela` para la formación perdida, `reapertura_con_parcela_ocupada` con `rechazar`); la respuesta de `POST .../reabrir` pasa a `{ cierre, avisos }` como la de cerrar (aviso `parcela_con_otro_ocupante`). Los ciclos reabiertos ocupan hasta `least(fecha de cosecha esperada, fecha del cierre revertido)` en el validador y salen de los repartos de los meses posteriores. `Ciclo.exigirHechoAnteriorAlOcupanteNuevo` rechaza (`hecho_posterior_a_la_nueva_siembra`) labores, aplicaciones, cosechas, pérdidas, asignaciones y cargos de depreciación con fecha posterior a la siembra de quien ocupa ahora la parcela. Configuración `cultivos.cierre.reabrir_con_parcela_ocupada` (cuenta y empresa, auditada). Pruebas: `casos-uso-de-cierres-reapertura.prueba.ts`, `ciclo.prueba.ts` y `cultivos-cierres-reapertura-parcela.api.prueba.ts` (más la formación perdida en `cultivos-cierres-formacion-perdida.api.prueba.ts`).
- Costo conjunto negativo: `CostoConjuntoNoCuadra` (`costo_conjunto_no_cuadra`) y la comprobación de que lo ajustado más el deterioro es el saldo (`cuadre-de-la-liquidacion.ts`).
- `ProponerCierre`: si la fecha pedida o la de hoy se rechaza (período cerrado, costos posteriores, anterior a la última cosecha), responde 200 con `fechaSugerida`, el `rechazoDeFecha` (código, mensaje y detalles) y los montos y avisos vacíos.
- Aviso `sin_precio_para_valor_neto` (un solo artículo sin precio de referencia y con costo) en el cierre y la propuesta.
- Configuración `cultivos.renta_en_especie.dias_para_devengo_antiguo` (90, empresa y cuenta, pública), declarada para CU-8c.
- Prueba de API del cierre de un ciclo `productivo` (papaya con cortes) sin Activos fijos: `cultivos-cierres-productivo.api.prueba.ts`.

**Decisiones del programador**

- La respuesta de reabrir cambia de forma (`{ cierre, avisos }`) porque el aviso de traslape tiene que viajar; el cliente de Cultivos todavía no la usa (CU-8c).
- Un ciclo de clase `campana` no se revisa al reabrir: su parcela es de su plantación. Los de clase `productivo` se tratan como anuales.
- Con un contrato de varias parcelas la cosecha tardía da un aviso por parcela.
- Con `rechazar`, «posterior» es una plantación vigente o un ciclo abierto cuya siembra es posterior a la del ciclo que se reabre.
- El aviso nombra la parcela por su nombre en Parcelas; si quien cierra no la ve, por su identificador.
- Quien cierra una pérdida total con renta ya devengada que luego se revierte puede toparse con `costo_conjunto_no_cuadra` si las pérdidas ya incluían esa renta: se anula y se vuelve a registrar la pérdida.

**Pendientes para otros pasos**

- CU-8c: mostrar `rechazoDeFecha`, los avisos de la reapertura, el aviso `sin_precio_para_valor_neto`; proponer el precio en finca cuando el último devengo pase de `dias_para_devengo_antiguo` (decisión 9), con el aviso «El último devengo es de [fecha]; revise el valor».
- CU-CT: separar el deterioro de lo ya vendido (costo de ventas) del resto, y llevarlo a una cuenta por empresa con tratamiento fiscal «no deducible» o diferencia temporaria; las pérdidas con acta (CU-AR) van a una cuenta deducible.
- CU-7f se une antes que CU-8 (respuesta del representante del 2026-12-16, hallazgos de CU-8); CU-7c ya está en main; al unir, el cierre lee la configuración copiada en el ciclo.
- Citar el artículo de la prórroga del arrendamiento en el Código Civil (Decreto-Ley 106) y confirmar el literal del art. 23 de la LAT (no bloquea).

### CU-8: cuarta revisión, reapertura (2026-12-15, servidor)

**Respuesta del representante del usuario (2026-12-15) a los hallazgos de la revisión de CU-8 (reapertura)**

Resumen de los dictámenes:
- **contador-guatemala:** los dos hallazgos son errores contables.
  - Hallazgo 2: es un error de corte de período (NIIF para las Pymes 2.36, 13.5, 13.8 y 27.2 a 27.4; Código de Comercio, art. 368). La reversa de un cierre va en la fecha del cierre, no en la de la anulación.
  - Hallazgo 1: anular el inicio de producción dice que ese inicio no ocurrió. La formación sigue acumulando su costo (17.10, 13.8 y 13.10) y sigue ocupando la parcela.
  - Las dos reglas son fijas. Recomienda avisar, sin rehacerlos, de los repartos ya hechos sin la plantación.
- **agronomo-guatemala:**
  - Hallazgo 1: la formación nunca dejó el terreno, así que el corte por cierre revertido corresponde solo a los ciclos anuales. Pide además validar la reapertura de una formación `perdida` contra un ciclo anual posterior que ocupe toda el área, que es el caso común de papaya perdida y luego milpa.
  - Hallazgo 2: es del contador. Confirma que el caso de prueba (cerrar en diciembre, reabrir en enero y volver a cerrar en diciembre) es real y frecuente.

Decisiones:

1. **Fecha de la reversa al reabrir.**
   - Las filas contrarias de la liquidación, del `deterioro_del_ciclo` y de los `ajuste_de_renta` llevan la **fecha del cierre que se revierte** (`vigente.fecha`). Aplica en `reabrir-ciclo.ts` y en `devolver-al-ciclo.ts`.
   - La fecha de hoy queda solo como fecha de registro, en la auditoría y en la marca de revertido.
   - No hay riesgo de fechar en un período cerrado, porque §3.6, punto 6, ya exige que el período esté abierto en Contabilidad y en Inventarios.
   - Es **fijo, sin configuración**: es un principio de corte, igual que la decisión 4 de la segunda respuesta.
   - Se anota en §5 y §9: «Excepción: la reapertura de un cierre revierte en la fecha del cierre que se revierte, no en la de la anulación».
   - Nota para CU-CT: la póliza que revierte un cierre se contabiliza con la fecha del cierre, igual que el evento `CicloReabierto`.
   - Pruebas de API:
     - Cerrar en M, reabrir con el reloj en M+1 y volver a cerrar en M. Al último día de M, el auxiliar tiene saldo 0 y el deterioro cuenta una sola vez.
     - Variante: reabrir en M+1 sin volver a cerrar. Al cierre de M, el auxiliar muestra el costo en proceso, sin liquidación ni deterioro.

2. **Alcance del corte por `fecha_de_cierre_revertido`.**
   - Aplica **solo a los ciclos anuales y productivos** que se reabren con `ReabrirCiclo`.
   - Anular el inicio de producción y reabrir una formación `perdida` dejan el ciclo de formación como si no se hubiera cerrado: sin fecha de corte (`fecha_de_cierre_revertido` en null), en los repartos de la bolsa (renta, depreciación) y ocupando la parcela, con `ocupanteNuevoDesde` sin calcular.
   - Para el código hay dos caminos: que `Ciclo.reabrir` reciba si guarda la fecha del corte, o una operación propia para deshacer el cierre de una formación.
   - Es **fijo**, por la norma (NIIF para las Pymes 17.10 y 13.8) y por el terreno. `cultivos.cierre.reabrir_con_parcela_ocupada` sigue aplicando solo a los ciclos anuales.
   - Pruebas:
     - Anular el inicio de producción de una papaya y repartir la renta y la depreciación del mes siguiente: la formación recibe su parte.
     - La misma prueba con una formación `perdida` que se reabre.

3. **Formación `perdida` con un ciclo anual posterior.**
   - Además del rechazo fijo cuando hay otra plantación (decisión 3 de la tercera revisión), la reapertura pasa por el mismo `validador-de-area-sembrada`, con ocupación continua y sin corte.
   - Si el área quedaría doble, se rechaza con el 422 `parcela_ocupada_al_reabrir` y la lista de ocupantes.
   - Si hay área libre o el cultivo va intercalado, se acepta con el aviso `parcela_con_otro_ocupante`.
   - Es **fijo**, por ser una regla física del terreno. Amplía la decisión 3 y no la cambia.
   - Prueba: formación `perdida` con milpa posterior en toda el área; la reapertura se rechaza.

4. **Repartos ya hechos sin la plantación.**
   - Al reabrir una formación `perdida`, o al anular un inicio de producción, si hay repartos de la bolsa entre la fecha del cierre y la de hoy que no incluyeron el ciclo de formación, la respuesta lleva el aviso `repartos_sin_la_plantacion`: «Los repartos de mm/aaaa a mm/aaaa no incluyeron esta plantación; anúlelos y vuelva a repartir si corresponde».
   - **No se rehacen en automático**, porque otros ciclos pueden estar cerrados.
   - Es fijo y solo es un aviso; no bloquea.

Por qué:
- Se siguen los especialistas, que coinciden y traen argumentos. Lo contable y lo físico quedan fijos, como ya se decidió para el corte (decisión 4 de la segunda respuesta) y para la formación con otra plantación (decisión 3 de la tercera revisión).
- No se cambian reportes ni repartos ya hechos: solo se avisa.
- El trabajo diario («componer diciembre» en enero) queda bien fechado.

No se escala al dueño: no hay gasto, nada es irreversible, no se cambia una decisión suya y los especialistas coinciden.

**Hecho (servidor)**
- `Ciclo.reabrir({ conCorte })`: `AnularInicioDeProduccion` y `ReabrirCiclo` de una formación pasan `conCorte: false`; los ciclos anuales y productivos conservan `fecha_de_cierre_revertido`. Sin migración.
- `ReabrirCiclo` y `devolverAlCiclo` fechan las filas contrarias con `vigente.fecha`; hoy queda solo en `marcarRevertido`.
- `ComprobadorDeReapertura`: la formación se mide con ocupación continua (sin `hasta`) por el mismo validador del área.
- Aviso `repartos_sin_la_plantacion` (puerto `RepartosSinElCiclo`, `repartos-sin-el-ciclo.drizzle.ts`). `anular-inicio` ahora responde `{ plantacion, avisos }`, como `iniciar-produccion`.
- Pruebas: dominio, casos de uso, `cultivos-cierres-reapertura-fecha.api.prueba.ts` y `cultivos-cierres-formacion-reabierta.api.prueba.ts`.
- **Pendientes:** CU-8c debe mostrar el aviso `repartos_sin_la_plantacion` y leer `avisos` de `anular-inicio`; CU-CT: la póliza de reversa de un cierre lleva la fecha del cierre. (La fila `traslado_a_activo` de anular el inicio ya no va con `max(hoy, inicio)`: ver «CU-8: revisión del 2026-12-16».)

### CU-7c hecho (2026-12-15, cliente)

Pantallas nuevas; el único cambio del servidor es la lista de `GET /cultivos/catalogos` para quien cosecha (ver la respuesta al final), sin migraciones:

- **Registrar cosecha** (`/cultivos/campo/cosecha`, permiso `cultivos.cosechas.crear`; botón «Cosecha» en Campo): ciclo (solo los en curso, por nombre), fecha, bodega (si hay una sola, se propone), y un renglón por producto con calidad, método de medición (báscula, volumen, conteo, estimado), cantidad o, por volumen, volumen en m³ y densidad en t/m³ (se ve el peso en toneladas mientras se escribe), merma normal propuesta desde el producto, humedad y boleta («Más datos»). «Otra calidad de este producto» agrega un renglón con el mismo producto y método. Al guardar se ven los avisos del servidor (`carencia`, `subproducto_sin_saldo`, `subproducto_importante`, `coproducto_sin_produccion_esperada`, `sin_produccion_esperada`) tal como los manda, y «Otra igual». El error `subproducto_de_ciclo_cerrado` abre la guía del subproducto con el ciclo cerrado (corregida el 2026-12-15, ver la respuesta al final).
- **Registrar pérdida** (`/cultivos/campo/perdida`, `cultivos.perdidas.crear`): ciclo, fecha, causa (por nombre, «Otra» al final y pide el detalle), parcelas afectadas (toda la parcela sembrada por omisión, o solo una parte en la unidad de la empresa), porcentaje del costo del ciclo o, con `costos.ver`, un monto, y el soporte con su referencia. Muestra el aviso `perdida_sin_acta` al guardar.
- **Listas** de Cosechas y Pérdidas (Operación; filtros de ciclo, localidad y fechas, tarjetas, anulación con resumen de lo que pasa y motivo) y, en la ficha del ciclo, las pestañas **Cosechas**, **Pérdidas** y **Producción esperada** (con botones para registrar con el ciclo ya elegido).
- **Producción esperada** por coproducto del ciclo: una fila por coproducto (los que no cuentan en la producción, del destino del ciclo o sin destino), guardar la lista completa (vacío = quitar), «Deshacer cambios» y Excel (`cultivos.ciclos.exportar` e `.importar`). Solo se edita con el ciclo abierto.
- La ayuda del precio de referencia del producto del cultivo dice «Precio en finca (lo que paga el comprador en la finca), no de mayorista».

Decisiones del programador (revisar):

1. Los avisos son los textos del servidor; el cliente no calcula ninguna regla. Por eso el aviso `subproducto_importante` sobre el valor neto (decisión 6 del 2026-12-15) llega con CU-7f/servidor: la pantalla ya lo muestra, sea cual sea su texto.
2. Los productos para elegir salen de `GET /cultivos/catalogos` (`productosDeCiclos`: los del destino del ciclo o sin destino, sin precios ni costos). **Corregida el 2026-12-15** (decisión 1 de la respuesta del representante): ya no hacen falta `cultivos.ciclos.ver` ni `cultivos.cultivos.ver`; basta `cultivos.cosechas.crear` o `cultivos.perdidas.crear`.
3. La cantidad se escribe en la unidad base del artículo (como manda el servidor); la ayuda lo dice. El peso por volumen solo se muestra en toneladas.
4. Solo se ofrecen ciclos «en curso» para cosechar y pérdidas; la pestaña del ciclo muestra «Registrar cosecha» solo en curso.
5. La pérdida en monto solo se ofrece con `cultivos.costos.ver` (el servidor también lo exige).
6. Producción esperada y Excel están en la ficha del ciclo (administración); las cosechas y pérdidas son operación y no traen Excel.

Pendiente:

- **Ayuda de `otros_ingresos`** (advertencia del 31 de diciembre) y **aviso `subproducto_importante` en valor neto**: pendientes con dueño en la fila **CU-7f** de la tabla de pasos. No hay pantalla propia de esa configuración en este paso.
- **Pérdidas con parcelas:** resuelta con la respuesta «Registrar pérdida sin `cultivos.ciclos.ver`» (abajo); el monto sigue pidiendo `cultivos.costos.ver`.
- Cuando CU-7f cambie los avisos (`subproducto_importante` sobre el valor neto), revisar que sus textos sigan cabiendo en el cuadro de avisos.
- El artículo de la Ley de Actualización Tributaria no se muestra (el contador debe verificar el número).
- Pruebas de punta a punta en el navegador (`pruebas-qa`) de las pantallas nuevas.

#### Respuesta del representante del usuario (2026-12-15): hallazgos de la revisión de CU-7c

**Resumen de los dictámenes**

*Agrónomo.* Los cuatro hallazgos tienen razón.
- En la finca, la cosecha la anota el pesador, el bodeguero o el caporal de corte, que no debe ver labores ni costos.
- El rastrojo y la papaya de rechazo pueden tener costos de venta del 20 al 50 % del precio (es su opinión). Por eso el aviso en valor bruto exagera.
- Recomienda unir CU-7c junto con CU-7f.
- Pide ofrecer los ciclos cerrados de los últimos 90 días (configurable), solo para subproductos, con la guía al elegir el ciclo. En Pérdidas, nunca ciclos cerrados.
- Para CU-8: el tabaco se clasifica en la galera semanas después del corte.

*Contador.*
- Hallazgo 1: es un error de permisos (segregación de funciones). Se corrige entregando solo el id, el nombre y el estado del ciclo, sin saldos ni costos. El monto de la pérdida sigue pidiendo `cultivos.costos.ver`.
- Hallazgo 2: la NIIF para las Pymes 13.10 mide el subproducto al valor neto realizable, así que el aviso debe ir en valor neto en el numerador **y** en el denominador (`valor_cosechado_del_ciclo` neto; `costos_de_venta_estimados` nulo cuenta como 0). El riesgo de dejarlo en bruto es bajo (el aviso sale de más) y no frena la unión, pero el pendiente debe tener dueño en CU-7f. Lo mismo con la ayuda de `otros_ingresos`.
- Hallazgo 3: unir CU-7c antes de CU-7f no crea errores contables si CU-7f va antes de CU-8 y antes de que una empresa real registre cosechas.
- Hallazgo 4: el enlace «Registrar como entrada en Inventarios» es incorrecto tal como está. A precio de mercado equivale a `otros_ingresos` sin su configuración ni su advertencia. Contra el costo del ciclo cambia un cierre ya hecho. Con `rechazar`, lo único coherente es entrar a costo cero o vender directo en Ventas. Propone la guía en la ficha del ciclo cerrado ahora (B) y los ciclos cerrados en Registrar cosecha con CU-7f (A).

**Decisiones**

1. **Quien solo cosecha o registra pérdidas.** `cultivos.cosechas.crear` o `cultivos.perdidas.crear` bastan para que `GET /cultivos/catalogos` entregue:
   - los ciclos abiertos (id, nombre y estado), sin saldos ni costos;
   - los productos del cultivo de cada ciclo (los del destino del ciclo o sin destino).

   Ya no hacen falta `cultivos.ciclos.ver` ni `cultivos.cultivos.ver`; esto corrige la decisión 2 del programador. Se hace **en CU-7c**, antes de unir:
   - en `servidor/src/modulos/cultivos/http/catalogos.rutas.ts`;
   - con una prueba de API con un rol que solo tiene `cultivos.cosechas.crear` y otro que solo tiene `cultivos.perdidas.crear`.

   El monto de la pérdida sigue pidiendo `cultivos.costos.ver`. No es configurable: es una regla de permisos y cada empresa arma sus roles.

2. **Aviso `subproducto_importante` en valor neto y ayuda de `otros_ingresos`.** Los dos se anotan en la fila **CU-7f**:
   - El aviso se calcula con el valor neto del subproducto dividido entre el valor cosechado del ciclo, también neto de los costos de venta de cada renglón. Un `costos_de_venta_estimados` nulo cuenta como 0.
   - No se agrega un campo nuevo: `costos_de_venta_estimados` ya existe por producto del cultivo, y su ayuda dice «costo estimado de venta por unidad».
   - El umbral `cultivos.cosechas.umbral_subproducto_importante` sigue en 10 % por omisión, de nivel cuenta y empresa. Es una convención de la práctica, no de la ley.
   - La ayuda de `otros_ingresos` lleva la advertencia del 31 de diciembre, sin citar el artículo (decisión 10).

   En la tabla de §16, CU-7c pasa a **«Hecho con pendientes»**.

3. **Orden CU-7c / CU-7f.** Se aprueba unir CU-7c antes que CU-7f. Esto corrige la decisión 4 del 2026-12-15 («antes de CU-7c o junto con él»), que era del representante. Condiciones, que se anotan en la fila CU-7f:
   - (a) CU-7f se une antes de CU-8;
   - (b) CU-7f se une antes de que una empresa real registre cosechas;
   - (c) la migración de CU-7f llena las columnas de configuración copiada en los ciclos que ya tienen cosechas, con la configuración vigente al migrar.

4. **Subproducto con el ciclo cerrado.**
   - **En CU-7c (ahora, solo cliente):**
     - La pestaña **Cosechas** de un ciclo cerrado muestra la guía «¿Salió el rastrojo después del cierre?». Según `cultivos.cosechas.subproducto_tras_cierre`, la guía ofrece:
       - con `rechazar`: (1) vender directo en Ventas como otro ingreso, sin pasar por la bodega, gravado con IVA e ISR; (2) entrada en Inventarios **a costo cero**, solo con `inventarios.entradas.crear`, y el texto lo dice de forma expresa;
       - reabrir el ciclo: se agrega como tercer camino cuando exista (CU-8), si el período está abierto y la persona tiene el permiso.
     - En Registrar cosecha, bajo el selector de ciclo, va el enlace «¿Busca un ciclo ya cerrado?», que abre la misma guía. Así el pesador la encuentra donde la busca.
     - El mensaje fijo del error `subproducto_de_ciclo_cerrado` se corrige igual: «a costo cero» y la venta directa.
   - **En CU-7f (servidor y cliente, anotado en su fila):**
     - El mensaje del servidor de `subproducto_de_ciclo_cerrado` (decisión 6 del 2026-12-14) dice «entrada a costo cero» y ofrece la venta directa.
     - Cuando la empresa tenga `costo_cero` u `otros_ingresos`, Registrar cosecha también ofrece ciclos cerrados:
       - en un grupo «Cerrados (solo subproductos)»;
       - solo los que cerraron hace hasta N días, con la clave nueva `cultivos.cosechas.dias_subproducto_tras_cierre`, de nivel cuenta y empresa, **90 por omisión**;
       - al elegir uno, solo se ofrecen los productos con papel de subproducto.
     - Con `rechazar` no se ofrecen; queda la guía.
   - **Pérdidas:** nunca se ofrecen ciclos cerrados. Es fijo: el costo ya se repartió.
   - **Nota para la fila CU-8:** en el tabaco, el ciclo no debe cerrarse antes de registrar las calidades del principal (se clasifica en la galera al terminar el curado). Se suma un aviso al cerrar, parecido al de subproducto pendiente (decisión 8 del 2026-12-15), apagable por empresa.

**Por qué**
- Se sigue a los especialistas cuando dan argumentos (criterio del dueño).
- Permisos por acción y trabajo diario real: quien pesa no debe recibir la administración del ciclo ni ver costos.
- Lo conservador con los impuestos: ninguna entrada a precio de mercado después del cierre por omisión, porque adelantaría renta.
- No se cambian cierres ya hechos.
- No se frena un paso por falta de clientes, siempre que CU-7f llegue antes de que existan.
- Lo que es práctica de cada empresa (umbral, ventana de días, valor tras cierre) queda configurable; lo que la norma no deja elegir (Pérdidas sin ciclos cerrados) queda fijo.
- No se escala al dueño: no hay gasto ni nada irreversible, no se cambia una decisión suya, y los especialistas coinciden en lo de fondo. En el orden solo difieren en preferencia, y los dos aceptan la salida elegida.

**Hecho en CU-7c con esta respuesta:** decisión 1 (`catalogos.rutas.ts`, `productosDeCiclos` en las listas para elegir, prueba `cultivos-catalogos-de-cosecha.api.prueba.ts` con un rol que solo cosecha y otro que solo registra pérdidas); decisión 4, parte de CU-7c (guía `GuiaDeSubproductoTrasCierre` en la pestaña Cosechas del ciclo cerrado y enlace «¿Busca un ciclo ya cerrado?» en Registrar cosecha; para que la guía siga la configuración, `cultivos.cosechas.subproducto_tras_cierre` pasa a `publica`). Decisiones 2 y 3 y el resto de la 4: anotadas en las filas CU-7f y CU-8.

#### Respuesta del representante del usuario (2026-12-15): Registrar pérdida sin `cultivos.ciclos.ver` (revisión de CU-7c)

**Hallazgo (medio).** La decisión 1 de la respuesta anterior (2026-12-15) dice que basta `cultivos.perdidas.crear` para registrar una pérdida. Pero la pantalla saca las parcelas afectadas de `apiCiclos.obtener`, que pide `cultivos.ciclos.ver`. Quien solo registra pérdidas ve «Su usuario no puede ver los ciclos…» y no puede guardar, porque hay que marcar al menos una parcela (`parcelas.min(1)`). La prueba `cultivos-catalogos-de-cosecha.api.prueba.ts` solo revisa el catálogo, no el flujo completo.

**Resumen del dictamen**

*Agrónomo.* El hallazgo tiene razón. Es un defecto de producto que afecta el uso real.
- En la finca, la pérdida la anota el encargado o el caporal desde el celular. Tiene permisos de operación, pero no administra los ciclos ni ve costos.
- No hay pérdida sin parcelas afectadas ni superficie: el granizo pegó en el lote 3 de papaya y no en el 4.
- El nombre y el área sembrada de una parcela no son datos sensibles (no llevan montos).
- Recomienda que salgan de la misma lista de Campo (`GET /cultivos/catalogos`), con el área sembrada por parcela.
- La superficie se propone con el área sembrada y se puede bajar, no subir. Se muestra en la unidad de la empresa.
- Sin `costos.ver` se mantiene el porcentaje.
- Pide una prueba del flujo completo con un rol que solo registra pérdidas.
- No propone ningún interruptor. No tiene preguntas nuevas: esto cumple la decisión 1, no la cambia.

**Decisión**

1. **Parcelas para quien solo registra pérdidas.** Con `cultivos.perdidas.crear`, `GET /cultivos/catalogos` entrega para cada ciclo abierto:
   - la lista que ya entrega (id, nombre y estado);
   - sus parcelas, cada una con id, nombre y `areaSembradaM2`.
   - No entrega montos, saldos, costos ni porcentaje del presupuesto.
   - Solo salen los ciclos de las localidades del usuario (la RLS ya los limita).
   - Nunca salen ciclos cerrados (decisión 4 anterior, fijo).
2. **Pantalla Registrar pérdida.**
   - Toma las parcelas de esa lista y ya no usa `apiCiclos.obtener` ni pide `cultivos.ciclos.ver`. Se quita el mensaje «Su usuario no puede ver los ciclos…».
   - La superficie afectada se propone con toda el área sembrada y se puede bajar. El servidor no acepta más que el área sembrada de la parcela.
   - Se muestra en la unidad de superficie de la empresa (la configuración de Parcelas que ya existe).
   - El monto sigue pidiendo `cultivos.costos.ver`. Sin ese permiso se da el porcentaje del costo del ciclo.
3. **Prueba.** Se amplía la prueba de API con un rol que solo tiene `cultivos.perdidas.crear`:
   - el catálogo trae las parcelas con su área y sin montos;
   - el rol registra una pérdida con una parcela marcada y se guarda;
   - el rol que solo tiene `cultivos.cosechas.crear` sigue sin ver montos.
4. **Bloque Pendiente de «CU-7c hecho».** Se quita la línea «Pérdidas con parcelas…» y se anota como resuelta con esta respuesta.

Se hace **en CU-7c, antes de unir**:
- servidor: `catalogos.rutas.ts` y su consulta;
- cliente: `usar-registro-de-perdida.ts`;
- la prueba del punto 3.

**Configurable.** Nada nuevo. Quién registra pérdidas es una regla de permisos, y cada empresa arma sus roles. La unidad en que se muestra la superficie ya es configurable en Parcelas. No se agrega un interruptor para esconder las parcelas: sin ellas no se puede registrar una pérdida.

**Por qué**
- Cumple tal como se tomó la decisión 1 del representante (2026-12-15), que con la pantalla actual no se cumplía.
- Permisos por acción y trabajo diario real: quien anota el siniestro no recibe la administración del ciclo ni ve costos.
- Se sigue al especialista, que da argumentos.
- No se cambian registros ni cierres ya hechos.
- No se escala al dueño: no hay gasto ni nada irreversible, no se cambia una decisión suya y el especialista no tiene objeciones.

#### Respuesta del representante del usuario (2026-12-15): segunda revisión de CU-7c

**Resumen de los dictámenes**

*Agrónomo.*
- Confirma que el área sembrada de una parcela no es dato sensible.
- Casi todo el rastrojo que sale después del cierre se vende en pie o se lo come el ganado de la propia finca. A la bodega va poco.
- El riesgo real es que el pesador registre el rastrojo como «donación recibida» para que Inventarios lo acepte.
- Pide quitar ya de la guía el camino del costo cero en Inventarios. Como solución de fondo propone que Inventarios acepte costo cero en `produccion_propia`, apagado por omisión.
- Campo debe abrirse con cualquiera de los permisos de registrar.
- El área debe mostrarse en la misma unidad en que se escribe, enviando los m² exactos cuando se deja toda la parcela.
- Cuatro ajustes menores:
  - ocultar «Registrar pérdida» en un ciclo planificado;
  - proponer la merma del producto nuevo al cambiar de producto;
  - preferir la fila del destino del ciclo;
  - con `bloquear`, que la ayuda pida un estimado.

*Contador.*
- Corrige su propio dictamen anterior. Ofrecer a mano la entrada a costo cero cuando la empresa eligió `rechazar` tiene dos problemas: se salta la configuración auditada y se salta el umbral de poca importancia que exige la NIIF para las Pymes 13.10.
- `donacion_recibida` es incorrecto: abona un ingreso por donación y deja mal clasificado el origen ante la SAT.
- `produccion_propia` a precio de mercado, o con un costo sacado del ciclo, también es incorrecto.
- Recomienda la opción C: la entrada a costo cero solo nace en Cultivos, cuando la empresa tiene `costo_cero` (CU-7f). Inventarios mantiene el costo 0 a mano solo para la donación.
- La venta directa es hecho generador del IVA (Decreto 27-92, art. 3; 12 % en el régimen general o 5 % en el de pequeño contribuyente) y está gravada con ISR.
- Propone un texto nuevo para el mensaje del servidor y la descripción actualizada de la configuración.
- El artículo de la Ley de Actualización Tributaria sigue sin verificar.

**Decisiones**

1. **Prueba de `ciclosParaLabor`.** Exige id, código, nombre y `areaSembradaM2` de cada parcela, y sigue revisando que no salgan saldos, costos ni el porcentaje del presupuesto. En CU-7c.
2. **Guía del subproducto con el ciclo cerrado (corrige el punto (2) de la decisión 4 de la primera respuesta de hoy).** Se elige la opción C del contador.
   - Con `rechazar`, la guía ofrece solo dos caminos:
     - (1) vender directo en Ventas como otro ingreso, gravado con IVA, según el régimen de la empresa, y con ISR;
     - (2) reabrir el ciclo, cuando exista (CU-8).
   - Se quita el enlace a la entrada manual de Inventarios.
   - La guía dice de forma expresa: «No la registre como donación recibida en Inventarios».
   - Se agrega una línea informativa para todos: «Si este rastrojo sale seguido, su contador o administrador puede activar en la configuración de Cultivos que entre a la bodega a costo cero». Lleva enlace a la configuración solo para quien tiene el permiso de configuración.
   - Con `costo_cero` u `otros_ingresos`, el camino sigue siendo Registrar cosecha con el ciclo cerrado (CU-7f), donde Cultivos valida el umbral, el papel de subproducto y los días.
   - Inventarios no cambia: el costo 0 a mano sigue solo para `donacion_recibida`.
   - La propuesta del agrónomo (`produccion_propia` a costo cero para cualquier rubro: aserrín, suero, cáscara) queda anotada como idea futura en diseno-inventarios.md. Si algún día se programa, pasa antes por el contador y va apagada por omisión.
3. **Mensaje del servidor `subproducto_de_ciclo_cerrado`.** Se corrige ya en CU-7c: «El ciclo ya está cerrado y la empresa no recibe subproductos después del cierre. Véndalo directo en Ventas como otro ingreso.». Con CU-8 se suma «o reabra el ciclo». No dice «a costo cero», porque ese error solo sale con `rechazar`. La línea correspondiente de la fila CU-7f se ajusta igual.
4. **Descripción de `cultivos.cosechas.subproducto_tras_cierre`.** Describe los tres valores: `rechazar`; `costo_cero`, solo para un subproducto de poca importancia; y `otros_ingresos`, que entra al valor neto realizable contra la cuenta configurada y sin esa cuenta no se puede elegir. La advertencia del 31 de diciembre llega con CU-7f.
5. **Entrada a Campo.** La página y su entrada del menú se abren con cualquiera de estos permisos: `cultivos.labores.crear`, `cultivos.aplicaciones.crear`, `cultivos.cosechas.crear` o `cultivos.perdidas.crear`.
   - Cada botón se ve según su permiso.
   - Después de guardar: «Otra igual» y «Volver a Campo».
   - «Ver las cosechas» y «Ver las pérdidas» solo salen con su `.ver`.
   - No es configurable: es una regla de permisos.
6. **Unidad de superficie en Registrar pérdida.** Cumple la decisión 2 de la respuesta «Registrar pérdida sin `cultivos.ciclos.ver`».
   - El área sembrada se muestra en la unidad de la empresa (`usarAjustesDeSuperficie().mostrar`), por ejemplo «2.50 mz sembradas», junto al campo «Parte perdida (mz)».
   - Si se deja toda la parcela, se envía el valor exacto en m², no el reconvertido a dos decimales.
   - La unidad ya es configurable en Parcelas.
7. **Ajustes menores, en CU-7c:**
   - se oculta «Registrar pérdida» en un ciclo `planificado`, igual que «Registrar cosecha»;
   - se oculta «Importar» de la producción esperada en un ciclo cerrado;
   - al cambiar de producto se propone siempre la merma del producto nuevo, y quien anota puede corregirla;
   - `productosParaCosechar` toma primero la fila del destino del ciclo y, si no hay, la que no tiene destino;
   - con `sin_produccion_esperada = bloquear`, la ayuda dice «Escriba un estimado (quintales o cajas por manzana); su empresa lo exige para cosechar». Con los otros valores queda el texto actual;
   - se agregan pruebas de `opciones-de-perdida.ts` y del armado de parcelas desde el catálogo;
   - se quita del bloque «Pendiente» de «CU-7c hecho» la línea de los productos de quien no ve ciclos, que ya se resolvió con `productosDeCiclos`.
8. **Siguen pendientes, sin frenar la unión:**
   - las pruebas de punta a punta en el navegador (`pruebas-qa`);
   - el artículo de la Ley de Actualización Tributaria, oculto mientras el contador no lo verifique en el texto oficial, antes de CU-CT;
   - revisar que los textos de los avisos de CU-7f quepan en el cuadro de avisos;
   - el ESLint de la rama de ganadería, que resuelve el coordinador al integrarla.

**Configurable.** Nada nuevo. Siguen como estaban:

| Clave | Predeterminado | Niveles |
|---|---|---|
| `subproducto_tras_cierre` | `rechazar` | Cuenta y empresa, auditada |
| `umbral_subproducto_importante` | 10 % | Cuenta y empresa |
| `dias_subproducto_tras_cierre` | 90 | Cuenta y empresa |
| `sin_produccion_esperada` | Sin cambio | Sin cambio |
| Unidad de superficie | La de Parcelas | La de Parcelas |

Queda fijo:
- el costo 0 a mano en Inventarios, solo para la donación;
- los ciclos cerrados nunca en Pérdidas;
- la guía nunca lleva a `donacion_recibida`.

**Por qué**
- Se sigue al especialista con argumentos. En lo contable manda el contador, que corrigió su dictamen. El agrónomo coincide en lo que se hace ahora y solo difiere en la solución de fondo, que queda como idea futura.
- Es lo conservador con los impuestos: nada por omisión adelanta renta ni clasifica mal el origen. Se respeta la configuración auditada que eligió la empresa.
- No se cambian cierres ni registros ya hechos.
- Trabajo diario real: el pesador y el caporal encuentran sus botones y ven la superficie en manzanas o cuerdas.
- Permisos por acción: no se ven costos sin `costos.ver`.
- No se escala al dueño: no hay gasto ni nada irreversible. La decisión que se corrige (decisión 4, punto 2) era del representante, y los especialistas coinciden en lo que se hace en CU-7c.

**Hecho en CU-7c con esta respuesta (2026-12-15):** todas las decisiones 1 a 7. Detalle: `algunPermiso` (nuevo, en `RouteMeta` y `EntradaMenu`, entra con cualquiera de la lista) en la ruta y el menú de Campo; si quien registra no tiene `.ver`, «Cancelar» y el volver del encabezado llevan a Campo; `cultivos.cosechas.sin_produccion_esperada` pasa a `publica` para que la ayuda lo lea; la ayuda de la guía y la de la producción esperada son del cliente, el mensaje y la descripción de la configuración, del servidor.

#### Respuesta del representante del usuario (2026-12-15): segunda revisión de CU-7c (bodegas para quien cosecha y ayuda de la producción esperada)

**Resumen de los dictámenes**

*Agrónomo.* Los dos hallazgos tienen razón.
- **Bodegas.** El pesador, el caporal o el encargado del empaque registra la cosecha. Sabe a qué galera, bodega o silo va, pero no maneja la bodega ni debe ver existencias ni costos.
  - Recomienda que el catálogo de Cultivos le dé id y nombre de las bodegas de su alcance.
  - Si ve una sola, que venga elegida. Si ve varias, que se proponga la de la última cosecha de ese ciclo y producto.
  - Si no tiene ninguna, que el mensaje diga qué hacer.
- **Producción esperada.** El campo guarda el total del ciclo en la unidad base. El encargado piensa en qq o cajas por manzana, así que con la ayuda actual el error es probable.
  - Recomienda pedir el total del ciclo en la unidad del artículo y mostrar en vivo su equivalente por manzana.
  - Descarta pedir el dato por manzana y multiplicarlo, porque el área cambia.

*Contador.*
- **Bodegas.** No es de su materia, salvo esto: la cosecha debe entrar a una bodega concreta (trazabilidad de existencias, NIIF pymes sec. 13). No hay que quitar la bodega obligatoria ni crear una «genérica».
- **Producción esperada.** La decisión 7 anterior es contablemente incorrecta. El costo provisional reparte por equivalentes con el total del ciclo en la unidad base. Un rendimiento por manzana en un ciclo de 10 mz deja el coproducto 10 veces más bajo y carga de más al principal. Eso rompe la «base racional y coherente» de NIIF pymes 13.10, con la sección 34 por el modelo del costo.
  - Recomienda «total del ciclo en {unidad base del artículo}», en el estado en que se vende, y lo mismo para la ayuda del principal.
  - La equivalencia por área, de solo lectura, es buena práctica.
  - No hay ley tributaria en juego y no se escala.

**Decisiones**

1. **Bodegas para quien solo tiene `cultivos.cosechas.crear`.**
   - `GET /cultivos/catalogos` entrega a quien tiene `cultivos.cosechas.crear` las bodegas activas de su alcance (`bodegasParaCosechar`: id y nombre, sin existencias ni costos). Las limita la RLS de Inventarios (CU-P22, S-6), como en `GET /cultivos/campo/recientes`.
   - El formulario deja de pedir `GET /inventarios/bodegas`.
   - La bodega sigue siendo obligatoria.
   - Si quien registra ve una sola bodega, viene elegida. Si ve varias, se propone la de su última cosecha de ese ciclo y producto. Si no hay ninguna anterior, no se propone nada.
   - Sin bodegas en su alcance, el mensaje dice: «No tiene bodegas asignadas para recibir la cosecha; pida al administrador que le asigne una».
   - Prueba de API de punta a punta con un rol que solo tiene `cultivos.cosechas.crear` y acceso a una bodega: arma el catálogo, ve solo esa bodega y registra la cosecha. Otra prueba confirma que no ve bodegas fuera de su alcance.
2. **Ayuda de la producción esperada.** Se corrige el punto 5 de la decisión 7 de la respuesta anterior («Escriba un estimado (quintales o cajas por manzana)…»).
   - Texto nuevo, para cualquier valor de `sin_produccion_esperada`: «Escriba el total que espera cosechar de este producto en todo el ciclo, en {unidad base del artículo} (la unidad con que está en Inventarios), en el estado en que se vende». Con `bloquear` se añade «Su empresa lo exige para cosechar».
   - La unidad sale del artículo; no se escribe un ejemplo fijo.
   - La misma redacción se aplica a la ayuda de la producción esperada del principal en el ciclo, si dice algo por área.
   - Debajo del campo va una equivalencia de solo lectura, calculada en el cliente: «≈ X {unidad} por {unidad de superficie} en N {unidad de superficie} sembradas». Usa el área sembrada del ciclo y `usarAjustesDeSuperficie()`. Si no hay área, no se muestra. Lo que se guarda no cambia.
   - Se corrige antes de unir CU-7c.

**Configurable.** Nada nuevo.

| Clave | Predeterminado | Niveles |
|---|---|---|
| `cultivos.cosechas.sin_produccion_esperada` | `avisar` (sin cambio) | Sin cambio |
| Bodegas que ve cada persona | Alcance de Inventarios | Asignación por registro de Inventarios |
| Unidad de superficie de la equivalencia | La de Parcelas | La de Parcelas |

Queda fijo:
- la bodega obligatoria en la cosecha (control de existencias);
- la producción esperada se guarda como total del ciclo en la unidad base, porque es la base del reparto del costo conjunto.

Idea futura, sin frenar: una bodega de destino por cultivo o por ciclo.

**Por qué**
- Cumple la decisión 1 del 2026-12-15 («basta `cultivos.cosechas.crear`») y CU-P23 («el encargado de campo no debe necesitar permisos de bodega»). Es el mismo arreglo que se dio a las parcelas en Pérdidas.
- Permisos por acción: el pesador ve dónde guarda, no cuánto hay ni a qué costo.
- Se sigue a los especialistas, que coinciden y traen argumentos. Lo correcto en lo contable va primero: un texto mal redactado no debe dañar el reparto del costo.
- Trabajo diario real: la bodega viene propuesta y la equivalencia por manzana deja ver el error al momento.
- No se escala al dueño. La decisión que se corrige era del representante. Es un texto y un catálogo, no mueve dinero, no es irreversible y no cambia registros ni cierres ya hechos.

**Hecho en CU-7c con esta respuesta (2026-12-15):** decisiones 1 y 2. Servidor: `GET /cultivos/catalogos` suma `bodegasParaCosechar` (id y nombre) y `ultimasBodegasDeCosecha` (última cosecha vigente del usuario por ciclo y producto) para quien tiene `cultivos.cosechas.crear`; los productos del cultivo y la producción esperada traen `unidadBaseNombre` (para la unidad de cada campo). Cliente: Registrar cosecha ya no pide `GET /inventarios/bodegas`; propone la única bodega o la de su última cosecha y muestra el aviso sin bodegas; la ayuda de la producción esperada (y la del principal en el ciclo) pide el total del ciclo en la unidad del artículo y la pestaña muestra la equivalencia «≈ X por mz en N mz sembradas». Pruebas: `cultivos-bodegas-para-cosechar.api.prueba.ts`, `opciones-de-cosecha.prueba.ts`, `equivalencia-por-superficie.prueba.ts`, `edicion-de-produccion-esperada.prueba.ts`. Sin pendientes nuevos.

#### Respuesta del representante del usuario (2026-12-15): hallazgos de la revisión de CU-7c

Dictamen del agrónomo: los dos hallazgos son errores de código y no abren ninguna pregunta de práctica de finca. Confirma que los arreglos propuestos encajan con el trabajo real y sugiere mostrar la merma en el resumen del renglón. Se tiene por cumplida la confirmación del especialista.

1. **La merma corregida se pierde al agregar o quitar renglones. Decidida.**
   - Hoy la merma propuesta se sigue por la posición del renglón. Pasa a seguirse por su `clave`: un mapa de clave al artículo anterior.
   - Se vuelve a proponer la merma del producto solo cuando cambia el producto de ese mismo renglón. Así lo dice ya la decisión 7 de los ajustes menores de CU-7c.
   - «Otra calidad de este producto» copia la merma que quien anota ya corrigió. Es el mismo producto, con la misma fermentación y la misma humedad: silo del mismo bunker, tabaco del mismo curado.
   - Quitar o reordenar renglones no toca la merma de los demás.
   - Prueba obligatoria: corregir la merma, agregar «Otra calidad» y quitar un renglón de arriba. La merma corregida debe quedar igual en todos los renglones.
   - Además, como sugiere el agrónomo, el resumen de cada renglón muestra la merma cuando no es cero (por ejemplo, «Entran 90 qq (merma 10 %)»). Así el pesador ve en el celular lo que de verdad entra a la bodega, sin abrir «Más datos».
   - No se agrega configuración nueva: la merma ya se configura por producto (`merma_normal_pct`).
   - Por qué: la merma rebaja lo que entra al inventario. Una cantidad equivocada que entra sin aviso rompe un control, y el dueño prefiere lo que no altera registros sin que el usuario lo note.

2. **Quien solo puede ver cosechas o pérdidas recibe 403 en `GET /cultivos/catalogos`. Decidida.**
   - `cultivos.cosechas.ver` y `cultivos.perdidas.ver` entregan las localidades necesarias para el filtro de las listas.
   - Los productos y las bodegas, que solo sirven para registrar, siguen exigiendo los permisos `.crear`. Así se hizo ya en labores y aplicaciones con PERMISOS_DE_LABORES.
   - Prueba obligatoria: un rol con solo `.ver` abre la lista de Cosechas y la de Pérdidas sin error y con el filtro de localidad lleno.
   - Queda fijo y no configurable: es una regla de permisos por acción (PLAN §3.5), igual que la decisión 5 sobre la entrada a Campo.
   - Por qué: quien revisa sin registrar es el bodeguero que cuadra entradas o el contador externo. Necesita filtrar por localidad sin recibir más datos de los que le tocan.

Nada se escala al dueño.

**Hecho en CU-7c con esta respuesta (2026-12-15):** decisión 1 (`proponerMermas` en `opciones-de-cosecha.ts`, seguimiento por `clave`; el resumen del renglón dice «Entran X (merma N %)») y decisión 2 (`revisarCosechas` en `catalogos.rutas.ts`: solo localidades). Sin pendientes para otros pasos.

### CU-8: revisión del 2026-12-16 (servidor)

**Respuesta del representante del usuario (2026-12-16) a los hallazgos de la revisión de CU-8**

Resumen de los dictámenes:
- **contador-guatemala:**
  - Tope del principal. Es un error contable, no una preferencia (NIIF para las Pymes 13.4, 13.10, 13.19 y 27.2 a 27.4). Confirma la decisión 3 del 2026-12-15: el costo provisional de cada entrada no pasa de cantidad × (precio en finca − costos de venta estimados) ni del saldo del ciclo. Sin precio de referencia no hay tope y sale el aviso de deterioro. Lo que nadie absorbe se queda en el saldo del ciclo como costo en proceso, y en el cierre sale como «Deterioro posible». Es fijo. Recomienda hacerlo antes de unir.
  - Anulación del inicio. Es un error de corte, con subvaluación igual a todo el traslado, porque Activos fijos borra el activo. La reversa va con la fecha del inicio anulado (2.36, 13.8, 17.10; Código de Comercio, art. 368). Es fijo, se hace ya y no tiene riesgo gracias a `exigirDeshacible`.
  - Bajos. Pide la guarda de cuadre del cierre contra el saldo del auxiliar, y que el TSDoc diga «valor neto realizable al cosechar». Las citas del Decreto 10-2012 (arts. 21, 23 y el de valuación de inventarios) y del Decreto-Ley 106 siguen sin cotejar: no se muestran en pantalla y no bloquean la unión.
  - Propone, como opcional, un aviso de «costo sin absorber» en la cosecha.
- **agronomo-guatemala:**
  - El ciclo con pérdida es frecuente. Ejemplos: papaya en lluvias o con fruta de otras zonas, maíz con precio caído, tabaco con clases bajas.
  - El tope solo frena si el precio es «precio en finca». El valor neto del principal también lleva costos de venta: caja, flete, comisión o merma del coyote, rechazo en la clasificación. Por eso pide que `costos_de_venta_estimados` sirva para el principal y el coproducto, con 0 como predeterminado.
  - En el tabaco por contrato, el precio de referencia es el promedio ponderado por clase (solo como ayuda en pantalla).
  - Anular el inicio es siempre corregir un error de registro, así que la reversa va con la fecha del inicio. Si la plantación se pierde, eso es una baja, no una anulación.
  - Una labor sin costo posterior a la fecha de cierre debe rechazar el cierre, porque su costo llega después (PL-11, contratistas).
  - Recomienda revisar los devengos de renta en especie contra el ocupante nuevo.

Decisiones:
1. **Tope del principal en su valor neto realizable al cosechar (ajuste A).**
   - Se hace **en CU-8, antes de unir**, como pidió la decisión 3 del 2026-12-15. No se pasa a CU-7f.
   - Cada entrada (principal y coproducto) cumple dos topes a la vez: su valor neto y el saldo del ciclo.
   - Lo que no absorbe nadie queda en el saldo del ciclo. En el cierre, lo que no se puede asignar sin pasar de los valores netos sale como «Deterioro posible» y no se carga a las entradas.
   - Sin precio de referencia no hay tope: la entrada queda como hoy y el cierre avisa.
   - Es **fijo, sin configuración**: la NIIF 27.2 no deja elegir.
   - Pruebas:
     - Dominio: ciclo con pérdida, con principal y coproducto con precio; ninguno pasa de su valor neto y el resto queda en el saldo.
     - API: la cosecha y luego el cierre con deterioro.
2. **Costos de venta en el valor neto de todos los papeles.**
   - `costos_de_venta_estimados` (en %) del producto del cultivo se usa para el principal, el coproducto y el subproducto.
   - Valor neto = cantidad × precio de referencia × (1 − %/100).
   - Es un **dato por producto del cultivo**, con 0 como predeterminado; no es una configuración global.
   - Si la columna o su validación lo limitan a subproductos, se amplía con una migración nueva. Las copias ya hechas en `renglones_de_cosecha` no se tocan.
   - Ayuda del campo, en CU-7c o en el paso del catálogo: «Empaque, flete y comisión o merma que descuenta el comprador». En tabaco: «use el precio promedio por clase que suele obtener, no el de la clase alta».
3. **Fecha de la reversa al anular el inicio de producción.**
   - La fila contraria de `traslado_a_activo` y el evento `InicioDeProduccionAnulado` llevan `anterior.fechaDeInicioDeProduccion`, no `max(hoy, inicio)`.
   - La fecha de hoy queda solo como fecha de registro: auditoría y marca de revertido.
   - Se hace **en CU-8**, sin esperar a CU-CT. Las filas del auxiliar no se editan, así que lo mal fechado se quedaría mal.
   - Es **fijo**: es el principio de corte de la decisión 1 de la cuarta revisión.
   - En §5.16 y §9, la excepción queda así: «La reapertura de un cierre y la anulación del inicio de producción revierten en la fecha del hecho revertido».
   - Nota para CU-CT: la póliza de reversa del traslado lleva la fecha del inicio.
   - Prueba de API: iniciar en M y anular con el reloj en M+1. Al último día de M, el saldo de la formación es igual al costo acumulado y no hay activo. Sale el aviso `repartos_sin_la_plantacion` cuando corresponde.
   - Si el período del inicio ya está cerrado, no se anula (`exigirDeshacible`): se registra el hecho real con la fecha de hoy.
4. **Aviso de costo sin absorber en la cosecha.**
   - Se agrega en CU-8 como aviso de la respuesta, no como bloqueo.
   - Sale cuando queda costo del ciclo sin absorber por los topes: «El costo del ciclo supera el valor de lo cosechado: posible pérdida».
   - Solo lo ve quien ve costos. El encargado que anota la cosecha no lo ve.
   - Se puede apagar por empresa con `cultivos.cosechas.avisar_costo_sin_absorber` (niveles cuenta y empresa, encendido por omisión).
   - CU-8c lo muestra.
5. **Movimientos posteriores a la fecha de cierre.**
   - `movimientosDespuesDe` también cuenta las labores sin costo, `traslado_entre_ciclos` y `saldo_inicial`, igual que `ultimoMovimiento`.
   - El cierre los rechaza con la lista y el texto de la decisión 6: «Pase estos movimientos a… o elija una fecha posterior».
   - Es **fijo**: si no, el costo llega después a un ciclo cerrado.
6. **Guarda de cuadre del cierre.**
   - El cierre se rechaza con un error propio (422 `cierre_sin_cuadrar`) si la fila `liquidacion` del auxiliar no es igual, en centavos, a lo que se manda a Inventarios más el deterioro.
   - Es **fijo**: un descuadre sin aviso entre el auxiliar y el mayor es un error de control.
   - Prueba de dominio del caso que no cuadra.
7. **Bajos que se hacen en CU-8:**
   - (a) `exigirHechoAnteriorAlOcupanteNuevo` también revisa los devengos de renta en especie, como las cosechas.
   - (b) La auditoría de la formación que pasa a `perdida` guarda el DTO de la plantación con sus parcelas, como pide §10.2.
   - (c) El TSDoc de la liquidación dice «valor neto realizable al cosechar».
   - (d) Se corrige el comentario de `ocupanteNuevoDesde`.
   - (e) Prueba de API del cierre con varios artículos (coproducto con `preciosEnFinca`) y de un subproducto cosechado antes del cierre.
8. **Sin cambio:**
   - Las divisiones anteriores sin `despuesDeDividir` se quedan así, porque no hay clientes.
   - Las citas del Decreto 10-2012 y del Decreto-Ley 106 no se muestran en pantalla hasta que el contador las coteje con el texto oficial. No bloquean CU-8; se resuelven antes de CU-CT.
   - Sigue pendiente CU-7f se une antes que CU-8 (respuesta del representante del 2026-12-16, hallazgos de CU-8); CU-7c ya está en main y que, al unir, el cierre lea la configuración copiada en el ciclo.

Por qué:
- Se siguen los especialistas, que coinciden y traen argumentos (decisión 12 del 2026-12-14). Las decisiones 1 y 3 ya estaban tomadas (decisión 3 del 2026-12-15 y decisión 1 de la cuarta revisión): aquí solo se cumplen.
- Es conservador con el dinero y los impuestos: no se infla el inventario ni el costo de venta en los meses entre la cosecha y el cierre, y no se pierde el corte del mes.
- No cambia registros ya hechos: las copias de los renglones y las filas del auxiliar no se tocan.
- Se avisa donde el riesgo es bajo (costo sin absorber) y se bloquea donde se rompe un control (cuadre del cierre, movimientos posteriores).
- Lo de la norma queda fijo; el aviso nuevo se puede apagar y los costos de venta son un dato por producto, porque Arrancar sirve a cualquier empresa.

No se escala al dueño: no hay gasto, nada es irreversible, no se cambia una decisión suya y los especialistas coinciden.

**Hecho en CU-8 con esta respuesta (2026-12-16):**
- Decisión 1: `repartirConTope` (`dominio/reparto-con-tope.ts`) reparte por peso sin pasar del valor neto de cada entrada; lo que nadie absorbe sale como `sinAbsorberCentavos` y se queda en el saldo del ciclo. El tope en el cierre ya existía (`liquidacion-del-cierre.ts`).
- Decisión 2: la columna `costos_de_venta_estimados` y su validación (0 a 100) ya servían para todos los papeles, y el costeo y el cierre la usaban para todos: no hizo falta migración. Solo faltan las ayudas del campo (pendiente de CU-7c).
- Decisión 3: `AnularInicioDeProduccion` fecha la fila contraria y el evento con la fecha del inicio.
- Decisión 4: aviso `costo_sin_absorber` (solo con `cultivos.costos.ver`) y configuración `cultivos.cosechas.avisar_costo_sin_absorber`.
- Decisión 5: `movimientosDespuesDe` suma labores y aplicaciones sin costo, `traslado_entre_ciclos` y `saldo_inicial`.
- Decisión 6: `exigirCuadreConElAuxiliar` en `CerrarCiclo`, con el error `CierreSinCuadrar`.
- Decisión 7: (a) `PreparadorDeRentaEnEspecie`, (b) `perderLaPlantacion` con `consultasDePlantaciones`, (c) y (d) comentarios, (e) `cultivos-cierres-tope-y-cuadre.api.prueba.ts`.
- **Pendientes:** CU-7c y CU-8c muestran el aviso `costo_sin_absorber` y la ayuda del campo «Costos de venta estimados»; CU-CT: la póliza de reversa del traslado lleva la fecha del inicio; CU-7f se une antes que CU-8 (respuesta del representante del 2026-12-16, hallazgos de CU-8); CU-7c ya está en main; el contador coteja las citas del Decreto 10-2012 y del Decreto-Ley 106.

### CU-8: hallazgos de la revisión de Opus (2026-12-16, servidor)

**Respuesta del representante del usuario (2026-12-16), hallazgos de la revisión de CU-8**

Lo que dijeron los especialistas:
- **contador-guatemala:** Si CU-8 entra antes que CU-7f, el cierre usa la configuración vigente y no la que se copió al ciclo. Así un ciclo podría quedar medido con dos métodos, contra la NIIF para las Pymes 10.7 (uniformidad) y 13.10 (costos conjuntos). Hoy no hay datos afectados porque no hay clientes. Recomienda unir CU-7f primero (opción A) y guardar en el cierre los tres valores que usó, como rastro del método. Sobre el cuadre: debe ser exacto al centavo, con los centavos sobrantes repartidos por mayor residuo en las `partes`, y sin tolerancia configurable. Un descuadre es un error de integración, no algo que el usuario pueda corregir.
- **seguridad:** `CierreSinCuadrar` filtra el saldo, lo mandado a Inventarios y el deterioro a quien cierra sin `cultivos.costos.ver` (CWE-209/CWE-200, OWASP A01). Esos montos tampoco deben ir al registro del servidor, porque `registro-seguro` no oculta esas llaves. Para diagnosticar bastan `cicloId`, `empresaId` y el código. Esto no se configura: es la regla de permisos S-3/S-4.

Decisiones:
1. **Orden de unión (opción A).** CU-7f se une a main antes que CU-8, sin orden alterno. Esto sustituye la salida de la decisión 7 de los hallazgos de CU-8 («si CU-7f se atrasa, CU-8 puede entrar primero…»), que ya no sirve porque CU-7c está en main. Siguen vigentes las condiciones (b) y (c) de la decisión 3 de la revisión de CU-7c. CU-8 espera en su rama y se rebasa sobre CU-7f; al rebasar, el cierre lee la configuración copiada en el ciclo. Por qué: lo exige la condición (a) ya acordada, y el contador lo recomienda porque nunca deja un cierre medido con otro método.
2. **Copia del método en el cierre.** `cultivos.cierres_de_ciclo` guarda los valores de `coproducto_aparte`, `subproducto_aparte` y `sin_produccion_esperada` que usó el cierre, tomados de la configuración copiada en el ciclo. Las columnas y la migración las define `arquitecto-de-datos`; se programan en CU-8 al rebasarlo. Esto no se configura: es rastro de auditoría. Por qué: el cierre ya hecho queda explicado sin depender de cambios posteriores de configuración.
3. **`cierre_sin_cuadrar`.**
   - Es un fallo interno con su código propio. Mensaje para el usuario, sin montos: «El cierre no cuadra por una diferencia interna. No se guardó nada; avise a soporte.»
   - `detalles` lleva como mucho `cicloId`. El constructor recibe solo eso, no el objeto `cierre`. La transacción se deshace entera.
   - En el registro del servidor solo van `cicloId`, `empresaId` y el código, sin montos. Quien tiene `cultivos.costos.ver` revisa las cifras en la propuesta o en `GET …/cierre`.
   - El cuadre es exacto al centavo: saldo = lo mandado a Inventarios (incluidas las dos órdenes de `ajustar_costo_de_origen`) + deterioro + subproductos. Los centavos sobrantes se reparten por mayor residuo en las `partes`, e Inventarios absorbe exactamente esas partes, sin volver a redondear. No hay tolerancia configurable.
   - Pruebas: `cultivos-cierres-errores-sin-montos.api.prueba.ts`, que fuerza un descuadre con un usuario sin `costos.ver` y comprueba que el 422/500 no trae ninguna llave terminada en `Centavos`, ni `saldo` ni `deterioro`. Una prueba de dominio del constructor con campos de más. Otra que comprueba que no queda un cierre a medias.
4. **Corregir el diseño.** En las líneas de la decisión 7 (hallazgos de CU-8), sus «Pendientes», el punto 12 de la tercera revisión, los pendientes de esa revisión, el punto 8 de la revisión del 2026-12-16 y los «Pendientes» de «CU-8 hecho», el texto «CU-7f antes de CU-7c y CU-8c» se cambia por: «CU-7f se une antes que CU-8 (respuesta del representante del 2026-12-16, hallazgos de CU-8); CU-7c ya está en main». La fila CU-8 de §16 anota que depende de que CU-7f esté en main.

**Hecho en CU-8 con esta respuesta:**
- Decisión 3, parte del error: `CierreSinCuadrar(cicloId)` sin montos y con el mensaje nuevo; `exigirCuadreConElAuxiliar(cierre, cicloId)`. Pruebas: dominio (detalles solo con `cicloId`, campos de más ignorados) y `cultivos-cierres-cuadre-sin-montos.api.prueba.ts` (descuadre forzado, usuario sin `costos.ver`, ninguna llave de montos, el ciclo sigue `en_curso` y sin cierre). La prueba lleva ese nombre y no el `…errores-sin-montos…` porque este ya existe para los errores de la renta.
- Decisiones 1 y 4: el diseño corregido (líneas citadas y fila CU-8).
- **Pendientes (quedan en la fila CU-8, al rebasar sobre CU-7f):** decisión 2 (columnas y migración del método en `cierres_de_ciclo`, que define `arquitecto-de-datos`, y leer la configuración copiada en el ciclo); decisión 3, reparto por mayor residuo en las `partes` con Inventarios absorbiendo esas partes sin volver a redondear (hoy el cuadre solo detecta la diferencia y deshace el cierre); el registro del servidor con solo `cicloId`, `empresaId` y el código (hoy el error lleva solo `cicloId` y el manejador no registra los errores esperados; si se quiere un registro, solo con esos tres datos).

### CU-8: segunda revisión de Opus (2026-12-16, servidor)

**Respuesta del representante del usuario (2026-12-16), hallazgos de la segunda revisión de CU-8 (dependencia de CU-7f, rastro del método y cuadre)**

Lo que dijeron los especialistas:
- **agronomo-guatemala:** Ningún hallazgo es de su materia. Desde la práctica, respalda copiar la configuración en el ciclo y fijarla en el cierre:
  - La papaya dura de 12 a 24 meses, con cortes cada 7 a 15 días, y en ese tiempo la empresa puede pasar la fruta de segunda de subproducto a coproducto.
  - En la milpa el criterio cambia de un año a otro, pero no dentro del mismo ciclo.
  - En el tabaco, el contrato fija las clases antes de sembrar.

  Nada nuevo que configurar. Veredicto: correcto con ajustes, que son los pendientes ya anotados.
- **contador-guatemala:** Confirma las decisiones 1 a 3 del 2026-12-16. Se fundan en la NIIF para las Pymes 10.7 y 13.10, el art. 368 del Código de Comercio y el art. 112 del Código Tributario. CU-8 no se une hasta que se cumplan tres cosas:
  - CU-7f está en main y el cierre lee la configuración copiada en el ciclo.
  - Existen las columnas del método en `cierres_de_ciclo`.
  - El reparto por mayor residuo cumple estas reglas: (a) el desempate es fijo y no depende del orden de captura: gana la base mayor y luego la llave del renglón; (b) la `rebaja_de_costo` se reparte sobre el valor absoluto y conserva su signo; (c) ningún centavo lleva un renglón por encima de su tope de valor neto realizable: si no cabe, pasa al siguiente residuo, y si no cabe en ninguno, va a `deterioro_del_ciclo`; (d) los subproductos no reciben centavos.

  Inventarios registra el valor total de cada ajuste al centavo y deriva de ahí el costo unitario; nunca recalcula cantidad × costo unitario redondeado. Señala un hueco: el ciclo que se cierra sin cosechas nunca tuvo la copia de la configuración. Nada es configurable.
- **seguridad:** `CierreSinCuadrar` ya cumple: no lleva montos y los `detalles` solo traen `cicloId`. Si se registra en el servidor, que lleve solo `cicloId`, `empresaId` y el código, en nivel `warn` o `error`. Las columnas nuevas del método no son sensibles: basta la RLS por empresa de la tabla, y todo DTO con montos sigue exigiendo `cultivos.costos.ver`. Nada configurable.

Decisiones:
1. **Orden de unión (se confirma la decisión 1 del 2026-12-16).**
   - CU-8 no se une mientras CU-7f no esté en main. Espera en su rama y después se rebasa sobre él.
   - CU-7f no está en ninguna rama, así que el coordinador lo programa en la próxima tanda, con su fila de §16 tal como está.
   - Mientras tanto, la cadena de CU-8 (CU-8c, CU-9…) puede avanzar en ramas, pero nada de ella se une antes que CU-8.
   - Por qué: es la condición (a) ya acordada, y sin ella un ciclo podría quedar medido con dos métodos.
2. **Ciclo que se cierra sin cosechas.**
   - Si el ciclo no tiene la configuración copiada (porque nunca tuvo cosechas), el cierre toma la vigente en ese momento.
   - En la misma transacción, la copia en las columnas del ciclo y la guarda en el cierre.
   - Si el ciclo se reabre y se vuelve a cerrar, el cierre usa esa copia, aunque la configuración de la empresa haya cambiado.
   - `arquitecto-de-datos` lo tiene en cuenta al definir las columnas y la migración.
   - No se configura.
   - Por qué: uniformidad de método (NIIF Pymes 10.7), y no se cambia la medición de lo ya cerrado.
3. **Rastro del método en `cultivos.cierres_de_ciclo`.** Se mantiene la decisión 2 del 2026-12-16: el cierre guarda `coproducto_aparte`, `subproducto_aparte` y `sin_produccion_esperada`.
   - Se suma el origen de esos valores: `copia_del_ciclo` o `vigente_al_cerrar`. El nombre y el tipo de la columna los define `arquitecto-de-datos`.
   - Al reabrir, el rastro del cierre anulado se conserva.
   - No se configura: es rastro de auditoría.
   - Por qué: lo recomienda el contador, cuesta poco y explica el cierre ante una auditoría.
4. **Subproducto que entra después del cierre (pendiente de CU-7f, no frena CU-8).** Cada cosecha que entre con el ciclo cerrado guarda el valor de `cultivos.cosechas.subproducto_tras_cierre` con que entró. Se anota en la fila CU-7f.
5. **Cuadre y mayor residuo (se confirma la decisión 3 del 2026-12-16).**
   - El reparto de centavos por mayor residuo cumple las reglas (a) a (d) del contador. Son el criterio de aceptación, con una prueba de dominio para cada una:
     - el resultado es el mismo en cualquier orden de captura;
     - la rebaja de costo conserva su signo;
     - ningún renglón pasa su tope de valor neto realizable, y el centavo que no cabe en ninguno va a deterioro;
     - los subproductos no reciben centavos.
   - Inventarios registra el valor total de cada parte al centavo y deriva de ahí el costo unitario.
   - Al rebasar, el programador revisa `ajustar_costo_de_origen`. Si recalcula el total con el costo unitario redondeado, el cambio se hace en Inventarios dentro del mismo rebase, con su prueba.
   - Sin tolerancia configurable.
6. **Registro del servidor de `cierre_sin_cuadrar`.**
   - Se registra en nivel `error`, porque un descuadre es un fallo de integración que soporte debe ver.
   - Lleva solo `cicloId`, `empresaId` y el código: nunca montos ni `partes`.
   - No se configura: es la regla de permisos S-3/S-4.

**Pendientes (fila CU-8, al rebasar sobre CU-7f):**
- leer la configuración copiada en el ciclo, o la vigente con copia si el ciclo no tiene (decisión 2);
- las columnas y la migración del método y su origen en `cierres_de_ciclo` (decisión 3);
- el mayor residuo con las reglas (a) a (d) y la revisión de Inventarios (decisión 5);
- el registro en nivel `error` (decisión 6).

**Pendiente (fila CU-7f):** la constancia de `subproducto_tras_cierre` en cada cosecha posterior al cierre (decisión 4).

**Por qué, en resumen:** se sigue a los especialistas cuando dan argumentos; se elige lo correcto en lo contable; no se cambian cierres ya hechos; y no se configura lo que es rastro o integridad. Nada cambia una decisión del dueño ni el PLAN, y nada es irreversible ni cuesta dinero.

**Hecho en CU-8 con esta respuesta (sin CU-7f):**
- Decisión 5: `repartirEnProporcion` y `asignarConTope` desempatan por mayor residuo, luego base mayor y luego la llave (el `renglonId`, o el artículo entre artículos), no por el orden de captura; el centavo que no cabe en un renglón topado pasa al siguiente residuo (antes se perdía si el renglón con mayor residuo estaba topado y los demás tenían lugar) y el que no cabe en ninguno es `sobrante` (deterioro). Pruebas de dominio (`reparto-por-mayor-residuo.prueba.ts`): orden de captura, base mayor antes que llave, signo de la rebaja, tope y deterioro, subproductos sin centavos. La rebaja no se reparte aparte: se reparte el costo final (siempre positivo) y cada ajuste es costo final − provisional, así que conserva su signo.
- Revisión de Inventarios: `AjustarCostoDeOrigen` ya registra cada parte como valor total (`reparto: { base: 'valor', parte }`, el motor de §7.5 solo decide cuánto absorbe y cuánto va a resultados) y exige que las partes sumen el monto: no recalcula cantidad × costo unitario. No hubo cambio.
- Decisión 3: columnas `coproducto_aparte`, `subproducto_aparte`, `sin_produccion_esperada` y `origen_del_metodo` (texto con check, predeterminados los de la configuración y `vigente_al_cerrar` para lo ya cerrado) en `cierres_de_ciclo` (migración `0049`); el cierre las guarda y el DTO las muestra como `metodo` (sin montos, no exige `costos.ver`). Hoy el origen siempre es `vigente_al_cerrar`. Pruebas: casos de uso (guarda, no cambia con la configuración, se conserva al reabrir) y API (cerrar, reabrir y sin `costos.ver`).
- Decisión 6: `registrandoCierreSinCuadrar` (controlador de cierres) registra con `log.error` solo `empresaId`, `cicloId` y `codigo`, y deja pasar el error. Prueba unitaria.
- **No se hizo:** leer la configuración copiada en el ciclo ni copiarla al cerrar un ciclo sin cosechas (decisión 2): no existen las columnas del ciclo hasta CU-7f. Lo decidido por `arquitecto-de-datos` en la migración `0049` fue simple: tres textos con check y el origen, sin tabla nueva.

#### Respuesta del representante del usuario (2026-12-21) a la revisión de CU-7f

**Resumen de los dictámenes**
- **Agrónomo: correcto con ajustes.**
  - En la milpa el rastrojo sale el mismo día o la misma semana en que se cierra el ciclo. Por eso la fecha no dice cómo entró la cosecha, y recomienda guardar una marca en ella.
  - El cliente va en un paso propio (CU-7g), en paralelo con CU-8.
  - Da por buenas las decisiones 1, 2, 4 (con la fecha límite en el mensaje) y 5.
  - En la 6 hay que quitar «reabra el ciclo» hasta CU-8.
  - Falta el caso del siniestro total.
- **Contador: correcto con ajustes.**
  - Una cosecha que existía al cerrar el ciclo forma parte del cierre. Si se anula y se agrega la fila contraria, cambia un cierre ya hecho y queda un costo huérfano (NIIF para las Pymes 13.10).
  - Recomienda la marca, porque el criterio «costo 0» deja pasar las cosechas `sin_valor` del ciclo abierto.
  - La cuenta de otros ingresos debe ser acreedora (2.52, 5.5 y 34.4).
  - Las decisiones 1 a 4 son correctas.
  - En la 5 recomienda que prevalezca `subproducto_tras_cierre`. En la 6 hay que corregir el texto.
  - El cliente debe tener dueño antes de CU-8.
  - Al anular una cosecha `otros_ingresos`, CU-CT hace la partida inversa con la fecha de la anulación y en un período abierto.

**Decisiones**

1. **Qué cosecha se anula sin reabrir el ciclo (hallazgos 1 y 4).** Se decide por cómo entró la cosecha, no por su fecha.
   - `cultivos.cosechas` suma la columna `recibida_tras_cierre` (boolean, no nula, `false` por omisión, con su migración). Se pone en `true` solo cuando la cosecha se registra por el camino `trasCierre`.
   - `cicloParaAnularCosecha` deja anular sin reabrir solo las cosechas que tienen esa marca. Todas las demás piden reabrir el ciclo, aunque tengan la fecha del cierre.
   - CU-8 usa la misma marca para tratar esas cosechas como ajenas al costo del ciclo.
   - Pruebas:
     - una cosecha de solo subproducto con `valor_neto_con_tope` (con su fila en el auxiliar), registrada con el ciclo abierto el día del cierre: después de cerrar, anularla pide reabrir el ciclo;
     - el mismo caso con `sin_valor`;
     - una cosecha con la marca se anula sin tocar el auxiliar.
   - Es fijo, no configurable: no cambiar un cierre ya hecho es una decisión anterior y lo exige 13.10.
   - Al anular una cosecha `otros_ingresos`, CU-CT hace la partida inversa con la fecha de la anulación y en un período contable abierto. Si ya no hay existencia, Inventarios frena la anulación.
   - Motivo: se sigue a los dos especialistas, que coinciden, y la regla del dueño de no cambiar registros ni cierres ya hechos.

2. **Cliente de CU-7f (hallazgo 2): paso nuevo CU-7g, solo cliente, con su fila en §16.**
   - Se programa en paralelo con el servidor de CU-8 y no lo detiene, para no crear un cuello de botella.
   - Condiciones:
     - (a) se une antes que CU-8;
     - (b) se une antes de que una empresa real registre cosechas.
   - Hasta entonces no hay riesgo, porque el predeterminado es `rechazar` y no hay clientes.
   - Contenido:
     - En el selector de ciclo de Registrar cosecha, el grupo «Cerrados (solo subproductos)», que lee `ciclosCerradosParaSubproductos` y `productosDeCiclosCerrados`. Cada ciclo muestra «se puede anotar hasta el {fecha}». Al elegir uno, solo se ofrecen productos con papel de subproducto.
     - Con `rechazar` queda la guía actual.
     - Pantalla de la cuenta de otros ingresos. Solo ofrece cuentas de resultados, de detalle, activas y acreedoras. No deja elegir `otros_ingresos` sin esa cuenta y muestra la ayuda con la advertencia del 31 de diciembre.
     - Aviso en la configuración cuando la combinación es contradictoria (ver la decisión 5).
   - En el servidor basta el rechazo al cosechar (`cuenta_de_otros_ingresos_invalida`). Si algún día el core permite validar una clave contra la base al guardarla, se suma esa validación; no se crea ahora.

3. **Decisiones del programador (1) a (6).**
   - **(1) La copia de la configuración se queda en el ciclo aunque se anulen todas sus cosechas.** Se acepta. Es fijo (uniformidad de políticas, NIIF para las Pymes 10.7 y 10.8) y evita cambiar de método a media campaña.
   - **(2) También se copia en los ciclos de formación.** Se acepta y es fijo. Sirve para la primera fruta de la papaya y el graniteo del café.
   - **(3) El relleno de la `0039` no lee el archivo de configuración de la instalación.** Se acepta, porque no hay clientes. Se anota en el procedimiento de instalación: si una instalación fijó en el archivo `coproducto_aparte`, `subproducto_aparte` o `sin_produccion_esperada`, debe revisar los ciclos rellenados antes de CU-8.
   - **(4) La ventana de días se cuenta desde el cierre hasta hoy.** Se acepta: es lo más estricto e impide alargar el plazo con fechas atrasadas.
     - Ajuste: el mensaje `subproducto_fuera_de_ventana` dice la fecha límite («se podía anotar hasta el {fecha}») y ofrece vender directo en Ventas.
     - Que la fecha de la cosecha caiga en un período contable abierto lo valida Contabilidad en CU-CT.
     - Se mantienen 90 días, configurables por cuenta y empresa.
   - **(5) Se cambia: prevalece `subproducto_tras_cierre`.** Se sigue al contador.
     - `subproducto_aparte = rechazar` quiere decir «regístrelo junto con el principal para que rebaje el costo conjunto», y eso ya no es posible con el ciclo cerrado.
     - `subproducto_tras_cierre` es una política aparte que la empresa elige a propósito.
     - Con el ciclo cerrado rige solo `subproducto_tras_cierre`.
     - La pantalla de configuración (CU-7g) avisa, sin bloquear, cuando `subproducto_aparte = rechazar` y `subproducto_tras_cierre` es distinto de `rechazar`.
     - No hay clave nueva.
     - Motivo: es lo que recomienda el especialista contable; es un aviso y no un bloqueo, porque el riesgo es bajo, y el predeterminado sigue siendo `rechazar`.
   - **(6) Se corrige el texto de `subproducto_importante_tras_cierre`:** «Este subproducto vale más del {umbral} % de lo cosechado en el ciclo y no puede entrar a costo cero con el ciclo cerrado. Véndalo directo en Ventas como otro ingreso.»
     - Hasta CU-8 no dice «reabra el ciclo». CU-8 le suma «o reabra el ciclo».
     - No ofrece una entrada a costo cero en Inventarios (13.10).
     - El umbral sigue en 10 %, configurable como ya está.

4. **La cuenta de otros ingresos debe ser acreedora (hallazgo 5).**
   - `esCuentaDeResultados` suma `naturaleza = 'acreedora'`.
   - Prueba: una cuenta de resultados deudora (por ejemplo «Costo de ventas») se rechaza con `cuenta_de_otros_ingresos_invalida`.
   - La cuenta sigue siendo configurable por empresa y puede ser de ingresos ordinarios u otros ingresos, a criterio del contador de cada empresa. Que sea acreedora es fijo, porque NIIF para las Pymes 2.52 prohíbe compensar ingresos con gastos.

5. **Siniestro total (ciclo cerrado sin cosecha principal).**
   - Con `costo_cero` se mantiene el rechazo: como el valor cosechado es 0, todo subproducto es importante.
   - El mensaje es el de la decisión 3 (6), que lleva a la venta directa.
   - Con `otros_ingresos` entra normal, porque no depende del umbral.
   - Hay que agregar la prueba de los dos casos.
   - Es una aplicación coherente de reglas ya validadas. El contador la revisa con CU-8, sin frenar este paso.

6. **Mensaje del servidor `subproducto_de_ciclo_cerrado`.** Se queda como está: solo ofrece la venta directa.
   - Lo dice la decisión 3 de la respuesta anterior del representante: ese error solo sale con `rechazar`, así que no dice «a costo cero».
   - CU-8 le suma «o reabra el ciclo».

**Para unir:** las decisiones 1, 3 (4), 3 (5), 3 (6), 4 y 5 son del servidor y se corrigen en CU-7f antes de unir. La decisión 2 se anota como fila CU-7g en §16.

**Hecho en CU-7f con esta respuesta:** decisión 1 (columna `recibida_tras_cierre`, migración `0041`), 3 (4) (fecha límite en el mensaje), 3 (6), 4 y 5 (pruebas en `casos-uso-de-cosechas-tras-cierre.prueba.ts` y la de API). **Decisión 3 (5): hecho en el servidor**: con el ciclo cerrado ya no se llama a `exigirLoQueLlegaAparte` y rige solo `subproducto_tras_cierre` (`subproducto_aparte = rechazar` rige solo con el ciclo abierto); lo que falta es el aviso de la pantalla (CU-7g). **Pendiente anotado:** la `0041` deja en `false` las cosechas ya guardadas (no hay clientes; las `otros_ingresos` o de costo cero recibidas tras el cierre antes de esta migración pedirían reabrir el ciclo); el procedimiento de instalación debe revisar la configuración del archivo de la instalación (3 (3)).

### CU-7f hecho (2026-12-21, servidor)

Es el paso que CU-8 espera: se une antes de CU-8 y antes de que una empresa real registre cosechas (condiciones (a) y (b) de la
respuesta del 2026-12-15). Migraciones de Cultivos `0038` (columnas y llaves), `0039` (relleno, `--custom`), `0040` (función, `--custom`) y `0041` (marca `recibida_tras_cierre`, respuesta del 2026-12-21).

- **Configuración fija por ciclo (ajuste C).** `cultivos.ciclos` suma `coproducto_aparte`, `subproducto_aparte` y `sin_produccion_esperada`
  (nulas mientras el ciclo no tenga cosechas; un check pide las tres o ninguna y valida cada valor). La primera cosecha que se registra copia la
  configuración vigente en el ciclo (`Ciclo.fijarConfiguracionDeCosechas`, `conLaConfiguracionDelCiclo`) y todas las siguientes la usan, aunque
  la configuración cambie; un cambio rige para los ciclos que todavía no tienen cosechas. Los demás parámetros (umbral, costo provisional,
  carencia, subproducto tras el cierre) siguen siendo los vigentes. Las tres columnas se agregaron a las columnas editables de `cultivos.ciclos`
  (`restricciones-de-cultivos.ts`) y no salen en el DTO del ciclo.
- **Migración `0039`: condición (c).** Los ciclos que ya tienen alguna cosecha (vigente o anulada) copian la configuración vigente de su empresa al
  migrar: valor de la empresa, si no el de la cuenta, si no el de la instalación guardado en la base, y si no el predeterminado. Repetible (solo
  toca ciclos sin copia). Una prueba de API corre el archivo SQL contra la base.
- **`subproducto_tras_cierre` con `costo_cero` y `otros_ingresos`** (`rechazar` sigue predeterminado; sigue auditada y pública). Solo entran
  subproductos y solo a un ciclo `cerrado` (nunca `anulado`); principal, coproducto o una mezcla siguen pidiendo reabrir
  (`ciclo_no_abierto`). Reglas (`decidirTrasElCierre`): la fecha de la cosecha no puede ser anterior al cierre (`cosecha_anterior_al_cierre`) y el
  cierre no puede ser de hace más de N días contados hasta hoy (`subproducto_fuera_de_ventana`), con la clave nueva
  `cultivos.cosechas.dias_subproducto_tras_cierre` (cuenta y empresa, pública, 90 por omisión, 1 a 730).
  - `costo_cero`: entra a costo 0, sin fila en el auxiliar; solo si el subproducto es de poca importancia (el mismo aviso y umbral); si pasa del
    umbral se rechaza con `subproducto_importante_tras_cierre` (texto propio con el umbral: vender directo en Ventas; CU-8 le suma «o reabra el ciclo»).
  - `otros_ingresos`: entra a su valor neto (cantidad × precio de referencia − costos de venta), sin tope de saldo y sin tocar el costo del ciclo.
    La cosecha queda con la valuación nueva `otros_ingresos` y la columna `cosechas.cuenta_de_otros_ingresos_id` (llave compuesta con la empresa
    hacia `contabilidad.cuentas`; un check pide la cuenta si y solo si la valuación es `otros_ingresos`). Los eventos `cultivos.cosecha_registrada` y
    `cultivos.cosecha_anulada` llevan `valuacion` y `cuentaDeOtrosIngresosId`; Contabilidad (CU-CT) debita el inventario y acredita esa cuenta.
  - **«Sin la cuenta no se puede elegir»:** la cuenta se configura con `cultivos.cosechas.cuenta_otros_ingresos_subproductos` (solo empresa,
    auditada, identificador de una cuenta de la empresa en Contabilidad, nulo por omisión). El core no valida una clave contra otra, así que
    el valor `otros_ingresos` se puede guardar pero **la cosecha se rechaza** con `cuenta_de_otros_ingresos_invalida` si la cuenta falta o no es una
    cuenta de resultados, de detalle, activa y acreedora (respuesta del 2026-12-21). La pantalla de configuración (cliente) debe impedir elegirlo sin cuenta.
  - Anular un subproducto recibido tras el cierre **no pide reabrir**: `cicloParaAnularCosecha` deja anular solo las cosechas con la marca
    `recibida_tras_cierre` (la fila contraria del auxiliar no existe porque nunca hubo fila). Una cosecha que existía al cerrar, aunque sea solo de
    subproductos y de la fecha del cierre, pide reabrir el ciclo (respuesta del 2026-12-21).
  - La descripción de la clave trae la advertencia del 31 de diciembre (adelanto de renta en el régimen sobre las utilidades; que lo confirme el
    contador de la empresa), sin citar el artículo (decisión 10).
- **Aviso `subproducto_importante` en valor neto (NIIF para las Pymes 13.10).** Numerador y denominador van netos de los costos de venta de cada
  renglón (nulo cuenta como 0): `subproductoEsImportante` y la función `cultivos.valor_cosechado_del_ciclo` (migración `0040`, solo cambia la
  función). El umbral no cambia (10 %, cuenta y empresa).
- **Lista para elegir de Registrar cosecha** (`GET /cultivos/catalogos`, solo para quien tiene `cultivos.cosechas.crear`, no para Pérdidas):
  `ciclosCerradosParaSubproductos` (id, código, nombre, localidad y fecha de cierre de los cerrados dentro de la ventana) y
  `productosDeCiclosCerrados` (de cada uno, solo los productos con papel de subproducto). Vienen vacíos con `rechazar`. El mensaje de
  `subproducto_de_ciclo_cerrado` ya estaba corregido en CU-7c; CU-8 le suma «o reabra el ciclo».
- **Decisiones del programador** (revisar): (1) la copia queda en el ciclo aunque después se anulen todas sus cosechas (no se «libera»);
  (2) se copia también en un ciclo de formación; (3) el relleno de la `0039` no puede leer el archivo de configuración de la instalación
  (`RUTA_CONFIG_INSTALACION`): si ahí se fijó alguno de los tres valores y la base no, el ciclo toma el predeterminado; (4) la ventana de días se
  cuenta desde la fecha de cierre hasta **hoy** (no hasta la fecha de la cosecha), para que el plazo no se alargue con fechas atrasadas;
  (5) con el ciclo cerrado rige solo `subproducto_tras_cierre` (la respuesta del 2026-12-21 corrigió esto: `subproducto_aparte = rechazar` ya no
  aplica); (6) el texto de `subproducto_importante_tras_cierre` es nuevo (corregido el 2026-12-21). Todas quedaron decididas en esa respuesta.
- **Pendientes.** (a) **Ajuste A (tope del principal en su valor neto realizable) no se tocó**: no se modificó `reparto-conjunto.ts`; sigue siendo
  requisito de CU-8 (el «Deterioro posible» del cierre). (b) Cliente (ahora CU-7g, respuesta del 2026-12-21): la ayuda de `otros_ingresos` con la advertencia (ya está en la
  descripción de la clave), el grupo «Cerrados (solo subproductos)» de Registrar cosecha con las dos listas nuevas, la pantalla de la cuenta de
  otros ingresos y que no deje elegir `otros_ingresos` sin ella. (c) CU-8: sumar «o reabra el ciclo» al mensaje de `subproducto_de_ciclo_cerrado`;
  el cierre debe tratar las cosechas `otros_ingresos` y las de costo cero posteriores al cierre como ajenas al costo del ciclo. (d) CU-CT:
  Contabilidad escucha la valuación `otros_ingresos` con su cuenta. (e) Nada cierra todavía un ciclo (CU-8): las pruebas de API lo cierran por SQL.

#### Respuesta del representante del usuario (2026-12-21) a la segunda revisión de CU-7f

**Resumen de los dictámenes**
- **Agrónomo: correcto con ajustes.**
  - En la finca, el rastrojo de milpa, el tabaco de desecho y la papaya de rechazo casi siempre tienen un precio conocido, porque el encargado ya lo negoció con el ganadero o el coyote. Pedir el precio no frena el trabajo.
  - Hoy un subproducto sin precio vale 0 y entra a costo cero, también en un siniestro total. Eso contradice la decisión 5 del 2026-12-21.
  - Recomienda exigir el precio, fijo (opción A), y no tratar como importante al subproducto sin precio (opción B), porque el mensaje «vale más del 10 %» engaña cuando no hay valor. Opcional en CU-7g: pedir el precio en la misma pantalla de cosecha.
  - Con `otros_ingresos`, recomienda que el servidor no emita el aviso.
  - Recomienda la fecha en dd/mm/aaaa.
  - Da el caso para la prueba: maíz y rastrojo.
- **Contador: correcto con ajustes.**
  - Sin precio, la regla del umbral queda vacía. La NIIF para las Pymes 13.10 solo permite la simplificación si el subproducto es de poca importancia, y la materialidad (2.6) no se juzga sin un valor.
  - Opción A, fija, también para `sin_valor` con el ciclo abierto. Un principal sin precio que cuenta 0 en el denominador es aceptable, porque el aviso sale de más y no de menos.
  - Un rastrojo que de verdad no tiene valor (se quema o se incorpora al suelo) no es inventario (13.1).
  - Con `otros_ingresos`, `subproductoImportante: false`.
  - Confirma que las entradas a costo cero y las de `otros_ingresos` recibidas tras el cierre se suman al umbral y que CU-8 no las cuenta en el costo conjunto.
  - Para CU-8: reabrir el ciclo exige anular antes las cosechas con `recibida_tras_cierre`, y la configuración fijada en un siniestro total se conserva (10.7 y 10.8).
  - No hay efecto fiscal nuevo.
  - Con estos dos dictámenes queda cumplida la revisión del contador que la decisión 5 pedía con CU-8.

**Decisiones**

1. **Subproducto sin precio de referencia (bajos 1 y 7): se exige el precio para medir la importancia (opción A).**
   - Alcance:
     - Con el ciclo cerrado y `subproducto_tras_cierre = costo_cero`, el subproducto sin precio se rechaza con `PrecioDeReferenciaFaltante`, igual que ya hace `otros_ingresos`.
     - Se aplica igual a `subproducto_aparte = sin_valor` con el ciclo abierto, que usa la misma función.
   - Texto del rechazo: «Para recibir este subproducto a costo cero hace falta su precio de referencia, aunque sea estimado: con él se comprueba que es de poca importancia. Póngalo en el producto del cultivo o véndalo directo en Ventas como otro ingreso.»
   - El siniestro total queda cerrado: con valor cosechado 0, todo subproducto con precio resulta importante y se rechaza (decisión 5).
   - Un principal sin precio sigue contando 0 en el denominador, porque es prudente.
   - **Fijo, no configurable.** No es una elección de negocio: es la condición de medición de 13.10. Sin un valor no se puede afirmar que el subproducto sea de poca importancia, y dejar el precio vacío no debe servir para saltarse el umbral.
   - Siguen configurables, como están:
     - el umbral (10 %, cuenta y empresa);
     - `subproducto_tras_cierre` (`rechazar` por omisión);
     - la ventana de días (90).
   - **Se hace en CU-7f antes de unir.** Es un cambio pequeño y cierra una decisión ya aprobada.
   - Para CU-7g (opcional, recomendado por el trabajo diario): si el producto no tiene precio, Registrar cosecha lo pide en la misma pantalla, en un solo campo en Q por unidad. Así el encargado no tiene que ir al catálogo.
   - Motivo: los dos especialistas coinciden, y el dueño prefiere lo correcto en lo contable.

2. **Aviso `subproducto_importante` con `otros_ingresos` (bajo 2): el servidor no lo emite.**
   - Con `otros_ingresos` devuelve `subproductoImportante: false`, porque esa valuación no depende del umbral y el aviso no cambia nada de lo que el operador hace.
   - La decisión va en el servidor: el cliente no calcula reglas.
   - Es fijo.
   - Para CU-8 (opcional): mostrar en la ficha del ciclo, como dato para el contador, los subproductos importantes recibidos tras el cierre, que podrían ser en realidad un coproducto.

3. **Fecha de `subproducto_fuera_de_ventana` (bajo 8): va en dd/mm/aaaa**, por ejemplo «se podía anotar hasta el 21/03/2027». Es la forma en que se lee una fecha en Guatemala. Se hace en CU-7f.

4. **Prueba de API con lo neto y lo bruto a lados distintos del umbral (hallazgo medio): se hace en CU-7f antes de unir.**
   - Caso de la finca de referencia, con umbral del 10 %:

     | Renglón | Cantidad × precio | Costos de venta | Neto |
     |---|---|---|---|
     | Maíz grano (principal) | 50 qq × Q200 | 30 % | Q7,000 |
     | Rastrojo en pie (subproducto) | 2 mz × Q500 | 0 % | Q1,000 |

   - En bruto el rastrojo pesa 9.09 % (no llega al umbral). En neto pesa 12.5 % (pasa del umbral).
   - Comprueba:
     - (a) con el ciclo abierto sale el aviso `subproducto_importante`;
     - (b) con el ciclo cerrado (el principal se registró antes) y `costo_cero` sale el rechazo `subproducto_importante_tras_cierre`;
     - (c) el mismo caso con `otros_ingresos` entra por Q1,000 y sin el aviso (decisión 2);
     - (d) un subproducto sin precio con `costo_cero` se rechaza con `PrecioDeReferenciaFaltante` (decisión 1).

5. **Para CU-8 (bajos 3, 5 y 9).**
   - Sin cambios en CU-7f:
     - El cierre no cuenta en el costo conjunto las cosechas `recibida_tras_cierre`, que se identifican por la marca. El contador lo confirmó.
     - En un siniestro total, la configuración que fija el primer subproducto tras el cierre se conserva al reabrir.
   - Valores que se proponen para el diseño de CU-8:
     - Para reabrir un ciclo, primero se anulan sus cosechas con `recibida_tras_cierre` y después se vuelven a registrar con el ciclo abierto, para no mezclar dos bases de valuación ni duplicar un ingreso. Coincide con no cambiar registros ya hechos. (reemplazada por la decisión 2 de la respuesta del 2026-12-21 a los hallazgos de CU-8).
     - Se suma un disparador o un check que impida cambiar `coproducto_aparte`, `subproducto_aparte` y `sin_produccion_esperada` una vez fijadas. Hoy solo lo garantiza el dominio, y es un control barato que hace fija una regla ya acordada.
     - Se suma una prueba contra la base de la fijación en el siniestro total.

6. **Menores.**
   - En `ObtenerCatalogosDeCultivos`, la lista `abiertos` se llama `ciclos`. Se hace en CU-7f.
   - La nota de la decisión 3 (3), revisar los ciclos rellenados por la `0039`, se pasa a `docs/INSTALACION.md` cuando esa guía se escriba. Queda anotada en `PLAN.md`.

**Para unir CU-7f:** decisiones 1, 2, 3, 4 y el cambio de nombre de la 6. Lo de la decisión 5 queda con dueño en CU-8, y la pantalla de precio en cosecha queda en CU-7g.

**Hecho en CU-7f con esta respuesta (2026-12-21):** decisión 1 (`exigirPrecioParaMedirLaImportancia` en `costear-tras-el-cierre.ts`, usada por `costo_cero` y por `sin_valor`); decisión 2 (`otros_ingresos` devuelve `subproductoImportante: false`); decisión 3 (`enDiaMesAnio` en `subproducto-tras-cierre.ts`); decisión 4 (prueba `cultivos-cosechas-valor-neto.api.prueba.ts`, casos a, b y c); cambio de nombre de la decisión 6. **Nota:** el caso (d) de la decisión 4 se prueba solo con dobles (casos de uso de cosechas tras el cierre y `aparte`), porque la restricción de `cultivos.productos_de_cultivo` impide guardar un subproducto sin precio y la API no lo deja crear. **Con dueño en otros pasos:** CU-7g (campo de precio en Registrar cosecha si el producto no lo tiene); CU-8 (decisión 5: anular antes las cosechas `recibida_tras_cierre` para reabrir (reemplazada por la decisión 2 de la respuesta del 2026-12-21 a los hallazgos de CU-8), check o disparador que fije las tres columnas de configuración del ciclo, prueba contra la base de la fijación en el siniestro total, y mostrar en la ficha los subproductos importantes recibidos tras el cierre); `docs/INSTALACION.md` (nota de la `0039`).


### CU-8: rebasado sobre CU-7f (2026-12-21)

**Respuesta del representante del usuario (2026-12-21), CU-8 rebasado sobre CU-7f**

Dictámenes:
- **agronomo-guatemala:** correcto con ajustes. En la finca, lo que sale después del cierre (rastrojo de milpa, descarte o capote de tabaco, papaya de rechazo) se anota cuando se vende y no debe reabrir el costo. El mensaje tiene que decirle a quien anota qué hacer. Recomienda los niveles cuenta y empresa para el aviso de subproducto pendiente. El tope renglón por renglón le parece normal en el campo.
- **contador-guatemala:** correcto con ajustes. Para unir hay que cumplir los puntos 1, 2, 3 y 5, renumerar la migración y corregir el TSDoc del punto 7. La deducibilidad del deterioro para ISR queda para CU-CT (opinión preliminar: no es deducible mientras no se realice y se trata como diferencia temporaria, NIIF Pymes 29).

Decisiones:
1. **Método del cierre.** El cierre usa la configuración copiada en el ciclo (`copia_del_ciclo`). Si el ciclo nunca tuvo cosechas, copia en el ciclo la vigente en la misma transacción y la guarda en `cierres_de_ciclo` con el origen `vigente_al_cerrar`. Si se reabre y se vuelve a cerrar, usa esa misma copia. Queda fijo, porque es uniformidad y rastro de auditoría (NIIF Pymes 10.7 y 13.10; Código de Comercio art. 368; Código Tributario art. 112).
2. **Ajuste A.** El principal con precio de referencia lleva siempre un tope en su valor neto realizable. Lo que nadie absorbe se queda en el saldo del ciclo y el cierre lo informa como «Deterioro posible». Al unir se comprueba que `repartirConTope` siga en uso y que el reparto de CU-7f no lo pise. Queda fijo (NIIF Pymes 13.19 y 27.2 a 27.4). Lo único que se puede apagar es el aviso `cultivos.cosechas.avisar_costo_sin_absorber` (niveles cuenta y empresa, encendido por omisión). Sin precio de referencia no hay tope y el cierre avisa, como ya estaba acordado.
3. **Fuera del costo conjunto.** Las cosechas `otros_ingresos` y las de costo cero marcadas `recibida_tras_cierre` quedan fuera del costo conjunto. Se reconocen por su marca, nunca por la fecha:
   - (a) no reciben centavos ni pesan en el reparto;
   - (b) no entran en el término «subproductos» del cuadre;
   - (c) sí cuentan en el valor cosechado acumulado para medir la importancia;
   - (d) siguen fuera aunque se reabra el ciclo.

   Si la empresa quiere meterlas al costo conjunto, las anula y las vuelve a anotar con el ciclo abierto. Queda fijo, para no contarlas dos veces.
4. **Mensaje de `subproducto_de_ciclo_cerrado`:** «El ciclo ya está cerrado y la empresa no recibe subproductos después del cierre. Véndalo directo en Ventas como otro ingreso o, si el período lo permite, reabra el ciclo (o pida que lo reabran) para incluirlo en su costo.» Une el texto del contador y el del agrónomo: quien anota no siempre tiene `ciclos.reabrir`.
5. **`costo_cero` con el ciclo cerrado y sin precio de referencia.** Se exige el precio de referencia (`PrecioDeReferenciaFaltante`), igual que en `otros_ingresos`, y se hace ya en CU-8. Sin precio no se puede medir la importancia. Con eso se cumple la decisión 5 del 2026-12-21 (sin cosecha principal, todo subproducto es importante) y el umbral de `costo_cero` (decisión 5 de la respuesta del 2026-12-16). Queda fijo (NIIF Pymes 13.10).
6. **Migración `0045`.** Los cierres que ya existen se llenan con la copia del ciclo (la que llenó la migración de CU-7f). Si el ciclo no tiene copia, se usa la configuración vigente de su empresa, nunca los predeterminados del código. Esos cierres llevan su propio origen, `relleno_por_migracion`, para no hacerlos pasar por una copia del ciclo; `arquitecto-de-datos` ajusta el check. La migración se renumera detrás de las de CU-7f. Hoy no hay clientes, así que no tiene efecto real.
7. **Tope por renglón.** Es aceptable (NIIF Pymes 27.3: partida por partida o agrupando partidas similares). Dentro de un mismo artículo, las unidades pueden quedar con costos unitarios distintos, y luego Inventarios promedia el costo al recibir. Se corrige el TSDoc de `repartirEnDosNiveles` y se deja anotado aquí para CU-CT y para quien audite.
8. **Deducibilidad del `deterioro_del_ciclo` para ISR.** Se decide en CU-CT, después de cotejar el texto oficial del Decreto 10-2012. No frena CU-8.
9. **`cultivos.cierre.avisar_subproducto_pendiente`.** Pasa a los niveles cuenta y empresa, como las demás claves de aviso, encendido por omisión.

Bajos de código que se corrigen al rebasar: el TSDoc huérfano de `preparar-cierre.ts` y el `for update` innecesario de ProponerCierre.

Orden de unión: primero CU-7f y después CU-8 rebasado sobre CU-7f (ya estaba acordado).

**Hecho en CU-8 con esta respuesta (2026-12-21):**
- **Rebase.** Merge de verdad de la base `1f949e1e` y de la rama de CU-7f. Las migraciones de CU-8 pasan de `0038`-`0045` a `0042`-`0049` (sus instantáneas se rehicieron sumando las columnas de CU-7f en `ciclos` y `cosechas`; `bd:generar` no encuentra diferencias) y se suma la `0050`.
- **Decisión 1.** `metodoDelCierre(configuracion, { operador, ciclo })` usa `ciclo.configuracionDeCosechas` (origen `copia_del_ciclo`); si es nula, copia en el ciclo la vigente (`fijarConfiguracionDeCosechas`), el cierre guarda el ciclo en la misma transacción y el origen es `vigente_al_cerrar`. Al reabrir y cerrar de nuevo se usa la misma copia. Pruebas de casos de uso y de API (`cultivos-cierres-metodo`).
- **Decisión 2.** Comprobado: `repartirConTope` sigue en uso en `reparto-conjunto.ts` y el reparto de CU-7f no lo pisa; `costoSinAbsorber` se suma a los costeos tras el cierre (en falso). Las pruebas del tope y del cuadre del cierre siguen en verde.
- **Decisión 3.** `renglones_para_cierre` (migración `0050`) y las consultas de movimientos posteriores al cierre (`movimientos-posteriores.drizzle.ts`) dejan fuera las cosechas con `recibida_tras_cierre`; las de `otros_ingresos` ya quedaban fuera por su valuación (`valuacion = 'costo'`). El valor cosechado acumulado (`valor_cosechado_del_ciclo`) no cambia: las sigue contando. Prueba de API `cultivos-cierres-tras-cierre`: con el rastrojo anotado tras el cierre se reabre y se cierra de nuevo en la misma fecha con el mismo costo.
- **Decisión 4.** Mensaje de `SubproductoDeCicloCerrado` con «o, si el período lo permite, reabra el ciclo (o pida que lo reabran)».
- **Decisión 5.** Ya estaba hecha en CU-7f (`exigirPrecioParaMedirLaImportancia`, usada por `costo_cero`); sus pruebas siguen en verde (también la del siniestro total).
- **Decisión 6.** La `0049` llena los cierres existentes con la copia del ciclo o, si no la tiene, con la configuración vigente de su empresa (empresa, cuenta, instalación guardada en la base y predeterminado), con el origen `relleno_por_migracion`; el check de `cierres_de_ciclo` y el tipo `MetodoDelCierre['origen']` lo aceptan. El archivo de configuración de la instalación no se lee desde SQL. Sin clientes hoy no tiene efecto real.
- **Decisión 7.** TSDoc de `repartirEnDosNiveles` corregido (el tope se aplica renglón por renglón y las unidades de un artículo pueden quedar con costos unitarios distintos; Inventarios promedia al recibir). **Para CU-CT y para quien audite:** no se debe suponer un costo unitario único por artículo en un ciclo cerrado.
- **Decisión 9.** `cultivos.cierre.avisar_subproducto_pendiente` en los niveles cuenta y empresa. Prueba.
- **Bajos.** TSDoc huérfano de `preparar-cierre.ts` puesto sobre `leer`; `ProponerCierre` lee el ciclo sin bloquearlo (`RepositorioCiclos.buscar` y `cicloParaLeer`); prueba de que no llama a `buscarBloqueando`.
- **Pendiente (decisión 8):** la deducibilidad del `deterioro_del_ciclo` para ISR, en CU-CT.

### CU-8: hallazgos de la revisión de CU-8 rebasado (2026-12-21)

#### Respuesta del representante del usuario (2026-12-21), hallazgos de la revisión de CU-8 (rebasado sobre CU-7f)

**Resumen de los dictámenes**
- **contador-guatemala: correcto con ajustes.**
  - Hallazgo 1 (journal): es un error de código, pero impide unir. Si la `0050` se salta, el cierre vuelve a contar en el costo conjunto las cosechas `recibida_tras_cierre`, y quedan contadas dos veces (NIIF para las Pymes 13.10). Le parece bien la prueba de que `when` crezca.
  - Hallazgo 2a: debe regir la decisión 3(d) del rebase. La propuesta de la decisión 5 de CU-7f (anular antes de reabrir) queda reemplazada. Anular muchas veces no se puede, porque el rastrojo o el rechazo ya se vendió y facturó, y obliga a anular registros correctos. La marca ya evita contarlas dos veces. Pide un aviso al reabrir, sin opción por empresa (10.7).
  - Hallazgo 2b: el control en la base de las tres columnas hace falta y va en CU-8. Sin él, un segundo cierre puede salir con otro método (10.7 y 13.10; Código de Comercio, art. 368; Código Tributario, art. 112). Regla: de vacías a llenas una sola vez; nunca cambiar ni volver a vacío. Los rellenos de la `0039` y la `0049` no se ven afectados.
  - Hallazgo 2c: la prueba contra la base y la ficha deben tener dueño escrito; la ficha no la exige ninguna ley.
  - Hallazgo 3: no es contable. CU-8 no depende de CU-7g, porque la API ya rechaza un subproducto sin precio.
- **agronomo-guatemala: correcto con ajustes.**
  - Rige la 3(d). El motivo más común para reabrir es un gasto tardío (planilla, flete, agroquímico) o un dato que corregir. Exigir anular el rastrojo, el capote o la papaya de rechazo estorba, deja existencias en negativo y obliga a deshacer trabajo ajeno.
  - Pide el aviso al reabrir.
  - Fijar el método del ciclo es correcto en el campo: la milpa que empieza con el rastrojo como subproducto termina igual.
  - El siniestro total es frecuente (papaya con virosis o viento, milpa acamada) y conviene probarlo contra la base.
  - La ficha con los subproductos tras el cierre es útil, pero no frena la unión.

**Decisiones**

1. **Orden del journal de Cultivos (hallazgo 1).**
   - La `0050_cu8_sin_tras_cierre_en_el_cierre` se rehace con un `when` mayor que el de la `0049`. Si hay que regenerarla, se regenera; no está aplicada en producción.
   - Se suma una prueba que recorre el `meta/_journal.json` de **cada** módulo y exige que `when` crezca en cada entrada, en el mismo orden que `idx`.
   - Las bases de desarrollo y de pruebas que ya tengan la `0049` se recrean o reciben la `0050` con el arreglo. `globalSetup` ya recrea las de pruebas cuando el historial no concuerda.
   - Impide unir. Es fijo: es integridad del migrador, no una elección de negocio.

2. **Reabrir con cosechas recibidas tras el cierre (hallazgo 2, contradicción).**
   - Rige la **decisión 3(d)** de «CU-8: rebasado sobre CU-7f»: se reabre **sin** anular las cosechas `recibida_tras_cierre`, y siguen fuera del costo conjunto aunque el ciclo se reabra y se vuelva a cerrar.
   - La propuesta de la decisión 5 de la segunda revisión de CU-7f («para reabrir, primero se anulan…») queda **reemplazada**. En esa decisión y en su «Hecho en CU-7f… con dueño en otros pasos» se anota: «reemplazada por la decisión 2 de la respuesta del 2026-12-21 a los hallazgos de CU-8».
   - Si la empresa quiere meterlas al costo conjunto, las anula y las vuelve a anotar con el ciclo abierto (ya lo dice la 3(d)).
   - **Aviso al reabrir**, en CU-8 y antes de unir:
     - La respuesta de reabrir (`{ cierre, avisos }`) suma el aviso `cosechas_tras_cierre_fuera_del_costo` cuando el ciclo tiene cosechas vigentes con la marca. Lleva la cantidad y no lleva montos.
     - Texto: «Este ciclo tiene N cosechas anotadas después del cierre (rastrojo, descarte…). Quedan fuera del costo del ciclo. Si quiere incluirlas, anúlelas y vuelva a anotarlas con el ciclo abierto.»
     - CU-8c lo muestra.
     - Prueba de caso de uso o de API.
   - **No es configurable.** Que esas cosechas queden fuera es uniformidad de valuación (NIIF para las Pymes 10.7 y 13.10). El aviso es solo informativo y sale solo cuando hay esas cosechas.

3. **Control en la base de la configuración copiada en el ciclo (hallazgo 2, punto 1).**
   - Va **en CU-8, antes de unir**, con una migración nueva detrás de la `0050` y su `when` en orden.
   - Disparador `before update` en `cultivos.ciclos`:
     - permite pasar **una sola vez** de las tres columnas (`coproducto_aparte`, `subproducto_aparte`, `sin_produccion_esperada`) vacías a las tres llenas;
     - rechaza cambiar un valor ya fijado y rechaza volver a dejarlo vacío.
   - Rige para todos los roles. Los rellenos de la `0039` y la `0049` van de vacío a lleno y no se ven afectados.
   - El detalle técnico (disparador o check, código del error) lo define `arquitecto-de-datos`. El dominio ya lo impide, así que si la base lo rechaza es un fallo inesperado.
   - Pruebas contra la base, como `arrancar_app`:
     - (a) fijar desde vacío funciona;
     - (b) cambiar un valor fijado falla;
     - (c) volver a vacío falla.
   - Fijo: el método no cambia a mitad del ciclo (10.7).

4. **Prueba contra la base del siniestro total (hallazgo 2, punto 2).** Va **en CU-8, antes de unir**. Es una prueba de API:
   - Se cierra un ciclo sin cosechas: el ciclo copia la configuración vigente y el cierre la guarda con origen `vigente_al_cerrar`.
   - Se cambia la configuración de la empresa.
   - Con `otros_ingresos` se anota un subproducto tras el cierre.
   - Se reabre (sale el aviso de la decisión 2) y se vuelve a cerrar.
   - La prueba exige: el mismo método en los dos cierres, la copia del ciclo intacta y el subproducto fuera del costo conjunto.
   - Con `costo_cero`, un subproducto con precio se rechaza con `subproducto_importante_tras_cierre`.

5. **Subproductos importantes recibidos tras el cierre en la ficha (hallazgo 2, punto 3, opcional).** No frena la unión. Queda con dueño:
   - **CU-8c:** la pestaña Cosechas del ciclo marca «Recibida tras el cierre». Si el DTO no trae la marca, CU-8c la suma.
   - **CU-10:** el reporte da, solo con `cultivos.costos.ver`, el peso neto de cada cosecha recibida tras el cierre sobre lo cosechado del ciclo y señala las que pasan `cultivos.cosechas.umbral_subproducto_importante`. Pueden ser en realidad un coproducto.
   - **CU-10c:** lo muestra.
   - Sin configuración nueva: el umbral ya existe (10 %, cuenta y empresa).

6. **Orden de unión (hallazgo 3).**
   - Se quita la condición (a) de la decisión 2 de la respuesta del 2026-12-21 a la revisión de CU-7f («CU-7g se une antes que CU-8»). Esa condición era del representante, no del dueño.
   - Se mantiene la condición (b): **CU-7g se une antes de que una empresa real registre cosechas**. De preferencia va antes de CU-8c, porque los dos tocan la guía del subproducto, pero no es condición.
   - CU-7f puede entrar en la misma integración que CU-8 si cumple dos cosas: sus commits van primero en la historia y no le quedan hallazgos abiertos. El coordinador lo comprueba. Así se cumple «primero CU-7f y después CU-8».
   - En la fila CU-7g de §16, «condiciones: (a)… (b)…» queda como «condición: se une antes de que una empresa real registre cosechas (la (a) se quitó en la respuesta del 2026-12-21 a los hallazgos de CU-8)».

7. **De paso, en CU-8:** comprobar que el mensaje de `subproducto_importante_tras_cierre` ya lleve «o reabra el ciclo». La decisión 3 (6) de la revisión de CU-7f lo dejó para CU-8, y la decisión 4 del rebase solo cambió `subproducto_de_ciclo_cerrado`. Si falta, se suma con la misma forma: «o, si el período lo permite, reabra el ciclo (o pida que lo reabran)».

**Configurable.** Nada nuevo. Queda fijo, porque la norma o la integridad no dejan elegir:
- el orden del journal;
- que lo recibido tras el cierre quede fuera del costo al reabrir;
- el disparador de las tres columnas.

Siguen como estaban:

| Clave | Predeterminado | Niveles |
|---|---|---|
| `cultivos.cosechas.subproducto_tras_cierre` | `rechazar` | Cuenta y empresa, auditada |
| `cultivos.cosechas.umbral_subproducto_importante` | 10 % | Cuenta y empresa |
| `cultivos.cosechas.dias_subproducto_tras_cierre` | 90 | Cuenta y empresa |

**Por qué**
- Se sigue a los especialistas, que coinciden y traen argumentos.
- Lo correcto en lo contable va primero: nada se cuenta dos veces y el método no cambia a mitad del ciclo.
- No se cambian registros ya hechos: no se obliga a anular cosechas ni ventas correctas para reabrir.
- Se bloquea donde se rompe un control (journal, columnas fijas) y se avisa donde el riesgo es bajo (reabrir).
- No se frena un paso por falta de clientes: CU-7g solo debe llegar antes de que haya cosechas reales.
- No se escala al dueño: no hay gasto ni nada irreversible, no se cambia una decisión suya ni el PLAN, y la condición de orden que se quita era del representante.

**Para unir CU-8:** decisiones 1, 2 (anotación y aviso), 3, 4 y 7. La 5 queda en CU-8c, CU-10 y CU-10c; la 6 la cumple el coordinador al integrar.

**Hecho en CU-8 con esta respuesta (2026-12-21):**
- **Decisión 1.** El `when` de la `0050` pasa a `1797949700000` (mayor que el de la `0049`) y la `0051` lleva uno aún mayor. Prueba `orden-de-migraciones.prueba.ts`: recorre el journal de cada módulo y exige `idx` sin huecos y `when` creciente. Las bases que ya tengan la `0049` se recrean (`globalSetup` lo hace con las de pruebas).
- **Decisión 2.** Anotación en la decisión 5 de CU-7f y en su «Hecho». Aviso `cosechas_tras_cierre_fuera_del_costo` en `ReabrirCiclo` (`aviso-de-cosechas-tras-el-cierre.ts`, con `ConsultasParaCerrar.cosechasRecibidasTrasElCierre`); solo lleva la cantidad. Prueba de casos de uso y de API.
- **Decisión 3.** Migración `0051`: función y disparador `ciclos_configuracion_de_cosechas_fija` (`before update of` las tres columnas; error `P0001`). Decisión del programador: se eligió disparador porque un check no ve el valor anterior. Prueba `cultivos-ciclos-configuracion-fija` como `arrancar_app` (a, b y c, y que otros cambios del ciclo siguen pasando); la prueba de la `0039` apaga el disparador un momento para simular un ciclo anterior a la migración.
- **Decisión 4.** `cultivos-cierres-siniestro-total.api.prueba.ts` (pérdida total sin cosechas, `otros_ingresos` y `costo_cero`).
- **Decisión 7.** `subproducto_importante_tras_cierre` ahora termina con «o, si el período lo permite, reabra el ciclo (o pida que lo reabran)».
- **Pendientes:** decisión 5 (CU-8c, CU-10 y CU-10c, anotados en la tabla de pasos); decisión 6 (coordinador).

### CU-8c hecho (2026-12-21, cliente)

Pantallas del cierre, de la plantación y lo que CU-7f dejó para el cliente. Una sola mini-corrección en el servidor: `CosechaDto` lleva `recibidaTrasCierre` (la marca ya existía en la tabla).

**Hecho**

- **Cerrar el ciclo** (ficha del ciclo en curso, permiso `cultivos.ciclos.cerrar`): ventana en dos pasos. Primero la fecha (otra fecha, la de la última cosecha o la del último movimiento) y la propuesta, que se recalcula sola medio segundo después de cada cambio (`POST …/cierre/propuesta`, se descartan respuestas viejas). Muestra el resumen con dinero solo si el servidor lo mandó, `rechazoDeFecha` con el botón «Usar el {fechaSugerida}», los avisos (`sin_precio_para_valor_neto`, `subproducto_pendiente`…) con el texto del servidor, el precio en finca de los productos sin precio copiado (vacío = catálogo; la ayuda dice «lo que paga el comprador en la finca, no de mayorista») y los ajustes de la renta en porcentaje: lo que se revierte solo se muestra; lo que falta devengar se puede bajar hasta 0 (pide motivo) o valorar con el valor de mercado del cierre. Al confirmar se ve un segundo paso con los avisos que dejó el cierre. Sin dinero visible (sin `costos.ver`) se puede cerrar igual.
- **Reabrir** (`cultivos.ciclos.reabrir`): motivo, resumen de lo que se deshace y, al terminar, todos los avisos de la reapertura (`parcela_con_otro_ocupante`, `repartos_sin_la_plantacion`, `cosechas_tras_cierre_fuera_del_costo`…) con el texto del servidor. Los errores (`parcela_ocupada_al_reabrir`, `plantacion_nueva_en_la_parcela`, período cerrado…) salen con su mensaje.
- **Pestaña «Cierre»** de un ciclo cerrado (solo con `costos.ver`): cifras del cierre y de dónde salió el método del costo conjunto. Se pide al abrirla; sale sola si el ciclo se reabre.
- **Marca «Recibida tras el cierre»** en las tarjetas de cosechas (usa `recibidaTrasCierre` del DTO).
- **Guía del subproducto** (`GuiaDeSubproductoTrasCierre`): el segundo camino ya es «Reabra el ciclo, anote el rastrojo y ciérrelo de nuevo». En la ficha del ciclo es un botón que abre la reapertura; en Registrar cosecha es un enlace a Ciclos. Ambos con `v-permiso="cultivos.ciclos.reabrir"`.
- **Plantación**: «Pasar a producción» (fecha; aviso `meses_de_formacion_distintos`), «Anular el inicio» (motivo; avisos) y «Retirar plantación» (causa y fecha), con permisos `iniciar-produccion` y `retirar`. Los botones solo se ofrecen si Activos fijos está activo y según el estado; el servidor decide al final.
- **Registrar cosecha**: el selector de ciclo agrega el grupo «Cerrados (solo subproductos)» con `ciclosCerradosParaSubproductos`, cada ciclo con «se puede anotar hasta el {fecha}» (cierre + `cultivos.cosechas.dias_subproducto_tras_cierre`, pública); al elegir uno solo se ofrecen sus subproductos (`productosDeCiclosCerrados`) y una nota dice que quedan fuera del costo. Con `rechazar` el servidor no manda ninguno y queda la guía de siempre. Pérdidas no cambia (nunca ciclos cerrados).
- **Configuración**: el core acepta editores propios por clave (`editoresDeConfiguracion` en el módulo del cliente). Cultivos aporta el de `cultivos.cosechas.cuenta_otros_ingresos_subproductos` (solo cuentas de resultados, de detalle, activas y acreedoras, por nombre; sin permiso de ver el plan de cuentas lo dice) y el de `cultivos.cosechas.subproducto_tras_cierre` (no deja elegir «otros ingresos» sin cuenta, ayuda con la advertencia del 31 de diciembre sin citar artículo, y aviso sin bloquear si `subproducto_aparte = rechazar` y el de tras cierre es distinto de `rechazar`).
- Pruebas del cliente: `edicion-de-cierre`, `detalles-de-cierre`, `acciones-de-plantacion`, `ciclos-cerrados-para-cosecha`, `reglas-de-subproducto-tras-cierre`, `editores-de-configuracion` y ampliadas `detalles-de-cosecha` y `usar-ficha-de-ciclo`; en el servidor se amplió `cultivos-cierres-tras-cierre.api.prueba.ts` (la marca en el DTO).

**Decisiones del programador**

- El cierre no pide confirmación aparte: la ventana ya es el resumen y el botón dice «Cerrar ciclo».
- El editor de `subproducto_tras_cierre` lee las variables hermanas con `GET /configuracion`; una cuenta recién escrita cuenta cuando se guarda (no antes).
- ~~Los contratos de renta se rotulan «Contrato 1, 2…» por orden, porque la propuesta no trae su número.~~ Resuelto: `AjusteDeRentaDto` lleva `numeroDeContrato` (ver «CU-8c: hallazgos de la revisión de Opus»).

**Pendientes**

- ~~Fecha del último devengo, precio propuesto (decisión 9) y número del contrato en el DTO.~~ Resueltos en «CU-8c: hallazgos de la revisión de Opus».
- CU-7g quedan los puntos (4) (precio de referencia en Registrar cosecha) y (5) solo en lo que el servidor mande como aviso de la cosecha (los rechazos ya se muestran con su texto).
- Un nombre de producto en los precios en finca sale de las cosechas del ciclo; sin permiso de ver cosechas se rotula «Producto».

### CU-8c: hallazgos de la revisión de Opus (2026-12-21)

**Respuesta del representante del usuario (2026-12-21), hallazgos de CU-8c**

Dictámenes: el contador y el agrónomo dicen «correcto con ajustes» y coinciden en los cinco puntos. El contador pide que lo anotado siga editable hasta confirmar, que se vean las reversiones (el monto solo con `costos.ver`), que el campo salga de `detalles` del error, que se oculte la valuación sin `costos.ver` y que la decisión 9 siga en CU-8c. El agrónomo pide la lista completa de precios con su origen, las reversiones en cantidad y unidad, el campo en la misma ventana, que se pueda cerrar sin `costos.ver` y que la decisión 9 siga en CU-8c porque los precios del maíz y la papaya cambian con la temporada. Con esos dictámenes quedan cumplidas las confirmaciones que el diseño pedía a los especialistas.

1. **Precios en finca.**
   - La ventana muestra todos los `preciosDeReferencia` de la propuesta, cada uno con su origen: «de la cosecha», «anotado al cerrar» o «del catálogo».
   - El precio copiado de la cosecha solo se lee y se corrige en la cosecha.
   - El anotado y el del catálogo se editan y se borran hasta pulsar «Cerrar ciclo».
   - Los campos salen de la propuesta más los artículos que ya están en `edicion.precios`, para que un recálculo no quite un campo a media cifra.
   - Se corrige la prueba `solo anota precio de lo que usa el catálogo`.
   - No se configura.
2. **Reversiones de la renta.**
   - Siempre se muestran y solo se leen: el número de contrato, la cantidad en la unidad de la renta («se revierten 3 qq de maíz devengados de más»), el porcentaje y el motivo.
   - El monto en quetzales sale solo con `cultivos.costos.ver`.
   - No se configura.
3. **Error que pide un dato de la ventana.**
   - Con `renta_sin_valor_para_ajustar` o `precio_de_referencia_faltante_al_cerrar`, la ventana ofrece el campo a partir de `detalles.contratoId` o `detalles.articuloId`, con el número de contrato o el producto, la unidad y «Q por unidad».
   - «Cerrar ciclo» se habilita cuando el dato está anotado y la propuesta se recalcula.
   - Sin `costos.ver` no se ofrece el campo. Sale el mensaje «Falta el valor de la renta del contrato N (o el precio en finca de [producto]); lo anota alguien con permiso de ver costos», sin cifras.
   - No se configura.
4. **Vista sin valores ni precios.**
   - Sin `cultivos.costos.ver` se ocultan el valor de mercado y el precio en finca.
   - Ese usuario sí puede cerrar: el servidor valúa con último devengo y luego precio de referencia (cambia en CU-5dec: punto 7 de la respuesta de CU-5de del 2026-12-23).
   - También puede bajar la renta hasta 0 con motivo, porque es una cantidad y queda auditada.
   - No se exige `costos.ver` para cerrar.
   - No se configura: lo decide el permiso de cada rol.
5. **Decisión 9 (devengo antiguo).** Se queda en CU-8c, con una mini-corrección del servidor.
   - `AjusteDeRentaDto` lleva `numeroDeContrato`, que reemplaza el rótulo «Contrato 1, 2…».
   - También lleva `fechaDelUltimoDevengo` (puede ser nula) y `precioPropuesto` con su origen (`cosecha_reciente`, `referencia` o `ultimo_devengo`).
   - El precio propuesto sale de la cosecha más reciente del mismo artículo en el ciclo. Si no hay o es más vieja que el último devengo, se usa el precio de referencia a la fecha del cierre.
   - Aviso «El último devengo es de [fecha]; revise el valor»: avisa pero no bloquea, y el valor sigue editable.
   - `diasParaDevengoAntiguo` se lee de la configuración pública de la sesión.
   - Configuración: `cultivos.renta_en_especie.dias_para_devengo_antiguo` = 90 por omisión, en empresa y cuenta. El valor 0 apaga el aviso.
   - Apagar el aviso por contrato con precio pactado: no se hace por ahora, porque Parcelas no guarda un precio pactado de la renta en especie. Queda pendiente para Parcelas.

CU-8c no se da por hecho mientras falten los puntos 1 a 5. Nada se escala al dueño: no hay dinero, nada es irreversible, no cambia ninguna decisión suya y los especialistas coinciden.

**Hecho (2026-12-21)**

- **Servidor (sin migraciones).** `AjusteDeRentaDto` suma `numeroDeContrato`, `articuloId`, `articuloNombre`, `unidad`, `porcentaje`, `fechaDelUltimoDevengo` (el mes del último devengo, nulo en el cierre ya guardado) y `precioPropuesto` (`valor` y `origen`; nulo sin `costos.ver`, en lo que se revierte y en el cierre guardado). Lo calcula `precioPropuestoDeRenta` (dominio, con prueba): la cosecha más reciente del mismo artículo con precio copiado y posterior al último devengo; si no, el de referencia del catálogo; si no hay, el del último devengo. Las lecturas del cierre guardado traen el número de contrato, el producto y la unidad con un `join`. `RentaSinValorParaAjustar` lleva en `detalles` el artículo y la unidad. `dias_para_devengo_antiguo` acepta 0 (apaga el aviso).
- **Precios (1).** `preciosDeLaVentana` junta los de la propuesta, los artículos con algo escrito y el que pidió el servidor, ordenados por nombre; cada uno con su origen. El de la cosecha se lee; los demás se editan hasta cerrar.
- **Reversiones (2).** La ventana pasa todos los ajustes; la reversión sale con el número de contrato, cantidad con unidad, producto, porcentaje y, con `costos.ver`, el monto.
- **Dato que pide el error (3).** `datoQueFalta` lee `detalles`; el dato se queda en la ventana hasta que la propuesta se calcula (no se va a media cifra) y la propuesta se descarta mientras haya error, así que «Cerrar ciclo» solo se habilita al recalcularse.
- **Sin `costos.ver` (4).** No se ofrecen el valor de mercado ni los precios en finca; sí la cantidad a devengar y su motivo.
- **Devengo antiguo (5).** Con más de `dias_para_devengo_antiguo` días del último devengo al cierre sale el aviso «El último devengo es de [fecha]; revise el valor.» y, si el servidor propuso precio, el botón «Usar Q … por unidad» con su origen.
- Pruebas nuevas: `dato-que-falta`, `precios-del-cierre`, `ajustes-de-renta-del-cierre` (cliente) y `precio-propuesto-de-renta` más cuatro casos en `casos-uso-de-cierres-renta` (servidor).

**Pendientes**

- **Parcelas:** guardar un precio pactado de la renta en especie para apagar el aviso por contrato.
- ~~**Servidor:** `preciosDeReferencia` no trae el precio copiado por la cosecha.~~ Resuelto en «CU-8c: hallazgos de la revisión de Opus, segunda vuelta».
- ~~El precio faltante de un producto no trae su unidad.~~ Resuelto en la segunda vuelta.
- El mensaje sin `costos.ver` lo escribe el servidor («Falta el precio de referencia de …; lo debe anotar quien tenga permiso de ver costos»), sin cifras.

### CU-8c: hallazgos de la revisión de Opus, segunda vuelta (2026-12-21)

**Respuesta del representante del usuario (2026-12-21), hallazgos de la revisión de CU-8c (segunda vuelta)**

Dictámenes:
- **Contador:** «correcto con ajustes». En el hallazgo 1, como control interno, lo que se confirma tiene que ser lo que se registra. Prefiere guardar junto con la propuesta la solicitud con que se calculó, revisar el motivo de las bajas contra los ajustes vigentes y no hacerlo configurable. En el hallazgo 2 dice que no es un cambio de alcance. El precio copiado es la base del reparto por valor relativo (NIIF para las PYMES 13.10) y es de cada renglón, no del artículo. Por eso pide una fila por artículo con el promedio ponderado, el número de cosechas y el rango de precios, una fila aparte editable para los renglones sin precio copiado, una prueba que cuadre con la liquidación, sin migración.
- **Agrónomo:** «correcto con ajustes». En el hallazgo 1 pide el botón apagado y «Calculando…» mientras se recalcula, sin espera muda cuando la señal es mala. En el hallazgo 2 dice que hay que cumplirlo en CU-8c. Pide una fila por artículo con la fecha de la cosecha más reciente, el número de cosechas y el rango de precios, cada precio con su unidad (qq, caja, ciento, libra), solo lectura con el enlace «Corregir en la cosecha» y todo oculto sin `cultivos.costos.ver`.

Con estos dictámenes quedan cumplidas las confirmaciones que se pedían a los especialistas.

1. **No se cierra con una propuesta vieja.**
   - «Cerrar ciclo» queda apagado y la ventana dice «Calculando…» mientras haya un recálculo esperando o una petición en curso.
   - La propuesta guarda la solicitud con que se calculó. Si no coincide con `solicitudDeCierre(edicion)`, no se cierra.
   - `faltaParaCerrar` y `hayBajaSinMotivo` se revisan contra lo que está escrito ahora.
   - La regla de cuándo se puede confirmar va en una función pura con su prueba `*.prueba.ts`.
   - No se configura: es un control, no una preferencia.
2. **Precios de la cosecha en la propuesta.** Es lo que ya se decidió en el punto 1 de la respuesta anterior; no es un cambio de alcance. Se quita el pendiente «Si se quiere verlo, se suma al liquidar el cierre».
   - `preciosDeReferencia` suma, por artículo con renglones de precio copiado, una entrada con origen `cosecha`. Lleva la cantidad total, la unidad, el valor relativo total y el precio promedio ponderado (valor ÷ cantidad).
   - Si los precios difieren, la entrada también lleva el número de cosechas, el precio mínimo y el máximo, y la fecha y el precio de la cosecha más reciente.
   - Se muestra así: «De la cosecha: Q x por [unidad], promedio de n cosechas (de Q a a Q b; la última, Q c el [fecha])».
   - Solo se lee, con el enlace «Corregir en la cosecha», que solo ve quien tiene permiso de editar cosechas.
   - Precedencia: el precio anotado o el del catálogo valúa solo los renglones sin precio copiado. Si un artículo tiene renglones de las dos clases, salen dos filas: la de la cosecha, que solo se lee, y la editable para el resto.
   - Todos los precios llevan su unidad. `precio_de_referencia_faltante_al_cerrar` también la lleva en `detalles`, así que el campo deja de decir «Q por unidad».
   - Sin `cultivos.costos.ver` se ocultan, como en el punto 4 anterior.
   - Prueba de API: dos cosechas del mismo artículo a precios distintos y otro artículo sin precio copiado. El promedio y la suma de valores tienen que cuadrar con el reparto de la liquidación.
   - No hace falta migración y no se configura: es transparencia del cálculo y no depende del rubro ni del régimen.

CU-8c no se da por hecho mientras falten estos dos puntos. Nada se escala al dueño: no se gasta dinero, nada es irreversible, no cambia ninguna decisión suya y los especialistas coinciden.

**Hecho (2026-12-21)**

- **Punto 1 (cliente).** `confirmacion-del-cierre.ts` (puro, con prueba): `propuestaVigente` exige propuesta, ningún recálculo esperando ni en curso y que la solicitud con que se calculó (`calculadaPara`) sea igual a `solicitudDeCierre(edicion)`; `faltaParaConfirmar` la pone antes de `faltaParaCerrar`, así la baja sin motivo se revisa contra lo escrito ahora. `usarPropuestaDeCierre` (archivo propio) anota `calculadaPara` y expone `calculando` (espera o petición) y `vigente`; el botón se apaga con `vigente` y dice «Calculando…», y el resumen se atenúa con `aria-busy`.
- **Punto 2 (servidor, sin migración).** `preciosDeLaCosecha` (dominio, con prueba) resume por artículo los renglones del conjunto con precio copiado: cantidad, valor, número de cosechas, promedio ponderado y, si difieren, mínimo, máximo y la cosecha más reciente. `preciosDeLaPropuesta` los une a los anotados o del catálogo (filas aparte) y pone la unidad de cada uno con `ConsultasParaCerrar.unidadesDeArticulos` (nombre de la unidad base). Sin `costos.ver` los precios y el valor salen nulos. `PrecioParaRepartirFaltante` lleva `unidad` en `detalles` y en el mensaje. El cierre guardado no cambia (solo guarda anotado y catálogo).
- **Punto 2 (cliente).** Una fila por artículo y clase (`llaveDelPrecio`); la de la cosecha con `textoDelPrecioDeCosecha` y el enlace «Corregir en la cosecha» (se abre aparte para no perder lo escrito), visible con `cultivos.cosechas.anular` (Cultivos no tiene permiso `editar` de cosechas: corregir una cosecha es anularla y registrarla de nuevo). El campo editable dice «Q por [unidad]».
- Pruebas: `precios-de-la-cosecha` (dominio, incluye el cuadre con `liquidarCierre`), caso de la propuesta y del faltante con unidad en `casos-uso-de-cierres`, `cultivos-cierres-precios-de-la-cosecha.api` (dos cosechas a precios distintos, otro artículo anotado, cuadre con el cierre y vista sin `costos.ver`), y en el cliente `confirmacion-del-cierre`, `precios-del-cierre` y `dato-que-falta`.

**Pendientes**

- El precio promedio y el rango se reconstruyen del valor copiado (cantidad × precio redondeado a centavos), no del precio original de seis decimales: en cantidades muy pequeñas el último decimal puede diferir.

### CU-8c: hallazgos de la revisión de Opus, tercera vuelta (2026-12-21)

**Respuesta del representante del usuario (2026-12-21) a los hallazgos de la revisión de CU-8c**

Dictámenes:
- **`agronomo-guatemala`, correcto con ajustes.**
  - «Sin absorber» dice lo contrario de `absorbido` y se confunde con `costos_agricolas_no_absorbidos` (NIIF para las Pymes 13.9).
  - El devengo de la renta en especie es por mes. La pantalla debe decir «del mes de» y una cosecha del mismo mes no cuenta como posterior.
  - El precio que se propone es el precio en finca de la última cosecha, que es lo que hoy paga el coyote o el intermediario.
  - Pide botón «Reintentar» porque en el campo la señal se cae.
  - Los contratos se conocen por su contraparte y su número, no por el orden en la lista.
  - El producto debe llevar nombre y no «Producto».
  - Recomienda congelar el porcentaje en el cierre, porque la renta se renegocia cada temporada.
  - Recomienda un paso propio para el cliente de la carga inicial.
- **`contador-guatemala`, correcto con ajustes.**
  - Rótulos: «Diferencia del cierre», «Ajuste al inventario» y «Ajuste a resultados», que sirvan con signo, con dos pruebas (diferencia positiva y negativa).
  - El porcentaje del contrato se congela en el cierre (pista de auditoría: NIA 230 y NIA 500; Código de Comercio, art. 368). Recomienda subirlo a medio.
  - El precio del catálogo es solo una propuesta editable, con el rótulo «vigente hoy»: el soporte es el valor que se guarda en el cierre.
  - El devengo se muestra «del mes de».
  - El número del contrato es necesario para cruzar el ajuste con su soporte.
  - En la carga inicial, «ligar activo» advierte que el costo queda en Activos fijos.

Decisiones:

1. **Rótulos del cierre (hallazgo medio).**
   - Se muestran tres renglones:
     - «Diferencia del cierre» (ayuda: «Costo real menos costo provisional de lo cosechado»).
     - «Ajuste al inventario» (`absorbido`; ayuda: «Parte de la diferencia que se suma a lo cosechado que aún está en bodega, o se resta si es negativa»).
     - «Ajuste a resultados (ya vendido o consumido)» (`aResultados`; ayuda: «Parte de la diferencia que va a costo de ventas o al gasto del destino»).
   - Los montos llevan signo y pasan por `formatearMonto`. La palabra «absorber» no se usa en esta pestaña.
   - Pruebas en `detalles-de-cierre.prueba.ts`: un caso con diferencia positiva y otro con diferencia negativa, los dos con `absorbido` y `aResultados` llenos, que revisan los rótulos y que la suma da la diferencia.
   - Fijo: es terminología contable.
2. **Porcentaje congelado (sube a medio y va en este paso).**
   - `ajustes_de_renta_al_cerrar` guarda el porcentaje usado (y la base, si `arquitecto-de-datos` lo ve necesario) en una migración nueva. Las filas que ya existen se llenan con el porcentaje vigente al migrar; no hay clientes.
   - `consultas-de-cierres.drizzle.ts` lee el valor congelado y no el `join` al contrato.
   - La parte de servidor la hace `programador-backend` dentro de CU-8c.
   - Fijo.
3. **Precio propuesto.**
   - Orden de la propuesta: lo que anota quien cierra, luego el último devengo. Si el devengo pasa de `dias_para_devengo_antiguo`, se propone el precio en finca de la cosecha más reciente. Al final, el precio de referencia del catálogo, rotulado «Precio de referencia vigente hoy».
   - Siempre es editable.
   - Se corrige la decisión 9 de la tercera revisión de CU-8: donde dice «el de referencia a la fecha del cierre» debe decir «el vigente hoy», porque el catálogo no guarda historial. El soporte es el valor que queda guardado en el cierre.
   - Un historial de precios queda como posible paso futuro.
4. **Último devengo.**
   - El servidor manda el mes del último devengo y `diasParaDevengoAntiguo`.
   - El aviso dice «El último devengo es del mes de [mes aaaa]; revise el valor».
   - La antigüedad se cuenta desde el último día de ese mes.
   - Una cosecha del mismo mes no cuenta como posterior al devengo.
   - Sin clave nueva: sigue `cultivos.renta_en_especie.dias_para_devengo_antiguo` (90, empresa y cuenta).
5. **Contrato identificado.** El DTO del ajuste de renta trae el número o identificador del contrato y el nombre del arrendante. La pantalla muestra «[Arrendante], contrato [número]».
6. **Nombre del producto.**
   - La propuesta trae el nombre del artículo, que no es dato reservado (los montos sí lo son).
   - Si falta, se usa el nombre del cultivo del ciclo con su papel (principal, coproducto o subproducto). «Producto» ya no se usa.
7. **Arreglos de pantalla (fijos).**
   - Botón «Reintentar» junto al mensaje cuando falla la propuesta.
   - Una sola petición de propuesta al abrir la ventana: el `watch` no se dispara por el reemplazo que hace `abrir`.
   - «Usar Q…» con `formatearMonto`.
   - «Heredado: …» con el texto de la opción.
   - `CampoDeCuentaDeOtrosIngresos` dice distinto si falta el permiso, si Contabilidad está apagada o si falló la red.
   - Se acepta que el editor de `subproducto_tras_cierre` tome la cuenta guardada (`GET /configuracion`). Queda anotado.
8. **Propuesta sin `cultivos.costos.ver`.** No se manda `cosecha.rango`; `ultimaFecha` sí se manda. `seguridad` lo confirma en su próxima revisión. No frena el paso.
9. **Cliente de la carga inicial: paso propio CU-9c (frontend), no en CU-8c.**
   - Contenido:
     - Saldo inicial del ciclo con fecha de corte, renglones por rubro y total. Los montos solo se muestran con `costos.ver`.
     - Corregir el saldo, con motivo, y quitarlo.
     - Ligar y desligar el activo en la plantación, con la advertencia de que el costo queda en Activos fijos y no se duplica en Cultivos.
     - Las columnas nuevas del Excel.
   - Condición: sale después del filtro de cifras de los cierres guardados (Empresas, compartido con PL-13) y de las revisiones pendientes de `seguridad` y `arquitecto-de-datos` de CU-9.
   - Se agrega su fila en §16, que depende de CU-9.
10. **Unión.** Al traer la base (CU-7f, CU-8 y CU-9 ya están), los conflictos se resuelven conservando lo de ambos lados.

Por qué:
- Se siguen los especialistas que traen argumentos. Lo contable queda fijo.
- Un cierre ya hecho no cambia aunque se cambie el contrato.
- La pantalla se ajusta al trabajo real: señal mala en el campo, contratos conocidos por su arrendante, renta que se renegocia por temporada.
- No hay configuración nueva: la única elección de negocio (los días del devengo antiguo) ya es configurable.

No se escala al dueño: no hay gasto, nada irreversible sobre datos reales (no hay clientes), no se cambia una decisión suya ni la identidad del producto, y los especialistas coinciden.

**Hecho (2026-12-21)**

- **Decisión 1.** `detalles-de-cierre.ts`: los tres renglones con su ayuda (`DetalleDeRegistro` y `DatosDelRegistro` ganan `ayuda`); se quitó «Ajustado al inventario» porque es la suma de los otros dos. Pruebas con diferencia positiva y negativa.
- **Decisión 2 (servidor).** Migración `0054` (`porcentaje numeric(5,2)` en `ajustes_de_renta_al_cerrar`, con su check, llenada al migrar con el porcentaje vigente del contrato). `AjusteDeRentaNuevo.porcentaje` se guarda al cerrar y `consultas-de-cierres.drizzle.ts` lo lee de la fila, no del contrato. La base (cantidad, valor y monto) ya estaba en la fila: no hizo falta otra columna. Prueba de API que cambia el contrato después de cerrar. Queda nulo solo si el contrato ya no tenía porcentaje al migrar.
- **Decisión 3.** `precioPropuestoDeRenta` toma el orden nuevo (último devengo; si es antiguo, cosecha de un mes posterior; al final el catálogo) y el rótulo «Precio de referencia vigente hoy». Si el devengo es antiguo y no hay cosecha posterior se queda el precio del último devengo antes que el catálogo (se siguió el orden de la decisión al pie de la letra).
- **Decisión 4.** `AjusteDeRentaDto.mesDelUltimoDevengo` (antes `fechaDelUltimoDevengo`), `PropuestaDeCierreDto.diasParaDevengoAntiguo` (de la política de renta, que ahora lee la clave), `formatearMes` en `formato.ts` y la antigüedad contada desde el último día del mes (`devengoEsAntiguo`, igual en cliente y servidor).
- **Decisión 5.** `ContratoDeRenta.contraparte` (de Parcelas) y `AjusteDeRentaDto.arrendante`; la pantalla dice «[Arrendante], contrato [número]».
- **Decisión 6.** La propuesta ya traía `articuloNombre`; el cliente usa `nombreDeRespaldo(cultivo, papel)` («Frijol (principal)») si falta. Sin saber el papel se supone el principal.
- **Decisión 7.** «Reintentar» (`pedir`), `pedirAlAbrir` (una sola petición; `usar-propuesta-de-cierre.prueba.ts`), «Usar» con `formatearMonto`, `textoDeLaOpcionHeredada`, y `motivoDelFalloDeLasCuentas` (permiso, Contabilidad apagada —el 403 del guardia de módulo— o red).
- **Decisión 8.** `DetalleDelPrecioDeCosecha` trae `ultimaFecha` aparte; `rango` (con precios) va nulo sin `costos.ver`. Prueba de API.
- **Pendientes:** (a) CU-9c, el cliente de la carga inicial (fila nueva en la tabla de pasos); (b) `seguridad` confirma la decisión 8 en su próxima revisión; (c) un historial de precios de referencia, posible paso futuro; (d) el editor de `subproducto_tras_cierre` toma la cuenta guardada (`GET /configuracion`), aceptado; (e) el papel del producto sin nombre se supone principal.

### CU-CT: respuesta del representante (2026-12-21)

**Respuesta del representante del usuario (2026-12-21), CU-CT: contrato de `cultivos.aplicacion_anulada` y reglas de §9.3**

El dueño puede revisar esta respuesta y cambiarla. Esta respuesta precisa la decisión 5 del 2026-12-15 (CU-7f, «cuenta configurada por empresa»), que era del representante. La decisión se sigue cumpliendo, ahora con el enlace de un rol.

Resumen del dictamen de `contador-guatemala` (2026-12-21):
- **Veredicto: la lógica de §9.3 es correcta con ajustes, pero CU-CT no se puede programar entero hoy.**
- **B1.** Contabilidad no tiene todavía:
  - el rol `inventario` con llave por tipo de inventario;
  - el rol `costo_de_ventas` con la misma llave;
  - las reglas de Inventarios: `salida_por_venta`, salida a gasto por concepto, faltantes y ajuste de costo.
  Cinco filas de §9.3 dependen de eso, más las de `aplicacion_anulada` y cosecha a `otros_ingresos` (corregido el 2026-12-22, CT-INV).
- **B2.** El evento `ciclo_cerrado` trae `aResultadosCentavos` en un solo número. Así no sabe a qué cuenta va cada salida (costo de ventas, gasto del concepto, otro módulo o faltante). Tampoco tiene campo para el deterioro. Además, `inventarios.ajustar_costo_de_origen` responde el reparto por entrada, no por salida.
- **`aplicacion_anulada`: correcto con ajustes.**
  - Partida: Debe inventario por `costo + variación`; Haber «en proceso» por `costoCentavos`; Haber variación por `variacionCentavos`. La variación va a resultados del período en curso (NIIF para las Pymes 10.16).
  - Ajustes: (a) si `variacionCentavos` es negativo, la variación va al Debe; (b) con `ReabrirCiclo` (CU-8) también se revierten los ajustes de división a variación, para que no quede variación huérfana; (c) si `tipoDeInventario` llega vacío, el hecho queda con error y nunca se usa una cuenta general.
- **Por regla:**
  - **Jornales.** Faltan los roles `prestaciones_por_pagar` y `cuotas_patronales_por_pagar`. Se quita `cargas_laborales_por_pagar`. No se comparten las cuentas de Planilla. El contrato debe decir que `montoCentavos` no incluye la carga. Se suma `jornalesSinIgssCentavos`, porque el jornal de quien no está en la planilla del IGSS es una diferencia permanente para el ISR (LAT art. 22).
  - **Depreciación cargada.** Correcta. La línea del Haber lleva `localidadId`.
  - **Anulación por reapertura de Activos fijos.** Lleva la fecha del cargo, no la de hoy.
  - **Costo asignado.** Se parte en `baseCentavos` e `ivaNoAcreditableCentavos`, cada parte a su rol. Si la compra es de un ejercicio cerrado, el Haber va a `otros_ingresos`, para no deducir dos veces.
  - **Renta en especie.** Se suma `arrendadorTerceroId`. Ventas y cobros cancela el pasivo con la entrega facturada.
  - **Cosecha.** Cada renglón usa su `tipoDeInventario`. Un renglón de costo 0 no lleva línea.
  - **Cosecha de formación.** Lleva la advertencia del 31 de diciembre.
  - **Cosecha `otros_ingresos`.** Usa un rol, no una cuenta directa.
  - **Pérdida.** Lleva llave por soporte.
  - **Deterioro.** Rol nuevo `deterioro_de_produccion_agricola`. No es deducible hasta que se realiza: es una diferencia temporaria (LAT art. 23).
  - **Ajuste de la renta en porcentaje al cierre.** Hace falta un evento propio, con signo.
  - **Plantación retirada.** Cultivos no hace partida: la baja la contabiliza Activos fijos.

Decisiones:
1. **P1 = a: CU-CT se parte en tres.**
   - **CU-CT-a** (depende de CU-0c y CU-6f; se puede programar ya): jornales con los dos roles nuevos y `jornalesSinIgssCentavos`; depreciación con `localidadId` y con la fecha del cargo al anular por reapertura; asignaciones con la partición del IVA y la regla del ejercicio cerrado; reparto de la bolsa; renta en especie con el arrendador; pérdida con llave por soporte; ajustes de división.
   - **CT-INV** (paso nuevo de Contabilidad, lo planifica `arquitecto-de-datos` y lo valida `contador-guatemala`): los roles `inventario` y `costo_de_ventas` con llave por tipo de inventario; las reglas de `salida_por_venta`, salida a gasto, faltantes y ajuste de costo.
   - **CU-CT-b** (después de CT-INV y de CU-8): insumos, recálculos, `aplicacion_anulada`, las tres valuaciones de la cosecha, cierre, deterioro, plantación en producción y ajuste de la renta.
2. **P2 = a: rol en lugar de cuenta directa.** En CU-7f, `cuentaDeOtrosIngresosId` se reemplaza por el rol `otros_ingresos_de_subproductos` (`segunOperacion`; sin enlace, `otros_ingresos`). «Sin la cuenta no se puede elegir» pasa a «sin el enlace del rol no se puede elegir». `cosecha_anulada` revierte contra la misma cuenta. **Se corrige antes de unir CU-7f.** Cultivos no guarda llaves a `contabilidad.cuentas` y el motor no cambia.
3. **P3 = a: salida a otro módulo en el cierre.** Por omisión, la diferencia de lo que salió a otro módulo (silo comido por el ganado propio) va a `variacion_de_produccion_agricola`, con un enlace configurable por empresa. Cuando exista Ganadería, se agrega la opción de que la absorba la cuenta que declare el módulo destino. Nunca va a costo de ventas, porque no hubo venta. Para los demás destinos se propone esto, que la empresa puede cambiar con su enlace:
   - venta: `costo_de_ventas`, con llave por tipo;
   - salida a gasto: `gasto_por_concepto`;
   - faltante: la cuenta del ajuste.
   Si las ventas fueron de un ejercicio cerrado, la diferencia va a resultados del año en curso.
4. **Contrato del cierre (B2), requisito de CU-8.** Lo diseña `arquitecto-de-datos`:
   - `entradas[{movimientoDeEntradaId, tipoDeInventario, absorbidoCentavos}]`;
   - `salidas[{movimientoDeSalidaId, clase, tipoDeInventario, conceptoDeGastoId?, moduloDestino?, montoCentavos}]`;
   - `deterioroCentavos`;
   - el signo, documentado.
   `ajustar_costo_de_origen` devuelve el reparto por salida (amplía CU-0a). `ciclo_reabierto` lleva lo mismo para la partida contraria. CU-8 define también qué pasa con un ciclo sin cosechas que tiene saldo.
5. **Deterioro en el cierre.** Partida: Debe `deterioro_de_produccion_agricola`, Haber «en proceso». Su reconocimiento es fijo (NIIF para las Pymes 13.19 y 27.2); la cuenta se cambia con el enlace. En la conciliación del ISR es una diferencia temporaria.
6. **P4 = a: pérdida con o sin acta.** `perdidas_agricolas` lleva llave `con_acta` o `sin_acta`. Por omisión las dos van a la misma cuenta, y la empresa puede enlazar `sin_acta` a una cuenta no deducible. Cuando CU-AR adjunte el acta después, hace falta un evento de reclasificación. Nunca se genera solo un débito de IVA: queda como aviso.
7. **P5 = sí: advertencia en la cosecha de formación.** La cosecha de formación lleva la misma advertencia del 31 de diciembre que `otros_ingresos`, sin citar el artículo. No es venta: no lleva IVA ni FEL.
8. **Contrato de `aplicacion_anulada`.** Se documentan los ajustes (a), (b) y (c) del dictamen y se prueban. El (b) es condición de `ReabrirCiclo` en CU-8.
9. **Fijo y configurable.**
   - **Fijo, porque la ley o la norma no dejan elegir:**
     - la compra de un ejercicio cerrado asignada después acredita `otros_ingresos` (evita la doble deducción);
     - la anulación por reapertura de Activos fijos lleva la fecha del cargo (la anulación manual, la de hoy);
     - el deterioro y la pérdida siempre salen a gasto;
     - los jornales sin IGSS solo se informan en el reporte (en v1).
   - **Configurable por empresa, con su enlace:** todo lo demás. El predeterminado es la cuenta de la semilla con su nombre NIIF.
10. **Cambios de datos para `arquitecto-de-datos`:**
    - roles nuevos: `prestaciones_por_pagar`, `cuotas_patronales_por_pagar`, `otros_ingresos_de_subproductos` y `deterioro_de_produccion_agricola`;
    - quitar `cargas_laborales_por_pagar` (no hay datos);
    - llave por soporte en `perdidas_agricolas`;
    - campos nuevos en los eventos: `baseCentavos` e `ivaNoAcreditableCentavos` en `costo_asignado`, `arrendadorTerceroId` en la renta en especie, `jornalesSinIgssCentavos` en jornales;
    - evento del ajuste de la renta en porcentaje al cierre;
    - en §9.3, anotar que la plantación retirada no lleva partida de Cultivos.

Por qué:
- Se sigue al especialista, que trae argumentos legales y contables (LAT arts. 21 a 23; NIIF para las Pymes 10.16, 13.8 a 13.19, 17.17 y 27.2).
- Es conservador con el impuesto: no hay doble deducción, el deterioro no se deduce, la pérdida sin acta se puede separar y el jornal sin IGSS queda visible.
- No cambia meses ni cierres ya hechos: la anulación por reapertura va al mes reabierto y lo de ejercicios cerrados va al año en curso.
- Partir el paso deja avanzar lo que no depende de Inventarios sin tener que rehacerlo.
- Todo predeterminado se puede cambiar por empresa con el enlace del rol, que Contabilidad ya tiene.
- No se escala al dueño: no hay gasto ni nada irreversible sobre datos reales, la decisión que se precisa era del representante, CT-INV es un paso de Contabilidad (no un módulo nuevo) y los especialistas no se contradicen.

### CU-CT-a hecho (2026-12-21, servidor)

Se programó la parte de CU-CT que no depende de Inventarios (decisión 1 = a). Reglas nuevas en
`contabilidad/dominio/hechos/reglas/cultivos-*.ts` (registradas en `reglas-de-contabilizacion.ts`): jornales, depreciación,
asignaciones, repartos, renta en especie, pérdidas y ajustes de división, con su anulación (la partida contraria, con la fecha
de la anulación; `reversar` mueve la fecha al primer día abierto si el período está cerrado).

**Qué cambió**
- **Roles de Contabilidad** (migración `contabilidad/0019_cu_ct_roles_de_cultivos`): nuevos `prestaciones_por_pagar`,
  `cuotas_patronales_por_pagar`, `otros_ingresos_de_subproductos` (opcional: sin enlace usa `otros_ingresos`) y
  `deterioro_de_produccion_agricola`; se quitó `cargas_laborales_por_pagar`; `perdidas_agricolas` lleva llave de soporte.
  Cultivos responde `contabilidad.llaves_de_enlace` solo para ese rol (`con_acta`, `sin_acta`); las llaves de cultivos y
  localidades siguen en CU-9.
- **Eventos** (`core/contratos/cultivos*.contratos.ts`): jornales con `jornalesSinIgssCentavos` (y el contrato dice que
  `montoCentavos` no incluye la carga); `costo_asignado` con `fechaDelOrigen`, `baseCentavos` e `ivaNoAcreditableCentavos`;
  renta en especie con `arrendadorTerceroId`; `perdida_*` con `conActa`; `cosecha_*` sin `cuentaDeOtrosIngresosId`.
- **Cultivos** (migración `0056_cu_ct_a_iva_arrendador_y_sin_cuenta`, antes `0052`, `0054` y `0055`): `asignaciones.iva_no_acreditable` (la parte del IVA no
  acreditable de la línea, proporcional al monto asignado y redondeada al centavo; asignar toda la línea da su IVA exacto) y
  `asignaciones.arrendador_tercero_id` (la contraparte del contrato de Parcelas, que ahora responde `contraparteTerceroId`);
  se quitan `cosechas.cuenta_de_otros_ingresos_id` (columna, llave y check) y la clave de configuración
  `cultivos.cosechas.cuenta_otros_ingresos_subproductos`, y con ellos el error `cuenta_de_otros_ingresos_invalida` y la
  consulta `esCuentaDeResultados` (P2: ver la fila de CU-7f). El pasivo de jornales de `pagaJornalesSql` ahora mira los tres roles.
- **Reapertura de Activos fijos:** `VetarReaperturaConCargos` anula con `porReapertura: true`; `AnularCargoDeDepreciacion` usa
  entonces la fecha del cargo (y la fila contraria del auxiliar también). La anulación manual sigue con la de hoy.

**Decisiones del programador**
- Reglas de la depreciación: el Haber lleva `localidadId` (centro de costo); las demás partidas de Cultivos llevan la
  localidad en las líneas de resultados y en la bolsa.
- Un ciclo `formacion` va a `plantaciones_en_formacion`; `anual`, `campana` y `productivo`, a `cultivos_en_proceso`.
- ~~Ejercicio cerrado de una asignación: el año de `fechaDelOrigen`…~~ (reemplazada por la respuesta de los hallazgos de la
  revisión, abajo: se compara el ejercicio de la partida original con el de la asignación).
- `arrendadorTerceroId` sale `null` en las rentas devengadas antes de este paso (la columna es nula): la línea queda sin tercero.
- La anulación de una asignación, labor, reparto, pérdida o renta no recalcula nada: reversa la partida por su origen
  (`cultivos.labores`, `cultivos.cargos-por-depreciacion`, `cultivos.asignaciones` —también la renta—, `cultivos.repartos`,
  `cultivos.perdidas`, `cultivos.ajustes-de-division`).
- **`aplicacion_anulada`** no se programa aquí (es de CU-CT-b); su contrato y los ajustes (a), (b) y (c) quedaron documentados
  en `core/contratos/cultivos.contratos.ts` (decisión 8). Se probará con CU-CT-b; el (b) es condición de `ReabrirCiclo` (CU-8).

**Pruebas:** reglas de Contabilidad (`cultivos-costos.prueba.ts`, `cultivos-reparto-renta-y-perdidas.prueba.ts`), eventos de
asignación, `parteDelIva`, IVA válido, anulación por reapertura, llaves de enlace, y de API
`contabilidad-hechos-cultivos.api.prueba.ts` (jornales, su anulación y la pérdida con y sin acta de punta a punta).

**Pendientes**
- **CT-INV y CU-CT-b** (ver sus filas): inventario, costo de ventas, cierre, deterioro, plantación en producción, cosecha con
  el rol `otros_ingresos_de_subproductos`, ajuste de la renta en porcentaje, insumos y `aplicacion_anulada`.
- **Decisiones 3 a 7 de la respuesta:** de CU-CT-b y CU-8 (contrato del cierre); la 7 (advertencia en la cosecha de formación) va con
  la ayuda de CU-7g y con la regla de la cosecha.
- **CU-7g:** ya no hay pantalla de cuenta de otros ingresos (P2); queda la ayuda con la advertencia del 31 de diciembre.
- **CU-9:** responder `contabilidad.llaves_de_enlace` para `cultivos_en_proceso`, `plantaciones_en_formacion` (cultivo) y las
  roles de localidad.
- **CU-AR:** el evento de reclasificación de una pérdida cuando se adjunta el acta después (decisión 6).
- **CU-10:** el reporte «Jornales sin IGSS» usa `jornalesSinIgssCentavos` del evento (hoy solo se guarda en el registro de eventos).
- **Aviso fijo de pérdida sin acta:** ya existe `perdida_sin_acta` en Cultivos; falta el aviso del débito de IVA (no se genera solo).
- **Cliente:** la ayuda de la pantalla de enlaces ya muestra los roles nuevos por `DEFINICIONES_DE_ROLES`; no se tocó el cliente.

### CU-CT-a: hallazgos de la revisión (2026-12-21)

#### Respuesta del representante del usuario (2026-12-21), hallazgos de la revisión de CU-CT-a

El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya. Cumple la decisión 2 de la respuesta del 2026-12-21 sobre CU-CT (P2 = a) y precisa la decisión 9 de esa misma respuesta (compra de un ejercicio cerrado).

**Resumen de los dictámenes**

*contador-guatemala:*
- **Hallazgo 1:** no es de su materia.
- **Hallazgo 2:** es correcto. El paso quitó el único control contable de `otros_ingresos` y no puso otro en su lugar. Su dictamen:
  - Con Contabilidad apagada no se bloquea: no hay partida y la entrada física tiene que quedar registrada.
  - Con Contabilidad activa y sin enlace en `otros_ingresos_de_subproductos` ni en `otros_ingresos`, se rechaza con un error propio. No debe quedar como hecho por resolver.
  - El enlace solo debe aceptar cuentas de resultados acreedoras (de ingreso). Así reemplaza a `esCuentaDeResultados`.
  - La descripción de la clave se corrige.
  - No lleva IVA ni FEL (Decreto 27-92, arts. 2 y 3). Para el ISR es renta del año (Decreto 10-2012).
- **Hallazgo 3:** es correcto. Su criterio anterior era incorrecto contablemente. Lo que importa es en qué ejercicio quedó reconocido el gasto, es decir, la fecha de efecto de la partida original y no la fecha de emisión de la factura. Si se abona `otros_ingresos` por una factura que el Libro de compras contabilizó en el ejercicio abierto, el gasto del concepto y los otros ingresos del primer año quedan inflados (NIIF para las Pymes 2.35 y 5.5). Nueva regla:
  - Se compara el ejercicio de la partida original con el de la asignación.
  - Si es anterior, aunque ese ejercicio no esté cerrado, o si el origen no tiene partida en el sistema: todo a `otros_ingresos`.
  - Si es el mismo ejercicio: al gasto del concepto y a `iva_no_acreditable`.

*agronomo-guatemala:*
- **Hallazgo 2:** el subproducto tardío (rastrojo, rezago del tabaco o de la papaya) lo anota el pesador desde el celular, y él no sabe de cuentas. Pide que se valide al configurar, que es tarea del administrador. Si de todos modos falta el enlace, preferiría aceptar la cantidad y avisar al administrador, pero deja esa decisión al contador. Si se rechaza, el mensaje debe llevar a la guía y no hablar de cuentas.
- **Hallazgo 3:** es de lo más frecuente al empezar a usar el sistema, porque casi nadie arranca el día 1 del ciclo. Pide que no se infle el gasto ni los otros ingresos del primer año, y que se pruebe con un caso típico: abono comprado un mes antes del inicio y asignado a una milpa en curso.

**Decisiones**

1. **`when` de la migración `0054_cu_ct_a_iva_arrendador_y_sin_cuenta` (antes `0052`; hoy `0055`).**
   - Se le da un `when` mayor que 1797949800000, el de la `0051_cu8_configuracion_del_ciclo_fija`, y `core/base-datos/orden-de-migraciones.prueba.ts` debe pasar.
   - Es un arreglo técnico. Editarla se permite porque no está aplicada en producción y no hay clientes.

2. **`otros_ingresos` tras el cierre: «sin el enlace del rol no se puede elegir».**
   - **(a) Al configurar.** Para poner `cultivos.cosechas.subproducto_tras_cierre` en `otros_ingresos` con Contabilidad activa, el rol `otros_ingresos_de_subproductos` o el rol `otros_ingresos` deben tener enlace. Si la configuración no puede validar contra otro módulo al guardar, la pantalla de configuración muestra el aviso, y el bloqueo de (b) sigue siendo el control.
   - **(b) Al registrar la cosecha.** Si Contabilidad está activa y ninguno de los dos roles tiene enlace, se rechaza con un error propio. Lo resuelve una pregunta del mediador a Contabilidad.
     - El mensaje para quien pesa no habla de cuentas: «La configuración para registrar subproductos de ciclos cerrados no está completa. Avise al administrador. Mientras tanto puede venderlo directo o darle entrada a costo cero».
     - El detalle del error dice qué rol falta enlazar.
   - **(c) Con Contabilidad apagada**, la cosecha entra.
   - **(d)** Se confirma que Contabilidad solo acepta cuentas de ingreso en el enlace de `otros_ingresos_de_subproductos`. Si no lo hace, se agrega esa validación.
   - **(e)** La descripción de la clave dice: «Con Contabilidad activa, `otros_ingresos` exige que el rol `otros_ingresos_de_subproductos` o `otros_ingresos` tenga enlace».
   - **Pruebas:**
     - Contabilidad apagada: entra.
     - Activa con enlace de cualquiera de los dos roles: entra.
     - Activa sin ninguno de los dos enlaces: se rechaza.
   - **Fijo:** el bloqueo, porque protege un control contable.
   - **Configurable por empresa:** la cuenta, con el enlace del rol (sin enlace por omisión; el contador lo elige en la pantalla de enlaces, donde el rol sale como faltante; corregido en la tercera revisión, 2026-12-21), y el modo de la clave (`rechazar` por omisión, como ya está).

3. **Compra con partida de otro ejercicio asignada a un ciclo.** Se reemplaza el criterio del programador (año de `fechaDelOrigen` cerrado o anterior al inicio). La regla ahora es esta:
   - Se compara el ejercicio de la **fecha de efecto de la partida original** con el ejercicio de la fecha de la asignación. La partida original es la del documento en el Libro de compras o la del movimiento de bancos del concepto bancario.
   - Si es anterior, aunque ese ejercicio no esté cerrado en el sistema, o si el origen no tiene partida en el sistema: el Haber completo (base más IVA no acreditable) va a `otros_ingresos`.
   - Si es el mismo ejercicio: el Haber va al gasto del concepto por `baseCentavos` y a `iva_no_acreditable` por `ivaNoAcreditableCentavos`. Una factura emitida antes del inicio que el Libro de compras contabilizó en la fecha de inicio cae en este caso.
   - **Para `arquitecto-de-datos`:** que defina cómo llega esa fecha. Puede ir en `costo_asignado`, con la fecha de efecto contable del origen o una marca de «sin partida», o puede buscarla Contabilidad por el origen al planear la partida.
   - **Fijo:** evita la doble deducción y cuida la presentación del estado de resultados.
   - **Pruebas:**
     - emitida antes del inicio y contabilizada en el inicio: al gasto (es el caso del abono comprado antes del inicio y asignado a una milpa en curso);
     - partida en el año anterior sin cerrar: a `otros_ingresos`;
     - partida en un ejercicio cerrado: a `otros_ingresos`;
     - sin partida en el sistema: a `otros_ingresos`;
     - el mismo año: al gasto y al IVA no acreditable;
     - el origen de concepto bancario, en cada uno de los casos.

**Por qué**
- Se cumple una decisión ya tomada (decisión 2, P2 = a): el paso quitó el control y no lo repuso.
- Se sigue al especialista que trae argumentos (contador, en lo contable y fiscal), con el ajuste del agrónomo para el trabajo diario: se valida al configurar y el mensaje para el pesador no habla de cuentas.
- Se bloquea porque se rompe un control contable. El caso casi no ocurrirá, porque `otros_ingresos` viene enlazado en la semilla. [Corregido en la tercera revisión (2026-12-21): sin enlace por omisión; el contador lo elige en la pantalla de enlaces, donde el rol sale como faltante].
- Es conservador con el impuesto: no hay doble deducción y no se inflan el gasto ni los otros ingresos del primer año, el año en que el cliente juzga el sistema.
- Lo que es elección de la empresa sigue configurable (enlaces de los roles y modo de la clave). Lo que la ley o la norma no dejan elegir queda fijo.
- No se escala al dueño: no hay gasto, nada es irreversible, no se cambia una decisión suya y los especialistas coinciden en lo de fondo.

**Hecho por el programador (2026-12-21)**
- `when` de la migración (entonces `0054`, hoy `0055`) subido a 1797950200000, mayor que el de la `0053` de CU-9.
- ~~La fecha llega sin cambiar el evento ni la tabla: `ReglaDeCostoAsignado` la deduce de `fechaDelOrigen` y del inicio de la contabilidad.~~ **Reemplazado** en «CU-CT: hallazgos de la revisión» (2026-12-21): la decisión se toma con la partida real del origen. Una línea del Libro de compras cae en su emisión o, si es anterior al inicio, en el inicio (como `fechaDeEfectoDe` del libro); un movimiento de Bancos anterior al inicio no tiene partida. Se compara el año de esa fecha con el de la fecha de la asignación.
- Pregunta del mediador `contabilidad.roles_con_enlace` (la responde Contabilidad); error `otros_ingresos_sin_enlace` con `rolesPorEnlazar` en el detalle; se pregunta solo con `otros_ingresos` y después de decidir el ciclo cerrado.
- (d) Faltaba: el rol `otros_ingresos_de_subproductos` ahora exige una cuenta de resultados acreedora (`soloIngresos` en `DEFINICIONES_DE_ROLES`, validado en `Enlace`, error `enlace_invalido`).
- Descripción de la clave corregida.

**Pendientes**
- **CU-7g (cliente):** el aviso en la pantalla de configuración (decisión 2 (a)), porque el core no valida una clave contra otro módulo al guardar; y mostrar el mensaje del error `otros_ingresos_sin_enlace` tal como llega.
- ~~**Límite de la regla del movimiento de Bancos**~~ **Cerrado** en «CU-CT: hallazgos de la revisión» (2026-12-21): el movimiento registrado tarde cae en el caso A.

### CU-CT: hallazgos de la revisión (2026-12-21)

#### Respuesta del representante del usuario (2026-12-21), hallazgos de la revisión de CU-CT

El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya. Corrige la decisión 3 de «CU-CT-a: hallazgos de la revisión», que era del representante, y aplica la respuesta del dueño P-2 = a de Contabilidad (2026-11-29: `apertura_por_regularizar` cuando la contrapartida depende de una causa que solo el contador conoce).

**Resumen de los dictámenes**

*contador-guatemala:* los hallazgos son correctos.
- Hallazgos 1 y 3: la regla deduce de las fechas lo que debe leerse de la partida real. Un origen anterior al inicio puede tener partida con fecha de inicio (si se registró después de armar la apertura) o no tenerla (si ya lo recogió la apertura).
- Hallazgo 2: el movimiento de Bancos registrado tarde sí tiene partida y debe ir a `concepto_bancario`. Retira la puerta abierta del pendiente: «sí lo quiero distinto».
- Corrige su propio criterio: «sin partida» no es un solo caso. Con Contabilidad activa hay tres:
  - **A. El origen tiene partida vigente.** Se compara el ejercicio de su `fechaDelHecho` con el de la asignación. Si es el mismo, va al gasto del concepto o a `concepto_bancario` y a `iva_no_acreditable`. Si es anterior, va a `otros_ingresos`.
  - **B. El origen lo recogió la apertura.** Va a la transitoria `apertura_por_regularizar`. El sistema no sabe dónde quedó el débito. Si la apertura ya capitalizó el ciclo, abonar `otros_ingresos` duplica el activo e infla la renta gravada.
  - **C. El hecho del origen está pendiente o con error.** El costo asignado espera.
- Fundamento: Decreto 10-2012, arts. 21 y 23 (no se deduce dos veces el mismo costo; liquidación anual) y NIIF para las Pymes 2.35, 5.5, 10.19 a 10.21, 13 y 34.
- Recomienda que Contabilidad busque el estado del hecho del origen por `origen_modulo` y `origen_documento_id`, como hace `soloConPartidaVigente`, y que se vuelva a planear si se corrige la partida del origen. Una marca «sin partida» en el evento no distingue B de C.
- No crearía ahora una clave para elegir `otros_ingresos` en el caso B.

*agronomo-guatemala:* el caso es real y es el más frecuente al empezar.
- La finca arranca a medio ciclo. El encargado sube las facturas antes de que el contador arme la apertura y asigna después, en la segunda fertilización o en la calzada.
- Los pagos de jornales y del contratista por Bancos, registrados tarde, son igual de comunes.
- Si se deja así, el costo del ciclo queda bien, pero el estado de resultados del primer año muestra fertilizantes y agroquímicos en negativo, y el dueño pierde confianza.
- Pide probar las tres variantes. No hay nada configurable de su materia.

**Decisiones**

1. **Regla fija A/B/C para el Haber del costo asignado con Contabilidad activa.** Reemplaza la frase «o si el origen no tiene partida en el sistema: todo a `otros_ingresos`» de la decisión 3 de CU-CT-a.
   - **A. El origen tiene partida vigente**, sea posterior al inicio o anterior y registrado tarde con fecha de inicio. Se compara el ejercicio de la `fechaDelHecho` de esa partida con el de la asignación.
     - Mismo ejercicio: al gasto del concepto, o a `concepto_bancario`, por `baseCentavos`, y a `iva_no_acreditable` por `ivaNoAcreditableCentavos`.
     - Ejercicio anterior, esté cerrado o no: todo a `otros_ingresos`.
   - **B. El origen quedó en `anterior_al_inicio`**, porque lo recogió la apertura: todo a `apertura_por_regularizar`.
     - Esa transitoria ya tiene sus controles: hallazgo `pide_motivo` en el cierre mensual y el período 13 no cierra con saldo.
     - El contador la reclasifica con una partida, según dónde dejó el débito en la apertura.
   - **C. El hecho del origen está pendiente o con error:** el costo asignado no se contabiliza todavía. Espera a que el origen quede en A o en B, igual que cualquier hecho que depende de otro.
   - **Con Contabilidad apagada** no aplica.
   - **Fijo**, porque es norma: evita la doble deducción y el adelanto de ISR, y cuida la presentación del resultado.
   - **Configurable por empresa:** las cuentas, por el enlace de los roles `otros_ingresos`, `apertura_por_regularizar`, gasto del concepto e `iva_no_acreditable`. Por omisión, la semilla. [Corregido en la tercera revisión (2026-12-21): sin enlace por omisión; el contador lo elige en la pantalla de enlaces, donde el rol sale como faltante].

2. **De dónde sale el dato (para `arquitecto-de-datos`).**
   - La decisión se toma con la partida real del origen, nunca deducida de las fechas. Se quita la deducción de `fechaDeEfectoDelOrigen` en `cultivos-asignaciones.ts`.
   - Preferencia: que Contabilidad consulte al planear el estado del hecho del origen (A con su `fechaDelHecho`, B o C) por `origen_modulo` y `origen_documento_id`, como hace `soloConPartidaVigente`. Cultivos y Compras no conocen las fechas contables.
   - Si la partida del origen se corrige o se reprocesa a otro ejercicio, el costo asignado vuelve a planearse.
   - El detalle técnico lo define `arquitecto-de-datos`. El programador no lo decide por su cuenta.

3. **Se cierra el pendiente «Límite de la regla del movimiento de Bancos».**
   - El movimiento anterior al inicio registrado tarde tiene partida con fecha de inicio. Cae en A y, con asignación del mismo ejercicio, va a `concepto_bancario`.
   - El movimiento que recogió la apertura cae en B.

4. **No se crea la clave opcional** para elegir `otros_ingresos` en el caso B.
   - El caso solo ocurre en la carga inicial y se resuelve con una partida de reclasificación.
   - La transitoria es el valor más prudente y su saldo no deja cerrar el año sin revisión.
   - No hay clientes que pidan la otra práctica. Si un cliente la pide, se agrega después, con esta decisión como valor por omisión: auditada, a nivel empresa y con `apertura_por_regularizar` por omisión.

5. **Aviso en Cultivos (pregunta 3 del contador).** *(Precisado el 2026-12-22: si el ciclo trae saldo inicial, además se pregunta antes de guardar; ver «Respuesta del representante del usuario (2026-12-22): CU-5f, fecha del gasto de una compra anterior al inicio de la empresa».)*
   - Al asignar a un ciclo un costo cuyo origen es anterior al inicio de la contabilidad, con Contabilidad activa, Cultivos muestra un aviso que no bloquea: «Este gasto es de antes de que empezara la contabilidad. Si el costo de este ciclo ya se cargó en la apertura, no lo asigne de nuevo».
   - Cultivos sabe la fecha de inicio por una pregunta del mediador a Contabilidad.
   - Nueva clave `cultivos.asignaciones.avisar_origen_anterior_al_inicio`: booleana, a nivel cuenta o empresa, `true` por omisión.
   - Es aviso y no bloqueo porque el riesgo es bajo: la transitoria del caso B ya lo detiene en el cierre.
   - La parte del cliente va con CU-7g y no frena este paso.

6. **Pruebas** (antes de unir):
   1. línea de compra anterior al inicio, registrada antes de armar la apertura y asignada después: a `apertura_por_regularizar`, sin gasto negativo ni `otros_ingresos`;
   2. la misma línea registrada después de armar la apertura, con asignación del mismo ejercicio: al gasto del concepto y a `iva_no_acreditable`;
   3. movimiento de Bancos anterior al inicio registrado tarde, con asignación del mismo ejercicio: a `concepto_bancario`;
   4. movimiento de Bancos recogido por la apertura: a `apertura_por_regularizar`;
   5. origen con el hecho pendiente o con error: el costo asignado espera;
   6. partida del origen corregida a otro ejercicio: el costo asignado vuelve a planearse.

   Siguen vigentes las pruebas de la decisión 3 de CU-CT-a que no contradicen esta respuesta: año anterior sin cerrar, ejercicio cerrado, mismo año y concepto bancario.

**Por qué**
- Se sigue al especialista que trae argumentos (contador) y el agrónomo confirma que es el caso más común en la práctica.
- Es lo conservador con el impuesto: no hay doble deducción, no se adelanta ISR y no se infla ni se deja negativo el resultado del primer año.
- Se aplica una decisión anterior del dueño (P-2 = a): cuando la contrapartida depende de una causa que solo conoce el contador, se usa la transitoria `apertura_por_regularizar`.
- Lo de elección de la empresa sigue configurable: las cuentas por el enlace de los roles y el aviso de Cultivos. Lo que la norma no deja elegir queda fijo.
- Es aviso y no bloqueo porque el riesgo es bajo y ya hay un control en el cierre.
- No se escala al dueño: no hay gasto, nada es irreversible, solo se corrige una decisión del propio representante y los especialistas coinciden.

**Hecho por el programador (2026-12-21, servidor)**
- `cultivos.costo_asignado` lleva `origenDocumentoId` (el documento del Libro de compras o el movimiento de Bancos) y ya no `fechaDelOrigen`. Sin migración: el evento no se guarda en tablas de Cultivos.
- La regla `ReglaDeCostoAsignado` ya no mira fechas: arma el Haber del caso A y declara `segunElOrigen` (origen, ejercicio y los Haber de los casos «ejercicio anterior» y «recogido por la apertura»).
- Contabilidad decide con la partida real (`ResolutorDelOrigen`, al contabilizar): con partida vigente compara el ejercicio de su `fechaDelHecho` (la más antigua); sin ella, si el alta del origen quedó `anterior_al_inicio` va a la transitoria; si está sin hecho, pendiente o con error, el hecho queda con error `origen_por_contabilizar` y se reprocesa; si el origen no tiene ninguna alta que lo explique (por ejemplo, sin partida), también a la transitoria, por prudencia.
- Puerto nuevo `EventosPorProcesar.deDocumento` (eventos del documento con el estado de su hecho).
- Si Bancos corrige un movimiento (`correccion`), `ReplaneadorDeAsignaciones` reversa la partida de los costos ya asignados desde él y los contabiliza otra vez con lo que ahora dice el origen (se reversa siempre, aunque el caso no cambie, por simplicidad). El Libro de compras no tiene evento de corrección: solo anula o elimina.
- Pruebas: `casos-uso-de-hechos-de-cultivos.prueba.ts` (las seis de la decisión 6 y las vigentes) y `cultivos-costos.prueba.ts`.

**Pendientes**
- Decisión 5: aviso de Cultivos, pregunta del mediador y clave `cultivos.asignaciones.avisar_origen_anterior_al_inicio` (servidor), y su pantalla en CU-7g.
- Una anulación o eliminación del origen que ya tiene un costo asignado no se vuelve a planear: Cultivos debe impedirla o anular antes la asignación.

### CU-CT: segunda revisión (2026-12-21)

#### Respuesta del representante del usuario (2026-12-21), hallazgos de la segunda revisión de CU-CT

El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya. Corrige dos cosas de la respuesta anterior del representante («CU-CT: hallazgos de la revisión»): la redacción de la decisión 1 A y el nivel de la clave de la decisión 5. Se aplica la respuesta P-2 = a del dueño en Contabilidad (2026-11-29): `apertura_por_regularizar` cuando la contrapartida depende de una causa que solo el contador conoce.

**Resumen de los dictámenes**

*contador-guatemala:* correcto con ajustes.
- Hallazgos 3 y 4: el Haber del costo asignado deshace un débito que ya existe, así que solo abona el gasto si el débito y el abono quedaron en el mismo ejercicio contable. Cuenta el ejercicio de la fecha de efecto de cada partida, no la `fechaDelHecho` ni la fecha del evento.
  - Si no se corrige, una factura de diciembre registrada en enero, después de cerrar diciembre, infla a la vez el gasto y los otros ingresos del año nuevo.
  - Y una asignación de diciembre contabilizada en enero deja el gasto en negativo en el año nuevo y de más en el anterior.
  - Corrige la redacción de la decisión 1 A.
- Hallazgo 1: el aviso conviene ya. Una factura anterior al inicio registrada después de armar la apertura cae en A. Si su costo ya estaba en el saldo inicial de `cultivos_en_proceso`, queda duplicado y ningún control del cierre lo ve. El aviso es el único control de ese subcaso.
  - Se avisa cuando la fecha del documento de origen es anterior al inicio, con `true` por omisión y sin auditar.
- Hallazgo 2: detalla qué asiento deben comprobar las pruebas de A, A con Bancos, B y C con PostgreSQL. Pide además las dos pruebas de los hallazgos 3 y 4 y la del replaneo que cambia de ejercicio.
- Fuentes: NIIF para las Pymes 2.35, 5.5 y 10.19 a 10.21, y Código de Comercio art. 368. Los números de artículo del Decreto 10-2012 (21, 23 y 35) quedan por cotejar con el texto oficial y no se muestran en pantalla mientras tanto.

*arquitecto-de-datos:* sin tablas, columnas ni migraciones nuevas.
- Hallazgo 1: la pregunta del mediador es `contabilidad.fecha_de_inicio`. Lee `contabilidad.inicios.fecha` y responde `null` si Contabilidad está apagada o la empresa no tiene inicio. Se compara `asignaciones.fecha_del_origen` con esa fecha, de forma estricta. La clave va solo en los niveles empresa e instalación, que es la regla del diseño.
- Hallazgos 3 y 4: `contabilidad.partidas.ejercicio` ya existe y la base garantiza que es el año de `fecha`.
  - Para el origen se toma el menor ejercicio entre las partidas vigentes del documento (`partidas_origen_idx`). Una partida reversada no cuenta.
  - Para la asignación se usa el año de `calendario.primerDiaAbierto(plan.fechaDelHecho)`, ya ajustado por `planDesdeElInicio`. Se recalcula al replanear y se quita `Number(datos.fecha.slice(0, 4))` de la regla.
- Hallazgo 2: `strpos(datos::text, documentoId)` puede encontrar el id en otra llave (`reversaDeId`, otra línea), lo que da un falso positivo. Se compara la llave exacta y se leen primero las partidas: con partida vigente es A; si no, se mira `hechos.estado` del origen. Pide la prueba del falso positivo.
- Pregunta abierta: qué hacer si el hecho del origen quedó `sin_partida`. Recomienda tratarlo como B.

**Decisiones**

1. **La parte de servidor del aviso de la decisión 5 se programa en este paso.** Solo la pantalla va con CU-7g.
   - Pregunta del mediador `contabilidad.fecha_de_inicio` en `core/contratos/contabilidad.contratos.ts`. Responde `{ fecha }` o `null` cuando Contabilidad está apagada o la empresa no tiene inicio. No se amplía `contabilidad.estado_de_la_fecha`.
   - Aviso en `PreparadorDeAsignacion`/`avisosDe` cuando `fecha_del_origen` es anterior a la fecha de inicio. No bloquea, no se guarda y no se audita.
   - Clave `cultivos.asignaciones.avisar_origen_anterior_al_inicio`: booleana, `true` por omisión, niveles **empresa e instalación**, sin `auditada`, declarada en `cultivos/modulo.ts`.
     - Esto corrige el «a nivel cuenta o empresa» de la decisión 5. Era un error del representante: la regla de configuración de este diseño admite solo empresa e instalación.
   - El texto de fondo del aviso es fijo: «Este gasto es de antes de que empezara la contabilidad. Si el costo de este ciclo ya se cargó en la apertura, no lo asigne de nuevo».
   - Pruebas: clave encendida (sale el aviso), clave apagada (no sale), Contabilidad apagada (no sale) y empresa sin inicio (no sale).

2. **Nueva redacción de la decisión 1 A: con qué ejercicio se compara.** Es fija, porque es norma.
   - Ejercicio del origen: el de la fecha de efecto (`partidas.ejercicio`) de su partida vigente más antigua, es decir, el menor ejercicio entre las vigentes del documento. Una partida reversada no cuenta. Si el origen se corrigió con reversa y partida nueva, cuenta la nueva.
   - Ejercicio de la asignación: el año de la fecha en que de verdad queda su partida, `primerDiaAbierto(fechaDelHecho)` ya ajustada por `planDesdeElInicio`. Se recalcula en cada replaneo y cuando la asignación esperó en el caso C. Nunca se copia del plan anterior ni se toma de la fecha del evento.
   - Si los dos son iguales, el Haber va al gasto del concepto o a `concepto_bancario` por `baseCentavos` y a `iva_no_acreditable` por `ivaNoAcreditableCentavos`. Si el del origen es anterior, todo va a `otros_ingresos`.
   - Donde la decisión 1 A decía «el ejercicio de la `fechaDelHecho` de esa partida», debe leerse «el ejercicio de la fecha de efecto de esa partida».

3. **Origen cuyo hecho quedó `sin_partida`** (procesado, pero sin partida a propósito): se trata como B y va a `apertura_por_regularizar`.
   - El gasto nunca se reconoció en el sistema. Abonar el gasto lo dejaría negativo, y abonar `otros_ingresos` inflaría la renta. La transitoria obliga a revisar en el cierre.
   - Coincide con lo que ya hizo el programador por prudencia y aplica P-2 = a.
   - Que el contador lo confirme cuando vuelva a revisar Contabilidad; no frena la unión.
   - Un origen sin hecho, pendiente o con error sigue siendo C: espera, con el error `origen_por_contabilizar`.

4. **Consulta del estado del origen.** `deDocumento` deja `strpos` sobre `datos::text`.
   - Compara la llave exacta: `datos->>'origenDocumentoId'` para `cultivos.costo_asignado` y la llave del documento de cada evento de origen (Libro de compras y Bancos).
   - Lee primero las partidas vigentes por `partidas_origen_idx`; si hay, es A, con su ejercicio. Si no hay, mira `hechos.estado` del origen: `anterior_al_inicio` o `sin_partida` es B; pendiente, con error o sin hecho es C.
   - No se agrega índice de expresión por ahora.

5. **Pruebas de API con PostgreSQL antes de unir**, con origen real y el camino completo, en un archivo propio que no dependa de datos de otros archivos. Las de dobles se quedan.
   1. A con un documento del Libro de compras, mismo ejercicio: Debe en proceso por base más IVA no acreditable; Haber al gasto del concepto y a `iva_no_acreditable`.
   2. A con un movimiento de Bancos: Haber a `concepto_bancario`.
   3. B (`anterior_al_inicio`): todo a `apertura_por_regularizar`, sin gasto negativo ni `otros_ingresos`.
   4. C: sin partida mientras el origen está pendiente; al procesarse el origen, se contabiliza con la fecha de efecto de ese momento.
   5. Origen con `fechaDelHecho` en el año N, contabilizado el primer día abierto de N+1 y asignado en N+1: al gasto del concepto y a `iva_no_acreditable`.
   6. Origen en N y asignación de N contabilizada después de cerrar diciembre de N: a `otros_ingresos`.
   7. Replaneo por una corrección de Bancos cuya nueva partida de la asignación cae en otro ejercicio: el Haber cambia según la regla.
   8. Falso positivo: otro evento que menciona el mismo uuid en otra llave no cambia el resultado.
   - Además, las cuatro pruebas del aviso de la decisión 1.

6. **Orden de trabajo:** traer `main` con CU-8 y CU-9 y renumerar las migraciones y su `when` si hace falta. Después, un commit para cada uno:
   1. la comparación de ejercicios (decisión 2);
   2. la consulta por la llave exacta y `sin_partida` (decisiones 3 y 4);
   3. las pruebas de API (decisión 5);
   4. la pregunta, la clave y el aviso (decisión 1);
   5. el diseño (fila CU-CT de §16 y «CU-CT hecho»).

**Configurable**
- Las cuentas, por el enlace de los roles `otros_ingresos`, `apertura_por_regularizar`, gasto del concepto, `concepto_bancario` e `iva_no_acreditable`. Por omisión, la semilla. [Corregido en la tercera revisión (2026-12-21): sin enlace por omisión; el contador lo elige en la pantalla de enlaces, donde el rol sale como faltante].
- El aviso, por empresa e instalación, con `true` por omisión.

**Fijo**
- La comparación por ejercicio de efecto y la regla A/B/C, porque es norma: evita la doble deducción y cuida la presentación del resultado.

**Por qué**
- Se sigue al especialista que trae argumentos (contador) y el arquitecto coincide en el fondo. Es lo conservador con el impuesto: no hay gasto negativo, no se inflan los otros ingresos y no se deduce dos veces.
- El aviso se programa ya porque en el subcaso A es el único control contra el costo duplicado. Es aviso y no bloqueo porque el riesgo es bajo y la decisión es del contador.
- El nivel de la clave se ajusta a la regla de configuración del diseño (solo empresa e instalación). Esto corrige un error del propio representante.
- `sin_partida` va a la transitoria por P-2 = a del dueño.
- No se escala al dueño: no hay gasto, nada es irreversible, no se cambia una decisión suya y los especialistas coinciden.

### CU-CT: segunda revisión hecho (2026-12-21, servidor)

- **Migración:** al traer la base (con CU-8 y CU-9), la de Cultivos de CU-CT-a pasó de `0052` a `0054_cu_ct_a_iva_arrendador_y_sin_cuenta` (mismo SQL; hoy regenerada como `0055`, con la llave foránea y el índice del arrendador) con `when` 1797950200000. La de Contabilidad (`0019`) no cambió. Sin tablas ni migraciones nuevas en esta segunda revisión.
- **Decisión 2 (ejercicios):** `ResolutorDelOrigen` compara `Partida.ejercicio` (el menor de las vigentes del origen) con el año de `calendario.primerDiaAbierto(plan.fechaDelHecho)` de la asignación; `DependenciaDelOrigen` ya no lleva `ejercicio` y la regla no lo calcula. Pruebas de dobles: factura de diciembre contabilizada en enero, asignación de diciembre tras cerrar diciembre y asignación que esperó.
- **Decisiones 3 y 4:** `EventosPorProcesar.deDocumento` compara la llave exacta (`LLAVES_DEL_DOCUMENTO`: `documentoId`, `movimientoId`, `origenDocumentoId`) con `datos->>llave`, no con `strpos`; `sin_partida` del origen va a `apertura_por_regularizar`.
- **Decisión 5:** `contabilidad-hechos-costo-asignado.api.prueba.ts` (11 pruebas con PostgreSQL, su propia empresa; soporte en `soporte/escenario-de-costo-asignado.ts` y `soporte/lecturas-de-costo-asignado.ts`): A con Libro de compras, A con Bancos, falso positivo, B con Libro y con Bancos, C (espera y luego se contabiliza), replaneo por corrección de Bancos, asignación de diciembre tras el cierre de diciembre, origen de diciembre contabilizado en enero, y el aviso con la clave encendida y apagada.
- **Decisión 1 (aviso):** pregunta `contabilidad.fecha_de_inicio` (`ResponderFechaDeInicio`), clave `cultivos.asignaciones.avisar_origen_anterior_al_inicio` (empresa e instalación, `true`), aviso `origen_anterior_al_inicio` en `PreparadorDeAsignacion` con el texto fijo, comparación estricta. Pruebas de casos de uso: encendida, apagada, Contabilidad apagada o sin inicio, y mismo día.
- **Decisiones del programador:**
  - El caso 7 (replaneo) no se puede disparar por la API porque Bancos rechaza corregir un movimiento con asignaciones (`movimiento_con_asignaciones`); la prueba mete en el registro el evento `bancos.movimiento_corregido` (lo que Bancos publicaría) y reprocesa.
  - Para B real (origen anterior al inicio contable, pero no al de la empresa, que Cultivos exige) la prueba usa la fecha de inicio de la empresa antes que la de Contabilidad (caso `posterior`, con la carga cerrada y las aperturas armadas).
  - Al traer la base, Cultivos tenía dos respuestas a `contabilidad.llaves_de_enlace` (la de CU-CT-a, solo pérdidas, y la de CU-9, cultivos y localidades): se unieron en una (`ResponderLlavesDeEnlaceDeCultivos` de `carga-inicial`, que ahora también dice `con_acta` y `sin_acta`).
  - Se agregó la dependencia `configuracionDeAvisos` (y no `configuracion`, que ya usa Renta en especie).
- **Pendientes:** la pantalla del aviso (CU-7g); que el contador confirme `sin_partida` → transitoria y cotee los artículos del Decreto 10-2012 (21, 23 y 35); una anulación o eliminación del origen que ya tiene costo asignado sigue sin replanearse (Cultivos debe impedirla o anular antes la asignación).

### CU-9 hecho (2026-12-21, servidor)

Paso de la carga inicial (EM-2, §8). Migraciones `0052` (dos funciones `security definer`) y `0053` (`cultivos.resumen_de_carga_inicial`, `security definer`). Sin configuración nueva. Un permiso nuevo.

**Qué se programó**
- **Permiso** `cultivos.ciclos.cargar-saldo-inicial` (S-3: crea costo contable sin documento). La ruta lo exige junto con `cultivos.costos.ver` y el caso de uso los vuelve a comprobar (`SinPermisoDeCostos`, `SinPermisoParaCargarSaldoInicial`), así que vale también para el Excel.
- **`CargarSaldoInicialDelCiclo`** (`POST /cultivos/ciclos/:cicloId/saldo-inicial`, cuerpo `fechaDeCorte` y `renglones` de rubro y monto). Una fila `saldo_inicial` del auxiliar por rubro (fecha = el corte), `ciclos.saldo_inicial_en` y el ciclo pasa a «en curso». Reglas: la empresa tiene fecha de inicio y su carga sigue abierta; el corte es anterior a la fecha de inicio (`saldo_inicial_invalido`, 400); rubros activos, sin repetir y con monto mayor que cero; el ciclo está abierto y no ha salido costo de él (desde CU-9d; antes, no tenía que haber otros movimientos; vale igual para corregir y quitar, y al quitar, un ciclo con registros propios sigue «en curso»); un rubro ya cargado no se repite y todos los renglones de un ciclo comparten el corte. Deja `crear` en la auditoría (`cultivos.ciclos`, con lo cargado) en la misma transacción. Sirve igual para el ciclo de formación de una plantación (así se carga una plantación en formación con su costo).
- **Excel de ciclos**: columnas nuevas «Siembra real (carga inicial)», «Fecha de corte del costo», «Rubro del costo acumulado» y «Costo acumulado al corte». La primera fila de un código trae la siembra real (el ciclo entra «en curso») y su primer rubro; otra fila del mismo código con una parcela que el ciclo ya tiene solo suma su rubro; con otra parcela suma la parcela (y el rubro, si lo trae). Rubro y costo se escriben juntos; las filas siguientes pueden dejar el corte en blanco. Todo o nada, por el mismo caso de uso que la ruta. Al exportar las columnas salen vacías (el costo acumulado no se exporta); por eso lo exportado vuelve a entrar.
- **Plantación con activo existente** (`POST /cultivos/plantaciones/:plantacionId/ligar-activo`, `activoFijoId` y `fechaDeInicioDeProduccion`; permiso `.iniciar-produccion` y Activos fijos activo): la plantación pasa a producción desde esa fecha (anterior a la fecha de inicio de la empresa) ligada a un activo de balance que ya estaba en Activos fijos (no de otro módulo, no dado de baja y no ligado a otra plantación) y su ciclo de formación se cierra **sin mover costo ni publicar evento** (la apertura ya lleva el activo). Si la formación ya tiene costos en el sistema se rechaza (`plantacion_con_costo_de_formacion`): esos pasan con «iniciar producción». Audita `cerrar` en `cultivos.plantaciones`.
- **Lo que pasa después con esa plantación** (decisión del programador): el activo no nació en Cultivos, así que `anular-inicio` se rechaza (`plantacion_de_la_carga_inicial`) y `retirar` solo se permite cuando el activo ya está dado de baja en Activos fijos (no pide otra baja y **no publica** `PlantacionRetirada`: la baja y su partida son de Activos fijos).
- **`empresas.revisar_cierre_de_carga`** (`RevisarCierreDeCargaEnCultivos`): avisos (nunca piden motivo) `ciclo_sin_saldo_inicial` (ciclo abierto que empezó antes de la fecha de inicio y no trae su costo al corte) y `plantacion_en_produccion_sin_activo`, hasta 100; cifras de monto con lo que Contabilidad recibirá al corte (cultivo en proceso, plantaciones en formación, bolsa común). Sin nada que decir responde `null`.
- **`contabilidad.saldos_de_auxiliares`** (`cultivos.saldos_de_auxiliares(fecha)`, `security definer`, acotada a `app.empresa_id`): `cultivos_en_proceso` y `plantaciones_en_formacion` por cultivo (suma del auxiliar hasta la fecha: los ciclos de clase formación van al segundo) y `costos_agricolas_por_distribuir` por localidad (asignado y cargado sin ciclo menos repartido, vigentes). Se lee sin la RLS de localidad (S-1): la apertura no queda corta si quien la arma no ve todas las localidades. **Los otros roles (`jornales_por_pagar`, `cargas_laborales_por_pagar`, `renta_en_especie_por_pagar`) no los responde Cultivos**: los cancela Bancos, Caja chica, Ventas y cobros o una partida manual, y el pasivo al corte lo apertura Contabilidad (§8).
- **`contabilidad.llaves_de_enlace`**: los cultivos para `cultivos_en_proceso` y `plantaciones_en_formacion`, las localidades para `costos_agricolas_por_distribuir` y `costos_agricolas_no_absorbidos`; de los demás roles, nada.
- **`empresas.fecha_de_inicio_por_cambiar`**: se rechaza (`fecha_de_inicio_con_saldos_de_cultivos`, 422) si algún ciclo de la empresa tiene un corte igual o posterior a la fecha nueva (`cultivos.ciclos_con_corte_desde`, `security definer`); un corte anterior sigue valiendo. Desde CU-9d se rechaza además si quedan costos antes de la fecha nueva.

**Pruebas**: unidad (`saldo-inicial-del-ciclo.prueba.ts`, `ciclo.prueba.ts`, `cargar-saldo-inicial-del-ciclo.prueba.ts`) y API (`cultivos-carga-inicial.api.prueba.ts`, `cultivos-carga-inicial-excel-y-plantaciones.api.prueba.ts`).

**Pendientes**
- Cliente de la carga inicial (pantallas del saldo inicial del ciclo, de corregirlo y quitarlo, y de «ligar» y «desligar activo» en la plantación; columnas nuevas del Excel): no hay paso de cliente aún, queda para CU-8c o uno propio. Las pantallas de la carga no deben salir antes de que Empresas filtre las cifras de los cierres guardados (punto 4 de la respuesta).
- **Empresas, paso compartido con Planilla (PL-13):** la revisión guardada con el cierre conserva las cifras completas como evidencia y Empresas las filtra al leerla o exportarla con el `permisoParaVer` de cada módulo (`cultivos.costos.ver`). No frena la unión de CU-9.
- **Rol sugerido de contador:** debe traer `cultivos.costos.ver` (y `cultivos.ciclos.cargar-saldo-inicial` si carga saldos). Hoy no hay roles de fábrica en el código (`docs/PLAN.md`: «roles sugeridos de fábrica» sigue por revisar); se anota para cuando se definan.
- `seguridad` revisa las rutas nuevas (corregir, quitar, desligar) y el aviso de cifras reservadas. `arquitecto-de-datos` confirma el estado del ciclo al quitar el saldo (hoy: «planificado» si no tiene siembra real, «en curso» si la trae) y que Empresas no deje reabrir la carga con un período contable posterior ya cerrado.
- Un error de permiso al importar ciclos con costo sale como error de cada fila con costo, no como 403 del archivo entero (el motor es todo o nada y no guarda nada; decisión aceptada en la respuesta del 2026-12-21, punto 7).
- Hallazgo ajeno: `ConsultasParaContabilidadDrizzle.saldosInicialesAl` de Activos fijos falla en PostgreSQL (`fecha_de_inicio_de_uso must appear in the GROUP BY`) al responder `saldos_de_auxiliares` con Activos fijos activo; no se tocó (otro módulo). Lo ve quien pregunte a todos los módulos en una cuenta con Activos fijos; por eso la prueba de la bolsa común corre sin Activos fijos (inserta el cargo por depreciación sin revisar la llave del activo).
- CU-CT: los eventos de la carga inicial no existen (no hay partida contable por la carga); la apertura sale de `saldos_de_auxiliares`.

**Corrección de la carga inicial (respuesta del 2026-12-21 a los hallazgos de la revisión)**

La frase anterior del pendiente («el saldo se corrige anulando el ciclo») era falsa: el auxiliar solo se agregaba, anular el ciclo con saldo se rechaza (`CicloConMovimientos`) y reabrir la carga en Empresas no revierte nada. Se reemplaza por lo siguiente.

- **`CorregirSaldoInicialDelCiclo`** (`POST /cultivos/ciclos/:cicloId/saldo-inicial/corregir`, cuerpo `fechaDeCorte`, `renglones` y `motivo`): en una transacción pone una fila contraria (`saldo_inicial`, con el mismo `origen_id` y la fecha de la fila original) por cada renglón vigente y agrega los renglones nuevos; el ciclo guarda la fecha de corte nueva. Audita `corregir` en `cultivos.ciclos` con lo anterior y lo nuevo, y exige motivo (`saldo_inicial_invalido`, 400).
- **`QuitarSaldoInicialDelCiclo`** (`POST …/saldo-inicial/anular`, cuerpo `motivo`): filas contrarias de todo el saldo y `saldo_inicial_en` en nulo. El ciclo queda como estaba antes del saldo: «planificado» si no tiene siembra real y «en curso» si la traía de la carga (decisión del programador mientras `arquitecto-de-datos` no diga otra cosa). Audita `anular` con motivo. Después se puede cargar en el ciclo correcto o anular el ciclo.
- Corregir y quitar tienen las condiciones de cargar (fecha de inicio puesta, carga abierta, ciclo abierto, sin otros movimientos que su propio saldo) y piden los mismos permisos (`cultivos.ciclos.cargar-saldo-inicial` y `cultivos.costos.ver`, en la ruta y en el caso de uso). Un ciclo sin saldo vigente responde `ciclo_sin_saldo_inicial` (422). Cargar ahora mira solo los renglones vigentes: un rubro ya contrariado se puede volver a cargar.
- **`DesligarActivoDePlantacion`** (`POST /cultivos/plantaciones/:plantacionId/desligar-activo`, cuerpo `motivo`; permiso `.iniciar-produccion` y Activos fijos activo): solo con la carga abierta, con la plantación en producción, su activo ya existente al empezar (`plantacion_no_ligada_a_la_carga`) y sin campañas (`plantacion_con_campanas`). Vuelve a «en formación» y reabre su ciclo de formación; no toca el activo ni publica evento. Audita `corregir` en `cultivos.plantaciones` con motivo.
- **Con la carga cerrada** las tres acciones se rechazan con `correccion_con_carga_cerrada` (422), cuyo mensaje manda a Contabilidad («el ajuste se hace en Contabilidad con una partida»; cómo presentarlo lo decide el contador). Si la carga se reabre en Empresas no se revierte nada: solo se vuelven a habilitar las acciones. **No es configurable**: es el control de carga abierta de EM-2, igual que en Bancos (H1b) e Inventarios.
- **Montos en la revisión del cierre (S-3)**: `RevisarCierreDeCargaEnCultivos` recibe `PermisosDelOperador` y da las cifras de monto solo con `cultivos.costos.ver` **y** viendo todas las localidades (las de toda la empresa, las mismas que recibe Contabilidad). Si no, `cifras: []` y el aviso `cifras_de_costo_reservadas`, que no bloquea. No cambia el contrato de Empresas.
- **Montos en la apertura de Contabilidad**: `ResponderSaldosDeAuxiliaresDeCultivos` recibe el `operador` y marca `montosReservados: true` sin `cultivos.costos.ver`. Solo reserva la vista: las líneas del asiento van siempre completas.
- **Avisos sin el recorte de localidad (S-1/R-10)**: `cultivos.resumen_de_carga_inicial(fecha)` (migración `0053`, `security definer`, acotada a `app.empresa_id`, sin `execute` para `public`) cuenta para toda la empresa los ciclos sin saldo, las plantaciones sin activo, los ciclos con saldo y las localidades. Cada aviso nombra los registros que el usuario ve (hasta 100) y, si faltan, agrega `ciclo_sin_saldo_inicial_sin_nombrar` o `plantacion_en_produccion_sin_activo_sin_nombrar` con el resto. Quien ve menos localidades que la empresa se detecta comparando las que ve con el total de la función.
- **Pruebas nuevas**: dominio (`ciclo.prueba.ts`) y casos de uso (`corregir-y-quitar-saldo-inicial.prueba.ts`, `revisar-cierre-y-responder-saldos.prueba.ts`); API: `cultivos-carga-inicial-correcciones` (corregir, quitar, desligar, carga cerrada y reabierta, permisos), `cultivos-carga-inicial-localidades-y-costos` (usuario de una sola localidad y sin `costos.ver` en la revisión, en `saldos_de_auxiliares` y en `fecha_de_inicio_por_cambiar`), `cultivos-carga-inicial-bolsa-comun` (bolsa en cero y con saldo, y `total_bolsa_comun` igual a la suma por localidad) y `cultivos-carga-inicial-excel-sin-permisos` (importar con costo sin `costos.ver` o sin `cargar-saldo-inicial`: error por fila y nada guardado; sin costo sí importa).

#### Respuesta del representante del usuario (2026-12-21) a los hallazgos de la revisión de CU-9 (carga inicial de Cultivos)

*Resumen del dictamen de `agronomo-guatemala`:* en la carga inicial los errores son comunes. Pasan seguido un cero de más, un rubro equivocado, el costo cargado en otro ciclo del mismo cultivo, una fecha de corte mal puesta y una plantación ligada al activo de nombre parecido. Además, las cifras se estiman primero y se ajustan durante días. Propone corregir o quitar el saldo inicial y desligar el activo, solo con la carga abierta, con motivo y auditoría `corregir`. Después del cierre de la carga, nunca desde Cultivos. Pide que entre en CU-9, o como mínimo antes del cliente de la carga, porque si no la pantalla sería una trampa. Veredicto: correcto con ajustes.

*Resumen del dictamen de `contador-guatemala`:* ni el Código de Comercio (art. 368) ni el Código Tributario (art. 112) impiden corregir. Lo que exigen es que quede rastro: una fila contraria, nunca borrar. Según la NIIF para las Pymes (secciones 10 y 35), un error en la apertura descubierto antes de confirmarla se corrige contra la misma apertura. Después, se corrige con un ajuste fechado en Contabilidad. Recomienda la opción A, igual para toda empresa y sin configuración: «anular saldo inicial» y «desligar activo» solo con la carga abierta. Sobre los montos: ocultarlos a quien no tenga `costos.ver` es correcto. Pero el asiento de apertura debe llevar siempre los montos completos, y la revisión guardada con el cierre es un papel de trabajo: debe conservar las cifras completas y filtrarse al mostrarla. También fija la regla de la bolsa común y pide que el rol sugerido de contador traiga `cultivos.costos.ver`. Veredicto: correcto con ajustes. La prueba de importar sin permisos es indispensable antes de unir.

*Decisión (valores predeterminados):*

1. **Corregir la carga inicial (entra en CU-9, no «para cuando haya clientes»).** *(Ampliado el 2026-12-22: CU-9d deja corregir el saldo de un ciclo que ya tiene cargos; ver «Respuesta del representante del usuario (2026-12-22): CU-5f, fecha del gasto de una compra anterior al inicio de la empresa».)* El programador no podía decidir solo dejarlo para después. Que no haya clientes no justifica dejar una trampa, porque la primera carga real es justo cuando más errores habrá.
   - **Corregir saldo inicial** (`POST …/ciclos/:cicloId/saldo-inicial/corregir`): en una sola transacción pone una fila contraria por cada renglón vigente y los renglones nuevos, con sus rubros, montos y fecha de corte. Audita `corregir` en `cultivos.ciclos`, con lo anterior y lo nuevo, y exige motivo.
   - **Quitar saldo inicial** (`POST …/saldo-inicial/anular`): pone filas contrarias de todo el saldo y deja `saldo_inicial_en` en nulo. El ciclo vuelve a quedar como estaba antes del saldo; `arquitecto-de-datos` confirma el estado exacto si la siembra real vino del Excel. Así se puede cargar en el ciclo correcto o anular el ciclo. Audita `anular` con motivo.
   - Corregir y quitar tienen las mismas condiciones que cargar: la empresa tiene fecha de inicio, la carga sigue abierta, el ciclo está abierto y no tiene otros movimientos que su propio saldo inicial. Piden los mismos permisos: `cultivos.ciclos.cargar-saldo-inicial` y `cultivos.costos.ver`.
   - **Desligar activo** (`POST …/plantaciones/:plantacionId/desligar-activo`, con permiso `.iniciar-produccion`): solo con la carga abierta y si la plantación no tiene cosechas ni otros movimientos de producción en el sistema. La plantación vuelve a «en formación» y su ciclo de formación se reabre. No se toca el activo en Activos fijos y no se publica ningún evento, igual que la ligadura. Audita `corregir` en `cultivos.plantaciones` con motivo.
   - **Con la carga cerrada**, las tres acciones se rechazan con un código propio y un mensaje que diga que el ajuste se hace en Contabilidad con una partida. Cómo presentarlo (sección 10 o ajuste corriente) lo decide el contador. Si la carga se reabre en Empresas, no se revierte nada automáticamente: solo se vuelven a habilitar estas acciones. `arquitecto-de-datos` verifica que Empresas no deje reabrir con un período contable posterior ya cerrado.
   - **No es configurable**, y es la única regla de este paso que queda fija. No la impone la ley: es el control de carga abierta de EM-2. Ya rige igual en Bancos (H1b) e Inventarios, y los dos especialistas coinciden en que dejarla abierta después del cierre rompería la apertura ya confirmada.
   - **Corregir el texto del pendiente** de «CU-9 hecho»: el que dice «se corrige anulando el ciclo» es falso, y se reemplaza por lo de este punto.
2. **Montos en la revisión del cierre de la carga (S-3).** `RevisarCierreDeCargaEnCultivos` recibe `PermisosDelOperador`. Solo devuelve las cifras de monto (cultivo en proceso, plantaciones en formación y bolsa común) si el operador tiene `cultivos.costos.ver` **y** ve todas las localidades. Esas cifras son las de toda la empresa, las mismas que recibe Contabilidad, para que cuadren. Si no cumple eso, no hay cifras de monto y sale un aviso que no bloquea: «Las cifras de costo las revisa quien tenga permiso de costos y vea todas las localidades». Los avisos sin montos se quedan. Es el mismo patrón de Planilla (PL-13: sin el permiso de montos, ninguna cifra de dinero). No cambia el contrato de Empresas.
3. **Montos en la apertura de Contabilidad.** `ResponderSaldosDeAuxiliaresDeCultivos` devuelve `montosReservados: true` cuando el operador no tiene `cultivos.costos.ver`; el mediador le pasa el `operador`. A diferencia de Planilla, no se marca siempre, porque el costo de un cultivo no es dato personal. Lo reservado es solo la vista: el asiento de apertura lleva siempre los montos completos. Hay que asegurar que el rol sugerido de contador traiga `cultivos.costos.ver`.
4. **Revisión guardada con el cierre.** Se guarda con las cifras completas, como evidencia del cierre. Las filtra Empresas al leerla o exportarla, con el `permisoParaVer` de cada módulo (`cultivos.costos.ver`). Es el mismo pendiente de Empresas que dejó Planilla en PL-13: se hace en un paso de Empresas, compartido, antes de que salga el cliente de la carga inicial. No frena la unión de CU-9.
5. **Avisos sin el recorte de localidad (S-1/R-10).** `ciclosSinSaldoInicial`, `plantacionesSinActivo` y `ciclosConSaldoInicial` se cuentan para toda la empresa con una función `security definer` acotada a `app.empresa_id` y sin `execute` para `public`, como `planilla.coherencia_de_saldos_iniciales`. Cada aviso nombra solo los ciclos y plantaciones que el usuario ve (hasta 100) y cuenta el resto. Así los avisos no quedan cortos sin que nadie se entere y cuadran con las cifras. Pruebas obligatorias con un usuario de una sola localidad para `saldos_de_auxiliares`, `ciclos_con_corte_desde` y la revisión del cierre.
6. **Prueba de la bolsa común** (obligatoria en CU-9). La regla es la del contador: saldo por localidad = asignaciones vigentes + cargos por depreciación sin ciclo, vigentes − repartos vigentes, con fecha hasta el corte. Lo anulado y lo fechado después del corte no cuentan. Cubre dos casos: la bolsa en cero (lo normal en una carga) y una bolsa con saldo que dispara `bolsa_agricola_con_saldo`. Además comprueba que `total_bolsa_comun` de la revisión sea igual a la suma por localidad que recibe Contabilidad.
7. **Prueba de importar ciclos con costo sin permisos** (obligatoria en CU-9). Un usuario sin `cultivos.costos.ver` y otro sin `cultivos.ciclos.cargar-saldo-inicial` importan un Excel con costo al corte: no se guarda nada y cada fila con costo informa el error. El mismo usuario sí puede importar ciclos sin costo, porque el Excel lo llena el encargado y el costo lo pone el dueño o el contador. Se acepta el error por fila, en vez de un 403 del archivo entero, porque el motor es todo o nada y no guarda nada.

*Por qué:* se acepta la recomendación de los especialistas: lo correcto en lo contable es corregir dejando rastro, nunca borrar, y no tocar lo ya cerrado. Hay precedente en el proyecto: Bancos (H1b) e Inventarios corrigen su saldo inicial con la carga abierta, y Planilla (PL-13) ya resolvió los montos de la revisión con este mismo contrato. Se elige lo conservador con los datos de costo (S-3, S-1) sin quitarle al contador lo que necesita para cuadrar. Y no se frena un paso esperando clientes.

*Pendiente:* `seguridad` revisa las rutas nuevas (corregir, quitar, desligar) y el aviso de cifras reservadas. `arquitecto-de-datos` confirma el estado del ciclo al quitar el saldo y la regla de reabrir la carga con un período contable cerrado. El filtro de cifras de los cierres guardados va en un paso de Empresas, compartido con Planilla.

*Nota del programador:* la prueba de la bolsa con saldo comprueba la regla del contador y el total de la revisión; el aviso `bolsa_agricola_con_saldo` lo dispara Contabilidad con ese saldo (no se prueba aquí porque Contabilidad es otro módulo).

#### Respuesta del representante del usuario (2026-12-21) a la segunda revisión de CU-9 (ligar y desligar el activo de una plantación)

*Resumen del dictamen de `agronomo-guatemala`:* es común cargar por error un saldo en la formación de una plantación que ya produce (sobre todo la papaya, que a los 9 o 10 meses ya cosecha y en la finca se sigue llamando «nueva»), quitarlo y luego querer ligar el activo que ya está en Activos fijos. Lo que importa es el costo de formación vigente: un saldo anulado con su contraria no lo es. Hoy la única salida es «iniciar producción», y la finca terminaría con dos activos de la misma papayera. Si en la formación se anotaron labores reales, debe seguir rechazándose. La guardia de desligar calza con la práctica: una plantación que pasó a producción desde Cultivos no se desliga. Nada configurable. Veredicto: correcto con ajustes.

*Resumen del dictamen de `contador-guatemala`:* un error de apertura corregido contra la misma apertura no es costo (NIIF para las Pymes, sección 17, párrafos 17.9 a 17.11, y sección 10, párrafos 10.19 a 10.23). El rastro que piden el Código de Comercio (art. 368) y el Código Tributario (art. 112) ya queda con la fila original y su contraria. La regla actual obliga a duplicar el activo y su depreciación, lo que infla el gasto deducible del ISR (Decreto 10-2012, arts. 21 y 28). Regla: se liga solo si la formación tiene únicamente filas de saldo inicial con su contraria, neto cero por rubro y `saldo_inicial_en` en nulo. Con movimientos reales, aunque estén anulados, se rechaza. La guardia `plantacion_no_ligada_a_la_carga` es correcta: desligar reabriría una formación cuyo costo ya pasó al activo. Su prueba es indispensable y el mensaje debe decir cómo se corrige. Nada configurable. Veredicto: correcto con ajustes.

*Decisión (valores predeterminados; ninguna es configurable porque son reglas de integridad contable, iguales para cualquier rubro y régimen):*

1. **Ligar con un saldo de formación ya quitado.** `cicloSinCostos` deja de mirar si hay filas y mira lo vigente. Admite el ciclo de formación cuyas filas son todas `saldo_inicial`, cada una con su fila contraria (mismo `origen_id`), con neto cero por rubro y `saldo_inicial_en` en nulo. Cualquier otro movimiento (consumo, mano de obra, reparto de la bolsa común), aunque esté anulado o la suma dé cero, sigue respondiendo `plantacion_con_costo_de_formacion`. Pruebas: cargar el saldo en la formación, quitarlo con `…/saldo-inicial/anular` y ligar; debe ligar sin crear un activo nuevo y sin mover costo. Otra prueba: un movimiento real anulado en la formación sigue rechazando.
2. **Desligar una plantación iniciada desde Cultivos.** La guardia queda igual: solo se desliga el activo que ya existía al empezar (`moduloDeOrigen === null`). Prueba indispensable antes de unir: una plantación pasada a producción con «iniciar producción» de Cultivos responde `plantacion_no_ligada_a_la_carga`, y la plantación, el ciclo de formación, el auxiliar y la auditoría quedan sin cambios. El mensaje del error dice cómo se corrige: «Esta plantación pasó a producción desde Cultivos. Si fue un error, use "anular inicio de producción"; si ya no se puede, la corrección es la baja o el ajuste en Activos fijos y una partida en Contabilidad». Una acción nueva de «revertir inicio de producción» no entra en CU-9.

*Por qué:* el dueño acepta lo que recomiendan los especialistas cuando trae argumentos. Prefiere lo conservador con los impuestos (no duplicar la depreciación), mensajes claros en vez de rechazos sin explicación y no romper un control. Esto completa la respuesta anterior del 2026-12-21 sobre corregir la carga inicial, para que quitar un saldo no deje una trampa.

*Nota del programador:* hecho en `soloSaldoInicialQuitado` (`filas-del-saldo-inicial.ts`) y en el mensaje de `PlantacionNoLigadaALaCarga`. «Movimiento real anulado rechaza» se prueba en unidad (`filas-del-saldo-inicial.prueba.ts`), no por la API. Pruebas de API: `cultivos-carga-inicial-ligadura-y-desligadura` y `cultivos-carga-inicial-desligar-iniciada-en-cultivos`. Pendiente fuera de CU-9: la acción «revertir inicio de producción».

### CU-10 hecho (2026-12-21, servidor)

Trece reportes de §13 en `GET /cultivos/reportes/<clave>` y `…/exportar` (permisos nuevos `cultivos.reportes.ver` y `.exportar`; los de dinero piden además `cultivos.costos.ver`, y sin él el servidor responde 403 `sin_permiso_de_costos`). Cada uno lee con la seguridad del usuario (RLS de localidades, de bodegas y de cajas): no hay funciones `security definer` nuevas. El paso trae una migración de Cultivos, la `0055` (`cosechas.parcela_id`, de la primera revisión). Pruebas de API por cada reporte con un usuario de una sola localidad, sin `costos.ver` y sin `reportes.ver`.

| Clave | Contenido | Dinero |
|---|---|---|
| `hoja-de-costo` | Por ciclo y rubro: presupuesto, real y diferencia; aparte, producción, rendimiento, costo por hectárea y por unidad, y «Deterioro posible» | sí |
| `movimiento-de-activos-biologicos` | Por cultivo y clase de ciclo: saldo inicial, costos, cosechas, pérdidas, traslados, liquidación y deterioro, saldo final (cuadra con el auxiliar) | sí |
| `cultivos-en-proceso` | Ciclos con saldo a la fecha; aparte, líneas del período sin asignar (libro y Bancos) y saldo de la bolsa por localidad | sí |
| `conciliacion-de-insumos` | Aplicado contra salidas a producción de Inventarios, por artículo y mes | costos aparte |
| `jornales` | Por ciclo, parcela, labor y trabajador; sin `costos.ver` sale sin dinero | costos aparte |
| `jornales-sin-igss` | Por mes, localidad, ciclo y trabajador: jornales sin afiliar, base y cuota patronal omitida estimada (no genera partida) | sí |
| `perdidas-con-soporte` | Fecha, causa, monto, soporte; marca las que no tienen acta ni denuncia | sí |
| `rentabilidad` | Por ciclo: ingresos realizados de las ventas de los lotes del ciclo, costo de lo vendido, margen, existencia al precio de referencia (estimada), deterioro; aparte, líneas sin asignar | sí |
| `rendimientos` | Cosechado por hectárea de cada ciclo con cosecha en el período, por año, cultivo y variedad | no |
| `registro-de-aplicaciones` | Aplicaciones con ingrediente activo, registro, dosis, aplicador y carencia; aparte, cosechas dentro de la carencia | no |
| `balance-de-produccion` | Por ciclo y lote: cosechado − vendido − consumido por otro módulo − salida a producción − otras salidas − existencia = diferencia | no |
| `salidas-de-cosecha-sin-documento` | Salidas del lote que no son venta, consumo de otro módulo ni salida a producción; aparte, ventas de control sin regularizar | costo aparte |
| `recibido-tras-el-cierre` | Respuesta del 2026-12-21 (hallazgo 2, punto 3, de CU-8): valor neto de cada cosecha recibida tras el cierre, su peso sobre lo cosechado del ciclo y si pasa `cultivos.cosechas.umbral_subproducto_importante` | sí |

**Decisiones del programador (lo más simple que respeta la intención):**
1. **Un solo motor, copia del de Planilla.** `ConsultarReporte` y `ExportarReporte` arman el reporte desde una `DefinicionDeReporte` (columnas, qué suma, secciones aparte) y un puerto `ConsultasDeReportes` que devuelve filas planas. Quien no ve costos pierde las columnas de dinero; un reporte todo de dinero se niega. Cada exportación queda en la auditoría (`cultivos.reportes`, acción `exportar`) en la misma transacción; consultar tiene límite de 60 por minuto por usuario y exportar de 10.
2. **Avisos de alcance (S-14, CU-P26 = a).** Los reportes que leen Inventarios o Ventas con la seguridad del usuario avisan «Solo incluye las bodegas que usted ve» y «Solo incluye las ventas de las cajas que usted ve» cuando no tiene el alcance total de `inventarios.bodegas` o `cuentas-por-cobrar.cajas`. Sin Ventas y cobros, la rentabilidad avisa que solo hay estimada.
3. **Ingreso por lote.** La línea de venta no guarda el lote; el ingreso de una salida por venta se reparte del total de las líneas del mismo artículo de esa venta por la cantidad que salió de cada lote. El costo es el de la salida de Inventarios.
4. **Superficie en hectáreas (anulada el 2026-12-21: ver «CU-10: hallazgos de la revisión de Opus», punto 3).** Los reportes dan hectáreas (m² ÷ 10,000) y rendimiento por hectárea: la manzana depende de las varas por manzana que configura cada empresa y no se convierte aquí.
5. **Períodos.** «Cultivos en proceso», el movimiento (saldo final), el balance y la hoja de costo (lo real) miden hasta `hasta`; máximo 366 días; sin fechas, del 1 de enero a hoy.
6. **Deterioro posible (§3.6).** Lo gastado más lo que falta del presupuesto (lo mayor entre el total menos lo real y el presupuesto de los meses posteriores) menos el valor neto de la producción esperada (precio de referencia del principal menos costos de venta); sin producción esperada, sin precio o sin presupuesto sale vacío. Es solo un aviso.

**Pendientes:**
- **CU-10c** (pantallas): las trece pantallas de reportes, con la marca de los que pasan el umbral en `recibido-tras-el-cierre`.
- ~~Manzanas~~ (cerrado el 2026-12-21: los reportes siguen la unidad de Parcelas; ver «CU-10: hallazgos de la revisión de Opus»).
- **Jornales pagados** contra devengados y el saldo de `jornales_por_pagar`: llegan con CU-CT (Contabilidad).
- ~~Rentabilidad por parcela y devoluciones de venta~~ (cerrado el 2026-12-21; siguen pendientes las notas de crédito sin devolución, que llegan con VCJ-14).
- ~~Ciclos abiertos con cosecha vendida~~ (cerrado el 2026-12-21: sección fija de «Cultivos en proceso», con o sin Contabilidad).
- **Acta de la pérdida:** el reporte usa el soporte (`ninguno` e `informe_tecnico` salen como «sin acta»); el acta escaneada llega con CU-AR.
- ~~Conciliación de insumos contra todas las salidas~~ (cerrado el 2026-12-21: solo las de Cultivos).


### CU-10: hallazgos de la revisión de Opus (2026-12-21)

#### Respuesta del representante del usuario (2026-12-21) a los hallazgos de la revisión de CU-10 (reportes de Cultivos)

Resume los dictámenes de `contador-guatemala` y `agronomo-guatemala` y los acepta. Donde no coinciden se anota cuál se tomó. Las confirmaciones del contador que pedía el diseño quedan cumplidas con su dictamen. El dueño puede revisarla y cambiarla.

**Dictámenes en breve**
- **Contador.** Correcto con ajustes. Los puntos 1, 2 y 4 son reglas contables y se corrigen antes de unir:
  - IVA: Ley del IVA arts. 3 y 10, NIIF Pymes 23.4.
  - Devengado: NIIF Pymes 2.36 y 13.20.
  - Devoluciones: NIIF Pymes 23.3.
  - Los puntos 3 y 5 los decide el representante.
  - La fórmula del deterioro es correcta y conservadora. Fiscalmente no es deducible hasta que la pérdida se realiza (LAT art. 21), así que Cultivos no hace partida.
- **Agrónomo.** Correcto con ajustes.
  - En Guatemala la hoja de costo y los rendimientos se llevan por manzana (quintales y quetzales por manzana).
  - Los ciclos que cruzan el 31 de diciembre con cosecha vendida pasan todos los años: papaya, tabaco y milpa de segunda.
  - Las salidas de la misma bodega para Ganadería o Maquinaria dan diferencias falsas en la conciliación.
  - Sin presupuesto, la finca chica nunca vería el deterioro.

**1. Ingresos de la rentabilidad: IVA y moneda (alto). Decidido; es regla, no opción.**
- Se usa la misma regla con la que Ventas y cobros arma su partida. Cultivos no inventa otra.
- Régimen copiado en la venta (`ventas.regimen_iva`, nunca el régimen actual de la empresa):
  - `general` y línea `gravada`: ingreso = round(total ÷ (1 + tasa), 2), por línea, como el Libro de ventas. La tasa se lee del mismo parámetro de ley que usa Ventas; no se escribe en Cultivos.
  - `general` y línea `exenta`: el total.
  - Pequeño contribuyente (normal o electrónico), contribuyente agropecuario, primario y pecuario, no afiliado o nulo: el total, porque la cuota es un gasto y no se separa del precio.
- La venta de control de una empresa del régimen general también lleva IVA dentro y se le quita igual (Ley del IVA art. 3).
- Moneda: el ingreso se multiplica por `ventas.tipo_de_cambio` antes de quitar el IVA. Hoy v1 solo acepta quetzales, pero la conversión queda hecha y probada.
- La retención de IVA que hace el comprador (por ejemplo la tabacalera) no rebaja el ingreso: es un crédito.
- La «existencia al precio de referencia» usa un precio sin IVA. La leyenda lo dice.
- Se quita la nota «sin IVA descontado de la línea».
- Pruebas mínimas:
  - Q112 gravada en el régimen general da Q100.
  - La misma venta en una empresa de pequeño contribuyente o de contribuyente agropecuario da Q112.
  - Una línea exenta da su total.
  - Un tipo de cambio distinto de 1, en cuanto la base lo permita.

**2. Ciclos abiertos con cosecha vendida (medio). Decidido.**
- «Cultivos en proceso» trae **siempre** la sección aparte, esté o no activa Contabilidad. §3.6 la exige al menos sin Contabilidad, y mostrarla siempre ayuda a decidir si se cierra el ciclo antes de fin de año.
- Qué ciclos entran: los que siguen sin cerrar a la fecha `hasta` y tienen salidas por venta de sus lotes.
- Columnas: ciclo, parcelas, fecha de la última cosecha, cantidad vendida en el ejercicio, su costo provisional (solo con `cultivos.costos.ver`) y el aviso «Ciclo abierto con cosecha vendida: la diferencia del cierre caerá en el ejercicio siguiente».
- No es configurable.

**3. Superficie y apertura por parcela (medio). Decidido; entra en CU-10.**
- **Unidad:** los reportes siguen la configuración que ya existe, `parcelas.unidades.unidad_para_mostrar` (empresa o instalación; por omisión `manzana`). La conversión sale de `parcelas/dominio/superficie.ts` con los factores de la empresa (metros por vara, varas cuadradas por manzana, varas por lado de la cuerda). No se agrega configuración nueva.
  - La hoja de costo da costo por unidad de superficie y por unidad de cosecha.
  - Los rendimientos dan cantidad por unidad de superficie («qq/mz», «cajas/mz»; la unidad de cosecha es la del artículo).
  - Si la unidad elegida no es la hectárea, la hectárea va al lado en una columna secundaria, para comparar con referencias técnicas y compradores.
  - Se anula la decisión 4 del programador (hectáreas fijas).
- **Rendimientos por parcela:** se abren por parcela con `cosechas.parcela_id`. Lo cosechado sin parcela sale en una fila «Sin parcela», sin repartir.
- **Rentabilidad por parcela, opción a** (la recomiendan los dos especialistas):
  - Costo directo a la parcela cuando el origen la trae (labores, jornales, aplicaciones).
  - El resto del costo del ciclo se reparte por la superficie sembrada de cada parcela en el ciclo (NIIF Pymes 13.10, base racional).
  - Ingreso: por la parcela de la cosecha del lote; si no se sabe, repartido por superficie.
  - Toda cifra repartida lleva la marca «repartido por superficie», y la leyenda aclara que es información de gestión.

**4. Devoluciones y notas de crédito (medio). Decidido; es regla, no opción.**
- **Devolución de venta con regreso a bodega:**
  - Resta su ingreso neto, sin IVA y en quetzales con la regla del punto 1, en la fecha de la devolución.
  - Se liga al lote y al ciclo por `movimiento_de_origen_id` de la salida.
  - También resta el costo de lo vendido, al costo de su salida (CV-7).
- **Ventas anuladas:** quedan fuera.
- **Nota de crédito sin devolución** (rebaja por calidad, humedad o reclasificación):
  - Resta solo ingreso, al ciclo de la venta de origen.
  - Se reparte por lotes igual que el ingreso (decisión 3 del programador).
  - Como las notas de crédito llegan con VCJ-14, queda anotado: cuando VCJ-14 esté hecho, la rentabilidad las suma.
- Prueba: con una devolución, la rentabilidad y el balance de producción cuadran en cantidad vendida.

**5. Conciliación de insumos (medio). Decidido; se toma la forma del contador.**
- Lo aplicado en Cultivos se compara solo contra las `salida_a_produccion` cuyo documento de Inventarios tiene `modulo_de_origen` = Cultivos.
- (Reemplazado el 2026-12-21 por «Otras salidas de estos insumos», ver la segunda revisión.) Las salidas a producción **sin módulo de origen** (hechas a mano en Inventarios) van en una sección aparte, «Salidas a producción sin origen en Cultivos», por artículo, mes y bodega. No cuentan como diferencia, pero quedan a la vista: son las sospechosas de desvío.
- Las salidas de otro módulo conocido (Ganadería, Maquinaria, Producción) quedan fuera.
- No se toma, por ahora, la propuesta más amplia del agrónomo de mostrar también consumos y ajustes de esos artículos. Los ajustes ya tienen su control en Inventarios, y se puede sumar después sin cambiar lo cerrado.
- No es configurable.

**6. Deterioro posible y pruebas (medio). Decidido.**
- **Fórmula base:** se mantiene la decisión 6 del programador. Gastado + presupuesto pendiente (lo mayor de las dos medidas) contra producción esperada × precio de referencia del principal, sin IVA, − costos de venta.
- **Cosechas parciales:** si el costo usado es el saldo del ciclo, ya rebajado por las cosechas a costo provisional, se compara contra la producción esperada **pendiente** (esperada − cosechada del principal, mínimo 0). Nunca se mezcla saldo con producción total, para no dar avisos falsos en papaya o café.
- **Sin presupuesto:** se compara solo lo gastado contra el valor neto, con la leyenda «sin presupuesto: solo lo gastado». Si lo gastado ya pasa el valor neto, el deterioro es seguro.
  - Así, con la opción del agrónomo, cambia el «vacío sin presupuesto» del programador.
  - Es lo conservador: es solo un aviso y la finca chica no carga presupuesto.
- **Sin producción esperada o sin precio:** sale vacío, con el aviso `sin_precio_para_valor_neto`.
- **Leyenda:** dice que solo cuenta el producto principal, sin coproductos, y que no es partida contable.
- **Pruebas que hay que agregar antes de unir:**
  - Deterioro, con los casos de finca del agrónomo:
    - milpa sin deterioro;
    - tabaco con granizo, deterioro de 50,000;
    - papaya con cosechas escalonadas, sin aviso falso;
    - ciclo sin presupuesto, deterioro de 10,000;
    - uno vacío sin producción esperada y uno vacío sin precio.
    - Se prueban en la hoja de costo y en «Cultivos en proceso».
  - Rentabilidad con un usuario que no ve una caja: las ventas de esa caja quedan fuera del ingreso (CU-P26 = a), no solo la nota.
  - Filas reales en las líneas sin asignar y en las cosechas dentro de la carencia.
  - Aislamiento por localidad: el escenario trae ventas, salidas sin documento y cierres en la localidad que el usuario no ve, y el usuario tiene acceso a las bodegas, para que las filas salgan por la localidad y no por la bodega.

**Pendientes que se cierran con esta respuesta:** manzanas, rentabilidad por parcela, devoluciones, ciclos abiertos con cosecha vendida y conciliación de insumos. Siguen como estaban: notas de crédito (VCJ-14), jornales pagados (CU-CT), acta escaneada (CU-AR) y pantallas (CU-10c).

*Nota del programador (2026-12-21):* hecho sin tocar el formato de la respuesta.

- **Ingresos (punto 1).** `ventas-de-los-lotes.sql.ts` arma el ingreso neto por venta y artículo (`neto_p`): `round(total ÷ (1 + tasa), 2)` por línea solo con `regimen_iva = 'general'` y línea `gravada`, y el total en los demás casos; se multiplica por `tipo_de_cambio`. La tasa llega por `ParametrosDeReportes.tasaDeIva` (clave `libro-de-compras.iva.tasa`). La prueba con un tipo de cambio distinto de 1 **no se pudo escribir**: la base lo impide hoy (`ventas_solo_quetzales`); la conversión está en la consulta y se probará cuando Ventas acepte otra moneda.
- **Devoluciones (punto 4).** `venta_p` suma las ventas del período y resta, en la fecha de la devolución, la parte de ingreso y de costo de su salida (`movimiento_de_origen_id`). Prueba: con una devolución de 5 de 20, la rentabilidad da Q37.50 y el balance de producción da 15 vendidos con diferencia 0. Las notas de crédito sin devolución quedan para VCJ-14 (la leyenda lo dice).
- **Superficie y parcelas (punto 3).** `unidadDeReporte` (dominio, con pruebas) convierte con los factores de Parcelas y la unidad de `parcelas.unidades.unidad_para_mostrar`; `columnasConUnidad` pone la unidad en los títulos y deja la hectárea solo si la unidad es otra. **Migración `0055` (CU-10): `cosechas.parcela_id`** (nula; llave compuesta a `parcelas_de_ciclos`). El diseño la nombraba pero la tabla no la tenía (CU-7 decidió «no lleva `parcela_id`»); se agregó como dato opcional de la solicitud de cosecha (`parcelaId`, validado contra las parcelas del ciclo: `cosecha_invalida`). Una cosecha sin parcela sale en «Sin parcela». Un lote puede recibir varias cosechas: el ingreso de una venta se reparte entre las parcelas por lo cosechado de cada una, y la parte sin parcela se reparte por superficie.
- **Ciclos abiertos (punto 2).** Sección fija `ciclos-abiertos-con-cosecha-vendida` de «Cultivos en proceso»: ciclos sin cerrar a `hasta` con salidas por venta de sus lotes en el período (se toma el período pedido como «ejercicio»); cantidad y costo son netos de devoluciones; «Cultivos en proceso» ahora avisa «Solo incluye las bodegas que usted ve».
- **Conciliación (punto 5).** Se compara solo contra los documentos con `modulo_de_origen = 'cultivos'`. **Hallazgo:** Inventarios exige módulo de origen a toda `salida_a_produccion` (`documentos_origen_segun_clase`), así que la sección «sin origen» existe como resguardo pero hoy sale vacía y no se pudo probar con filas; lo hecho a mano en Inventarios son salidas por consumo, ajustes o conteos, que el diseño decidió no mostrar aquí (decisión del punto 5). Pendiente para quien lo decida: mostrar consumos de los artículos de insumo.
- **Deterioro (punto 6).** La fórmula pasó al dominio (`deterioroPosible`, con los casos de finca) y las consultas solo traen sus insumos. Se compara el costo **bruto** gastado contra la producción esperada **completa** (nunca el saldo contra la producción total), así que la regla de la producción pendiente no hace falta; sin presupuesto compara solo lo gastado («Sin presupuesto: solo lo gastado»); sin producción esperada o sin precio sale vacío con `sin_precio_para_valor_neto`. Pruebas de API en la hoja de costo y en «Cultivos en proceso», incluido un ciclo con presupuesto de meses posteriores (Q45).
- **Pruebas.** `cultivos-reportes-rentabilidad` (IVA por régimen, anulada, por parcela, rendimientos por parcela, usuario sin caja, aislamiento por localidad con bodegas y caja a la vista y su contraste, devoluciones), `cultivos-reportes-avisos` (líneas sin asignar de Libro de compras y Bancos, cosecha dentro de la carencia, conciliación), `cultivos-reportes-deterioro`, y el contraste con acceso a la localidad en `…-tras-el-cierre`. `cultivos-reportes-quien-los-ve` ahora arma la cuenta con Ventas y cobros: sin él la prueba de las cajas no podía pasar (ya fallaba antes de este paso). La etiqueta de la cosecha en «dentro de la carencia» y «recibido tras el cierre» ya no sale «0-1» cuando la numeración no lleva año.
- **Pendientes.** Notas de crédito sin devolución (VCJ-14); prueba con tipo de cambio distinto de 1; la cosecha con su parcela en las pantallas (CU-7c/CU-8c) y las columnas dinámicas de superficie en CU-10c.

### CU-10: hallazgos de la segunda revisión de Opus (2026-12-21)

**Respuesta del representante del usuario (2026-12-21), CU-10: hallazgos de la revisión**

Dictámenes que se tomaron en cuenta:
- **Agrónomo.** El silo y el grano de una milpa son negocios distintos, con su propio precio y su propia unidad: unas 30 t/mz a Q350/t para el silo y unos 60 qq/mz a Q200/qq para el grano. El deterioro tiene que usar el principal del destino del ciclo. La sección «sin origen» se cambia por los consumos manuales de los insumos de Cultivos (su opción b), sin ajustes. Una parcela con cosechas, aunque estén anuladas, no se quita del ciclo.
- **Contador.** El valor neto realizable es de la misma partida: el mismo producto, el mismo precio y la misma unidad (NIIF para las Pymes 13.19 y 27.2-27.3). Usar el precio más alto achica el deterioro y no es conservador. Una sección que nunca trae filas engaña al usuario. Recomienda la opción C, «Otras salidas de estos insumos», y dejar fuera los ajustes y los conteos (no a la opción D). En una conciliación, los dos lados tienen que salir de la misma localidad.
- Con estos dictámenes quedan cumplidas las confirmaciones que el diseño pide al especialista.

**1. Precio del «Deterioro posible». Decidido; es una regla fija.**
- El precio sale del principal del destino del ciclo, con la misma regla de la cosecha (`principalDelDestino`).
- Si el ciclo no tiene destino, o su destino no tiene principal, se usa el principal del cultivo sin destino.
- El resultado sale vacío con el aviso `sin_precio_para_valor_neto` en cualquiera de estos casos:
  - no hay principal;
  - el principal que corresponde no tiene precio de referencia;
  - la producción esperada no está en la unidad de ese principal y no hay un factor de conversión declarado.
- Nunca se toma el principal de otro destino ni el precio más alto.
- No es configurable, porque lo manda la norma. Cada empresa configura su catálogo de productos por destino y sus precios.
- La leyenda no cambia.
- Prueba: una milpa con dos destinos, silo y grano, con precios distintos.
  - Cada ciclo usa el precio de su destino.
  - El ciclo de silo sin precio da el aviso aunque el grano sí tenga precio.

**2. Quitar parcelas de un ciclo que tienen cosechas. Decidido.**
- La revisión que se hace antes de quitar parcelas al editar o al dividir un ciclo (`parcelasConLabores`) también mira las cosechas, vigentes y anuladas.
- Si hay alguna, se bloquea con un error de negocio propio, en vez del 500 por la llave `cosechas_parcela_del_ciclo_fk`, con este mensaje: «La parcela X tiene cosechas registradas (también cuentan las anuladas); anule o mueva las vigentes. Las anuladas guardan la historia y no se pueden desligar».
- La parcela de una cosecha anulada no se pone en nulo: no se cambian registros ya hechos.
- No es configurable.
- Falta su prueba.

**3. Localidad en la conciliación de insumos. Decidido; confirma S-5 de §13.**
- Los dos lados de la conciliación se limitan igual: por la localidad del usuario y por las bodegas que ve. Eso incluye lo aplicado, `salido_p` y la sección del punto 4.
- Las salidas a producción de Cultivos se ligan a las aplicaciones visibles por `aplicaciones.documento_de_inventario_id`.
- La prueba de aislamiento de rentabilidad tiene que incluir este reporte: un usuario de una sola localidad que ve las bodegas no recibe salidas de otras localidades.

**4. La sección «Salidas a producción sin origen en Cultivos», que siempre sale vacía. Decidido; corrige el punto 5 de la respuesta anterior.**
- Inventarios exige módulo de origen a toda salida a producción. Por eso esa sección nunca tiene filas y se quita.
- En su lugar va **«Otras salidas de estos insumos (no aplicadas en Cultivos)»**:
  - Son las salidas por **consumo sin módulo de origen**, hechas a mano en Inventarios.
  - Solo de los artículos que tuvieron, en el período y en la localidad, aplicaciones de Cultivos o salidas a producción de Cultivos.
  - Se muestran por artículo, mes y bodega, con cantidad y costo.
  - No cuentan como diferencia.
  - Llevan esta leyenda: «No es diferencia: revise si fueron al campo sin registrarse. Un artículo que no se aplicó en el período no aparece».
- Quedan fuera los consumos con otro módulo de origen (Ganadería, Maquinaria, Producción, Ventas).
- Quedan fuera, por ahora, los ajustes y los faltantes de conteo, que ya tienen su control en Inventarios. Se pueden sumar después sin cambiar lo cerrado.
- Localidad:
  - Sigue la misma regla del punto 3, con la localidad de la bodega o del documento.
  - Si ni la bodega ni el documento tienen localidad, la fila solo la ve quien no tiene restricción de localidad. Es lo conservador.
- No es configurable: el reporte solo muestra y no cambia ningún saldo.
- Prueba:
  - Una salida por consumo manual de 2 qq de urea en la bodega de la finca, sin aplicación: sale en la sección y no en la diferencia.
  - Una salida del mismo artículo con origen en Ganadería: no sale.
  - Un usuario de otra localidad: no la ve.

*Nota del programador (2026-12-21):*
- **Deterioro.** `BASE_DEL_DETERIORO` elige el principal con el `destino_id` del ciclo y, si no hay, el que no tiene destino (nunca el de otro destino ni el más alto). Pruebas en `cultivos-reportes-deterioro` con una milpa de silo y grano (Q16 y Q0) y un ciclo de silo sin precio con el grano con precio (aviso). La producción esperada siempre se guarda en la unidad base del principal y el modelo no tiene factores de conversión, así que el tercer caso de aviso (unidad distinta) no puede darse todavía; si algún día hay factores se suma a la misma consulta.
- **Parcelas con cosechas.** Puerto nuevo `parcelasConCosechas` (devuelve los códigos), error `ParcelaConCosechas` (`parcela_con_cosechas`, 422) y `exigirParcelasSinCosechas`, usado por editar y por dividir. Pruebas: `cultivos-ciclos-parcelas-con-cosechas` (vigente, anulada y la parcela sin cosechas que sí sale) y el caso de uso de dividir.
- **Conciliación.** Consultas movidas a `conciliacion-de-insumos.sql.ts`. `salido_p` exige una aplicación visible con el mismo documento. «Otras salidas de estos insumos» (`otras-salidas-de-insumos`) toma las `salida_por_consumo` sin módulo de origen de los artículos de `aplicado_p` o `salido_p`; la localidad (bodega, o documento si la bodega no tiene) se compara con `empresas.localidades` visibles por la RLS, y sin localidad solo con alcance total. Pruebas en `cultivos-reportes-avisos`: consumo manual de 2, consumo con origen en Ganadería fuera, y un usuario de otra localidad con las bodegas a la vista que no recibe nada (y sí al darle la localidad). El aislamiento de `cultivos-reportes-rentabilidad` no se tocó: el de este reporte quedó en `avisos`.
- **Pendientes.** Ajustes y conteos en «Otras salidas» (quedan para cuando se pidan); la pantalla (CU-10c) debe mostrar la sección con su nueva clave.

### CU-10: hallazgos de la tercera revisión (2026-12-21)

**Respuesta del representante del usuario (2026-12-21), CU-10: corte por bodegas y rentabilidad por parcela**

Dictámenes que se tomaron en cuenta:
- **Contador (correcto con ajustes).**
  - Un total puede salir parcial si lleva el aviso. Una razón cuyo numerador y denominador salen de alcances distintos no se calcula: no es parcial, es falsa (NIIF para las Pymes 2.7).
  - Recomienda la opción B: aviso, y las razones vacías sin el alcance total de bodegas.
  - En la rentabilidad por parcela, restar el costo acumulado completo al ingreso del período rompe la correlación de ingresos y costos (NIIF para las Pymes 13.20). La respuesta anterior (punto 3, opción a) decidió cómo repartir, no qué costo se resta.
  - Recomienda la opción C: margen con el costo de lo vendido, repartido con los pesos del ingreso, y columnas de gestión con el costo acumulado y el costo por unidad de cada parcela.
  - No cambia ningún impuesto: el ISR sale de la contabilidad (Decreto 10-2012).
- **Agrónomo (correcto con ajustes).**
  - En finca es común que la cosecha entre a dos bodegas (galera de la finca y acopio del pueblo) y que el encargado vea solo una.
  - Recomienda dejar vacías las proporciones, con nota.
  - Pide que la revisión de carencia al cosechar vea todas las bodegas.
  - Para la parcela propone repartir el costo de lo vendido por el costo por unidad de cada parcela, normalizado (su opción b), con las mismas columnas de gestión.
  - Aporta los casos de la parcela sin cosecha y de la cosecha «Sin parcela».
- Con estos dictámenes quedan cumplidas las confirmaciones que el diseño pide a los especialistas.

**1. Reportes cortados por las bodegas que ve el usuario. Decidido; es regla, no opción.**
- Declaran `alcances: ['bodegas']` y avisan «Solo incluye las bodegas que usted ve» (S-14):
  - `hoja-de-costo`;
  - `rendimientos`, con su sección por parcela;
  - `registro-de-aplicaciones`, con su sección de cosechas dentro de la carencia;
  - `recibido-tras-el-cierre`.
- Sin el alcance total de `inventarios.bodegas`, se usa la misma verificación que ya da el aviso. Salen **vacías**, con la leyenda «No se calcula: usted no ve todas las bodegas donde se recibió la cosecha», estas cifras:
  - el costo por unidad de cosecha de la hoja de costo;
  - el rendimiento por unidad de superficie, en la hoja de costo, en `rendimientos` y en su sección por parcela (también para el personal de campo, por la misma regla);
  - el porcentaje sobre lo cosechado del ciclo en `recibido-tras-el-cierre`, y con él la marca de que pasa `cultivos.cosechas.umbral_subproducto_importante`.
- Siguen saliendo, con el aviso:
  - las cantidades cosechadas, los totales y el valor de cada cosecha visible;
  - el costo por unidad de superficie, porque costo y superficie salen del mismo alcance (la localidad).
- No se abre lo que protege la RLS de bodegas con una función `security definer` (CU-P26 = a). Tampoco se hace por ahora la variante ciclo por ciclo; se puede sumar después sin cambiar nada de lo cerrado. Quien necesita las cifras completas recibe todas las bodegas, igual que con las cajas.
- La revisión de carencia al registrar la cosecha ya ve todas las aplicaciones vigentes del ciclo, sin cortar por bodega: `cultivos.carencia_del_ciclo` es `security definer` (migración `0032`). No cambia y no hace falta consultar a `seguridad`.
- No es configurable: es exactitud de la cifra.
- Pruebas:
  - Un usuario con la localidad y una sola de dos bodegas recibe el aviso, ve vacíos el costo por unidad, el rendimiento, el porcentaje y la marca del umbral, y recibe el costo por unidad de superficie igual al de quien ve todo.
  - Contraste: el mismo usuario con las dos bodegas recibe las cifras completas.

**2. Rentabilidad por parcela. Decidido; se toma la opción C del contador. Precisa el punto 3 de la respuesta anterior, sin cambiar su base de reparto.**
- **Margen realizado por parcela** = ingreso del período − costo de lo vendido del período, repartido con **los mismos pesos que el ingreso**:
  - por la parcela de la cosecha del lote;
  - si no se sabe, por superficie, con la marca «repartido por superficie».
  - La suma por parcela es igual al margen del ciclo del mismo reporte.
- **Columnas de gestión, que no se restan del ingreso:**
  - costo acumulado del ciclo por parcela hasta `hasta` (directo cuando el origen trae la parcela, más lo repartido por superficie);
  - cantidad cosechada por parcela;
  - **costo por unidad cosechada de la parcela**.
  - Llevan la leyenda «Información de gestión: compara el costo de cada parcela con lo que cosechó; no es margen del período».
  - Sin el alcance total de bodegas, el costo por unidad cosechada sale vacío (punto 1).
- **Casos de finca:**
  - Una parcela con costo y sin cosecha (granizo, papaya perdida) no recibe costo de lo vendido. Su costo neto (antes «costo acumulado»; ver la cuarta revisión) sale en su columna con la marca «sin cosecha», y la nota dice que ese costo ya va dentro del costo de los lotes del ciclo. Lo registrado como pérdida ya salió del ciclo y no entra.
  - Lo cosechado sin parcela sale en la fila «Sin parcela», como en rendimientos.
- **No se toma la opción b del agrónomo** (costo de lo vendido repartido por el costo por unidad de cada parcela, normalizado):
  - El costo del lote en Inventarios es el promedio del ciclo. La diferencia real entre parcelas, como la que necesitó más aplicaciones, ya se ve en el costo por unidad cosechada de las columnas de gestión, sin cambiar el margen realizado.
  - Se puede sumar después como columna de gestión, porque es solo presentación.
- No es configurable: la correlación es norma (NIIF para las Pymes 13.20) y la base de reparto ya está decidida.
- Pruebas:
  - Ciclo de Q100,000 que vende el 10 % de su cosecha en el período: ninguna parcela sale con pérdida falsa y la suma por parcela es igual al margen del ciclo.
  - Dos parcelas de igual superficie, A con Q10,000 más de aplicaciones directas: A sale con un costo por unidad cosechada mayor en las columnas de gestión.
  - Una parcela sin cosecha sale con su costo acumulado, la marca «sin cosecha» y sin margen del período.

Ninguno de los dos puntos pide migración ni configuración nueva: se cambian las consultas, las definiciones de los reportes y las pruebas. CU-10c muestra las leyendas y las columnas de gestión.

*Nota del programador (2026-12-21):*
- **Corte por bodegas.** `cifras-por-bodega.ts` (`sinRazonesParciales`, `leyendaDeBodegas`) deja en `null` las razones sin el alcance total de bodegas; lo usan `hoja-de-costo` (`costoPorUnidad`, `rendimiento`), `rendimientos` (y su sección), `recibido-tras-el-cierre` (`porcentaje`, `pasaElUmbral`) y la rentabilidad por parcela (`costoPorUnidad`). Se declara `alcances: ['bodegas']` en los cuatro reportes. El «contraste» de las pruebas usa al propietario (alcance total), porque un usuario con las bodegas asignadas a mano no tiene el alcance total aunque vea las dos.
- **Rentabilidad por parcela.** Columnas nuevas: `costoVendido`, `margen` (sustituye a `resultado`), `costoAcumulado`, `cosechado` (principal, hasta `hasta`) y `costoPorUnidad`; `costoDirecto` y `costoRepartido` pasan a ser de gestión. La parcela sin cosecha propia y sin parte de lo vendido sale con la marca «Sin cosecha» y sin ingresos, costo de lo vendido ni margen. La fila «Sin parcela» solo trae lo cosechado. Pruebas: `cultivos-reportes-por-bodegas.api.prueba.ts` y `cultivos-reportes-rentabilidad.api.prueba.ts`.
- **Pendientes.** CU-10c muestra las leyendas, las columnas de gestión y la marca «Sin cosecha».

### CU-10: hallazgos de la cuarta revisión (2026-12-21)

*Respuesta del representante del usuario (2026-12-21), CU-10: la pérdida en la rentabilidad por parcela.*

**Resumen de los dictámenes**
- **contador-guatemala:** el hallazgo es correcto y el cálculo estaba mal en lo contable.
  - Lo anormal (granizo, plantación perdida) es gasto del período y no costo de lo producido (NIIF para las Pymes, sección 13, párr. 13.13 (a); NIC 2.16 (a)).
  - La parcela conservaba un monto que ya está en resultados: el mismo dinero se contaba dos veces.
  - Pide restar la pérdida de cada parcela según la superficie que tiene en `perdidas_de_parcelas`, con resto mayor, solo las vigentes y con el mismo corte `hasta`; que no sea configurable; corregir la nota y probar que lo de las parcelas cuadra con el cierre de CU-8; recomienda una columna «Pérdida registrada».
- **agronomo-guatemala:** coincide en el reparto y en el corte; pide las columnas de costo acumulado, pérdida y costo neto, y el costo por unidad sobre el neto; propone la marca «Pérdida total» para la parcela perdida por completo, porque «sin cosecha» se lee como cosecha pendiente; pide cuatro pruebas de finca; no hace falta configuración nueva.

**Decisiones**

1. **La pérdida se resta del costo de cada parcela. Decidido y no es configurable.**
   - Aplica lo ya decidido en la tercera revisión («Lo registrado como pérdida ya salió del ciclo y no entra»). Queda igual que en CU-8 (costo conjunto = costo real − pérdidas) y sigue NIIF para las Pymes 13.13 (a). Una opción para no restarla contaría el dinero dos veces y el reporte no cuadraría con el cierre.
   - **Parte de la parcela** = monto de la pérdida × `superficie_m2` de la parcela en `cultivos.perdidas_de_parcelas` ÷ la suma de `superficie_m2` de todas las filas de esa pérdida. Si la pérdida tiene una sola parcela, va entera a ella. El redondeo se reparte con el resto mayor, para que la suma de las partes sea igual al monto de la pérdida.
   - Solo cuentan las pérdidas **vigentes** (no anuladas) con fecha hasta `hasta`, el mismo corte que los demás cargos.
   - **Costo neto** = costo acumulado (`ORIGENES_DE_CARGO`) − la pérdida de la parcela. No se recorta en cero: la suma de los costos netos debe cuadrar con el costo conjunto del ciclo.
   - **Costo por unidad cosechada**: se calcula sobre el costo neto, en la unidad de Parcelas. Sale vacío si no hay cosecha o si falta el alcance total de bodegas (punto 1 de la tercera revisión).
   - No cambia el margen realizado ni la base de reparto del ingreso.
2. **Columnas de gestión a la vista: costo acumulado, «Pérdida registrada» y costo neto (opción a). Decidido.** Siguen siendo columnas de gestión, con la leyenda que ya tienen y solo con `cultivos.costos.ver`. Al dueño y al encargado les sirve ver cuánto se llevó el granizo en cada parcela (acta y seguro), y al contador, pasar del costo bruto al neto sin otro reporte. Es solo presentación.
3. **Marca «Pérdida total», distinta de «Sin cosecha» (opción a). Decidido.** La lleva la parcela sin cosecha propia cuya superficie en pérdidas vigentes hasta `hasta` cubre toda su superficie. Es el mismo criterio de `hayPerdidaTotal` de CU-8; se mide por superficie y no por el monto que queda. «Sin cosecha» queda para la parcela con costo que todavía no cosecha y no está perdida por completo. Ninguna de las dos lleva margen del período. Es presentación.
4. **Nota de la sección (sustituye la anterior):** «El costo neto de cada parcela, es decir su costo menos lo registrado como pérdida, va dentro del costo de los lotes del ciclo. Lo perdido se reconoció como gasto al registrar la pérdida.» Se corrige también la frase del punto 2, «Casos de finca», de la tercera revisión: donde dice «costo acumulado» se lee «costo neto».
5. **Pruebas** (`cultivos-reportes-rentabilidad-perdidas.api.prueba.ts`): granizo en dos parcelas de superficie distinta con una sola pérdida (partes por superficie, neto menor, costo por unidad sobre el neto, suma de netos igual al costo real menos pérdidas del cierre de CU-8); resto mayor; granizo en la mitad de una de dos parcelas iguales (la otra no cambia); papaya perdida por completo en una parcela sin cosecha («Pérdida total», sin margen); pérdida anulada; pérdida posterior a `hasta`.

No hace falta migración ni configuración nueva: los datos ya están en `cultivos.perdidas` y `cultivos.perdidas_de_parcelas`.

*Nota del programador (2026-12-21):* consulta en `consultas-de-rentabilidad.drizzle.ts` (`PARTES_DE_PERDIDA`, resto mayor en centavos); columnas nuevas `perdidaRegistrada` y `costoNeto` y nota en `reporte-de-rentabilidad.ts`.
- **Pendientes.** CU-10c muestra las columnas «Pérdida registrada» y «Costo neto» y la marca «Pérdida total».

### CU-10: confirmación del corte por bodegas y de la rentabilidad por parcela (2026-12-21)

**Respuesta del representante del usuario (2026-12-21)**

Los dos hallazgos se consultaron otra vez con los especialistas. Se **confirma** lo decidido en «CU-10: hallazgos de la tercera revisión», completado por la cuarta revisión (la pérdida por parcela). No cambia ninguna regla; solo se agrega la precisión del punto 4. El dueño puede revisarla y cambiarla.

**Dictámenes en breve**
- **contador-guatemala (correcto con ajustes).**
  - Un total puede salir parcial si lleva el aviso; una razón que mezcla dos alcances es falsa y no se calcula (NIIF para las Pymes 2.7).
  - Al ingreso del período se le resta el costo de lo vendido, no todo el costo acumulado (NIIF para las Pymes 13.20).
  - Recomienda su opción C: margen que cuadra con el ciclo y columnas de gestión aparte. No cambia ningún impuesto.
- **agronomo-guatemala (correcto con ajustes).**
  - Coincide en dejar vacías las razones, con nota: es común que el encargado vea solo la bodega de la finca y no la del pueblo.
  - Para la parcela propone repartir el costo de lo vendido según el costo por unidad de cada parcela, normalizado (su opción b).
  - Pide que la carencia al cosechar no dependa de las bodegas que ve el usuario.
- Con estos dictámenes quedan cumplidas las confirmaciones que el diseño pide a los especialistas.

**Decisiones**

1. **Corte por bodegas. Confirmado.**
   - `hoja-de-costo`, `rendimientos`, `registro-de-aplicaciones` y `recibido-tras-el-cierre` avisan «Solo incluye las bodegas que usted ve».
   - Sin el alcance total de bodegas salen vacíos, con su leyenda: el costo por unidad de cosecha, el rendimiento por superficie, el porcentaje de lo recibido tras el cierre y su marca de umbral.
   - En `rendimientos` se aplica igual al personal de campo: ve la cantidad cosechada con el aviso, y el rendimiento vacío.
   - Las cantidades, los totales y el costo por unidad de superficie siguen saliendo.
   - No se agrega una función `security definer` para completar las cifras (CU-P26 = a), ni la variante ciclo por ciclo.
2. **Rentabilidad por parcela. Confirmada la opción C del contador.**
   - Margen realizado = ingreso del período − costo de lo vendido del período, los dos repartidos con los mismos pesos. La suma por parcela es el margen del ciclo.
   - Aparte, como información de gestión que no se resta del ingreso: costo acumulado, pérdida registrada, costo neto, cantidad cosechada y costo por unidad cosechada. Este último se calcula sobre el costo neto (cuarta revisión).
   - No se toma la opción b del agrónomo: el costo del lote en Inventarios es el promedio del ciclo, y la diferencia real entre parcelas ya se ve en el costo por unidad cosechada. Se puede sumar después como columna de gestión.
3. **Carencia al registrar la cosecha. Sin cambio.** `cultivos.carencia_del_ciclo` (migración `0032`) ya mira todas las aplicaciones vigentes del ciclo, sin cortar por bodega. No hace falta consultar a `seguridad`.
4. **Precisión: qué es «ver todas las bodegas».**
   - Es tener el **alcance total** de `inventarios.bodegas`, la misma verificación que da el aviso. Quien tiene todas las bodegas asignadas una por una recibe el aviso y las razones vacías.
   - Es lo conservador: para saber si le falta alguna habría que mirar fuera de la RLS.
   - Donde la tercera revisión dice que quien necesita las cifras completas «recibe todas las bodegas», se lee «recibe el alcance total de bodegas». Su prueba de contraste («el mismo usuario con las dos bodegas») se cumple con un usuario de alcance total, como el propietario.

**Configuración:** nada nuevo. Son reglas de exactitud de la cifra y de correlación contable, no elecciones de la empresa. Siguen configurables, como ya estaban, la unidad de superficie (`parcelas.unidades.unidad_para_mostrar`) y `cultivos.cosechas.umbral_subproducto_importante`.

**Pendiente:** CU-10c muestra los avisos, las leyendas, las columnas de gestión y las marcas «Sin cosecha» y «Pérdida total». No hace falta migración.

*Nota del programador (2026-12-21):* ya estaba implementado en las revisiones tercera y cuarta; se agregó la prueba del punto 4 (usuario con las dos bodegas asignadas una por una) en `cultivos-reportes-por-bodegas.api.prueba.ts`.

### CU-10: hallazgos de la quinta revisión (2026-12-21)

#### Respuesta del representante del usuario (2026-12-21), CU-10: las pérdidas en el «Deterioro posible» y los hallazgos bajos de seguridad

El dueño puede revisarla y cambiarla. Con estos dictámenes quedan cumplidas las confirmaciones que el diseño pide a los especialistas.

**Resumen de los dictámenes**
- **contador-guatemala (correcto con ajustes).**
  - El hallazgo es correcto. La pérdida anormal ya es gasto del período (NIIF para las Pymes 13.13 (a)); si sigue en la base del aviso, el mismo dinero aparece dos veces.
  - El deterioro se mide sobre lo que queda en el inventario (13.19, 27.2 y 27.3).
  - Se restan las pérdidas vigentes hasta `hasta`, por el monto guardado. El presupuesto pendiente se sigue midiendo contra el costo real bruto.
  - No es configurable y no cambia nada fiscal: Cultivos no hace partida.
  - Advierte el error contrario: si se registra la pérdida y no se baja la producción esperada, el aviso sale corto. Pide avisarlo ahora si existe la fecha del último cambio de la producción esperada; si no, dejarlo pendiente.
- **agronomo-guatemala (correcto con ajustes).**
  - Coincide en la fórmula. Tras un granizo, lo normal es registrar la pérdida y bajar la producción esperada, así que el caso con error es el más común.
  - Restar la pérdida también dentro del presupuesto pendiente anularía la corrección.
  - Pide avisar siempre que haya pérdidas vigentes, porque el aforo después del siniestro suele quedar para después.
  - Pide no prorratear el presupuesto por superficie: un daño parcial puede cubrir toda el área y el cultivo se cosecha igual.
- **seguridad (cuatro hallazgos bajos):** límite de consultas por reporte y no por usuario; revisión de parcelas con cosechas sujeta a la RLS de Parcelas; exportar sin permiso de ver; y datos de ventas de control a la vista de quien no tiene permisos de Ventas.

**Decisiones**

1. **Base del «Deterioro posible». Decidido; es regla fija e impide unir.**
   - **Base** = (costo real hasta `hasta` − pérdidas vigentes hasta `hasta`) + presupuesto pendiente. Se compara contra producción esperada × precio de referencia del principal − costos de venta, como ya estaba.
   - **Presupuesto pendiente, sin cambio:** `max(presupuesto total − costo real bruto, presupuesto de los meses posteriores, 0)`. La pérdida **no** se resta ahí: ese dinero ya se gastó. El dominio recibe `perdidas` como dato aparte de `gastado`, para que no se confundan.
   - **Pérdidas:** las de `cultivos.perdidas` con estado `vigente` y fecha hasta `hasta`, por el monto guardado (aunque se haya capturado como porcentaje). Es el mismo corte de la rentabilidad por parcela (cuarta revisión).
   - **Sin presupuesto:** costo real − pérdidas contra el valor neto, con la leyenda de siempre.
   - La base no se recorta antes de comparar. El resultado nunca es negativo: si no hay exceso, sale 0.
   - Las cosechas siguen sin restarse y se compara contra la producción esperada completa.
   - Vale igual en la hoja de costo y en «Cultivos en proceso», que comparten la consulta. El «Costo real» de la hoja de costo no cambia: sigue siendo el bruto (§3.5).
   - La leyenda suma: «No incluye lo registrado como pérdida: ya se reconoció como gasto».
   - Se corrige el TSDoc de `deterioro-posible.ts` («sin restar cosechas ni pérdidas»). Esto precisa el punto 6 de la primera respuesta de CU-10.

2. **Aviso para revisar la producción esperada después de una pérdida. Decidido; entra en CU-10.**
   - Se toma la opción a del agrónomo: sale siempre que un ciclo sin cerrar tenga pérdidas vigentes hasta `hasta` y se le pueda calcular el valor neto. La fecha del último cambio de la producción esperada, que pedía el contador, no se guarda como dato propio; se puede afinar después.
   - Es una nota en los dos reportes, sin bloquear: «Hay pérdidas registradas ({ciclos}): revise que la producción esperada y el presupuesto pendiente ya no cuenten lo perdido».
   - **Configurable:** `cultivos.reportes.avisar_produccion_tras_perdida`, `true` por omisión, niveles cuenta y empresa (como `cultivos.cierre.avisar_subproducto_pendiente`). Apagarla quita solo esta nota; no cambia el cálculo ni la leyenda del punto 1.
   - **CU-10c** la muestra y agrega a la ayuda del campo de producción esperada: «Después de una pérdida, corríjala con lo que espera cosechar del área que quedó».

3. **El presupuesto pendiente no se prorratea por la superficie perdida. Decidido.** El aviso puede salir algo alto, que es lo conservador, y la nota del punto 2 pide revisar el presupuesto.

4. **Traslado a Activos fijos de un ciclo de formación. Decidido; es regla fija.**
   - Lo trasladado (`traslado_a_activo` neto de sus reversas, hasta `hasta`) también se resta de la base: ese costo ya salió del ciclo.
   - Si la plantación ya se trasladó, el ciclo no tiene presupuesto pendiente y «Deterioro posible» no muestra monto. El deterioro de la plantación en producción se revisa en Activos fijos, no aquí.

5. **Límite de reportes por usuario. Decidido.**
   - Un solo límite para todos los reportes de Cultivos: 60 consultas por minuto por usuario, y otro de 10 exportaciones por minuto. La llave deja de llevar la clave del reporte. Es lo que ya decía la fila CU-10.
   - Es una protección del servidor, no una elección de negocio, y queda como constante.
   - Planilla tiene el mismo límite por reporte: queda anotado para que `seguridad` lo revise allí. No frena CU-10.

6. **Parcelas con cosechas que el usuario no ve. Decidido.**
   - `parcelasConCosechas` revisa sobre `cultivos.cosechas` y no depende de que la parcela sea visible (`leftJoin` para el código).
   - Si el usuario no ve la parcela, responde el mismo error `parcela_con_cosechas` (422), sin el código: «Una parcela que usted no ve tiene cosechas registradas…». Nunca un 500.

7. **Exportar exige también ver. Decidido.**
   - Las rutas `…/exportar` de los reportes de Cultivos piden `cultivos.reportes.exportar` **y** `cultivos.reportes.ver`. Los de dinero siguen pidiendo además `cultivos.costos.ver`.
   - Hay precedente: exportar un cierre de carga pide `exportar` y `ver-cierres` (EM-2). Nadie debe llevarse en Excel lo que no puede ver en pantalla.
   - Los permisos son nuevos de este paso, así que no hace falta migración.
   - Los demás módulos no cambian aquí. Queda anotado para `seguridad` revisar si se aplica igual en todos los reportes.

8. **Sección «Ventas de control sin regularizar». Decidido.**
   - Pide además `cuentas-por-cobrar.ventas.ver`, porque muestra número, cliente y motivo de ventas. Es el mismo criterio de CU-P20 = a, aceptado por el dueño, y el que ya usa «Líneas del período sin asignar» con el Libro de compras y Bancos.
   - Sin ese permiso, o con Ventas y cobros apagado, la sección sale sin filas y con la nota «No incluye Ventas y cobros: no está activo o usted no lo puede ver». El resto del reporte sale igual.
   - Con el permiso, sigue la RLS de cajas y su aviso (CU-P26 = a). El total sigue pidiendo `cultivos.costos.ver`.
   - No cambia la rentabilidad: da cifras por ciclo, sin clientes ni documentos.

**Pruebas antes de unir**

*Deterioro, en el dominio y por API en los dos reportes:*

| Caso | Resultado |
|---|---|
| Tabaco con granizo: gastado Q100,000, pérdida Q40,000, presupuesto Q160,000, valor neto Q90,000 | Q30,000, con el pendiente en Q60,000 (el mismo que sin la pérdida) |
| La misma pérdida, anulada | Q70,000: vuelve a contar |
| Pérdida con fecha posterior a `hasta` | No se resta |
| Ciclo sin presupuesto con pérdida | Costo real − pérdida contra el valor neto, con su leyenda |
| Pérdida total, sin presupuesto pendiente y con la producción esperada sin bajar | 0, nunca negativo, y sale el aviso del punto 2 |
| Pérdida capturada como porcentaje | Usa el monto guardado |
| Formación trasladada a Activos fijos | Sin deterioro |
| Cuadre con CU-8 | Costo real − pérdidas del aviso = costo real − pérdidas del cierre a la misma fecha, **antes** de restar los subproductos (el aviso solo mira el principal) |

*Aviso:* sale con pérdida vigente; no sale sin pérdida, con la pérdida anulada ni con la configuración en `false`.

*Seguridad:*
- El límite se comparte entre dos reportes distintos.
- Quitar del ciclo una parcela con cosechas que el usuario no ve responde 422.
- Un usuario con `.exportar` y sin `.ver` recibe 403.
- Sin `cuentas-por-cobrar.ventas.ver`, la sección de ventas de control sale vacía con su nota; con él, trae sus filas.

**Configuración**

| Clave | Predeterminado | Niveles |
|---|---|---|
| `cultivos.reportes.avisar_produccion_tras_perdida` (nueva) | `true` | Cuenta y empresa |

Queda fijo lo que la norma no deja elegir (puntos 1 y 4: no contar dos veces un costo que ya salió del ciclo) y lo que es control de acceso o protección (puntos 5 a 8). Quién ve o exporta se elige con los permisos de cada rol.

**Por qué**
- Los dos especialistas coinciden en la fórmula, y es lo mismo que ya se decidió en CU-8 y en la cuarta revisión.
- Donde difieren (el aviso) se toma lo que sirve hoy en la finca sin guardar un dato nuevo: avisar, no bloquear.
- En seguridad se aplican decisiones que ya existían: CU-P20, CU-P26 y EM-2.
- No se escala al dueño: no hay gasto, nada irreversible, ni cambio de una decisión suya o del PLAN.

**Para unir CU-10:** los puntos 1, 2, 4, 5, 6, 7 y 8 con sus pruebas. No hace falta migración.

**Pendientes con dueño:** CU-10c muestra la nota, la leyenda nueva, la ayuda del campo y la sección sin permiso, y ofrece exportar solo a quien tiene los dos permisos. `seguridad` revisa en otro paso el límite por reporte de Planilla y si exportar debe pedir también ver en los reportes de los demás módulos.

*Nota del programador (2026-12-21):*
- **Deterioro.** La base sale de `infraestructura/persistencia/base-del-deterioro.sql.ts`. Con un traslado neto a Activos fijos no hay monto y una nota nombra los ciclos.
- **Pérdida total.** «Cultivos en proceso» solo lista ciclos con saldo, así que el ciclo perdido entero sale con 0 y el aviso solo en la hoja de costo.
- **Parcelas con cosechas (punto 6).** La llave ciclo–parcela obliga a que ambos sean de la misma localidad, así que una parcela oculta con su ciclo a la vista no se puede armar por la API (se prueba en unidad). El caso real de «no la ve» son las cosechas en bodegas que el usuario no ve: la revisión no las encuentra, la llave `cosechas_parcela_del_ciclo_fk` frena el borrado y ahora sale `parcela_con_cosechas` (422) con su propio mensaje.

### CU-10: hallazgos de la sexta revisión (2026-12-21)

#### Respuesta del representante del usuario (2026-12-21), CU-10: la diferencia del cierre en el margen de lo vendido

El dueño puede revisarla y cambiarla. Con estos dictámenes quedan cumplidas las confirmaciones que el diseño pide a los especialistas.

**Resumen de los dictámenes**
- **contador-guatemala (el hallazgo procede; la corrección es correcta con ajustes).**
  - Dejar el margen en el costo provisional después de conocer el real es contablemente incorrecto (NIIF para las Pymes 13.16 y 13.20). No cambia ningún impuesto, pero el reporte debe coincidir con la partida del cierre.
  - Al margen solo entra lo que toca a ventas. No se puede cargar todo `monto_a_resultados`: con costo promedio, Inventarios lo calcula con todas las salidas del artículo, también las de lotes de otros ciclos.
  - Cuenta en la fecha del ajuste, como cambio de una estimación (10.16), sin reescribir períodos anteriores.
  - Recomienda para CU-10 el reparto por cantidad, con leyenda y cuadre, y dejar la regla exacta por salida para CU-CT.
  - Los números de párrafo de la NIIF y los artículos del Decreto 10-2012 no se cotejaron con el texto oficial: no se muestran en pantalla.
- **agronomo-guatemala (correcto con ajustes).**
  - Vender antes de cerrar es lo normal (tabaco por partidas, papaya cada semana, maíz al destuzar), y varias cuentas llegan después de la venta. Con el costo provisional el dueño ve una ganancia que no tuvo y decide con ella el año siguiente.
  - Pide columna propia, la fecha del ajuste, que el ciclo salga aunque no tenga ventas en el período y la marca «Costo provisional» en los ciclos abiertos.
  - Propone separar lo vendido con las cantidades del propio lote. Los traslados entre bodegas no son salidas.
  - No se tocan «Costo acumulado», «Costo neto» ni «Costo por unidad cosechada»: ya parten del costo real.

**Decisiones**

1. **El ajuste del cierre entra al margen. Decidido; es regla fija e impide unir.**
   - **Margen realizado** = ingresos − costo de lo vendido (al costo de su salida) − **ajuste del cierre sobre lo vendido**. Un costo adicional suma al ajuste y baja el margen; una rebaja va en negativo y lo sube.
   - Precisa el punto 2 de la tercera revisión y de la confirmación («ingreso − costo de lo vendido»), sin cambiar su base de reparto.
   - No entra al margen lo que toca a consumos, salidas a producción o a otro módulo, retiros, mermas, faltantes ni ventas de otros lotes.

2. **Cómo se separa lo de ventas: reparto por cantidad. Decidido.**
   - Se calcula por cada entrada ajustada del cierre vigente, con los valores actuales de Inventarios y no con una copia del cierre:
     - **Costo promedio:** a resultados de la entrada × (ventas del lote, netas de devoluciones ÷ todas las salidas del artículo). Las dos cantidades se toman entre la entrada y el ajuste.
     - **PEPS:** igual, pero el numerador y el divisor son solo lo consumido de la capa de esa entrada (`consumos_de_capas`).
     - Si el método de costeo cambió entre la entrada y el ajuste, se usa el reparto por cantidad del artículo.
   - Los traslados entre bodegas no cuentan como salidas.
   - **Corte:** solo cuentan las salidas anteriores al ajuste en el orden del kardex (fecha, orden del día y secuencia), no solo por fecha. Las posteriores ya llevan el costo final.
   - Sin salidas en el divisor no hay ajuste sobre lo vendido: lo que haya a resultados (por ejemplo, el exceso de una rebaja) va a otras salidas.
   - El resto va en la columna informativa **«Ajuste del cierre en otras salidas»**, fuera del margen.
   - **Cuadre obligatorio** (con el alcance total de bodegas y de cajas): ajuste sobre lo vendido + ajuste en otras salidas = total a resultados de los ajustes del cierre vigente.
   - **Leyenda:** «El ajuste del cierre se reparte por cantidad entre lo vendido y las demás salidas».
   - **No se toma el divisor del agrónomo** (solo las salidas del lote). Da lo mismo cuando el artículo tiene un solo lote, pero con dos lotes en promedio cargaría de más: si salen 10 de A y 90 de B y van Q250 a resultados, le pondría a A Q250 en vez de Q25. Sí se cumple lo que pide: un lote sin ventas propias no carga margen.
   - **Regla exacta por salida:** queda en **CU-CT-b**. La decisión 4 de «CU-CT: respuesta del representante (2026-12-21)» ya pide que `inventarios.ajustar_costo_de_origen` devuelva el reparto por salida. Cuando exista, este reporte usa ese mismo cálculo, para que no haya dos cifras.

3. **Fecha. Decidido; es regla fija.**
   - El ajuste cuenta en la **fecha del ajuste del cierre**, no en la de cada venta.
   - Un ciclo con ajuste en el período sale aunque no tenga ventas en él: ingresos 0, su ajuste y su margen, con la nota «Incluye la diferencia del cierre sobre ventas de períodos anteriores».
   - Si el cierre es posterior a `hasta`, no se suma y la fila lleva la marca del punto 4.
   - Quien quiera las ventas y su ajuste en el mismo ejercicio puede cerrar con la fecha de la última cosecha, si el período está abierto (§3.6). No hace falta otra opción.

4. **Marca «Costo provisional». Decidido; entra en CU-10.**
   - La lleva, por ciclo y por parcela, todo ciclo con ventas o devoluciones en el período y sin cierre vigente con fecha hasta `hasta`. Es el mismo criterio de «Cultivos en proceso».
   - **Nota del reporte:** «Mientras el ciclo está abierto, el costo de lo vendido es provisional. Al cerrarlo, la diferencia con el costo real que toca a lo ya vendido sale en "Ajuste del cierre sobre lo vendido", en la fecha del ajuste. Lo que toca a consumos, retiros y otras salidas no entra en este margen».

5. **Devoluciones, anulaciones y reapertura. Decidido.**

   | Caso | Tratamiento |
   |---|---|
   | Devolución anterior al ajuste | Reduce la parte de ventas; esa porción pasa a «otras salidas» (el divisor no se rebaja) |
   | Devolución posterior al ajuste | Vuelve al costo de su salida (CV-7); el ajuste no se revierte, igual que en Inventarios |
   | Venta anulada | Deja de contar; se usa lo recalculado por Inventarios |
   | Ciclo reabierto | El ajuste anulado deja de contar en todos los períodos y la fila vuelve a «Costo provisional» |
   | Ciclo cerrado otra vez | Solo cuenta el cierre vigente |

6. **Presentación. Decidido.**
   - **Por ciclo:** Ingresos | Costo de lo vendido | **Ajuste del cierre sobre lo vendido** | **Margen realizado**. Aparte, «Ajuste del cierre en otras salidas» y «Deterioro del ciclo». El ajuste también se suma en el total.
   - **Por parcela:** «Ajuste del cierre sobre lo vendido» con los **mismos pesos** que el ingreso.
     - Ingreso, costo y ajuste se reparten con el resto mayor en centavos, y el margen sale por resta. Así la suma por parcela es el margen del ciclo al centavo.
     - Una parcela con cosecha y sin ventas en el período también muestra su ajuste. Las de «Sin cosecha» y «Pérdida total» no lo llevan.
     - Se corrige la fórmula de la nota por parcela para incluir la columna nueva.
     - No cambian costo acumulado, pérdida registrada, costo neto ni costo por unidad cosechada.
   - **Deterioro**, nota fija: «El margen no incluye el deterioro del ciclo; si la cosecha ya se vendió, parte de él corresponde a lo vendido». Separarlo sigue asignado a CU-CT.

7. **Alcances y permisos. Decidido; aplica lo que ya estaba.**
   - Costos, ajustes y margen, solo con `cultivos.costos.ver`.
   - **Bodegas:** sin el alcance total de `inventarios.bodegas`, el divisor sería parcial. Los dos ajustes y el margen de los ciclos con ajuste de cierre salen **vacíos**, por ciclo y por parcela, y también el total de esas columnas. Leyenda: «No se calcula: usted no ve todas las bodegas donde se recibió la cosecha». Que el ciclo tiene ajuste se sabe por `cultivos.cierres_de_ciclo`, no por los documentos que el usuario no ve.
   - **Cajas (CU-P26 = a):** la parte de una venta que el usuario no ve no se suma en ninguna columna, tampoco en «otras salidas». Sale el aviso de siempre.
   - No se agrega ninguna función `security definer`.

**Pruebas antes de unir** (el hallazgo medio queda decidido: son obligatorias)

| Caso | Resultado esperado |
|---|---|
| Costo provisional 1,000; todo vendido en 2,000; costo real 1,500 (dentro del valor neto) | Ajuste +500, margen 500 |
| Igual, con costo real 800 | Ajuste −200, margen 1,200 |
| Se vende el 40 % en 800; diferencia +500 | Ajuste 200; 300 en existencia; margen 200 |
| Maíz: de 100 qq, 60 vendidos, 20 al ganado y 20 en bodega; diferencia +500 | 300 al margen, 100 a otras salidas, 100 en existencia |
| Dos lotes de 100 del mismo artículo, en promedio (salen 10 de A y 90 de B; ajuste de A +500) | 25 al margen de A, 225 a otras salidas |
| Dos ciclos del mismo artículo, uno sin ventas propias | El lote sin ventas no carga margen y no hay división entre cero |
| El mismo reparto con PEPS | Solo cuenta lo consumido de la capa ajustada |
| Traslado entre bodegas antes del cierre | No cambia la parte de ventas |
| Tabaco vendido en un año y cerrado en enero | El año de la venta queda provisional; enero sale con ingresos 0 y el ajuste; el período que cubre ambos da el margen real |
| Venta con la misma fecha del cierre y venta posterior | El ajuste no se duplica |
| Devolución parcial antes del cierre, y otra después | Según el punto 5 |
| Venta anulada después del cierre | Deja de contar |
| Reabrir, y volver a cerrar | Vuelve a la cifra provisional con su marca; luego cuenta solo el cierre vigente |
| Milpa con dos productos | Cada lote lleva su propio ajuste |
| Por parcela después del cierre | La suma es igual al margen del ciclo, al centavo |
| Costo sobre el valor neto realizable | El exceso sale en deterioro, no en el ajuste, con su nota |
| Cuadre del punto 2 | Las dos columnas suman lo que fue a resultados |
| Usuario sin alcance total de bodegas | Ajustes y margen vacíos con su leyenda en los ciclos con ajuste |
| Usuario que no ve una caja | Esa venta no suma en ninguna columna y sale el aviso |

**Configuración:** nada nuevo. La correlación de ingresos y costos, la fecha y el reparto son exactitud de la cifra: apagarlos daría un margen falso. Vale igual para todo cultivo y todo régimen de IVA o ISR. Siguen configurables, como ya estaban, el método de costeo de Inventarios, `cultivos.cosecha.costo_provisional` y la fecha del cierre.

**Por qué**
- Los dos especialistas coinciden en incluir el ajuste, en la columna propia y en la fecha. Donde difieren (el divisor), se sigue al contador, porque es un asunto contable y su regla es la correcta con varios lotes.
- Contar en la fecha del ajuste respeta el criterio del dueño: no cambiar reportes ya cerrados.
- La aproximación deja terminar CU-10 sin adelantar el contrato por salida, que ya tiene su paso.
- No se escala al dueño: no hay gasto, nada irreversible, ni cambio de una decisión suya o del PLAN.

**Para unir CU-10:** los puntos 1 a 7 con sus pruebas. No se espera migración, porque los datos ya están en Inventarios (`movimientos`, `repartos_de_costo`, `consumos_de_capas`) y en `cultivos.cierres_de_ciclo`. Si al programar hiciera falta una, se consulta antes a `arquitecto-de-datos`.

**Pendientes con dueño**
- **CU-10c:** muestra las dos columnas de ajuste, la marca «Costo provisional», las notas y las leyendas. Agrega a la ayuda: «Para ver el resultado completo de un ciclo, elija un período que incluya sus ventas y su cierre».
- **CU-CT-b:** reparto exacto por salida, que este reporte pasa a usar, y separar el deterioro de lo ya vendido.

*Nota del programador (2026-12-21):*
- El reparto está en `infraestructura/persistencia/ajuste-del-cierre.sql.ts` y la rentabilidad por parcela pasó a `rentabilidad-por-parcela.sql.ts`. Sin migraciones.
- La columna «Observación» del reporte por ciclo lleva la marca «Costo provisional» y la nota de períodos anteriores. La nota sale cuando hay ajuste sobre lo vendido y ventas del lote anteriores a `desde`, tenga o no ventas en el período.
- La marca «Costo provisional» por parcela no se pone en las filas «Sin cosecha» ni «Pérdida total», que no tienen costo de lo vendido.

### CU-10: hallazgos de la séptima revisión (2026-12-21)

#### Respuesta del representante del usuario (2026-12-21), CU-10: «Deterioro posible» en ciclos cerrados y número de la migración

El dueño puede revisarla y cambiarla. Con estos dictámenes quedan cumplidas las confirmaciones que el diseño pide a los especialistas.

**Resumen de los dictámenes**
- **contador-guatemala (el cálculo actual es incorrecto para ciclos cerrados; queda correcto con la regla del punto 1).**
  - Al cerrar termina la estimación: no queda nada por gastar, el costo ya salió del ciclo y el exceso quedó medido en `deterioro_del_ciclo`.
  - No basta con dejar el pendiente en 0: se seguiría comparando con la producción esperada y el precio actual del catálogo, y habría dos cifras distintas para el mismo ciclo.
  - Después del cierre, una baja de precio es deterioro del inventario, no del ciclo. No hay efecto en ISR ni en IVA.
  - No cotejó los números de párrafo de la NIIF ni del Decreto 10-2012 con el texto oficial: no se muestran en pantalla.
  - Sugiere una columna «Deterioro del cierre», sin frenar la unión.
- **agronomo-guatemala (correcto con ajustes).**
  - Coincide en dejarlo vacío con nota. Gastar menos de lo presupuestado es corriente, y la hoja de costo se usa sobre todo con el ciclo terminado, para decidir la siembra siguiente.
  - Un 0 se leería como «no hubo deterioro».
  - Límite aceptado: un ciclo cosechado y sin cerrar puede dar un aviso alto. No se adivina que terminó, porque todavía llegan flete, desgrane, curado o planilla.
- **Migración repetida:** no es materia de ninguno de los dos.

**Decisiones**

1. **Ciclo cerrado a `hasta`: «Deterioro posible» sin monto y con nota. Decidido; es regla fija e impide unir.**
   - Si `fecha_de_cierre <= hasta`, la celda sale **vacía, no `0.00`**.
   - Si `hasta` es anterior al cierre, se calcula como ciclo abierto, con la fórmula vigente. Un ciclo reabierto vuelve a calcularse. Es el criterio «sin cierre vigente hasta `hasta`» de «Costo provisional».
   - Vale igual en la hoja de costo y en «Cultivos en proceso», que comparten la base.
   - **Orden de los casos:** primero trasladado a Activos fijos (con su nota actual), luego cerrado, luego sin valor neto. Cada ciclo sin monto sale en una sola de esas notas.
   - Un ciclo cerrado no sale en «Sin presupuesto: solo lo gastado», «Sin precio…» ni «Hay pérdidas registradas…».
   - **Nota:** «Ya cerrados: su deterioro es el que midió el cierre, no una estimación. Véalo en la pestaña «Cierre» del ciclo: {ciclos}». No remite a «Rentabilidad», porque un ciclo con pérdida total y sin cosecha no aparece ahí.
   - No cambian presupuesto, costo real, diferencia, costo por superficie, costo por unidad ni lo que guardó el cierre. Para ciclos abiertos, la fórmula queda igual.
   - Precisa §3.6 y la decisión 4 de la quinta revisión. El caso «Pérdida total… 0 y sale el aviso» de esa revisión vale para el ciclo **sin cerrar**.

2. **Columna «Deterioro del cierre» en la hoja de costo. Decidido: sí, en CU-CT-b; no frena CU-10.**
   - Sale de `deterioro_del_ciclo`, neto de sus reversas y con fecha hasta `hasta`, en positivo. Un ciclo cerrado sin deterioro muestra `0.00`; uno sin cierre a esa fecha, vacío.
   - Va aparte de «Deterioro posible»: uno es estimado y el otro, medido.
   - Solo con `cultivos.costos.ver`. CU-CT-b incluye el servidor y la columna en pantalla, y ajusta la nota del punto 1 para que remita a ella.
   - Va en ese paso porque ahí ya se trabaja el deterioro (separar lo que toca a lo vendido). Mientras tanto, el dato se ve en la pestaña «Cierre» del ciclo (CU-8c).

3. **Migración repetida. Decidido; es técnico e impide unir.**
   - Se une `main` en la rama de CU-10. La `0054_cu8c_porcentaje_del_cierre` no se toca, porque ya está en `main`.
   - La de CU-10 pasa a `0055_cu10_parcela_de_la_cosecha`, con `idx` 55 y `when` mayor que 1797950200000. Si otro paso ya tomó ese número en `main`, usa el siguiente libre.
   - El snapshot se regenera encadenado al de CU-8c y debe incluir `ajustes_de_renta_al_cerrar.porcentaje`. Generar otra migración después no debe proponer cambios.
   - Al resolver `cosecha.dto.ts`, `consultas-de-cosechas.drizzle.ts` y este documento se conserva lo de los dos lados. Se corrige aquí el número de la migración de CU-10.

**Pruebas antes de unir**

| Caso | Resultado |
|---|---|
| Presupuesto Q100,000, real Q80,000, valor neto Q90,000, cerrado a `hasta` | Vacío, con la nota de cerrados |
| El mismo ciclo, con `hasta` un día antes del cierre y los Q80,000 ya gastados | Q10,000, sin la nota |
| `hasta` igual a la fecha del cierre | Vacío, con la nota |
| Cerrado y luego reabierto | Vuelve el monto |
| Cerrado con cosecha menor a la esperada y deterioro real | Vacío; `deterioro_del_ciclo` no cambia |
| Cerrado sin presupuesto, sin precio o con pérdidas | Solo la nota de cerrados |
| Formación trasladada y cerrada | Solo la nota de Activos fijos |
| Formación cerrada por pérdida total, sin traslado | Vacío, solo con la nota de cerrados |
| Migraciones desde una base vacía y desde una con la `0054` de CU-8c | Se aplican en orden, y quedan `porcentaje` y la parcela de la cosecha |

Las del deterioro van en el dominio o la aplicación; la primera y la segunda, además, por API.

**Configuración:** nada nuevo. El punto 1 queda fijo porque es exactitud de la cifra: otra opción mostraría un deterioro que no existe u ocultaría uno medido. Vale para todo cultivo y todo régimen de IVA o ISR. Siguen configurables, como ya estaban:

| Clave | Predeterminado |
|---|---|
| `cultivos.reportes.avisar_produccion_tras_perdida` | `true` |
| `cultivos.ciclos.dias_para_cerrar` | 60 días |

La cuenta y el tratamiento fiscal del deterioro siguen en CU-CT.

**Por qué**
- Los dos especialistas coinciden, y es la misma razón por la que ya se quitó el monto del ciclo trasladado.
- El aviso no debe contradecir un cierre ya hecho ni cambiar después porque cambió un precio del catálogo.
- No se escala al dueño: no hay gasto, nada irreversible, riesgo legal, ni cambio de una decisión suya o del PLAN.

**Para unir CU-10:** los puntos 1 y 3 con sus pruebas.

**Pendientes con dueño**
- **CU-10c:** muestra la celda vacía y la nota de cerrados. Agrega a la ayuda de «Deterioro posible»: «Si ya no va a gastar más, cierre el ciclo o corrija el presupuesto».
- **CU-CT-b:** la columna «Deterioro del cierre» (punto 2); se anota en la tabla de pasos de §16.

*Nota del programador (2026-12-21):*
- El dominio recibe `cerrado` (`deterioro-posible.ts`), que sale de `sin_cerrar` de la consulta; sin cambios de SQL.
- Las pruebas de API están en `cultivos-reportes-deterioro-cerrados.api.prueba.ts`; las de las notas, en `deterioro-del-reporte.prueba.ts`.
- La `0055` se probó sobre una base migrada con `main` (con la `0054` de CU-8c) y sobre bases vacías (las de las pruebas). Su `when` es 1797950300000.

### CU-10: hallazgos de la octava revisión (2026-12-22)

#### Respuesta del representante del usuario (2026-12-22), CU-10: traslados en el balance de producción, marcas, filas y totales

El dueño puede revisarla y cambiarla. Con estos dictámenes quedan cumplidas las confirmaciones que el diseño pide a los especialistas.

**Resumen de los dictámenes**
- **contador-guatemala (correcto con ajustes; el hallazgo medio procede e impide unir).**
  - Un traslado no es venta, consumo ni baja: lo que viaja entre bodegas sigue siendo de la empresa (`diseno-inventarios.md` §5.19 y §6.7).
  - Pide una columna propia, que no dependa del valor actual de `con_transito`, y cifras vacías sin el alcance total de bodegas.
  - Encontró que «Deterioro del ciclo» acumula todos los años mientras el margen es del período: el mismo deterioro reaparece cada año.
  - Encontró que «Costo repartido por superficie» se redondea parcela por parcela y su total puede no cuadrar.
  - Pide quitar los números de párrafo de la NIIF que quedaron en las notas. No los cotejó con el texto oficial.
  - No hay efecto en IVA ni en ISR.
- **agronomo-guatemala (correcto con ajustes).**
  - Pasar producto de la galera al acopio es de todos los días, y el camión puede recibirse días después. Un faltante falso hace que se culpe a alguien sin razón.
  - Pide columna propia porque el encargado compara «Existencia» con lo que cuenta en la bodega.
  - La nota «producto que desapareció» también está mal: lo robado sigue en la existencia del sistema hasta que se hace un conteo.
  - «Sin cosecha» se lee como «esa parcela no dio nada», y no es lo que se sabe cuando la cosecha se anotó sin parcela.
  - Señala que ninguna pantalla pide la parcela al cosechar.

**Decisiones**

1. **Balance de producción y traslados. Decidido; es regla fija e impide unir.**
   - Columna nueva **«En tránsito interno»**, entre «Existencia» y «Diferencia». Es el nombre que ya usa Inventarios. No se usa «mercadería en tránsito», que allí es lo comprado y aún no recibido.
   - **Diferencia** = cosechado − vendido − consumido − salida a producción − otras salidas − existencia − en tránsito interno.
   - **Qué está en tránsito a `hasta`:** la salida de traslado vigente con fecha hasta `hasta`, sin entrada de traslado vigente ligada a ella (`documento_relacionado_id`) con fecha hasta `hasta`. No se usa `estado_de_traslado`, que dice cómo está hoy.
   - No depende del valor actual de `inventarios.traslados.con_transito`: si la empresa lo apaga con un envío pendiente, ese producto sigue en camino.
   - **Existencia:** suma solo los movimientos de las bodegas que el usuario ve (`movimientos.bodega_id` entre las bodegas visibles). Hoy la salida de traslado también se ve por la bodega de destino y le restaría a quien solo ve esa.
   - **Sin el alcance total de `inventarios.bodegas`:** «En tránsito interno» y «Diferencia» salen **vacías, no en 0**. Las demás cantidades salen con el aviso de siempre. Es la regla de la tercera revisión.
   - **Recepción incompleta:** sin cambio (§6.7 de Inventarios). Se recibe completa y lo que faltó va a un ajuste, que sale en «Otras salidas».

2. **Notas del balance. Decidido.**
   - Sustituyen las dos notas actuales de la fórmula y de los traslados:
     - «Diferencia = cosechado − vendido − consumido − salida a producción − otras salidas − existencia − en tránsito interno, al final del período (el reporte no usa «desde»). Una diferencia distinta de cero quiere decir que Cultivos e Inventarios no cuadran: revise los movimientos del lote.»
     - «El producto que falta en la bodega no se ve aquí hasta que se hace un conteo; entonces sale en «Otras salidas».»
     - «Lo enviado a otra bodega y no recibido a la fecha sale en «En tránsito interno»: sigue siendo de la empresa y no es pérdida. Si lleva muchos días, revise los traslados por recibir.»
   - Leyenda propia sin el alcance total: «No se calcula: usted no ve todas las bodegas por donde pasó la cosecha. Lo trasladado a una bodega que usted no ve no aparece en «Existencia».»
   - Se corrige §22.7: la fórmula lleva «− en tránsito interno», y donde dice «es producto que desapareció» se lee «quiere decir que Cultivos e Inventarios no cuadran; lo que falta en la bodega sale en «Otras salidas» al contar».

3. **«Existencia al precio de referencia» de la rentabilidad. Decidido.**
   - Con el alcance total de bodegas incluye lo que está en tránsito. Su valor no cambia antes, durante ni después de un traslado.
   - Sin él, muestra solo las bodegas visibles y agrega: «No incluye lo que viaja entre bodegas».
   - La nota pasa a decir «es lo que sigue en bodega o en camino entre bodegas por el precio de referencia, que no lleva IVA».

4. **Marca «Cosecha sin parcela». Decidido.** Precisa los puntos 2 de la tercera revisión y 3 de la cuarta.

   | Parcela sin cosecha propia del principal hasta `hasta` | Marca | Ingreso, costo de lo vendido, ajuste y margen |
   |---|---|---|
   | Perdida por completo y sin parte de lo vendido | «Pérdida total» (tiene prioridad) | Vacíos, como hoy |
   | El ciclo tiene cosecha del principal sin parcela | **«Cosecha sin parcela»** | `0.00` si no hubo ventas que repartir; si las hubo, su parte por superficie, como hoy |
   | Los demás casos sin parte de lo vendido | «Sin cosecha» | Vacíos, como hoy |

   - Vale también cuando otras parcelas del ciclo sí tienen su cosecha anotada. Usa la misma base que la fila «Sin parcela», para que las dos digan lo mismo.
   - La marca puede acompañar a «Ingreso repartido por superficie» y a «Costo provisional».
   - El costo por unidad cosechada de esa parcela sigue vacío. No cambian los pesos del reparto ni las cifras vacías por alcance.
   - Nota: «"Cosecha sin parcela": el ciclo tiene cosecha anotada sin decir de qué parcela salió».

5. **Qué ciclos salen en la rentabilidad. Decidido.** Un ciclo con lotes sale si cumple **al menos una** condición (se unen las de los dos especialistas):
   - está sin cerrar a `hasta`;
   - se cerró dentro del período;
   - tuvo ventas o devoluciones en el período, aunque sumen cero;
   - tuvo ajuste del cierre en el período, sobre lo vendido o en otras salidas, aunque la cifra salga vacía por alcance;
   - tuvo deterioro en el período;
   - tuvo cosecha en el período;
   - tiene existencia o tránsito a `hasta`, medidos en cantidad y no en valor, para no esconder un producto sin precio.
   - El cierre y el ajuste se conocen por `cultivos.cierres_de_ciclo`, no por documentos que el usuario quizá no ve.
   - La sección por parcela usa **los mismos ciclos**, con una sola parte común de la consulta.
   - Nota: «No salen los ciclos cerrados antes del período que no tuvieron movimiento en él ni tienen existencia».

6. **Deterioro en la rentabilidad: solo el del período. Decidido.**
   - Suma los renglones `deterioro_del_ciclo` con fecha entre `desde` y `hasta`, netos de sus reversas.
   - Título: **«Deterioro reconocido en el período»**. Sustituye a «Deterioro del ciclo» del punto 6 de la sexta revisión.
   - Sigue fuera del margen y sigue la nota: «El margen no incluye el deterioro; si la cosecha ya se vendió, parte de él corresponde a lo vendido».
   - El acumulado queda para la columna «Deterioro del cierre» de la hoja de costo (CU-CT-b).

7. **Ciclo trasladado a Activos fijos con pérdidas. Decidido.**
   - Sale solo en «Ya trasladados a Activos fijos». «Hay pérdidas registradas…» queda para ciclos sin cerrar y sin traslado neto. Aplica el orden ya decidido en la séptima revisión.
   - Si el traslado se revierte, el aviso vuelve.

8. **Totales de las secciones de dinero. Decidido; entran en CU-10, en la respuesta de la API y en el Excel.**

   | Sección | Se totaliza | No se totaliza |
   |---|---|---|
   | Rentabilidad por parcela | Ingresos, costo de lo vendido, ajuste, margen, costo directo, repartido, acumulado, pérdida registrada y costo neto | Superficie (una parcela puede estar en varios ciclos), cosechado (mezcla unidades) y costo por unidad |
   | Otras salidas de estos insumos | Costo, solo con `cultivos.costos.ver` | Cantidad |
   | Líneas del período sin asignar | «Por asignar», con su signo | — |

   - El total por parcela de ingresos, costo de lo vendido, ajuste y margen es igual al del cuerpo, al centavo.
   - Una columna con celdas vacías **por alcance** no lleva total, igual que en el cuerpo. Las vacías de «Sin cosecha» y «Pérdida total» no quitan el total.
   - En las líneas sin asignar, si falta el Libro de compras o Bancos, el rótulo es «Total de lo que usted ve». Vale también en «Cultivos en proceso», que usa la misma sección.
   - Una sección sin filas no lleva total.
   - **«Costo repartido por superficie»** se reparte en centavos con el resto mayor. El costo acumulado y el costo neto salen por suma y resta de lo ya redondeado. El costo por unidad se calcula sobre ese costo neto.
   - **Subtotal por ciclo:** pasa a **CU-10c**, con su parte de servidor y de Excel, solo para ciclos con más de una parcela. El cuerpo ya da la cifra de cada ciclo; aquí basta que la prueba compruebe el cuadre ciclo por ciclo.

9. **Sin números de norma ni de ley en pantalla. Decidido; cumple lo de la sexta y la séptima revisión.**
   - Se quitan los números y se deja la explicación en **todas** las notas de los reportes de Cultivos, en pantalla y en Excel:
     - `reporte-de-rentabilidad.ts`: 13.20, 13.10 y 13.13 (a);
     - `reportes-de-lotes.ts`: 13.10, en «recibido tras el cierre»;
     - `reportes-de-campo.ts`: 21.4 y 21.15, en «jornales sin IGSS»;
     - `reportes-de-costos.ts`: LAT art. 42 num. 3, en «Cultivos en proceso».
   - Pueden quedar en el diseño y en los comentarios del código.

10. **Correcciones menores. Decidido.**
    - En este documento, la nota del programador de la primera revisión dice `0055` en vez de `0054` para `cosechas.parcela_id`, y «CU-10 hecho» dice que el paso trae esa migración.
    - Se parten las líneas largas del TSDoc de `rutasDeReportes` y del SQL de `rentabilidad-por-parcela.sql.ts`.
    - **Para el coordinador:** la rama de CU-CT (`wf_215d1554-e1b-63`) también trae una `0055` de Cultivos. La segunda que se una toma el siguiente número libre, con `when` mayor y el snapshot encadenado, y se corrige el número aquí (punto 3 de la séptima revisión).

11. **Parcela al registrar la cosecha. Decidido; va en un paso nuevo, CU-7h, y no frena CU-10.**
    - El servidor ya acepta `parcelaId`. Falta la pantalla.
    - **Ciclo con una sola parcela:** se llena sola y queda a la vista, sin preguntar.
    - **Ciclo con varias:** selector con la opción «No sé / varias parcelas», porque en el corte de tabaco o en la tapizca se revuelve lo de varias parcelas en un viaje.
    - **Configurable por empresa:** `cultivos.cosechas.pedir_parcela` = `opcional` (predeterminado) | `obligatoria` | `no_pedir`. Con `obligatoria` no se ofrece «No sé» y el servidor rechaza la cosecha sin parcela.
    - No se deduce ni se rellena la parcela de cosechas ya anotadas: no se cambian registros hechos.
    - Al hacerlo, `agronomo-guatemala` y `contador-guatemala` revisan si la renta en especie por contrato debe usar la parcela anotada en vez del reparto por área.

**Pruebas antes de unir**

Balance (cosechado 50, traslado de 20, usuario con alcance total salvo donde se indica):

| Caso | Existencia | En tránsito interno | Diferencia |
|---|---|---|---|
| Recibido hasta `hasta` | 50 | 0 | 0 |
| Sin recibir | 30 | 20 | 0 |
| Recibido después de `hasta` | 30 | 20 | 0 |
| Sin recibir y `con_transito` ya apagado | 30 | 20 | 0 |
| Recibido y luego se venden 5 en el destino | 45 | 0 | 0 |
| Recibido, con ajuste por faltante de 2 (otras salidas 2) | 48 | 0 | 0 |
| Traslado en tránsito anulado | 50 | 0 | 0 |
| Usuario que solo ve la bodega de origen, ya recibido | 30 | vacío | vacío, con su leyenda |

Las demás:

| Caso | Resultado |
|---|---|
| Existencia al precio de referencia antes, durante y después del traslado | El mismo valor |
| Dos parcelas con cosecha sin parcela y sin ventas | «Cosecha sin parcela», cifras en `0.00`, costo por unidad vacío |
| Una parcela con cosecha propia y otra sin ella, más cosecha sin parcela | Solo la segunda lleva la marca |
| Pérdida total más cosecha sin parcela, sin ventas | «Pérdida total» |
| Ciclo cerrado el año anterior, sin movimiento ni existencia | No sale, ni en el cuerpo ni por parcela |
| Ese mismo ciclo con existencia, también si su producto no tiene precio | Sale |
| Ventas y devoluciones del período que suman cero | Sale |
| Deterioro de un cierre del año anterior | No suma en este período; sí en el que incluye el cierre |
| Cerrado con deterioro y luego reabierto | Deterioro `0.00` |
| Formación trasladada, sin cerrar, con pérdidas y valor neto | Solo la nota de Activos fijos |
| Tres parcelas iguales con Q100.00 repartidos | Las partes suman Q100.00 |
| Dos ciclos con varias parcelas | El total por parcela es el del cuerpo, y cuadra ciclo por ciclo |
| Usuario sin alcance total, con ajuste de cierre | Ajuste y margen por parcela sin total |
| Líneas sin asignar sin ver Bancos | Rótulo «Total de lo que usted ve» |
| Excel de las tres secciones | Llevan su fila de total |

**Configuración**
- **CU-10: nada nuevo.** Los puntos 1 a 9 quedan fijos porque son exactitud y presentación de la cifra: apagarlos daría faltantes, márgenes o deterioros falsos en cualquier cultivo y en cualquier régimen de IVA o ISR.

| Clave que ya existe | Predeterminado |
|---|---|
| `inventarios.traslados.con_transito` (cómo se traslada, no cómo se calcula el reporte) | `false` |
| `cultivos.reportes.avisar_produccion_tras_perdida` | `true` |
| `parcelas.unidades.unidad_para_mostrar` | `manzana` |

- **CU-7h:** clave nueva `cultivos.cosechas.pedir_parcela`, por empresa, con `opcional` como predeterminado.

**Por qué**
- Los dos especialistas coinciden en los puntos de fondo. Donde uno pedía más, se tomó lo que no esconde datos: la unión de las condiciones del punto 5.
- El nombre de la columna sigue al contador, porque es el que ya usa Inventarios. La marca corta sigue al agrónomo, porque se lee mejor en el celular.
- Aplica decisiones anteriores: la cifra que mezcla alcances no se calcula (tercera revisión), cada ciclo sin monto sale en una sola nota (séptima) y no se muestran números de norma sin cotejar (sexta y séptima).
- La parcela opcional sigue el criterio del dueño: rápido en el campo, sin bloqueos cuando el riesgo es bajo, y con una opción por empresa cuando existen las dos prácticas.
- No se escala al dueño: no hay gasto, nada irreversible, riesgo legal, ni cambio de una decisión suya o del PLAN.

**Para unir CU-10:** los puntos 1 a 10 con sus pruebas. No se espera migración nueva.

**Pendientes con dueño** (se anotan en la tabla de pasos de §16)
- **CU-10c:** columna «En tránsito interno» con sus notas y leyenda, marca «Cosecha sin parcela», título nuevo del deterioro, fila de total de las secciones y su rótulo, y subtotal por ciclo en la sección por parcela (servidor, pantalla y Excel).
- **CU-7h (paso nuevo):** la parcela al registrar la cosecha (punto 11); servidor (la clave y su validación) y cliente. Depende de CU-10 y CU-8c.
- **CU-CT-b:** sin cambio; la columna «Deterioro del cierre» de la hoja de costo da el acumulado.
- **Inventarios (fuera de CU-10):** revisar `lecturas-de-existencias-valuadas.drizzle.ts`, con `contador-guatemala`. Por lectura del código, depende del valor actual de `con_transito` y busca la entrada con la seguridad del usuario: a quien solo ve el origen le mostraría como en tránsito lo ya recibido. No se copia esa consulta tal cual.

*Nota del programador (2026-12-22):*
- **Balance y existencia.** `lotes-del-ciclo.sql.ts` marca cada movimiento (`bodega_visible`, `sin_recibir`) y resume por lote en `existencia_p`; lo usan el balance, la rentabilidad y el filtro de ciclos.
- **Ciclos que salen.** `ciclos-de-rentabilidad.sql.ts` es la parte común de las dos secciones. El cierre se sabe por `cultivos.ciclos.fecha_de_cierre`, no solo por `cierres_de_ciclo`: una formación cerrada al iniciar producción no deja fila en esa tabla y saldría siempre como abierta. El ajuste sí se sabe por `cierres_de_ciclo`.
- **Totales de sección.** Cada sección de la API trae `totales` (o `null`) y, si aplica, `rotuloDeTotales`. El Excel pone la fila de total.
- **Norma en pantalla.** Además de los de la NIIF y la LAT, se quitó el número del acuerdo del IGSS («AG 9-2023») de «Jornales sin IGSS».
- **Sin migraciones.** El subtotal por ciclo queda en CU-10c.

## CU-7g hecho (2026-12-21)

**Qué ya había hecho CU-8c** (rama `worktree-wf_215d1554-e1b-54`, que CU-7g trae con un merge): puntos (1) grupo «Cerrados (solo subproductos)» con «se puede anotar hasta el {fecha}» y productos solo de subproducto; (2) cuenta de otros ingresos (solo resultados, detalle, activas y acreedoras) y editor de `subproducto_tras_cierre` que no deja elegir `otros_ingresos` sin cuenta, con la advertencia del 31 de diciembre; (3) aviso sin bloquear cuando `subproducto_aparte = rechazar` y `subproducto_tras_cierre` es otro valor.

**Hecho en CU-7g:**
- Punto (5): cuando el servidor rechaza con `subproducto_fuera_de_ventana`, `subproducto_importante_tras_cierre`, `cosecha_anterior_al_cierre` o `cuenta_de_otros_ingresos_invalida`, el texto del servidor queda fijo en la pantalla (`errores.general`, `role="alert"`) además del aviso emergente, que desaparece solo; así el encargado alcanza a leer la fecha límite, el umbral y el camino (Ventas o reabrir el ciclo). Lógica pura en `composables/cosechas/errores-de-subproducto.ts` (con prueba). El texto no se reescribe en el cliente.
- Descripciones de `cultivos.cosechas.umbral_subproducto_importante` (valor neto, costos de venta de cada renglón, rechazo con `sin_valor` y `costo_cero`, no interviene con `otros_ingresos`) y de `subproducto_tras_cierre` (la pantalla impide `otros_ingresos` sin cuenta; si se guarda por otra vía la cosecha se rechaza con `cuenta_de_otros_ingresos_invalida`; con el ciclo cerrado rige solo esta clave).

**Punto (4), campo de precio en Registrar cosecha: no se programa (decisión).** Es opcional en el diseño y hoy no tendría efecto: la restricción `productos_de_cultivo_precio_valido` obliga a que todo coproducto y subproducto tenga precio de referencia; solo el principal puede no tenerlo y el principal no entra al umbral. Además la lista de productos para cosechar no trae precios, y la API de cosechas no recibe un precio ni lo guardaría en el catálogo (exigiría `cultivos.productos.editar` y un cambio de servidor). Si algún día se permite un subproducto sin precio, se retoma como paso con servidor.

**Pendientes:** ninguno de cliente. Siguen con dueño los de CU-8c: ayuda sobre el paso de `otros_ingresos` a rebaja del costo al anular y volver a anotar (aviso `cosechas_tras_cierre_fuera_del_costo`) y la carga inicial.

### CU-CT: tercera revisión (2026-12-21)

#### Respuesta del representante del usuario (2026-12-21), hallazgos de la tercera revisión de CU-CT
El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya. La regla A/B/C no cambia: se completa la decisión 2 de «CU-CT: segunda revisión» y se corrige un dato de respuestas anteriores del representante (decisión 3).
**Resumen del dictamen**
*contador-guatemala:* correcto con ajustes. Los tres hallazgos son válidos; el 2 y el 3 son el mismo defecto.
- **Replaneo:** ninguna partida automática puede quedar antes del inicio de la contabilidad, porque la apertura ya fijó los saldos a esa fecha. Con el año equivocado, el Haber va al gasto cuando debía ir a `otros_ingresos`, o al revés.
- **Ajuste que la revisión no traía:** si la corrección de Bancos lleva el origen a una fecha anterior al inicio y no le toca partida nueva, `planDesdeElInicio` la convierte en cancelación y no se replanea. El gasto del origen se reversa, la asignación lo sigue abonando y queda un gasto negativo.
- **Roles:** todo rol que una regla usa sin alternativa debe verse en la pantalla de enlaces cuando su módulo está activo. `otros_ingresos` tiene el mismo defecto en Libro de compras (`libro-de-compras-lineas.ts`) y en Activos fijos (`activos-fijos-costos.ts`).
- **Confirma** lo que el diseño le pedía: origen `sin_partida` a `apertura_por_regularizar`, y fecha = inicio para lo anterior al inicio registrado tarde.
- **Sigue pendiente** el cotejo de los artículos 21, 23 y 35 del Decreto 10-2012 con el texto oficial.
**Decisiones**
1. **El replaneo usa la fecha ajustada al inicio.** Se corrige antes de unir.
   - `ReplaneadorDeAsignaciones` pasa el plan por `planDesdeElInicio(plan, contexto, evento)` antes de `resolutor.completar` y de `generador.generar`, igual que `ProcesadorDeEvento.aplicar`.
   - **Si da una partida:** se reversa la anterior y se contabiliza la nueva. Las dos llevan la fecha ajustada, o el primer día abierto si ese mes está cerrado. El ejercicio se compara con la fecha en que de verdad queda la partida.
   - **Si da `null`:** se reversa la partida vigente, no se genera otra y el hecho de la asignación pasa a `anterior_al_inicio`, en la misma transacción. No puede quedar `contabilizado` sin partida vigente.
   - **Corrección que se vuelve cancelación:** si el plan original del origen era `correccion` y `planDesdeElInicio` lo dejó en `cancelacion`, también se replanean sus asignaciones. El origen ya no tiene partida, así que es el caso B: todo a `apertura_por_regularizar`. Se distingue por el plan original; una anulación simple del origen no entra aquí (ver Pendientes).
   - **Pruebas:**
     1. asignación con fecha anterior al inicio, registrada tarde y replaneada: reversa y partida nueva con fecha = inicio, y ninguna partida antes del inicio;
     2. lo mismo con el mes de inicio cerrado: las dos van al primer día abierto;
     3. resultado `null`: queda solo la reversa y el hecho en `anterior_al_inicio`;
     4. origen corregido a una fecha anterior al inicio, sin partida nueva: el Haber de la asignación pasa a `apertura_por_regularizar`, sin gasto negativo.
   - **Fijo:** es integridad de los libros; no es una elección de la empresa.
2. **Roles visibles en la pantalla de enlaces.** Se corrige antes de unir.
   - `otros_ingresos` declara: caja chica, cuentas por liquidar, cuentas por pagar, libro de compras, activos fijos y cultivos.
   - `apertura_por_regularizar` declara: cuentas por pagar y cultivos.
   - Los módulos nuevos van al final de cada lista, para no cambiar el grupo en que la pantalla muestra el rol.
   - Los dos roles siguen **obligatorios**: ni `opcional` ni `segunOperacion`. Así el contador los ve como faltantes al preparar la contabilidad y no cuando falla el primer hecho. En la pantalla es un aviso, no un bloqueo.
   - **Sin cuenta alternativa automática.** Mandar el caso B a `otros_ingresos` crearía un ingreso que no existe, y mandarlo al gasto lo dejaría negativo. Si falta el enlace, el hecho queda `con_error: falta_enlace` y se reprocesa al enlazar.
   - **Pruebas de `rolesDeLosModulos`:** con {contabilidad, cultivos} salen los dos roles; con {contabilidad, libro-de-compras} y con {contabilidad, activos-fijos} sale `otros_ingresos`; con solo {contabilidad} no sale ninguno de los dos.
3. **Corrección de un dato: hoy no hay enlaces sembrados.** Respuestas anteriores del representante decían que las cuentas de estos roles vienen enlazadas «por omisión, la semilla». En el código, un enlace solo se crea cuando alguien lo guarda. Donde se diga eso, debe leerse: «sin enlace por omisión; el contador lo elige en la pantalla de enlaces, donde el rol sale como faltante». Los controles ya decididos no cambian, incluido `otros_ingresos_sin_enlace`.
4. **Confirmaciones del especialista cumplidas.** Se quitan de los pendientes:
   - origen `sin_partida` a `apertura_por_regularizar` (decisión 3 de la segunda revisión): confirmado, fijo;
   - lo anterior al inicio registrado tarde lleva fecha = inicio: confirmado, fijo. En `diseno-contabilidad.md`, «Antes del inicio», se cambia «sin dictamen del contador: revisar con él» por «confirmado por `contador-guatemala`, 2026-12-21». Se agrega esta nota: «Si el gasto es material y corresponde a un ejercicio anterior, el contador lo reclasifica a `ajustes_de_ejercicios_anteriores`. La fecha contable no lo hace deducible en el año del inicio; eso se revisa en la conciliación fiscal».
**Configurable por empresa**
- Solo la cuenta de cada rol: `otros_ingresos` (cuenta de resultados acreedora) y `apertura_por_regularizar` (cuenta de balance, nunca de patrimonio ni de resultados; puede ser la misma que `saldos_por_regularizar`). No se crean claves nuevas.
**Fijo**
- La fecha nunca anterior al inicio, el replaneo, la regla A/B/C y que no haya cuenta alternativa: protegen los libros y evitan ingresos o gastos que no existen.
**Pendientes (no frenan la unión)**
- **Cotejo de los artículos 21, 23 y 35 del Decreto 10-2012** con el texto oficial (`contador-guatemala`). Mientras tanto no se muestran en pantalla.
- **Anulación o eliminación simple del origen con Cultivos apagado.** Con Cultivos activo, el origen con costo asignado no se puede anular. Con Cultivos apagado el mediador no entrega ese veto y la asignación podría seguir abonando un gasto ya reversado. `contador-guatemala` y `arquitecto-de-datos` definen si se bloquea o cómo se contabiliza. Debe resolverse antes de tener clientes en producción.
**Por qué**
- Se sigue al especialista que trae argumentos, en lo contable y conservador con el impuesto.
- La decisión 1 cumple lo que ya estaba decidido en la segunda revisión. La transitoria aplica P-2 = a del dueño (2026-11-29).
- El caso B es el más común al empezar: la finca arranca a medio ciclo y asigna abono comprado antes. El contador debe poder resolverlo desde la pantalla, sin Cuentas por pagar activo.
- `otros_ingresos` se corrige también en Libro de compras y Activos fijos porque el defecto alcanza a empresas de cualquier rubro y es la misma línea de código.
- No se escala al dueño: no hay gasto, nada es irreversible, no se cambia una decisión suya y no hay desacuerdo entre especialistas.
### CU-CT: tercera revisión hecho (2026-12-21, servidor)
- Decisión 1 en `ReplaneadorDeAsignaciones` y en `ProcesadorDeEvento` (el origen corregido se recuerda aunque el ajuste al inicio deje el plan en cancelación). Las cuatro pruebas pedidas están en `replaneador-de-asignaciones.prueba.ts`.
- Decisión 2 en `roles-de-enlace.ts`, con sus pruebas en `enlace.prueba.ts`.
- Se corrigió una prueba de la regla del costo asignado que aún esperaba el campo `ejercicio`, quitado en la segunda revisión.
- Sin migraciones ni claves nuevas.
### CU-CT: cuarta revisión (2026-12-21)
#### Respuesta del representante del usuario (2026-12-21), hallazgos de la cuarta revisión de CU-CT
El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya. Corrige dos puntos anteriores del representante: la decisión 6 de CU-6f (el riesgo aceptado con Cultivos apagado) y el pendiente «Anulación o eliminación simple del origen con Cultivos apagado» de la tercera revisión, que queda decidido.
**Resumen de los dictámenes**
*contador-guatemala:* correcto con ajustes. Corrige su dictamen anterior, que daba por correcta la depreciación cargada sin mirar en qué ejercicio quedó el gasto.
- **Depreciación cargada:** el cargo traslada un gasto que Activos fijos ya reconoció. Solo puede abonar `gasto_de_depreciacion` si el débito quedó en el mismo ejercicio. Aplica la regla A/B/C.
- **Cancelación anterior al inicio:** si hay partida vigente, se deshace, traiga la fecha que traiga el evento. El defecto alcanza también a Activos fijos y a Bancos.
- **Origen anulado con Cultivos apagado:** se bloquea igual que con Cultivos activo. Pasar el Haber a la transitoria es incorrecto: si la compra nunca existió, el cultivo no puede conservar su costo.
- **Hallazgo nuevo:** si se reabre y se vuelve a cerrar un mes cuya depreciación recogió la apertura, la depreciación acumulada queda duplicada. Recomienda prohibir esa reapertura.
- **Otros ingresos de subproductos:** manda el enlace del rol, no la clave eliminada.
- **Límites:** no pudo cotejar el texto oficial del Decreto 10-2012. Las secciones 13.8 y 17.18 de la NIIF para las Pymes las citó de memoria.
*arquitecto-de-datos:* no hacen falta tablas nuevas.
- **Depreciación:** el evento lleva `mes`, y el origen se calcula con la empresa y el período. Entre varias altas del mismo cierre cuenta la última.
- **Cancelación:** se corrige en `planDesdeElInicio`, no en Cultivos.
- **Origen anulado:** recomendaba no bloquear y volver a planear a la transitoria, sujeto a que el contador confirmara ese destino. El contador lo descartó.
- **Migración:** confirma el choque de la `0054` y pide llave foránea e índice para `arrendador_tercero_id`.
1. **Haber de la depreciación cargada (hallazgos 1 y 6). Antes de unir.** El origen es la partida del cierre del mes cargado (`activos-fijos.cierres`).
   | Situación del cierre del mes | Haber |
   |---|---|
   | A1. Partida vigente, mismo ejercicio de efecto que el cargo | `gasto_de_depreciacion`, con la clase del activo |
   | A2. Partida vigente de un ejercicio anterior, cerrado o no | `otros_ingresos` |
   | B. `anterior_al_inicio`, `sin_partida` o ningún evento de cierre que lo explique | `apertura_por_regularizar` |
   | C. El evento del cierre existe, pero está sin procesar, pendiente o con error | El cargo espera (`origen_por_contabilizar`) |
   - El Debe no cambia. El Haber lleva la localidad del cargo.
   - `cultivos.depreciacion_cargada` y su anulación llevan `mes` (`aaaa-mm-01`), tomado de `cargos_por_depreciacion.mes`. Nunca se deduce de `fecha`. Un evento sin `mes` da `HechoIncompleto`.
   - Se usa `segunElOrigen` con el identificador calculado del cierre (empresa y período). El alta se busca por `periodo`, solo en `activos-fijos.depreciacion_cerrada`, y se confirma el origen exacto. No se agrega `periodo` a `LLAVES_DEL_DOCUMENTO`.
   - Si el mes tiene varias altas, cuenta la última por `numero`.
   - Cada mes se evalúa por separado, aunque se carguen varios juntos.
   - Al reabrir un mes no se replanean los cargos.
   - Pruebas:
     1. mismo ejercicio: al gasto;
     2. diciembre cargado tras cerrar diciembre: a `otros_ingresos` (también con PostgreSQL);
     3. cierre recogido por la apertura: a la transitoria, sin gasto negativo (también con PostgreSQL);
     4. cierre anterior al inicio registrado tarde: al gasto;
     5. cierre y cargo de diciembre contabilizados los dos en enero: al gasto;
     6. cierre con error: el cargo espera y luego se contabiliza;
     7. varios meses de dos ejercicios cargados juntos;
     8. mes con dos altas (`anterior_al_inicio` y luego con error): espera.
2. **Cancelación anterior al inicio con partida vigente (hallazgo 2). Antes de unir, en Contabilidad y para todos los módulos.**
   - Con partida vigente del origen, se deshace según su forma, con fecha = la mayor entre el inicio y la fecha de la partida, o el primer día abierto si ese mes cerró. El hecho queda `contabilizado`.
   - Sin partida vigente, porque la recogió la apertura, queda `anterior_al_inicio`.
   - Con el alta pendiente o con error, espera, como hoy.
   - El veto por período cerrado sigue igual en los eventos que ya lo tienen. El evento del cargo no cambia.
   - En `diseno-contabilidad.md`, «Antes del inicio», la frase «Las cancelaciones anteriores al inicio no se contabilizan» pasa a: «Las cancelaciones anteriores al inicio solo deshacen la partida vigente del origen (la registrada tarde), nunca con fecha anterior al inicio; si no hay partida vigente, no se contabilizan (confirmado por `contador-guatemala`, 2026-12-21)».
   - Se cambia la prueba «una cancelación anterior al inicio nunca se contabiliza».
     1. cargo tardío, reapertura, nuevo cierre y nuevo cargo: una sola partida vigente del cierre y una del cargo;
     2. lo mismo con el mes de inicio cerrado: se rechaza con el veto;
     3. `activos-fijos.depreciacion_reabierta` de un cierre tardío: su partida se deshace;
     4. movimiento de Bancos tardío y eliminado: su partida se deshace;
     5. baja de algo que recogió la apertura: `anterior_al_inicio`, sin partida.
3. **Cliente de «Recibir como otros ingresos» (hallazgo 3). Al integrar `main`.**
   - Se quitan `CampoDeCuentaDeOtrosIngresos.vue`, su registro en `cliente/src/modulos/cultivos/modulo.ts`, la clave retirada, la condición `conCuenta` y el código `cuenta_de_otros_ingresos_invalida`.
   - La opción siempre se puede elegir. Su ayuda dice: «Con Contabilidad activa, hay que enlazar antes la cuenta de otros ingresos de subproductos, o la de otros ingresos, en Contabilidad. Sin ese enlace, la cosecha se rechaza». Con Contabilidad apagada no hace falta enlace.
   - `errores-de-subproducto.ts` reconoce `otros_ingresos_sin_enlace` y muestra el mensaje tal como llega.
   - El control es el rechazo al registrar la cosecha, ya decidido en «CU-CT-a: hallazgos de la revisión», decisión 2. `rechazar` sigue siendo el valor por omisión de la clave.
4. **Migraciones (hallazgo 4). Al integrar `main`.**
   - Se descarta la `0054` de CU-CT con su snapshot y se regenera sobre la de CU-8c como `0055`, o el número que siga, con un `when` mayor que el último de `main`. La `0019` de Contabilidad se renumera igual si otra entra antes.
   - `asignaciones.arrendador_tercero_id` lleva llave foránea a `terceros.terceros(id)` (`no action`) e índice parcial `where arrendador_tercero_id is not null`. Se corrige el comentario del código que decía lo contrario.
   - En los contratos de Parcelas se conservan `contraparte` y `contraparteTerceroId`.
   - Se comprueban dos caminos: base nueva, y base que ya aplicó la `0054` de CU-8c. En el segundo deben aparecer `iva_no_acreditable` y `arrendador_tercero_id`.
5. **Origen con costo asignado y Cultivos apagado (hallazgo 5): se bloquea.** El código va en el paso nuevo **CT-ORI**. No frena esta unión, pero es obligatorio antes del primer cliente en producción.
   - **Alcance:** anular o eliminar un documento del Libro de compras; todo cambio de un movimiento de Bancos que hoy ya veta Cultivos; y reabrir un mes de Activos fijos con cargos vigentes.
   - **Mensaje para documentos y movimientos:** «Este documento tiene un costo asignado a un cultivo. Active el módulo Cultivos y anule primero la asignación, o pídalo al administrador de su cuenta». El de Activos fijos dice lo mismo de los cargos por depreciación. No muestra montos ni ciclos a quien no puede verlos.
   - **Salida:** soporte puede activar Cultivos para ese trámite, por ejemplo cuando el emisor anuló la FEL y hay que corregir antes de declarar el IVA del mes.
   - **Segunda defensa en Contabilidad:** si aun así llega la cancelación de un origen con costo asignado vigente, el hecho queda con un error propio, no se reversa a medias y se ve en la bandeja y en el cierre mensual.
   - **Al apagar Cultivos:** aviso con `avisoAlDesactivar`, no impedimento: «Si hay costos asignados o cargos por depreciación vigentes, sus documentos de origen no se podrán anular hasta volver a activar Cultivos y anular esas asignaciones o cargos».
   - **El mecanismo lo define `arquitecto-de-datos`**, con estas condiciones:
     - los módulos generales no conocen a Cultivos y el core no avisa a módulos inactivos;
     - con Cultivos activo todo sigue igual, incluida la opción `anular_cargos` de `cultivos.depreciacion.al_reabrir_activos_fijos`. Contabilidad procesa la reapertura antes que Cultivos, así que ni el bloqueo ni la segunda defensa deben dispararse en ese caso;
     - propone también qué hacer con Contabilidad apagada.
   - *Precisada el 2026-12-22 («Respuesta del representante del usuario», CT-ORI, en `diseno-contabilidad.md`):* la referencia del banco no se veta, marcar una nota y ligar un pago sustituto con costo asignado se rechazan siempre, y los mensajes cambiaron.
   - No se adopta volver a planear a la transitoria.
   - Pruebas: con asignación vigente se rechaza; con la asignación anulada pasa; reapertura con cargos vigentes se rechaza; una cancelación que llega por reproceso queda con error y sin gasto negativo; con Cultivos activo, `anular_cargos` sigue funcionando.
6. **Mes de depreciación que recogió la apertura: no se puede reabrir.** Va en CT-ORI.
   - Con Contabilidad activa y la apertura armada, se rechaza reabrir en Activos fijos un mes anterior al inicio sin partida vigente porque lo recogió la apertura.
   - Mensaje: «La depreciación de mm/aaaa ya está en la apertura de la contabilidad. Si hay una diferencia, el contador la corrige con una partida de ajuste en el período abierto».
   - Un cierre registrado tarde, que sí tiene partida, se puede reabrir (decisión 2).
   - Precisa AF-P17 = a del dueño (solo se reabre el último mes cerrado) sin contradecirla.
   - *Ampliada el 2026-12-22 (misma respuesta, CT-ORI):* vale también con Contabilidad apagada y para un mes anterior al inicio cerrado en cero, y el mensaje es otro.

7. **Aviso de «anterior al inicio» en los cargos por depreciación. En este paso.**
   - Sale cuando el último día del mes cargado es anterior al inicio de la contabilidad. No bloquea, no se guarda y no se audita. Con Contabilidad apagada o sin inicio, no sale.
   - Usa la pregunta `contabilidad.fecha_de_inicio` y la misma clave `cultivos.asignaciones.avisar_origen_anterior_al_inicio` (empresa e instalación, `true` por omisión). Su descripción pasa a decir que cubre asignaciones y cargos por depreciación.
   - Texto: «Esta depreciación es de antes de que empezara la contabilidad. Si el costo de este ciclo ya se cargó en la apertura, no la cargue de nuevo».
   - CU-7g ya está en `main` y el cliente no conoce el código `origen_anterior_al_inicio`. En el commit de cliente de este paso se comprueba que las pantallas de asignar y de cargar muestren el texto del servidor; si no, se agrega.
   - Pruebas: clave encendida, clave apagada, Contabilidad apagada y empresa sin inicio.
**Orden de trabajo (un commit cada uno):** (1) traer `main`, migración y contratos; (2) cliente de la decisión 3; (3) decisión 2; (4) decisión 1; (5) aviso de la decisión 7, servidor y cliente; (6) el diseño: esta respuesta, fila CU-CT-a, §9.3, «Antes del inicio», nota en la decisión 6 de CU-6f y fila CT-ORI.
**Fila nueva de la tabla de pasos (y en `diseno-contabilidad.md`):**
| **CT-ORI** | **Pendiente; obligatorio antes del primer cliente en producción.** Protección del origen contable: no se anula, elimina ni reabre un origen con costo asignado o cargo vigente aunque Cultivos esté apagado; segunda defensa con error propio en la bandeja y en el cierre; no se reabre un mes de depreciación que recogió la apertura; aviso al apagar Cultivos. Ver «CU-CT: cuarta revisión», decisiones 5 y 6. Lo planifica `arquitecto-de-datos` y lo valida `contador-guatemala` | backend | CU-CT-a | — |
- Las cuentas de `gasto_de_depreciacion` (por clase), `otros_ingresos` y `apertura_por_regularizar`. Sin enlace por omisión: salen como faltantes y no hay cuenta alternativa automática.
- El aviso de origen anterior al inicio: `true` por omisión.
- No se crean claves nuevas.
- La regla A/B/C, deshacer toda partida vigente, el bloqueo del origen y no reabrir lo que recogió la apertura. Protegen la integridad de los libros: evitan gastos negativos, costos duplicados y dobles deducciones.
- CT-ORI (decisiones 5 y 6).
- Cotejo del Decreto 10-2012, arts. 21, 23, 25 y 35, con el texto oficial, y de las secciones 13.8 y 17.18 de la NIIF para las Pymes (`contador-guatemala`). Mientras tanto los artículos no se muestran en pantalla.
- Reportes fiscales: el abono a `otros_ingresos` del caso A2, en la depreciación y en el costo asignado, es una reclasificación. No es venta ni renta bruta: no se suma a la base del régimen opcional simplificado ni al libro de ventas, y no lleva IVA ni FEL.
- Al volver a encender Cultivos, avisar de las asignaciones vigentes cuyo origen esté anulado.
- Comprobar que el error `23503`, al eliminar un origen con asignaciones y Cultivos apagado, salga con un mensaje entendible (en CT-ORI).
- En lo contable se sigue al contador y en lo técnico al arquitecto. Solo difieren en la decisión 5. Es materia contable y el propio arquitecto dejó el destino a confirmación del contador.
- El bloqueo aplica AF-P15 = a del dueño (un documento capitalizado no se anula en el libro, con un mensaje que guía) y S-21 (la protección no depende de avisos a módulos apagados). La salida que preocupaba al arquitecto se cubre con la activación del módulo por soporte.
- La transitoria del caso B aplica P-2 = a del dueño (2026-11-29).
- El aviso de la depreciación no bloquea porque puede ser un cargo válido y lo decide quien conoce la apertura. Es el único control del costo duplicado en ese caso.
- CT-ORI va aparte porque toca Libro de compras, Bancos y Activos fijos. No hay clientes todavía y queda como condición antes del primero.
- No se escala al dueño: no hay gasto, nada es irreversible, no se cambia una decisión suya y no hay riesgo legal en disputa.
### CU-CT: cuarta revisión hecho (2026-12-21)
- **Migración:** la de Cultivos quedó en `0056_cu_ct_a_iva_arrendador_y_sin_cuenta` (la renumeró el coordinador al unirla detrás de la `0055` de CU-10); la `0019` de Contabilidad no cambió. Comprobados los dos caminos (base nueva y base con la `0054` de CU-8c).
- **Decisión 2:** `planDesdeElInicio` deja pasar toda cancelación; el procesador la marca `anterior_al_inicio` si no deshizo nada. La fecha mayor entre el inicio y la de la partida ya la daba el cancelador, porque ninguna partida automática queda antes del inicio.
- **Decisión 1:** `DependenciaDelOrigen.altaPorDato` y `EventosPorProcesar.conDato`. Decisión del programador: también la anulación sin `mes` da `HechoIncompleto`, como dice el texto (no hay datos reales con eventos sin `mes`).
- **Pruebas con PostgreSQL:** `contabilidad-hechos-depreciacion-cargada.api.prueba.ts`; los eventos entran al registro como los publicarían Activos fijos y Cultivos. No se pudo hacer con el módulo Activos fijos activo: al iniciar la contabilidad falla `saldosInicialesAl` de Activos fijos (hallazgo ajeno ya anotado en «CU-9 hecho»).
- **Pendientes:** CT-ORI (tabla de pasos) y los de la respuesta, anotados en la fila CU-CT-a.
### CU-10c hecho (2026-12-22, cliente y subtotal en el servidor)
**Hecho.**
- **Menú y rutas:** en la sección Reportes de Cultivos hay una sola entrada, «Reportes de cultivos» (`/cultivos/reportes`), con los trece en tarjetas agrupadas («Costos y rentabilidad», «Lo hecho en el campo», «Para revisar»), y una página que arma cualquiera (`/cultivos/reportes/:clave`). Los de dinero solo se ofrecen con `cultivos.costos.ver`; «Exportar a Excel» exige `cultivos.reportes.ver` y `.exportar`.
- **Pantalla:** período con atajos (este mes, mes pasado, este año, año pasado), se arma al abrir, se imprime y se exporta con el mismo período que se ve. Los avisos (alcance, cifras que no se calculan, pérdidas por revisar, ciclos cerrados) van arriba de la tabla; las explicaciones, debajo. En el celular cada fila es una tarjeta; en pantalla ancha la tabla se desliza dentro de su tarjeta con la primera columna fija.
- **Cifras y marcas:** una celda sin calcular es una raya («—»), nunca cero. Las marcas («Costo provisional», «Sin cosecha», «Pérdida total», «Cosecha sin parcela», «repartido por superficie») son etiquetas. Las cosechas que pasan el umbral y las pérdidas sin acta se resaltan. Los códigos (causa, soporte, papel, clase, motivo, estado) se leen con su nombre.
- **Ayudas:** «¿Cómo se usa?» con las dos frases pedidas (deterioro posible y resultado completo del ciclo), y la ayuda de «Producción esperada» del ciclo.
- **Subtotal por ciclo** (octava revisión, punto 8): la sección por parcela trae `subtotales` (`por: 'ciclo'`), en la pantalla y en el Excel, sin sumarse otra vez al total.
- Lo común de las pantallas de reportes (filtro de período, notas, tarjeta de la lista y las fechas de los atajos) pasó de Planilla a `core`.
- **Revisión de Opus (2026-12-22):** las columnas de tipo `cantidad` se muestran con 2 a 4 decimales (`formatearCantidadDeInventario`), no con los de la empresa: una diferencia o una dosis de 0.0040 ya no sale «0.00» y la superficie en manzanas conserva sus cuatro.
**Decisiones.**
1. «Ciclo con más de una parcela» se cuenta por parcelas: la fila «Sin parcela» no lleva dinero, así que con una sola parcela el subtotal repetiría su fila.
2. Si al ciclo le falta una cifra por alcance, su subtotal en esa columna sale vacío; los demás ciclos conservan el suyo.
3. Un solo punto de entrada en el menú en vez de trece, para no alargar el menú de Cultivos.
4. Los nombres de los códigos se ponen en el cliente.
**Pendientes.**
- El Excel muestra los códigos (`informe_tecnico`, `salida_por_consumo`, `coproducto`, `en_curso`) donde la pantalla muestra su nombre: ponerlos en el servidor para los dos.
- La nota de «Deterioro posible» sin valor neto muestra el código `sin_precio_para_valor_neto`, que las pruebas del servidor exigen; conviene quitarlo del texto.
- Los avisos se reconocen en el cliente por cómo empieza la nota; si se agregan muchas, es mejor que la API diga cuáles son avisos.
- No se probó en el navegador (queda para `pruebas-qa`): ancho de las tablas al imprimir, tarjetas en el celular y modo oscuro.
- `npm run revisar:rapido` contra `main` (con los archivos de CU-10) necesita más memoria en ESLint que la predeterminada de Node: pasa con `NODE_OPTIONS=--max-old-space-size=8192`.

### CU-CT-b hecho (2026-12-22, servidor)

Se programó lo de §9.3 que alcanza con CT-INV-a. Lo que necesita CT-INV-b queda en CU-CT-c.

**Qué quedó**
- Reglas en `contabilidad/dominio/hechos/reglas/`: `cultivos-insumos.ts`, `cultivos-cosechas.ts`, `cultivos-cierres.ts` y el
  ajuste de renta en `cultivos-renta-en-especie.ts`; todas se registran en `cultivos-catalogo.ts`.
- Insumos aplicados: «en proceso» contra el inventario del tipo de cada artículo. La anulación es una partida propia (no la
  reversa) por costo más variación, con la variación negativa al Debe. Un tipo vacío deja el hecho con error.
- Cosecha: al costo (sale del ciclo), a valor de referencia (ingreso por producción en formación) y como otros ingresos
  (rol de subproductos; sin enlace, «Otros ingresos»). Anular reversa contra las mismas cuentas.
- Plantación en producción: de «plantaciones en formación» al activo de su clase. La orden
  `activos-fijos.recibir_activo_de_origen` ahora responde `claseDeActivoId` y el evento la lleva.
- Ajuste de la renta al cerrar: eventos nuevos `cultivos.renta_ajustada_al_cerrar` y `cultivos.ajuste_de_renta_anulado`
  (con signo; la baja a cero no anuncia nada). Salen antes que `ciclo_cerrado` y `ciclo_reabierto`.
- Columna «Deterioro del cierre» en la hoja de costo (vacía sin cierre vigente a `hasta`, `0.00` sin deterioro); la nota de
  ciclos cerrados remite a ella. La pantalla arma sus columnas con las del servidor: no se revisó en el navegador.

**Hallazgos «bajos» de CU-CT que se corrigieron**
- El Haber de lo asignado a un ciclo (gasto del concepto e IVA no acreditable) va sin localidad, como lo cargó el Libro de
  compras. La partida de un ejercicio anterior o recogida por la apertura la conserva.
- La asignación que completa una línea se lleva el IVA no acreditable que falta (migración de Cultivos `0059`,
  `cultivos.iva_asignado_vigente`), así las partes suman el IVA de la línea.
- El rol `otros_ingresos` solo admite cuentas de ingreso.
- La cosecha de formación lleva el aviso `ingreso_de_formacion_antes_de_venta` (31 de diciembre, sin citar artículos).

**Decisiones del programador**
- El cierre con diferencia o deterioro queda `con_error` con `cierre_pendiente_de_inventarios` y su reapertura con
  `alta_por_contabilizar`: no se asienta a medias. Solo queda sin partida un cierre con todos los montos en 0 y sin
  documentos en Inventarios (corregido con la respuesta a la revisión, al final).
- El recálculo de insumos queda `con_error` con `recalculo_pendiente_de_inventarios`, con la partida ya armada. Se sigue el
  orden del plan: asentar solo este lado, sin los costos adicionales y rebajas de Inventarios, descuadraría el inventario.
- `LLAVES_DEL_DOCUMENTO` suma las llaves de Cultivos (`laborId`, `cosechaId`, `cierreId`…). Antes, una anulación cuya alta
  estaba con error se daba por resuelta (también pasaba con las reglas de CU-CT-a).

**Pendientes**
- **CU-CT-c** (ver su fila): cierre, reapertura, deterioro y recálculos, cuando CT-INV-b esté; la parte vendida, con VCJ-12.
- Mientras el recálculo espera, la anulación de esa aplicación ya lo incluye: «en proceso», variación e inventario difieren
  por ese monto hasta que se contabilice (queda a la vista en la bandeja).
- El ajuste (b) de `aplicacion_anulada` se programó con la revisión. El caso inverso (recálculo con el origen cerrado) y
  el rechazo temporal quedan en CU-CT-c.
- `deterioro_de_produccion_agricola` sigue pidiéndose como obligatorio sin regla que lo asiente.

### CU-CT-b: respuesta del representante a la revisión (2026-12-22)

**Respuesta del representante del usuario (2026-12-22), CU-CT-b: hallazgos de la revisión.** El dueño puede revisarla y cambiarla.

**Dictamen de `contador-guatemala` (2026-12-22): correcto con ajustes**
- Hay que corregir el cierre con diferencia 0 y el ajuste (b) antes de cerrar el paso.
- Confirmó en el código las partidas de insumos aplicados, `aplicacion_anulada` (ajustes a y c), las tres valuaciones de la cosecha, plantación en producción y ajuste de la renta, con sus anulaciones. También confirmó que el recálculo y el cierre queden en espera. (La de «plantación en producción» quedó rectificada en la segunda respuesta del representante, abajo: faltaba cruzarla con `activo_puesto_en_uso`.) Con esto se cumple la confirmación que estaba pendiente en «CU-CT-b hecho».
- El ajuste (b) no depende de CT-INV-b: solo mueve «en proceso» y variación.
- No cotejó el texto oficial de la NIIF para las Pymes (13.8, 13.10, 13.20) ni el del Decreto 10-2012 (art. 21). Esas citas no se muestran en pantalla hasta cotejarlas.

**Dictamen de `arquitecto-de-datos` (2026-12-22): los hallazgos 1 y 2 son correctos y van en CU-CT-b**
- La corrección del cierre no pide migración ni cambiar el evento.
- El ajuste (b) se resuelve con una columna, índices parciales y una función nueva, sin tratamientos, eventos ni reglas contables nuevos.
- `cultivos.iva_asignado_vigente` está bien diseñada; faltan sus pruebas.
- El evento `ciclo_cerrado` de hoy no alcanza para que CU-CT-c arme la partida.

#### Decisiones

**1. Cierre con diferencia 0. Decidida: se corrige en CU-CT-b.**
- `ReglaDeCicloCerrado` da `sin_partida` solo si `diferenciaCentavos`, `ajustadoCentavos`, `absorbidoCentavos`, `aResultadosCentavos` y `deterioroCentavos` son 0 **y** `documentosDeInventarioIds` está vacío. En otro caso, `en_espera`.
- Es fijo: la diferencia es un neto, y `sin_partida` es final (no se reprocesa).
- Se corrigen el comentario de la regla y la frase «Sin diferencia ni deterioro no lleva partida» de «CU-CT-b hecho».
- Pruebas:
  - diferencia 0 con dos documentos y montos compensados: `en_espera`;
  - diferencia 0 con dos documentos, y absorbido y a resultados en 0: `en_espera`;
  - todo en 0 y sin documentos: `sin_partida`;
  - reabrir un cierre que espera con diferencia 0: la reapertura no se da por resuelta sin su alta.

**2. Ajuste (b): devolver al reabrir los ajustes de división llevados a variación. Decidida: se hace en CU-CT-b, en un commit propio.**

*Qué hace.* Al reabrir un ciclo Y que salió de una división, cada ajuste `a_variacion` sin devolver cuya división tenga a Y como ciclo nuevo vuelve a Y, aunque después no se anule nada.
- Partida: Debe «en proceso» o «en formación» de Y (según su clase y cultivo), Haber `variacion_de_produccion_agricola`. Con monto negativo, al revés.
- El costo vuelve a Y, no al ciclo que cedió. Esto precisa la «partida contraria» de CU-6e-P6 y del ajuste (b).
- Y recibe su fila en el auxiliar, con los mismos rubros. Cada ajuste se devuelve una sola vez, aunque Y se cierre y se reabra de nuevo.

*Diseño de datos (el de `arquitecto-de-datos`).*
- `cultivos.ajustes_de_division` suma `restituye_a_id uuid null`, con llave compuesta a la misma tabla e índice único parcial. Los únicos `(division_id, fila_causante_id)` y `(division_id, recalculo_id)` pasan a índices únicos parciales con `where restituye_a_id is null`.
- Una función `security definer` nueva, que valida la empresa de la transacción y tiene `execute` solo para `arrancar_app`, inserta un `desde_variacion` por el mismo monto. La aplicación sigue sin escribir la tabla.
- Se publica `cultivos.ajuste_de_division_desde_variacion` con el `ajusteId` nuevo, antes de `ciclo_reabierto`. La auditoría de la reapertura incluye lo devuelto. La respuesta avisa el monto solo con `cultivos.costos.ver`.

*Fechas.* `fecha` es la del ajuste que se devuelve; si ese período ya cerró, el primer día abierto. `fecha_del_hecho` es la original. Los dos especialistas coinciden.

*Cadena X → Y → Z.*
- Al devolverle `p` a Y, la parte `q` que le toca a Z por ese mismo hecho se registra como `a_variacion` en la división Y → Z, con su fila `-q` en Y. Así Y queda con `p - q` y un costo tardío posterior no le da `q` a Z dos veces.
- Lo que Z ya recibió no se toca. Si Z está cerrado, su parte sigue en variación.
- Solo aplica a ajustes del mismo hecho causante que uno devuelto en esa reapertura. Si a Y no se le devuelve nada, no se le quita nada.

*Caso inverso: va en CU-CT-c.* Son los ajustes `desde_variacion` nacidos con el origen cerrado y el recálculo propio del ciclo que se reabre.
- Los especialistas difieren. El arquitecto deja ese recálculo en variación y corrige al anular. El contador lo devuelve al ciclo reabierto. **Se sigue al contador**, porque es materia contable y mantiene la regla de CU-6e-P3: un ciclo abierto absorbe su costo.
- Al reabrir X: Debe «en proceso» de X, Haber variación, por el recálculo menos lo que ya recibieron los ciclos nuevos. Lo que recibieron pasa a contar como trasladado y `variacionCentavos` llega en 0 al anular.
- Espera a CU-CT-c porque compensa `insumos_recalculados`, que sigue en espera de CT-INV-b.
- **Condición mientras tanto:** `AnularAplicacion` rechaza, antes de tocar Inventarios, con el error propio `aplicacion_con_recalculo_repartido`: «Un recálculo de esta aplicación ya se repartió a otro ciclo. Todavía no se puede anular.» La reapertura no se bloquea. CU-CT-c quita el rechazo.
- El rechazo **no** cuenta las filas que devuelven un ajuste (`restituye_a_id` con valor) ni los `desde_variacion` ya regularizados en la cadena. Si las contara, bloquearía lo que (b) viene a permitir. `arquitecto-de-datos` define cómo se reconoce lo regularizado.

*Pruebas con PostgreSQL.*
- Reabrir Y y anular la aplicación: X, Y y variación en 0, en el auxiliar y en el mayor. La parte del recálculo que espera a CT-INV-b se comprueba aparte.
- Reabrir, cerrar y reabrir: no se duplica.
- Volver a cerrar Y con la misma fecha: la liquidación incluye lo devuelto.
- Cadena con Z abierto y con Z cerrado, seguida de un costo tardío.
- Cadena sin nada que devolverle a Y: a Y no se le quita nada.
- Monto negativo; varios rubros con redondeo.
- Rechazo temporal: sale en el caso inverso y no sale después de una devolución.
- Operador que no ve la localidad; ciclo de otra empresa.

**3. Ajuste de la renta al cerrar. Decidida: partidas correctas; se agregan las pruebas.**
- `CerrarCiclo` y `ReabrirCiclo`: los eventos salen antes de `ciclo_cerrado` y `ciclo_reabierto`; llevan el signo y el mismo `ajusteId` de la fila guardada; el alta lleva el arrendador del contrato; la baja a cero no anuncia nada.
- API de punta a punta: saldo de `renta_en_especie_por_pagar` **por arrendador** al cerrar y al reabrir (vuelve exactamente al anterior), con un caso positivo y uno negativo.
- Arrendador vacío: el contrato de Parcelas siempre lo trae, así que no debería ocurrir en un alta. Si llega vacío, el hecho queda con error visible (`renta_sin_arrendador`) y no se asienta, en el devengo mensual y en el ajuste. Es fijo: un pasivo sin tercero no se puede conciliar. La anulación puede llevarlo vacío, porque reversa la partida original.

**4. IVA no acreditable por partes. Decidida: criterio y función correctos; se agregan las pruebas.**
- Fijo: las partes vigentes de una línea asignada completa suman exactamente su IVA no acreditable. La parte que completa la línea absorbe el redondeo. Al anular se revierte el monto guardado.
- Pruebas con PostgreSQL:
  - 100.00 en tres partes iguales (33.33, 33.33 y 33.34), con una en una localidad que el operador no ve;
  - anular la segunda y volver a asignarla: sigue sumando 100.00;
  - no cuenta asignaciones de otra empresa;
  - con IVA totalmente acreditable, el monto es 0 y no hay línea.

**5. Valuaciones de la cosecha, aviso y rol. Decidida: partidas correctas; se agregan las pruebas.**
- De punta a punta: `valor_de_referencia` contra `ingresos_por_produccion_en_formacion`, y `otros_ingresos` con el enlace propio y con la alternativa. Cada una con su anulación contra la cuenta **de la partida original**, incluido el caso en que el enlace cambió después.
- Aviso `ingreso_de_formacion_antes_de_venta`: sale en la cosecha de formación y no en la cosecha al costo. Sigue obligatorio, sin clave para apagarlo, y nunca bloquea (decisión 7 del 2026-12-21).
- El Haber de lo asignado va sin localidad, igual que el cargo original. Si Compras o Bancos empiezan a llevarla, esta regla cambia con ellos.
- `soloIngresos` en `otros_ingresos`: se prueba que rechaza una cuenta que no es de ingreso. Es fijo; la empresa elige cuál cuenta de ingreso.

#### Fijo y configurable
- **Variables nuevas:** ninguna.
- **Configurable por empresa, como hoy:** `cultivos.divisiones.costo_anterior_a_la_division` (`repartir` por omisión, fijada en cada división) y la cuenta enlazada a cada rol.
- **Fijo:** los puntos 1 a 4 y las validaciones del 5. Protegen que el mayor, el auxiliar y el inventario cuadren; no son preferencias de la empresa.

#### Cambios en §16 y en «CU-CT-b hecho»
- **Fila CU-CT-b:** suma el ajuste (b), el rechazo temporal y las pruebas de los puntos 1 a 5. No pasa a «Hecho» hasta tenerlos.
- **Fila CU-CT-c:** quitar «el ajuste (b) de `aplicacion_anulada`» y agregar:
  - el caso inverso del punto 2, y quitar el rechazo temporal;
  - al reprocesar un cierre en espera se **vuelve a planear** la partida: la de hoy solo lleva el deterioro, y no basta con cambiar `en_espera` por `partida`;
  - `ciclo_cerrado` sube a la versión 2, con `entradas[]` y `salidas[]`. El hecho de versión 1 sigue `en_espera`, con un detalle que pide reabrir y volver a cerrar el ciclo. Si el mes ya cerró, Inventarios calcula el reparto de esos documentos;
  - no copiar `ReglaDeInventarios` para la versión 1: la dejaría `sin_partida`.
- **Pendientes de «CU-CT-b hecho»:** quitar el del ajuste (b) cuando se programe y el de la confirmación de `contador-guatemala`, ya cumplida.

#### Por qué
- La decisión 8 del 2026-12-21 ya puso el ajuste (b) como condición de `ReabrirCiclo`, y los dos especialistas descartan que dependa de CT-INV-b.
- Se sigue al especialista de cada materia y lo conservador con el dinero: un hecho que espera se ve en la bandeja; uno perdido deja mal el inventario y la utilidad sin aviso.
- El rechazo temporal bloquea solo donde se rompería un control; reabrir el ciclo sigue permitido.
- No hay clientes todavía, así que los cierres de versión 1 no frenan el paso.
- No se escala al dueño: no hay gasto, nada irreversible sobre datos reales ni cambio a una decisión suya. La única diferencia entre especialistas es contable, sin riesgo legal, y la resuelve el contador.

#### CU-CT-b: correcciones de la revisión hecho (2026-12-22, servidor)

- **Punto 1:** la regla del cierre y sus pruebas. La renta sin arrendador queda con error `renta_sin_arrendador`.
- **Punto 2:** migraciones de Cultivos `0060` (columna `restituye_a_id`, llave e índices parciales) y `0061`
  (`cultivos.devolver_ajuste_de_variacion`; `diferencias_de_la_division` sigue siendo la de la `0028`, corregido con la
  segunda respuesta, abajo). `AnularAplicacion` rechaza con `aplicacion_con_recalculo_repartido`.
- **Cómo se reconoce lo regularizado** (lo definió el programador): un `desde_variacion` está regularizado cuando otra
  fila lo apunta con `restituye_a_id`. En cadena, el `a_variacion` de Y → Z que corresponde a lo que Z ya había recibido
  apunta a ese `desde_variacion` y usa sus mismos montos por rubro.
- **Decisiones del programador, confirmadas con ajustes** (segunda respuesta, abajo)**:** (a) si Z está abierto y no había recibido su parte (estaba cerrado al
  llegar el recálculo y se reabrió antes que Y), el `a_variacion` de Y → Z se le devuelve de una vez a Z («un ciclo abierto
  absorbe su costo»); (b) el aviso de la reapertura (`variacion_devuelta_al_ciclo`) dice el neto que cambió en el ciclo.
- **Puntos 3 a 5:** pruebas de los eventos del ajuste de la renta y del saldo por arrendador, del IVA por partes, de las
  valuaciones de la cosecha con su anulación y el aviso, y del rol «Otros ingresos».

### CU-CT-b: segunda respuesta del representante a la revisión (2026-12-22)

**Respuesta del representante del usuario (2026-12-22), CU-CT-b: hallazgos de la segunda revisión.** El dueño puede revisarla y cambiarla.

**Dictamen de `contador-guatemala` (2026-12-22): correcto con ajustes**
- El paso no se cierra hasta corregir los puntos 1 y 4.
- Lo que un ciclo recibió desde variación no salió del costo del ciclo de origen: no se descuenta de lo que ese origen le debe después.
- Confirma las dos decisiones del programador, (a) con dos ajustes y (b) con cambios en el texto.
- **Rectifica** su dictamen anterior sobre «plantación en producción»: la partida de Cultivos es correcta, pero no la había cruzado con la de `activo_puesto_en_uso`, que duplica el activo. La depreciación y el ISR no cambian por esto; el balance y el mayor sí quedan mal.
- No cotejó el texto oficial de la NIIF para las Pymes ni el del Decreto 10-2012. Esas citas no se muestran en pantalla hasta cotejarlas.

**Dictamen de `arquitecto-de-datos` (2026-12-22): los hallazgos 1 y 4 son correctos y van en CU-CT-b**
- `cultivos.diferencias_de_la_division` no debe cambiar: la versión de la `0028` ya cumple todos los casos.
- Confirma (a) y (b). No hacen falta columnas ni índices.
- El punto 4 se corrige en el contrato del evento y en la regla, sin migración.

Con estos dictámenes se cumple la confirmación pendiente de las decisiones (a) y (b) del programador.

#### Decisiones

**1. Qué cuenta como ya trasladado. Decidida: se corrige en CU-CT-b.**
- La `0061` quita su `CREATE OR REPLACE` de `cultivos.diferencias_de_la_division` y queda vigente la de la `0028` (`tratamiento <> 'desde_variacion'`). Se corrige en su sitio, porque no está en `main` ni en producción.
- Trasladado es lo que ya **salió del auxiliar del ciclo de origen** por esa división:

| Fila de `ajustes_de_division` | ¿Cuenta? |
|---|---|
| `al_ciclo` | Sí |
| `a_variacion`, original o con `restituye_a_id` | Sí |
| `desde_variacion`, original o con `restituye_a_id` | No |

- La revisión proponía contar el `desde_variacion` ya compensado y excluir las filas con `restituye_a_id`. Da la misma suma, porque la compensación usa los mismos montos por rubro. Se elige la regla de la `0028` por ser más simple.
- Se corrigen el comentario inicial de la `0061` y, en «correcciones de la revisión hecho», la frase «`diferencias_de_la_division`, que ya no cuenta como trasladado lo que compensa un ajuste».
- Es fijo: protege que el auxiliar cuadre.

**2. Pruebas del costo tardío después de reabrir. Decidida: se agregan tres, comprobando los centavos de cada ciclo.**
- X cerrado, recálculo, X reabierto y segundo recálculo. Se repite anulando otro costo de X en vez del segundo recálculo. Montos esperados:

| | X | Y | Variación | Total |
|---|---|---|---|---|
| Tras dividir | 15.00 | 5.00 | 0.00 | 20.00 |
| Recálculo de +10 con X cerrado | 15.00 | 7.50 | 7.50 | 30.00 |
| X reabierto y segundo recálculo de +10 | 22.50 | 10.00 | 7.50 | 40.00 |

  Los 7.50 que quedan en variación los devolverá CU-CT-c al reabrir X.
- X e Y cerrados con Z abierto, recálculo, Y reabierto y un costo tardío que llegue a Y: a Z no se le descuenta lo que ya recibió.
- Tras devolver a Y con Z ya abonado, un costo tardío que llegue a Y no le da a Z su parte dos veces.

**3a. Devolver de una vez a Z si está abierto y no había recibido su parte. Decidida: confirmada.**
- Un ciclo abierto absorbe su costo (CU-6e-P3), y el orden en que se reabren los ciclos no debe cambiar el costo de cada uno.
- No contradice la respuesta anterior: «lo que Z ya recibió no se toca» y «si Z está cerrado, su parte sigue en variación» son otros dos casos.
- Son tres partidas, sin compensarlas entre sí. Con `p` = lo que vuelve a Y y `q` = la parte de Z:
  1. Debe «en proceso» de Y por `p`, Haber variación.
  2. Debe variación por `q`, Haber «en proceso» de Y.
  3. Debe «en proceso» de Z por `q`, Haber variación.
- Si el ciclo es de formación se usa «en formación». Con monto negativo van al revés. La fecha sigue la regla ya decidida.
- Es fijo, sin variable propia: ya lo gobierna `cultivos.divisiones.costo_anterior_a_la_division`.
- **Prueba obligatoria antes de cerrar el paso:**
  - cerrar Y y Z, recalcular, reabrir Z y después Y; repetir en el orden contrario;
  - comprobar los mismos centavos por ciclo y rubro, y en variación, en el auxiliar y en el mayor;
  - incluir un monto negativo, varios rubros con redondeo y un costo tardío posterior;
  - cada ajuste nuevo publica su evento una sola vez.
- **Pasa a CU-CT-c:** si se reabre solo Z con Y cerrado, su parte sigue en variación. Al resolverlo, reabrir Y después no debe darle a Z su parte otra vez.

**3b. Aviso `variacion_devuelta_al_ciclo`. Decidida: dice el monto neto del ciclo que se reabrió, con estos textos.**

| Caso | Texto |
|---|---|
| Neto positivo | «El costo de este ciclo subió Q 5.00: volvió de variación de producción agrícola lo que le tocaba por una división.» |
| Neto negativo | «El costo de este ciclo bajó Q 5.00: volvió de variación de producción agrícola lo que le tocaba por una división.» |
| Neto cero con movimientos | «Se registraron ajustes de división con la variación de producción; el costo de este ciclo no cambió.» |
| Sin `cultivos.costos.ver`, en cualquier caso | «Se registraron en este ciclo ajustes de una división que estaban en variación de producción agrícola.» |

- Si además se le devolvió a otro ciclo (3a), se agrega: «También cambió el costo de otro ciclo que salió de este.» Solo lo ve quien tiene `cultivos.costos.ver`. El aviso no da el nombre ni el monto de ese ciclo.
- El monto va siempre sin signo: el sentido lo dice «subió» o «bajó».
- El neto es lo que el usuario ve cambiar en la hoja de costo. El desglose que propuso `arquitecto-de-datos` no va en el aviso, para que sea corto: los montos brutos quedan en la auditoría, los eventos y las partidas.
- El aviso siempre sale y nunca bloquea.
- Pruebas: los cuatro textos y la frase del otro ciclo.

**4. Plantación en producción contabilizada dos veces. Decidida: se corrige en CU-CT-b.**
- El módulo que entrega el activo hace la **única** partida del traslado. Activos fijos no asienta ni la capitalización ni la puesta en uso de un activo con módulo de origen. Vale para cualquier módulo, no solo Cultivos.
- `activos-fijos.activo_puesto_en_uso` lleva `moduloDeOrigen: string | null`, y `ReglaDeActivoPuestoEnUso` responde `sin_partida` si viene. Un hecho guardado sin el campo se trata como `null`. Se prefiere a no publicar el evento, porque así queda visible que se evaluó.
- El filtro es por **módulo de origen del activo**, no por el origen de cada costo: los costos `inventario` y `saldo_inicial` de una obra propia se siguen reclasificando.
- La anulación no necesita un evento nuevo: basta la reversa de Cultivos.
- `activo_devuelto_a_construccion` no cambia. «Quitar de uso» ya rechaza estos activos (`exigirSinOrigenAjeno`) y su regla solo cancela una partida existente. Se prueba ese rechazo.
- El contrato de `activos-fijos.recibir_activo_de_origen` debe decir que el módulo que la use trae su propia partida.
- Si algún día se permite sumar costos propios a un activo de origen antes de su uso, habrá que restar solo los costos `de_otro_modulo`.
- Pruebas:
  - con `construcciones_en_curso` enlazada y con saldo de otra obra: al iniciar, `activo_fijo` sube una sola vez, `plantaciones_en_formacion` baja lo mismo y `construcciones_en_curso` no cambia; al anular, las tres vuelven a su saldo anterior;
  - el mayor cuadra con el auxiliar de Activos fijos;
  - ningún hecho de Activos fijos queda con error, tampoco **sin** enlazar `construcciones_en_curso`: quien no construye no tiene que enlazar esa cuenta;
  - regresión: una obra propia, con compra y salida de Inventarios, conserva su partida al ponerla en uso.

#### Fijo y configurable
- **Variables nuevas:** ninguna.
- **Configurable por empresa, como hoy:** `cultivos.divisiones.costo_anterior_a_la_division` (`repartir` por omisión, fijada en cada división) y la cuenta enlazada a cada rol.
- **Fijo:** los cuatro puntos. Los puntos 1, 3a y 4 protegen que el mayor y los auxiliares cuadren, y el aviso solo informa. No son preferencias de la empresa ni dependen del rubro o del régimen fiscal.

#### Cambios en los documentos
- **Fila CU-CT-b de §16:** no queda en «Hecho» hasta tener los puntos 1 a 4 y sus pruebas.
- **Fila CU-CT-c de §16:** agregar «reabrir solo Z con Y cerrado: su parte vuelve de variación, sin dársela otra vez al reabrir Y».
- **«CU-CT-b: respuesta del representante a la revisión»:** anotar que la confirmación de «plantación en producción» quedó rectificada aquí.
- **«CU-CT-b: correcciones de la revisión hecho»:** las decisiones (a) y (b) pasan de «por confirmar» a confirmadas con ajustes.
- **`docs/modulos/diseno-contabilidad.md` y `docs/modulos/diseno-activos-fijos.md`,** filas de `activo_puesto_en_uso`: sin partida si el activo tiene módulo de origen.

#### Orden de trabajo (un commit cada uno)
1. La `0061` sin `diferencias_de_la_division`, con las tres pruebas del punto 2.
2. La prueba del orden de reapertura (3a) y los textos del aviso (3b).
3. `moduloDeOrigen` en `activo_puesto_en_uso`, la regla y sus pruebas (4).
4. Los cambios en los documentos.

#### Por qué
- Se sigue a los dos especialistas, que coinciden en el criterio de todos los puntos. Las diferencias eran de forma: cómo escribir el filtro del punto 1, el detalle del aviso y si proteger también `activo_devuelto_a_construccion`.
- La respuesta CU-6e-P3 ya decidió que un ciclo abierto recibe su parte, y §4.1 y §9.3 ya decían que la partida la hace el módulo de origen.
- Los puntos 1 y 4 dejaban mal el costo por ciclo y el balance sin ningún aviso; por eso no esperan a CU-CT-c.
- No se escala al dueño: no hay gasto, nada irreversible sobre datos reales, riesgo legal en duda ni cambio a una decisión suya.

#### CU-CT-b: segunda revisión hecho (2026-12-22, servidor)

- **Punto 1:** la `0061` ya no reemplaza `diferencias_de_la_division`; rige la de la `0028`.
- **Puntos 2 y 3a:** pruebas en `pruebas-api/cultivos-reapertura-orden.api.prueba.ts`. El costo tardío del caso «X e Y
  cerrados con Z abierto» es una aplicación anotada en Y con fecha anterior a su división. El caso «Z ya abonado» ya lo
  cubría `cultivos-reapertura-devolucion.api.prueba.ts`.
- **Punto 3b:** los textos del aviso, con sus pruebas unitarias.
- **Punto 4:** `moduloDeOrigen` en `activo_puesto_en_uso` y la regla; pruebas en
  `contabilidad-hechos-cultivos-produccion` y `contabilidad-hechos-cultivos-plantacion-y-obras`. El rechazo de «quitar de
  uso» ya estaba probado en `activos-fijos-origen.api.prueba.ts`. La capitalización no cambió: el costo `de_otro_modulo` ya
  no llevaba partida.

### Respuesta del representante del usuario (2026-12-22): CU-5f, fecha del gasto de una compra anterior al inicio de la empresa

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Precisa dos decisiones que eran del representante: la 5 de «CU-CT: hallazgos de la revisión» (el aviso era el único control del costo duplicado) y la 1 de la respuesta a los hallazgos de la revisión de CU-9 (corregir el saldo inicial). Sale de los dos dictámenes y de leer el diseño y el código; el representante no ejecutó pruebas.

- «Compra anterior» es la de un documento emitido antes de la fecha de inicio de la **empresa** y registrado en el Libro de compras porque no estaba en el sistema anterior (C-U8-1). Vale para facturas, recibos y todo documento que hoy se pueda asignar.
- «Fecha de efecto» es la mayor entre la emisión y el inicio de la empresa. Ya la usan el Libro de compras, Cuentas por pagar y Activos fijos.
- «La transitoria» es `apertura_por_regularizar`.

| Asunto | Decisión | Configurable por empresa | Dónde |
|---|---|---|---|
| Fecha con que la compra anterior entra al ciclo o a la bolsa | **La fecha de efecto**; si ese mes ya cerró en Contabilidad o en Inventarios, el primer día abierto contado desde ella | Nada | CU-5f |
| Qué se rechaza | Pagos de Bancos, labores y rentas en especie de antes del inicio, **por su fecha real**, esté o no cerrado el mes | Nada | CU-5f |
| Cómo se evita contar dos veces lo que el ciclo ya traía | **Se pregunta antes de guardar** si el destino trae saldo inicial, y el servidor exige la respuesta | La respuesta que viene marcada | CU-5f |
| «Sí, ya está contado», con registro y partida | **Sí**, en paso propio | La misma clave y las cuentas | CU-5g (nuevo) |
| Corregir el saldo inicial de un ciclo que ya tiene cargos | **Sí**, con la carga abierta y si todavía no ha salido costo del ciclo | Nada | CU-9d (nuevo) |

**Cuándo se une CU-5f.** Con sus pruebas en verde y la revisión de Opus. Sus tres commits se unen juntos: sin la pregunta, el primero quitaría el único freno al costo duplicado. No pide otra validación de `contador-guatemala`, salvo que la revisión cambie la regla.

**Por qué**
- Asignar no crea un gasto: pasa al cultivo el que la compra ya registró. El costo debe llevar la misma fecha que ese gasto. Con la de emisión, los Q800.00 del ejemplo entrarían en la apertura y seguirían en el gasto de enero.
- Hoy se mueve la fecha y después se compara con el inicio. Por eso la misma compra se rechaza con enero abierto y se acepta con enero cerrado, y el mensaje dice «el saldo inicial ya lo cubre» sin saberlo. Un cierre puede cambiar la fecha, nunca si el gasto se acepta.
- Ese rechazo era, sin quererlo, el único freno al costo duplicado. Con la empresa y la contabilidad desde el mismo día, ningún control del cierre lo ve; por eso se pregunta antes de guardar. La pregunta sale solo en compras anteriores, así que no estorba el trabajo diario.
- Es el criterio del dueño: seguir a los especialistas, ser conservador con el impuesto, no tocar meses cerrados y bloquear solo cuando se rompe un control. A la transitoria va lo que solo el contador puede clasificar (P-2 = a del dueño, 2026-11-29).

**Resumen de los dictámenes**
- **`contador-guatemala`: lo de hoy es incorrecto; la fecha de efecto es correcta con ajustes.** Cambiar solo la fecha no basta: pide la pregunta en el mismo paso. Las labores, la renta y los pagos no tienen un documento que llegue tarde; su costo de antes del inicio va en el saldo inicial. La regla es igual en cualquier régimen de IVA e ISR; sin crédito fiscal cambia el monto. Citó leyes y normas desde copias no oficiales, por cotejar.
- **`arquitecto-de-datos`: fecha de efecto, regla fija y sin migración.** Primero se sube la fecha al inicio y después se pregunta por el día abierto, porque Contabilidad da por abierto un mes que no tiene. No se cambia `fechaDeAsignacion`, que también usan los repartos y la depreciación. Encontró que cambiar la fecha de inicio de la empresa no revisa los costos ya cargados.
- **Coinciden** en la fecha, en que es fija, en rechazar labores y rentas, y en guardar la emisión en `fecha_del_origen`. Lo que dicen del código se comprobó leyéndolo.
- **Diferencias, y quién manda:**

| Punto | Contador | Arquitecto | Queda |
|---|---|---|---|
| Costo que el ciclo ya traía | Pregunta que el servidor exige | Basta el aviso | **La pregunta.** Manda el contador: es doble conteo, y el aviso sale cuando ya se guardó |
| Pago de Bancos anterior al inicio | Se rechaza | Se acepta con aviso, si el contador lo confirma | **Se rechaza.** Manda el contador; el arquitecto se lo dejó |
| «Sí, ya está contado» | Completo en CU-5f o, si se parte, antes del primer cliente | No lo trata | **CU-5g, con el mismo plazo.** Lleva tabla y partida sin diseñar, y el programador no las adivina |
| INV-5d (causa al descartar) | Antes o junto; si no, preguntar siempre en la línea apartada | Antes | **CU-5f no espera** y usa la salida del contador: preguntar siempre |
| Cambio de la fecha de inicio | Revisarlo | Paso aparte, con migración | **Paso aparte, CU-9d.** Manda el arquitecto en lo técnico |
| Casos de prueba | Inicio el 01/01/2027 | Inicio el 01/01/2026 | Montos y fechas del contador, con los casos que agregó el arquitecto |

**1. La fecha. Fija y sin migración.** Orden dentro de `PreparadorDeAsignacion.preparar`, después de permisos, destino, rubro y origen bloqueado:

```text
inicio   = fecha de inicio de la empresa (puede no tener)
anterior = hay inicio y la fecha del origen es menor que inicio

1. Pago de Bancos y anterior                             -> movimiento_anterior_al_inicio
2. Reglas de §3.4, como hoy (saldo, concepto, jornales, localidad)
3. Compra anterior, toca preguntar y falta la respuesta  -> compra_anterior_sin_respuesta
4. efecto = inicio si es anterior; si no, la fecha del origen
5. fecha  = fechaDeAsignacion con efecto, el cierre del ciclo y primerDiaAbierto(efecto)
6. fecha_del_origen = la fecha del origen, sin mover
```

- `fechaDeEfecto(fecha, fechaDeInicio)` es una función pura nueva en `servidor/src/modulos/core/compartido/dominio/fecha-de-efecto.ts`; sin fecha de inicio devuelve la misma fecha. Cultivos la usa ya; los demás módulos la adoptan cuando se toquen.
- Se quita `exigirDespuesDelInicio` de `destino-de-asignacion.ts` y sus dos llamadas (asignación y renta).
- `exigirHechoAnteriorAlOcupanteNuevo` sigue comparando la emisión.
- Vale igual para el ciclo y para la bolsa. El número es del año de la fecha del costo.
- La fecha puede quedar antes de la siembra (costo de preparación). Si la carga se prepara antes del inicio, queda futura; si se anula antes de ese día, la anulación lleva esa misma fecha, como ya hace `AnularAsignacion`.
- No cambian `fechaDeAsignacion`, `AnularAsignacion`, los eventos, las reglas de Contabilidad, los repartos, la depreciación ni las divisiones.

**2. Lo que se rechaza por su fecha real, con el mes abierto o cerrado. Fijo.**

| Hecho | Cuándo | Error |
|---|---|---|
| Pago de Bancos | Su fecha es menor que el inicio. La bandeja y los reportes dejan de ofrecerlo | `movimiento_anterior_al_inicio` (422), nuevo |
| Renta en especie | El último día del mes es menor que el inicio | `renta_anterior_al_inicio` (422), nuevo |
| Labor | Igual que hoy; solo cambia el mensaje | `FechaDeLaborInvalida` |

- **Renta del mes que contiene el inicio** (por ejemplo, inicio el 15/01/2027): se acepta. Su fecha es la mayor entre la que calcula `fechaContableDeRenta` y el inicio; después, el primer día abierto. Sale el aviso `renta_del_mes_de_inicio`, solo si la empresa no empezó un día 1.
- Lo fechado entre el inicio de la empresa y el de la contabilidad sigue como está (regla A/B/C).

**3. La pregunta. La exige el servidor.**
- Toca preguntar cuando la compra es anterior y se cumple al menos una de estas dos:
  1. **El destino trae saldo inicial:** el ciclo tiene `saldo_inicial_en`. En la bolsa, y en un ciclo nacido de una división sin saldo propio, basta que lo tenga algún ciclo de la localidad, abierto o cerrado.
  2. **La línea está apartada en Inventarios** (`inventarios.descartes_de_lineas` con `vigente`), aunque el ciclo no traiga saldo: su costo puede estar en el saldo inicial de la bodega. INV-5d lo precisa con la causa del descarte.
- Se pregunta aunque la compra sea posterior al corte del saldo: la ventana muestra el corte y basta responder «No, faltaba».
- La solicitud lleva `faltabaEnElSaldoInicial` (booleano, `false` si no viene). Si toca preguntar y no es `true`, responde `compra_anterior_sin_respuesta` (422), sin montos, y no guarda nada. Si no toca, se ignora.
- «No, faltaba» guarda. «Sí, ya está contado» y «No sé» no guardan: la línea sigue en la bandeja. Hasta CU-5g, el «Sí» pide avisar al contador, porque el gasto sigue en el mes y se deduciría dos veces.
- Si solo una parte estaba contada, se escribe en el monto lo que faltaba y se responde «No, faltaba»; el resto queda por asignar.
- La respuesta no se guarda aparte: la asignación ya dice quién y cuándo, y sin ese «No, faltaba» no existiría. Si fue un error, se anula y la línea vuelve a la bandeja.
- **Lectura nueva:** `GET /cultivos/por-asignar/saldo-inicial?cicloId=…` o `?localidadId=…`, uno de los dos. Permiso `cultivos.asignaciones.crear` y, en el caso de uso, `cultivos.costos.ver`. Responde `{ saldo: { fechaDeCorte, total, renglones: [{ rubroId, monto }], ciclos } | null, faltaCargarlo }`. La ventana y el servidor usan la misma consulta.
  - En un ciclo con saldo propio, `fechaDeCorte` es `saldo_inicial_en` y `ciclos` es 1. En los otros casos se suman los ciclos de la localidad con saldo y `fechaDeCorte` va nula.
  - `total` y `renglones` son las filas `saldo_inicial` del auxiliar, netas de sus contrarias.
  - `faltaCargarlo` es verdadero si el ciclo no tiene saldo, no nació de una división, su siembra (real o, si no hay, planeada) es anterior al inicio y la carga sigue abierta.

**4. Bandeja, ventana, reportes y avisos**
- **Bandeja:** cada línea trae `anteriorALaFechaDeInicio` y `apartadaEnInventarios`, y la respuesta trae `fechaDeInicio`. El filtro de fechas muestra la línea si cae en el rango la fecha de la compra **o** la de efecto.
- **«Líneas del período sin asignar»** («Cultivos en proceso al cierre» y rentabilidad) usa solo la de efecto, que es el mes donde está el gasto. La columna «Fecha» sigue mostrando la de la compra.
- **Tarjeta de la bandeja:** insignia «Anterior a la fecha de inicio». Si además es «Sin factura», la insignia sigue siendo esa y la fecha dice «20/12/2026 (anterior a la fecha de inicio)».
- **Ventana:** si el destino trae saldo, siempre se ve con cuánto empezó, también en compras posteriores y pagos de Bancos; sirve para el flete de diciembre con factura de enero. Si sale la pregunta, esa línea no se repite. Sin respuesta, «Asignar» queda apagado. Al cambiar el ciclo o la localidad se vuelve a leer el saldo y la respuesta regresa a la de la clave.
- **Tarjeta de la asignación:** «Fecha del documento» junto a «Fecha del costo», solo si son distintas y no es renta.
- **Avisos al guardar:** `compra_anterior_al_inicio` sale siempre en estas compras, con la emisión en `fechaOriginal`. Ahí reemplaza a `fecha_movida_a_periodo_abierto` y a `origen_anterior_al_inicio`, para no repetir. Este último y su clave quedan para lo fechado entre el inicio de la empresa y el de la contabilidad, y para la depreciación, como hoy.

**5. Textos de pantalla** (fechas en dd/mm/aaaa, con `enDiaMesAnio` en el servidor)

| Dónde | Texto |
|---|---|
| Pregunta, a un ciclo | «Esta compra es del 20/12/2026, antes de que la empresa empezara en Arrancar (01/01/2027). El ciclo empezó con Q25,000.00 al 31/12/2026, de ellos Q1,500.00 en Fletes. ¿Este gasto ya está contado ahí?» Lo del rubro sale solo si ese rubro tiene saldo |
| Pregunta, a la bolsa | «Esta compra es del 20/12/2026, antes de que la empresa empezara en Arrancar (01/01/2027). En esta localidad hay 2 ciclos que empezaron con saldo inicial, Q40,000.00 en total. ¿Este gasto ya está contado en alguno?» |
| Pregunta, línea apartada y destino con saldo | Antes de la pregunta se agrega: «Además, la línea se apartó en «Por recibir» de Inventarios: revise también el saldo inicial de la bodega.» |
| Pregunta, línea apartada y destino sin saldo | «Esta compra es del 20/12/2026, antes de que la empresa empezara en Arrancar (01/01/2027), y la línea se apartó en «Por recibir» de Inventarios. ¿Su costo ya está contado en el saldo inicial de la bodega?» |
| Opciones | «No, faltaba: cárguelo al ciclo» (en la bolsa, «No, faltaba: cárguelo a la bolsa común»), «Sí, ya está contado: no lo cargue otra vez» y «No sé: dejarlo pendiente» |
| Ayuda de la pregunta | «Si solo una parte estaba contada, escriba en el monto lo que faltaba. Si era de una siembra que ya se vendió antes del inicio, no lo cargue a otro ciclo: queda como gasto.» |
| Al marcar «Sí» | «No lo cargue: contaría dos veces. Avise a su contador para que lo saque del gasto. Si la factura también estaba en el libro de compras anterior, pida que la quiten de este: su IVA y su deuda quedarían dos veces.» |
| Al marcar «No sé» | «La compra se queda en la bandeja. Pregunte a quien cargó el saldo inicial del ciclo.» |
| Falta responder | «Responda si el gasto ya está contado en el saldo inicial.» |
| Destino con saldo, sin pregunta | «Este ciclo empezó con Q25,000.00 al 31/12/2026, de ellos Q1,500.00 en Fletes.» |
| Ciclo que empezó antes, sin saldo y con la carga abierta (`faltaCargarlo`) | «Este ciclo empezó antes del 01/01/2027 y no tiene saldo inicial. Si ya llevaba costos, cárguelos primero: después de este cargo el sistema ya no los admite.» No bloquea y se quita con CU-9d |
| `compra_anterior_sin_respuesta` | «Esta compra es de antes del inicio de la empresa (01/01/2027): diga si el gasto ya está contado en el saldo inicial.» |
| `compra_anterior_al_inicio` | «La compra es del 20/12/2026, antes del inicio de la empresa: el costo quedó con fecha del 01/01/2027.» Con el mes cerrado: «La compra es del 20/12/2026, antes del inicio de la empresa, y el mes de inicio ya cerró: el costo quedó con fecha del 01/02/2027.» |
| `movimiento_anterior_al_inicio` | «Este pago es de antes del inicio de la empresa (01/01/2027). Su costo va en el saldo inicial del ciclo, no como asignación.» |
| `renta_anterior_al_inicio` | «La renta de 12/2026 es de antes del inicio de la empresa (01/01/2027). Su costo va en el saldo inicial del ciclo, no como renta.» |
| `renta_del_mes_de_inicio` | «La empresa empezó el 15/01/2027, a medio mes: anote solo la renta que no esté en el saldo inicial del ciclo. Si registró de más, anúlela y regístrela otra vez.» |
| Labor anterior al inicio | «Esta labor es de antes del inicio de la empresa (01/01/2027). Su costo va en el saldo inicial del ciclo, no como labor.» |

**6. Predeterminado, configurable y fijo**
- **Predeterminado:** la pregunta sin marcar, como recomendó el contador.
- **Configurable por empresa:**
  - `cultivos.asignaciones.respuesta_en_compra_anterior`, clave nueva: `ninguna` (predeterminado, obliga a elegir) o `faltaba`; CU-5g agrega `ya_contado`. Niveles empresa e instalación (§10.4) y `publica`. Etiquetas: «Sin marcar: hay que elegir» y «No, faltaba». Solo marca la opción: la pregunta siempre se ve, se puede cambiar y el servidor la exige igual.
  - `cultivos.asignaciones.avisar_origen_anterior_al_inicio`, la fecha contable de la renta y las cuentas por el enlace de los roles, como hoy.
- **Fijo:** la fecha de efecto, comparar siempre la fecha real, los tres rechazos y exigir la respuesta. No lo impone una ley: es consistencia contable. Con otra fecha, el gasto y el costo quedarían en meses distintos o dentro de la apertura; sin la respuesta, el mismo costo contaría dos veces sin que nadie lo vea. El aviso de la fecha tampoco se apaga, porque dice qué quedó guardado.
- Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención.

**7. Casos de prueba**

*Datos comunes.* La empresa y la contabilidad empiezan el 01/01/2027. El ciclo empezó con Q25,000.00 al 31/12/2026, de ellos Q1,500.00 en Fletes. Factura de flete del 20/12/2026 por Q896.00 (Q800.00 más Q96.00 de IVA con crédito fiscal), registrada el 08/01/2027. Hoy es el 20/01/2027 y enero está abierto, salvo que el caso diga otra cosa. En las pruebas de API la fecha de hoy se fija con `vi.useFakeTimers({ toFake: ['Date'], now: … })`, como en `contabilidad-impresion-de-libros.api.prueba.ts`.

*Fecha*

| # | Caso | Debe quedar |
|---|---|---|
| 1 | Al ciclo, con «No, faltaba» | Fecha 01/01/2027 y `fecha_del_origen` 20/12/2026; ciclo en Q25,800.00 y saldo inicial en Q25,000.00; número de 2027; aviso `compra_anterior_al_inicio`, sin `fecha_movida_a_periodo_abierto` ni `origen_anterior_al_inicio` |
| 2 | Enero cerrado solo en Contabilidad, solo en Inventarios y en los dos | 01/02/2027 en los tres, con el texto de mes cerrado. Con Contabilidad cerrada hasta enero e Inventarios hasta febrero, 01/03/2027 |
| 3 | Emitida el 28/12/2026, el 31/12/2026, el 01/01/2027 y el 05/01/2027 | Las dos primeras, 01/01/2027. Las otras, su propia fecha, sin pregunta ni aviso |
| 4 | A la bolsa común, sin ciclos con saldo en la localidad; hoy es 10/02/2027 y enero sigue abierto | Fecha 01/01/2027. La bolsa tiene Q0.00 al 31/12/2026 y Q800.00 al 31/01/2027. El reparto de diciembre responde `bolsa_sin_saldo`; el de enero reparte los Q800.00 |
| 5 | Empresa sin fecha de inicio | 20/12/2026, sin pregunta ni aviso, como hoy |
| 6 | Factura registrada y asignada el 22/12/2026, antes del inicio | Fecha 01/01/2027. Si se anula ese mismo día, la anulación lleva 01/01/2027 y el ciclo vuelve a Q25,000.00 |
| 7 | El caso 1, anulado el 20/01/2027 | Fila de −Q800.00 con `fecha` 20/01/2027 y `fecha_del_hecho` 01/01/2027; ciclo en Q25,000.00; la línea vuelve a la bandeja con Q800.00 |
| 8 | Ciclo sembrado el 10/01/2027, sin saldo inicial | Fecha 01/01/2027, sin pregunta; ciclo en Q800.00 |

*Pregunta*

| # | Caso | Debe quedar |
|---|---|---|
| 9 | Sin `faltabaEnElSaldoInicial`, o en `false` | `compra_anterior_sin_respuesta`; no queda asignación, fila del auxiliar, evento ni número usado |
| 10 | Q100.00 con la respuesta | Ciclo en Q25,100.00 y Q700.00 por asignar |
| 11 | A la bolsa: un ciclo de la localidad trae saldo, abierto o cerrado; después, solo lo trae uno de otra localidad | La exige; no la exige |
| 12 | Ciclo nacido de una división del 15/01/2027, con saldo en el de origen | Con enero abierto, `movimiento_anterior_a_la_division`, como hoy. Con enero cerrado, la exige |
| 13 | El saldo inicial del ciclo se quitó | No la exige |
| 14 | Línea apartada en Inventarios, a un ciclo sin saldo | La exige |
| 15 | Compra o pago de Bancos del 05/01/2027, al ciclo con saldo | No la exige; si llega el campo, se ignora |
| 16 | Clave en `ninguna` y en `faltaba` | La ventana abre sin marcar o con «No, faltaba» marcada; la API la exige en las dos |

*Fechas reales.* Los casos 17, 18 y 21 se prueban con enero abierto y con enero cerrado, y no queda nada guardado.

| # | Caso | Debe quedar |
|---|---|---|
| 17 | Pago de Bancos del 22/12/2026 por Q300.00 | `movimiento_anterior_al_inicio`; no sale en la bandeja ni en los reportes. Si el ciclo no lo traía, su saldo inicial debe ser Q25,300.00 |
| 18 | Renta de diciembre de 2026, 2 quintales a Q175.00 (Q350.00) | `renta_anterior_al_inicio`. Su saldo inicial debe ser Q25,350.00 |
| 19 | Renta de enero de 2027, registrada el 10/02/2027 con enero abierto | 31/01/2027; con `primer_dia`, 01/01/2027. Sin `renta_del_mes_de_inicio` |
| 20 | Empresa desde el 15/01/2027; renta de enero, 1 quintal a Q175.00 | 31/01/2027 si se registra el 10/02/2027, 20/01/2027 si se registra ese día y 15/01/2027 con `primer_dia`. Siempre con `renta_del_mes_de_inicio` |
| 21 | Labor del 28/12/2026, 10 jornales a Q125.00 (Q1,250.00) | Rechazada con el mensaje nuevo. Su saldo inicial debe ser Q26,250.00 |
| 22 | Empresa desde el 01/07/2026, contabilidad desde el 01/01/2027 y pago de Bancos del 10/10/2026 | Se acepta con su fecha, como hoy, y con `origen_anterior_al_inicio` |

*Asientos, por la API y con PostgreSQL*

| # | Caso | Debe quedar |
|---|---|---|
| 23 | El caso 1, con la apertura armada antes y después de asignar | Compra al 01/01/2027: Debe gasto 800.00 e IVA crédito fiscal 96.00; Haber Proveedores 896.00. Costo al 01/01/2027: Debe cultivos en proceso 800.00; Haber gasto 800.00. El gasto queda en 0.00 y la apertura lleva Q25,000.00 de cultivos en proceso |
| 24 | El mismo, con un pequeño contribuyente | Costo de Q896.00: Debe cultivos en proceso 896.00; Haber gasto 800.00 e IVA no acreditable 96.00 |
| 25 | Enero cerrado, asignada el 15/02/2027 | Partida del 01/02/2027. Gasto: +800.00 en enero, −800.00 en febrero, 0.00 en el año |
| 26 | Empresa y contabilidad desde el 01/12/2026, compra del 20/11/2026, diciembre cerrado, asignada el 15/01/2027 | Costo y partida del 01/01/2027; Haber otros ingresos 800.00 |
| 27 | Empresa desde el 01/07/2026, contabilidad desde el 01/01/2027, compra del 20/06/2026 registrada en julio | Costo del 01/07/2026. Asignada antes de armar la apertura: sin partida, y la apertura al 31/12/2026 trae los Q800.00. Asignada después, con la compra recogida por la apertura: partida del 01/01/2027, Debe cultivos en proceso 800.00, Haber la transitoria 800.00 |

*Bandeja, permisos y cliente*

| # | Caso | Debe quedar |
|---|---|---|
| 28 | Rango de diciembre de 2026 y rango de enero de 2027 | En la bandeja, la línea sale en los dos con su marca. En «Líneas del período sin asignar», solo en enero |
| 29 | Usuario sin `cultivos.costos.ver`; ciclo de una localidad que no ve | 403 al leer el saldo y al asignar; 404 |
| 30 | Ventana | Sin respuesta no deja asignar y dice qué falta; «Sí» y «No sé» no mandan nada; cambiar el destino relee el saldo y regresa la respuesta a la de la clave; «Fecha del documento» sale solo si es distinta |

- **Dónde va cada una:** en unidad, 1 a 3, 5 a 10, 13 a 15 y 17 a 22. En `cultivos-compra-anterior-al-inicio.api.prueba.ts` (nuevo), 1, 2 con Inventarios cerrado, 4, 9, 11, 12, 14, 16 a 18, 28 y 29. En `contabilidad-hechos-compra-anterior.api.prueba.ts` (nuevo), 23 a 27. En el cliente, 16 y 30.
- Los casos 2, 17 y 18 deben fallar si se vuelve a comparar con el inicio la fecha ya movida.
- **Prueba que cambia:** «rechaza un costo anterior a la fecha de inicio de la empresa», en `casos-uso-de-asignaciones.prueba.ts`. La línea del 20/05/2026 con inicio el 01/06/2026 ahora se acepta, con fecha 01/06/2026 y `fechaDelOrigen` 20/05/2026.
- `contabilidad-hechos-costo-asignado.api.prueba.ts` debe seguir pasando sin cambios: sus documentos son posteriores al inicio de la empresa.

**8. Pasos nuevos.** **CU-5f**, **CU-5g** y **CU-9d** están en la tabla de §16, con su alcance, sus pruebas y quién los diseña.

- **CU-9c:** también antes del primer cliente que use Cultivos; se programa después de CU-9d.
- **INV-5d** (`diseno-inventarios.md`): el plazo pasa a «antes del primer cliente que use Inventarios o Cultivos». Se agrega: «reemplaza la pregunta que CU-5f hace en toda línea apartada: con «Ya está en los saldos iniciales» no se ofrece ni se acepta, con «Es un gasto» sigue la regla de CU-5f, y en los descartes sin causa la pregunta sigue».

**9. Otros textos por corregir**
- **Este diseño, al programar CU-5f:** §3.4 («Fecha de la asignación»), §5.11 (`fecha` y `fecha_del_origen`), §6.4 (`AsignarCosto` y `ListarPorAsignar`), §6.5 («Fecha»), §7 (`fecha-de-asignacion.ts` recibe la fecha de efecto), §10.3 (errores y avisos), §10.4 (la clave) y §11 (la ruta). §3.4, «Qué líneas del libro se pueden asignar», cambia con INV-5d.
- **Con enlace aquí:** la decisión 5 de «CU-CT: hallazgos de la revisión» y la decisión 1 de la respuesta a los hallazgos de la revisión de CU-9.
- **`diseno-contabilidad.md`:** el pendiente de Cultivos de la respuesta de CT-ORI-d sobre compras anteriores queda respondido, con enlace aquí.
- **`docs/PLAN.md`:** bitácora. **`docs/DONDE-QUEDAMOS.md`:** en lo obligatorio antes del primer cliente que use Cultivos, CU-5f, CU-5g, CU-9d y CU-9c.

**10. Pendientes que no frenan**
- `contador-guatemala`: cotejar con el texto oficial el Decreto 10-2012 (arts. 23 e y 52), la Ley del IVA (arts. 18 y 20), el Código de Comercio (art. 373) y la NIIF para las Pymes (2.36, 13.5 y 10.21). Mientras tanto no se citan en pantalla.
- `arquitecto-de-datos`, divisiones: con el mes cerrado, la guarda de la división y el reparto del costo tardío (CU-6e) miran la fecha ya movida. Una compra de antes de la división puede entrar al ciclo nuevo o quedarse entera en el de origen. Pasa con cualquier compra, no solo con las anteriores al inicio.
- `arquitecto-de-datos`, al diseñar CU-9d: si el Libro de compras también debe revisar las compras ya registradas cuando cambia la fecha de inicio.

**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo legal entre los especialistas.

### CU-5de: diseño de datos (2026-12-22)

Diseño de `arquitecto-de-datos` para la fila CU-5de de §16. Lleva a la base lo que dejó pendiente la respuesta del representante del
2026-12-14 («CU-5dc corregido», decisiones 2, 3 y 5 y «Cambios de datos»), con la tercera corrección de CU-7, que permite una renta en
cada corte. No cambia nada de lo decidido. Donde hay que elegir algo nuevo se dice la opción tomada y la pregunta queda en el
apartado 15; ninguna frena el paso.
El SQL se probó en una base temporal con todas las migraciones de hoy (Cultivos hasta la `0061` y Parcelas hasta la `0006`,
PostgreSQL 16.15), ya borrada. Lo comprobado ahí lleva «(probado)». No se escribió código ni se corrieron las pruebas de la app.
#### 1. En breve
- **Cultivos, migración `0062`.** Cada renta guarda lo pactado al devengarla: forma, periodicidad, porcentaje y unidad. Con eso la
  base exige el ciclo cuando la renta depende de la cosecha.
- **El único no puede ser `(contrato_id, ciclo_id)` a secas.** Rechazaría la renta por corte que CU-7 ya permite (café en tres
  cortes); la respuesta del 2026-12-14 ya lo preveía («o por corte cuando exista CU-7»). Se agrega la marca `una_vez_por_ciclo`,
  que solo llevan las rentas que de verdad son una por ciclo, y el único rige sobre ellas.
- **Parcelas, migración `0007`.** El contrato suma `articulo_id` y `unidad_de_especie_id`, los dos opcionales y con llave a
  Inventarios. El producto y la unidad escritos siguen ahí.
- **Al devengar**, el artículo se compara con el del contrato, y la unidad, por su identificador. Si el contrato no los tiene, todo
  se compara como hoy.
- **Configuración nueva:** `parcelas.contratos.pedir_articulo` = `opcional` (predeterminado) | `obligatorio` | `no_pedir`.
- **No cambian** la RLS, los privilegios, los permisos, los eventos ni las partidas contables.
- Las pantallas van en un paso nuevo, **CU-5dec**, en la misma tanda (apartado 16).
#### 2. Lo encontrado en el código y en la base
| # | Hallazgo | Consecuencia en el diseño |
|---|---|---|
| 1 | Solo `RegistrarRentaEnEspecie` inserta rentas en `asignaciones`; ninguna función SQL lo hace. Los ajustes del cierre van en `ajustes_de_renta_al_cerrar` | Las columnas nuevas se llenan en un solo lugar |
| 2 | Con `a_la_cosecha`, el porcentaje se devenga una vez por ciclo solo mientras no hay cosechas. Con cosecha se devenga en cada mes o corte, y lo cuida el tope duro | El único es parcial, con la marca |
| 3 | Con la cantidad o el valor unitario nulos, `asignaciones_datos_de_renta` da nulo y deja pasar la fila (probado). La app no llega ahí: el dominio valida antes | El check se rehace con `coalesce(…, false)` |
| 4 | Con renta devengada, el contrato todavía se puede editar: el porcentaje y la unidad cambian sin que nada avise | La renta guarda su copia de lo pactado |
| 5 | `avisoDeUnidadDistinta` compara textos sin tildes ni mayúsculas: «quintales» y «Quintal» dan aviso aunque sean lo mismo | Con el artículo no basta: la unidad también necesita su llave (P-1) |
| 6 | `existeRentaVigente` y `cantidadDevengadaEnPeriodo` no filtran por origen, así que no usan `asignaciones_renta_unica`. Las llaves al contrato y al artículo tampoco tienen un índice que les sirva. Las cuatro recorren la tabla entera (probado) | Dos índices nuevos |
| 7 | Un check violado (`23514`) no se traduce: sale como error 500 | El dominio repite cada regla antes de insertar |
| 8 | Unos comentarios dicen que la cantidad va «en la unidad del contrato» y otros «en la unidad base» | Las dos cosas son ciertas, según la forma de renta. La columna `unidad` lo deja escrito y se corrigen los comentarios |
| 9 | Al cerrar un ciclo sin rentas devengadas, `principalDelCultivo` toma el primer producto principal que encuentra, sin mirar el destino del ciclo, aunque un cultivo puede tener uno por destino. Si toma el de otro destino no encuentra cosecha, la cuenta da cero y esa renta no se devenga (leído en el código, no probado) | Se corrige en el paso 6 con la regla que ya usa la cosecha |
| 10 | Base de desarrollo: 0 asignaciones, 0 contratos y 0 artículos | El relleno es teórico; igual queda escrito y probado |
#### 3. Opciones y elección
| Tema | Opción elegida | Descartadas |
| Cómo sabe la base que la renta depende de la cosecha | Copiar en la renta la forma y la periodicidad | Un sí/no «depende de la cosecha»: no dice por qué ni sirve en pantalla. Una llave al contrato con la forma y `on update cascade`: editar el contrato reescribiría rentas ya hechas. Un disparador que lea el contrato: miraría el de hoy, no lo que se pactó |
| El único por ciclo | La marca `una_vez_por_ciclo` y un único parcial sobre ella | Un único en todo porcentaje, o en todo `a_la_cosecha`: rechaza los cortes de CU-7. Ligar la renta a una cosecha: el tope es sobre lo acumulado, y una renta puede cubrir varios cortes |
| La unidad del contrato | `unidad_de_especie_id` opcional, junto al texto | Solo `articulo_id`: la unidad seguiría dependiendo del texto. Obligar a pactar en la unidad base del artículo: cambia lo que dice el papel |
| Con qué se compara el artículo | Con el del contrato; sin él, con la última renta vigente, como hoy | Solo con el del contrato: los contratos sin artículo perderían el control que ya tienen |
| De Parcelas a Inventarios | `usaTablasDe: ['inventarios']`, como dice la respuesta | `dependeDe`: obligaría a encender Inventarios para usar Parcelas. El mediador: no da llave |
Copiar lo pactado sigue dos precedentes: `parcelas.cuotas_de_renta` (`0006`) y el porcentaje que guarda el cierre (`0054`), pedido
por contador y agrónomo como pista de auditoría.
#### 4. `cultivos.asignaciones` (migración `0062`)
Columnas nuevas, junto a las demás de la renta. En las compras y los movimientos, las cuatro primeras son nulas y la marca es falsa.
| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `forma_de_renta` | text | sí | Copia del contrato: `especie_cantidad` o `especie_porcentaje` |
| `periodicidad` | text | sí | Copia del contrato, con su misma lista |
| `porcentaje_de_cosecha` | numeric(5,2) | sí | Copia del contrato; solo en `especie_porcentaje` |
| `unidad_id` | uuid | sí | La unidad de Inventarios de `cantidad`: en `especie_cantidad`, la del contrato (nula si solo tiene texto); en porcentaje, la base del artículo. Llave `asignaciones_unidad_fk (unidad_id, empresa_id)` a `inventarios.unidades` y su índice `asignaciones_unidad_idx` |
| `unidad` | text | sí | La unidad en que está escrita `cantidad`, y por la que se da `valor_unitario`. En `especie_cantidad`, la del contrato; en `especie_porcentaje`, el nombre de la unidad base del artículo. De 1 a 40 caracteres, sin espacios en los extremos (el nombre de la unidad se recorta al copiarlo) |
| `una_vez_por_ciclo` | boolean | no | `default false`. Verdadera si, al devengar, la renta era en porcentaje, la empresa usaba `a_la_cosecha` y el ciclo aún no tenía cosechas |
Restricciones:
| Nombre | Qué exige |
|---|---|
| `asignaciones_datos_de_renta` (se rehace con el mismo nombre: lo busca una prueba de API) | Una renta lleva contrato, artículo, mes en día 1, y cantidad y valor mayores que cero. Si está vigente, también forma, periodicidad y unidad. Los demás orígenes no llevan nada de eso |
| `asignaciones_forma_de_renta_valida`, `asignaciones_periodicidad_valida` | Las listas cerradas |
| `asignaciones_porcentaje_de_la_renta` | El porcentaje va con `especie_porcentaje`, y solo con ella; mayor que 0 y hasta 100 |
| `asignaciones_unidad_valida` | `textoRecortado(unidad, 40)` |
| **`asignaciones_ciclo_de_la_renta`** | El «ciclo obligatorio»: una renta vigente en porcentaje o `por_cosecha` lleva ciclo |
| `asignaciones_una_vez_por_ciclo_valida` | La marca exige porcentaje y ciclo |
Las rentas **anuladas** quedan fuera de dos reglas (la copia obligatoria y el ciclo), porque puede haber anuladas de antes que no las
cumplen y ya no se pueden corregir.
```sql
-- asignaciones_datos_de_renta
coalesce(
  origen = 'renta_en_especie' and contrato_id is not null and mes is not null and extract(day from mes) = 1
  and cantidad > 0 and articulo_id is not null and valor_unitario > 0
  and (estado = 'anulada' or (forma_de_renta is not null and periodicidad is not null and unidad is not null)), false)
or (origen <> 'renta_en_especie' and contrato_id is null and mes is null and cantidad is null and articulo_id is null
  and valor_unitario is null and forma_de_renta is null and periodicidad is null and unidad is null and unidad_id is null)
-- asignaciones_forma_de_renta_valida
forma_de_renta is null or forma_de_renta in ('especie_cantidad', 'especie_porcentaje')
-- asignaciones_periodicidad_valida
periodicidad is null
or periodicidad in ('mensual', 'bimestral', 'trimestral', 'semestral', 'anual', 'por_cosecha', 'unica')
-- asignaciones_porcentaje_de_la_renta
coalesce(forma_de_renta = 'especie_porcentaje', false) = (porcentaje_de_cosecha is not null)
and (porcentaje_de_cosecha is null or (porcentaje_de_cosecha > 0 and porcentaje_de_cosecha <= 100))
-- asignaciones_ciclo_de_la_renta
estado = 'anulada' or ciclo_id is not null
or not coalesce(forma_de_renta = 'especie_porcentaje' or periodicidad = 'por_cosecha', false)
-- asignaciones_una_vez_por_ciclo_valida
not una_vez_por_ciclo or (ciclo_id is not null and coalesce(forma_de_renta = 'especie_porcentaje', false))
```
Índices nuevos:
| Índice | Para qué |
| Único `asignaciones_una_vez_por_ciclo (contrato_id, ciclo_id) where estado = 'vigente' and una_vez_por_ciclo` | El único que pide la fila |
| `asignaciones_contrato_idx (contrato_id, mes) where contrato_id is not null` | Las dos consultas del hallazgo 6 y la llave al eliminar un contrato (cuenta también las anuladas) |
| `asignaciones_articulo_idx (articulo_id) where articulo_id is not null` | La llave al eliminar un artículo |
`asignaciones_renta_unica` (contrato, mes y destino) sigue igual: es la que cuida los cortes.
**El único nunca rechaza algo que el dominio acepta.** Una renta solo se marca cuando el dominio ya comprobó que el contrato no tiene
otra vigente en ese ciclo. Casos comprobados:
| Caso | Resultado |
| Dos rentas marcadas en el mismo ciclo, en meses distintos | Se rechaza la segunda (probado) |
| Primera renta marcada y las siguientes sin marca, porque ya hay cosecha | Pasan (probado) |
| Anular la marcada y volver a devengar | Pasa (probado) |
| Dos sesiones a la vez, sin el candado del contrato | La segunda espera y se rechaza (probado) |
#### 5. `parcelas.contratos` (migración `0007`)
| `articulo_id` | uuid | sí | Llave `contratos_articulo_fk (articulo_id, empresa_id)` → `inventarios.articulos (id, empresa_id)`, `no action`. Solo en las dos formas en especie |
| `unidad_de_especie_id` | uuid | sí | Llave `contratos_unidad_de_especie_fk (unidad_de_especie_id, empresa_id)` → `inventarios.unidades (id, empresa_id)`, `no action`. Solo en `especie_cantidad` |
-- contratos_articulo_de_la_especie
articulo_id is null or coalesce(forma_de_renta in ('especie_cantidad', 'especie_porcentaje'), false)
-- contratos_unidad_de_la_especie
unidad_de_especie_id is null or coalesce(forma_de_renta = 'especie_cantidad', false)
Índices `contratos_articulo_idx (articulo_id) where articulo_id is not null` y `contratos_unidad_de_especie_idx
(unidad_de_especie_id) where unidad_de_especie_id is not null`.
La llave compuesta con la empresa impide apuntar a un artículo o una unidad de otra (probado). Un artículo o una unidad ligados a un
contrato no se eliminan, aunque quien los borra no vea la localidad del contrato (probado): se quitan del contrato o se inactivan.
Borrar la empresa entera sigue funcionando (probado).
**`producto` y `unidad_de_especie` se quedan y siguen siendo obligatorios.** Son lo que dice el papel, los copian las cuotas y sirven
cuando no hay Inventarios.
Las reglas al registrar y editar van en un archivo nuevo, `aplicacion/casos-uso/contratos/especie-del-contrato.ts`:
```ts
especieDelContrato(dependencias, operador, { datos, anterior }):
  Promise<Pick<RentaDeContrato, 'articuloId' | 'unidadDeEspecieId' | 'unidadDeEspecie'>>
`anterior` es el contrato como estaba (nulo al registrar). Lo que devuelve reemplaza esos tres datos antes de `Contrato.registrar` o
`contrato.corregir`. `EditarContrato.ejecutar` está en el límite de 25 líneas: la llamada va junto a la de la contraparte, en una
función privada.
| Caso | Qué hace |
| La renta no es en especie | No lee nada; los dos campos quedan nulos |
| Artículo o unidad **igual** al que ya tenía | Lo conserva sin mirar Inventarios, aunque esté inactivo o el módulo apagado. La unidad conserva también su texto |
| Artículo o unidad **nuevo o distinto** | Exige Inventarios activo (`requiere_inventarios`), y que exista y esté activo (`eleccion_de_inventarios_invalida`) |
| Unidad nueva o distinta | Además, `unidad_de_especie` pasa a ser el nombre de la unidad o, si tiene más de 30 caracteres, su símbolo. Se ignora el texto recibido |
| Sin unidad de Inventarios | El texto es obligatorio, como hoy |
| `pedir_articulo` = `obligatorio` | Exige el artículo y, en `especie_cantidad`, también la unidad (`falta_elegir_de_inventarios`). Solo con Inventarios activo y en los contratos que Cultivos devenga: recibidos, en especie y que no sean aparcería |
Editar el artículo de un contrato con renta devengada se acepta: cada renta conserva el suyo.
#### 6. Cómo se compara al devengar
**Artículo.** Se compara con el del contrato; si no tiene, con el de la renta vigente más reciente, como hoy.
| Artículo elegido | Con `articulo_distinto` = `avisar` | Con `bloquear` |
| El mismo, o no hay con qué comparar | Pasa | Pasa |
| Distinto al del contrato, pero igual al de la última renta vigente | Pasa con aviso, sin volver a pedir confirmación | Se rechaza |
| Distinto, en los demás casos | Pide confirmar; confirmado, pasa con aviso | Se rechaza |
La segunda fila cumple el ajuste del 2026-12-14: tras confirmar un cambio, los meses siguientes no lo vuelven a pedir. Con `bloquear`,
la salida es corregir el artículo en el contrato.
**Unidad.** Nunca bloquea, como ya se decidió.
| Contrato | Con qué se compara la unidad base del artículo |
| Con `unidad_de_especie_id` | Con ese identificador. Si es otro, sale el aviso `unidad_de_renta_distinta`, con su texto de hoy |
| Solo con el texto | Con el texto, como hoy |
| En porcentaje | No se compara: la cantidad ya va en la unidad base del artículo |
Tampoco se convierte: la cantidad va en la unidad del contrato (así funciona el tope por período) y el valor de mercado es por esa
misma unidad.
#### 7. Qué cambia en el servidor
**Parcelas**
| Archivo | Cambio |
| `modulo.ts` | `usaTablasDe: ['inventarios']`, con un comentario: Parcelas funciona igual con Inventarios apagado. No crea una dependencia circular ni cambia el orden del migrador (comprobado) |
| `contratos.tablas.ts` y `renta-de-contratos.restricciones.ts` | Las columnas, llaves, checks e índices del apartado 5 |
| `datos-de-contrato.ts` y `renta-de-contrato.ts` | `articuloId` y `unidadDeEspecieId` en `RentaDeContrato`, `SIN_RENTA`, `rentaEnCantidad` (los dos) y `rentaEnPorcentaje` (solo el artículo). Si falta en alguna, `rentaValida` pierde el dato |
| `contratos.esquemas-http.ts` | Los dos con `idOpcional()` en el objeto `renta`, que comparten el registro, la edición y el Excel |
| `contrato.dto.ts`, `contrato.mapeador.ts` y `consultas-contratos.drizzle.ts` | El DTO suma `articuloId`, `articuloNombre`, `unidadDeEspecieId` y `unidadDeEspecieNombre`, con dos `leftJoin` por llave primaria |
| `puertos/contratos.ts` y `referencias-de-contratos.drizzle.ts` | `articuloActivo(id)` y `unidadActiva(id)` (esta, con nombre y símbolo): nulo si no existe, está inactivo o es de otra empresa |
| `dependencias-de-contratos.ts` y `composicion/contratos.ts` | `modulosActivos`, con el puerto del core `ModulosActivosDeLaCuenta` (como `actualizar-articulo.ts` de Inventarios) |
| `configuracion.ts`, `etiquetas-de-configuracion.ts`, `configuracion-y-avisos.ts` y su implementación | La variable del apartado 8 y `pedirArticuloEnContratos(operador)` |
| `obtener-catalogos-de-contratos.ts`, `consultas-de-catalogos` (puerto y Drizzle), `catalogos.dto.ts` y `composicion/parcelas.ts` | Los artículos y las unidades para elegir (apartado 8) |
| `contratos.columnas.ts`, `composicion/contratos.ts` y dos consultas nuevas, `ConsultasArticulosParaExcel` y `ConsultasUnidadesParaExcel` | Las dos columnas del Excel (apartado 8) |
| `contratos-de-renta-para-cultivos.ts` | Pasa `articuloId` y `unidadDeEspecieId` a Cultivos (`ContratoDeRenta`, en `core/contratos/parcelas.contratos.ts`) |
**Cultivos**
| `dominio/unidad-de-renta.ts`, `reglas-de-cambio-de-contrato.ts` | La unidad con que quedará el contrato se compara con la de cada renta vigente; `rentas_vigentes_de_contrato` devuelve la unidad (texto e identificador) y la base del artículo |
| `dominio/producto-de-la-renta.ts`, `avisos-de-renta-al-cerrar.ts` | De qué producto sale el porcentaje al cerrar y qué se dice (respuesta del 2026-12-22, P-3) |
| `dominio/renta-en-especie.ts` | `RentaEnEspecie` suma `formaDeRenta`, `unidadId`, `periodicidad`, `porcentajeDeCosecha` y `unidad` (nulos solo en anuladas de antes) y `unaVezPorCiclo`. Aquí se muda `dependeDeLaCosecha`, que pasa a recibir solo la forma y la periodicidad, para que la usen la regla y la entidad. `exigirRentaValida` recibe también el ciclo y repite los checks del apartado 4: sin ciclo, `RentaRequiereCiclo`; lo demás, `AsignacionInvalida` |
| `dominio/reglas-de-renta-por-cosecha.ts` | `seDevengaUnaVezPorCiclo(contrato, { politica, conCosecha })` es la única definición de la marca. La usan `exigirCicloYUnaVezPorCiclo` y el revisor |
| `dominio/reglas-de-articulo-de-renta.ts` y `errores-de-renta-en-especie.ts` | La comparación del apartado 6. `UnidadDeArticulo` suma `id`. `ArticuloDeRentaDistinto` recibe contra qué se comparó (`contrato` o `renta_anterior`) para elegir el texto |
| `revisar-renta-en-especie.ts` | `revisar` recibe la unidad del artículo ya leída y devuelve `{ avisos, contrato, unaVezPorCiclo }` |
| `preparar-renta-en-especie.ts` | Lee la unidad una sola vez, y toma el arrendador y lo pactado del contrato que devuelve el revisor (hoy pide el contrato dos veces) |
| `asignaciones.tablas.ts`, `renta-de-asignaciones.restricciones.ts` y `asignacion.mapeador.ts` | Lo del apartado 4. `SIN_RENTA` lleva `unaVezPorCiclo: false` |
| `repositorio-de-asignaciones.drizzle.ts` | `agregar` traduce los dos únicos con `violoLaUnicidadDe`: `asignaciones_una_vez_por_ciclo` a `PorcentajeYaDevengadoEnElCiclo` y `asignaciones_renta_unica` a `RentaYaDevengada`. Hoy saldría «El registro ya existe» |
| `asignacion.dto.ts` y `consultas-de-asignaciones.drizzle.ts` | El DTO suma `formaDeRenta`, `periodicidad`, `porcentajeDeCosecha` y `unidad`. La marca es interna, como el arrendador |
#### 8. Configuración, permisos, Excel, auditoría y seguridad
**Configuración.** Una variable nueva en el grupo `contratos` de `parcelas/configuracion.ts`:
| Clave | Predeterminado | Niveles | Opciones y su etiqueta |
| `parcelas.contratos.pedir_articulo` (`publica: true`) | `opcional` | empresa, instalación | `opcional` «Se puede elegir», `obligatorio` «Se exige», `no_pedir` «No se pide» |
Con `no_pedir`, los catálogos del formulario salen vacíos y los campos no se muestran. Lo que un contrato ya tenga se conserva y se
sigue comparando, y el servidor no rechaza lo que llegue por Excel.
| Regla | ¿Configurable? |
| Pedir el artículo y la unidad en el contrato | Sí, la variable nueva |
| Devengar con otro artículo | Sí, ya existe: `cultivos.renta_en_especie.articulo_distinto` |
| Una vez por ciclo, o estimada por mes | Sí, ya existe: `cultivos.renta_en_especie.porcentaje`. La marca la sigue |
| El ciclo obligatorio | No: la respuesta del 2026-12-14 lo dejó fijo («sin cosecha no hay renta») |
| Cambiar la unidad con renta devengada (P-4) | No: protege la suma del tope. Un texto que no coincide se confirma (`confirmarMismaUnidad`) |
| El producto con que se calcula el porcentaje al cerrar (P-3) | No: lo dice el contrato. Qué pasa si es otro, con `articulo_distinto` |
**Catálogo del formulario.** `GET /api/parcelas/contratos/catalogos` suma `articulos` (`id`, `codigo`, `nombre`, `unidadBaseId`) y
`unidades` (`id`, `nombre`, `simbolo`): solo los activos, por nombre, sin costos ni existencias. También salen vacíos con Inventarios
apagado. No pide permisos de Inventarios, igual que hoy no los pide de Terceros.
**Permisos.** Ninguno nuevo: `parcelas.contratos.crear`, `.editar` e `.importar`, y `cultivos.asignaciones.crear`.
**Excel.** Contratos está en Administración, así que importa y exporta. Suma dos columnas opcionales de referencia, junto a «Producto»
y «Unidad de la especie»:
| Columna | Clave y nombre | Se escribe |
| Artículo de Inventarios | `articuloId`, `articuloNombre` | Por nombre o código |
| Unidad de Inventarios (nombre o símbolo) | `unidadDeEspecieId`, `unidadDeEspecieNombre` | Por nombre o símbolo (el símbolo va como código en `opcionesDe`) |
- Las columnas y sus opciones están siempre, sin depender de `pedir_articulo` ni de que Inventarios esté activo, y listan también lo
  inactivo, como en Ganadería. El caso de uso decide qué se acepta, y su mensaje sale en la fila (y en la columna, si marca
  el campo).
- Si vienen la unidad de Inventarios y el texto, manda la de Inventarios.
- Las asignaciones son Operación: no llevan Excel.
**Auditoría.** Sin recursos nuevos. `corregir` guarda el contrato como estaba, ahora con su artículo y su unidad. `anular` guarda la
renta con lo pactado.
**RLS.** Sin tablas ni políticas nuevas. Las dos tablas siguen con empresa y localidad, y los artículos y las unidades, con empresa.
**Privilegios.** `cultivos.asignaciones` solo deja actualizar las columnas de la anulación, así que las cinco nuevas quedan fijas
solas (probado). Solo se agregan a la lista de `privilegios-de-cultivos.prueba.ts`. Parcelas no tiene tablas clasificadas y sigue
igual.
#### 9. Mensajes
| Código | Dónde | Mensaje |
| `requiere_inventarios` | Contratos (422) | Para elegir el artículo o la unidad, active Inventarios. También puede dejar solo el producto y la unidad escritos. |
| `falta_elegir_de_inventarios` | Contratos, sin artículo (400, marca el campo) | Su empresa pide el artículo de Inventarios en los contratos con renta en especie: elíjalo. |
| `falta_elegir_de_inventarios` | Contratos, sin unidad (400, marca el campo) | Su empresa pide la unidad de Inventarios en los contratos con renta en especie: elíjala. |
| `eleccion_de_inventarios_invalida` | Contratos, artículo (400, marca el campo) | Elija un artículo activo de Inventarios. |
| `eleccion_de_inventarios_invalida` | Contratos, unidad (400, marca el campo) | Elija una unidad activa de Inventarios. |
| `contrato_con_renta_devengada` | Contratos, al cambiar la unidad (P-4) | El contrato ya tiene renta devengada en {unidad}. Si la unidad se anotó mal, anule esa renta, corrija el contrato y devénguela de nuevo. Si el trato cambió, termine este contrato y registre otro. |
| `unidad_de_renta_por_confirmar` | Contratos, texto que no coincide (422) | El contrato tiene renta devengada en «quintales» y quedaría en «Quintal». Confirme que es la misma unidad. |
| `en_uso`, por `asignaciones_unidad_fk` | Eliminar una unidad (409) | Alguna renta en especie de Cultivos usa esta unidad: inactívela en lugar de eliminarla. |
| `articulo_de_renta_por_confirmar`, `articulo_de_renta_distinto` | Cerrar el ciclo sin resolver el producto (422) | El texto del aviso de cada contrato (respuesta del 2026-12-22, P-3) |
| `en_uso`, por `contratos_articulo_fk` | Eliminar un artículo (409) | Algún contrato de tenencia de Parcelas usa este artículo en su renta: quítelo del contrato antes de eliminarlo, o inactívelo. |
| `en_uso`, por `contratos_unidad_de_especie_fk` | Eliminar una unidad (409) | Algún contrato de tenencia de Parcelas usa esta unidad en su renta: cámbiela en el contrato antes de eliminarla, o inactívela. |
| `articulo_de_renta_por_confirmar` | Devengar, contra el contrato (422) | El artículo no es el del contrato: confirme que es el producto que se entrega. |
| `articulo_de_renta_distinto` | Devengar, contra el contrato, bloqueado (422) | El artículo no es el del contrato y la empresa no lo permite: use el del contrato o corríjalo en Parcelas. |
| `articulo_de_renta_distinto` | Devengar, contra el contrato, aviso ya confirmado | El artículo no es el del contrato; quedó confirmado. |
| `articulo_de_renta_distinto` | Devengar, contra el contrato, aviso si es el de la última renta | El artículo no es el del contrato, pero es el mismo de la última renta devengada. |
Los códigos de devengar son los de hoy. Cuando se compara con la última renta, también los textos. Los errores que marcan el campo
llevan `{ campo: 'articuloId' }` o `{ campo: 'unidadDeEspecieId' }` en sus detalles. Los mensajes de `en_uso` van en
`MENSAJES_DE_LLAVE` y no dicen qué contrato es, porque quien elimina puede no verlo.
#### 10. Con módulos apagados
| Módulo apagado | Qué pasa |
| Inventarios | Solo puede estarlo con Cultivos apagado. Los contratos se registran como hoy, con el producto y la unidad escritos. No se ofrece ni se exige el artículo, y lo que un contrato ya tenía se conserva. Apagarlo no necesita impedimento |
| Cultivos | El contrato puede guardar su artículo y su unidad; nadie devenga ni compara |
| Contabilidad, Planilla y Activos fijos | Sin efecto: los eventos no cambian |
#### 11. Concurrencia
| Caso | Quién lo cuida |
| Dos personas devengan el mismo contrato | El candado del contrato, como hoy; si algún camino no lo tomara, los dos únicos |
| Devengar mientras se edita el contrato | Quien toma el candado después ve lo que dejó el otro. Si se cruzan, PostgreSQL detiene a uno, que recibe `operacion_ocupada` y debe intentarlo de nuevo; el otro termina bien (probado; ya pasa hoy) |
| Eliminar un artículo o una unidad mientras se liga a un contrato | La llave |
#### 12. Migraciones y datos existentes
| Orden | Migración | Contenido |
| 1 | Parcelas `0007_cu5de_articulo_y_unidad` | Generada. Solo agrega; los contratos de antes quedan sin artículo ni unidad de Inventarios (no se adivinan por el texto) |
| 2 | Cultivos `0062_cu5de_pacto_de_la_renta` | Generada, con el bloque de abajo agregado a mano (que además pone `unidad_id` en las de porcentaje) y la función `rentas_vigentes_de_contrato` borrada y creada de nuevo con sus permisos |
Ninguna depende de la otra. Se generan con `npm run bd:generar -w servidor -- <modulo> <nombre>`; si otro paso ya tomó el número, se
vuelven a generar detrás. En la `0062`, este bloque va **después del último `ADD COLUMN` y antes de crear los checks y los índices**
(si drizzle-kit los escribe en otro orden, se mueven):
-- Las rentas que ya existen toman lo pactado de su contrato como está hoy: no se guardó de otro modo.
UPDATE "cultivos"."asignaciones" AS a
SET "forma_de_renta" = c."forma_de_renta",
	"periodicidad" = c."periodicidad",
	"porcentaje_de_cosecha" = c."porcentaje_de_cosecha",
	"unidad" = CASE c."forma_de_renta" WHEN 'especie_cantidad' THEN c."unidad_de_especie" ELSE btrim(u."nombre") END,
	"unidad_id" = CASE c."forma_de_renta" WHEN 'especie_porcentaje' THEN t."unidad_base_id" END
FROM "parcelas"."contratos" AS c, "inventarios"."articulos" AS t, "inventarios"."unidades" AS u
WHERE a."origen" = 'renta_en_especie'
	AND c."id" = a."contrato_id" AND c."forma_de_renta" IN ('especie_cantidad', 'especie_porcentaje')
	AND t."id" = a."articulo_id" AND u."id" = t."unidad_base_id";--> statement-breakpoint
DO $$
DECLARE
	cuantas integer;
BEGIN
	SELECT count(*) INTO cuantas FROM "cultivos"."asignaciones"
	WHERE "origen" = 'renta_en_especie' AND "estado" = 'vigente'
		AND ("forma_de_renta" IS NULL
			OR ("ciclo_id" IS NULL AND ("forma_de_renta" = 'especie_porcentaje' OR "periodicidad" = 'por_cosecha')));
	IF cuantas > 0 THEN
		RAISE EXCEPTION 'No se puede aplicar la migración: hay % rentas en especie vigentes en la bolsa común que dependen de la cosecha, o de un contrato que ya no paga en especie. Anúlelas en Cultivos con la versión anterior y vuelva a migrar.', cuantas;
	END IF;
END $$;--> statement-breakpoint
- **La guardia** detiene la migración con un mensaje claro si queda una renta vigente que la regla nueva no admite (probado). CU-5d la
  dejaba registrar; hoy no hay ninguna. No se reescribe sola: «las rentas ya registradas no se reescriben».
- **La marca** queda en `false` en las rentas de antes, porque no se sabe qué política regía. El dominio las sigue contando, así que
  tampoco se podría devengar otra.
- **Volver a la versión anterior** del servidor después de migrar haría fallar el devengo, porque no llenaría lo pactado. Migración y
  servidor van juntos, como siempre.
#### 13. Pasos (un commit cada uno)
1. **Parcelas, datos:** `usaTablasDe`, columnas, migración `0007`, entidad, DTO con nombres y `ContratoDeRenta` (con los soportes de
   Cultivos que lo arman). La API todavía no recibe los dos campos. Prueba 9.
2. **Parcelas, reglas:** el esquema HTTP junto con `especie-del-contrato.ts` (nunca uno sin el otro), los mensajes de las llaves, la
   variable con sus etiquetas, los catálogos y el Excel. Pruebas 8 y 10 a 14.
3. **Cultivos, datos:** migración `0062`, lo pactado, la marca, los únicos traducidos y el DTO. Pruebas 1, 2, 4, 5, 6 y 7.
4. **Cultivos, comparación:** artículo y unidad contra el contrato (apartado 6). Prueba 3.
5. **Parcelas y Cultivos, cambio de unidad (P-4; lo de este punto se reemplazó con la respuesta del 2026-12-22):** `ContratoQueQuedara` suma `cambiaLaUnidad`. Parcelas la pone en verdadero solo si
   el contrato tenía una unidad de Inventarios y queda con otra; al terminar es falsa. `exigirRentaSinAfectar` rechaza el cambio si
   hay renta vigente. Prueba 15.
6. **Cultivos, cierre (hallazgo 9 y P-3; la regla final es la de la respuesta del 2026-12-22):** `RentasDelCiclo.principalDelCultivo(cultivoId)` pasa a
   `productoDeLaRenta({ cultivoId, destinoId, articuloId })`, que devuelve el artículo y su precio de referencia:
   - si `articuloId` (el del contrato) es un producto del cultivo que sale en el destino del ciclo, ese;
   - si no, el principal, con la regla de la cosecha (`principalDelDestino`, en `preparar-cosecha.ts`): el del destino del ciclo o, si
     no hay, el que no tiene destino.
   `cuentaDe` sigue prefiriendo el artículo del último devengo. `vidaDelCiclo` lo llama con `articuloId` nulo. Prueba 16.
7. **Documentos:** «CU-5de hecho», `docs/modulos/parcelas.md`, `docs/modulos/cultivos.md` y la bitácora.
#### 14. Pruebas
Cultivos:
1. `Asignacion.registrar` rechaza: porcentaje o `por_cosecha` sin ciclo; la marca sin porcentaje o sin ciclo; una renta sin forma,
   periodicidad o unidad. `reconstruir` acepta una anulada de antes, sin lo pactado.
2. `seDevengaUnaVezPorCiclo` solo es verdadera con porcentaje, `a_la_cosecha` y sin cosechas.
3. Las dos tablas del apartado 6. Entre ellas: el mismo identificador con textos distintos («quintales» y «Quintal») no avisa; un
   contrato sin artículo se compara como hoy.
4. En la base, por SQL como propietario: porcentaje y `por_cosecha` en la bolsa, cantidad nula, valor nulo, una renta vigente sin lo
   pactado, un porcentaje en una renta de cantidad, y los casos de la tabla del único del apartado 4. Una cantidad anual en la bolsa
   sí pasa.
5. Café en tres cortes con `a_la_cosecha`: la primera renta, sin cosecha, va marcada; con cosecha registrada, las demás entran sin
   marca y rige el tope duro. Dos devengos a la vez del mismo ciclo: uno entra y el otro da `porcentaje_ya_devengado_en_el_ciclo`.
   `RepositorioDeAsignacionesDrizzle.agregar`, sin el candado, da los dos errores propios y no `duplicado`.
6. Editar el contrato del 20 % al 25 % no cambia la renta ya devengada. La auditoría de su anulación lleva lo pactado. Las cinco
   columnas, en la prueba de privilegios.
7. Relleno y guardia, leídos del archivo de la migración (como `ganaderia-conteos-migracion-de-alcance.api.prueba.ts`). Van en una
   transacción que se deshace: se quitan los checks, se borra lo copiado y se corre el bloque. Para la guardia, antes se inserta una
   renta vigente en porcentaje en la bolsa.
Parcelas:
8. Registrar con artículo y unidad: el texto sale del nombre de la unidad; con un nombre de más de 30 caracteres, del símbolo.
9. En la base (en `parcelas-contratos-tablas.api.prueba.ts`): los dos checks, y un artículo o una unidad de otra empresa.
10. Editar sin tocar el artículo, con Inventarios apagado o con el artículo inactivo: se conserva. Cambiarlo con el módulo apagado:
    `requiere_inventarios`. Uno inactivo, inexistente o de otra empresa: `eleccion_de_inventarios_invalida`.
11. `obligatorio`: rechaza un contrato recibido en especie sin artículo, y en cantidad sin unidad. Pasan el otorgado, la aparcería, el
    que paga en dinero y cualquiera con Inventarios apagado.
12. Excel: exportar y volver a importar conserva artículo y unidad, también con `no_pedir`; uno que no existe o está inactivo sale por
    fila y columna.
13. Eliminar un artículo o una unidad ligados: 409 con su mensaje, también con un usuario que no ve la localidad del contrato.
14. Catálogos: solo activos; vacíos con Inventarios apagado o con `no_pedir`; sin permisos de Inventarios.
De los pasos con pregunta:
15 y 16. Reemplazadas por las pruebas de unidad y de cierre de la respuesta del 2026-12-22 (punto 4):
    `cultivos-renta-unidad.api.prueba.ts`, `cultivos-renta-una-vez.api.prueba.ts` y `cultivos-cierres-renta-producto.api.prueba.ts`.
Además:
- **Revisar las pruebas que recorren claves, llaves y migraciones:** `etiquetas-de-configuracion.prueba.ts`,
  `configuracion.api.prueba.ts`, `llaves-entre-esquemas.prueba.ts`, `orden-de-migraciones.prueba.ts`, `migrador.prueba.ts` y
  `parcelas-catalogos.api.prueba.ts`.
- **Los soportes que arman un contrato o una renta** suman los campos nuevos: `reglas-de-renta.soporte.ts`,
  `escenario-de-renta.soporte.ts`, `armar-cierres.soporte.ts`, `dobles-de-cierres.ts`, `dobles-de-asignaciones.ts` (repite
  `SIN_RENTA`), `armar-contratos.soporte.ts`, `dobles-de-contratos.ts` y los demás que marque TypeScript.
- Ninguna prueba de hoy siembra por SQL una renta o un contrato que choque con los checks nuevos (revisado en el código).
#### 15. Por confirmar
**Respondido** en «Respuesta del representante del usuario (2026-12-22): CU-5de, P-1 a P-4 y hallazgos de la revisión», más abajo.
El diseño está escrito con la opción recomendada. Si la respuesta es otra, solo cambia lo que dice la última columna.
| Pregunta | Va a | Opciones | Recomendada y por qué | Si no |
|---|---|---|---|---|
| **P-1.** La fila solo nombra `articulo_id`. ¿Se agrega también la unidad de Inventarios al contrato? | Representante | a) Sí, opcional y junto al texto. b) No: la unidad se sigue comparando por el texto | **a)** La fila pide comparar unidad y artículo sin depender del texto, y con el artículo solo no se logra | Se quitan `unidad_de_especie_id` con su llave, índice, check, catálogo y columna de Excel, y el paso 5 |
| **P-2.** ¿Se pide el artículo al registrar un contrato con renta en especie? | Representante | a) `opcional` de fábrica, y cada empresa puede ponerlo en `obligatorio` o `no_pedir`. b) `obligatorio` de fábrica | **a)** Registrar un contrato no debe frenarse porque falte crear un artículo; al devengar igual se elige | Cambia el predeterminado |
| **P-3.** Al cerrar un ciclo sin rentas devengadas, ¿de qué producto sale el porcentaje? | `agronomo-guatemala` y `contador-guatemala`; luego, representante | a) Del artículo del contrato, si es un producto del cultivo en ese destino; si no, del principal. b) Siempre del principal, como hoy | **a)** Si el contrato paga maíz y el principal es el silo, hoy la cuenta sale del silo | Del paso 6 solo queda corregir el hallazgo 9 |
| **P-4.** ¿Se puede cambiar la unidad de un contrato que ya tiene renta devengada? | `contador-guatemala`; luego, representante | a) No, si pasa de una unidad de Inventarios a otra: antes se anula la renta. b) Sí, con un aviso. c) Sí, como hoy | **a)** El tope por período sumaría quintales con libras. Corregir el texto, o pasar del texto a una unidad de Inventarios, sigue permitido | Se quita el paso 5; con b) queda el aviso |
#### 16. Fuera de este paso
- **Pantallas: CU-5dec, en la misma tanda.** Mientras no estén:
  - editar desde la pantalla un contrato importado con artículo se lo quitaría, porque el formulario no lo manda;
  - la ventana de devengar no ofrece confirmar un artículo distinto al del contrato: solo lo compara con la última renta.
- **La parcela de la cosecha** en la renta por contrato: es de CU-7h.
- **El precio pactado** en el contrato, que quedó pendiente para Parcelas en CU-8c.
- **Convertir** entre la unidad del contrato y la del artículo: la conversión es de Inventarios.
- **El cruce de candados** entre editar y devengar (apartado 11). Se evitaría si `RepositorioContratosDrizzle` bloqueara la fila con
  `for no key update`.
### CU-5de hecho (servidor, 2026-12-22)
Programado el diseño de datos tal como está, con la opción recomendada en P-1 a P-4. Migraciones: Parcelas
`0007_cu5de_articulo_y_unidad` y Cultivos `0062_cu5de_pacto_de_la_renta` (el relleno y la guardia, agregados a mano antes de los
índices y los `check`).
**Decisiones del programador**
1. `dependeDeLaCosecha` vive en `dominio/renta-en-especie.ts`; `principalDelDestino` salió de `preparar-cosecha.ts` a
   `dominio/producto-principal.ts`, junto a `productoDeLaRenta`, para que la cosecha y el cierre usen la misma regla.
2. La unidad con que quedará el contrato se compara con la de **cada renta vigente** (respuesta del 2026-12-22); el aviso a
   Cultivos solo la lleva si la edición cambia la unidad o la forma. Quitar la unidad de Inventarios pasa si el texto coincide.
3. Las columnas de Excel van junto a «Unidad de la especie» y «Producto».
4. La prueba de privilegios de las cinco columnas nuevas está en `cultivos-renta-pacto.api.prueba.ts`: la de privilegios del módulo ya
   estaba en el límite de líneas.
5. El paso quedó en cuatro commits (Parcelas; lo pactado y la comparación; unidad y cierre; documentos) y no en uno por cada paso del
   apartado 13.
**Pendiente**
- **CU-5dec (pantallas), en la misma tanda.** Mientras falte, editar desde la pantalla un contrato importado con artículo o unidad se
  los quita, y la ventana de devengar no deja confirmar un artículo distinto al del contrato.
- **P-1 a P-4, el rodeo en dos ediciones y las pruebas que faltaban:** resueltos (respuesta del 2026-12-22, abajo).
- **`arquitecto-de-datos`** revisa `unidad_id` y la función de la `0062` antes de unir.
- **CU-5dp y CU-5dpc** (§16): calidades y varios productos, y lo que falta de renta al cerrar con `a_la_cosecha`.
- **`contador-guatemala`:** cotejar con el texto oficial los artículos citados y la Sección 20 de la NIIF para las Pymes.
### Respuesta del representante del usuario (2026-12-22): CU-5de, P-1 a P-4 y hallazgos de la revisión
El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de los dictámenes de `agronomo-guatemala` y `contador-guatemala` y de leer el diseño y el código; el representante no ejecutó pruebas. Con esos dictámenes quedan cumplidas las confirmaciones que pedía el apartado 15.
| Asunto | Decisión | Configurable por empresa | ¿Frena la unión? |
| P-1. Guardar también la unidad de Inventarios en el contrato | **a) Sí**, opcional y junto al texto | Con la clave de P-2 | No, ya está hecho |
| P-2. Pedir el artículo al registrar el contrato | **a) `opcional`** de fábrica | `parcelas.contratos.pedir_articulo` (también por instalación) | No, ya está hecho |
| P-3. De qué producto sale el porcentaje al cerrar | **a) Del artículo del contrato, si se cosechó.** Si se cosechó otro, no se devenga sin confirmar | Qué pasa con otro producto: `cultivos.renta_en_especie.articulo_distinto` (`avisar` de fábrica) | **Sí** |
| P-4. Cambiar la unidad con renta devengada | **a) No se puede.** Se compara con cada renta vigente | Nada | **Sí** |
| Pruebas que faltan (hallazgos 4 y 5) | Se escriben en este paso | Nada | **Sí** |
| Renta que falta al cerrar con `a_la_cosecha` | El cierre la devenga, salvo que quien cierra la baje con motivo | `cultivos.renta_en_especie.ajuste_al_cerrar` (`automatico` de fábrica) | No: paso nuevo CU-5dp |
| Porcentaje con calidades o varios productos | Paso nuevo | Se define al diseñarlo | No: paso nuevo CU-5dp |
**Por qué**
- P-1 y P-2 no frenan el registro de un contrato y dejan que cada empresa elija cuánto control quiere.
- P-3 sigue la decisión del 2026-12-14 («% del contrato × cosecha del ciclo») y usa al cerrar la misma regla que ya rige al devengar.
- P-4 bloquea porque ahí se pierde dinero. Las rentas ya hechas no se reescriben: se anulan y se registran bien.
- Lo que viene de pasos anteriores va aparte para no alargar este, pero con plazo.
- No se escala al dueño: no hay gasto, nada irreversible ni cambio a una decisión suya, y los especialistas coinciden en el fondo.
**Resumen de los dictámenes**
- **`agronomo-guatemala`: correcto con ajustes.** El dueño de la tierra cobra del producto pactado, y debe mandar lo que el ciclo cosechó, no lo que dice el catálogo. Encontró tres fallas en el cierre: devenga un producto que nadie pactó cuando la parcela rota (el contrato paga maíz y se cierra un ciclo de tabaco); se salta `articulo_distinto`; y da cero sin avisar si todo se cortó para silo. Además, el aviso de faltante no dice contrato, producto ni unidad, y la vida del ciclo termina antes de tiempo. No halló una fuente guatemalteca sobre renta en porcentaje: lo de rotación, tratos de palabra y unidades es experiencia de campo.
- **`contador-guatemala` (2026-12-23): correcto con ajustes.** La unidad es parte del precio pactado y lo programado deja cambiarla por cuatro caminos. Ejemplo: un contrato de 12 quintales al año con 6 devengados que pasa a 1,200 libras deja llegar a 17.94 quintales; a Q175.00, son Q1,039.50 de costo y deuda de más. En P-3, si el contrato paga maíz, la deuda es de maíz. Señaló también que con `a_la_cosecha` lo que falta de renta solo se avisa, sin que nadie lo hubiera decidido. Se apoya en el Código Civil (arts. 1386, 1519 y 1880), el Código de Comercio (art. 373), el Decreto 10-2012 (arts. 21, 22 y 52), el Decreto 27-92 (art. 3) y la NIIF 16 (párr. 38 b). Leyó las leyes en copias no oficiales.
- **Coinciden** en la opción a) de las cuatro preguntas, en que `articulo_distinto` rija también al cerrar y en que las calidades vienen de antes y van en otro paso.
- **Diferencias, y qué queda:**
| Punto | Agrónomo | Contador | Queda |
| Se cosechó otro producto que el pactado | No devengar sin confirmar | Devengar del principal, con aviso | **Confirmar.** Es deuda con un tercero en un producto que nadie pactó, y al devengar a mano ya se pide |
| Quitar la unidad de Inventarios del contrato | Cuenta como cambio y se rechaza | Pasa si el texto coincide | **Pasa.** Comparar con cada renta ya cierra el rodeo, y la pantalla de hoy quita la unidad sola al editar |
**1. P-1 y P-2.** Quedan como están programadas. El texto se conserva porque es lo que dice el papel; con la unidad de Inventarios, P-4 no depende de comparar palabras. Quien quiera más control pone `obligatorio`, y quien no lo use, `no_pedir`.
**2. P-3: de qué producto sale el porcentaje al cerrar**
«Se cosechó» es lo que cuenta para ese contrato: en sus parcelas y en su vigencia, con la regla de CU-8. Un subproducto solo cuenta si es el artículo del contrato. Si el contrato ya tiene renta vigente en el ciclo, manda el artículo de la última, como hoy. Si no la tiene:
| Caso | De dónde sale el porcentaje | Qué pasa |
| Se cosechó el artículo del contrato | De ese artículo | Se devenga, como hoy |
| El contrato pide un artículo y se cosechó otro | Ver el punto 3 de la respuesta del 2026-12-23 | No se devenga sin confirmar |
| El contrato no tiene artículo | Ver el punto 3 de la respuesta del 2026-12-23 | Se dice qué producto se usó, junto al texto del contrato. Si su última renta fue de otro producto, pide confirmar, como al devengar |
| No se cosechó nada | Cero | Como hoy, sin preguntar |
(Cómo se elige, hoy: punto 3 de la respuesta del 2026-12-23.) Si el principal tampoco se cosechó, se usa el otro producto cosechado. Si hay varios, la renta queda en cero y el aviso los nombra: nunca un cero sin explicación.
*Un producto que no es el pactado.* Rige la misma regla que al devengar (apartado 6):
- `avisar`: quien cierra confirma, contrato por contrato, que eso es lo que se entrega, o baja la renta a cero con su motivo. Si ese producto ya es el de la última renta del contrato, pasa con aviso y sin volver a preguntar.
- `bloquear`: no se devenga. Se corrige el artículo en Parcelas o se baja la renta a cero con su motivo.
- La propuesta del cierre no se rechaza por esto: trae la fila del contrato y dice si falta confirmar o si la empresa no lo permite. Así, la pantalla de hoy ya deja bajarla a cero.
- Lo que se rechaza es cerrar sin resolverlo, con los códigos que ya usa el devengo y la lista de contratos por resolver, sin montos.
- La confirmación viaja en `ajustesDeRenta[]` como `confirmarArticuloDistinto` y pide el mismo permiso de cerrar. No necesita columna: el ajuste ya guarda su artículo, y el cierre, quién lo hizo.
- Lo que sobra se revierte como hoy, sin preguntar. Con `exigir_manual` tampoco cambia nada: se confirma al devengar a mano.
- Con `a_la_cosecha`, que es lo de fábrica, el cierre no devenga: en este paso solo cambian los avisos.
*Avisos.* Empiezan con «[Arrendante], contrato [número]», como se decidió para CU-8c el 2026-12-21.
| Cuándo | Texto |
| Falta devengar (`renta_por_debajo_de_la_cosecha`) | «Julio Pérez, contrato 12: faltan 12.5 quintales de maíz (25 % de 50). Revise si falta devengar.» |
| Se cosechó otro producto, con `avisar` | «…: paga maíz y este ciclo no lo cosechó. El 20 % de Tabaco primera son 80 libras: confirme que eso es lo que se entrega o baje la renta a cero con su motivo.» |
| Se cosechó otro producto, con `bloquear` | «…: paga maíz, este ciclo no lo cosechó y la empresa no permite otro producto. Corrija el artículo en Parcelas o baje la renta a cero con su motivo.» |
| El contrato no tiene artículo, y el ciclo cosechó varios productos o el usado no es el que dice su texto | «…: no tiene artículo (dice «maíz»). La renta se calculó sobre Silo.» |
| El ciclo cosechó también otros productos | Se agrega al final: «Este ciclo también cosechó Tabaco segunda, que no entra en esta renta.» |
| No se cosechó el pactado ni el principal, y sí varios otros | «…: paga maíz y este ciclo cosechó frijol y ayote. La renta quedó en cero: si debe pagarse, devénguela antes de cerrar.» |
| Lo ya devengado es de un producto que el ciclo no cosechó, y sí cosechó otro | «…: tiene renta devengada de maíz y este ciclo cosechó silo. Si se paga de silo, anule esa renta y devénguela de silo antes de cerrar.» |
- El rechazo al cerrar usa el mismo texto. Con `a_la_cosecha`, donde no hay nada que confirmar, terminan en «revise si falta devengar».
- La unidad va como está escrita en Inventarios. Ningún aviso lleva precios ni montos.
- `renta_ajustada_al_cerrar` y `renta_no_devengada` dicen también arrendante, producto y unidad.
- La vida del ciclo llega a la última cosecha de **cualquier** producto. Ya estaba decidido («CU-8: segunda revisión», punto 3); el código usa la del principal.
**3. P-4: la unidad de un contrato con renta devengada**
Se compara la unidad con que quedará el contrato con la de **cada renta vigente**:
| Cómo están las dos unidades | Qué hace |
| Las dos son de Inventarios y es la misma | Pasa |
| Las dos son de Inventarios y son distintas | Se rechaza |
| Alguna solo tiene texto, y coincide con el texto, el nombre o el símbolo de la otra (sin mirar tildes ni mayúsculas) | Pasa |
| Alguna solo tiene texto, y no coincide («quintales» y «Quintal») | Pide confirmar que es la misma unidad |
- Si el contrato pasa a porcentaje, cada renta se compara con la unidad base de su artículo, con la misma tabla: el cierre no puede sumar quintales con libras.
- Solo se revisa si la edición cambia la unidad o la forma de la renta. Editar otra cosa o terminar el contrato no pregunta nada.
- Sin renta vigente se permite todo. Una renta anulada no cuenta.
- **Confirmar:** campo `confirmarMismaUnidad` al editar. Sin él, `unidad_de_renta_por_confirmar` (422): «El contrato tiene renta devengada en «quintales» y quedaría en «Quintal». Confirme que es la misma unidad.» La confirmación queda escrita en el motivo de la entrada `corregir` de la auditoría. Hasta CU-5dec la pantalla no puede confirmar, así que ese texto no se cambia mientras haya renta vigente.
- **Rechazo:** `contrato_con_renta_devengada`, con este texto cuando es por la unidad: «El contrato ya tiene renta devengada en {unidad}. Si la unidad se anotó mal, anule esa renta, corrija el contrato y devénguela de nuevo. Si el trato cambió, termine este contrato y registre otro.»
*Datos, en la `0062`, que todavía no está en `main`.* `arquitecto-de-datos` los revisa antes de unir; no frena programarlos.
- `cultivos.asignaciones.unidad_id`: opcional, con llave `(unidad_id, empresa_id)` a `inventarios.unidades` y su índice. En cantidad es la del contrato (nula si solo tiene texto); en porcentaje, la unidad base del artículo.
- Solo la lleva la renta en especie, así que entra en `asignaciones_datos_de_renta`. No se puede actualizar, como las demás de lo pactado; se suma a la prueba de privilegios.
- El relleno solo la pone en porcentaje. En cantidad queda nula, porque esos contratos aún no tienen unidad de Inventarios; así la `0062` sigue sin depender de la `0007`.
- `cultivos.rentas_vigentes_de_contrato` devuelve además la unidad de cada renta (texto e identificador) y la unidad base de su artículo. Como cambia lo que devuelve, se borra y se crea de nuevo, con sus permisos.
- `parcelas.contrato_por_cambiar` lleva la unidad con que quedará el contrato (texto e identificador) y la confirmación, en lugar de `cambiaLaUnidad`.
- Eliminar una unidad que usa una renta se rechaza con su mensaje: «Alguna renta en especie de Cultivos usa esta unidad: inactívela en lugar de eliminarla.»
**4. Pruebas (se escriben antes de unir)**
*Unidad* (reemplaza la prueba 15):
- Los cuatro caminos: quitar la unidad y después poner otra; del texto «quintales» a la unidad Libra; pasar a porcentaje y volver con otra unidad; cambiar un texto por otro.
- Del texto a la misma unidad: «Quintal» pasa y «quintales» pide confirmar; confirmado, pasa y queda en la auditoría.
- Una renta anulada no cuenta. Editar otra cosa y terminar el contrato no preguntan.
- Guardar sin mandar la unidad, como hace hoy la pantalla, pasa; elegir otra después se rechaza.
- Se corrige la de `cultivos-renta-pacto.api.prueba.ts` (líneas 171 a 196), que acepta pasar del texto a cualquier unidad.
*Una vez por ciclo* (pruebas 4 y 5):
- La primera renta en porcentaje, sin cosecha, se guarda con la marca.
- La base rechaza dos marcadas en el mismo ciclo y en meses distintos.
- Café en tres cortes: con cosecha registrada, las siguientes entran sin marca y rige el tope duro. También varios cortes en un mismo mes, con un solo devengo.
- `RepositorioDeAsignacionesDrizzle.agregar`, sin el candado, da los dos errores propios.
*Cierre* (reemplaza la prueba 16, por API). Se quita «silo principal y maíz coproducto», que contradice §22.3: el surco cortado para silo ya no da grano. Milpa con destino Grano (maíz principal), destino Silo (silo principal) y frijol sin destino, al 20 % y con `estimado_mensual_con_ajuste`:
| Contrato | Ciclo | Debe quedar |
| Maíz | Grano, 50 quintales a Q175.00 | 10 quintales, Q1,750.00 |
| Sin artículo | Silo, 30 toneladas a Q450.00 | 6 toneladas de silo, Q2,700.00, con su aviso |
| Maíz | Silo | La propuesta trae silo por confirmar y no se rechaza. Sin confirmar no cierra; confirmado, devenga silo; a cero con motivo, cierra. Con `bloquear`, solo cierra a cero |
| Frijol | Grano, con frijol cosechado | Sale del frijol |
| Maíz | Tabaco | No se devenga sin confirmar |
| Maíz | Maíz y silo sin destino, todo cortado para silo | Propone silo por confirmar, no cero |
- Con `a_la_cosecha`, los mismos casos no devengan y sale el aviso con contrato, producto y unidad.
- Un contrato de frijol que empieza después de la última cosecha de maíz entra al cierre. Uno que empieza después de toda cosecha queda en cero y no pregunta.
- El doble `RentasDelCicloEnMemoria` deja de ignorar lo que recibe: lo guarda y responde según eso.
**5. Pasos nuevos: CU-5dp (servidor) y CU-5dpc (pantallas). Obligatorios antes del primer cliente con renta en porcentaje**
- **Calidades y varios productos.** Hoy el tope mira un solo artículo: de 1,000 libras de tabaco (400 de primera y 600 de otras clases), el 20 % son 200 libras, y el sistema topa en 80. El contrato dirá si paga de un producto o de toda la cosecha (maíz y frijol); las calidades de un mismo producto (§22.4) contarán juntas, y el tope, el saldo y el único irán por contrato, ciclo y artículo.
- **Cómo se valúa.** El agrónomo propone el promedio ponderado, y el contador, cada calidad a su precio. El total es el mismo; lo elige el diseño.
- **Lo que falta de renta al cerrar con `a_la_cosecha`.** El cierre lo propone, y quien cierra puede bajarlo, hasta cero, con motivo. Ya es así con la renta estimada por mes («CU-8: hallazgos de la revisión», decisión 4: «No hay «solo avisar»»). Que aquí solo avisara fue decisión del programador, sin confirmar. No hay clave nueva: `ajuste_al_cerrar` pasa a regir lo que falta en las dos políticas. Lo que sobra sigue rechazando el cierre, y los cierres ya hechos no cambian.
- **Unidad base del artículo.** Inventarios deja cambiarla mientras el artículo no tenga movimientos, aunque ya haya renta devengada en ella. El paso lo corrige.
- Lo diseña `arquitecto-de-datos` y lo validan `contador-guatemala` y `agronomo-guatemala`. Conviene después de CU-7h, que revisa la renta por parcela, y de CU-5f, que toca los mismos archivos.
**6. Qué queda fijo, y por qué**
- Manda el artículo del contrato si se cosechó: es lo pactado.
- La unidad no se cambia con renta vigente. No lo impone una ley: el tope sumaría unidades distintas, y ninguna empresa trabaja así.
- Un texto que no coincide se confirma: solo quien conoce el trato sabe si es la misma unidad. Con la unidad de Inventarios en los dos lados no se pregunta.
- No hay claves nuevas. La descripción de `articulo_distinto` pasa a decir que compara con el artículo del contrato (o con sus rentas, si no tiene) y que también rige al cerrar.
- Nada depende del régimen de IVA o ISR ni de ser agente de retención.
**7. Otros textos por corregir**
- **Este diseño:** el apartado 15 queda respondido aquí. Cambian los apartados 4, 7, 8, 9, 12, 13 y 14 (la columna, la comparación, los mensajes y las pruebas) y el 16 (se quita «Un contrato solo con texto que cambia su unidad… sigue como hoy»). En «CU-5de hecho», la decisión 2 y los pendientes de P-1 a P-4, del rodeo y de las pruebas.
- **Fila CU-5de de §16:** pasa a «Hecho» cuando estén P-3, P-4 y las pruebas.
- **Fila CU-5dec**, se agrega: confirmar la misma unidad al editar el contrato; en el cierre, el producto usado, la confirmación por contrato y la salida cuando la empresa bloquea; en un contrato en porcentaje, la ayuda «Si no elige, la renta se calcula con el producto principal de cada siembra»; y en el servidor, que `unidad_de_renta_distinta` salga solo en la primera renta del contrato con ese artículo y no cada mes.
- **Filas nuevas:** CU-5dp y CU-5dpc.
- **`docs/PLAN.md`:** bitácora.
- **`docs/DONDE-QUEDAMOS.md`:** no nombra CU-5dec en la tanda en marcha, y hay que lanzarla. Mientras falte, editar un contrato en pantalla le quita el artículo y la unidad. En lo obligatorio: CU-5dec antes del primer cliente que use Parcelas o Cultivos, y CU-5dp con CU-5dpc antes del primero con renta en porcentaje.
**8. Pendientes que no frenan**
- `contador-guatemala`: cotejar con el texto oficial los artículos citados y la Sección 20 de la NIIF para las Pymes, que no pudo abrir. Mientras tanto no se citan en pantalla.
- El Código Civil (art. 1880) pide que la renta sea «cierta y determinada». Si un porcentaje lo cumple, lo revisa cada empresa con su abogado: el sistema solo registra lo pactado.
**Cómo se programó la respuesta**
- ~~La cosecha de cada producto se lee por producto del cultivo y artículo del contrato; no hubo función SQL nueva para el cierre.~~
  Ya no vale: ver el punto 3 de la respuesta del 2026-12-23, más abajo.
- Lo que la tabla de avisos no dice se escribió con su misma forma: sin artículo y con la última renta de otro producto («no tiene
  artículo (dice «…») y su última renta fue de otro producto…»); con `a_la_cosecha` y `bloquear`, «…: revise si falta devengar»; y con
  el producto ya confirmado, «…: paga maíz y este ciclo no lo cosechó. La renta se calculó sobre Silo.»
- La propuesta marca la fila con `articuloDistinto` = `por_confirmar` | `bloqueado` (nulo en los cierres ya hechos).
- El motivo de la auditoría se escribe cuando llega `confirmarMismaUnidad` y la edición cambia la unidad o la forma.
### Respuesta del representante del usuario (2026-12-23): CU-5de, segunda revisión (precio por destino, última renta y lo cosechado)
El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de los dictámenes de `agronomo-guatemala` y `contador-guatemala` y de leer el diseño y el código; el representante no ejecutó pruebas. Completa P-3 y P-4 de la respuesta del 2026-12-22.
| 1. Precio de la renta con el artículo en varios destinos | El del destino del ciclo; si no hay, el de la fila sin destino; nunca el de otro | Los precios del catálogo | **Sí** |
| 2. Qué cuenta como última renta del contrato | También lo que devengó un cierre vigente | `cultivos.renta_en_especie.articulo_distinto` (`avisar` de fábrica) | **Sí** |
| 3. Revisión de datos de la `0062` | Sigue pendiente y se amplía | Nada | **Sí** |
| 4. De dónde sale lo cosechado | De las cosechas vigentes del ciclo, no del catálogo | Nada | **Sí** |
| 5. Contrato sin artículo cuando cambió el principal | El que se cosechó como principal | Nada | **Sí** |
| 6. La renta del cierre al cambiar el contrato (P-4) | Cuenta para la unidad, la forma, las parcelas y la anulación | Nada | **Sí** |
| 7. Precio que se registra si nadie lo anota | El mismo que se propone | `cultivos.renta_en_especie.dias_para_devengo_antiguo` (90) | No: CU-5dec |
| 8. Quitar del catálogo un producto ya cosechado | Se permite, con aviso | Nada | No: CU-5dec |
- La deuda con el arrendante nace del contrato y de lo que se cosechó. Ni el orden de las filas ni un cambio posterior del catálogo pueden cambiarla.
- El punto 1 repite la regla ya decidida para el deterioro: «Nunca se toma el principal de otro destino ni el precio más alto».
- El punto 2 hace cumplir P-3: «pide confirmar» y «sin volver a preguntar».
- No se escala al dueño: no hay gasto, nada irreversible ni cambio a una decisión suya. Los especialistas coinciden en el fondo.
- **`agronomo-guatemala`: correcto con ajustes.** El mismo maíz vale distinto según sea grano, semilla o elote. Para el dueño de la tierra, lo que se le liquida al cerrar es la renta del año. El catálogo se arregla entre temporadas y eso no cambia lo que salió de la parcela. Advirtió que `renglones_para_cierre` deja fuera cosechas de las que el arrendante sí cobra. Es experiencia de campo y reglas ya decididas, no norma.
- **`contador-guatemala`: correcto con ajustes.** Con 10 quintales, el precio equivocado (Q120.00 en vez de Q175.00) baja Q550.00 el costo y la deuda. Un ajuste positivo del cierre crea la misma deuda que un devengo mensual. Se apoya en el Código Civil (arts. 1386, 1519 y 1880), leído en una copia no oficial, y en la NIIF para las Pymes (2.36, 13.10 y 21.7), citada según este diseño. El orden de los precios, qué es «la última renta» y qué principal se usa son opinión profesional: ninguna ley los fija.
| Contrato sin artículo y principal cambiado | Primero el principal de hoy, si se cosechó | Primero el que se cosechó como principal | **El que se cosechó como principal.** El catálogo de hoy solo desempata |
| Devengo y ajuste del mismo mes | Gana el ajuste | Por fecha: el devengo, al último día de su mes | **Gana el ajuste**, porque liquida la temporada |
| Ajuste negativo | No cuenta | No cuenta, y si deja la renta en cero, los devengos revertidos tampoco | **Lo del contador** |
**1. Precio de catálogo de la renta**
| Caso | Precio |
| El artículo tiene fila en el destino del ciclo | El de esa fila |
| No la tiene, pero hay fila sin destino | El de la fila sin destino |
| El ciclo no tiene destino | Solo el de la fila sin destino |
| La fila que toca no tiene precio, o el artículo solo está en otros destinos | Ninguno: se pide con `renta_sin_valor_para_ajustar`, como hoy |
- Si la fila del destino existe sin precio, no se salta a otra.
- Bajar la renta a cero con motivo sigue sin pedir precio.
**2. La última renta del contrato**
| Registro | ¿Cuenta? |
| Devengo vigente | Sí, salvo que el cierre haya dejado en cero la renta de ese contrato, ciclo y artículo |
| Ajuste con cantidad positiva de un cierre vigente | Sí |
| Ajuste en cero con motivo | No: no se entregó nada |
| Ajuste negativo | No |
| Ajuste de un cierre revertido | No |
- **Cuál es la última:** el devengo se ubica por su mes, y el ajuste, por el mes de la fecha del cierre. En el mismo mes gana el ajuste. Entre dos ajustes, el de fecha de cierre posterior; si el empate sigue, el que se registró después.
- Rige igual al cerrar y al devengar a mano.
- Es una lectura aparte, solo para saber el último artículo. Los ajustes no se suman a `rentasVigentesDelContrato`, que alimenta otras revisiones al devengar.
| Contrato | Año pasado | Este año | `avisar` | `bloquear` |
| Sin artículo | Cerró con maíz | Tabaco | Pide confirmar | No devenga |
| Maíz | Cerró con silo confirmado | Silo | Pasa con aviso | No devenga |
| Maíz | Cerró con silo confirmado | Maíz | Pasa: es lo pactado | Pasa |
| Maíz | Silo bajado a cero con motivo | Silo | Pide confirmar | No devenga |
**3. Lo cosechado del ciclo**
- Qué se cosechó, cuánto y hasta cuándo sale de los renglones de **todas las cosechas vigentes del ciclo**, sin mirar cómo se valuaron, si se recibieron tras el cierre ni si quien cierra ve la bodega. Es el alcance de `cosechado_del_articulo_por_fecha`.
- **No se usa `cultivos.renglones_para_cierre`:** solo trae cosechas con `valuacion = 'costo'` y no recibidas tras el cierre. Hace falta otra lectura, con artículo, papel, fecha y cantidad, acotada a la empresa activa. Su forma la decide `arquitecto-de-datos`; puede ir en la `0062`, que todavía no está en `main`.
- El papel es el guardado en el renglón. Si un artículo tiene varios en el ciclo, vale como principal si alguno lo es, y como subproducto solo si todos lo son.
- Del catálogo de hoy salen solo el precio de referencia y el principal del destino.
- Si el artículo del contrato está entre lo cosechado para ese contrato, es el pactado, aunque ya no esté en el catálogo.
- La vida del ciclo, los avisos y la renta ya devengada (`usadoSinCosecha`) usan esta misma lectura.
*Sin artículo en el contrato, o si el pactado no se cosechó.* De lo cosechado para ese contrato, sin subproductos:
1. El que se cosechó como principal, si es uno solo.
2. Si hay varios cosechados como principal, el que hoy es principal del destino. Si ninguno lo es, la renta queda en cero y el aviso los nombra.
3. Si ninguno se cosechó como principal: el principal de hoy, si se cosechó; si no, el único otro producto; si hay varios, cero con el aviso que los nombra.
Los avisos, la confirmación y el bloqueo de P-3 no cambian.
**4. La renta del cierre al cambiar el contrato (completa P-4)**
- Un ajuste positivo de un cierre vigente cuenta como renta devengada al comparar la unidad y la forma de renta, al quitar parcelas y al anular el contrato. Su unidad es la unidad base de su artículo.
- **No cuenta** para «cada mes cae dentro de la vigencia» ni para el tope por período. Un ciclo puede cerrarse después de vencido el contrato, y contar el mes del cierre impediría editarlo o terminarlo.
- Una renta hecha al cerrar no se anula: se reabre el ciclo. Si la que impide el cambio es de un cierre, `contrato_con_renta_devengada` dice, por la unidad: «El contrato ya tiene renta en {unidad}, devengada al cerrar un ciclo. Si la unidad se anotó mal, reabra ese ciclo, corrija el contrato y ciérrelo de nuevo. Si el trato cambió, termine este contrato y registre otro.» No nombra el ciclo, porque quien edita puede no verlo.
- `arquitecto-de-datos` decide si `rentas_vigentes_de_contrato` marca de dónde viene cada renta o si va otra lectura.
**5. Revisión de `arquitecto-de-datos`, antes de unir.** No hay constancia de ella y ningún otro dictamen la reemplaza. Se hace cuando estén los cambios de arriba y se anota aquí. Cubre:
- `asignaciones.unidad_id`, con su llave, índice y relleno;
- `rentas_vigentes_de_contrato`;
- la lectura nueva de lo cosechado;
- la lectura de la última renta;
- el número de la migración: CU-CT-c también trae una `0062` en Cultivos.
**6. Pruebas (se escriben antes de unir)**
- **Precio:** maíz a Q175.00 en Grano y a Q120.00 en otro destino, con las filas insertadas en los dos órdenes: siempre Q175.00. La fila de Grano sin precio y la otra a Q120.00: pide el valor. Artículo solo en otro destino: pide el valor.
- **Última renta, con la base real y dos ciclos seguidos del mismo contrato:** los cuatro casos de la tabla del punto 2, uno con el primer cierre reabierto, uno con los devengos revertidos hasta cero, y el mismo contrato al devengar a mano.
- **Cosechado, quitando del catálogo un producto ya cosechado:** contrato de maíz con maíz y frijol cosechados; contrato sin artículo con el principal cambiado; última cosecha del producto quitado; renta ya devengada de ese producto, sin aviso falso.
- **Alcance:** una cosecha `valor_de_referencia`, una `otros_ingresos`, una recibida tras el cierre en un ciclo reabierto y una en una bodega que quien cierra no ve. Todas cuentan.
- **Principal:** el principal de hoy se cosechó como coproducto y otro como principal: manda el que se cosechó como principal.
- **Contrato:** con toda su renta en ajustes del cierre, cambiar la unidad o la forma y anularlo se rechazan; cerrar después de vencido el contrato no impide editar otro dato.
**7. Pasan a CU-5dec (no frenan)**
- **El precio que se propone es el que se registra.** Si quien cierra no anota el valor, el cierre usa el mismo orden de la propuesta: último devengo; si es antiguo, o no hay, la cosecha más reciente; si no hay cosecha que sirva, el último devengo; al final, el catálogo.
  - Cambia lo que dijo el representante el 2026-12-15 y el 2026-12-21 («último devengo y luego precio de referencia»), no una decisión del dueño.
  - Vale también para quien no tiene `cultivos.costos.ver`: el servidor aplica el precio y no lo muestra.
  - Va con la pantalla para que el valor que se ve y el que se guarda cambien a la vez. Los cierres ya hechos no cambian.
- **Quitar del catálogo un producto con cosechas en ciclos abiertos** se permite, con este aviso: «Este producto tiene cosechas en ciclos abiertos. Esas cosechas siguen contando para la renta y el cierre.» No se bloquea porque ya no cambia ninguna cifra y estorbaría el arreglo entre temporadas.
**8. Qué queda fijo, y por qué**
- El precio del destino, lo cosechado y la última renta son hechos, no preferencias. Lo que varía entre empresas (aceptar o no otro producto, los días del devengo antiguo, los precios) ya se configura.
- Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención.
**9. Otros textos por corregir**
- **«Cómo se programó la respuesta»:** la línea «La cosecha de cada producto se lee por producto del cultivo…; no hubo función SQL nueva para el cierre» deja de valer.
- **P-3 del 2026-12-22:** donde dice «Del principal del destino del ciclo», remitir al punto 3 de esta respuesta.
- **Respuestas del 2026-12-15 (CU-8, segunda revisión, punto 1) y del 2026-12-21 (vista sin valores ni precios, punto 4):** remitir al punto 7.
- **Fila CU-5de de §16:** de «Hecho» a «En corrección», hasta que estén los puntos 1 a 6.
- **Fila CU-5dec:** sumar las dos tareas del punto 7.
- **`docs/PLAN.md` (bitácora) y `docs/DONDE-QUEDAMOS.md`:** CU-5de no se une hasta la revisión del punto 5.
**10. Pendiente que no frena**
- `contador-guatemala`: cotejar con el texto oficial los artículos citados y la NIIF para las Pymes, incluida la Sección 20. Mientras tanto no se citan en pantalla.
**Cómo se programó (2026-12-23)**
- Precio: `precioDeCatalogo` (`dominio/producto-principal.ts`).
- Última renta: `ultimoArticuloEntregado` (`dominio/ultima-renta-entregada.ts`) sobre devengos y ajustes de cierres vigentes, leídos con la
  seguridad por localidad (`ultima-renta-del-contrato.drizzle.ts`). La usan el cierre y el devengo a mano.
- Lo cosechado: función nueva `cultivos.renglones_cosechados_del_ciclo` y `cosechadoPorArticulo` (`dominio/lo-cosechado.ts`).
- Contrato: `cultivos.rentas_vigentes_de_contrato` suma los ajustes positivos de cierres vigentes y los marca con `del_cierre`.
- Las dos funciones van en la migración `0063_cu5de_cosechado_y_renta_del_cierre`; la `0062`, ya escrita, no se tocó.
- Con un producto quitado del catálogo ya no hay precio de referencia: si tampoco hay devengo, se pide el valor
  (`renta_sin_valor_para_ajustar`, también en la propuesta) hasta que CU-5dec aplique el punto 7.
**Corregido tras la revisión de Opus (2026-12-23)**
- **Candado al cerrar** (sin migración): `CerrarCiclo` toma `renta-del-contrato:<id>` de cada contrato del ciclo, en orden de
  identificador, y vuelve a leer los contratos, los devengos y la última renta antes de calcular (`contratos-del-cierre.ts`). La
  propuesta no lo toma. Si el cierre se cruza con quien edita o anula el contrato, una de las dos operaciones recibe
  `operacion_ocupada` o la regla del contrato (apartado 11 del diseño de datos); nunca pasan ambas.
- **Aislamiento:** `renglones_cosechados_del_ciclo` y `rentas_vigentes_de_contrato` tienen prueba con otra empresa activa, sin
  empresa y sin `execute` para `public`.
**Punto 5, hecho el 2026-12-23: la revisión de `arquitecto-de-datos` salió «unir», sin nada alto ni medio.** Lo que se le pidió mirar, además de su lista: que la
migración `0063` y el candado del cierre. El número: CU-CT-c (`8d556063`) y CU-9d (`db720aee`) también traen una `0062` en
Cultivos; lo que se una después borra sus migraciones, las vuelve a generar detrás (la `0063` de este paso se corre con ellas)
y actualiza los números citados aquí.
### CU-9d: diseño de datos (2026-12-23)
Diseño de `arquitecto-de-datos` para la fila CU-9d de §16. Cumple las decisiones de «Respuesta del representante del usuario
(2026-12-22): CU-5f, fecha del gasto de una compra anterior al inicio de la empresa» (en adelante, «la respuesta de CU-5f») y amplía
la decisión 1 de «Respuesta del representante del usuario (2026-12-21) a los hallazgos de la revisión de CU-9». No cambia ninguna.
**Corregido el mismo día** con el dictamen de `contador-guatemala` y la «Respuesta del representante del usuario (2026-12-23): CU-9d», que
está al final, tal cual, y ya está aplicada en los puntos 1 a 13. Las siete preguntas tienen respuesta (punto 13). Falta que `seguridad`
confirme P-7 (**ya la confirmó:** respuesta «P-7 cerrada», al final).
El SQL se probó en una base propia con el esquema completo (PostgreSQL 16) y con el papel `arrancar_app`: lo comprobado ahí dice
«(probado)». `CU/` es `servidor/src/modulos/cultivos/` y `CARGA/` es `CU/aplicacion/casos-uso/carga-inicial/`. «Compra anterior»,
«fecha de efecto» y los datos comunes de las pruebas son los de la respuesta de CU-5f.
- **Una migración, solo de funciones.** No hay tablas, columnas, checks, llaves, índices, políticas RLS ni privilegios nuevos, ni datos
  que migrar. Hace falta por dos razones: quien cambia la fecha de inicio o cierra la carga puede no ver todas las localidades, y con su
  RLS el sistema aceptaría el cambio sin avisar (S-1); y el saldo que recibe la apertura se calcula en una función de la base.
- **(a)** Los cargos ya no impiden cargar, corregir ni quitar el saldo inicial. Lo impide que ya haya salido costo del ciclo. Una cosecha
  que entró en Q0.00 no lo impide, pero se avisa.
- **(b)** Cultivos rechaza la fecha de inicio que deje antes de ella un registro vigente con costo. Un pago o una renta se compara por su
  fecha real, aunque un mes cerrado la haya movido. Lo anulado no cuenta, aunque se anule después.
- **Al mover la fecha, lo anulado no se suma al saldo.** El saldo nuevo es lo que el ciclo llevaba en proceso el día anterior al inicio
  nuevo: las cosechas y las pérdidas se restan, y las compras quedan fuera porque se asignan otra vez (punto 6, «El camino completo»).
- **Regla de la fecha.** Para que lo anterior también sea cierto en la apertura, lo que nace de un hecho anterior al inicio de la empresa
  cuenta en la fecha de ese hecho, con su anulación y sus recálculos. Sin esta regla, la apertura al 31/01/2027 del ejemplo traería
  Q25,800.00 en vez de Q25,000.00 (probado).
- **(c)** La revisión del cierre avisa, sin bloquear ni mostrar montos, de las compras anteriores cargadas aparte del saldo y de los cortes
  que no son el día anterior al inicio. Si todavía quedan costos anteriores al inicio, **pide motivo** para cerrar.
- **Una lectura nueva** dice, antes de escribir el monto, qué compras anteriores ya están cargadas y si el saldo se puede cambiar. La usa
  CU-9c.
- **El Libro de compras no debe rechazar el cambio de fecha** por las compras ya registradas; solo avisar. El hueco está en Contabilidad.
  Eso y lo demás que salió de aquí son cinco pasos que ya tienen fila (punto 12). CU-9d no los espera.
- **Lo que CU-9 dejó por confirmar:** el estado del ciclo al quitar el saldo está en el punto 5; reabrir la carga con un mes posterior
  cerrado, en CT-FI-c (punto 12).
#### 2. Lo encontrado en el código
| # | Hallazgo | Consecuencia |
| 1 | Lo único que impide (a) es `CARGA/filas-del-saldo-inicial.ts:114`: rechaza si hay cualquier fila que no sea `saldo_inicial`, aunque esté anulada | Se cambia esa guarda. Lo demás de los tres casos de uso sirve |
| 2 | Al quitar el saldo, un ciclo sin siembra real vuelve a «planificado» (`CU/dominio/ciclo.ts:198`). Con cargos sería falso: pasar a «en curso» no se deshace (`:153-157`), y un ciclo planificado no recibe la bolsa común (`CU/infraestructura/persistencia/ciclos-para-repartir.drizzle.ts:63`) ni se divide (`CU/aplicacion/casos-uso/divisiones/planear-division.ts:24`) | El estado al quitar cambia (punto 5) |
| 3 | El saldo de un ciclo a una fecha suma por `fecha` (migración `0052`, línea 22), y la fila contraria lleva el día en que se anuló | Regla de la fecha (punto 4) |
| 4 | Al cambiar la fecha, Cultivos solo mira los cortes (`CARGA/validar-fecha-de-inicio.ts:26-29`) | (b), en el punto 6 |
| 5 | Empresas avisa en la primera captura y en cada cambio, dentro de su transacción y antes de guardar (`servidor/src/modulos/empresas/aplicacion/casos-uso/datos-de-empresa/establecer-fecha-de-inicio.ts:25-30`). El error de quien escucha deshace el cambio, y su texto sale en el campo de la fecha | (b) cubre los dos casos sin tocar Empresas |
| 6 | Un inicio de producción anterior al inicio de la empresa ya lo rechaza Activos fijos, en la misma transacción (`servidor/src/modulos/activos-fijos/aplicacion/casos-uso/activos/comprobaciones-de-activo.ts:84`) | No hay hueco; solo una prueba que lo cuide |
| 7 | El Excel carga saldo solo a ciclos que crea el mismo archivo (`CU/aplicacion/casos-uso/ciclos/crear-ciclo-de-excel.ts:73`) | (a) no pasa por Excel. El aviso del corte, sí |
| 8 | El cliente muestra cada hallazgo como «Aviso: **nombre**. mensaje» (`cliente/src/modulos/empresas/componentes/RevisionDeModulos.vue:60-62`) | Los mensajes no repiten el nombre del registro |
| 9 | Con el mes cerrado, una asignación se mueve al primer día abierto (`CU/dominio/fecha-de-asignacion.ts:23-30`): un pago del 10/01/2027 asignado con enero cerrado queda con `fecha` 01/02/2027. Una renta guarda en `fecha_del_origen` el día 1 de su mes (`CU/aplicacion/casos-uso/asignaciones/preparar-renta-en-especie.ts:79`) | (b) compara la fecha real: en el pago, `fecha_del_origen`; en la renta, `mes` (punto 6) |
| 10 | Los hallazgos de Cultivos solo saben ser `aviso` (`CARGA/hallazgos-de-carga-inicial.ts:7-12`). Empresas ya exige el motivo si algún módulo lo pide (`servidor/src/modulos/empresas/aplicacion/casos-uso/datos-de-empresa/cerrar-carga-inicial.ts:89`), y el cliente ya muestra esos hallazgos en rojo y como «Diferencia:» | `costos_anteriores_al_inicio` pide motivo sin tocar Empresas ni el cliente (punto 7) |
| 11 | Al cambiar la fecha responde el primer módulo que la rechaza, en el orden en que se registran (`servidor/src/modulos/core/mediador/aplicacion/mediador.ts:142-151` y `servidor/src/modulos/indice.ts:23-43`). Inventarios y Contabilidad van antes que Cultivos | Con una aplicación o una cosecha vigente, la persona ve primero el mensaje de Inventarios. Lo que hay que corregir en la bodega va también en la ayuda (CU-9c) |
| Tema | Elegida | Descartadas |
| (a) Qué impide cambiar el saldo | Que hoy haya costo fuera del ciclo: una salida que no suma cero o una división vigente | Cualquier cosecha o pérdida registrada: una cosecha en Q0.00 no sacó costo, y lo anulado dejaría el ciclo atrapado |
| (a) Cosecha en Q0.00 | Dejar cambiar el saldo y avisar (P-2) | Rechazarlo: no sacó costo. No decir nada: lo que ya se vendió de ella queda sin costo hasta cerrar el ciclo |
| (a) Compras anteriores ya cargadas | Mostrarlas antes de escribir el monto y otra vez al guardar (P-1) | Exigir una confirmación, como en CU-5f |
| (b) Qué cuenta | El registro vigente con fecha anterior a la nueva | Que las filas sumen cero antes de esa fecha: quien decide en febrero empezar en febrero anula con fecha de febrero, y esa suma nunca daría cero |
| (b) Con qué fecha se compara | La real: en un pago, la del movimiento; en una renta, la suya o el último día de su mes, la que sea menor; en lo demás, `fecha` | Solo `fecha`: un mes cerrado puede haberla movido. `fecha_del_origen` también en la renta: guarda el día 1, y la del mes en que empieza la empresa contaría sin deber |
| (b) Dónde se revisa | En el aviso de Empresas, como los demás módulos | Un disparador en `empresas.cargas_iniciales`: cubriría Cultivos apagado, pero pediría anular registros de un módulo que no se puede abrir |
| (b) Los cortes | Se avisan; no se mueven | Moverlos solos, como hace Inventarios: el monto es «al 31/12/2026», y moverlo diría que ya incluye enero |
| Regla de la fecha | Una función en la base, que usan la apertura, dos reportes y el costeo de cosechas y pérdidas | Repetir la condición en cada consulta; o cambiar la `fecha` de la fila contraria, porque el auxiliar no se edita (§5.16) |
| (c) Cómo se cuenta | Una función con lo de toda la empresa; la consulta del servidor le pone nombre a lo que ve quien revisa | Dos consultas, una que nombra y otra que cuenta: podrían no coincidir |
| (c) Costos anteriores al inicio | Pedir motivo, sin bloquear | Solo avisar: es el estado que (b) no deja crear, y el costo puede contar dos veces |
#### 4. Migración y regla de la fecha
Se genera con `npm run bd:generar -w servidor -- cultivos cu9d_saldo_inicial_y_fecha_de_inicio --custom`, que al unir quedó como `0064`
(la `0062` y la `0063` son de CU-5de). Seis funciones: cinco nuevas y una que se reemplaza.
| Función | Qué da | Quién la usa |
| `cultivos.fecha_para_saldos(date, date, date)` | La fecha con que una fila cuenta en un saldo | La siguiente, dos reportes y el costeo de cosechas y pérdidas |
| `cultivos.saldos_de_auxiliares(date)` | La de la `0052`, con la regla de la fecha | Contabilidad y la revisión del cierre, como hoy |
| `cultivos.costos_antes_de(date)` | Por tipo, cuántos registros vigentes con costo hay antes de la fecha, por su fecha real, y la del primero | (b) y (c) |
| `cultivos.revision_de_saldos_iniciales(date)` | Compras anteriores y cortes por revisar, un renglón por registro | (c) |
| `cultivos.ciclo_con_registros_propios(uuid)` | Si el ciclo tuvo algo más que su saldo inicial | Quitar el saldo |
| `cultivos.cosechas_sin_costo(uuid)` | Cuántas cosechas vigentes del ciclo entraron a la bodega en Q0.00 | El aviso al cargar y al corregir |
**La regla.** En un saldo a una fecha, la fila cuyo hecho es anterior al inicio de la empresa cuenta en la fecha del hecho; las demás, en su
`fecha`, como hoy. El auxiliar ya guarda las dos fechas («CU-6e: diseño de datos», punto 1). Si no hay hechos anteriores al inicio no cambia
nada, y el saldo inicial queda igual, porque su hecho es el corte. La bolsa común no la necesita: solo suma lo vigente. Hay tres precedentes:
en Cultivos, la reapertura de un cierre ya se revierte en la fecha del hecho (§5.16); en Inventarios lo anulado no cuenta en ningún corte (`servidor/src/modulos/inventarios/infraestructura/persistencia/lecturas-para-contabilidad.drizzle.ts:56`)
y en Activos fijos, el costo de una división anulada tampoco (`diseno-contabilidad.md`, respuesta de CT-ORI-b del 2026-12-22, decisión 2).
Al 31/01/2027, con un saldo de Q25,000.00, una labor de Q800.00 del 01/01/2027 anulada el 05/02/2027 y la empresa movida al 01/02/2027
(probado):
| Lectura | Hoy | Con la regla |
| Apertura y «Cultivos en proceso» al 31/01/2027 | Q25,800.00 | Q25,000.00 |
| «Movimiento de activos biológicos» de febrero, con otra labor de Q300.00 en ese mes | Inicial Q25,800.00, cargos −Q500.00, final Q25,300.00 | Inicial Q25,000.00, cargos Q300.00, final Q25,300.00 |
El archivo va así (probado). `saldos_de_auxiliares` se copia entera de la `0052` con los dos cambios que se indican:
-- CU-9d: saldo inicial de un ciclo con cargos y fecha de inicio de la empresa (`diseno-cultivos.md`, «CU-9d: diseño de datos»).
-- Solo funciones. Las que leen tablas son `security definer`, acotadas a `app.empresa_id` y con `search_path` vacío: quien cambia la
-- fecha de inicio o cierra la carga puede no ver todas las localidades (S-1).
-- La fecha con que una fila del auxiliar cuenta en un saldo: si su hecho es anterior al inicio de la empresa, la del hecho (así lo anulado
-- suma cero en todo corte); si no, su fecha contable. No lee tablas ni fija `search_path`: así PostgreSQL la integra en la consulta. Sin
-- `STRICT`: si la empresa no tiene fecha de inicio, debe devolver la fecha contable y no un nulo.
CREATE FUNCTION cultivos.fecha_para_saldos(p_fecha date, p_hecho date, p_inicio date)
RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN p_hecho < p_inicio THEN p_hecho ELSE p_fecha END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.fecha_para_saldos(date, date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.fecha_para_saldos(date, date, date) TO arrancar_app;--> statement-breakpoint
-- CREATE OR REPLACE FUNCTION cultivos.saldos_de_auxiliares(p_fecha date): igual que en la `0052`, más
--   1) después de `empresa`:
--        inicio AS (
--          SELECT i.fecha_de_inicio AS dia FROM empresas.cargas_iniciales i WHERE i.empresa_id = (SELECT id FROM empresa)
--        ),
--   2) en `de_ciclos`, en lugar de `k.fecha <= p_fecha`:
--        cultivos.fecha_para_saldos(k.fecha, k.fecha_del_hecho, (SELECT dia FROM inicio)) <= p_fecha
-- Los registros vigentes de Cultivos con costo y fecha anterior a la dada, por tipo, con la fecha del primero. Manda la fecha real, que un mes
-- cerrado puede haber movido: en un pago de Bancos, la del movimiento; en una renta, la suya o el último día de su mes, la que sea menor. Una
-- compra va por su fecha de efecto: emitirla antes del inicio es válido.
CREATE FUNCTION cultivos.costos_antes_de(p_fecha date)
RETURNS TABLE (tipo text, cantidad integer, primera date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  ),
  registros AS (
    SELECT 'labor'::text AS tipo, l.fecha FROM cultivos.labores l
     WHERE l.empresa_id = (SELECT id FROM empresa) AND l.estado = 'vigente' AND l.fecha < p_fecha
       AND l.costo_de_jornales + l.carga_laboral > 0
    UNION ALL
    SELECT 'aplicacion', a.fecha FROM cultivos.aplicaciones a
     WHERE a.empresa_id = (SELECT id FROM empresa) AND a.estado = 'vigente' AND a.fecha < p_fecha
    SELECT s.tipo, s.fecha FROM (
      SELECT CASE g.origen WHEN 'linea_de_compra' THEN 'compra' WHEN 'movimiento_bancario' THEN 'pago' ELSE 'renta' END AS tipo,
             CASE g.origen WHEN 'movimiento_bancario' THEN g.fecha_del_origen
                           WHEN 'renta_en_especie' THEN least(g.fecha, (g.mes + interval '1 month' - interval '1 day')::date)
                           ELSE g.fecha END AS fecha
        FROM cultivos.asignaciones g
       WHERE g.empresa_id = (SELECT id FROM empresa) AND g.estado = 'vigente'
    ) s WHERE s.fecha < p_fecha
    SELECT 'depreciacion', d.fecha FROM cultivos.cargos_por_depreciacion d
     WHERE d.empresa_id = (SELECT id FROM empresa) AND d.estado = 'vigente' AND d.fecha < p_fecha
    SELECT 'reparto', r.fecha FROM cultivos.repartos r
     WHERE r.empresa_id = (SELECT id FROM empresa) AND r.estado = 'vigente' AND r.fecha < p_fecha
    SELECT 'cosecha', c.fecha FROM cultivos.cosechas c
     WHERE c.empresa_id = (SELECT id FROM empresa) AND c.estado = 'vigente' AND c.fecha < p_fecha
    SELECT 'perdida', p.fecha FROM cultivos.perdidas p
     WHERE p.empresa_id = (SELECT id FROM empresa) AND p.estado = 'vigente' AND p.fecha < p_fecha
    SELECT 'division', v.fecha FROM cultivos.divisiones_de_ciclo v
     WHERE v.empresa_id = (SELECT id FROM empresa) AND v.estado = 'vigente' AND v.fecha < p_fecha
    SELECT 'cierre', z.fecha FROM cultivos.cierres_de_ciclo z
     WHERE z.empresa_id = (SELECT id FROM empresa) AND z.estado = 'vigente' AND z.fecha < p_fecha
    SELECT 'inicio_de_produccion', t.fecha FROM cultivos.costos_del_ciclo t
     WHERE t.empresa_id = (SELECT id FROM empresa) AND t.origen = 'traslado_a_activo' AND NOT t.es_reversa AND t.fecha < p_fecha
       AND NOT EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo x
                        WHERE x.origen = t.origen AND x.origen_id = t.origen_id AND x.ciclo_id = t.ciclo_id AND x.es_reversa)
  )
  SELECT g.tipo, count(*)::integer, min(g.fecha) FROM registros g GROUP BY g.tipo
REVOKE ALL ON FUNCTION cultivos.costos_antes_de(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.costos_antes_de(date) TO arrancar_app;--> statement-breakpoint
-- Lo que la revisión del cierre lista de los saldos iniciales, con un renglón por ciclo o por localidad:
--   compras_en_ciclo: compras anteriores cargadas a un ciclo con saldo, o nacido de una división en una localidad con saldos;
--   compras_en_bolsa: compras anteriores en la bolsa común de una localidad con saldos;
--   corte_distinto: ciclos cuyo corte no es el día anterior al inicio.
CREATE FUNCTION cultivos.revision_de_saldos_iniciales(p_inicio date)
RETURNS TABLE (hallazgo text, registro_id uuid, cantidad integer, corte date)
  WITH de_la_empresa AS (
    SELECT c.id, c.localidad_id, c.saldo_inicial_en, c.dividido_de_ciclo_id FROM cultivos.ciclos c
     WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND c.estado <> 'anulado'
  con_saldo AS (
    SELECT DISTINCT e.localidad_id FROM de_la_empresa e WHERE e.saldo_inicial_en IS NOT NULL
  compras AS (
    SELECT a.ciclo_id, a.localidad_id FROM cultivos.asignaciones a
     WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND a.estado = 'vigente' AND a.origen = 'linea_de_compra' AND a.fecha_del_origen < p_inicio
       AND a.localidad_id IN (SELECT s.localidad_id FROM con_saldo s)
  SELECT 'compras_en_ciclo'::text, e.id, count(*)::integer, NULL::date
    FROM compras a JOIN de_la_empresa e ON e.id = a.ciclo_id
   WHERE e.saldo_inicial_en IS NOT NULL OR e.dividido_de_ciclo_id IS NOT NULL
   GROUP BY e.id
  UNION ALL
  SELECT 'compras_en_bolsa', a.localidad_id, count(*)::integer, NULL FROM compras a WHERE a.ciclo_id IS NULL
   GROUP BY a.localidad_id
  SELECT 'corte_distinto', e.id, NULL, e.saldo_inicial_en FROM de_la_empresa e WHERE e.saldo_inicial_en <> p_inicio - 1
REVOKE ALL ON FUNCTION cultivos.revision_de_saldos_iniciales(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.revision_de_saldos_iniciales(date) TO arrancar_app;--> statement-breakpoint
-- Si el ciclo tuvo algo más que su saldo inicial, vigente o anulado. Una labor, una aplicación o una cosecha sin costo no deja fila en el
-- auxiliar: por eso se miran sus tablas. `security definer`: quien quita el saldo puede no ver la bodega de una cosecha.
CREATE FUNCTION cultivos.ciclo_con_registros_propios(p_ciclo uuid)
RETURNS boolean
  SELECT EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo k
                  WHERE k.ciclo_id = p_ciclo AND k.empresa_id = (SELECT id FROM empresa) AND k.origen <> 'saldo_inicial')
      OR EXISTS (SELECT 1 FROM cultivos.labores l WHERE l.ciclo_id = p_ciclo AND l.empresa_id = (SELECT id FROM empresa))
      OR EXISTS (SELECT 1 FROM cultivos.aplicaciones a WHERE a.ciclo_id = p_ciclo AND a.empresa_id = (SELECT id FROM empresa))
      OR EXISTS (SELECT 1 FROM cultivos.cosechas c WHERE c.ciclo_id = p_ciclo AND c.empresa_id = (SELECT id FROM empresa))
REVOKE ALL ON FUNCTION cultivos.ciclo_con_registros_propios(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.ciclo_con_registros_propios(uuid) TO arrancar_app;--> statement-breakpoint
-- Cuántas cosechas vigentes del ciclo entraron a la bodega en Q0.00. No cuentan las de formación, que van a valor de referencia, ni las de solo
-- subproductos. `security definer`: quien carga el saldo puede no ver la bodega de una cosecha.
CREATE FUNCTION cultivos.cosechas_sin_costo(p_ciclo uuid)
RETURNS integer
  SELECT count(*)::integer FROM cultivos.cosechas c
   WHERE c.ciclo_id = p_ciclo AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND c.estado = 'vigente' AND c.valuacion = 'costo' AND c.costo_total = 0
     AND EXISTS (SELECT 1 FROM cultivos.renglones_de_cosecha r WHERE r.cosecha_id = c.id AND r.papel <> 'subproducto')
REVOKE ALL ON FUNCTION cultivos.cosechas_sin_costo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cosechas_sin_costo(uuid) TO arrancar_app;
- **En el servidor, tres consultas suman por `fecha`** y pasan a la regla: los reportes «Movimiento de activos biológicos» y «Cultivos en proceso»
  (`CU/infraestructura/persistencia/consultas-de-reportes-de-costos.drizzle.ts:69-74` y `:100-101`) y `aLaFecha`, que costea cosechas y pérdidas
  (`CU/infraestructura/persistencia/consultas-para-costear.drizzle.ts:68`). Sin ella, una cosecha fechada entre el inicio nuevo y la anulación
  tomaría un costo que ya no existe.
- En las tres, `fecha` se cambia por
  `cultivos.fecha_para_saldos(k.fecha, k.fecha_del_hecho, (select i.fecha_de_inicio from empresas.cargas_iniciales i))`, escrita una sola vez en
  `fecha-para-saldos.sql.ts` (nuevo). La tabla es del módulo base, así que la infraestructura la puede leer (`docs/PLAN.md` §3.2), y la RLS deja ver
  solo la carga de la empresa activa (probado con dos empresas).
- No se tocan los reportes del deterioro ni de rentabilidad, que miden lo ocurrido en el período, ni lo que ya usa `fecha_del_hecho`.
- **Índices.** Bastan los que hay. Con 240,000 filas del auxiliar, 120,000 labores, 40,000 asignaciones y 1,200 ciclos en una empresa, cada
  función tarda menos de 0.2 segundos (probado), y solo corren al cambiar la fecha, revisar el cierre, armar la apertura, cuadrar un mes o quitar
  un saldo.
- **`privilegios-restringidos.ts`** no cambia: no hay tablas nuevas y `costos_del_ciclo` sigue sin `update` ni `delete`
  (`servidor/src/modulos/core/base-datos/restricciones-de-cultivos.ts:75`). El permiso sobre las funciones lo da la migración; se agregan sus firmas a
  la lista de `CU/pruebas/privilegios-de-cultivos.prueba.ts:213-226`.
- **`cultivos.ciclo_con_movimientos` (`0014`) no sirve** para el estado al quitar: cuenta también el saldo y el presupuesto.
**Cada origen del auxiliar, clasificado.** Una prueba recorre `ORIGENES_DE_COSTO` y falla si aparece uno que no esté en esta tabla, para que
un paso futuro no lo olvide:
| Origen | (a) ¿Saca costo del ciclo? | (b) Tipo con que cuenta |
| `saldo_inicial` | No | No cuenta: su corte lo cuida la regla de hoy |
| `jornales` | No | `labor` |
| `insumos`, `recalculo_de_insumos` | No | `aplicacion` |
| `asignacion` | No | `compra`, por su `fecha`, o `pago`, por la del movimiento |
| `renta_en_especie` | No | `renta`, por su `fecha` o el último día de su mes, la que sea menor |
| `depreciacion` | No | `depreciacion` |
| `reparto` | No | `reparto` |
| `ajuste_de_renta` | No | `cierre` |
| `cosecha` | Sí | `cosecha` |
| `perdida` | Sí | `perdida` |
| `liquidacion`, `deterioro_del_ciclo` | Sí | `cierre` |
| `traslado_a_activo` | Sí | `inicio_de_produccion` |
| `traslado_entre_ciclos` | Lo decide la división vigente | `division` |
#### 5. (a) Cargar, corregir y quitar con cargos
**Orden** de los tres casos de uso. Lo nuevo va marcado; lo demás es lo de hoy:
```text
1. Permisos: cultivos.costos.ver y cultivos.ciclos.cargar-saldo-inicial
2. Renglones válidos y, al corregir o quitar, motivo
3. Fecha de inicio y carga abierta (toma `for share` de la carga)
4. Corte anterior al inicio
5. El ciclo, con su fila bloqueada
6. Que esté abierto (hoy, al final, en el dominio)      -> ciclo_no_abierto
7. NUEVO: que no haya salido costo                      -> saldo_inicial_con_costo_salido
8. Al cargar, rubros sin repetir; al corregir o quitar, que haya saldo vigente.
   Con CU-5g, al bajar o quitar el saldo: que no quede
   por debajo de lo marcado «ya está contado»           -> saldo_inicial_con_compras_ya_contadas
9. Rubros activos
10. Cambia el ciclo, agrega las filas y deja la auditoría
11. NUEVO, al cargar y corregir: compras anteriores y avisos en la respuesta
El paso 7 va antes de tocar el auxiliar: si no, en un ciclo dividido respondería `movimiento_anterior_a_la_division`
(`CU/infraestructura/persistencia/guardas-de-division.drizzle.ts:29-35`), que no explica qué hacer.
**Cuándo ya salió costo.** Una de estas dos:
1. Las filas `cosecha`, `perdida`, `liquidacion`, `deterioro_del_ciclo` o `traslado_a_activo` del ciclo no suman cero, cada origen por
   separado. Lo anulado y lo reabierto suma cero. En la práctica, en un ciclo abierto solo quedan cosechas y pérdidas.
2. El ciclo está en una división vigente, como origen o como ciclo nuevo, aunque haya pasado Q0.00. Ya existe la consulta:
   `estaEnDivisionVigente` (`CU/infraestructura/persistencia/referencias-de-siembras.drizzle.ts:124-136`).
Una cosecha en Q0.00, o la de una plantación en formación, no deja fila en el auxiliar
(`CU/aplicacion/casos-uso/cosechas/registrar-cosecha.ts:130-131`): no sacó costo y no impide el cambio (P-2). El auxiliar se lee sin el
recorte por bodega, así que una cosecha en una bodega que el usuario no ve también cuenta.
**La cosecha en Q0.00 se avisa.** Lo que ya se vendió de ella queda sin costo de ventas hasta cerrar el ciclo, que puede caer en otro año. Por
eso, al cargar y al corregir sale el aviso `cosechas_sin_costo`, con la cantidad que da `cultivos.cosechas_sin_costo`: las vigentes con
`valuacion = 'costo'` y `costo_total` en cero. No cuenta las de formación, que van a valor de referencia, ni las de solo subproductos.
**Error nuevo** `SaldoInicialConCostoSalido`, código `saldo_inicial_con_costo_salido` (422). Sus `detalles` llevan `causas` (`cosecha`, `perdida`,
`cierre`, `inicio_de_produccion`, `division`), sin montos. Reemplaza a `SaldoInicialConMovimientos`, que se borra de Cultivos; el cliente no usa
ese código y Cuentas por pagar tiene su propia clase, que no se toca. Si se juntan causas, el texto es el de la primera de estas: ciclo nacido de
una división, salida de costo, ciclo dividido.
**El saldo y lo marcado «ya está contado»** (P-6). Si un saldo baja y queda menor que lo marcado, ese gasto no estaría en ningún lado. Hace falta la
tabla de CU-5g, así que esto lo programa, de los dos pasos, **el que se una de segundo**. Al corregir, si el total nuevo es menor que el de antes, y al
quitar, que es dejarlo en cero, se rechaza cuando alguna de estas dos sumas queda por debajo de lo marcado y vigente:
| Suma de saldos, ya con el cambio | Lo marcado |
| El saldo del ciclo | Como `ciclo`, en ese ciclo |
| Los saldos de todos los ciclos de su localidad | Como `ciclo` o `localidad`, en esa localidad |
- Se comparan totales, no rubros, y lo marcado como `bodega` no entra. Son las dos sumas del punto 7 de CU-5g.
- Una corrección que no baja el total pasa, aunque ya hubiera más marcado que saldo.
- El error es el de CU-5g, `saldo_inicial_con_compras_ya_contadas`, con su texto. Al quitar, estas dos sumas ya incluyen lo que rechaza CU-5g.
- No depende de `cultivos.asignaciones.ya_contado_mayor_que_el_saldo`: esa clave decide al marcar, con la compra y el saldo a la vista.
- Antes de leer las marcas se toma el candado de CU-5g, `cultivos.saldos-iniciales:<localidadId>`, siempre después del ciclo.
- Si el saldo más bajo es el correcto, se deshacen las marcas, se corrige y se marca otra vez.
**Estado del ciclo al quitar el saldo** (lo que pedía confirmar la respuesta del 2026-12-21). `Ciclo.quitarSaldoInicial({ conRegistrosPropios })`:
| El ciclo | Queda |
| Tiene siembra real | «En curso», como hoy |
| Sin siembra real, con algún registro propio, aunque esté anulado o sin costo | «En curso»: el primer registro lo había puesto en curso y eso no se deshace al anular |
| Sin siembra real y con solo su saldo | «Planificado», como hoy |
**Respuesta.** Cargar y corregir agregan a la de hoy, en la raíz, dos listas. Quitar no cambia. La auditoría guarda lo mismo que hoy, sin ellas.
/** Una compra anterior al inicio de la empresa ya cargada aparte del saldo, al ciclo o a la bolsa común de su localidad. */
interface CompraAnteriorDto {
  asignacionId: string;
  anio: number;
  numero: number;
  destino: 'ciclo' | 'bolsa';
  fechaDelOrigen: string; // la de la compra
  fecha: string; // con la que entró su costo
  rubroId: string;
  rubroNombre: string;
  monto: string;
}
// { …lo de hoy, avisos: { codigo: string; mensaje: string }[], comprasAnteriores: CompraAnteriorDto[] }
- Son las asignaciones `vigente` de origen `linea_de_compra` con `fecha_del_origen` anterior al inicio, del ciclo o de la bolsa de su localidad,
  ordenadas por `fecha_del_origen`, año y número (probado). No llevan proveedor ni documento. No se pagina: son pocas.
- No se sabe si ya estaban en el monto escrito: por eso se listan y no se restan. No se pide confirmar (P-1).
- `avisos` lleva, en este orden y solo si aplican, `compras_anteriores_en_ciclo_con_saldo`, `compras_anteriores_en_bolsa_comun`,
  `corte_distinto_del_dia_anterior` y `cosechas_sin_costo`. Los textos están en el punto 9.
**Lectura nueva, `GET /cultivos/ciclos/:cicloId/saldo-inicial`** (`ObtenerSaldoInicialDelCiclo`):
{
  cicloId: string;
  fechaDeInicio: string | null;
  corteEsperado: string | null; // el día anterior al inicio: CU-9c lo propone
  saldo: { fechaDeCorte: string; total: string; renglones: { rubroId: string; rubroNombre: string; monto: string }[] } | null;
  comprasAnteriores: CompraAnteriorDto[];
  impedimento: { codigo: string; mensaje: string } | null;
- `impedimento` es el mismo error que daría la acción, sin lanzarlo, en este orden: `saldo_inicial_sin_fecha_de_inicio`; carga cerrada
  (`saldo_inicial_con_carga_cerrada` si no hay saldo, `correccion_con_carga_cerrada` si lo hay); `ciclo_no_abierto`; `saldo_inicial_con_costo_salido`.
  Los pasos 6 y 7 salen de una sola función, `impedimentoDelCiclo`, en las acciones y en la lectura, para que no se contradigan.
- Sin fecha de inicio, `corteEsperado` va nulo y `comprasAnteriores`, vacía.
- Lee el ciclo sin bloquearlo (`cicloParaLeer`). No reutiliza la lectura de CU-5f: aquella pide otro permiso y también responde por localidad.
**Candados.** No hay nuevos.
| Al mismo tiempo | Qué pasa |
| Saldo y cargo al mismo ciclo | Los dos bloquean la fila del ciclo: el segundo ve al primero. Si va primero el saldo, CU-5f pregunta; si va primero la compra, la respuesta la lista |
| Saldo y compra a la bolsa común | No comparten candado: la compra puede no salir en la respuesta. La recoge la revisión del cierre |
| Saldo y una marca de CU-5g | Los dos toman el candado de la localidad: el segundo ve al primero |
| Saldo y cierre de la carga, o cambio de fecha | `for share` contra `for update` de la carga: uno espera al otro |
#### 6. (b) La fecha de inicio no deja costos antes de ella
**Cómo responden hoy los módulos** a `empresas.fecha_de_inicio_por_cambiar`. Contabilidad, Ventas y cobros, Caja chica, Cuentas por liquidar, Ganadería y Parcelas no
escuchan:
| Módulo | Rechaza si | Si acepta |
| Bancos | Hay saldo del estado de cuenta, o uno global con fecha posterior a la nueva | No mueve nada |
| Libro de compras | Una nota sobre una factura del sistema anterior quedaría del lado equivocado de la fecha | No mira las compras (punto 12) |
| Cuentas por pagar | Un saldo inicial quedaría emitido desde la fecha nueva | No mueve nada |
| Activos fijos | Hay meses de depreciación cerrados, saldos adquiridos o en uso desde esa fecha, saldos divididos u otros activos adquiridos antes | Mueve el corte de sus saldos |
| Inventarios | Hay meses cerrados, **movimientos vigentes anteriores que no son saldo inicial** o capas que chocarían | Mueve la fecha de sus saldos |
| Planilla | Un saldo es de una relación que empezó desde esa fecha | Mueve el corte de sus saldos |
| Cultivos | Un corte es igual o posterior a la fecha nueva | No mueve nada |
**Regla nueva**, la misma que ya sigue Inventarios. Después de revisar los cortes, `ValidarFechaDeInicioEnCultivos` llama a `costosAntesDe(fechaNueva)`; si hay
alguno, lanza `FechaDeInicioConCostosDeCultivos`, código `fecha_de_inicio_con_costos_de_cultivos` (422). Los `detalles` llevan `cantidad`, `primera` y
`porTipo`, de toda la empresa, sin montos ni nombres.
- **Cuenta:** lo vigente con costo y con fecha anterior a la nueva, de los tipos de la tabla del punto 4. Las aplicaciones, las cosechas, las pérdidas y las divisiones
  cuentan aunque estén en Q0.00: las dos primeras movieron inventario y su costo puede llegar después, y a las otras dos les tocaría parte del saldo ya corregido.
- **Se compara la fecha real,** como en CU-5f. Es la `fecha` del registro, menos en dos tipos:
  - *Pago de Bancos:* la del movimiento, `fecha_del_origen`. Uno del 10/01/2027 asignado con enero cerrado entró con fecha 01/02/2027, y aun así cuenta al pasar el inicio
    al 01/02/2027.
  - *Renta en especie:* cuenta si su `fecha` o el último día de su mes es anterior a la nueva. La renta de enero no cuenta con inicio el 15/01/2027 y sí con inicio el
    01/02/2027.
  - Una compra sigue por su `fecha`, que es la de efecto: emitirla antes del inicio es válido (C-U8-1).
- **No cuenta:** lo anulado, sin importar cuándo se anuló; las labores sin costo; el saldo inicial; ni ligar un activo que ya existía. La fila decía «lo anulado que
  suma cero»: con la regla de la fecha, todo lo anulado de antes del inicio suma cero en cualquier corte.
- **Si la contabilidad ya empezó, el mensaje lo dice primero.** Solo cuando hay costos que rechazar, `ValidarFechaDeInicioEnCultivos` pregunta la fecha con
  `FechaDeInicioContable`, el puerto que Cultivos ya tiene (`CU/aplicacion/puertos/asignaciones.ts:103-105`, `CU/infraestructura/fecha-de-inicio-contable-en-mediador.ts:10-15`),
  con el operador en la empresa del aviso. Si es anterior a la nueva, agrega la frase del punto 9. Con la contabilidad apagada, sin iniciar o con inicio en la fecha nueva o
  después, no la agrega. El rechazo de la propia Contabilidad es CT-FI-b (punto 12).
- **Vale en la primera captura y en cada cambio.** Hacia atrás nunca deja costos antes; ahí solo frena la regla de los cortes.
- **No abren hueco** los demás registros, aunque no lean la fecha de inicio: un reparto exige saldo en la bolsa de ese mes y un cierre exige cosecha o pérdida, que
  ya cuentan; un cargo por depreciación exige el mes cerrado en Activos fijos, que rechaza antes; y un recálculo cuenta con su aplicación.
- **El orden importa en las pruebas:** los módulos responden en el orden en que se registran, así que con Inventarios activo una aplicación o una cosecha las
  rechaza primero él, con `inventario_con_fecha_fuera_de_la_carga`.
**Candados.** El cambio toma `for update` de la carga. Labores, aplicaciones, asignaciones, cosechas, pérdidas y divisiones leen la fecha con `for share` en su
transacción. Se esperan, y al seguir ven lo ya guardado. Quien llega después del cambio compara con la fecha nueva. No hay interbloqueo: el cambio no pide filas de
ciclos.
**Lo que no cubre:** la primera captura al mismo tiempo que un registro (todavía no hay fila que bloquear) y Cultivos apagado (el aviso no le llega, igual que a los demás
módulos). Lo recoge `costos_anteriores_al_inicio` en la revisión del cierre, que pide motivo.
**El camino completo** de quien decide en febrero empezar el 01/02/2027, que hoy no existe:
1. **Si la contabilidad ya tiene partidas, primero lo ve el contador:** con ellas, su inicio no se puede mover (`inicio_con_partidas`) y el camino no termina. Si no tiene, se sigue.
2. Anula lo de enero (las compras vuelven a «Asignar costos») y cambia la fecha. Si la contabilidad empezaba el mismo día que la empresa, mueve también su inicio: si no, la carga
   no cierra (`servidor/src/modulos/contabilidad/aplicacion/casos-uso/apertura/armar-al-cerrar-la-carga.ts:24-28`). La revisión avisa que el corte sigue al 31/12/2026.
3. Corrige el saldo al 31/01/2027 con lo que el ciclo **llevaba en proceso** ese día. Lo permite (a), aunque el ciclo tenga registros anulados.
   - Suma labores, insumos, pagos, rentas, depreciación y su parte de la bolsa común que no venga de compras.
   - Resta lo que salió en cosechas y pérdidas.
   - Deja fuera las compras, que van en el paso 4.
   - Si hubo aplicaciones o cosechas, corrige también el saldo inicial de la bodega: al anularlas cambió la existencia, e Inventarios movió su saldo con las cantidades de antes
     (`servidor/src/modulos/inventarios/aplicacion/casos-uso/saldos-iniciales/validar-fecha-de-inicio-en-inventarios.ts:45`).
4. Asigna otra vez las compras: entran con fecha 01/02/2027. CU-5f pregunta si ya están en el saldo; la respuesta es «No, faltaba».
*Ejemplo* (probado; es el caso 38):
| Movimiento | En el ciclo, antes de mover la fecha | En el saldo al 31/01/2027 |
| Saldo inicial al 31/12/2026 | Q25,000.00 | Q25,000.00 |
| Labor de enero | + Q800.00 | + Q800.00 |
| Insumos de enero | + Q500.00 | + Q500.00 |
| Compra de enero | + Q300.00 | No va: se asigna otra vez |
| Cosecha de enero que sacó costo | − Q5,000.00 | − Q5,000.00 |
| **Total** | **Q21,600.00** | **Q21,300.00** |
La apertura al 31/01/2027 lleva Q21,300.00 y, con la compra asignada otra vez, el ciclo vuelve a Q21,600.00. Sumar al saldo todo lo anulado daría Q31,600.00 y dejaría el ciclo en
Q31,900.00: la compra contaría dos veces y la cosecha sumaría en lugar de restar.
#### 7. (c) La revisión del cierre de la carga
| Código | Nivel | Registro | Cuándo |
| `costos_anteriores_al_inicio` | `pide_motivo` | Ninguno | Hay registros vigentes con costo antes del inicio: los mismos de (b) |
| `compras_anteriores_en_ciclo_con_saldo` | `aviso` | El ciclo | Tiene compras anteriores y saldo inicial, o nació de una división en una localidad con saldos |
| `compras_anteriores_en_bolsa_comun` | `aviso` | La localidad | A su bolsa entraron compras anteriores y algún ciclo de la localidad trae saldo |
| `corte_distinto_del_dia_anterior` | `aviso` | El ciclo | Su corte no es el día anterior al inicio |
- **Ninguno bloquea.** El primero obliga a escribir por qué se cierra así: es el mismo estado que (b) no deja crear, y el costo puede quedar dos veces, en el saldo y aparte. Los
  otros tres solo avisan, igual que los dos que ya dejó CU-9.
- Ninguno lleva montos, tampoco para quien tiene `costos.ver`, porque la revisión se guarda con el cierre.
- La función que arma los hallazgos recibe el nivel; hoy solo sabe armar avisos. Empresas y el cliente no cambian (punto 2, hallazgo 10).
- El destino «con saldo inicial» es el de la decisión 3 de la respuesta de CU-5f. Si esa definición cambia, cambia aquí.
- Salen los ciclos abiertos y los cerrados; los anulados, no. No importa qué se respondió en CU-5f: la lista sirve para revisar.
- Se nombran hasta 100 por código y el resto se cuenta en `<código>_sin_nombrar`, con el patrón de `avisosDe` (`CARGA/hallazgos-de-carga-inicial.ts:21-31`).
- El orden es: los costos anteriores, los dos avisos de hoy, las compras, los cortes y, al final, el de cifras reservadas. Debe salir siempre igual, porque Empresas firma la
  revisión con una huella: si entra otra compra anterior entre revisar y cerrar, pide revisar otra vez.
- Cultivos responde `null` solo si tampoco hay hallazgos nuevos.
La consulta del servidor nombra con la RLS de quien revisa y cuenta el total en una sola pasada (probado con un usuario de una localidad y 600 ciclos). El resto es
`total` menos los que tienen `nombre`:
with nombrados as (
  select r.*, coalesce(c.codigo || ' (' || c.nombre || ')', l.nombre) as nombre
    from cultivos.revision_de_saldos_iniciales($1::date) r
    left join cultivos.ciclos c on c.id = r.registro_id and r.hallazgo <> 'compras_en_bolsa'
    left join empresas.localidades l on l.id = r.registro_id and r.hallazgo = 'compras_en_bolsa'),
numerados as (
  select n.*, count(*) over (partition by n.hallazgo)::int as total,
         row_number() over (partition by n.hallazgo order by n.nombre nulls last, n.registro_id) as orden
    from nombrados n)
select hallazgo, registro_id, nombre, cantidad, corte, total from numerados where orden <= 100 order by hallazgo, orden
**El corte también se avisa al cargar, al corregir y al importar,** con el mismo código y texto. No se rechaza: hay quien solo tiene sus cuentas hasta otra fecha.
#### 8. Rutas, permisos, configuración, auditoría y Excel
| Ruta | Permiso | Cambio |
| `GET /cultivos/ciclos/:cicloId/saldo-inicial` | `cultivos.ciclos.cargar-saldo-inicial` y `cultivos.costos.ver`, en la ruta y en el caso de uso | Nueva |
| `POST …/saldo-inicial` y `POST …/saldo-inicial/corregir` | Los mismos, como hoy | `avisos` y `comprasAnteriores` en la respuesta |
| `POST …/saldo-inicial/anular` | Los mismos, como hoy | Solo la regla |
| `GET /cultivos/por-asignar/saldo-inicial` (de CU-5f) | Los suyos | Deja de responder `faltaCargarlo` |
- Sin ver la localidad del ciclo, 404. Sin alguno de los permisos, 403.
- **Permisos nuevos:** ninguno.
- **Compras de la bolsa común a quien carga saldos (P-7):** se le muestran aunque no tenga `cultivos.asignaciones.ver`, porque sin verlas no puede evitar contarlas dos veces. Son
  solo las de la localidad del ciclo, que esa persona ya ve, y no dicen proveedor ni documento. `seguridad` ya lo confirmó (respuesta «P-7 cerrada», al final). **Si no lo acepta,** a quien no tenga ese
  permiso `comprasAnteriores` le llega sin las de destino `bolsa`, al leer y al guardar, y recibe solo su cantidad y su total: el texto de `compras_anteriores_en_bolsa_comun`, que la
  lectura agrega entonces en un campo `avisos`.
- **Configuración:** ninguna clave nueva. No hay una elección de negocio: son reglas para que el mismo costo no cuente dos veces ni quede fuera, y el control de carga
  abierta que ya es fijo (EM-2). Las dos respuestas del representante, la de CU-5f y la de este paso, dicen «Nada». Vale igual para cualquier rubro y régimen.
- **Auditoría:** los mismos recursos y acciones (`crear`, `corregir` y `anular` en `cultivos.ciclos`). Un cambio de fecha rechazado no deja nada, porque la transacción se
  deshace. El aceptado hoy tampoco deja entrada: solo se guarda quién lo hizo de último. La agrega EM-2.14 (punto 12).
- **Excel de ciclos:** sin columnas nuevas y solo para ciclos nuevos. El motor ya admite avisos por fila (`avisarDeFila`) y el cliente ya los muestra. `CargarFilaDeCiclo` y
  `CrearCicloDeExcel` devuelven `{ ciclo, avisos }`. El del corte sale en la columna `fechaDeCorte` y el de la bolsa común en `costoAcumulado`, una sola vez por ciclo: en su
  primera fila con costo, cuando el ciclo todavía no tiene `saldoInicialEn`. Los otros dos avisos no salen, porque el ciclo es nuevo.
#### 9. Textos
Fechas en dd/mm/aaaa, con `enDiaMesAnio` (`CU/dominio/subproducto-tras-cierre.ts:14`); montos con `montoLegible` (`core/compartido/dominio/monto-legible.ts`), que
escribe «Q 800.00»; «1 compra» o «2 compras», según la cantidad.
| Código | Texto |
| `saldo_inicial_con_costo_salido`, salida de costo | «Ya salió costo de este ciclo (cosecha, pérdida). Anule primero esos registros y después cambie el saldo inicial. Si ya no se pueden anular, pida a su contador el ajuste en Contabilidad.» Entre paréntesis van solo las que haya |
| El mismo, ciclo dividido | «Este ciclo ya se dividió y parte de su costo pasó al otro. Anule primero la división, cambie el saldo inicial y vuelva a dividir. Si ya no se puede anular, pida a su contador el ajuste en Contabilidad.» |
| El mismo, ciclo nacido de una división | «Este ciclo nació de una división y su costo de antes viene del ciclo de origen. Para cambiarlo, anule la división, corrija el saldo del ciclo de origen y vuelva a dividir.» |
| `fecha_de_inicio_con_costos_de_cultivos` | «Cultivos ya tiene registros de antes del 01/02/2027: 1 labor y 1 pago asignado. El primero es del 01/01/2027. Elija esa fecha o una anterior. Si de verdad empieza el 01/02/2027, anule esos registros, cambie la fecha y corrija el saldo inicial de cada ciclo a lo que llevaba en proceso al 31/01/2027.» Se le agregan las frases de la tabla de abajo |
| `compras_anteriores_en_ciclo_con_saldo`, al cargar o corregir | «Este ciclo ya tiene 1 compra de antes del 01/01/2027 cargada aparte, por Q800.00. No la sume también en el saldo inicial.» |
| El mismo, en la revisión | «Tiene 2 compras de antes del 01/01/2027 cargadas aparte de su saldo inicial. Revise que no estén contadas también en ese saldo.» |
| `compras_anteriores_en_bolsa_comun`, al cargar o corregir | «A la bolsa común de la localidad entraron 2 compras de antes del 01/01/2027, por Q1,100.00. No las sume también en el saldo inicial.» |
| El mismo, en la revisión | «A su bolsa común entró 1 compra de antes del 01/01/2027, y en esa localidad hay ciclos con saldo inicial. Revise que no esté contada también en esos saldos.» |
| `corte_distinto_del_dia_anterior` | «El saldo inicial es al 15/12/2026 y la empresa empieza el 01/01/2027. Si del 16/12/2026 al 31/12/2026 el ciclo tuvo gastos, cosechas o pérdidas, corrija el saldo; no sume las compras que ya cargó aparte. Si el ciclo ya no lo permite, pida el ajuste a su contador.» Si falta un solo día: «Si el 31/12/2026 el ciclo tuvo gastos, cosechas o pérdidas, …» |
| `cosechas_sin_costo` | «Este ciclo ya tiene 2 cosechas que entraron a la bodega en Q0.00. Para que lleven su parte del costo, anúlelas y regístrelas otra vez; si no, la diferencia se reparte al cerrar el ciclo.» Con una: «… 1 cosecha que entró a la bodega en Q0.00. Para que lleve su parte del costo, anúlela y regístrela otra vez; …» |
| `costos_anteriores_al_inicio` | «Hay registros de Cultivos de antes del 01/02/2027: 1 labor. El primero es del 01/01/2027. Antes de cerrar la carga, anúlelos y corrija el saldo inicial de sus ciclos a lo que llevaban en proceso al 31/01/2027, o corrija la fecha de inicio.» Se le agregan las frases de la tabla de abajo, menos la del contador |
| `<código>_sin_nombrar` | «Hay 3 ciclos más con compras de antes del inicio que no se nombran aquí (no los ve o pasan de 100).», y lo mismo con «localidades más» y «ciclos más con otro corte» |
**Frases que se agregan a `fecha_de_inicio_con_costos_de_cultivos` y a `costos_anteriores_al_inicio`,** cada una solo si aplica y en este orden:
| Si hay | Frase | Dónde va |
| Contabilidad empezada antes de la fecha nueva (solo en el primero) | «La contabilidad ya empezó el 01/01/2027: antes de anular algo, hable con su contador.» | Antes de «Si de verdad empieza el…» |
| Cierres | «reabra los ciclos cerrados» | «…, reabra los ciclos cerrados, anule esos registros, cambie la fecha y…». En el segundo: «Antes de cerrar la carga, reabra los ciclos cerrados, anule esos registros y corrija…» |
| Compras | «No sume las compras: asígnelas otra vez y entrarán con fecha del 01/02/2027.» | Al final |
| Cosechas o pérdidas | «Reste lo que ya había salido en cosechas y pérdidas.» | Al final |
| Aplicaciones o cosechas | «Revise también el saldo inicial de la bodega.» | Al final |
Por ejemplo, el camino completo del punto 6, con la contabilidad iniciada y sin partidas: «Cultivos ya tiene registros de antes del 01/02/2027: 1 labor, 1 aplicación de insumos, 1 compra
asignada y 1 cosecha. El primero es del 05/01/2027. Elija esa fecha o una anterior. La contabilidad ya empezó el 01/01/2027: antes de anular algo, hable con su contador. Si de verdad
empieza el 01/02/2027, anule esos registros, cambie la fecha y corrija el saldo inicial de cada ciclo a lo que llevaba en proceso al 31/01/2027. No sume las compras: asígnelas otra vez y
entrarán con fecha del 01/02/2027. Reste lo que ya había salido en cosechas y pérdidas. Revise también el saldo inicial de la bodega.»
**Nombres de los tipos** en los dos textos de (b), siempre en este orden: labor/labores; aplicación/aplicaciones de insumos; compra asignada/compras asignadas; pago
asignado/pagos asignados; renta/rentas en especie; cargo/cargos por depreciación; reparto/repartos de la bolsa común; cosecha/cosechas; pérdida/pérdidas; división/divisiones de
ciclo; cierre/cierres de ciclo; inicio/inicios de producción. Van en `TIPOS_DE_COSTO_ANTERIOR`, en el dominio.
**De paso, a dd/mm/aaaa y sin repetir el nombre:** `exigirCorteAnteriorAlInicio` (`CU/dominio/saldo-inicial-del-ciclo.ts:29`), `registrarSaldoInicial` (`CU/dominio/ciclo.ts:169`),
los dos avisos de `hallazgosDeCarga` y el resumen de la revisión (`CARGA/revisar-cierre-de-carga.ts:50`), que pasa a «3 ciclos con saldo inicial. El corte esperado es el 31/12/2026.»:
hoy dice «al 31/12/2026» aunque un ciclo tenga otro corte. `FechaDeInicioConSaldosDeCultivos` dice «1 ciclo tiene» cuando es uno.
#### 10. Casos de prueba
*Datos comunes.* Empresa desde el 01/01/2027, carga abierta, corte al 31/12/2026 y hoy 20/01/2027 (`vi.useFakeTimers`, como en CU-5f). El flete es la compra del 20/12/2026 por
Q800.00, asignada con fecha 01/01/2027. «Nada guardado» es: sin filas nuevas en el auxiliar, sin auditoría y el ciclo igual.
*Montos de la fila, rehechos (probado).* Q25,800.00 de saldo más Q300.00 de cargo dan Q26,100.00, y Q25,000.00 de saldo más Q800.00 de cargo dan Q25,800.00. El segundo solo es
correcto si el saldo no incluía ese cargo; si lo incluía, el saldo debe ser Q24,200.00 (caso 3).
*(a) Saldo con cargos*
| # | Caso | Debe quedar |
| 1 | Saldo de Q25,000.00 (Jornales Q23,500.00 y Fletes Q1,500.00) y una labor de Q300.00 del 05/01/2027. Se corrige a Q25,800.00 (Fletes, Q2,300.00) | Ciclo en Q26,100.00; Q25,800.00 al 31/12/2026. En el auxiliar, 7 filas: 2 originales, sus 2 contrarias, 2 nuevas y la labor |
| 2 | Ciclo sin saldo con el flete de Q800.00; se le cargan Q25,000.00 | Ciclo en Q25,800.00; Q25,000.00 al 31/12/2026. La respuesta lista el flete (destino `ciclo`, Q800.00) y trae `compras_anteriores_en_ciclo_con_saldo` |
| 3 | El caso 2, si los Q25,000.00 ya incluían el flete: se corrige a Q24,200.00 | Ciclo en Q25,000.00 |
| 4 | El caso 2, y se quita el saldo | Ciclo en Q800.00, sin corte y «en curso», aunque no tenga siembra real |
| 5 | Quitar un saldo que era lo único del ciclo: sin siembra real, con siembra real y con una labor sin costo ya anulada | «Planificado», «en curso» y «en curso» |
| 6 | Cosecha del 10/01/2027 que sacó Q5,000.00: cargar, corregir y quitar | Los tres, `saldo_inicial_con_costo_salido` con causa `cosecha`; nada guardado. Al anularla, se aceptan |
| 7 | Cosecha en Q0.00, en un ciclo sin costos; se cargan Q25,000.00 | Se acepta: ciclo en Q25,000.00, con el aviso `cosechas_sin_costo` de 1 cosecha. Al corregir el saldo, sale otra vez |
| 8 | Pérdida de Q1,000.00, vigente y anulada | Rechazado; aceptado |
| 9 | División vigente: en el ciclo de origen y en el nuevo; después, anulada | Rechazados, cada uno con su texto; en el de origen se acepta |
| 10 | Ciclo cerrado; formación con la producción iniciada; con el inicio anulado | `ciclo_no_abierto` en los dos primeros; en el último se acepta |
| 11 | Ciclo con cargos y la carga cerrada; después, reabierta | Cargar, `saldo_inicial_con_carga_cerrada`; corregir y quitar, `correccion_con_carga_cerrada`. Al reabrir, se aceptan |
| 12 | Corte al 15/12/2026, por la ruta y por Excel con dos rubros | Se acepta con `corte_distinto_del_dia_anterior`; en el Excel sale una vez por ciclo, también en el ensayo |
| 13 | Usuario de una sola localidad: ciclo de otra; ciclo suyo con una cosecha en una bodega que no ve | 404; `saldo_inicial_con_costo_salido` |
| 14 | La lectura: sin saldo, con saldo, con el flete en el ciclo y otra compra de Q300.00 en la bolsa, y con cada impedimento | Lo que dice el punto 5; con impedimento responde 200. Sin uno de los permisos, 403 |
| 15 | Asignar el flete y cargar el saldo a la vez, 15 rondas | El ciclo queda bien sumado, y en cada ronda la respuesta del saldo lista el flete o la asignación responde `compra_anterior_sin_respuesta`. Nunca 500 |
| 34 | Un ciclo con dos cosechas en Q0.00, una de ellas en una bodega que el usuario no ve, y además una de solo subproductos, una a valor de referencia, una anulada y una con costo | `cultivos.cosechas_sin_costo` da 2 (probado) |
*(a) Con CU-5g. Los programa el paso que se una de segundo; el resultado es igual con la clave de CU-5g en `avisar` y en `bloquear`*
| 35 | Saldo de Q1,500.00 con Q800.00 marcados como `ciclo`: corregirlo a Q900.00 y a Q600.00; quitarlo | Se acepta; los otros dos, `saldo_inicial_con_compras_ya_contadas` y nada guardado |
| 36 | Dos ciclos de Q1,000.00 en una localidad con Q1,500.00 marcados como `localidad`: corregir uno a Q600.00 y a Q400.00; quitarlo | Se acepta (suman Q1,600.00); los otros dos se rechazan (Q1,400.00 y Q1,000.00) |
| 37 | Saldo de Q1,500.00 con Q2,000.00 ya marcados: subirlo a Q1,700.00, pasar Q200.00 de un rubro a otro y bajarlo a Q1,400.00 | Se aceptan los dos primeros; el último se rechaza |
*(b) Fecha de inicio*
| 16 | Labor de Q800.00 del 01/01/2027; la fecha pasa del 01/01/2027 al 01/02/2027 | `fecha_de_inicio_con_costos_de_cultivos`; la fecha sigue en 01/01/2027 |
| 17 | La misma labor anulada: el 20/01/2027, y el 05/02/2027 siendo ese día | Se acepta en los dos. Con un saldo de Q25,000.00, la apertura y los dos reportes al 31/01/2027 dan Q25,000.00 |
| 18 | Después del 17, se corrige el saldo a Q25,800.00 al 31/01/2027 | Se acepta, y el aviso del corte desaparece; Q25,800.00 al 31/01/2027 |
| 19 | Aplicación de Q500.00 del 01/01/2027, recálculo de Q20.00 el 05/02/2027 y anulación por −Q520.00 el 06/02/2027, con inicio el 01/02/2027 | Q25,000.00 al 31/01/2027 y al 05/02/2027, también en `aLaFecha`. Hoy daría Q25,500.00 y Q25,520.00 (probado). Sin fecha de inicio, nada cambia |
| 20 | Un registro de cada uno de los 12 tipos, de enero de 2027, con la aplicación, la cosecha, la pérdida y la división en Q0.00 | `costos_antes_de` del 01/02/2027 los da todos; del 01/01/2027, ninguno |
| 21 | Labor sin costo, saldo inicial, activo ligado y costos de otra empresa | No cuentan |
| 22 | Primera captura, con una compra asignada con fecha 20/05/2026 | Inicio el 01/06/2026, rechazado; el 20/05/2026 y el 01/05/2026, aceptados |
| 23 | Usuario de una localidad cambia la fecha; el costo es de otra | Rechazado igual, sin nombrarla |
| 24 | Del 01/02/2027 al 01/01/2027, con costos de febrero: corte al 31/12/2026 y corte al 31/01/2027 | Se acepta; `fecha_de_inicio_con_saldos_de_cultivos` |
| 25 | Registrar una labor del 10/01/2027 y pasar la fecha al 01/02/2027 a la vez, 15 rondas | Nunca quedan los dos; nunca 500 |
| 26 | Inicio de producción del 28/12/2026 | `fecha_anterior_al_inicio`, de Activos fijos; la plantación sigue en formación |
| 38 | El camino completo del punto 6, con Inventarios activo y sin partidas contables; hoy es 05/02/2027 | Mientras haya registros vigentes no se acepta la fecha: con la aplicación o la cosecha responde Inventarios y, sin ellas, `fecha_de_inicio_con_costos_de_cultivos`. Con todo anulado, se acepta. El saldo se corrige a Q21,300.00 al 31/01/2027, sin avisos; la compra se asigna otra vez con «No, faltaba», con fecha 01/02/2027, y el ciclo queda en Q21,600.00. La apertura al 31/01/2027 lleva Q21,300.00 |
| 39 | Pago de Bancos del 10/01/2027, asignado con enero cerrado: `fecha` 01/02/2027 | `costos_antes_de` del 01/02/2027 lo da, con primera fecha 10/01/2027; del 10/01/2027, no (probado) |
| 40 | Renta de enero: con enero cerrado (`fecha` 01/02/2027); con `fecha` 31/01/2027; y con `primer_dia` (`fecha` 01/01/2027) | La primera cuenta con inicio el 01/02/2027. Con inicio el 15/01/2027, la segunda no cuenta y la tercera sí (probado) |
| 41 | El rechazo del caso 16 con la contabilidad iniciada el 01/01/2027, sin iniciar, apagada y con inicio el 01/02/2027 | La frase del contador sale solo en la primera, antes de «Si de verdad empieza el…» |
| 42 | El mensaje con un solo tipo: labor, compra, cosecha, pérdida, aplicación y cierre; y con todos | La labor no agrega nada; cada uno de los demás, solo lo suyo; con todos, el orden del punto 9 |
*(c) Revisión del cierre*
| 27 | Ciclo con saldo y compras de Q800.00 y Q300.00 anteriores, otra anulada y otra del 05/01/2027 | `compras_anteriores_en_ciclo_con_saldo` con «2 compras»; ningún monto en la revisión |
| 28 | Una compra anterior en la bolsa de una localidad con saldos y otra en la de una sin saldos; un ciclo nacido de una división, con una compra | Sale la primera y sale el ciclo; la segunda, no |
| 29 | Corte al 15/12/2026 en un ciclo abierto y en uno cerrado; corte al 30/12/2026 | Sale en los tres; el último, con el texto de un solo día |
| 30 | Usuario de una localidad, con hallazgos en dos | Nombra los suyos y cuenta los demás en `…_sin_nombrar` |
| 31 | Labor vigente del 28/12/2026, puesta directo en la base | `costos_anteriores_al_inicio`, de nivel `pide_motivo` |
| 32 | Cerrar la carga con los avisos de los casos 27 a 30, sin motivo | Cierra |
| 33 | Cerrar la carga con el hallazgo del caso 31, sin motivo y con motivo | `motivo_de_cierre_requerido` y la carga sigue abierta; con motivo, cierra y el motivo queda en el historial |
- **Los casos 33 a 42 salieron de la corrección:** por eso no van en orden dentro de las tablas.
- **Dónde va cada una.** En unidad: 1 a 11, 41, 42 y los textos. En `cultivos-carga-inicial-con-cargos.api.prueba.ts` (nuevo): 1, 2, 4, 6, 7, 9 y 11 a 15. En
  `cultivos-fecha-de-inicio-con-costos.api.prueba.ts` (nuevo): 16 a 18, 22 a 26, 38 y, del 41, con la contabilidad iniciada y sin iniciar. En
  `cultivos-carga-inicial-revision.api.prueba.ts` (nuevo): 27 a 33. En `CU/pruebas/funciones-de-la-carga-inicial.prueba.ts` (nuevo, con SQL): 19 a 21, 34, 39 y 40. Los casos 35 a 37
  van con el paso que se una de segundo, en unidad y por la API. Sirven de modelo `cultivos-carga-inicial-localidades-y-costos.api.prueba.ts:151-166` y
  `inventarios-cierres-fecha-de-inicio-concurrencia.api.prueba.ts`; el escenario es `soporte/escenario-de-carga-inicial-de-cultivos.ts`.
- **Pruebas que cambian.** Las cuatro que esperan `saldo_inicial_con_movimientos` con una fila `jornales`: ahora se acepta, y el rechazo se prueba con una cosecha
  (`servidor/src/pruebas-api/cultivos-carga-inicial.api.prueba.ts:97-108`, `servidor/src/pruebas-api/cultivos-carga-inicial-correcciones.api.prueba.ts:96-112`,
  `CARGA/cargar-saldo-inicial-del-ciclo.prueba.ts:137-147` y `CARGA/corregir-y-quitar-saldo-inicial.prueba.ts:104-111`). También `CU/dominio/ciclo.prueba.ts:233-246`, por la firma
  de `quitarSaldoInicial`, y las que miran los textos de «De paso».
- `cultivos-carga-inicial-localidades-y-costos.api.prueba.ts:110` busca «350» en toda la revisión, y un UUID puede traerlo. Ahora habrá más registros: que mire solo los
  textos.
- `cultivos-carga-inicial.api.prueba.ts:191-202` (mover el inicio al 01/02/2027) debe seguir pasando sin cambios.
#### 11. Orden de implementación
Un solo paso con cuatro commits, en este orden: el cuarto usa las lecturas y los textos de los dos anteriores.
1. **Base:** la migración, las firmas en la prueba de privilegios, la regla en los dos reportes y en el costeo, y `funciones-de-la-carga-inicial.prueba.ts`.
2. **(a):**
   - Dominio: `costo-salido-del-ciclo.ts` (qué orígenes sacan costo), `avisos-de-saldo-inicial.ts`, `SaldoInicialConCostoSalido` y `quitarSaldoInicial({ conRegistrosPropios })`.
   - Aplicación: `impedimento-del-saldo-inicial.ts`, `obtener-saldo-inicial-del-ciclo.ts` y los tres casos de uso. `FilasDelSaldoInicial.vigentes` pasa a `delCiclo`, que da las filas y
     los renglones vigentes en una sola lectura. `soloSaldoInicialQuitado`, que usa ligar un activo, no cambia.
   - `ReferenciasDeSaldoInicial` suma `estaEnDivisionVigente`, `conRegistrosPropios`, `comprasAnteriores` y `cosechasSinCosto`, con implementación propia
     (`referencias-de-saldo-inicial.drizzle.ts`, que delega las consultas que ya existen). La ruta y el Excel.
   - En CU-5f, se quitan `faltaCargarlo`, su texto y sus pruebas, en el servidor y en el cliente. Es lo único del cliente en este paso.
3. **(b):** `costos-antes-del-inicio.ts` en el dominio (tipos, nombres, texto y las frases que se agregan), `FechaDeInicioConCostosDeCultivos`, `costosAntesDe` en
   `ConsultasDeCargaInicial` y `ValidarFechaDeInicioEnCultivos`, que recibe además el puerto `FechaDeInicioContable`.
4. **(c):** `revisionDeSaldosIniciales` en `ConsultasDeCargaInicial`, `CARGA/hallazgos-de-compras-y-cortes.ts`, el nivel como parámetro de la función que arma los hallazgos, la
   revisión y los textos de «De paso». Usa el texto y las frases del commit 3, sin la del contador. `revisar` ya casi llega a las 25 líneas: los hallazgos se arman en un método aparte.
Lo que cruza con CU-5g (el tope del punto 5 y los casos 35 a 37) no va en estos commits si CU-9d se une primero: lo agrega CU-5g. Si se une de segundo, es un quinto commit.
**Textos por corregir en este diseño al programarlo:** §8 (qué rechaza Cultivos al cambiar la fecha), §10.3 (los códigos), §11 (la ruta), «CU-9 hecho» (condiciones de corregir y quitar, y
estado al quitar), la decisión 1 de la respuesta del 2026-12-21 (enlace aquí) y la respuesta de CU-5f (`faltaCargarlo`, ya quitado).
#### 12. El Libro de compras, Contabilidad y otros pasos
**¿El Libro de compras debe revisar las compras ya registradas cuando cambia la fecha de inicio?** Sí, pero solo para avisar. No debe rechazar: una compra emitida antes del inicio es
válida (C-U8-1), y mover la fecha no la vuelve falsa. Lo que queda mal está en Contabilidad:
- El Libro guarda la fecha de efecto en el evento, con el inicio de ese día (`servidor/src/modulos/libro-de-compras/dominio/datos-del-evento-de-registro.ts:79`), y Contabilidad usa la guardada
  (`servidor/src/modulos/contabilidad/dominio/hechos/reglas/libro-de-compras-registrado.ts:64`). Cuentas por pagar la calcula con el inicio vigente
  (`servidor/src/modulos/cuentas-por-pagar/infraestructura/persistencia/saldos-al-corte.sql.ts:30-31`).
- **Ejemplo:** compra al crédito del 20/12/2026 por Q896.00, registrada con inicio el 01/01/2027 y la contabilidad sin iniciar. La empresa pasa al 01/02/2027 y la contabilidad empieza ese día.
  Para Contabilidad el hecho es del 01/01/2027: no lleva partida, porque supone que la apertura lo trae. Para Cuentas por pagar la deuda cuenta desde el 01/02/2027: no entra en la
  apertura al 31/01/2027. Los Q896.00 no quedan ni en la apertura ni en una partida: solo se verían como diferencia en la cuadratura de febrero. Lo mismo pasa con una compra
  del 10/01/2027.
**Los cinco pasos que salieron de aquí** (P-5) ya tienen fila. Son obligatorios antes del primer cliente en producción y van en este orden; CT-FI-b y CT-FI-c, de preferencia antes de
CU-9c. CU-9d no los espera. Su alcance y sus pruebas están en la respuesta del representante de abajo, punto 3, y en estas filas:
| Paso | Fila | Por qué |
| **CT-FI-a.** Contabilidad calcula la fecha de efecto de una compra con su emisión, que ya viene en el evento (`fechaEmision`), y el inicio vigente | `diseno-contabilidad.md` | El ejemplo de arriba |
| **CT-FI-b.** Contabilidad rechaza el cambio de fecha si ya hay partidas y su inicio no puede seguir a la fecha nueva, o si la contabilidad empieza en una fecha posterior y la nueva de la empresa la iguala o la pasa. Responde antes que los demás módulos | `diseno-contabilidad.md` | Hoy no escucha el aviso (§3.6, nota 4). Solo sale `inicio_distinto_de_la_carga`, que con partidas no se arregla sin regresar la fecha (`inicio_con_partidas`). Y si la contabilidad empieza en una fecha «posterior», nadie compara las fechas al cerrar la carga |
| **CT-FI-c.** Al reabrir la carga, Contabilidad rechaza si hay **cualquier** mes no abierto desde el de la apertura (`ultimoNoAbierto`, que ya existe) | `diseno-contabilidad.md` | Lo que dejó por confirmar CU-9. Hoy solo mira el mes de la apertura (`servidor/src/modulos/contabilidad/aplicacion/casos-uso/apertura/cancelar-aperturas.ts:51-52`), y los meses se cierran en orden solo dentro del mismo ejercicio (`servidor/src/modulos/contabilidad/infraestructura/persistencia/periodos-del-cierre.drizzle.ts:69-77`). Con inicio el 01/12/2026, diciembre abierto y enero cerrado, la carga se reabre y cambian los saldos con que se cerró enero; con (a), también los de ciclos con cargos |
| **EM-2.14.** Empresas audita el cambio de la fecha de inicio | `diseno-em2-cierre-de-la-carga.md` §9 | `diseno-u8-saldos-iniciales-cuentas-por-pagar.md` §6.2 lo daba por hecho, pero el código solo audita cerrar y reabrir la carga. De esa fecha dependen los saldos de todos los módulos y, con la regla del punto 4, también lo que dicen dos reportes de Cultivos |
| **EM-2.15.** El Libro de compras avisa en la revisión del cierre cuántas compras emitidas antes del inicio hay | `diseno-em2-cierre-de-la-carga.md` §9 | Las que se volvieron anteriores al mover la fecha nunca mostraron el aviso de que podían estar en el libro del sistema anterior |
**Lo que deben saber los otros pasos de esta serie**
- **CU-9c:** abre con la lectura nueva. Muestra `comprasAnteriores` junto al campo del monto, propone `corteEsperado` y, con `impedimento`, muestra su mensaje en lugar del formulario.
  Muestra los `avisos` al guardar, entre ellos `cosechas_sin_costo`. Lleva dos textos de ayuda:
  - El ajuste que se pide al contador no toca los cultivos en proceso: va contra la existencia, el costo de ventas o el resultado. Si los tocara, el auxiliar del ciclo no se movería y
    cada cierre de mes mostraría una diferencia.
  - Al mover la fecha de inicio con aplicaciones o cosechas, hay que revisar también el saldo inicial de la bodega. Inventarios las rechaza antes que Cultivos, así que el mensaje de
    Cultivos casi nunca alcanza a decirlo.
- **CU-5g** (su diseño, punto 17): lo programa, de los dos pasos, el que se una de segundo.
  - Su punto (a) se cambia por el tope del punto 5: el saldo no baja de lo marcado, sin depender de la clave (P-6).
  - Su punto (b) queda: una marca vigente con `fecha` anterior a la fecha nueva cuenta en `costos_antes_de`, como un tipo más. Hay que darle nombre en `TIPOS_DE_COSTO_ANTERIOR` y sumarla al caso 20.
  - Su punto (c) queda: la revisión del cierre lista las marcas junto con las compras anteriores.
- **CT-ORI-h:** manda si la apertura armada traía ese costo. Para un hecho de Cultivos anterior al inicio de la **empresa**:
  | Se anula | Partida |
  |---|---|
  | Antes de armar la apertura | No se pide: con la regla de la fecha, la apertura ya no lo trae |
  | Con la apertura armada | Sí, con la fecha de la anulación |
  | Con la apertura armada, y después se cancela y se arma otra vez | La partida de la anulación se anula, porque la apertura nueva ya no trae el costo. En los documentos de los demás módulos se conserva |
  *Ejemplo:* saldo de Q25,000.00, labor vigente de Q800.00 del 10/01/2027 e inicio el 01/02/2027. La apertura lleva Q25,800.00. Si la labor se anula el 05/03/2027, Cultivos queda en
  Q25,000.00 en todos los cortes, y el mayor necesita la partida por Q800.00 para quedar igual. Los hechos entre el inicio de la empresa y el de la contabilidad siguen como dice ese paso.
  Casi no pasará, porque (b) ya no deja mover la fecha con costos vigentes; quedan los dos casos de «Lo que no cubre» (punto 6).
#### 13. Preguntas y respuestas
Todas tienen respuesta del representante del 2026-12-23, que está abajo. Ninguna queda abierta; `seguridad` confirmó P-7 (respuesta «P-7 cerrada», al final).
| # | Pregunta | Respuesta | Dónde se aplicó |
| P-1 | Al cargar o corregir el saldo de un ciclo con compras anteriores ya cargadas, ¿basta con mostrarlas o el servidor exige una confirmación, como en CU-5f? | Basta con mostrarlas. Si un cliente pide la confirmación: campo `comprasAnterioresRevisadas` y error `compras_anteriores_sin_revisar`, sin migración | Punto 5 |
| P-2 | ¿Una cosecha en Q0.00, o la de una plantación en formación, permite cambiar el saldo? | Sí, con el aviso `cosechas_sin_costo` para la de Q0.00 | Puntos 4, 5 y 9 |
| P-3 | ¿Lo registrado antes del inicio de la empresa y anulado después deja de contar en todos los cortes? | Sí. Si la apertura armada lo traía, su anulación lleva partida (CT-ORI-h) | Puntos 4 y 12 |
| P-4 | ¿La lista incluye también las compras de la bolsa común y las de ciclos nacidos de una división? | Sí, las dos | Puntos 5 y 7 |
| P-5 | ¿Se crean los pasos de Contabilidad, del Libro de compras y de Empresas? | Sí, los cinco, antes del primer cliente en producción | Punto 12 |
| P-6 | ¿El saldo inicial puede quedar por debajo de lo marcado «ya está contado»? | No: primero se deshacen las marcas | Punto 5 |
| P-7 | ¿Quien carga saldos y ve costos puede ver las compras de la bolsa común, aunque no tenga `cultivos.asignaciones.ver`? | Sí, con la carga abierta; `seguridad` lo confirmó (respuesta «P-7 cerrada», al final) | Punto 8 |
#### Respuesta del representante del usuario (2026-12-23): CU-9d
El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de este diseño, del dictamen de `contador-guatemala` (corregir antes, con tres hallazgos medios) y de leer el código citado; el representante no ejecutó pruebas. `seguridad` opinó después y confirmó P-7.
**CU-9d se programa cuando el diseño tenga las correcciones de los puntos 1, 2, 4 y 5.** No espera a los cinco pasos nuevos del punto 3.
| Duda | Decisión, que es el predeterminado | Configurable por empresa |
| P-1. Compras anteriores ya cargadas | **Basta con mostrarlas**, sin pedir confirmación | Nada |
| P-2. Cosecha en Q0.00 o de una plantación en formación | **Permite cambiar el saldo**, con un aviso nuevo para la de Q0.00 | Nada |
| P-3. Lo de antes del inicio de la empresa, anulado después | **Deja de contar en todos los cortes** | Nada |
| P-4. Compras de la bolsa común y de ciclos nacidos de una división | **Entran en la lista** | Nada |
| P-5. Los cinco pasos del punto 12 | **Se crean ya**, antes del primer cliente en producción | Nada |
| P-6. Saldo por debajo de lo marcado «ya está contado» | **No se permite**: primero se deshacen las marcas | Aquí, nada; al marcar decide la clave de CU-5g |
| P-7. Compras de la bolsa común a quien carga saldos | **Sí**, con la carga abierta; confirmado por `seguridad` | Quién tiene cada permiso |
| Costos anteriores al inicio, en la revisión del cierre | **Pide motivo**, sin bloquear | Nada |
**1. Textos y camino completo.** Se acepta la corrección del contador. «Sume su costo» duplica las compras, que se asignan otra vez, y suma las cosechas y pérdidas, que se restan. El saldo se corrige a lo que el ciclo llevaba en proceso el día anterior al inicio nuevo, sin esas compras.
*Ejemplo, que también es una prueba nueva.* Saldo de Q25,000.00 al 31/12/2026. En enero: labor de Q800.00, insumos por Q500.00, compra de Q300.00 y una cosecha que sacó Q5,000.00. El inicio pasa al 01/02/2027. El saldo correcto al 31/01/2027 es Q21,300.00, y eso lleva la apertura. Con la compra asignada otra vez, con fecha 01/02/2027, el ciclo queda en Q21,600.00. Sumando todo quedaría en Q31,900.00.
| Código | Texto corregido |
| `fecha_de_inicio_con_costos_de_cultivos` | «… Elija esa fecha o una anterior. Si de verdad empieza el 01/02/2027, anule esos registros, cambie la fecha y corrija el saldo inicial de cada ciclo a lo que llevaba en proceso al 31/01/2027.» |
| `costos_anteriores_al_inicio` | «… Antes de cerrar la carga, anúlelos y corrija el saldo inicial de sus ciclos a lo que llevaban en proceso al 31/01/2027, o corrija la fecha de inicio.» |
| Los dos anteriores, cada frase solo si aplica | Compras: «No sume las compras: asígnelas otra vez y entrarán con fecha del 01/02/2027.» Cosechas o pérdidas: «Reste lo que ya había salido en cosechas y pérdidas.» Aplicaciones o cosechas: «Revise también el saldo inicial de la bodega.» Cierres: «reabra los ciclos cerrados», junto a «anule esos registros» |
| El primero, si `contabilidad.fecha_de_inicio` es anterior a la fecha nueva | «La contabilidad ya empezó el 01/01/2027: antes de anular algo, hable con su contador.» Va antes de la instrucción de anular. Se prueba con la contabilidad iniciada y sin iniciar |
| `compras_anteriores_en_bolsa_comun` | «A la bolsa común de la localidad entraron 2 compras de antes del 01/01/2027, por Q1,100.00. No las sume también en el saldo inicial.» En la revisión del cierre, la misma idea sin monto |
| `cosechas_sin_costo`, nuevo (P-2) | «Este ciclo ya tiene 2 cosechas que entraron a la bodega en Q0.00. Para que lleven su parte del costo, anúlelas y regístrelas otra vez; si no, la diferencia se reparte al cerrar el ciclo.» |
El camino completo queda así:
1. Si la contabilidad ya tiene partidas, primero lo ve el contador. Si no, se sigue.
2. Anula lo de enero (las compras vuelven a «Asignar costos») y cambia la fecha. La revisión avisa que el corte sigue al 31/12/2026.
3. Corrige el saldo al 31/01/2027 con lo que el ciclo llevaba en proceso ese día: suma labores, insumos, pagos, rentas, depreciación y su parte de la bolsa común que no venga de compras; resta cosechas y pérdidas. Si hubo aplicaciones o cosechas, corrige también el saldo inicial de la bodega.
4. Asigna otra vez las compras, que no van en el paso 3. CU-5f pregunta si ya están en el saldo; la respuesta es que no.
**2. Nota para CT-ORI-h (punto 12).** Manda si la apertura armada traía ese costo. Para un hecho de Cultivos anterior al inicio de la **empresa**:
- *Anulado antes de armar la apertura:* no se pide partida. Con la regla de la fecha, la apertura ya no lo trae.
- *Anulado con la apertura armada:* sí se pide, con la fecha de la anulación. Ejemplo: saldo de Q25,000.00, labor vigente de Q800.00 del 10/01/2027 e inicio el 01/02/2027. La apertura lleva Q25,800.00. Si la labor se anula el 05/03/2027, Cultivos queda en Q25,000.00 en todos los cortes y el mayor, sin partida, con Q800.00 de más.
- *Si la apertura se cancela y se arma otra vez:* esa partida se anula, porque la nueva ya no trae el costo. En los documentos de los demás módulos se conserva, como dice ese paso.
- *Hechos entre el inicio de la empresa y el de la contabilidad:* queda la frase del diseño, «como dice ese paso». El contador escribió «se pide siempre», pero CT-ORI-h solo la pide si la anulación es del inicio contable en adelante.
Vale para el detalle visible que CT-ORI-h deja en Cultivos y para la fila que le toque después. Se agregan a CT-ORI-h tres pruebas: anulado antes de armar, después, y con la apertura armada otra vez. Su diseño dice además qué muestra la cuadratura de un mes intermedio que siga abierto (febrero, en el ejemplo), donde se verán esos Q800.00. Casi no pasará: (b) ya no deja mover la fecha con costos vigentes.
**3. Pasos nuevos (P-5).** Todos: pendientes, obligatorios antes del primer cliente en producción, backend; los diseña `arquitecto-de-datos` y los valida `contador-guatemala`. Van en este orden; CT-FI-b y CT-FI-c, de preferencia antes de CU-9c.
| Paso | Qué | Depende de |
| **CT-FI-a** (Contabilidad) | La fecha de efecto de una compra sale de su emisión y del inicio vigente, al contabilizar y al reprocesar. No mueve partidas ya hechas. Es el que más importa: sin él, una deuda puede quedar fuera de la contabilidad. Pruebas: la compra de Q896.00 del punto 12 lleva partida del 01/02/2027 (Debe gasto 800.00 e IVA crédito 96.00; Haber Proveedores 896.00), no está en la apertura al 31/01/2027 y febrero cuadra; igual con una del 10/01/2027; sin crédito fiscal, todo va al gasto | — |
| **CT-FI-b** (Contabilidad) | Escucha `empresas.fecha_de_inicio_por_cambiar` y rechaza el cambio si ya hay partidas y su inicio no puede seguir a la fecha nueva, o si la contabilidad empieza en una fecha posterior y la nueva de la empresa la iguala o la pasa. El mensaje dice cómo salir. **Su rechazo sale antes que el de los demás módulos.** Pruebas: con partidas; sin partidas, se acepta; empresa desde el 01/01/2027, contabilidad desde el 01/02/2027 sin partidas, carga reabierta y empresa al 01/03/2027, que hoy cierra sin aviso | — |
| **CT-FI-c** (Contabilidad) | Al reabrir la carga, rechaza si hay cualquier mes no abierto desde el de la apertura, y dice cuál. Pruebas: inicio el 01/12/2026 con diciembre abierto y enero cerrado, se rechaza; con los dos abiertos, se reabre | CT-ORI-f (mismo archivo; ya programado en su rama, sin esta regla) |
| **EM-2.14** (Empresas) | Cambiar la fecha de inicio deja `corregir` en `empresas.cargas-iniciales`, que ya es permanente, con la fecha de antes. Sale también en el historial de la carga, que hoy filtra por acción. No pide motivo: solo se puede con la carga abierta. Pruebas: cambio aceptado, cambio rechazado, misma fecha y primera captura | — |
| **EM-2.15** (Libro de compras) | En la revisión del cierre avisa, sin bloquear, cuántas compras emitidas antes del inicio hay, para revisar que no estén también en el libro del sistema anterior. Pruebas: ninguna, una, varias y anuladas | — |
*Por qué Contabilidad responde de primero.* El mediador pregunta en el orden en que se registran los módulos y el primer rechazo corta. Bancos, Libro de compras, Cuentas por pagar, Activos fijos e Inventarios van antes que Contabilidad: la persona anularía todo enero y hasta entonces sabría que la contabilidad no la deja. Cómo se logra lo define el arquitecto.
**4. Otras correcciones aceptadas**
- **Revisión del cierre.** `costos_anteriores_al_inicio` pasa a `pide_motivo`. Es el mismo estado que (b) no deja crear, y el costo puede quedar dos veces: en el saldo y aparte. Los otros tres siguen como `aviso`, igual que los dos que ya dejó CU-9. El caso 32 se parte: con los avisos, cierra sin motivo; con este, lo pide.
- **Qué fecha compara (b).** Un pago de Bancos, por `fecha_del_origen`; una renta cuenta también si el último día de su mes es anterior a la fecha nueva. Es la regla de CU-5f: la fecha real. Prueba: un pago del 10/01/2027 asignado con enero cerrado, que entró con fecha 01/02/2027, cuenta al pasar el inicio al 01/02/2027. Las compras quedan como están.
- **Qué cuenta (b).** El texto dice que las pérdidas y las divisiones en Q0.00 también cuentan.
- **`cosechas_sin_costo`.** Sale al cargar y al corregir, solo por cosechas vigentes con `valuacion = 'costo'` y costo cero; no por las de formación ni por las de solo subproductos. Sin el aviso, lo ya vendido queda sin costo hasta cerrar el ciclo, que puede caer en otro año. El caso 7 lo espera.
- **Ayuda, en CU-9c.** El ajuste del contador no toca los cultivos en proceso: va contra la existencia, el costo de ventas o el resultado. También lo de la bodega, porque Inventarios rechaza las aplicaciones y las cosechas antes que Cultivos.
**5. P-6: el saldo y las marcas de CU-5g.** Se rechaza la corrección que **baja** el saldo y lo deja menor que lo marcado, con el error que ya trae CU-5g (`saldo_inicial_con_compras_ya_contadas`).
- Se comparan totales, no rubros, y las dos sumas del punto 7 de CU-5g: la del ciclo y la de su localidad.
- Ejemplo: con Q800.00 marcados, un saldo de Q1,500.00 puede bajar a Q900.00, pero no a Q600.00.
- No depende de `cultivos.asignaciones.ya_contado_mayor_que_el_saldo`. Esa clave decide al marcar, con la compra y el saldo a la vista, y ahí el contador ya confirmó `avisar`. Al bajar el saldo nadie vuelve a ver las marcas, y ese gasto quedaría fuera de todo sin que se note.
- En el punto 17 de CU-5g, (a) se cambia por esta regla; (b) y (c) quedan. Lo programa el paso que se una de segundo.
**6. Por qué, en las demás**
- **P-1:** las compras se ven antes de escribir el monto, al guardar y al revisar el cierre, y el saldo se corrige mientras la carga siga abierta.
- **P-3:** la apertura trae solo lo que existe, e Inventarios ya lo hace así. No cambia meses cerrados de la contabilidad: lo anulado después lleva su partida con la fecha de la anulación.
- **P-4:** son los mismos destinos en que CU-5f pregunta.
- **P-7:** quien carga el saldo necesita verlas para no contarlas dos veces. La lectura pide `cultivos.costos.ver`, solo da la bolsa de la localidad del ciclo, que esa persona ya ve, y no dice proveedor ni documento. CU-5f hace lo mismo al revés: muestra el saldo a quien asigna. `seguridad` lo confirma junto con lo que le falta revisar de CU-9. Si no lo acepta, quien no tenga `cultivos.asignaciones.ver` recibe solo la cantidad y el total.
**Predeterminado, configurable y fijo.** Ninguna clave nueva. Lo fijo no lo impone una ley: son reglas para que un costo no cuente dos veces ni quede fuera, más el control de carga abierta de EM-2. Valen igual en cualquier rubro y régimen. La carga inicial se hace una vez por empresa; si un cliente pide la confirmación de P-1, el campo y el error ya están descritos y no llevan migración.
**Diferencias y quién manda**
| Punto | `contador-guatemala` | `arquitecto-de-datos` | Queda, y por qué |
| Qué saldo escribir al mover la fecha | Lo que el ciclo llevaba en proceso | «Sume su costo» | El contador: lo otro da un saldo equivocado |
| Anular un costo de antes del inicio | Depende de si la apertura armada lo traía | No se pide partida | El contador: sin partida, el mayor queda con Q800.00 de más |
| `costos_anteriores_al_inicio` | Convendría pedir motivo; lo deja al representante | Solo aviso | Pide motivo: es un control roto, no un riesgo bajo |
| Saldo por debajo de las marcas | No se permite | En CU-9d, no; en CU-5g, según la clave | El contador: es doble conteo. CU-5g deja a este paso la corrección del saldo |
| Cambio de fecha con la contabilidad empezada | Contabilidad lo rechaza | Igual | Coinciden; el representante agrega que ese rechazo salga de primero |
**Textos por corregir y pendientes**
- Este diseño: puntos 5 a 10, 12 y 13 de CU-9d; filas CU-9d y CU-9c de §16 (en CU-9c, los avisos y la ayuda de los puntos 1 y 4).
- Fila CT-ORI-h, en los dos diseños: la regla y las pruebas del punto 2.
- `diseno-contabilidad.md`: filas CT-FI-a, CT-FI-b y CT-FI-c; §3.6, nota 4, remite a CT-FI-b.
- `diseno-em2-cierre-de-la-carga.md` §9: filas EM-2.14 y EM-2.15. En `diseno-u8-saldos-iniciales-cuentas-por-pagar.md` §6.2, «se auditan en Empresas, como hoy» remite a EM-2.14.
- Diseño de CU-5g: punto 17 (a).
- El coordinador: bitácora de `docs/PLAN.md` y, en `docs/DONDE-QUEDAMOS.md`, los cinco pasos en lo obligatorio antes del primer cliente.
- `contador-guatemala`, sin frenar: cotejar con el texto oficial el Código de Comercio (art. 373) y la NIIF para las Pymes (10.21 y sección 35). Mientras tanto no se citan en pantalla.
**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo legal entre los especialistas.
### CU-9d hecho (2026-12-23, servidor)
Cuatro commits. Migración `0064_cu9d_saldo_inicial_y_fecha_de_inicio`: solo funciones, con el SQL del punto 4. Sin tablas,
permisos ni claves de configuración nuevas.
**Qué se programó**
- **Regla de la fecha:** `cultivos.fecha_para_saldos` en la apertura (`saldos_de_auxiliares`), en los reportes «Movimiento de
  activos biológicos» y «Cultivos en proceso» y en el costeo de cosechas y pérdidas.
- **(a)** `saldo_inicial_con_costo_salido` reemplaza a `saldo_inicial_con_movimientos`; `GET /cultivos/ciclos/:cicloId/saldo-inicial`;
  cargar y corregir responden además `avisos` y `comprasAnteriores`; el Excel de ciclos avisa del corte y de la bolsa común
  una vez por ciclo. La clasificación de cada origen del auxiliar está en `dominio/costo-salido-del-ciclo.ts` y una prueba
  falla si aparece uno sin clasificar.
- **(b)** `fecha_de_inicio_con_costos_de_cultivos`, con `cantidad`, `primera` y `porTipo`, y la frase del contador.
- **(c)** `costos_anteriores_al_inicio` (pide motivo), `compras_anteriores_en_ciclo_con_saldo`,
  `compras_anteriores_en_bolsa_comun`, `corte_distinto_del_dia_anterior` y sus `_sin_nombrar`; textos con `dd/mm/aaaa` y sin
  repetir el nombre del registro.
- **CU-5f todavía no está programado.** Por eso no había `faltaCargarlo` que quitar y la asignación sigue rechazando una
  compra anterior al inicio: una compra anterior cargada aparte solo puede existir cuando entre CU-5f. Las pruebas la simulan
  cambiando `fecha_del_origen` en la base. Una compra asignada antes de mover la fecha cuenta en (b) por su `fecha`.
- Las firmas de las funciones se comprueban en `funciones-de-la-carga-inicial.prueba.ts` y no en
  `privilegios-de-cultivos.prueba.ts`, que pasaba del máximo de líneas.
**Pendientes**
- **Al unir CU-5f:** correr el caso 15 (saldo y asignación a la vez) y el último tramo del 38 (asignar otra vez la compra
  con «No, faltaba», con fecha 01/02/2027, hasta que el ciclo quede en Q21,600.00); quitar
  `faltaCargarlo` de su servidor y su cliente si CU-5f lo trae; y quitar de `asignarCompraAnterior`
  (`pruebas-api/soporte/escenario-de-costos-con-saldo.ts`) el cambio directo en la base.
- **Casos sin prueba propia:** 8, 10 y 11 por la API (la pérdida, los ciclos cerrados y la carga cerrada tienen prueba de
  unidad), 22 (primera captura, por la ruta) y 26 (lo cuida Activos fijos).
- **Con CU-5g** (no está en la base): el tope del punto 5 y los casos 35 a 37 los programa CU-5g.
- **P-7, cerrada:** `seguridad` la confirmó el 2026-12-23 (respuesta «P-7 cerrada», al final).
- **Cliente:** CU-9c (lectura nueva, avisos y ayuda del punto 12). Hoy el cliente no usa el código que se quitó. En CU-9d
  solo cambió la ventana de la empresa: `fecha_de_inicio_con_costos_de_cultivos` queda marcado en el campo de la fecha. La
  revisión del cierre y la ventana de importación ya muestran los hallazgos y avisos nuevos sin cambios.
- Los cinco pasos del punto 12: CT-FI-a, CT-FI-b, CT-FI-c, EM-2.14 y EM-2.15.
#### Respuesta del representante del usuario (2026-12-23): hallazgos de la revisión de CU-9d
El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de leer el diseño, parte del código y los dictámenes de abajo; el representante no ejecutó pruebas.
**Ya se unió:** `seguridad` confirmó P-7 (respuesta «P-7 cerrada», al final) y las pruebas de los puntos 3 y 4 están escritas.
| Pregunta | Decisión (predeterminado) | Configurable por empresa | Estado |
| P-7, producto: ¿quien carga saldos y ve costos ve las compras anteriores de la bolsa común sin `cultivos.asignaciones.ver`? | **Sí**, como está programado | Quién tiene cada permiso, por roles y permisos directos. Ninguna clave nueva | Decidida |
| P-7, seguridad | Confirmada (respuesta «P-7 cerrada», al final) | — | Decidida |
| ¿Se sigue mostrando ese detalle con la carga cerrada? | **Cambió:** solo la cantidad y el total (respuesta «P-7 cerrada», al final, punto 2) | Nada | Decidida; en CU-9c |
| ¿Dónde se prueba el caso 38? | Se parte entre CU-9d y CU-5f | No aplica | Decidida |
**1. P-7**
- **Por qué sí:** sin ver esas compras, quien escribe el saldo puede contarlas dos veces, y ese error pasa a la apertura contable. Es la misma respuesta de P-7 de este día.
- **No contradice CU-P20 = a:** la lectura da número y año de la asignación, fechas, rubro, monto y destino. No da proveedor, número de factura ni enlace al documento. Si un paso posterior los agrega, debe exigir `libro-de-compras.documentos.ver`.
- **La confirmación de `seguridad` sigue pendiente.** El dictamen de `arquitecto-de-datos` y esta respuesta no la reemplazan. Cuando llegue se anota aquí.
- **Si `seguridad` lo acepta,** no se cambia código por este punto.
- **Si no lo acepta,** se programa la alternativa del punto 8, ya aprobada como producto, con estas precisiones de `arquitecto-de-datos`:
  - El recorte va en el caso de uso, según `cultivos.asignaciones.ver`, y no en la RLS.
  - Se aplica igual al leer, al cargar y al corregir.
  - La cantidad y el total se calculan antes de quitar las filas de destino `bolsa`, para que no desaparezca `compras_anteriores_en_bolsa_comun`.
  - Las filas de destino `ciclo` se conservan.
  - No lleva migración ni permiso nuevo, ni cambia el Excel o la revisión del cierre.
- **Fijo:** nunca se quitan también la cantidad y el total. No lo impone una ley: sin ellos, el saldo se carga a ciegas y el mismo costo puede contar dos veces, en cualquier rubro o régimen.
**2. Detalle de la bolsa con la carga cerrada**
- **Predeterminado:** se deja como está. Es más simple, sirve para consultar y exige los mismos dos permisos.
- **Si `seguridad` prefiere el mínimo privilegio,** queda aprobado desde ahora: con la carga cerrada, quien no tenga `cultivos.asignaciones.ver` recibe solo la cantidad y el total. Con la carga abierta el detalle sale siempre, aunque haya otro impedimento, salvo que `seguridad` no acepte P-7; en ese caso manda la alternativa del punto 1.
**3. Pruebas que faltan de reglas ya decididas.** No abren preguntas de producto y se escriben antes de unir:
- **Caso 19, en `aLaFecha`:** saldo de Q25,000.00, un cargo anterior al inicio nuevo anulado después, y una cosecha o una pérdida con fecha entre el inicio nuevo y esa anulación, costeada sin ese cargo.
- **Caso 27:** la compra anulada y la del 05/01/2027 no cuentan.
- **Caso 28:** sale el ciclo sin saldo nacido de una división en una localidad con saldos; no sale la bolsa común de una localidad sin saldos.
- **Caso 29:** el corte distinto en un ciclo cerrado.
- **Caso 32:** con solo avisos, la carga cierra sin motivo. Solo `costos_anteriores_al_inicio` lo pide.
Por qué antes de unir: cuidan con cuánto costo entra una cosecha a la bodega y qué se le avisa a quien cierra la carga.
**4. Caso 38: se parte**
- **En CU-9d, antes de unir:**
  - Con saldo de Q25,000.00, labor, aplicación, compra y cosecha del primer mes, Inventarios rechaza primero la fecha nueva.
  - Sin la aplicación ni la cosecha, y sin sus movimientos de bodega en el período, rechaza Cultivos.
  - Con todo anulado, la fecha se acepta.
  - El saldo se corrige a Q21,300.00 sin avisos, y la apertura al 31/01/2027 lleva Q21,300.00.
- **En CU-5f:** asignar otra vez la compra con «No, faltaba», con fecha 01/02/2027, hasta que el ciclo quede en Q21,600.00; y el caso 15.
- **Por qué:** la fila CU-9d nombra esta prueba de forma expresa y es el camino real de quien se equivocó de fecha de inicio. Solo el último paso depende de código que todavía no existe.
**Dictámenes**
- **`arquitecto-de-datos`:** favorable a P-7 en datos y RLS; aclara que no reemplaza a `seguridad`. No ve fuga entre empresas ni entre localidades: `cultivos.asignaciones` tiene política por empresa y otra, restrictiva, por localidad; el ciclo se comprueba antes (404) y la localidad sale del ciclo, no de la solicitud. Los índices actuales alcanzan y no hace falta migración. Deja a `seguridad` el detalle con la carga cerrada. Sobre las pruebas que faltan, nada de su materia.
- **`representante-del-usuario`:** P-7 se mantiene como producto, con la condición de no mostrar proveedor ni factura; no reemplaza a `seguridad`. El caso 38 se parte. Los hallazgos de pruebas no cambian ninguna decisión.
- **`seguridad`:** la confirmó después (respuesta «P-7 cerrada», al final).
**Textos por corregir**
- Fila CU-5f de §16: agregar los casos 15 y 38 (último tramo), si no están.
- «CU-9d hecho», pendientes: quitar los casos de los puntos 3 y 4 cuando tengan prueba, y dejar en CU-5f solo el último tramo del 38 y el caso 15.
- Fila CU-9d, encabezado del diseño, punto 8 y tabla de preguntas (P-7): cambiar «`seguridad` confirma P-7 antes de unir» solo cuando exista su dictamen.
**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y los especialistas que opinaron no se contradicen.
**Pruebas escritas (2026-12-23).** Caso 19 en el costeo: `cultivos-costeo-a-la-fecha-de-inicio.api.prueba.ts` (con la regla
quitada del costeo da Q25,800.00). Casos 27 a 29: `cultivos/pruebas/revision-de-saldos-iniciales.prueba.ts` (el 27,
además, por la API). Caso 32, y la lectura sin proveedor ni factura con la carga abierta y cerrada:
`cultivos-carga-inicial-revision.api.prueba.ts`. Caso 38 hasta corregir el saldo:
`cultivos-fecha-de-inicio-camino-completo.api.prueba.ts`, con las fechas del escenario de costos (la empresa pasa del
01/07/2026 al 01/08/2026 y la apertura es al 31/07/2026). `seguridad` ya confirmó P-7 (respuesta «P-7 cerrada», al final).

#### Respuesta del representante del usuario (2026-12-23): P-7 cerrada con el dictamen de `seguridad`

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de leer el diseño, el código de la rama y los dictámenes de abajo; el representante no ejecutó pruebas.

**P-7 ya no frena la unión de CU-9d.** `seguridad` la confirmó el 2026-12-23 sobre bae880a8. Su dictamen estaba en las notas del coordinador (`herramientas/al-unir/cu-9d.md`) y no se había anotado aquí; por eso la revisión no lo encontró.

| Pregunta | Decisión (predeterminado) | Configurable por empresa | Estado |
|---|---|---|---|
| P-7, carga abierta: ¿quien tiene `cultivos.costos.ver` y `cultivos.ciclos.cargar-saldo-inicial`, sin `cultivos.asignaciones.ver`, ve el detalle de las compras anteriores de la bolsa común de la localidad del ciclo? | **Sí**, como está programado | Quién tiene cada permiso, por roles y permisos directos. Ninguna clave nueva | Decidida; confirmada por `seguridad` |
| ¿Y con la carga cerrada? | **Solo la cantidad y el total**, para todos. Reemplaza el «Sí» de la respuesta anterior | Nada | Decidida; se programa en CU-9c |
| ¿Frena la unión de CU-9d? | **No** | No aplica | Decidida |

**1. Con la carga abierta**

- Sin ver esas compras, quien escribe el saldo puede contarlas dos veces, y ese error pasa a la apertura contable.
- No contradice CU-P20 = a: la respuesta da número y año de la asignación, destino, fechas, rubro y monto. No da proveedor, número de factura ni enlace al documento. Si un paso posterior los agrega, debe exigir `libro-de-compras.documentos.ver`.

**2. Con la carga cerrada (en CU-9c, servidor y pantalla)**

- `GET /cultivos/ciclos/:cicloId/saldo-inicial` no entrega la lista a nadie. Entrega la cantidad y el total, separados por destino (ciclo y bolsa común), calculados antes de quitar las filas.
- **Por qué:** lo pide `seguridad`, y la respuesta anterior ya aceptaba un recorte. El saldo ya no se puede cambiar, así que el detalle no evita ningún error. Quien lo necesite lo ve en las asignaciones, con `cultivos.asignaciones.ver`.
- **Precisión sobre lo que propone `seguridad`** (lista vacía): se agregan la cantidad y el total, porque una lista vacía sola haría creer que no hubo compras anteriores. Es menos de lo que `seguridad` ya aceptó mostrar; lo comprueba al revisar CU-9c.
- Vale para todos y no según `cultivos.asignaciones.ver`: es una sola regla, más simple de programar y de probar.
- La prueba de `cultivos-carga-inicial-revision.api.prueba.ts` que hoy espera las compras con la carga cerrada se cambia en ese paso.
- Mientras tanto, la lectura queda como está programada.

**3. Predeterminado, configurable y fijo**

- **Configurable:** solo quién tiene cada permiso.
- **Fijo:** la cantidad y el total nunca se quitan, y el detalle no sale con la carga cerrada. No lo impone una ley: lo primero evita que el saldo se cargue a ciegas; lo segundo es mínimo privilegio. Valen igual en cualquier rubro y régimen.

**4. Pendientes que no frenan la unión**

| Pendiente | Paso |
|---|---|
| Prueba en `cultivos-carga-inicial-con-cargos.api.prueba.ts`: usuario con solo los dos permisos y la localidad A, con compras anteriores en las bolsas de A y de B. Leer y cargar responden 200 y dan solo la de A, con las llaves exactas `asignacionId`, `anio`, `numero`, `destino`, `fechaDelOrigen`, `fecha`, `rubroId`, `rubroNombre` y `monto`; `GET /cultivos/asignaciones` y su ficha responden 403; sin `cultivos.costos.ver`, 403 | Antes de unir CU-5f o CU-9c, el que llegue primero |
| El punto 2 de esta respuesta, con su prueba | CU-9c |
| Descripción del permiso `cultivos.ciclos.cargar-saldo-inicial`: «Cargar el costo acumulado de los ciclos al corte de la carga inicial (crea costo sin documento y muestra las compras anteriores de la bolsa común de su localidad)» | CU-9c |
| Decidir si los cierres guardados ocultan también los nombres de ciclos y localidades que quien consulta no ve | Empresas, «filtro de cifras de los cierres guardados» |

**5. Comprobación del coordinador antes de unir**

El dictamen es sobre bae880a8 y la rama tiene dos commits posteriores (b91448f9, pruebas; 8f68d00d, documentos). Comprobar con `git diff --stat bae880a8 8f68d00d` que no tocan la migración 0062, `referencias-de-saldo-inicial.drizzle.ts` ni las rutas de carga inicial. Si alguno cambió, `seguridad` vuelve a mirar antes de unir.

**Dictámenes**

- **`seguridad` (2026-12-23, sobre bae880a8): confirma P-7; nada impide unir.**
  - La consulta corre con la RLS de empresa y de localidad, y la localidad sale del ciclo, no de la solicitud. No se ve proveedor, documento ni observaciones.
  - Las funciones `security definer` de la 0062 se limitan a la empresa activa, llevan `search_path` vacío y PUBLIC no las ejecuta. Entre localidades, las nuevas solo cruzan conteos y fechas, sin montos ni nombres.
  - Lo comprobó en la base de pruebas, en solo lectura y con `arrancar_app`: con otra empresa no devuelven nada, y un usuario sin localidades no ve asignaciones ni ciclos.
  - No ejecutó una respuesta con compras de bolsa de dos localidades; de ahí la prueba del punto 4.
  - Deja para después los cuatro pendientes del punto 4.
- **`arquitecto-de-datos`: favorable en datos y RLS, sin cambios.** `cultivos.asignaciones` tiene política por empresa y por localidad; los índices alcanzan y no hace falta migración. Aclara que su texto no reemplaza a `seguridad`. Pide que el recorte vaya en el caso de uso y no en la RLS, y que no quede una lista vacía sin la cantidad y el total. El punto 2 sigue las dos cosas.
- **`representante-del-usuario` (respuesta anterior de este día):** P-7 se mantiene como producto. Cambia solo el detalle con la carga cerrada, por el dictamen de `seguridad`.

**Textos por corregir**

- Este diseño: quitar «`seguridad` confirma P-7 antes de unir» y lo que diga que falta su dictamen, y remitir a esta respuesta. Está en la fila CU-9d de §16, el encabezado del diseño de CU-9d, el punto 8, la introducción y la fila P-7 de la tabla de preguntas, las dos respuestas anteriores del representante, los pendientes de «CU-9d hecho» y el final de «Pruebas escritas».
- Respuesta a los hallazgos de la revisión de CU-9d, punto 2 y su fila de la tabla: remitir al punto 2 de esta.
- Fila CU-9c de §16: agregar el punto 2 y la descripción del permiso, con su parte de servidor. Filas CU-5f y CU-9c: la prueba del punto 4.
- `docs/PLAN.md`, bitácora de CU-9d: `seguridad` ya confirmó P-7.

**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y los especialistas no se contradicen.
