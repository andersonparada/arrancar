# GAN-HC: huevos (H) y camadas de cerda (C)

> En caso de duda manda, en este orden: la decisión del representante, el plan final y los dictámenes.

> **Orden cambiado el 2026-12-27:** la finca tiene cerdos y reses. Después de H1 y H2 van el Bono 14 y las camadas (C), y luego H3 a H6. Ver
> `FINCA-GANADO.md`.

## Decisión del representante

# GAN-HC: huevos (H) y camadas de cerda (C). Decisión del representante del dueño (2026-12-27)

**Veredicto:** se aprueban H y luego C, recortadas y con las correcciones de abajo. **Nada se escala.** Leí los documentos y algo de código; no corrí pruebas.

## 1. Cuándo va
H y C no son para la primera finca (tabaco, milpa y papaya). Siguen en «Después», como dice GAN-E. No esperan a que un cliente las pida, pero no le quitan turno a la finca.

| Orden | Trabajo | Por qué |
|---|---|---|
| 1 | Unir lo que está en marcha (PL-EMB-2e, GAN-E-c2), suite s71 y publicar | Ya está empezado |
| 2 | **Precio escrito al vender (M3)** | Es lo que más le sirve a la finca: vende a coyotes y el precio cambia seguido. En las rutas de Ventas y cobros solo vi precio escrito en «Venta con factura»; sin factura se usa el del producto. Se programa sin esperar la respuesta del papá, como se hizo con A2. Lleva permiso propio, que no se reparte: hoy el precio lo pone el dueño |
| 3 | **H completa** | Las gallinas son más comunes en una finca que las cerdas de cría |
| 4 | Lo que falte de **Bono 14** (lista en junio) | Tiene fecha y le toca a la finca. No revisé cuánto falta |
| 5 | **C completa** | Empieza con H publicada |

- El cierre anual de Contabilidad, sin programar según su diseño, tiene fecha propia: antes de diciembre de 2027.
- H puede ir a la par de 2 y 4 si hay capacidad, porque son módulos distintos.
- **Se suma a las preguntas para el papá:** «¿Tiene gallinas, cerdos o ganado, y quiere llevarlos en el sistema?». Si tiene gallinas, H sigue en su lugar.

## 2. Las ocho preguntas del plan (todas decididas)
| # | Decisión | Por qué |
|---|---|---|
| 1. ¿Cuándo bloquea el retiro? | **b:** también los 30 días siguientes a la última recogida en retiro. El plazo es configurable por empresa, con motivo y auditoría | Los huevos apartados siguen en la finca. Los 30 días son opinión del ganadero, no norma; por eso no quedan fijos |
| 2. ¿Vender más de lo anotado? | **Avisa**, salvo en retiro. Sin opción por ahora | El riesgo es bajo, y el conteo y el balance muestran el faltante |
| 3. ¿Huevos de lote ajeno? | **a:** van aparte, no entran a la existencia. Los de sociedad sí | No se mezclan dueños |
| 4. ¿Existencia por finca? | **Sí** | Conserva lo que pide GP-20 = a (producción diaria, destinos y entregas por comprador); solo cambia la forma de guardarlo. Se deja a la vista del dueño |
| 5. ¿Un solo menú? | **Sí**, «Registro del día» si la empresa tiene Aves o Cerdos. **Con solo ovejas o cabras sigue «Muertes del día», igual que hoy** | Quien no tiene estas especies no nota nada |
| 6. ¿Destete sin cuadrar la camada? | **Sí:** cuadra el lote. La diferencia se informa y nunca se ajusta sola | En una sala compartida no se sabe de quién es cada lechón |
| 7. ¿Crear el lote exige `lotes.crear`? | **Sí** | Permisos por acción |
| 8. ¿Aviso de IVA al pequeño contribuyente? | **No**, hasta que lo coteje el contador. En régimen general sale una vez, en el balance, y dice «puede causar IVA; consulte a su contador» | V-E4 sigue sin validar |

## 3. Las que abrieron las críticas (todas decididas)
| Tema | Decisión |
|---|---|
| **¿Quién anota «Casa» y «Quebrados»?** | El galponero, sin ver precios. Permisos: `huevos.ver`, `huevos.crear` (casa y quebrados), `huevos.vender` (venta y regalo), `huevos.contar` y `huevos.anular`. Los montos se ven solo con `ganaderia.ventas.ver` |
| **Conteo con sobrante durante el retiro** | Exige lo mismo que forzar la venta: `retiros.forzar`, motivo y auditoría. El faltante pasa siempre. Una casilla vacía es «no conté», nunca 0 |
| **Quien nunca anota salidas** | Su existencia crece sin fin y el bloqueo del retiro no serviría. Mientras rija el bloqueo, lo disponible es **el menor** entre el saldo y lo libre recogido o sobrante dentro del plazo de la pregunta 1. Es regla mía: la coteja el `experto-ganadero` antes de H3. Sin ninguna salida ni conteo, la pantalla muestra lo recogido, no «Quedan…», e invita a contar |
| **Aplicación atrasada o anulada en un mes ya cerrado** | **Se acepta**: la sanidad siempre debe poder corregirse. No cambia lo recogido ni lo vendido, solo cuánto estaba en retiro. El balance avisa que hubo cambios después del cierre |
| **Lo demás con fecha en un mes cerrado** | Se rechaza: registros, salidas, conteos, camadas, destetes y sus anulaciones |
| **Tope propio para lechones** | **No por ahora.** Se propone «Accidente: aplastado» en un toque, y la empresa puede subir el tope de cerdos. Se revisa con uso real |
| **Venta por cartón** | Se vende por **cartón, docena, unidad o caja**. Se recuerda la última unidad y se propone el último precio |
| **Huevos apartados por retiro** | Se muestran los del período. No se anotan como quebrados. El tipo «botados» espera al contador |

## 4. Alcance de H
**Entra**
- Retiro de huevos en la sanidad del lote, con botón «La etiqueta no pide retiro». Nunca se propone 0.
- Registro del día: huevos buenos, sucios y rotos, muertes, descartes y kilos de alimento. Basta un dato para guardar.
- Existencia por finca, con venta, casa, regalo, quebrados y conteo.
- Porcentaje de postura, balance mensual y reporte de postura.

**Se recorta**
| Se quita | Salida mientras tanto |
|---|---|
| Sacar alimento de bodega desde el registro del día (`suministro_id`) | Se usa Suministros, que ya existe. Con Inventarios encendido hay un enlace con el lote puesto. La pantalla dice «Hoy ya hay 55 kg de bodega», para no anotarlo dos veces. También quita el riesgo de descargar doble al reintentar |
| Ligar la factura: ruta, permiso, columnas y reporte «sin documento» | Casilla opcional «Factura, envío o recibo». GP-20 pide facturar en Ventas y cobros, no ligar. La liga vuelve con GA-2 |
| Eventos de huevos | Nadie los lee todavía. GA-2 podrá leer las tablas |
| Unidad de alimento configurable | Empieza en libras y recuerda la última |
| Gallinas alojadas | Espera a que un cliente la pida |

**Ajustes obligatorios**
1. **H1 se une con su casilla en la ventana de aplicación.** Si no, nadie podría aplicar medicinas a un lote de ponedoras.
2. **«Corregir»** copia solo huevos, kilos y observaciones. Las muertes salen vacías, con la nota «Ya están anotadas».
3. **Reintento:** se bloquea el lote, se busca la clave y se compara toda la captura antes de anotar muertes.
4. **Disponible** es el menor saldo desde la fecha de la venta en adelante, para que una venta atrasada no consuma lo ya vendido.
5. **Un solo orden de bloqueo:** primero los lotes y luego la finca. Vale en salidas, conteos, anulaciones y registros con huevos.
6. **El bloqueo por retiro** mira solo lotes propios o en sociedad que ya ponen. El mensaje dice cuántos huevos hay libres y ofrece anotar los que faltaron; forzar es lo último.
7. **Lotes con aplicaciones de antes** y sin el dato de huevos: se avisa también al vender, consumir o regalar, y se dice cómo corregirlo.
8. **Traslado y cierre del lote:** no se anula un registro anterior a un traslado completo. El cierre y el cambio de fecha de inicio miran también los registros diarios.
9. **Pollitas que empiezan a poner:** se ofrece «Pasar las 480 pollitas a gallinas» ahí mismo. Nunca se pide anotar otra entrada.
10. **«Más huevos que ponedoras»** se compara por los días desde la última recogida. «Ya van 430 hoy; estos se suman» es texto fijo, sin confirmación.
11. **La postura** se corta en el último día anotado. Con más de 3 días seguidos sin anotar dice «Incompleto».
12. **Gramos por ave y kilos por docena** se dividen entre todas las aves, y salen solo si hay alimento anotado en la mitad de los días.
13. **La lista de lotes** dice «Hoy: 430 huevos, 1 muerte» o «Sin anotar hoy». Al guardar ofrece el siguiente.
14. **Si Ventas y cobros está encendido,** la venta aclara que no registra cobro ni factura.

## 5. Alcance de C
**Entra**
- Servicio y diagnóstico; dos dosis del mismo celo cuentan como un servicio.
- Parto con camada a un lote que ya existe.
- Destete de **una cerda por captura**. Admite 0 para cerrar una camada perdida, y conserva fecha y destino para la siguiente cerda.
- Anulaciones y pendientes.
- Tres cifras en la ficha: nacidos vivos, destetados y días de destete a servicio. La mortalidad del lote ya existe.

**Se recorta**
| Se quita | Salida mientras tanto |
|---|---|
| Crear el lote dentro de la captura (`loteNuevo` en el servidor) | Botón «Crear lote» en parto y destete: abre el formulario de siempre y vuelve con el lote elegido, sin perder lo escrito |
| `crias_ya_anotadas` | Cerda que ya cría al empezar: abrir el lote con la fecha del parto y anotar el parto. Si los lechones ya se habían entrado a mano, anular esa entrada primero. La pantalla lo explica |
| Destetar hasta 50 cerdas a la vez | Una por captura |
| Reporte de productividad, partos y destetados por cerda al año | Piden meses de datos |
| «Corregir nacidos vivos» | El rechazo dice qué muertes hay que anular. Si faltó contar uno, se usa Entrada, Nacimiento. **Es lo primero después de C** |

