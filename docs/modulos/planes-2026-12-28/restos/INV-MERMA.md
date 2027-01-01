# INV-MERMA: merma normal al contar (cotejo, plan y cómo quedó)

Programado el 31-12-2026. Abajo van el cotejo del contador y el plan de datos tal como se entregaron. Donde el plan cita
números de migración, los que quedaron son estos (en la tabla de pasos manda «cómo quedó»).

## Cómo quedó

| Módulo | Migración | Qué trae |
|---|---|---|
| inventarios | 0046 | índice de ventas anuladas (reporte «Lo que faltó en los conteos») |
| inventarios | 0047 | `articulos.es_perecedero` |
| inventarios | 0048 | márgenes de merma y sus artículos |
| inventarios | 0049 | cálculos de merma, causa `merma_normal` e `iva_por_confirmar` |
| contabilidad | 0049 | cuenta «Merma normal de inventario» (5.1.24) y su enlace |

Decisiones al programar:

- Las preguntas al representante se tomaron como las recomienda el cotejo: si el dictamen no trae fecha de fin se pone una
  a un año (`fin_puesto_por_la_empresa`) y la pantalla lo dice; los márgenes no se llevan a Excel; se programó ya.
- Al aprobar se vuelve a calcular sin mirar otros ajustes pendientes (eso solo cuenta al cerrar). Si lo permitido bajó,
  se rechaza con «merma_cambio» y hay que volver a calcular; el recálculo solo baja.
- La merma no cuenta como faltante «sin soporte» ni pide factura si el artículo es perecedero; su acta se completa con
  «Completar soporte», también con el mes cerrado.
- La columna «IVA por confirmar» de «Ajustes y faltantes» solo aparece si hay alguna, y solo con `costos.ver`.
- La revisión del cierre avisa (sin bloquear) cuántas líneas quedan por confirmar ese mes; el monto está en el reporte.

Pendientes:

- Antes de venderlo al primer carnicero del régimen general: comparar el art. 14 del AG 213-2013 en la SAT (el cotejo solo
  leyó una copia privada) y que el representante del usuario acepte ese cambio de orden.
- El contador de cada carnicería confirma el IVA de la merma; conviene la consulta escrita a la SAT que propone el cotejo.
- Contador: confirmar si la cuenta 5.1.24 lleva la marca «Deducible».
- Sin verificar (ya existía): posible abrazo mortal entre cerrar un conteo (bodega, mes), anular un movimiento y cerrar el mes.
- El aviso de soporte que acepta solo acta notarial sirve para el IVA, no para el ISR (fuera de este paso).

## Cotejo de INV-MERMA (31-12-2026)

**Veredicto: correcto con ajustes. Nada legal ni contable impide programar**, con los ajustes A1 a A8.

**La condición del plan no quedó cumplida al pie de la letra.** Pedía cotejar los dos reglamentos en la publicación oficial:
- **Art. 5 del reglamento del IVA:** sí, pero solo en extractos del archivo del Ministerio de Finanzas que mostró el buscador.
- **Art. 14 del reglamento del ISR:** no. Lo leí completo en una copia privada. SAT y Finanzas lo publican, pero rechazaron la descarga (error 403).

Recomiendo programar ya. Antes de venderle a la primera carnicería de régimen general, una persona abre el enlace de la SAT y compara el art. 14 con el texto de abajo. El `representante-del-usuario` debe aceptar ese cambio de orden.

Marcas: [L] ley o reglamento, [O] opinión mía, [C] visto en el código.

### 1. Qué pude leer

| Norma | Fuente oficial | Copia no oficial |
|---|---|---|
| Reglamento ISR, AG 213-2013, art. 14 | **No** | **Completo.** Trae la marca de publicación «(E-461-2013)-13-mayo» y las reformas de 2014, que no tocan el art. 14 |
| Reglamento IVA, AG 5-2013, art. 5 | **En parte:** extractos del archivo de Finanzas; no abrí el archivo | **Completo**, y coincide con esos extractos |
| LAT, Decreto 10-2012, art. 21 num. 17 | **En parte:** extractos del PDF del Congreso, que es un escaneo | Resumen en jurista.com.gt, coincide |
| Ley del IVA, Decreto 27-92, art. 3 num. 7 | **En parte:** extractos de la edición 2017 del Tribunal Supremo Electoral, entidad del Estado pero no quien publica la ley | Completo en vescco.tax, coincide |

- **Sin lectura directa:** el Diario de Centro América.
- **Sin hallazgos:** ningún criterio de la SAT ni sentencia de la Corte de Constitucionalidad sobre merma natural e IVA.
- **Reformas:** los resúmenes del AG 222-2019 y del 245-2022 no mencionan el art. 5. Los del Decreto 19-2013 no mencionan el num. 17. No leí esas reformas completas.

### 2. Qué dicen

**AG 213-2013, art. 14** (copia privada):
> «2. Las mermas por evaporación o deshidratación y otras causas naturales a que están expuestos ciertos bienes serán deducibles, siempre que no excedan los márgenes técnicos aceptables, debiendo contar para el efecto con dictamen emitido por experto profesional e independiente o por institución competente, en el cual se haga constar las mermas que se produzcan, para que la Administración Tributaria pueda verificar tal información en cualquier momento conforme la ley.»
>
> «Los documentos exigidos en los numerales anteriores respaldarán las operaciones contables, que deberán registrarse en la fecha en que se produzcan los hechos y no al final del ejercicio.»
>
> «El dictamen de experto en los casos de daño, rotura o merma, se utilizará el mismo cuando la pérdida por estos conceptos sea por las mismas razones y circunstancias.»
>
> «No es aceptable como gasto deducible, la formación de reservas o provisiones para cubrir posibles pérdidas por los conceptos indicados en los numerales anteriores.»

El num. 3 trata aparte la **descomposición o destrucción**. Pide acta con auditor de la SAT. Si no llega en 30 días hábiles desde la solicitud, vale acta notarial **más** declaración jurada.

