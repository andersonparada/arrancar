# Costo por centro (pante, cable, finca): propuesta de datos

**Recomendación: alternativa A.**
- El **pante** sigue en el árbol de Parcelas y es la única tierra que suma superficie.
- El **cable** (o el motor de riego) va en tablas aparte, como «zona», con los m² que cruza de cada pante.
- La labor guarda en qué pantes o en qué cable se hizo. El reparto se calcula al leer el reporte.
- El auxiliar `costos_del_ciclo` y la Contabilidad no cambian para la demo.

**Marcas:** [C] comprobado, leyendo código o midiendo. [S] supuesto. [M] tomado de sus mapas, sin volver a verificarlo.

**Consulta al agrónomo:** usé sus tres informes, pero no pude preguntarle por esta propuesta. Suponía el pante dentro del cable, así que **debe validar el modelo de zonas antes de programar** (preguntas al final).

Rutas desde `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/`.

## 1. Lo que verifiqué

| Hecho [C] | Dónde |
|---|---|
| La labor admite una parcela, y debe ser del ciclo | `cultivos/infraestructura/persistencia/labores.tablas.ts` (`labores_parcela_del_ciclo_fk`); `cultivos/aplicacion/casos-uso/labores/armar-datos-de-labor.ts:122-125` |
| El auxiliar admite una fila por origen, ciclo y reversa: una labor no puede tener varias parcelas ahí | `costos-del-ciclo.tablas.ts` (`costos_del_ciclo_origen_unico`) |
| 16 archivos de persistencia de Cultivos, además de su tabla, usan el auxiliar (cierre, división, deterioro, rentabilidad…) | búsqueda en el código |
| La superficie útil suma madres e hijas: **cuenta doble**. El reporte de Parcelas cuenta solo hojas | `cultivos/infraestructura/superficie-util-de-la-finca-en-mediador.ts:17-29`; `parcelas/infraestructura/persistencia/lecturas-de-reportes-de-parcelas.drizzle.ts:58-59` |
| Con 500 pantes, esa suma hace más de 1,500 consultas seguidas (3 por parcela) | `parcelas/aplicacion/casos-uso/parcelas/obtener-parcela-en-fecha.ts:41-44` |
| Se puede sembrar a la vez en una madre y en su hija | `cultivos/aplicacion/validador-de-area-sembrada.ts:83-97` |
| 11 llaves de otras tablas apuntan a `parcelas.parcelas` como tierra (usos, mediciones, contratos, inmuebles, ganado, siembras) | `\d parcelas.parcelas` en desarrollo |
| Registrar una labor bloquea el ciclo (`for update`) **y** el correlativo anual de la empresa hasta terminar. Todos los caporales hacen fila, aun en siembras distintas; el límite de espera es 5 s | `dependencias-de-labores.ts:45-50`; `core/compartido/infraestructura/correlativos-postgres.ts:12-36`; `core/base-datos/tiempos-de-espera.ts:7` |
| El Excel de siembras vuelve a editar el ciclo por cada fila. Con 500 pantes son unas 125,000 validaciones, y otra vez tras el ensayo | `crear-ciclo-de-excel.ts:62-97` (la cifra es cálculo mío) |
| La base de desarrollo no tiene parcelas, ciclos, labores ni costos | conteo del 2026-12-23 |

**Correcciones a los informes, por la respuesta 1 del dueño**
- «Elegir un cable es elegir sus pantes» ya no vale: un pante puede cruzar dos cables.
- «Una siembra por cable» tampoco sirve: el cable no es una parcela.
- El nombre único dentro de la madre **sale del mínimo**, salvo que las secciones repitan «Pante 1».

## 2. Alternativa A (recomendada): zonas aparte

### Parcelas: tres tablas nuevas

| Tabla | Columnas propias | Reglas |
|---|---|---|
| `parcelas.tipos_de_zona` (una forma de dividir: Cable, Motor, Válvula) | `nombre` text no nulo; `activo` bool | Nombre único por empresa (`nombre_normalizado`); único `(id, empresa_id)` |
| `parcelas.zonas` (Cable 12) | `localidad_id` uuid no nulo; `tipo_de_zona_id` uuid no nulo; `codigo` text no nulo; `nombre` text no nulo; `orden` int nulo; `activo` bool | Llaves a localidad y tipo; código único por `(empresa, localidad, tipo)`; único `(id, empresa_id, localidad_id)` |
| `parcelas.parcelas_de_zonas` (el cruce) | `zona_id`, `parcela_id`, `localidad_id` uuid no nulos; `superficie_m2` numeric(14,2) no nulo y > 0; `es_estimada` bool no nulo | Llave primaria `(zona_id, parcela_id)`; llaves compuestas con empresa y localidad; índice por `parcela_id` |