**Ajustes obligatorios**
1. **Anular el parto:** exige ver el nacimiento vigente completo. Si el lote está en una finca que el usuario no ve, se rechaza; nunca quedan lechones sueltos en el libro.
2. **Destetar, anular el destete y anular el parto** bloquean primero el parto y luego los lotes, y releen el estado.
3. **Destetar no borra un servicio o una preñez posterior al parto:** la cerda sigue servida o preñada.
4. **Fechas:** el parto respeta el inicio, el cierre y el último traslado del lote. El destete no es anterior al parto y valida los dos lotes.
5. **Cerda en otra finca:** mensaje claro y paso de lechones a destetados desde el lote. La camada queda sin destete en los indicadores.
6. **Pendientes:** por diagnosticar, de 25 a 40 días; destetada sin servir, de 7 a 45. «Por destetar» incluye camadas de cerdas muertas o vendidas, y sale sola a los 60 días del parto. Esos 60 los coteja el ganadero.
7. **En la ficha del lote,** lo que viene de un parto muestra un enlace a la cerda, no «Anular».
8. **Ayuda en el alta:** arete, muesca o nombre con que la conoce, y «Si ya parió, elija Cerda».

## 6. Configuración y permisos
| Clave | Valor inicial | Nivel |
|---|---|---|
| `ganaderia.unidades.huevos_por_carton` | 30 | empresa, instalación |
| `ganaderia.huevos.dias_de_resguardo_tras_retiro` (auditada) | 30 | empresa |

- **Queda fijo:** vender, consumir o regalar huevos en retiro se bloquea y solo se fuerza con permiso y motivo. Es salud de quien los come, y la venta de leche ya funciona así.
- **Las ventanas de días de Pendientes** quedan en el dominio: solo ordenan una lista. Los días de diagnóstico y de destete ya se configuran por empresa.
- **Reparto,** en roles y en permisos directos, como en GAN-Eb8:

| Quien hoy tiene | Recibe |
|---|---|
| `muertes.crear` | `registros-diarios.ver` y `.crear`; `huevos.ver` y `.crear` |
| `lotes.anular` | `registros-diarios.anular` |
| `ventas.ver` | `huevos.ver` |
| `ventas.crear` | `huevos.vender` y `.contar` |
| `ventas.anular` | `huevos.anular` |

- **Soporte** no captura nada de esto (`soloEmpresa`).
- **La auditoría permanente** se declara en la migración que crea cada tabla. El reparto va en migración propia, al publicar. La numeración se ajusta al unir.

## 7. Entregas
1. **H1** (servidor y casilla), **H2**, **H3**, **H4**, **H5** y **H6** (reportes, reparto y publicación). H se publica junta. Hasta entonces siguen los avisos «todavía sin huevos».
2. **C1**, **C2** y **C3** se unen y publican juntas.
3. Al cerrar cada una: recorrido en celular y vista del `experto-ganadero`. Se prueban los dos extremos: 20 gallinas y una granja con varios galpones.

H1 y H2 pueden empezar sin más consultas. Las demás críticas se aceptan como pruebas o textos. Las fechas del ejemplo de los 99 huevos se fijan en el día 7.

**Consultas que no frenan H1 ni H2**
- **`experto-ganadero`:** la regla de lo disponible en retiro (antes de H3) y los 60 días (antes de C2).
- **`contador-guatemala`:** soporte de los huevos botados, V-E4 y V-E10 (antes de GA-2).

## 8. Texto para `docs/modulos/diseno-ganaderia.md`
> **Respuesta del representante del usuario (2026-12-27), huevos y camadas.** Primero huevos y después camadas de cerda, apoyados en `movimientos_de_lote`; sustituye lo de §22.6 sobre registro diario, producción y entregas de huevo, retiros por especie y destete. No son para la primera finca: antes va el precio escrito al vender, y lo que falte del Bono 14 va antes de las camadas. «Muertes del día» pasa a «Registro del día» solo si la empresa tiene aves o cerdos. Los huevos llevan existencia por finca, con venta por cartón, docena, unidad o caja, casa, regalo, quebrados y conteo; así se cumple GP-20 = a con otra forma de guardarlo. Vender más de lo anotado avisa. En retiro, y hasta 30 días después (configurable, con motivo), se bloquea lo que pase de lo libre, también un sobrante de conteo, y solo se fuerza con permiso y motivo. Los huevos ajenos van aparte. El galponero anota casa y quebrados sin ver precios. Una aplicación atrasada se acepta aunque el mes esté cerrado, y el balance lo avisa. El alimento de bodega sigue en Suministros. La liga con la factura y los eventos esperan a GA-2. En cerdas entran servicio, diagnóstico, parto a un lote existente, destete de una cerda por captura, anulaciones, pendientes y tres cifras en la ficha. El destete no se cuadra por camada: manda el saldo del lote y nada se ajusta solo. Los lechones no llevan tope propio por ahora. Quien no tenga estas especies no ve cambios. Nada se escaló al dueño, que puede cambiar cualquiera de estos puntos.

## Plan final

# GAN-HC: huevos (H) y camadas de cerda (C). Plan final

Verificado contra el código de `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b` (commit `0ed3d128`). No escribí archivos ni corrí pruebas. Las rutas del servidor son relativas a `servidor/src/modulos/ganaderia/` y las del cliente a `cliente/src/modulos/ganaderia/`.

La última migración es la `0033`. Aquí uso de la `0034` a la `0039`; el número se ajusta al unir, porque GAN-E-c2 puede tomar alguno.

Sustituye de §22.6:
- `registros_diarios_de_lote` con muertes y único por día
- `producciones_de_huevo` y `entregas_de_huevo`
- `retiros_por_especie`
- la mortalidad obligatoria al destetar

## 0. Lo que obliga el código

| # | Hallazgo | Consecuencia |
|---|---|---|
| 1 | `movimientos_de_lote` ya tiene `parto_id`, con llave e índice, sin uso | La camada no necesita otra tabla de cabezas |
| 2 | La RLS del libro sigue la finca **de hoy** del lote; los reportes pasados salen de funciones `security definer` que el llamador filtra (`0030`) | Lo recogido se lee igual; si no, al trasladar el lote la finca anterior perdería sus huevos |
| 3 | `AnularMovimientoDeLote` no rechaza lo que tiene `parto_id` | Se agrega |
| 4 | `AnularParto.exigirTodasLasCrias` compara `criasVivas` con animales creados | La camada lleva su propia rama, con una defensa equivalente |
| 5 | `fechaDeRetiro` devuelve `null` con 0 días | Con solo una fecha no se distingue «0 días» de «no se preguntó». **Se guardan también los días** |
| 6 | Una aplicación sin descarga de inventario se **elimina**, no se anula | No quedaría rastro para avisar en el balance: con retiro de huevos, siempre se anula |
| 7 | `suministros` no tiene clave de captura | Otra razón para dejar la bodega fuera del registro del día |
| 8 | `historiaDelLote` ya alimenta el cierre, la fecha de inicio y el borrado | Basta con sumarle los registros diarios |
| 9 | `UnidadDeTrabajoPostgres` une lo anidado a la transacción en curso | El registro del día llama a `RegistrarMuertes` sin copiarlo |
| 10 | Pasar pollitas a gallinas exige `ganaderia.lotes.editar` | A quien no lo tenga se le dice a quién pedírselo |

## 1. Alcance

**H, entra**
- Retiro de huevos en la sanidad del lote
- Registro del día: huevos buenos, sucios y rotos, muertes, descartes y kilos de alimento
- Existencia por finca, con venta, casa, regalo, quebrados y conteo
- Porcentaje de postura, balance mensual y reporte de postura

**C, entra**
- Servicio y diagnóstico
- Parto con camada a un lote que ya existe
- Destete de una cerda por captura
- Anulaciones, pendientes y tres cifras en la ficha

**Queda fuera, con su salida**

| Fuera | Mientras tanto |
|---|---|
| Alimento de bodega desde el registro del día | Suministros, con enlace y el lote puesto |
| Ligar la factura y reporte «sin documento» | Casilla «Factura, envío o recibo» |
| Eventos de huevos | GA-2 lee las tablas y la función |
| Unidad de alimento configurable y gallinas alojadas | Libras, y recuerda la última unidad usada; las alojadas esperan a un cliente |
| Clasificar por tamaño, paso a Inventarios, pasar huevos entre fincas | Un conteo en cada finca |
| «Botados por retiro» | Se muestran los apartados del período; espera al contador |
| Crear el lote dentro de la captura | Botón «Crear lote», que vuelve con el lote elegido |
| `crias_ya_anotadas` | Abrir el lote con la fecha del parto y anotar el parto. Si los lechones ya se entraron a mano, anular antes esa entrada |
| Destete de varias cerdas y reporte de productividad | Una por captura, conservando fecha y destino |
| «Corregir nacidos vivos» | El rechazo nombra las muertes por anular; si faltó contar uno, Entrada, Nacimiento. **Es lo primero después de C** |

## 2. Tablas de H

Todas llevan `id`, `empresa_id` (borrado en cascada), marcas de tiempo, autoría y `estado` (`vigente`/`anulado`) con la anulación completa. Los checks se copian de `movimientos-de-lote.restricciones.ts`.

### 2.1 Retiro de huevos (`0034`)

| Tabla | Columna | Regla |
|---|---|---|
| `aplicaciones` | `dias_de_retiro_de_huevos` smallint nulo | 0 a 365, solo con `lote_id`. **Nulo = no se preguntó; 0 = la etiqueta no pide** |
| `aplicaciones` | `retiro_de_huevos_hasta` date nulo | `is not distinct from case when dias > 0 then fecha + dias end` |
| `movimientos_de_lote` | `retiro_de_huevos_hasta` date nulo, `retiro_de_huevos_producto_id` uuid nulo | Las dos o ninguna; solo en `paso_entrada` o `traslado_entrada`; llave compuesta a `productos_sanitarios` |

- Índices parciales: `(lote_id, fecha)` en las dos tablas, donde la fecha de retiro no es nula y el estado es vigente; y `(retiro_de_huevos_producto_id)` donde no es nulo.
- Datos existentes: quedan en nulo. No se inventa ningún retiro.