**AG 5-2013, art. 5** (copia privada, igual a los extractos de Finanzas):
> «…el contribuyente deberá documentar la destrucción, pérdida o faltante de inventario de bienes perecederos, casos fortuitos, fuerza mayor o delitos contra el patrimonio, de la forma siguiente: 1. Si se trata de bienes perecederos, mediante acta suscrita por un auditor de la Administración Tributaria y el contribuyente, o en su defecto, mediante acta notarial en la que se haga constar el hecho.»
>
> «Los hechos descritos en los numerales anteriores, además deberán quedar oportunamente revelados en los registros contables.»
>
> «En caso de destrucción, pérdida o cualquier hecho que implique faltante de inventario de bienes no perecederos, deberá emitirse la factura correspondiente. Para el efecto, la base imponible no podrá ser inferior al precio de adquisición o costo de fabricación de los bienes.»

**LAT, art. 21 num. 17** (extractos del PDF del Congreso, con errores de lectura del escaneo corregidos):
> «Las pérdidas por extravío, rotura, daño, evaporación, descomposición o destrucción de los bienes, debidamente comprobados y las producidas por delitos contra el patrimonio cometidos en perjuicio del contribuyente.»

Además, el evento debe estar registrado en la contabilidad en la fecha en que ocurrió (resumen, no cita).

**Ley del IVA, art. 3 num. 7** (hecho generador):
> «La destrucción, pérdida o cualquier hecho que implique faltante de inventario, salvo cuando se trate de bienes perecederos, casos fortuitos, de fuerza mayor o delitos contra el patrimonio.» […] «En cualquier caso, deberán registrarse estos hechos en la contabilidad fidedigna en forma cronológica.»

### 3. Confirmado y corregido

| Tema | Resultado |
|---|---|
| Dictamen de experto profesional e independiente, o de institución competente | **Confirmado** [L]. El estudio propio no basta |
| Vigencia del dictamen | **Corregir:** el reglamento no fija plazo; sirve mientras sean «las mismas razones y circunstancias». Exigir «vigente» es regla del dueño, prudente y válida, pero la pantalla no debe decir que la ley pone vencimiento |
| Porcentaje sobre lo vendido | **Válido como método** [O]. La ley no fija base ni porcentaje; el dictamen debe decir la base |
| Cuenta | **Confirmado** [O]: costo de ventas, subcuenta «Merma normal». La ley no nombra la cuenta |
| Exceso | **Confirmado** [L]: lo que pasa del margen no es deducible por el num. 2 |
| IVA de no perecedero | **Confirmado** [L]: factura, con base mínima en el costo, aunque haya dictamen |
| IVA de perecedero con dictamen | **Confirmado** «IVA por confirmar con su contador», por una razón más fuerte: **el dictamen no sustituye el acta**. La ley exceptúa al perecedero, pero el reglamento pide acta |
| Perecedero sin acta, «Requiere factura» | **Se mantiene como medida prudente** [O]. El reglamento solo ordena factura para los no perecederos |
| «Régimen general» | **Precisar:** el dictamen es asunto del ISR y la factura, del IVA. Son regímenes distintos (A2) |

### 4. Ejemplo de la molida

Costo Q21.1987; vendió 118 lb; faltan 2.50; dictamen de 2 %.
- Tope: 118 × 2 % = **2.36 lb**. Exceso: 2.50 − 2.36 = **0.14 lb**.
- Total: 2.50 × 21.1987 = **Q53.00**. Merma: **Q50.03**. Exceso por diferencia: **Q2.97**. **Cuadra.**

| Partida del conteo | General, con dictamen | General, sin dictamen | Pequeño contribuyente, con porcentaje | Pequeño, sin porcentaje |
|---|---|---|---|---|
| Debe costo de ventas, merma normal | 50.03 | 0.00 | 50.03 | 0.00 |
| Debe faltante sin soporte (pérdidas no deducibles) | 2.97 | 53.00 | 2.97 | 53.00 |
| Haber producto terminado | 53.00 | 53.00 | 53.00 | 53.00 |

| IVA, fuera de la partida del conteo | General, con dictamen | General, sin dictamen | Pequeño, ambos casos |
|---|---|---|---|
| «Requiere factura» (12 % del costo) | 0.36 | 6.36 | No aplica |
| «Por confirmar» | 6.00 | 0.00 | No aplica |
| Si fuera **no perecedero** | 6.36 con factura, 0.00 por confirmar | 6.36 | No aplica |

- **El IVA no entra en la partida del conteo.** Se registra al emitir la factura, como hoy.
- **Pequeño contribuyente:** paga 5 % sobre ingresos brutos, sin restar costos (art. 47 de la Ley del IVA, por fuentes secundarias). La separación solo le sirve de control; «no deducible» es el nombre de la cuenta y no le cambia el impuesto.
- **Su costo suele ser mayor** porque el IVA de sus compras no se acredita. Q21.1987 se usa en ambos solo para comparar.

### 5. Ajustes para programar

| # | Ajuste |
|---|---|
| **A1** | **Datos del dictamen:** emisor; si es profesional independiente o institución; profesión y colegiado (buena práctica); fecha; archivo; «vale desde» y «vale hasta»; artículos, porcentaje y base de cada uno; bodegas y condiciones (refrigeración, empaque). Casilla «El experto no es empleado ni socio» |
| **A2** | **Quién lo necesita:** exigirlo si la empresa está en IVA general **o** en ISR sobre utilidades. Sin dictamen, solo el régimen sin débito de IVA y sin ISR sobre utilidades. En IVA general con ISR simplificado el dictamen no da deducción, pero se mantiene la regla del dueño y el aviso de IVA |
| **A3** | **Nunca provisión:** la merma es el menor valor entre lo que faltó de verdad y el tope. Si faltó 1 lb, es 1 lb, no 2.36 |
| **A4** | **Tope:** por artículo y bodega, sobre ventas netas de devoluciones y anulaciones desde el conteo anterior, y solo de los días cubiertos por el dictamen. Sin conteo anterior, todo es faltante. El exceso se calcula por diferencia para que cuadre |
| **A5** | **Fecha:** el ajuste lleva la fecha del conteo. Aconsejar conteo semanal o mensual; uno solo al cierre del año choca con «no al final del ejercicio» |
| **A6** | **Perecedero:** marca propia en el artículo, que no hallé en las tablas ni esquemas de Inventarios [C]. Vacía = no perecedero = «Requiere factura» |
| **A7** | **Acta opcional en la merma de un perecedero:** con acta de la SAT o notarial pasa de «por confirmar» a «con acta». El sistema no afirma «sin IVA» |
| **A8** | **Podrido no es merma:** lo descompuesto, decomisado o dañado por falta de frío se anota antes como pérdida y se resta del faltante. Si no, el porcentaje lo esconde |