Reglas de dominio, con candado por parcela:
- Solo hojas del árbol.
- Dentro de un mismo tipo, la suma de m² de un pante no pasa su superficie útil. Lo que falte sale como «Sin cable».
- Si no se conoce el cruce, se propone por partes iguales y queda «estimado».
- La zona no tiene superficie propia que se sume: su área es la suma de sus cruces. Por eso no puede contar doble.

### Cultivos: una tabla nueva y una columna

**`cultivos.lugares_de_labor`** (dónde se hizo la labor)

| Columna | Tipo |
|---|---|
| `id`, `empresa_id`, `labor_id`, `ciclo_id`, `localidad_id` | uuid, no nulos |
| `parcela_id`, `zona_id` | uuid nulos; **exactamente uno** lleno |
| `area_m2` | numeric(14,2), nulo («medio pante» = la mitad del área) |
| `cantidad` | numeric(14,4), nulo (racimos, sacos, metros) |
| `peso` | numeric(18,4), no nulo, > 0; queda fijo al guardar |

- **Llaves:**
  - `(labor_id, ciclo_id, empresa_id, localidad_id)` a `labores`, que necesita ese único nuevo.
  - `(ciclo_id, parcela_id, empresa_id)` a `parcelas_de_ciclos`.
  - `(zona_id, empresa_id, localidad_id)` a `parcelas.zonas`.
- **Únicos parciales:** `(labor_id, parcela_id)` y `(labor_id, zona_id)`.
- **Índices:** `(ciclo_id, parcela_id)`, `parcela_id` y `zona_id`.
- **Columna nueva en `labores`:** `base_de_lugares` text nulo, `superficie` o `cantidad`.
- **Reglas:**
  - Una labor lleva pantes o zonas, no mezcla.
  - La base es la cantidad si **todos** los lugares la traen; si no, el área.
  - Una zona necesita al menos un pante sembrado en ese ciclo.
- **`labores.parcela_id` se conserva** como copia cuando hay un solo pante. Así lo que hoy lo lee sigue igual.
- Sin lugares significa «Todo el ciclo», como hoy.

### Seguridad y rastro
- Todas llevan `politicaPorEmpresa()`. Todas menos `tipos_de_zona` llevan también `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`.
- `lugares_de_labor` no se edita ni se borra (`sin: ['update','delete']` en `restricciones-de-cultivos.ts`). Se corrige anulando la labor y registrándola de nuevo.
- Permisos `parcelas.zonas.*` por acción, más importar y exportar. Los tipos se administran como los de parcela.
- Cambiar un cruce deja en auditoría el mapa anterior, porque mueve los reportes por cable.
- Excel: zonas y cruces importan y exportan (administración); el costo por centro imprime y exporta (reporte).

## 3. Sumar sin contar dos veces

Cada costo tiene **un solo lugar de origen**. Cada vista lo coloca completo una vez:

| Origen del costo | Vista por pante, sección y finca | Vista por cable |
|---|---|---|
| Pantes | Directo | Según los m² del cruce; el resto, «Sin cable» |
| Cable | Entre los pantes sembrados que cruza | Directo |
| Todo el ciclo | Entre todos, por área sembrada | Igual, y luego por el cruce |

- **Las dos vistas suman lo mismo y nunca se suman entre sí.** El reporte se pide «Ver por: pante y sección» o «Ver por: cable».
- **Árbol:** una consulta recursiva sube de la hoja a sus madres. Las madres son subtotales y el total general sale solo de las hojas.
- **Centavos:** reparto con resto mayor en numeric, como ya hace `rentabilidad-por-parcela.sql.ts`.
  - Primero se suma la labor con su reversa y luego se reparte: una labor anulada da cero en cada pante.
  - Al guardar no se reparte dinero, solo pesos.