### 2.2 `ganaderia.registros_diarios` (`0035`)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `lote_id` | uuid | no | Llave compuesta a `lotes`, sin cascada |
| `localidad_id` | uuid | no | La finca del lote ese día; llave compuesta |
| `fecha` | date | no | |
| `huevos_buenos`, `huevos_sucios`, `huevos_rotos` | integer | sí | 0 a 1,000,000. Nulo = no anoté; 0 = no pusieron |
| `alimento_kg` | numeric(12,2) | sí | `> 0` |
| `observaciones` | text | sí | 1 a 300, recortado |
| `clave_de_captura` | uuid | no | Única por empresa |

- Check: al menos un dato (`num_nonnulls` de huevos, alimento y observaciones `>= 1`).
- **Sin único por día:** varias recogidas se suman.
- Índices: `(lote_id, fecha)` y `(empresa_id, fecha)`, los dos solo vigentes, y `(localidad_id)`.
- RLS: `politicaPorEmpresa()` y `politicaPorPadreConAlcance` con padre `ganaderia.lotes`.
- Las muertes viven en el libro, con la misma clave de captura.

### 2.3 `movimientos_de_huevos` y `lineas_de_huevos` (`0036`)

**Encabezado**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `localidad_id` | uuid | no | Llave compuesta |
| `fecha` | date | no | |
| `tipo` | text | no | `venta`, `consumo`, `regalo`, `quebrados`, `faltante`, `sobrante` (solo este suma) |
| `comprador_id`, `comprador` | uuid, text(150) | sí | Solo en `venta`; vacío se muestra «Varios». Llave a `terceros` |
| `moneda`, `total` | char(3), numeric(14,2) | sí | Las dos o ninguna; solo en `venta`; `total > 0` |
| `referencia` | text(60) | sí | «Factura, envío o recibo» |
| `detalle` | text(300) | sí | |
| `motivo_del_forzado` | text | sí | 10 a 300 |
| `clave_de_captura`, `renglon` | uuid, smallint | no | Únicos con la empresa. Un conteo puede dejar un `faltante` y un `sobrante` |

**Línea**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `movimiento_id`, `renglon` | uuid, smallint | no | Llave compuesta; únicos |
| `clase` | text | no | `buenos` o `sucios` |
| `huevos` | integer | no | 1 a 1,000,000 |
| `huevos_apartados` | integer | sí | De esos, cuántos salieron de los apartados al forzar; 1 a `huevos` |
| `unidad_de_venta` | text | sí | `carton`, `docena`, `unidad`, `caja`; solo en venta |
| `huevos_por_unidad` | smallint | sí | 1 a 360, junto con la unidad; docena = 12 y unidad = 1 |
| `precio_por_unidad`, `total` | numeric(14,2) | sí | Los dos o ninguno |
| `contados` | integer | sí | Solo en un conteo, `>= 0` |

- `huevos_apartados` no resta de la existencia, porque esos huevos nunca entraron en ella. Sin la columna, forzar una venta dejaría un saldo negativo que frenaría las siguientes.
- Índices: `(empresa_id, localidad_id, fecha)` vigente, `(comprador_id)` donde no es nulo y `(movimiento_id)`.
- RLS: encabezado con `politicaPorEmpresa()` y `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`; la línea, por empresa y por padre.
- Las columnas para ligar el documento llegarán con GA-2, en su propia migración.

### 2.4 Función de la base

`ganaderia.huevos_recogidos(p_desde date, p_hasta date)`, en la `0035`. Devuelve `localidad_id, lote_id, fecha, propiedad, buenos, sucios, rotos, en_retiro`.
- `en_retiro` se calcula con las aplicaciones vigentes del lote y con el retiro que trajeron las cabezas pasadas. Así, una aplicación atrasada o anulada corrige sola el balance.
- Es `security definer`, toma la empresa de `app.empresa_id` y no limita por finca: el repositorio deja solo las fincas visibles.
- Fija `search_path` y revoca a `public`. Se declara en `core/base-datos/ejecucion-de-funciones*.ts`.

### 2.5 Privilegios y auditoría permanente

| Tabla | `restricciones-de-ganaderia.ts` |
|---|---|
| `registros_diarios`, `movimientos_de_huevos`, `destetes_de_camada` | `sin: ['delete']`, solo `COLUMNAS_DE_ANULACION` |
| `lineas_de_huevos` | `sin: ['update', 'delete']` |

`partos`, `aplicaciones` y `movimientos_de_lote` no cambian su lista. La `0035` declara permanente `ganaderia.registros-diarios` y la `0036`, `ganaderia.huevos`.

## 3. Tablas de C

**`partos`** (`0038`): `lote_de_crias_id` uuid nulo, llave compuesta a `lotes`, con índice parcial y check «solo con `crias_vivas > 0`». El peso de la camada va en `peso_total_kg` del nacimiento, que ya existe.

**`movimientos_de_lote`** (`0038`): check `parto_id is null or tipo in ('nacimiento','paso_salida','paso_entrada')`, y único parcial en `parto_id` donde el tipo es `nacimiento` y está vigente.

**`ganaderia.destetes_de_camada`** (`0039`):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `madre_id`, `parto_id` | uuid | no | Llaves compuestas. Único parcial en `parto_id` vigente |
| `fecha` | date | no | |
| `cabezas` | smallint | no | 0 a 60; cero cierra una camada perdida |
| `peso_total_kg` | numeric(8,2) | sí | `> 0` y solo con cabezas |
| `lote_de_origen_id`, `lote_de_destino_id` | uuid | sí | Si y solo si hay cabezas; llaves compuestas con índice |
| `par_id` | uuid | sí | `(cabezas = 0) = (par_id is null)` |
| `clave_de_captura` | uuid | no | Única por empresa |

- RLS: `colgandoDeLaHembra('destetes_de_camada', 'madreId', t)`. Índice `(madre_id, fecha desc)`.
- No hay datos que convertir: hoy ninguna cerda puede tener partos.

## 4. Reglas de H

**Registro del día**
1. Exige lote por cabezas y abierto; la fecha pasa por `exigirFechaDelLote`. Los huevos, solo en aves.
2. Basta un dato propio del registro. Si solo hay muertes, la pantalla usa `POST …/muertes`, que se conserva.
3. **Reintento.** Se bloquea el lote, se busca la clave en `registros_diarios` y se compara todo: huevos, alimento, observaciones, muertes, descartes y usuario.
   - Si es igual, devuelve lo guardado; si difiere, `ClaveDeCapturaReutilizada`.
   - Si la clave ya está en el libro sin registro, también se rechaza.
   - Solo después se anotan las muertes, en la misma transacción. Si piden causa, no se guarda nada.
4. **Corregir** es una sola solicitud (`corrigeA`) que anula y crea en la misma transacción. Exige `.crear` y `.anular`. Copia huevos, kilos y observaciones; las muertes salen vacías con la nota «Ya están anotadas: 2 muertes; se corrigen en el lote».
5. Anular bloquea el lote, lo exige abierto y rechaza con `AnteriorAUnTraslado` si hubo un traslado completo después. Avisa cuánto quedaría en negativo. No anula las muertes.
6. `historiaDelLote` suma los registros: cuentan para cerrar, cambiar el inicio y no poder borrar el lote. Un traslado completo no se fecha antes del último registro ni se anula si después hubo registros.
7. Ponedoras: `polla`, `gallina` y `otra_ave`. Las casillas de huevos se ven también con pollitas.
   - Si solo hay pollitas, la pantalla ofrece «¿Ya están poniendo? Pasar las 480 pollitas a gallinas», que usa el paso que ya existe. Sin `lotes.editar`, dice que lo pida a quien maneja los lotes.
   - «Anote primero cuántas aves entraron» sale solo si el lote no tenía aves.
8. Avisos que no bloquean: más huevos que ponedoras × días desde la última recogida. «Ya van 430 hoy; estos se suman» y «Hoy ya hay 55 kg de bodega» son texto fijo.

**Existencia y retiro**

9. Existencia = buenos o sucios recogidos fuera de retiro + sobrantes − salidas (sin `huevos_apartados`), por finca y clase. Los rotos no entran. Los lotes `de_tercero` van aparte; los de sociedad sí entran.
10. **Disponible** en una fecha es el menor saldo desde ese día en adelante, como `disponibleDesde`. Vender más avisa y muestra el faltante.
11. **Resguardo.** Rige si ese día hay en la finca un lote propio o en sociedad, con ponedoras, en retiro; o si se recogieron huevos en retiro dentro de los `dias_de_resguardo_tras_retiro` anteriores.
12. **Tope durante el resguardo:** el menor de estos tres valores.
    - El disponible de la regla 10.
    - Lo libre recogido, más sobrantes, dentro del plazo (la regla del representante).
    - Lo que había al empezar el resguardo (el menor entre el saldo y lo libre de los días de plazo anteriores), más lo libre y los sobrantes desde entonces, menos lo que salió desde entonces.
    - El tercero es una precisión mía: con los dos primeros, quien nunca anotó salidas podría vender los mismos 99 huevos varias veces. Nunca permite más que la regla aprobada. El `experto-ganadero` la coteja antes de H3.
13. Pasarse en venta, consumo o regalo se rechaza (`huevos_en_retiro`): «Hay 99 huevos libres y 1,325 apartados por retiro. Si faltó anotar huevos de otro día, anótelos aquí», con enlace al registro. Forzar es lo último: `ganaderia.retiros.forzar`, motivo de 10 a 300 y auditoría en `ganaderia.retiros`.
14. **Conteo:** una casilla vacía es «no conté», nunca 0. El faltante pasa siempre. Un sobrante durante el resguardo exige lo mismo que forzar. Si cuadra, no guarda nada. Antes de contar se lee «Hay 1,325 apartados por retiro: no los cuente».
15. Sin ninguna salida ni conteo en la finca, la pantalla muestra lo recogido, no «Quedan…», e invita a contar.
16. **Orden de bloqueo:** primero los lotes y luego `pg_advisory_xact_lock` por empresa y finca. Lo toman salidas, conteos, sus anulaciones, los registros con huevos y sus anulaciones, y las aplicaciones con retiro de huevos.
17. Total de la línea = huevos × precio ÷ huevos por unidad, en centavos y redondeado una vez. Se propone el último precio de esa clase y unidad, solo a quien ve montos.