**Texto sugerido:** «El dictamen respalda la merma ante el ISR. Para el IVA de un perecedero, el reglamento pide acta de un auditor de la SAT o acta notarial. Consulte a su contador».

**Para `arquitecto-de-datos` y `programador-backend`** [C]:
- `merma_normal` va en lista propia, fuera de `CAUSAS_DE_FALTANTE` y de `CAUSAS_EXCEPTUADAS`.
- `reglaDeIva` hoy solo devuelve sí o no; necesita un tercer estado, «por confirmar».
- `cuentaFija` manda a pérdidas todo ajuste sin soporte. La merma debe resolverse **antes** de esa línea, para que un flete tardío siga a costo de ventas.
- El ajuste guarda copia del porcentaje, la base vendida y el dictamen usado. Cambiarlos después no altera conteos aprobados.
- El §9 de `PRODUCCION-VARIOS.md` aún dice «No se marca Requiere factura» y «su estudio de merma». No programar desde ahí.

**Fuera de este paso, para anotar:** el aviso de soporte de vencimientos (`regla-de-iva.ts`, línea 27) da por bueno el acta notarial sola. Es correcto para el IVA. Para el ISR, el art. 14 num. 3 exige antes solicitar al auditor, esperar 30 días hábiles y presentar declaración jurada.

### 6. Preguntas para el `representante-del-usuario`

Ninguna frena; se puede empezar con lo recomendado.
1. **¿Se acepta programar con la copia completa y comparar el art. 14 en la SAT antes de la primera venta a régimen general?** Recomiendo que sí.
2. **Si el dictamen no trae fecha de fin:**
   - a) Pedir una fecha de revisión, un año por omisión y modificable, y al pasar todo vuelve a faltante. **Recomendada:** respeta «vigente» sin decir que es ley.
   - b) Dejarlo sin fin, con aviso anual.

**Sigue pendiente antes de vender a cada carnicería de régimen general:** su contador confirma dictamen e IVA. Conviene además una consulta escrita a la SAT: «¿la merma natural de carne dentro del margen dictaminado requiere acta por cada conteo?».

### Fuentes