- **Columnas:** directo, repartido entre lo trabajado, repartido general, total, costo por hectárea y «labores sin costo todavía» (las que esperan la planilla).
- **Siembras cruzadas:** se rechaza sembrar en una madre y en su hija a la vez. El candado toma también las madres.
- **Límite conocido:** la vista por cable usa el mapa de hoy. Corregir un cruce cambia meses ya vistos, aunque no la contabilidad. Se puede agregar vigencia si el agrónomo dice que los cables se mueven.

## 4. Fruta por cable (respuesta 2)

**`cultivos.conteos_de_cosecha`**
- Columnas: `cosecha_id`, `ciclo_id`, `localidad_id`, `bodega_id` (no nulos), `zona_id` o `parcela_id` (uno de los dos) y `cantidad` numeric(14,4).
- Lleva además la política de bodega, como `renglones_de_cosecha`.

**Cálculo**
- Cajas del cable = cajas del día × racimos del cable ÷ racimos del día. Se marca **«estimado»**.
- Variable por empresa `cultivos.cosechas.fruta_por_zona`: `solo_total` (predeterminado) o `por_zona`. Solo decide si la pantalla lo pide; el reporte usa lo que haya en cada cosecha, por si dos fincas de la empresa trabajan distinto.
- **Con solo el total, repartir cajas por área da el mismo rendimiento por hectárea a todos los cables.** No dice cuál produce más, y el reporte debe advertirlo.

## 5. Alternativa B: el cable como segundo árbol en `parcelas.parcelas`

Una columna `division` marcaría qué filas son tierra y cuáles son cables.

| | A: zonas aparte | B: segundo árbol |
|---|---|---|
| Superficie doble | No es posible: la zona no entra en ninguna suma de hoy | Toda consulta debe excluir los cables; olvidar una da cifras malas |
| Usos, contratos, ganado, inmuebles | No se tocan | Podrían apuntar a un cable (11 llaves) |
| Costo entre divisiones | Con el cruce | También necesita la tabla del cruce |
| Pantallas y Excel | Nuevos, pequeños | Se reutilizan |
| Cables con secciones propias | No | Sí |

B ahorra pantallas, pero reproduce el error que ya existe en la superficie útil. No la recomiendo.

**También descarté:**
- Crear una celda por cada cruce como hoja del árbol: el caporal elegiría pedazos que no existen en el campo.
- Una fila del auxiliar por pante: unas 156,000 filas más al año, y obliga a revisar a sus 16 usuarios.

## 6. Volumen

Medido con datos inventados en PostgreSQL 16.15 de desarrollo, solo lectura: 500 pantes, 60 cables y 500 labores por semana con 6 lugares cada una (3,000 renglones).

| Período | Renglones | Tiempo |
|---|---|---|
| Un mes | 13,000 | 0.3 s |
| Un año | 156,000 | 1.0 s sin JIT; 3.3 s con JIT |
| Cuatro años | 624,000 | 4.0 s sin JIT |

- Los totales por sección, pante y cable cuadraron al centavo.
- Mide solo el cálculo: faltan la lectura de disco y la RLS.
- Refuerza el paso BD-JIT ya anotado. No hace falta guardar los montos repartidos.

**Guardar a la vez.** Para PL-DIA:
- Bloquear el ciclo con `for share` si ya está en curso (`for update` solo al pasarlo a «en curso»).
- Pedir los números en bloque con `reservar()` al final de la transacción.
- Con el origen Cultivos y división vigente se mantiene `for update`, porque se revisan saldos.

## 7. Migración y convivencia
- **Parcelas:** una migración con las tres tablas.
- **Cultivos:** otra con el único nuevo de `labores`, `lugares_de_labor`, `base_de_lugares` y la copia de las labores que hoy tengan parcela (`peso` = área sembrada). No hay datos en desarrollo ni clientes: riesgo bajo.
- **Números:** se asignan al unir; CU-CT-c y CU-5de ya chocan en Cultivos.
- **Código existente que debe mirar los lugares en el mismo paso:**
  - `parcelasConLabores` (`referencias-de-siembras.drizzle.ts:152`); si no, se podría quitar un pante con labores.
  - La rentabilidad por parcela; si no, repartiría la labor entre todo el ciclo.
  - El reporte de jornales.