**Sanidad**

18. En aves, salvo que el lote solo haya tenido `pollo_de_engorde` o `gallo`, los días de retiro de huevos son obligatorios (`retiro_sin_confirmar`). «La etiqueta no pide retiro» escribe 0 en todas las casillas; el 0 nunca se propone solo.
19. El retiro va del día de la aplicación a fecha + días, inclusive. Viaja en pasos y traslados a otro lote con las mismas defensas del de carne.
20. Una aplicación atrasada o anulada **se acepta** aunque el mes esté cerrado, y avisa cuántos huevos cambian. Con retiro de huevos no se elimina: se anula, aunque no haya descargado inventario. La orden a Inventarios solo se manda si hubo descarga.
21. El balance dice «Hubo cambios de sanidad después del cierre» comparando `creado_en` y `anulado_en` con el último cierre que cubre el mes.
22. Mientras haya aplicaciones recientes de aves sin el dato (`dias` nulo, dentro de 60 días), se avisa en la ficha y al vender, consumir o regalar. La salida: anularla o eliminarla y anotarla de nuevo.

**Cierre y textos**

23. Registros, salidas, conteos y sus anulaciones llaman a `cierre.exigirAbierto(fecha)`.
24. El aviso de IVA por consumo y regalos sale una vez, en el balance y solo en régimen general: «puede causar IVA; consulte a su contador». Ninguna pantalla dice «deducible», «exento» ni «sin IVA».
25. Con Ventas y cobros encendido, la venta aclara que no registra cobro ni factura.

**Postura (`dominio/postura.ts`)**
- Base del día: ponedoras al cierre del día anterior; si eran 0, las que entraron ese día.
- Porcentaje = puestos ÷ suma de las bases, del primer al **último día anotado**. Con más de 3 días seguidos sin anotar dice «Incompleto: 10 días sin anotar» y no se compara con otros períodos.
- Gramos por ave (entre **todas** las aves) y kilos por docena salen solo si hay alimento en la mitad de los días. Si no, «Alimento anotado: 45.36 kg».
- El alimento suma `alimento_kg` más los `kilos` de los suministros vigentes del lote.

## 5. Reglas de C

1. `reproduccionPendiente` y su mensaje desaparecen; en su lugar, `pareCamada(especie)`.
2. Servicio: otro a 5 días o menos responde `mismo_celo`. «Es el mismo celo» no guarda nada; «Es otro» repite con `otroCelo: true`. Solo en cerdos.
3. Se acepta un parto sin servicio ni diagnóstico previos.
4. `POST /partos` rechaza cerdas (`especie_con_camada`). La camada tiene su caso de uso y reutiliza la entidad `Parto`, su tope de 25 y el aviso de partos seguidos. Con vivos, el lote es obligatorio.
5. El lote debe ser de cerdos, por cabezas, abierto, de la finca de la cerda y del mismo dueño y porcentaje. La fecha pasa por `exigirFechaDelLote`.
6. Los vivos entran como `nacimiento` de `lechon` con `parto_id`. Muertos y momias quedan solo en el parto. Se publica `animales_dados_de_alta`, que ya admite `loteId` y `partoId`; al anular, `alta_anulada`.
7. **Destete:** un paso `lechon` → `destetado` con `parto_id`, al mismo lote o a otro, con sus retiros.
   - No es anterior al parto y valida los dos lotes.
   - El reintento se reconoce por `destetes_de_camada`.
   - Destetar más de lo parido se acepta y se informa.
   - Manda el saldo del lote; nada se ajusta solo.
8. **Candado:** destetar, anular el destete y anular el parto hacen `for update` del parto, luego bloquean los lotes y releen el estado.
9. **Anular el parto con vivos** exige ver exactamente un `nacimiento` vigente con `crias_vivas` cabezas; si no, `LoteFueraDeLaVista`. Después, lote abierto, cierre y `exigirQueSePuedanAnular`. Se rechaza con destete vigente (`camada_destetada`).
10. Si faltan cabezas, el mensaje nombra las muertes que hay que anular. En una sala compartida decide el saldo del lote, porque no se sabe de quién era cada lechón.
11. Anular el destete anula su paso, con las defensas actuales. Lo que tiene `parto_id` no se anula desde el lote.
12. **Estado:** el destete la deja `vacia` solo si después del parto no hay servicio ni diagnóstico de preñada vigentes. Un parto sin vivos también la deja vacía. Servirla lactando solo avisa. No se ofrece secado.
13. **Cerda en otra finca:** «La cerda está en otra finca: pase los lechones a destetados desde el lote». Esa camada queda sin destete en las cifras.
14. **Pendientes:**

| Pendiente | Cuándo |
|---|---|
| Repite celo | 18 a 24 días del servicio, sin diagnóstico ni parto |
| Por diagnosticar | De 25 (configurable, como hoy) a 40 días |
| Parto próximo | 7 días antes, también sin diagnóstico |
| Por destetar | Desde los días de destete configurados hasta 60 días del parto; incluye cerdas muertas o vendidas |
| Destetada sin servir | 7 a 45 días, sin servicio posterior al parto |

15. Ficha: nacidos vivos, destetados y días de destete a servicio, sin dato si la sirvieron lactando. La mortalidad de lactancia cuenta solo la categoría `lechon`. En cerdas se ocultan días abiertos, natalidad y lactancia. Los indicadores del hato excluyen `porcino`.
16. Al pedir causa por muertes de lechones se propone en un toque «Accidente», con detalle «Aplastado». No llevan tope propio.

## 6. Permisos, configuración y Excel

| Permiso | Permite | Lo recibe quien tiene |
|---|---|---|
| `ganaderia.registros-diarios.ver`, `.crear` | Registro del día; con muertes exige además `muertes.crear` | `muertes.crear` |
| `ganaderia.registros-diarios.anular` | Anular y corregir | `lotes.anular` |
| `ganaderia.huevos.ver` | Existencia y salidas, **sin montos** | `muertes.crear` o `ventas.ver` |
| `ganaderia.huevos.crear` | Casa y quebrados | `muertes.crear` |
| `ganaderia.huevos.vender` | Venta y regalo | `ventas.crear` |
| `ganaderia.huevos.contar` | Conteo | `ventas.crear` |
| `ganaderia.huevos.anular` | Anular salidas y conteos | `ventas.anular` |

- Precio y total viajan solo con `ganaderia.ventas.ver`; el servidor los quita de la respuesta.
- Camadas y destetes usan `reproduccion.ver`, `.crear` y `.anular`. Cambia la descripción de `.anular`: ya no siempre «elimina a sus crías».
- Soporte: todo `soloEmpresa`, en `permisos-de-soporte.ts`.
- Nacen con `enPreparacion`. El reparto va en la `0037` (H6), en `core.rol_permisos` y `core.usuario_permisos`, como en la `0032`.

| Clave (`configuracion-de-huevos.ts`) | Inicial | Niveles |
|---|---|---|
| `ganaderia.unidades.huevos_por_carton` (1 a 360, pública) | 30 | empresa, instalación |
| `ganaderia.huevos.dias_de_resguardo_tras_retiro` (0 a 90, auditada) | 30 | empresa |

- La finalidad `postura` se agrega solo para aves.
- Los 5, 18 a 24, 40, 45 y 60 días quedan en el dominio.
- **Excel:** la captura es Operación y no lleva. En Reportes, con imprimir y exportar: **Postura** y **Balance de huevos** (mensual, con mermas por causa y lo ajeno aparte).

## 7. Rutas

| Ruta (bajo `/ganaderia`) | Permiso |
|---|---|
| `GET` y `POST /lotes/:loteId/registros-diarios` | `registros-diarios.ver` / `.crear` |
| `GET /registros-diarios/resumen?fecha=` (lo de hoy por lote) | `registros-diarios.ver` |
| `POST /registros-diarios/:id/anulacion` | `registros-diarios.anular` |
| `GET /lotes/:loteId/postura` | `registros-diarios.ver` |
| `GET /huevos`, `GET /huevos/:id`, `GET /huevos/existencias?localidadId=&fecha=` | `huevos.ver` |
| `POST /huevos/usos` (casa, quebrados) | `huevos.crear` |
| `POST /huevos/entregas` (venta, regalo) | `huevos.vender` |
| `POST /huevos/conteos` | `huevos.contar` |
| `POST /huevos/:id/anulacion` | `huevos.anular` |
| `POST /camadas`, `POST /camadas/destetes` | `reproduccion.crear` |
| `POST /camadas/destetes/:id/anulacion`, `POST /partos/:partoId/anulacion` (existe) | `reproduccion.anular` |

Errores nuevos: `registro_diario_invalido`, `lote_sin_ponedoras`, `huevos_en_retiro`, `movimiento_de_huevos_invalido`, `mismo_celo`, `especie_con_camada`, `camada_invalida`, `camada_destetada`.

## 8. Pantallas

| Pantalla | Forma | Toques |
|---|---|---|
| **Registro del día** (`/ganaderia/registro-del-dia`) | Lote → buenos (cartones + sueltos), sucios, rotos, muertes, descartes, alimento. «Más»: fecha y observación. La lista dice «Hoy: 430 huevos, 1 muerte» o «Sin anotar hoy»; al guardar ofrece el siguiente | Un galpón: 2. Varios: 3 |
| **Huevos** (`/ganaderia/huevos`) | «Quedan 57 cartones y 21 sueltos», sucios y apartados del período. Botones según permiso: Vender, Casa, Regalar, Quebrados, Conté | Venta: 3 |
| **Ficha del lote** | «Postura» y «Registros». Lo que viene de un parto muestra un enlace a la cerda, no «Anular» (`aDto` devuelve `partoId`) | — |
| **Parto de cerda** | Fecha, nacidos vivos, lote (propuesto si hay uno). «Más»: muertos, momias, peso | Desde Pendientes: 3 |
| **Destete** | Cabezas y destino; propone «quedan en el mismo lote» si solo hay uno. Conserva fecha y destino para la siguiente | 4 |