- AG 213-2013: [ficha SAT](https://portal.sat.gob.gt/portal/wpfd_file/acuerdo-gubernativo-numero-213-2013-reglamento-del-libro-i-de-la-ley-de-actualizacion-tributaria-decreto-numero-10-2012-del-congreso-de-la-republica-de-guatemala-que-establece-el-impuesto-sobre-la-r/) (403), [Finanzas](https://www.minfin.gob.gt/1002-no-213-2013-acuerdo-gubernativo-minfin-acuerdase-emitir-el-siguiente-reglamento-del-libro-i-de-la-ley-de-actualizacion-tributaria-decreto-no-10-2012-del-congreso-de-la-republica-de-guatemala/) (403), [copia privada leída](https://s8bb882a2c39a8574.jimcontent.com/download/version/1646626500/module/11152572752/name/Acuerdo%20Gubernativo%20No.%20213-2013%20Reglamento%20Libro%20I%20Ley%20de%20Actualizaci%C3%B3n%20Tributaria%20Ref%20al%20ISR.pdf)
- AG 5-2013: [archivo de Finanzas](https://www.minfin.gob.gt/images/leyes%20solicitadas/Leyes%20tributarias/ACUERDO%20GUBERNATIVO%205-2013%20(Reglamento%20ley%20del%20IVA).doc) (por extractos), [copia privada leída](https://serincoguatemala.com/wp-content/uploads/2020/04/Acuerdo-Gubernativo-5-2013-Reglamento-IVA.pdf)
- Decreto 10-2012: [PDF del Congreso](https://www.congreso.gob.gt/assets/uploads/info_legislativo/decretos/2012/010-2012.pdf) (por extractos), [jurista.com.gt, art. 21](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-21)
- Decreto 27-92: [edición 2017 del TSE](https://www.tse.org.gt/images/UECFFPP/leyes/decreto_27-92-iva.pdf) (por extractos), [vescco.tax, art. 3](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-3-hecho-generador/)
- Reformas: [AG 222-2019](https://vescco.tax/blog/acuerdo-gubernativo-222-2019-reglamento-iva/), [AG 245-2022](https://www.minfin.gob.gt/index.php/legislacion-y-normas/acuerdos-gubernativos/acuerdos-gubernativos-2022/8418-245-2022-acuerdo-gubernativo-acuerda-emitir-reformas-al-acuerdo-gubernativo-numero-5-2013-reglamento-de-la-ley-del-impuesto-al-valor-agregado), [Decreto 19-2013](https://www.congreso.gob.gt/assets/uploads/info_legislativo/decretos/2013/19-2013.pdf) (las tres, solo por el buscador)
- Pequeño contribuyente: [Constalegal](https://constalegal.com/blog/regimen-pequeno-contribuyente-guatemala) (por el buscador)
- Repositorio, en ``:
  - `docs/modulos/planes-2026-12-28/PRODUCCION-VARIOS.md`
  - `docs/modulos/planes-2026-12-28/restos/PRO-8.md`
  - `servidor/src/modulos/inventarios/dominio/ajuste.ts`
  - `servidor/src/modulos/inventarios/dominio/regla-de-iva.ts`
  - `servidor/src/modulos/contabilidad/dominio/hechos/reglas/inventarios-destinos.ts`

## INV-MERMA: plan de datos (31-12-2026)

**Resumen.** Se puede programar con 3 tablas nuevas, 1 columna en artículos, 1 en líneas de ajuste y 1 rol contable. No hace falta ninguna función `security definer` nueva. El conteo propone la separación al cerrar y la aprobación la vuelve a comprobar.

Solo leí código y documentos: no corrí pruebas, no consulté la base y no cambié archivos. Las rutas salen de `servidor/src/modulos/`.

### 1. Lo que hay hoy

| Hecho | Efecto en el plan |
|---|---|
| `CerrarConteo` crea un ajuste por aprobar, con una línea por artículo **y lote** | El tope se calcula por artículo y se reparte entre lotes |
| El conteo solo lleva líneas de lo que tenía existencia o se contó | El conteo anterior se busca **por artículo**, no por bodega |
| `inventarios.destinos_de_movimientos` ya devuelve `causa` y `con_soporte` | Contabilidad reconoce la merma sin cambiar la función |
| `cuentaFija` manda a pérdidas todo ajuste sin soporte | La merma va antes de esa línea |
| Las rutas HTTP validan con `CAUSAS_DE_AJUSTE` | `merma_normal` tiene que entrar ahí por el CHECK, así que `revisarLineaDeAjuste` la rechaza expresamente |
| `DatosFiscalesParaIva` solo devuelve el régimen de IVA | Debe devolver también el de ISR |
| Completar o quitar un soporte publica un cambio de cuenta | En una merma **no** se publica: el acta no cambia la cuenta |

### 2. Tablas y columnas (esquema `inventarios`)

Todas las tablas nuevas llevan `empresa_id uuid not null` (FK a `core.empresas`, cascade), `marcasDeTiempo` y `autoria`. Las llaves son compuestas con `empresa_id` y llevan índice.

#### `articulos` (cambia)
`es_perecedero boolean not null default false`. Se agrega al formulario y al Excel (plantilla, importar y exportar). Falso = no perecedero = «Requiere factura».

#### `margenes_de_merma` (nueva): el dictamen o el porcentaje de control

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id` | uuid | no | único `(id, empresa_id)` |
| `respaldo` | text | no | `dictamen` o `control` |
| `emisor` | text | sí | 1 a 150 |
| `tipo_de_emisor` | text | sí | `profesional_independiente` o `institucion` |
| `profesion`, `colegiado` | text | sí | recomendados, no obligatorios |
| `es_independiente` | boolean | no, `false` | «El experto no es empleado ni socio» |
| `fecha_del_dictamen` | date | sí | |
| `archivo_id` | uuid | sí | FK a `core.archivos`, dueño `inventarios.mermas`; PDF revisado con qpdf |
| `vale_desde`, `vale_hasta` | date | no | `vale_hasta >= vale_desde` |
| `fin_puesto_por_la_empresa` | boolean | no, `false` | el dictamen no traía fecha de fin |
| `condiciones` | text | sí | frío, empaque; hasta 500 |
| `anulado_en`, `anulado_por`, `motivo_de_anulacion` | timestamptz, uuid, text | sí | los tres juntos o ninguno |

**CHECK de respaldo:** `dictamen` exige emisor, tipo, fecha y archivo, y también `es_independiente` si es un profesional. Índice `(empresa_id, vale_desde, vale_hasta) where anulado_en is null`.

#### `articulos_del_margen` (nueva)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `margen_id`, `articulo_id` | uuid | no | |
| `bodega_id` | uuid | sí | nulo = todas |
| `porcentaje` | numeric(6,3) | no | mayor que 0 y hasta 100, **siempre sobre lo vendido** |
| `conversion` | text | sí | cómo se convirtió, si el experto usó otra base |

- Único `(margen_id, articulo_id, bodega_id) nulls not distinct`. Índices por `articulo_id` y por `bodega_id`.
- Dos márgenes vigentes no se traslapan en el mismo artículo y bodega; «todas» choca con cualquiera. Lo revisa el caso de uso con su candado.
- Un margen no se edita: se anula con motivo y se registra otro, que puede usar el mismo archivo.
- Estos usos se suman a la revisión previa a eliminar un artículo o una bodega.

#### `calculos_de_merma` (nueva): la copia congelada

Llave primaria `(empresa_id, ajuste_id, articulo_id)`.

| Columna | Tipo | Nulo |
|---|---|---|
| `articulo_del_margen_id` | uuid | no |
| `porcentaje` | numeric(6,3) | no |
| `conteo_anterior_id` | uuid | sí |
| `desde` / `hasta` | timestamptz | sí / no |
| `vendido`, `falto`, `tope` | numeric(16,4), `>= 0` | no |
| `sin_merma_por` | text | sí |

Valores de `sin_merma_por`: `sin_conteo_anterior`, `sin_ventas`, `falta_dictamen`, `ajuste_pendiente`. Se crea una fila por cada artículo con faltante y margen que rija ese día. Sin margen no hay fila y todo sigue como hoy.

#### `lineas_de_ajuste` (cambia)
- El CHECK de causa admite `merma_normal`, siempre con cantidad negativa.
- `iva_por_confirmar boolean not null default false`, con CHECK `not iva_por_confirmar or (causa = 'merma_normal' and not requiere_factura)`.
- Índice parcial `(empresa_id, ajuste_id) where iva_por_confirmar and con_soporte is not true`.
- El acta usa las columnas de soporte que ya existen. «Con acta» se deduce: `iva_por_confirmar and con_soporte`.

#### Índice para las anulaciones
`documentos (bodega_id, anulado_en) where estado = 'anulado' and clase in ('salida_por_venta', 'devolucion_de_venta')`.

### 3. RLS, privilegios y permisos

- **RLS:** `politicaPorEmpresa()` en las tres tablas. `calculos_de_merma` se lee siempre unida a `ajustes`, que ya lleva el alcance por bodega, igual que `lineas_de_ajuste`.
- **Registrar o anular un margen** exige ver todas las bodegas, como el cierre de mes.
- **Privilegios** (`core/base-datos/restricciones-de-inventarios.ts`):

| Tabla | Regla |
|---|---|
| `margenes_de_merma` | sin `delete`; actualizar solo las tres columnas de anulación, `actualizado_en` y `actualizado_por` |
| `articulos_del_margen` | sin `update` ni `delete` |
| `calculos_de_merma` | sin `delete`; actualizar solo `vendido`, `tope`, `sin_merma_por`, `actualizado_en` y `actualizado_por` |

- **Permisos nuevos:** `inventarios.mermas.ver` (incluye abrir el archivo), `.crear` y `.anular`. No hay migración de permisos, porque nadie pierde nada.
- **Auditoría** `inventarios.mermas`: registrar, y anular con motivo y el margen como estaba.
- **Excel:** el reporte se imprime y se exporta. Los márgenes quedan sin importar ni exportar (ver §11).

### 4. Cálculo

#### Conteo anterior útil de un artículo
Es el último conteo **cerrado** de la misma bodega, anterior a este, que tenga línea del artículo y cuyo ajuste esté **aprobado** o no exista. Si el ajuste fue rechazado o anulado, se busca más atrás: la existencia nunca se corrigió y el faltante viene desde antes.

#### Lo vendido entre dos conteos
Por artículo y bodega, en unidad base:
- **Desde:** el mayor `contado_en` del artículo en el conteo anterior. **Hasta:** el mayor `contado_en` en este. Usar la misma regla en ambos evita huecos y repeticiones.
- **Suma** los movimientos vigentes de `salida_por_venta` y resta los de `devolucion_de_venta`, con `creado_en` en `(desde, hasta]` y `fecha` dentro de la vigencia del margen.
- **Resta** lo de documentos creados hasta `desde` y anulados después de aprobarse el ajuste anterior (o de cerrarse aquel conteo, si no hubo ajuste) y hasta este cálculo. Así una anulación no se resta dos veces.
- El resultado nunca baja de 0.
- **Por qué `creado_en` y no `fecha`:** el conteo ya calcula así su existencia. Una venta anotada tarde entra en el período en que bajó la existencia.
- **Entran** los ingredientes de lo hecho al vender, porque salen como venta. **No entran** traslados, consumos, producción ni salidas especiales.

#### Merma y reparto
1. `falto` = faltantes menos sobrantes de todos los lotes del artículo, mínimo 0. Así un cruce entre lotes no se vuelve merma.
2. `tope` = vendido × porcentaje, truncado a 4 decimales.
3. `merma` = el menor de los dos.
4. Se reparte en el orden de las líneas hasta agotarla. Como máximo un lote se parte en dos líneas: `merma_normal` y `sin_causa_exceptuada`.
5. Cada línea tiene su movimiento, así que su Debe siempre iguala su Haber. En el ejemplo: 50.03 + 2.97 = 53.00.

#### Cuándo no hay merma
- No hay conteo anterior útil o no hubo ventas.
- El margen no rige en la fecha del conteo.
- El respaldo es `control` y la empresa, a esa fecha, está en IVA general **o** en ISR sobre utilidades. Sin datos fiscales se asume general.
- Hay otro ajuste por aprobar con faltante de ese artículo en esa bodega. Evita contar dos veces el mismo faltante y esconder lo podrido.

Si el dictamen se renovó entre dos conteos, solo cuentan las ventas del que rige el día del conteo. Conviene contar el día de la renovación.

### 5. Candados

| Operación | Orden |
|---|---|
| Cerrar conteo | fila del conteo, bodega exclusiva, **cálculo**, mes, ajuste (el orden de hoy) |
| Aprobar | fila del ajuste, mes compartido y artículos, **volver a calcular**, bodega compartida, kardex (el orden de hoy) |
| Registrar o anular margen | solo `inventarios.mermas:<empresa>` exclusivo |

- Al cerrar **no** se bloquean artículos: se invertiría el orden de los movimientos. La bodega exclusiva basta, porque toda venta o anulación de esa bodega la toma compartida.
- Cerrar y aprobar leen el margen sin candado: si se anula entre ambos, lo detecta la aprobación.

### 6. Aprobar, corregir, anular

- **Al aprobar** se recalcula con los artículos bloqueados. Si la merma permitida **bajó** (venta anulada, dictamen anulado, otro ajuste pendiente), responde 409: «Lo vendido o el dictamen cambió. Vuelva a calcular la merma».
- **«Volver a calcular»** (`POST /ajustes/:id/recalcular-merma`, permiso `ajustes.aprobar`) solo baja la merma, pasa la diferencia a faltante y queda auditado.
- **Pasar a faltante:** quien aprueba usa la corrección de línea que ya existe. Al revés se rechaza. Una línea que ya es merma conserva su causa al anotarle el acta.
- **Anular el ajuste:** como hoy, con el mes abierto. El conteo sigue cerrado y deja de servir como anterior; hay que contar de nuevo.
- **Anular una venta después de aprobar:** no cambia ese conteo. Se resta en el siguiente.
- **Anular un margen o cambiar «perecedero»:** no toca lo aprobado.
- **Error de registro sobre una merma:** el Haber vuelve a la cuenta de merma, tanto en `cuentaDelOriginal` como en `soporteAlAnularCorreccion`, que no debe moverla por su soporte.
- **Mes cerrado:** el ajuste no se aprueba, como hoy. Agregar el acta sí se permite, porque no genera partida ni mueve el kardex.
- **Dictamen registrado tarde:** no cambia conteos ya cerrados, aunque su ajuste siga por aprobar. Para usarlo se rechaza el ajuste y se cuenta otra vez.

### 7. IVA

`reglaDeIva` devuelve `requiere_factura`, `por_confirmar` o `no_aplica`.

| Línea de merma | Resultado |
|---|---|
| Régimen sin débito | no aplica |
| No perecedero | requiere factura, aun con dictamen |
| Perecedero sin acta | por confirmar |
| Perecedero con acta | con acta |

- El exceso sigue como cualquier faltante de hoy.
- El total mensual «IVA por confirmar» es el 12 % de `COSTO_POR_FACTURAR`, que ya incluye fletes y correcciones. Sale como aviso (no bloquea) en la revisión del cierre y como columna en «Ajustes y faltantes». El monto, solo con `inventarios.costos.ver`.

### 8. Contabilidad y flete tardío

- **Rol nuevo `merma_normal`**, sin llave, solo rubro `costo_de_ventas`. Sin enlace usa `costo_de_ventas` con el tipo de inventario (`alternativa`).
- **Cuenta sugerida:** 5.1.24 «Merma normal de inventario».
- **Función única `cuentaDeLaMerma(tipo)`**, usada en la partida del ajuste, en la del error de registro y en `cuentaFija`, antes de la línea «ajuste sin soporte».
- **Flete, rebaja o puesta al día de un lote que llega después:** la cantidad de merma no cambia. La parte que toca a esa salida va a Merma normal y la del exceso, a pérdidas. Vale con ambas opciones de `ajusteDeLoSalido`. El IVA por confirmar sube solo.
- **También revisar:** `auxiliares-de-la-apertura.ts`, `uso-de-roles.ts` y `PUEDE_IR_AL_COSTO` en `produccion/infraestructura/persistencia/ajustes-de-lo-salido.consulta.ts`, que debe excluir la merma porque siempre sigue su propia cuenta.
- El evento `ajuste_aprobado` no cambia de versión: `causa` ya es texto.

### 9. Reporte «Lo que faltó en los conteos»

- **Filtros:** fechas del conteo y bodega. **Permisos:** `inventarios.reportes.ver` y `.exportar`.
- **Una fila por conteo cerrado y artículo:** bodega, código, artículo, conteo anterior (número y fecha), este conteo, vendido, faltó, porcentaje, estado del ajuste y costo (solo con `costos.ver`).
- **Faltó:** `existencia_al_cerrar − contado` de sus lotes, neto. Incluye artículos con faltante cero, que también le sirven al experto.
- Sin conteo anterior útil dice «Sin conteo anterior»; sin ventas, «Sin ventas». En ambos casos, sin porcentaje. No suma unidades distintas.
- Usa el **mismo fragmento SQL** del §4, sin el filtro de vigencia. Se calcula al momento, así que una anulación posterior puede cambiarlo; el encabezado lo dice. La ficha del ajuste muestra la copia congelada.
- No depende del dictamen y puede salir primero.

### 10. Migraciones y pasos

- **Inventarios:** `0046` (índice de documentos), `0047` (perecedero y márgenes) y `0048` (cálculos, causa e IVA).
- **Contabilidad:** `0049` (CHECK `enlaces_rol_valido`).
- **Choque de números:** la rama `presupuestos` ya llega a Inventarios `0054` y Contabilidad `0049`. Quien una segundo regenera las suyas.
- **Datos existentes:** nada que convertir. Todo artículo queda como no perecedero y ningún ajuste anterior cambia.

| Commit | Contenido |
|---|---|
| 1 | Conteo anterior, lo vendido y el reporte |
| 2 | Perecedero en artículos, con Excel |
| 3 | Márgenes: tablas, API, archivo y auditoría |
| 4 | Separar al cerrar, comprobar al aprobar, recalcular, pasar a faltante e IVA |
| 5 | Rol, cuenta y reglas de Contabilidad. **Se une junto con el 4**: si no, la merma iría a pérdidas |
| 6 | Pantallas: márgenes, ficha del ajuste y recordatorio «¿Se arruinó algo? Anótelo antes como pérdida» |
| 7 | Aviso del cierre y columna de IVA |

**Pruebas que no pueden faltar:**
- El ejemplo del contador, al centavo; faltó menos que el tope; dos lotes, uno con sobrante.
- Conteo parcial; conteo anterior rechazado, anulado o pendiente.
- Venta anulada antes y después de aprobar; devolución de una venta anterior.
- Margen de control en IVA general y en no afiliado con ISR sobre utilidades.
- Flete tardío con ambas opciones; acta con el mes cerrado; causa elegida a mano, rechazada.
- Una venta al mismo tiempo que el cierre del conteo.

### 11. Lo que queda fuera

- Sumar dos dictámenes dentro de un mismo período.
- Porcentaje por día o sobre existencia: se convierte a mano y se anota en `conversion`.
- Merma de lo que se consume o se traslada sin venderse.
- Ventas que no descargan de Inventarios: sin `salida_por_venta`, lo vendido es 0 y no hay merma.
- Editar un margen, e importar o exportar márgenes en Excel. Se aparta de la regla de administración: son pocos y cada uno lleva su archivo.
- Aplicar el dictamen hacia atrás y avisar antes de que venza.
- El aviso sobre el acta notarial y el ISR que el contador anotó aparte.

### 12. Preguntas

**Para el `representante-del-usuario`** (ninguna frena):
1. Dictamen sin fecha de fin: ¿fecha de revisión a un año, modificable? **Recomiendo sí**; `fin_puesto_por_la_empresa` permite decir que no la fija la ley.
2. ¿Se acepta que los márgenes no tengan Excel por ahora? **Recomiendo sí.**
3. ¿Se programa ya, con el art. 14 comparado en la SAT antes de la primera venta a régimen general? Apoyo al contador: no cambia las tablas.

**Para el `contador-guatemala`:** en la nomenclatura sugerida, ¿5.1.24 lleva «Deducible» como 5.1.01, o una nota de que depende del dictamen? Solo afecta el commit 5.

**Riesgo anterior a este paso, sin comprobar en ejecución:** cerrar un conteo toma la bodega y luego el mes; un movimiento los toma al revés. Si además alguien está cerrando el mes, los tres podrían bloquearse entre sí. INV-MERMA no lo empeora; conviene revisarlo aparte.

## Lo que quedó anotado al aprobar (2026-12-31)

- Pendiente: Antes de venderlo al primer carnicero del régimen general: comparar el art. 14 del AG 213-2013 en la SAT (el cotejo solo leyó una copia privada) y que el representante del usuario acepte haber programado así.
- Pendiente: El contador de cada carnicería confirma el IVA de la merma; conviene la consulta escrita a la SAT que propone el cotejo.
- Pendiente: Contador: confirmar si la cuenta 5.1.24 «Merma normal de inventario» lleva la marca «Deducible».
- Pendiente: Al unir: la rama de presupuestos ya llega a Inventarios 0054 y Contabilidad 0049; la segunda que se una debe volver a generar sus migraciones.
- Pendiente: Posible abrazo mortal, que ya existía y no verifiqué: cerrar un conteo, anular un movimiento y cerrar el mes a la vez.
- Pendiente: Al aprobar, el recálculo no mira otros ajustes pendientes del artículo; eso solo se revisa al cerrar el conteo.
- Pendiente: En el navegador no probé registrar un dictamen hasta el final, anular un porcentaje, «Volver a calcular» ni completar el acta.
- Pendiente: Las bases de pruebas con prefijo `t_invmer` quedan para que las borre el coordinador.
- Alcance de la revisión: leí el código de la rama wf_1fd64b25-4eb-10 (cálculo, conteo, aprobación, soporte, IVA, regla contable, migraciones, pantallas y pruebas) buscando por archivos. No pude ejecutar `git diff` ni corrí pruebas. Los ejemplos están rehechos a mano sobre ese código.
- Molida, IVA general con dictamen vigente (costo 21.1987, vendido 118, faltan 2.50, 2 %): tope 1,180,000 x 20,000 / 1,000,000 = 23,600 = 2.36 lb; exceso 0.14 lb. Partida: Debe merma normal 50.03 (2.36 x 21.1987 = 50.0289) y Debe faltante sin soporte 2.97 (0.14 x 21.1987 = 2.9678); Haber inventario 53.00. Cuadra. IVA: perecedero, 6.00 por confirmar y 0.36 con «Requiere factura»; no perecedero, 6.36 con «Requiere factura» y 0.00 por confirmar. Coincide con el cotejo.
- Molida, general sin dictamen, con dictamen vencido o solo con porcentaje de control: merma 0.00; faltante sin soporte 53.00 contra inventario 53.00; «Requiere factura», IVA 6.36. El vencido se compara con la fecha del conteo (`x.fecha between vale_desde and vale_hasta`), así que no deja pasar nada. Correcto.
- Molida, pequeño contribuyente: con porcentaje de control vigente, 50.03 + 2.97 = 53.00; sin porcentaje o con uno vencido, 53.00 a faltante. En todos los casos sin «Requiere factura» y sin IVA por confirmar. Correcto: no tiene débito de IVA ni la base `datos_fiscales_de_empresa` le admite régimen de ISR.
- Con el dictamen vencido no se crea fila de cálculo y la ficha del ajuste no explica por qué no hubo merma (`calculos-de-merma.drizzle.ts`, `delConteo`). El resultado contable es correcto, pero conviene decir «el dictamen venció el ...»; hoy quien aprueba puede creer que el sistema falló.
- El motivo «falta un dictamen vigente» (`merma-del-ajuste.ts` del cliente) también sale al pequeño contribuyente si anuló su porcentaje de control entre el cierre y la aprobación. A él no se le exige dictamen; debería decir «el porcentaje ya no está vigente».
- `avisosDeMerma` decide el texto solo por el régimen de IVA. Una empresa no afiliada al IVA con ISR sobre utilidades, a la que sí se le exige dictamen, ve el aviso de control («Guarde el conteo firmado») sin que se le recuerde guardar el dictamen. La separación y la cuenta son correctas.
- Si el conteo anterior tiene su ajuste por aprobar, rechazado o anulado por otro artículo, `CONTEO_ANTERIOR` también lo descarta para un artículo que en ese conteo cuadró, y suma ventas de un período más largo. La merma acumulada sigue sin pasar del porcentaje de lo vendido, así que es defendible, pero el tope sale mayor que contando desde el último conteo que cuadró.
- No se avisa cuando «Vale desde» es anterior a la fecha del dictamen. Opinión: no es ilegal (el reglamento habla de las mismas razones y circunstancias), pero un dictamen que respalda hechos anteriores a su emisión es débil ante la SAT; bastaría un aviso al registrar.
- Cuenta 5.1.24 con la marca «Deducible» en la nomenclatura sugerida: respondo la duda pendiente. Es coherente en régimen general, porque ahí solo recibe merma dentro del margen de un dictamen vigente. En pequeño contribuyente la marca no tiene efecto. No debe aparecer como afirmación al usuario en las pantallas de merma, y no la encontré ahí.
- La prueba de API usa costo Q2.00 (4.72 y 0.28), no el ejemplo de la molida a Q21.1987. Tampoco hallé prueba de API del dictamen vencido ni del pequeño contribuyente con porcentaje de control; el dominio sí prueba el tope de 2.36 y quién exige dictamen. Conviene sumarlas cuando se toque el módulo.
- `PRODUCCION-VARIOS.md` §9 y el dictamen anterior aún recomiendan «estudio de merma del negocio». La sección de INV-MERMA dice que los reemplaza, pero conviene marcarlo en el propio párrafo.
- Siguen pendientes y bien anotados, sin frenar la unión: comparar el art. 14 del AG 213-2013 en la SAT antes de la primera carnicería de régimen general, que el representante del usuario acepte ese cambio de orden, y que el contador de cada carnicería confirme el IVA de la merma.
- Alcance de la revisión: solo lectura del código, sin correr pruebas ni consultar fuentes externas. No hallé nada de gravedad alta o media. Comprobado: la merma no se elige a mano (registrar la rechaza; corregir solo la conserva en la línea que ya lo era y no permite volver a ella); el tope lo calcula el servidor al cerrar y lo vuelve a comprobar al aprobar; el recálculo solo baja la merma y queda auditado; las tres tablas nuevas tienen RLS por empresa, llaves compuestas con empresa_id y privilegios recortados; el PDF pasa por el revisor común, con dueño propio y límite de subidas; «Costo de lo que faltó» e «IVA por confirmar» se quitan en el servidor, también en los totales, a quien no tiene costos.ver.
- Una misma persona puede poner el porcentaje y aprobar el ajuste. La regla de «no aprobar lo propio» mira quién cerró el conteo, no quién registró el porcentaje. Alguien con mermas.crear y ajustes.aprobar puede registrar 50 % antes del cierre, aprobar y luego anular el porcentaje. Queda rastro (creado_por, auditoría, cálculo congelado) y «Lo que faltó en los conteos» muestra todo el faltante sin descontar la merma; por eso es bajo. Sugerencia: mostrar en la ficha del ajuste quién y cuándo registró el porcentaje y si es dictamen o control, y avisar si lo registró quien aprueba. Exigir otra persona es decisión de producto. Archivos: servidor/src/modulos/inventarios/aplicacion/casos-uso/ajustes/aprobar-ajuste.ts y cliente/src/modulos/inventarios/componentes/ajustes/MermaDelAjuste.vue.
- Se acepta hasta 100 % de lo vendido sin ningún aviso (servidor/src/modulos/inventarios/dominio/margen-de-merma.ts). Conviene un aviso, sin bloquear, cuando el porcentaje sea inusualmente alto. También se acepta una fecha de dictamen futura o posterior a «vale desde».
- Venta inflada: registrar una venta grande falsa, cerrar y aprobar el conteo, y anular la venta después. Esa merma no se corrige; se resta en el conteo siguiente, pero como lo vendido no baja de cero, el sobrante de la resta se pierde (entre-conteos.sql.ts, greatest(..., 0)). Requiere existencia suficiente y otra persona que apruebe, y la venta anulada queda a la vista. Sugerencia: avisar en la ficha del ajuste aprobado si después se anularon ventas de su período.
- La auditoría de «inventarios.mermas» no está en core.recursos_de_auditoria_permanente, mientras que la de «inventarios.ajustes» sí: se depura a los 60 meses. La fila del porcentaje conserva quién lo creó, quién lo anuló y el motivo, así que no se pierde lo esencial. Conviene sumarla en una migración de Inventarios.
- Cambiar «Es perecedero» no deja auditoría: actualizar-articulo.ts solo audita inactivar y reactivar. Quien tenga articulos.editar puede marcarlo antes de aprobar y desmarcarlo después, y la merma pasa de «Requiere factura» a «IVA por confirmar». No se oculta del todo, porque sale en el cierre y en el reporte, pero conviene auditar ese cambio.
- «Volver a calcular» sobre un artículo que quedó en «ajuste_pendiente» al cerrar reescribe la constancia con un tope mayor que cero y sin motivo, aunque no se separa merma. La ficha diría «Se permite hasta X» sin que haya línea de merma, y contradice el comentario de que sus cifras solo bajan. Es solo de presentación: no permite más merma (recalcular-merma.ts y calculador-de-merma.ts).
- Al aprobar ya no se mira si hay otro ajuste pendiente del mismo artículo (decisión anotada en el documento). Una pérdida manual registrada después del cierre por el mismo faltante puede descontarse dos veces. El riesgo ya existía con cualquier ajuste de conteo; bastaría un aviso al aprobar.
- Quien tiene mermas.ver sin ver todas las bodegas recibe bodegaNombre nulo por la RLS de bodegas, y la tarjeta dice «todas las bodegas» cuando el porcentaje es de una sola (cliente/src/modulos/inventarios/composables/mermas/detalles-de-margen.ts). Debe decidirse con bodegaId y mostrar algo como «una bodega que usted no ve».
- El listado de porcentajes no se pagina y hace una consulta por cada uno (margenes-de-merma.drizzle.ts, listar). Con pocos registros no importa.
- Unión con union-c: las dos ramas usan el número 0049 en Contabilidad (0049_inv_merma_cuenta y 0049_ct_ori_l_aviso_de_costo_de_activo), con choque en _journal.json y 0049_snapshot.json. Hay que regenerar la de INV-MERMA como 0050 con bd:generar y corregir su nombre en enlaces-rol-valido.prueba.ts y en los documentos. También cambiaron en ambas ramas hallazgos-del-cierre.ts, regla-de-iva.ts, contabilidad.contratos.ts, PLAN.md y PRODUCCION-VARIOS.md.
- recalcular-merma.ts y calculos-de-merma.drizzle.ts (actualizar): «Volver a calcular» guarda el tope y el motivo nuevos aunque la merma no suba. Si un ajuste quedó sin merma por «ajuste_pendiente» y se recalcula, la constancia borra el motivo y la ficha dice «Se permite hasta X de merma» sin que haya ninguna línea de merma. No afecta la partida ni el kardex; solo confunde.
- inventarios.mermas no se agregó a core.recursos_de_auditoria_permanente, aunque inventarios.ajustes, inventarios.cierres e inventarios.metodos-de-costeo sí están: la auditoría de registrar y anular un dictamen se depura a los 60 meses. La fila del porcentaje, con quién lo anuló y el motivo, sí se conserva.
- margenes-de-merma.drizzle.ts y detalles-de-margen.ts: el nombre de la bodega sale por un left join con alcance por bodega. Quien tiene mermas.ver pero no ve esa bodega recibe bodegaNombre nulo y la pantalla dice «todas las bodegas», que es falso. Conviene distinguirlo con bodegaId.
- margenes-de-merma.drizzle.ts (listar): hace una consulta de artículos por cada porcentaje (N+1), y la ventana de cierre de conteo pide la lista completa solo para saber si hay alguno vigente. Con pocos dictámenes no se nota.
- entre-conteos.sql.ts: una venta anterior al conteo previo que se anula entre ese conteo y la aprobación de su ajuste solo se descuenta si aquel ajuste tenía merma por revisar. Si no la tenía, tampoco se resta en el conteo siguiente y el tope queda algo alto. La merma nunca pasa de lo que faltó de verdad.
- Pruebas que pide el plan y no están con la base real: conteo anterior rechazado o anulado, devolución de venta, venta anulada después de aprobar, dictamen anulado entre cerrar y aprobar, empresa sin débito con porcentaje de control, dos lotes con sobrante, venta al mismo tiempo que el cierre, y la partida contable y el flete tardío de punta a punta (hoy solo se prueba la regla). Las que existen sí fallarían sin el cambio.
- El reporte «Lo que faltó en los conteos» no limita el rango de fechas y calcula lo vendido por cada artículo de cada conteo; con años de datos puede tardar. Los índices que usa son adecuados.
- Registrar un porcentaje con un artículo o una bodega que no existe responde «registro en uso» (llave foránea) en vez de «no encontrado».