- **Quien no usa parcelas ni cables:** no ve nada nuevo. La labor sigue en «Todo el ciclo» y sin tipos de zona no aparece «Ver por cable». Los montos no cambian, salvo donde hoy hay doble conteo.
- **PA-10 a se respeta:** nada en Libro de compras, Caja chica ni Bancos. En Contabilidad el centro sigue siendo la finca.

**Dos ajustes al diseño de Planilla** (`docs/modulos/diseno-planilla.md` §3.14 y §4.2), para PL-11:
1. **Origen del costo.** Una labor puede recibir costo de dos planillas, y eso choca con el único del auxiliar si `origen_id` es la labor. Propongo `cultivos.costos_de_planilla`, única por `(planilla_id, labor_id)`, y que su id sea el origen.
2. **Reparto entre labores.** «En proporción a los jornales» no sirve con hora y destajo. Lo ganado en cada labor debe ir directo a ella; séptimo, bonos y cargas, en proporción a lo ganado. Lo validan `contador-guatemala` y `abogado-laboral-guatemala`.

La respuesta 3 (jornal o unidad) no cambia estas tablas: define el pago, y la cantidad sirve de peso en los dos casos.

## 8. Pasos (un commit cada uno)

| # | Paso | Demo |
|---|---|---|
| 1 | Superficie útil sin doble conteo y en una sola consulta: las hojas, o la madre si ninguna hija tiene uso y medición | **Sí** |
| 2 | Rechazar madre e hija sembradas a la vez, con candado de la rama | **Sí** |
| 3 | Tipos «Sección» y «Pante», y «Banano», en las semillas | **Sí** |
| 4 | Zonas y cruces: servidor, luego pantalla | **Sí** |
| 5 | `lugares_de_labor` y los lectores de la sección 7 | **Sí** |
| 6 | Catálogos con madre, tipo y zonas para PL-DIA; candados de la sección 6 | **Sí** |
| 7 | Reporte «Costo por centro», también para siembras en curso; filtros de fecha, finca, siembra y rubro | **Sí** |
| 8 | Conteo de racimos por cable y costo por caja estimado | **Sí** |
| 9 | «Vuelta de labores»: días desde la última labor en cada pante | Conviene: barato y, según el agrónomo, lo más útil a diario |
| 10 | Crear pantes en serie; sembrar una sección entera; Excel de siembra en bloque | Después* |
| 11 | Factura, depreciación o renta a un pante o cable: `parcela_id` y `zona_id` en `asignaciones` y cargos, `zona_id` en el auxiliar | Después |
| 12 | Reparto por cajas o racimos (cartón, acarreo) | Después; lo valida el contador |
| 13 | Nombre único dentro de la madre; presupuesto por centro; ratio y merma | Después |

*La demo puede traer sus pantes sembrados por el script. El paso 10 es obligatorio antes del primer cliente bananero.

**Mínimo para la demo bananera:** pasos 1 a 8 más PL-DIA. Permite anotar un deshije en tres pantes y un corte en el Cable 12, y ver el mismo total por pante, por cable y por finca. Si hay que recortar, el 8 sale primero: se pierde el costo por caja de cada cable.

## 9. Preguntas

**Al `agronomo-guatemala`, antes de programar**
1. ¿Un pante lo cruzan varios cables, y la finca conoce esos m²? Si no, ¿sirve la parte igual «estimada»?
2. ¿Una siembra por finca, por sección o por fecha de siembra? Recomiendo **una por finca o sección**. Si un cable cruza dos siembras, PL-DIA debe guardar una labor por siembra.
3. ¿Los pantes se numeran corridos en la finca o vuelven a empezar en cada sección?
4. ¿Los cables se mueven con los años? Decide si el cruce necesita vigencia.
5. ¿El corte se anota solo por cable? ¿Basta la cantidad por lugar, o hace falta por persona y lugar? Recomiendo tarjetas separadas cuando cada quien tiene su área.

**Al `contador-guatemala`:** costo por caja estimado y su leyenda; bases por cajas y racimos.

**A `seguridad`:** una labor de una sola persona en un pante deja deducir su pago. Recomiendo que el reporte no baje a la labor y exija `cultivos.costos.ver`.

**Al `representante-del-usuario`:** ¿el reporte se queda en Cultivos, sin costo por cable en los estados contables? Recomiendo **sí**.

Solo leí: no cambié archivos ni corrí la suite o `tsc`. En desarrollo hice conteos, consulté la estructura y corrí la medición, todo de solo lectura.