- **Venta:** «Se vende por cartón, docena, unidad o caja»; recuerda la última unidad.
- Con menos de 60 ponedoras, el cursor empieza en «Sueltos», que acepta más de 30.
- **«Crear lote»** (con `lotes.crear`) abre el formulario de siempre y vuelve con el lote elegido, sin perder lo escrito.
- **Quien no tiene estas especies no nota nada.** Con solo ovejas o cabras siguen el menú, la ruta y la pantalla «Muertes del día», sin alimento. Con Aves o Cerdos se ve «Registro del día» y `/ganaderia/muertes` redirige; ahí, en un lote de ovejas o cabras, el alimento va en «Más». «Huevos» sale solo con Aves (rasgo `huevos` y `conEspeciesQue`).
- **Módulos apagados:** sin Inventarios no aparecen el enlace a Suministros ni el texto de bodega; sin Ventas y cobros no sale su aclaración. Planilla no se usa.
- **Ayudas en cerdos.** Alta: «Escriba el arete, la muesca o el nombre con que la conoce. Si ya parió, elija Cerda». Lote por cabezas: «Para llevar sus partos, regístrela como animal». Se explica también qué hacer con la cerda que ya cría al empezar.

## 9. Entregas, un commit cada una

Cada una con pruebas de dominio, `revisar:rapido` y `probar:cola` de lo tocado.

| Paso | Qué | Archivos principales | Pruebas clave |
|---|---|---|---|
| **H1** servidor **y su casilla** | Retiro de huevos (`0034`); se une junto | `dominio/{retiro,aplicacion-sanitaria,pasos-y-retiros,movimiento-de-lote}.ts`, `casos-uso/sanidad/*`, `casos-uso/movimientos-de-lote/{retiro-del-paso,pares-cubiertos,pasar-cabezas}.ts`, `casos-uso/traslados/movimientos-del-traslado.ts`, `lotes-en-retiro.drizzle.ts`; cliente: `CamposDeRetiro.vue`, `retiro-de-etiqueta.ts` y ventana del lote | El cuerpo que manda el cliente anterior sigue sirviendo en engorde, cerdos y ovejas; exigido con pollitas; 0 distinto de nulo; viaja en paso y traslado; se anula y no se elimina |
| **H2** servidor | Registro del día y postura (`0035`), finalidad `postura` | `registros-diarios.tablas.ts`, `dominio/{registro-diario,postura}.ts`, `casos-uso/registros-diarios/*`, `historia-del-lote.ts`, traslados, `permisos-de-huevos.ts` | 3,493; 3,142; 89.95 %; traspatio 76.67 %; reintento igual y distinto; corregir no cambia el saldo de cabezas; pide causa y no queda nada; anular antes de un traslado; aislamiento por finca |
| **H3** servidor | Existencia, salidas y conteo (`0036`) | `movimientos-de-huevos.tablas.ts`, `dominio/{existencia-de-huevos,resguardo-de-huevos,movimiento-de-huevos}.ts`, `casos-uso/huevos/*`, `http/huevos.*` | Quedan 18 y 12; Q1,929.00 y Q33.84; 10 cartones rechazados el día 6 con 99 libres (consumo y quebrados fijados en el **día 7**); contar 300 apartados sin permiso; venta atrasada; quien nunca anotó salidas no vende dos veces lo mismo; lote ajeno o de pollitas en retiro no bloquea; dos salidas a la vez; conteo contra venta; montos ocultos |
| **H4** cliente | Registro del día y ficha del lote | `paginas/RegistroDelDia.vue`, `composables/cabezas/usar-registro-del-dia.ts`, `componentes/cabezas/CamposDeHuevos.vue`, `servicios/registros-diarios.api.ts` | Vacío contra 0; cartones a unidades; pollitas; menú con solo ovejas |
| **H5** cliente | Pantalla Huevos | `huevos.ts`, `paginas/HuevosDeLaFinca.vue`, `composables/huevos/*`, `servicios/huevos.api.ts` | Unidades de venta; forzado; vista del galponero; módulos apagados |
| **H6** ambos | Reportes, reparto (`0037`) y publicación | `http/reportes.definiciones.ts`, `casos-uso/reportes/{postura,balance-de-huevos}.ts` | Reparto en roles y permisos directos; IVA una vez; aviso de cambio tras el cierre |
| **C1** servidor | Servicio, diagnóstico y camada (`0038`) | `dominio/{especies,camada,hembra-que-se-reproduce}.ts`, `casos-uso/reproduccion/{registrar-camada,anular-camada,anular-parto,registrar-servicio}.ts`, `anular-movimiento.ts` | Dos dosis = un servicio; parto a los 113 días; lote de otro dueño; fecha antes de un traslado; anular con un usuario de una sola finca |
| **C2** servidor | Destete (`0039`), estado, pendientes y cifras | `destetes-de-camada.tablas.ts`, `anotar-paso.ts` (extraído de `PasarCabezas`, recibe `parto_id`), `dominio/{estado-reproductivo,cifras-de-la-cerda}.ts` | 16.67 % y 0.226 kg; sala 20 − 2: 9 y 9 pasa, 9 y 10 no; destete en cero contra anulación del parto a la vez; parto, servicio al día 30 y destete al 45 = servida; cerda vendida o en otra finca |
| **C3** cliente | Parto, destete, pendientes, manga y publicación | `componentes/reproduccion/{VentanaDeCamada,VentanaDeDesteteDeCamada}.vue`, `composables/reproduccion/*`, `composables/especies.ts` | La cerda no ve «Secar»; «Crear lote» no pierde lo escrito; textos de bovinos intactos |

- **H se publica junta** en H6; hasta entonces siguen los avisos «todavía sin huevos» (`configuracion.ts`, `etiquetas-de-configuracion.ts`, `composables/especies.ts`). H1 solo cambia la ventana de aplicación de aves.
- **C1 a C3 se unen y publican juntas,** con H ya publicada. `ganaderia-cerdos-y-aves.api.prueba.ts` se actualiza en C1.
- Al cerrar H y C: recorrido en celular (`pruebas-qa`) y vista del `experto-ganadero`, con 20 gallinas y con una granja de varios galpones.
- **Turno:** lo que está en marcha, precio escrito al vender (M3), H, lo que falte de Bono 14 y C. H puede ir a la par de M3 y Bono 14 si hay capacidad.

**Consultas**
- `experto-ganadero`: el tope de la regla 12, incluida mi precisión (antes de H3), y los 60 días de «por destetar» (antes de C2).
- `contador-guatemala`: huevos botados, V-E4 y V-E10 (antes de GA-2).

No quedan preguntas de producto abiertas. H1 y H2 pueden empezar.

## 10. Cómo quedó cada hallazgo alto o medio

**Revisión técnica**

| Gravedad | Hallazgo | Resuelto |
|---|---|---|
| Alta | H1 rompía la ventana de aplicación | H1 se une con su casilla y una prueba del cuerpo anterior |
| Alta | El conteo saltaba el retiro | El sobrante en resguardo exige `retiros.forzar`, motivo y auditoría (regla 14) |
| Alta | Anular el parto dejaba lechones vivos | Exige ver el nacimiento completo; si no, `LoteFueraDeLaVista` (C-9) |
| Alta | «Corregir» duplicaba muertes y alimento | Copia solo lo propio, en una transacción; la bodega salió del registro (regla 4) |
| Alta | Destete y anulación del parto a la vez | Candado del parto primero, luego lotes, y se relee (C-8) |
| Media | La venta atrasada consumía lo ya vendido | Disponible = menor saldo desde esa fecha (regla 10) |
| Media | Cierre no previsto | Todo exige período abierto, salvo la sanidad, que se acepta y el balance lo avisa (reglas 20, 21 y 23) |
| Media | Faltaba migrar permisos y auditoría | Reparto en la `0037`; recursos permanentes en la `0035` y la `0036` |
| Media | Claves del destete masivo | Una cerda por captura; el reintento se reconoce por `destetes_de_camada` |
| Media | Reintento del registro incompleto | Se compara toda la captura con el lote bloqueado; sin bodega (regla 3) |
| Media | Anular un registro anterior a un traslado | `AnteriorAUnTraslado` y aviso del negativo (regla 5) |
| Media | Cerda y lechones en fincas distintas | Mensaje claro, paso desde el lote y sale de Pendientes a los 60 días (C-13) |
| Media | Fechas de la camada | `exigirFechaDelLote` en el parto; destete no anterior al parto y con los dos lotes validados (C-5 y C-7) |
| Media | Aplicaciones viejas sin el dato | Aviso también al vender, consumir o regalar; los días guardados distinguen 0 de «no se preguntó» (regla 22) |
| Media | Candado solo entre salidas | Un solo orden, lotes y luego finca, en todo lo que toca huevos (regla 16) |

**Revisión ganadera**

| Gravedad | Hallazgo | Resuelto |
|---|---|---|
| Alta | «Corregir» duplicaba | Regla 4 |
| Alta | El conteo saltaba el bloqueo | Regla 14; vacío no es 0 |
| Alta | El destete borraba un servicio en lactancia | Queda vacía solo sin servicio ni preñez posteriores al parto (C-12) |
| Media | Plazo de 30 días sin salida | Configurable y auditado; el mensaje ofrece anotar lo que faltó (reglas 11 y 13) |
| Media | Lotes ajenos bloqueaban | Solo propios o en sociedad, con ponedoras (regla 11) |
| Media | Venta solo por cartón | Cartón, docena, unidad o caja, con último precio (regla 17) |
| Media | Aviso «más huevos que ponedoras» repetido | Se compara por días desde la última recogida (regla 8) |
| Media | Postura baja por días sin anotar | Corta en el último día anotado; «Incompleto» con más de 3 días |
| Media | Gramos por ave engañosos | Entre todas las aves y solo con alimento en la mitad de los días |
| Media | Pollitas que empiezan a poner | Se ofrece pasarlas a gallinas ahí mismo (regla 7) |
| Media | Quien solo tiene ovejas o cabras notaba cambios | Sigue «Muertes del día», igual que hoy |
| Media | No se sabía qué galpón faltaba | Resumen de hoy por lote y «siguiente sin anotar» |
| Media | Dos números por cada vacuna | Botón «La etiqueta no pide retiro» (regla 18) |
| Media | El destete no creaba lote | Botón «Crear lote» que vuelve sin perder lo escrito |
| Media | Cerdas ya criando al empezar | Se abre el lote con la fecha del parto; la pantalla lo explica |
| Media | Corregir un parto mal contado | El rechazo nombra las muertes por anular; «Corregir nacidos vivos» es lo primero después de C |
| Media | Tope de mortalidad en maternidad | Sin tope propio; «Accidente: aplastado» en un toque (C-16) |
| Media | «Por diagnosticar» sin fin | 25 a 40 días; destetada, 7 a 45; por destetar incluye cerdas muertas o vendidas (C-14) |

Las críticas bajas quedaron como textos, pruebas o recortes, según la decisión del representante.

## 11. Para documentar

En `docs/modulos/diseno-ganaderia.md` va el texto del §8 de la decisión del representante, más estas tres precisiones mías, que él no vio:
1. Los días de retiro se guardan junto a la fecha.
2. Las aplicaciones con retiro de huevos se anulan y no se eliminan.
3. El tope durante el resguardo descuenta lo que ya salió desde que empezó.

## Dictamen del ganadero

# Dictamen: huevos (H) y camadas de cerda (C)

**Veredicto: correcto con ajustes.** El libro `movimientos_de_lote` sirve para las dos entregas y no hace falta otro libro de cabezas. De §22.6 hay que cambiar cinco cosas: el balance diario de huevos, el registro único por día, la revisión de faltantes por camada, los indicadores de vaca en cerdas y el alimento. Leí el diseño y el código; no corrí pruebas.
Marcas: **[N]** norma, **[P]** práctica, **[O]** mi opinión. Las cifras sin fuente son [P] u [O].

## 1. Qué corregir de §22
| # | Lo escrito | Problema en la finca | Regla |
|---|---|---|---|
| 1 | `producciones_de_huevo`: los destinos suman lo del día | El huevo se junta y se vende una o dos veces por semana. La leche sale el mismo día; el huevo no | Existencia de huevos **por finca**: entra lo recogido y sale por venta, consumo, regalo, quebrado o descarte. Saldo calculado, sin copia |
| 2 | Único `(lote, fecha)` | En granja se recoge 2 a 4 veces al día, a veces dos personas | Varias capturas por día, cada una con su `clave_de_captura`; el día es la suma. Se anula, no se pisa |
| 3 | El registro diario guarda muertes y descartes | Sería un segundo saldo de cabezas | Van **solo** al libro, con el caso de uso y el tope que ya existen, en la misma transacción |
| 4 | Huevos solo si la finalidad es `postura` | Esa finalidad **no existe** en `finalidades-de-lote.ts`, y el de 20 gallinas no la buscaría | Agregar `postura`, pero mostrar huevos si el lote de aves tiene `polla`, `gallina` u `otra_ave` |
| 5 | Al destetar, lo que falta de la camada debe ser mortalidad | En la sala hay varias camadas y se pasan lechones de una cerda a otra | Solo manda el **saldo del lote**. La diferencia por camada se informa y no bloquea |
| 6 | Alimento en kg en el registro y también en `suministros` | Doble digitación | Una sola casilla. Con Inventarios encendido y bodega elegida crea el suministro de siempre; apagado, guarda solo el peso |

## 2. (H) Qué anota el galponero
| Dato | Obligatorio | Nota |
|---|---|---|
| Lote y fecha | Sí | Propone hoy y el último lote usado |
| Huevos buenos, sucios, rotos | No | En cartones + sueltos, o en unidades. **Vacío es «no anoté»; 0 es «no pusieron»** |
| Muertes y descartes | No | Misma regla de «Muertes del día» |
| Alimento | No | Quintales, libras o kg. En traspatio se anota el saco cuando se abre, no cada día |
| Observación | No | |

- Basta un dato para guardar. Una sola pantalla: es «Muertes del día» con más casillas, no otro menú que repita lo mismo.
- **Sucios:** la etiqueta debe decir «Sucios o de segunda» (manchado, cascado que aún se vende, deforme). **Rotos** es pérdida: cuenta como puesto, pero nunca entra a existencia.
- **Unidades [P]:** cartón 30, medio cartón 15, docena 12, caja 12 cartones = 360. Quintal 100 lb = 45.36 kg. Se guardan huevos enteros y kg. El cartón de 30 es configurable; la caja se calcula.
- **Topes:** si los huevos del día pasan de las gallinas presentes, **avisar y dejar guardar** (pudo recoger lo de ayer). No poner otro límite que el técnico.

**Venta de huevos**
- Se vende por cartón y a veces por caja, a tienda, intermediario o vecino. El precio cambia cada semana y el sucio va más barato.
- Pide fecha, finca, cantidad y precio por cartón. El comprador es opcional («Varios»). Admite renglones con precio distinto y un detalle libre («grandes»).
- No es factura. Con Ventas encendido se liga al documento, como la venta de ganado; apagado, no se menciona.
- Si vende más de lo anotado: **avisar, no bloquear** (casi siempre faltó anotar un día) y mostrar el faltante en el balance. Excepción: el retiro, abajo.
- «Conté los huevos» deja la diferencia como sobrante o faltante con detalle. Sirve también para la existencia inicial.
- La gallina vieja se vende por la Venta de lote que ya existe.

## 3. Retiro de huevos
1. Al aplicar un producto a un lote de aves que no sea solo de `pollo_de_engorde` o `gallo`, preguntar «Días de retiro de huevos según la etiqueta (0 si no tiene)», además de los de carne. Incluye pollitas y pollas: el retiro puede alcanzar el inicio de la postura.
2. Mismo conteo que hoy: del día de la aplicación hasta fecha + días, **inclusive**. Los días guardados mandan sobre el catálogo.
3. Los huevos buenos y sucios de esos días **cuentan para la postura**, pero van solos a «descartados por retiro». Los recogidos antes siguen vendibles.
4. El retiro **viaja con las gallinas** que pasan a otro lote, igual que el de carne. Hoy la entrada solo guarda `retiro_de_carne_hasta`: falta la fecha de huevos.
5. Si la finca tiene un lote en retiro y la venta pasa de lo disponible, **se rechaza**; se fuerza con permiso y motivo, como la carne.
6. Aplicación con fecha atrasada: los huevos de esos días pasan a retiro. Si ya se vendieron, avisar cuántos, sin bloquear la aplicación.
7. Producto **no autorizado en ponedoras**: la ayuda dice «Si la etiqueta lo prohíbe en ponedoras, consulte a su veterinario y escriba los días que él indique». Sin lista de productos en el código.

## 4. Indicadores de postura que sí se usan
| Indicador | Cálculo |
|---|---|
| % de postura del día y del período | Huevos puestos (buenos + sucios + rotos) ÷ gallinas presentes al empezar el día. Excluye gallos, pollitas y engorde |
| Huevos por gallina alojada | Puestos acumulados ÷ gallinas y pollas que entraron al lote |
| % de sucios y de rotos | Sobre los puestos |
| Alimento | g por ave por día y kg por docena, solo si hay alimento anotado en el período |
| Mortalidad acumulada | La que ya calcula la ficha |
| Existencia, vendido y precio medio por cartón | Por finca |

El período divide entre **todos** sus días-gallina y dice «2 días sin anotar». Si solo divide entre los días anotados, quien recoge cada dos días saldría con más de 100 %.
Referencia (Hy-Line Brown): pico 94.8–96.6 %; 1.45–1.49 kg de alimento por docena. No hay que programar la curva; la gallina criolla pone mucho menos.

## 5. (C) Qué anota el encargado de maternidad
| Momento | Mínimo | Opcional |
|---|---|---|
| Servicio | Cerda, fecha | Verraco o semen, tipo |
| Diagnóstico | — | A los 25 días; en traspatio basta con que no repita celo. **No se exige para parir** |
| Parto | Cerda, fecha, nacidos vivos, lote | Muertos, momias, peso de la camada, asistido |
| Muerte de lechón | «Muertes del día» del lote | Detalle («aplastado») |
| Destete | Cerda(s), fecha, cabezas, lote de destino | Peso total |

**Reglas**
1. **Dos o tres dosis o montas del mismo celo son un solo servicio.** Si hay otro a 5 días o menos, preguntar «¿Es el mismo celo?»; si dice que sí, no se crea otro. Si no, daña los servicios por preñez.
2. **Parto:** los vivos entran al libro como `nacimiento`, categoría `lechon`, con `parto_id` (ya existe). Muertos y momias quedan solo en el parto. El que nace vivo y muere el mismo día es nacido vivo y muerte.
3. **Lote:** por cabezas, de cerdos, abierto, de la misma finca y dueño. Puede ser uno por camada o uno por sala. Si no hay, **crearlo en la misma ventana** con nombre propuesto. No obligar a salir a otra pantalla.
4. **«Los lechones ya están anotados en el lote»:** opción para no sumar dos veces. Es necesaria, porque hoy el sistema manda anotarlos a mano.
5. **Destete:** un paso `lechon` → `destetado` al mismo lote o a otro, con lo que ya hace «Pasar cabezas» (el retiro de carne viaja). Se guarda cuántos destetó **cada cerda**. Una camada se desteta una sola vez.
6. Si una cerda desteta más de lo que parió, se acepta: recibió lechones ajenos. Solo se rechaza si el lote no los tiene.
7. **Cerda destetada = vacía**, lista para servir. En cerdas se oculta el secado. Servir a una lactante solo avisa.
8. **Anular** el parto anula su entrada; se rechaza si esos lechones ya salieron. La entrada de un parto se anula en el parto, no en el lote.
9. Máximo 25 por parto: correcto. Destete a 21 días: valor inicial. En traspatio son 28 a 45, así que solo se propone la fecha.

**Pendientes para cerdas:** repite celo (18 a 24 días), por diagnosticar, parto próximo (7 días), por destetar, destetada sin servir (más de 7 días).

**Indicadores que sí se usan:** nacidos vivos por camada, destetados por camada, mortalidad en lactancia (**por lote**, no por cerda), días de destete a servicio, partos por cerda al año (365 ÷ intervalo entre partos), destetados por cerda al año y % de servicios que paren (solo servicios con más de 120 días). Ocultar en cerdas días abiertos, natalidad y duración de lactancia lechera.

## 6. Ejemplo de postura (prueba)
Lote de 500 gallinas, entrada inicial el 1 de junio de 2026. El 4 se aplica un producto con **2 días** de retiro de huevos: en retiro el 4, 5 y 6.
| Junio | Al empezar | Muertes | Buenos | Sucios | Rotos | Puestos | % |
|---|---|---|---|---|---|---|---|
| 1 | 500 | 0 | 430 | 12 | 8 | 450 | 90.00 |
| 2 | 500 | 1 | 435 | 10 | 5 | 450 | 90.00 |
| 3 | 499 | 0 | 434 | 9 | 6 | 449 | 89.98 |
| 4 (retiro) | 499 | 0 | 433 | 10 | 6 | 449 | 89.98 |
| 5 (retiro) | 499 | 1 | 430 | 11 | 7 | 448 | 89.78 |
| 6 (retiro) | 498 | 0 | 431 | 10 | 7 | 448 | 89.96 |
| 7 | 498 | 0 | 432 | 11 | 5 | 448 | 89.96 |
| **Suma** | **3,493** | **2** | **3,025** | **73** | **44** | **3,142** | **89.95** |

- **Retiro:** 1,294 buenos + 31 sucios = 1,325 descartados. Quedan vendibles 1,731 buenos y 42 sucios.
- **Salidas de buenos:** venta del día 3, 40 cartones a Q34 = Q1,360 (1,200); venta del día 7, 16 cartones a Q34 = Q544 (480); consumo 30; quebrados en bodega 3. Quedan **18**.
- **Salidas de sucios:** día 7, 1 cartón a Q25 (30). Quedan **12**.
- **Vendido:** 57 cartones, **Q1,929.00**, precio medio Q33.84.
- **Alimento:** 385 kg → 110.2 g por ave por día y 1.47 kg por docena. Huevos por gallina alojada: 6.28. Rotos 1.40 %, sucios 2.32 %. Mortalidad 0.40 %. Saldo: 498.
- **Rechazo:** vender 10 cartones buenos el día 6 (hay 99 huevos libres y el lote está en retiro).
- **Traspatio:** 20 gallinas; lunes 15 huevos, martes nada anotado, miércoles 31. El miércoles avisa y guarda; el período da 46 ÷ 60 = 76.67 %, «1 día sin anotar».

## 7. Ejemplo de camada (prueba)
| Fecha (2026) | Hecho | Saldo del lote |
|---|---|---|
| 1 feb (y otra dosis el 2) | Cerda C-12 servida: **un** servicio. Parto probable 26 may | — |
| 25 may | Parto a los 113 días: 12 vivos, 1 muerto, 1 momia; 17.4 kg (1.45 c/u) | 12 |
| 26 may | Muere 1 aplastado | 11 |
| 2 jun | Muere 1 | 10 |
| 15 jun | Destete a los 21 días: 10, 62 kg (6.20 c/u), a otro lote como `destetado` | 0; destino 10 |
| 20 jun | Servicio, a 5 días del destete. Parto probable 12 oct | — |
| 12 oct | Nuevo parto: intervalo 140 días (21 + 5 + 114) | — |

- **Totales:** 14 nacidos, 12 vivos. Mortalidad en lactancia 2 ÷ 12 = **16.67 %**. Ganancia (6.20 − 1.45) ÷ 21 = 0.226 kg por día.
- **Al año:** 365 ÷ 140 = **2.61** partos; 26.07 destetados, si repite 10 por camada.
- **Movimiento del hato, del 25 de mayo al 15 de junio:** nacimientos 12, muertes 2, reclasificación 0, final 10.
- **Sala con lechones pasados:** C-12 pare 12 y C-15 pare 8 en un mismo lote (20). Mueren 2 y destetan 9 y 9: se acepta. Destetar 9 y 10 se rechaza: solo hay 18.

## 8. No vale la pena programar (y su salida)
| Caso | Salida |
|---|---|
| Clasificar por tamaño y pasar a bodega (GP-20 = a) | Detalle libre en la venta |
| Peso del huevo, luz, agua, temperatura, curva de la línea | Observación |
| Incubación, huevo fértil, muda forzada | No se lleva; observación |
| Gallinaza | Se vende en Ventas, si está encendido |
| Pasar huevos entre fincas | «Conté los huevos» en las dos |
| Registro de lechones pasados entre cerdas, nodrizas, lechón marcado uno por uno | Nada: el lote cuadra |
| Destete en dos partes | Pasar cabezas y destetar la camada al final |
| Bandas, inducción, condición corporal, genealogía | Observación de la cerda |

## 9. Norma y lo que no pude confirmar
- **[N] Huevo para consumo:** el Acuerdo Ministerial 263-2019 del MAGA exige licencia sanitaria de funcionamiento a quien produce, clasifica, empaca, almacena o transporta. Leí solo sus primeros artículos; **no** los de etiquetado, vida útil, registros ni prohibiciones. No hay que pedir campos por esto.
- **[N] Granjas avícolas:** los Acuerdos 615-2004 y 131-2005 regulan el registro ante PROSA, con libros. No leí el texto ni sé cuál rige ni desde cuántas aves. No prometer que el sistema sustituye el libro oficial.
- **[N] Etiqueta:** los medicamentos se rigen por el RTCA 65.05.51:18. No pude abrir el texto; que la etiqueta lleva el retiro lo tomo de una presentación de la OMSA. Los días salen siempre de la etiqueta.
- **[N] Cerdos:** el SINART prevé un dispositivo oficial. Sigue opcional, como ya se decidió.
- No hallé norma que fije indicadores, topes ni cartón de 30: es práctica.

**Para `contador-guatemala` (no frena):** IVA e ISR de la venta de huevos y del consumo propio, si la venta al menudeo tiene exención, y soporte de los descartados por retiro. Mientras tanto la pantalla no afirma nada fiscal.

## 10. Preguntas para `representante-del-usuario`
| Pregunta | Recomiendo |
|---|---|
| ¿Existencia de huevos por finca en vez de destinos por día? | Sí. Se aparta de la forma de la leche (GP-20), no de su alcance |
| ¿Vender más huevos de los anotados avisa o bloquea? | Avisa; bloquea solo si hay un lote en retiro |
| ¿Una sola pantalla con «Muertes del día»? | Sí, llamada «Registro del día»; los huevos solo salen en aves |
| ¿Destete por cerda sin cuadrar contra su camada? | Sí; cuadra el lote |

**Al publicar:** quitar los avisos de «todavía sin huevos» y «todavía sin reproducción» y el mensaje que manda anotar lechones a mano. Quien no marque Aves o Cerdos no ve ningún cambio.

**Fuentes:** [Acuerdo 263-2019, parcial](https://gt.vlex.com/vid/acuerdo-ministerial-no-263-814512737). Vistas solo en resumen de búsqueda: [Acuerdo 615-2004](https://leap.unep.org/en/countries/gt/national-legislation/acuerdo-no-61504-requisitos-para-el-registro-y-funcionamento-de), [RTCA 65.05.51:18](https://maga.gob.gt/sitios/visar/wp-content/uploads/2024/11/RTCA6518.pdf), [OMSA, rotulado](https://rr-americas.woah.org/app/uploads/2024/12/4-Rotulados-de-productos-veterinarios-1.pptx.pdf), Hy-Line Brown ([español](https://www.hyline.com/filesimages/Hy-Line-Products/Hy-Line-Product-PDFs/Brown/BRN%20STD%20SPN.pdf), [portugués](https://www.hyline.com/filesimages/Hy-Line-Products/Hy-Line-Product-PDFs/Brown/BRN%20STD%20POR.pdf)). El SINART viene del dictamen anterior. Los precios de los ejemplos son supuestos. Código: `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/ganaderia`.

## Dictamen del contador

# Dictamen del contador: huevos (H) y camadas (C)

**Veredicto: correcto con ajustes.** El cambio grande es que los huevos se llevan como saldo por finca, no como reparto diario que debe cuadrar (§22.6.3). Todo lo fiscal se avisa; nada bloquea ni se calcula en Ganadería.
Marcas: **[L]** ley, **[P]** práctica, **[O]** opinión. Leí las leyes en transcripciones de terceros, no en el texto oficial.

## 1. IVA
| Venta | Trato | Base |
|---|---|---|
| Huevos, en cualquier canal | **Gravada, 12 % en régimen general.** El art. 7 no menciona huevos. El num. 11 exime el menudeo de carnes, pescado, mariscos, frutas y verduras frescas, cereales, legumbres y granos básicos, a consumidor final, en mercado cantonal o municipal y hasta Q100 por venta | [L] Ley del IVA art. 7 num. 11 [1]. Extenderla al huevo sería analogía [O] |
| Cerdos y aves en pie, lechones | **Gravada.** Un animal vivo no es «carne al menudeo» | [O] sobre el mismo num. 11 |
| Num. 16 (productos primarios y pecuarios no industrializados) | No alcanza: dice «específicamente, el camarón, sal, banano, plátano y melón» | [L] art. 7 num. 16 [1] |
| Pequeño contribuyente | 5 % sobre ingresos brutos, también por huevos y cerdos | [L] arts. 45 y 47 (dictamen de Ventas) |
| Régimen pecuario | 1.5 % de las ventas brutas. Según prensa, excluye a personas **jurídicas** de cerdos, aves o pesca industrial ligadas a grandes compañías; no nombra huevos | Decreto 31-2024 [2][3] |

- Hay páginas comerciales que dan los huevos por exentos. No coinciden con la transcripción del art. 7: **no usarlas**.
- El sistema no fija el trato: Ventas propone «bien, gravada» y el contador puede cambiarlo.

## 2. Consumo, regalos y mermas
| Hecho | Trato | Qué hace el sistema |
|---|---|---|
| Huevos o cerdo para la casa, socios o empleados | Retiro gravado, incluso de producción propia (art. 3 num. 6). Base: el costo (art. 13) [4][5]. El pequeño contribuyente también factura, según una firma [6] | Destino «Consumo de la casa», separado |
| Regalados | Donación, art. 3 num. 9; misma base | Destino «Regalados», separado |
| Rotos y botados por retiro | Lo perecedero está exceptuado del faltante (art. 3 num. 7). **El soporte (acta) no está cotejado** | Merma con causa: rotos o retiro |
| Sucios | **No son merma:** se venden, quizá más baratos | Suman al saldo vendible |
| Faltan huevos al contar | No es «rotos» | Otra causa: «faltante» |
| Nacidos muertos y momias | Nunca entraron al hato: ni baja ni pérdida [O] | Solo en el parto, no en el libro |
| Lechón nacido vivo que muere | Muerte del lote, con el tope que ya existe | Libro `movimientos_de_lote` |

**V-E10 (mortalidad normal).** Contable: va al costo del lote; solo lo anormal es pérdida aparte [P]. ISR: el art. 21 num. 17 pide pérdidas «debidamente comprobadas» [7]. IVA: el num. 7 no exceptúa la merma normal. Por eso la pantalla **no debe decir** «deducible» ni «sin IVA». El respaldo es el registro diario más un resumen mensual imprimible.

**No repita el aviso de IVA en cada captura.** En leche sale en cada ordeño con consumo de la casa; en huevos cansaría a diario. Va una vez en el resumen del mes [O].

## 3. Costo e inventario
| Cosa | NIIF para pymes | Fiscal |
|---|---|---|
| Gallina ponedora, cerda, verraco | Activo biológico **productor** | Decreto 10-2012, art. 41: costo de producción, PEPS, promedio o precio histórico; en lo pecuario, también costo estimativo o precio fijo. Cambiarlo pide permiso de la SAT [8] |
| Lechón, destetado, engorde, pollo | Activo biológico **consumible** | Igual |
| Huevo | Producto agrícola desde que se **recoge**. Se mide a valor razonable menos costos de venta, y ese es su costo inicial de inventario (regla de la NIC 41 párr. 13 [9]; la Sección 34 sigue la misma línea) | Igual; puede diferir de lo contable |

- La Sección 34 pide valor razonable si se obtiene sin costo o esfuerzo desproporcionado; si no, costo [10]. En una finca chica lo normal será el costo [O].
- **Ganadería no pide ni guarda costos ahora:** los calcula GA-2. Un lechón no nace con «valor 0» ni con un precio inventado; queda sin valorar.
- Quien no lleva contabilidad completa no ve nada de esto.

## 4. Qué corregir de §22
| # | Lo escrito | Problema | Corrección |
|---|---|---|---|
| 1 | Los destinos del día suman la producción del día | Se recoge a diario y se vende cada semana: obligaría a inventar destinos | **Saldo por finca** = recogidos − salidas. Producción y salida son hechos separados, cada uno con su fecha |
| 2 | Lo vendido y la entrega, en dos tablas | Se digita dos veces y no cuadran | La entrega **es** la salida por venta |
| 3 | Alimento en el registro diario y en suministros | Costo doble | Con Inventarios, el registro diario **crea el suministro** que ya existe. Sin Inventarios, solo kilos, informativos |
| 4 | Huevos sin dueño | Un lote ajeno o en sociedad no es todo producción propia | El huevo hereda la propiedad del lote. El lote de lechones debe tener el dueño y porcentaje de la cerda |
| 5 | Muertes en el registro diario | Ya están en el libro | La pantalla las muestra junto a los huevos, pero escribe en el libro |
| 6 | El destete pide cuadrar | Correcto | La diferencia va a muerte con su tope o a faltante; nunca ajuste silencioso |

Si se vende más de lo recogido: **avisar, no bloquear**, y listarlo. Suele ser producción sin anotar, pero también es la señal que busca un auditor [O].

## 5. Qué dato guarda Ganadería
| Hecho | Obligatorio | Opcional | Lo usa |
|---|---|---|---|
| Recolección | Lote, fecha, buenos | Sucios, rotos | Producción, indicadores, costo |
| Salida de huevos | Finca, fecha, **huevos (unidad entera)**, destino | Comprador, precio por cartón, total, referencia, documento de venta | Ventas, IVA, cuadre |
| Alimento | Lote, fecha, kilos | Artículo y bodega (con Inventarios) | Costo, conversión |
| Parto | Cerda, fecha, nacidos vivos, lote de destino | Muertos, momias, peso de la camada | Movimiento del hato, costo |
| Destete | Camada, fecha, cabezas | Peso, lote de destino | Etapa y costo |

- Guarde también los **huevos por cartón usados en esa venta**: si la empresa cambia de 30 a otra medida, la historia no debe cambiar.
- Todo se anula con motivo y respeta el cierre. Los eventos llevan finca, lote, especie, categoría, cantidad, propiedad y destino. `nacimiento` lleva siempre `parto_id` si viene de una camada.
- **Ventas:** una factura puede cubrir varias entregas y se liga después, como en venta de ganado. Reporte «Huevos entregados sin documento», solo con Ventas o Libro de ventas encendido. El precio no crea ingreso: el ingreso nace en Ventas, para no contarlo dos veces.
- **Inventarios:** con GP-20 = a, el huevo no entra a bodega. En Ventas se vende como producto **sin existencias**; si fuera artículo con existencias, la venta pediría saldo que no hay. Cuando se haga GP-20 = b, «a bodega» será un destino más, con `inventarios.registrar_entrada_de_produccion`, y esos huevos ya no se venden desde Ganadería.
- **Retiro:** los huevos en retiro solo admiten «botados». Ni venta, ni casa, ni regalo.

## 6. No pude cotejar
- El texto oficial del Decreto 27-92 y del 10-2012, y las reformas posteriores a las copias leídas.
- El Reglamento del IVA sobre qué es perecedero y qué acta pide (el repositorio cita el art. 5, o el 4).
- El Decreto 31-2024 y su reglamento: artículo exacto de la exclusión de cerdos y aves, y si los huevos entran. La tasa de 1.5 % la dan tres fuentes; un resumen de Lexology dice 5 %.
- La NIIF para pymes, Sección 34: solo un resumen del módulo del IASB. La NIC 41 no nombra huevos; aplicarla es criterio mío.
- Si la SAT admite la mortalidad normal sin acta. Conviene consulta escrita antes de GA-2.

## 7. Preguntas para el representante
| # | Pregunta | Recomiendo |
|---|---|---|
| 1 | ¿Huevos por saldo de finca en vez de cuadre diario? | Sí |
| 2 | ¿Precio del cartón en la entrega, opcional y sin crear ingreso? | Sí |
| 3 | ¿Vender más de lo recogido avisa o bloquea? | Avisa |
| 4 | ¿Aviso de IVA por consumo solo en el resumen mensual? | Sí |
| 5 | ¿Avisarlo también al pequeño contribuyente? Hoy solo sale en régimen general | Sí, cuando se coteje [6] |

**Ninguna frena H ni C.** Sí frenan GA-2: V-E10, el acta de perecederos y el método de valuación.

**Fuentes:** [1] [Ley del IVA art. 7](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-7-de-las-exenciones-generales/) · [2] [Prensa Libre, Decreto 31-2024](https://www.prensalibre.com/economia/decreto-31-2024-lo-que-necesita-saber-sobre-las-normativas-tributarias-para-el-sector-agropecuario-en-guatemala-a-partir-de-abril-2025/) · [3] [Consortium Legal](https://consortiumlegal.com/2024/12/19/decreto-31-2024-ley-para-la-integracion-del-sector-productivo-primario-y-agropecuario-en-guatemala/) · [4] [art. 3](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-3-hecho-generador/) · [5] [art. 13](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-13-otros-casos/) · [6] [Autoconsumo, Vesco](https://vescco.tax/blog/pago-del-iva-por-autoconsumo-de-bienes-y-auto-prestacion-de-servicios/) · [7] [Decreto 10-2012 art. 21](https://notarioguatemala.com/leyes/ley-de-actualizacion-tributaria/articulo-21/) · [8] [art. 41](https://notarioguatemala.com/leyes/ley-de-actualizacion-tributaria/articulo-41/) · [9] [NIC 41](https://www.ifrs.org/content/dam/ifrs/publications/html-standards/english/2026/issued/ias41.html) · [10] [IASB, módulo 34](https://www.ifrs.org/content/dam/ifrs/supporting-implementation/smes/2026-modules/module-34.pdf)

## 12. Consultas del 2026-12-28, antes de programar C1 y C2

Corrigen el plan donde difieran.

### Arquitecto de datos
- C1, C2 y C3 se programan ya: no dependen de H3 a H6. «Aplastado» en un toque va en la pantalla actual «Muertes del día».
- El orden «C con H ya publicada» (§9) queda sin efecto (`FINCA-GANADO.md`): C se publica sola; los permisos
  `registros-diarios.*` siguen en preparación.
- Las migraciones del plan se corrieron: **`0037` es C1 y `0038` es C2**; C3 no tiene. H3 y H6 pasan a `0039` y `0040`.
- Al extraer `anotar-paso.ts` se conservan `retiroDelPaso`, los retiros heredados (carne y huevos) y la revisión de lotes
  compatibles. Anular un movimiento rechaza el que tenga `parto_id`. El movimiento devuelve `partoId` y `madreId`.
- Anular el parto bloquea el parto (`for update`). Un macho o hembra de cerdo sigue sin destete por animal.
- `0037`: `partos.lote_de_crias_id` (FK compuesta, índice parcial, solo con vivos); en el libro, `parto_id` solo en
  nacimiento y pasos, con un solo nacimiento vigente por parto.
- `0038`: `destetes_de_camada` con RLS por empresa y por la finca de la cerda, sin `delete` y con solo la anulación
  actualizable; la llave al parto lleva la madre.
- Una camada de solo momias se anota como aborto.

### Ganadero («correcto con ajustes; C2 puede empezar»)
- «Por destetar» sale desde los días configurados hasta el mayor entre 60 y esos días más 30, inclusive (21 o 28: hasta
  60; 42: hasta 72; 60: hasta 90). Salir de la lista no cierra nada: el destete se anota tarde con su fecha real. Un parto
  nuevo saca la camada anterior.
- Captura mínima: nacidos vivos al parir y destetados al destetar; lo demás en «Más»; el peso nunca es obligatorio.
- Sin lechones que destetar hay dos opciones, «Murieron todos» y «Ya los vendí o los pasé», guardadas en el destete; en la
  segunda los destetados quedan sin dato.
- Recomienda 28 días de destete inicial para cerdos (hoy 21): lo decide el representante del usuario.

**C1 y C2 hechos (2026-12-28):** ver «GAN-C-s hecho» en `docs/modulos/diseno-ganaderia.md`. C3 (las pantallas) también: «GAN-C-t hecho», allí mismo.
