# Centros de costo del campo: pantes, cables, válvulas y finca

Diseño del 2026-12-23, corregido el mismo día con los dictámenes de `agronomo-guatemala`, `abogado-laboral-guatemala`,
`contador-guatemala` y `seguridad` (los cuatro, «correcto con ajustes») y con la respuesta del representante del usuario
(§20), y con las de la última lectura (estudio 12). **Lo que espera al dueño está en el §18; nada de eso frena el bloque 1.**

Manda `estudios-dia-de-la-cuadrilla/1-respuestas-del-dueno.md`. Los demás estudios se citan como E2 a E12 y no se
repiten aquí. `[C]` es comprobado en el código o en la base (solo lectura); `[R]`, leído en una rama sin unir; sin marca,
es propuesta. Rutas desde `servidor/src/modulos/`.

## 1. En una página

| Tema | Decisión |
|---|---|
| Qué es tierra | Solo el árbol de Parcelas (finca = localidad, sección, pante). Es lo único que suma hectáreas |
| Cable, válvula, motor | **Zonas**: tablas aparte en Parcelas, con el nombre que ponga la empresa. Nunca suman hectáreas |
| Labor | Lleva una lista de lugares: todos parcelas o todos zonas. Sin lugares, «toda la siembra» |
| Costo por lugar | Al guardar se fija el **peso** de cada lugar; el dinero se reparte **al leer**, al centavo |
| Mano de obra sin planilla aprobada | Va aparte y ya con sus cargas: **costo registrado**, **mano de obra estimada** y **total con lo estimado** |
| Pantes propios | «Cada uno en lo suyo»: una sola tarjeta, y cada persona con sus pantes |
| Salarios | Sin permiso de montos, la mano de obra de menos de 3 personas no se ve por separado |
| Cable contra pante | Cruce opcional, en **porcentaje y con vigencia**. Sin él sale «Sin ubicar»; nunca se inventa |
| Contabilidad | No cambia: ninguna partida, cuenta ni auxiliar lleva pante o cable (E7 §3) |
| Contratos | El de un terreno cubre sus divisiones; manda el más cercano que rija ese día (PA-DIV) |

**Para la demo, bloque 1** (finca, comercio y oficina): superficie sin doble conteo, PA-DIV y semillas. **Bloque 2** (bananera):
zonas, lugares de la labor, «Cada uno en lo suyo», «Costo por centro» y «Vuelta de labores». **Antes del primer cliente:**
conteo de racimos, los Excel, cruce, labor en varias siembras, crear pantes en serie, mínimo de 3 personas y aviso de tierra
sin dividir. **Después:** lo demás del §17.

## 2. Alcance y frontera

Este documento es dueño de: superficie cultivable, área sembrada entre terreno y divisiones, PA-DIV, zonas, cruce, lugares
de la labor, conteo de racimos y reportes por centro.

`diseno-dia-de-la-cuadrilla.md` es dueño de: motor de pago, precios, tablas del día, pantalla de captura y el enlace entre
Planilla y Cultivos. Lo que aquí se le pide está en §9.

**Contrato común.** Cada labor del día lleva `lugares`: todos parcelas, o todos zonas de un mismo tipo, o ninguno, con
cantidad o área opcional. Ninguno significa «toda la siembra» o «toda la finca», según diga la labor. La labor decide qué
división se propone. Las llaves entre esquemas van de Cultivos hacia Planilla, nunca al revés. Dos precisiones:

- **«Falta decir dónde» no es «toda la siembra».** Lo primero es un dato que falta; lo segundo, una respuesta. `lugares` nulo existe solo
  en la pantalla y el borrador; al guardar se rechaza con `falta_el_lugar`. La lista vacía es «toda la siembra».
- En una misma labor, **cada persona puede llevar sus propios lugares** (§9, punto 7).

**Unidad de superficie.** La base guarda m². Selector, reportes, avisos y cantidades por área usan la unidad de la empresa,
`parcelas.unidades.unidad_para_mostrar` (manzana por omisión, hectárea, cuerda o m² [C], `parcelas/configuracion.ts:45-52`). Los ejemplos en
hectáreas de este documento son de una bananera que eligió esa unidad: 4.2 hectáreas son 6.01 manzanas.

**Palabras.** Se dice «siembra», no «ciclo» (representante, §20). Mientras CU-TXT no cambie el resto de Cultivos, las pantallas nuevas muestran
el nombre («Papaya 2026») y evitan las dos palabras donde se pueda.

No entra: partida contable por centro, empacadora o galera como lugar (no son tierra, E4 §6), planos ni mapas,
`departamentos` como centro (E7 §1), mover una parcela de madre (PA-12 a).

## 3. Lo que hay hoy

| # | Hecho | Dónde | Consecuencia |
|---|---|---|---|
| 1 | La superficie útil suma toda parcela activa con uso de cultivo, madres e hijas, una por una | `cultivos/infraestructura/superficie-util-de-la-finca-en-mediador.ts:17-29` [C] | Terreno de 100 ha con 20 pantes de 5 da 200 y la mitad de la bolsa se va a gasto (`cultivos/dominio/reparto-de-bolsa.ts:83-88`) |
| 2 | El reporte de superficies de Parcelas sí cuenta solo hojas activas, con medición y uso a la fecha | `parcelas/infraestructura/persistencia/lecturas-de-reportes-de-parcelas.drizzle.ts:45-68` [C] | Patrón de consulta para §4 |
| 3 | El área sembrada se compara solo con la parcela exacta | `cultivos/aplicacion/validador-de-area-sembrada.ts:83-97` [C] | Se siembra dos veces la misma tierra: en el terreno y en su pante |
| 4 | Los contratos se buscan por parcela exacta | `parcelas/infraestructura/persistencia/consultas-contratos.drizzle.ts:26-33,75-98` [C] | Renta del terreno que no llega a sus lotes (E9 R-1) |
| 5 | Una labor lleva una sola parcela y tiene que ser de la siembra | `cultivos/infraestructura/persistencia/labores.tablas.ts:44,79-83` [C] | No cabe un cable ni tres pantes |
| 6 | El auxiliar admite una fila por origen, ciclo y reversa | `cultivos/infraestructura/persistencia/costos-del-ciclo.tablas.ts:117` [C] | Poner renglones por lugar obliga a cambiar ese único |
| 7 | El reparto por parcela usa el área actual y exige lotes cosechados | `cultivos/infraestructura/persistencia/rentabilidad-por-parcela.sql.ts:19-22,73` [C] | No sirve para una siembra en curso |
| 8 | Editar una siembra borra las parcelas que salen y solo traduce el choque con cosechas | `cultivos/infraestructura/persistencia/repositorio-ciclos.drizzle.ts:12-21,76-92` [C] | Hay que traducir también el de los lugares |
| 9 | Ninguna tabla de Parcelas está en el mapa de privilegios | `core/base-datos/privilegios-restringidos.ts` [C] | Al clasificar una hay que clasificar las ocho |
| 10 | No hay Banano, Sección ni Pante en las semillas; el único «Corte» sirve a todos los cultivos; la semilla corre una vez por empresa | `cultivos/dominio/catalogos-iniciales.ts`, `parcelas/dominio/tipos-de-parcela-iniciales.ts` [C] | §12 |
| 11 | La base de desarrollo tiene 0 parcelas, 0 siembras y 0 labores | consulta del 2026-12-23 [C] | La migración no arrastra datos, pero se escribe como si los hubiera |
| 12 | Los factores de prestaciones y de cuotas patronales valen 0 si la empresa no los llena | `cultivos/configuracion.ts` (`cultivos.jornales.factor_de_…`) [C] | Con 0, el estimado sale corto: hay que decirlo (§13.1) |
| 13 | Las labores y sus trabajadores solo se agregan o se anulan | `core/base-datos/restricciones-de-cultivos.ts` [C] | Cambiar un lugar es anular y anotar otra (§7.3) |
| 14 | Cultivos no tiene registro de operaciones repetibles; Planilla sí, y no compara el contenido | `planilla/infraestructura/persistencia/operaciones-idempotentes.tablas.ts`, `planilla/aplicacion/operacion-idempotente.ts` [C] | El conteo necesita el suyo (§8.2) |

## 4. Superficie sin doble conteo (CC-1 y CC-2)

### 4.1 Superficie cultivable de la finca

Se calcula en Parcelas, dueña del árbol. **Una orden nueva**, en `core/contratos/parcelas.contratos.ts`:

```
'parcelas.superficie_cultivable_de_la_finca'
  datos:     { localidadId, fecha }
  respuesta: { superficieM2: string, avisos: Array<{ codigo, mensaje }> }
```

La infraestructura lee **en una sola consulta** todas las parcelas activas de la localidad con su madre, medición vigente
a la fecha y uso a la fecha (los laterales del hecho 2, sin el `not exists`). La cuenta es una función pura,
`parcelas/dominio/superficie-cultivable.ts`, que baja por el árbol:

- `uso(n)`: el suyo a la fecha; si no tiene período, el del ancestro más cercano que tenga.
- `aprovechable(n)`: su superficie útil si está medida y `uso(n)` no es `bosque`, `conservacion` ni `infraestructura`;
  si no, la suma de `aprovechable` de sus hijas activas. La útil del terreno ya viene sin esa tierra: restarla otra
  vez la descontaría dos veces.
- `total(n)`: su superficie total si está medida; si no, la suma de `total` de sus hijas activas.
- `suma(n)` = Σ `suma(hijas activas)` + lo que queda del nodo,
  `max(0, min(util(n) − Σ aprovechable(hijas), superficieTotal(n) − Σ total(hijas)))`, si `uso(n)` es `cultivo_anual` o
  `cultivo_permanente`. La segunda resta cubre la útil anotada en bruto.
- Total de la finca = Σ `suma` de las parcelas sin madre. Todo en centésimas de m², con enteros.

Esto resuelve la diferencia entre «solo hojas» (E7 §0) y «la madre si ninguna hija tiene uso y medición» (E6 §8). Da lo mismo que contar hojas
**solo si las divisiones cubren todo el terreno**. Si falta tierra por dividir, sigue contando, y puede no ser de siembra: caminos, drenes, cable vía o
empacadora que quedaron dentro porque la superficie útil se anotó bruta. El sistema no lo adivina; lo avisa.

| Caso | Hoy | Nuevo |
|---|---|---|
| Terreno 100 ha, 20 pantes de 5 ha, todos de cultivo | 200 | **100** |
| Igual, y solo dos pantes creados (10 ha) | 110 | **100** |
| Terreno 100 de cultivo, hija de 40 en pastoreo | 100 | **60** |
| Terreno 100 de cultivo, hijas sin período de uso | 100 | **100** (heredan) |
| Terreno sin medir, 20 pantes de 5 | 100 | **100** |
| Terreno 100 y hijas que suman 104 | 204 | **104**, con aviso |
| Terreno 100 y pantes que suman 88 | 188 | **100**, con aviso: faltan 12 |
| Terreno de 100 en total y 88 útiles, Monte de 12 (bosque) y un lote de 44 | 88 | **88** |
| Terreno 100 con la útil en bruto (100) y Monte de 12 | 100 | **88** |

Dos avisos, en la pantalla de reparto y en la ficha de la parcela. Ninguno bloquea:

| Código | Texto | Paso |
|---|---|---|
| `divisiones_mayores_que_el_terreno` | Contra la total: «Las divisiones de {terreno} suman {hijas} y el terreno mide {total} en total. Revise sus medidas.» Contra la útil (solo las aprovechables): «Las divisiones de {terreno} que se aprovechan suman {hijas} y su superficie útil es {útil}. Revise sus medidas.» Si se pasan las dos, se dice la de mayor exceso (en empate, la total). | CC-1 |
| `terreno_sin_dividir_completo` | «Faltan {12 ha} por dividir en {El Rosario}. Si son caminos o drenes, bájelas de la superficie útil; si se siembran, cree las divisiones que faltan.» | CC-1b |

El segundo sale solo si el terreno ya tiene divisiones activas, su uso es de cultivo y falta más del 1 % (menos que eso es redondeo de medidas).
**Lo que cuesta no verlo:** con Q100,000 de bolsa y los 88 sembrados, Q12,000 se van a gasto como tierra ociosa; si esos 12 son caminos y se bajan
de la superficie útil, Q0.

**Qué cambia:** `SuperficieUtilDeLaFincaEnMediador` pasa a enviar la orden y deja de leer `parcelas`. El puerto
(`cultivos/aplicacion/puertos/repartos.ts:49-53`) solo cambia para traer los avisos, y el cálculo del reparto no cambia. Los repartos ya guardados no se
recalculan. **Efecto:** Q100,000 de bolsa en la finca del primer caso, sembrada completa: hoy Q50,000 van a gasto; después, Q0.

### 4.2 Área sembrada: el terreno y sus divisiones comparten la superficie

Regla del representante (E8), que prevalece sobre «rechazar siempre» de E6: **para la parcela pedida y para cada ancestro suyo
con medición, la suma de áreas sembradas abiertas de ese nodo y de todo lo que está debajo no pasa de su superficie útil.** Se usa el
mismo `areaOcupada` de hoy: los asociados no suman y solo cuentan las fechas que se traslapan (`cultivos/dominio/area-disponible.ts`).

- `ValidadorDeAreaSembrada` pide a Parcelas `parcelas.rama_de_parcelas { parcelaIds, fecha }` → por cada una, sus ancestros y
  descendientes con código, superficie útil y activa.
- Los candados de hoy (`candados-de-parcelas.drizzle.ts`) se toman para la parcela **y sus ancestros**, todos ordenados por id. Con
  eso, sembrar el terreno y uno de sus pantes a la vez hacen fila.
- `OcupacionDeParcelas.abiertasDe` recibe una lista de ids y agrega el código de la parcela.
- Se aplica también al avisar Parcelas `superficie_por_cambiar`, `parcela_por_inactivar` y `parcela_por_eliminar` (`cultivos/aplicacion/casos-uso/avisos/atender-avisos-de-parcelas.ts` [C], que hoy mira solo la parcela exacta):
  bajar la medida del terreno revisa lo sembrado en sus lotes. `uso_por_cerrar` se queda con la parcela exacta: para sembrar se sigue exigiendo
  uso propio (`exigirDisponible`), y heredar el uso solo sirve para la cuenta del §4.1.
- La parcela pedida debe seguir teniendo medición propia; un ancestro sin medir no limita.

Error `area_sembrada_mayor_que_util`, con texto distinto si el que se pasa es un ancestro: «Con esta siembra, {terreno} tendría
{ocupada} sembradas entre todas sus divisiones, y solo mide {útil}.»

Lo que ya se pasa no se toca: la ficha de la siembra avisa «Esta tierra está sembrada dos veces: en {terreno} y en {división}. Revise las
áreas.» Editar una siembra así sin subir su área se permite.

## 5. Contratos sobre divisiones (PA-DIV)

La regla la decidió el representante (E8). Parte de CU-5de, que reescribió estos archivos y ya está en `integracion-b`.

### 5.1 Regla exacta

Para una parcela `p` y un día `d`, entre los contratos con `lado = 'recibido'` no anulados:

1. **Candidatos:** los que incluyen a `p` (distancia 0), y los que incluyen a un ancestro de `p` **completo** (`parcelas_de_contratos.superficie_m2`
   nulo), con distancia = niveles que hay entre los dos. Un contrato parcial no baja a las divisiones.
2. Si alguno rige en `d`, mandan **los de menor distancia que rigen**. Si hay dos a la misma distancia, cuentan los dos, como hoy.
3. Si ninguno rige, la regla de hoy: el último que venció antes (`ultimoVencidoAntesDe` [R]), entre todos los candidatos; en empate, el más cercano.
4. Una división creada después queda cubierta sola, porque se resuelve al consultar y no se guarda copia.

Consecuencias: al terminar el contrato propio vuelve el del terreno; la renta de cantidad fija sigue siendo una para todo el
contrato, con su tope; los cierres hechos no cambian; en siembras abiertas solo aparece el aviso de renta por anotar.

### 5.2 Contratos entre módulos

`ContratoDeRenta` suma dos campos; `parcelaIds` queda igual, con lo que dice el papel:

```
/** De las parcelas pedidas, los días en que este contrato es el que manda (los dos extremos incluidos). */
cubiertas: Array<{ parcelaId: string; desde: string; hasta: string | null }>;
/** Las divisiones activas bajo las parcelas completas del contrato, con su madre y su superficie útil. */
divisiones: Array<{ parcelaId: string; madreId: string; superficieUtilM2: string | null }>;
```

- `parcelas.contratos_en_especie_de_parcelas` busca candidatos por la rama y llena `cubiertas`.
- `parcelas.obtener_contrato_de_renta` recibe `parcelaIds?: string[]` (las de la siembra) para llenar `cubiertas`; sin ese dato va vacío.
- **Todos los candidatos del período entran al cálculo**, también los de renta en dinero: un contrato propio en dinero tapa al del terreno
  en especie. Solo se devuelven los de especie.
- `contrato_por_cambiar` y su `quedara` suman `divisiones`.
- Una función pura en `parcelas/dominio/contratos-de-la-rama.ts` arma los tramos: corta en cada inicio y en cada día siguiente a un fin, y en cada tramo aplica §5.1.

### 5.3 Lecturas que cambian

| Archivo de Cultivos en CU-5de [R] | Cambio |
|---|---|
| `dominio/cosechas-por-contrato.ts:65,86` | `parcelaIds.includes` → si la parcela está en `cubiertas` ese día; `contratosDelDia` usa los tramos |
| `dominio/reglas-de-renta-en-especie.ts:54,63` | La siembra tiene tierra del contrato si alguna parcela está en `parcelaIds` o en `divisiones` |
| `dominio/reglas-de-cambio-de-contrato.ts:42` | Igual, con las `divisiones` de `quedara` |
| `dominio/reglas-de-renta-por-cosecha.ts:109` | El área del contrato suma las parcelas cubiertas |
| `dominio/vida-de-renta.ts:65` | Ver abajo |
| `infraestructura/renta-en-especie-en-mediador.ts:23-27,50-51`, `aplicacion/cosechado-para-el-contrato.ts:25`, `contratos-del-cierre.ts`, `casos-uso/ciclos/editar-ciclo.ts:78`, `revisar-renta-en-especie.ts:66` | Pasan las parcelas de la siembra y leen `cubiertas` |

`revisarMezclaDeDestinos` impide mezclar siembras y bolsa si las siembras ocupan **todas** las parcelas del contrato. Con divisiones,
una parcela del contrato está ocupada si está en la lista, o si todas sus divisiones lo están y no le queda superficie sin dividir. Si queda, solo avisa.

### 5.4 Avisos y pantalla

| Cuándo | Texto |
|---|---|
| Contrato parcial sobre un terreno con divisiones | «El contrato {n} cubre solo una parte de {terreno}: marque qué lotes entran.» |
| Siembra en el terreno y una división tiene contrato | «Parte de esta siembra está en {división}, que tiene el contrato {n}. Revise si falta anotar esa renta.» |
| Terreno y división con contratos recibidos que se cruzan en fechas | «{División} tiene su propio contrato {n}: para ese lote manda el {n}.» |

El último reemplaza el aviso de traslape de hoy cuando una es ancestro de la otra; entre la misma parcela queda el actual. No bloquean.

La ficha del contrato muestra «Lotes que cubre»: sus parcelas, y debajo de cada una sus divisiones; la que tiene contrato propio dice «Manda
el contrato {n} hasta el {fecha}». El formulario ayuda: «Si marca el terreno completo, entran también sus lotes. Para dejar alguno afuera,
marque solo los que sí entran.» **Si PA-DIV no llega a la demo**, la ayuda es: «Si siembra por lotes o pantes, márquelos aquí uno por uno.»

Excel de contratos: sin columnas nuevas. Permisos y migraciones: ninguno; el índice que hace falta, `parcelas_de_contratos_parcela_idx`, ya existe [C].

## 6. Zonas: cable, válvula, motor (CC-4, CC-5 y CC-11)

### 6.1 Por qué no son parcelas

E4, E6 y E7 coinciden. Como parcelas contarían doble en la finca, exigirían uso y medición, entrarían a contratos y a siembras, y no
pueden tener dos madres. La alternativa de un segundo árbol se descartó en E6 §5.

### 6.2 Tablas

Todas en el esquema `parcelas`, con `id idPrimario()`, `empresa_id uuid not null` a `core.empresas` (`on delete cascade`),
`...marcasDeTiempo` y `...autoria`. Los nombres con `m2` se dan **explícitos** en Drizzle: sin eso quedan como `_m_2` [C, `cultivos.labores.area_trabajada_m_2`].

**`parcelas.tipos_de_zona`**

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `nombre` | text | no | «Cable». `textoRecortado` 40 |
| `nombre_en_plural` | text | no | «Cables», para «¿En qué cables?». 40 |
| `letra` | text | no | «C», va en el botón: `C-12`. 1 a 3 letras o dígitos |
| `activo` | boolean | no | true |

Únicos: `tipos_de_zona_nombre_unico (empresa_id, nombre_normalizado(nombre))`, `tipos_de_zona_letra_unica (empresa_id, letra)`,
`tipos_de_zona_id_empresa_unico (id, empresa_id)`. Reglas: `tipos_de_zona_letra_valida` (`^[A-Z0-9]{1,3}$`), `tipos_de_zona_nombres_validos`.
La letra `P` se reserva para el pante; el dominio la rechaza: «La letra P ya se usa para las parcelas.»

**`parcelas.zonas`**

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `localidad_id` | uuid | no | `zonas_localidad_fk` a `empresas.localidades (id, empresa_id)` |
| `tipo_de_zona_id` | uuid | no | `zonas_tipo_de_zona_fk (tipo_de_zona_id, empresa_id)` |
| `codigo` | text | no | `^[A-Z0-9-]{1,20}$`, como el de las parcelas |
| `nombre` | text | no | 100 |
| `orden` | integer | sí | Para la cuadrícula; sin él, orden natural del código |
| `superficie_m2` | numeric(14,2) | sí | **Informativa**; `zonas_superficie_valida` > 0 |
| `activo` | boolean | no | true |
| `observaciones` | text | sí | 300 |

Únicos: `zonas_codigo_unico (empresa_id, localidad_id, tipo_de_zona_id, codigo)`, `zonas_id_empresa_localidad_unico (id, empresa_id, localidad_id)`,
`zonas_id_empresa_localidad_tipo_unico (id, empresa_id, localidad_id, tipo_de_zona_id)`. Índices: `zonas_localidad_idx (localidad_id)`,
`zonas_tipo_de_zona_idx (tipo_de_zona_id)`. Localidad y tipo no se cambian después de crear.

**`parcelas.cruces_de_zonas`** (encabezado: cómo se reparte **un pante** entre los cables desde una fecha)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `localidad_id`, `parcela_id` | uuid | no | `cruces_de_zonas_parcela_fk (parcela_id, empresa_id, localidad_id)` a `parcelas_id_empresa_localidad_unico` |
| `tipo_de_zona_id` | uuid | no | `cruces_de_zonas_tipo_de_zona_fk` |
| `vigente_desde` | date | no | No futura |
| `fuente` | text | no | `cruces_de_zonas_fuente_valida`: `plano`, `estimado` |
| `estado` | text | no | `vigente`, `anulado` |
| `anulado_en`, `anulado_por`, `motivo_de_anulacion` | timestamptz, uuid, text | sí | `cruces_de_zonas_anulacion_completa`, `…_motivo_valido` (300) |

Único parcial `cruces_de_zonas_fecha_unica (parcela_id, tipo_de_zona_id, vigente_desde) where estado = 'vigente'`; único
`cruces_de_zonas_id_empresa_localidad_tipo_unico`; índice `cruces_de_zonas_vigentes_idx (parcela_id, tipo_de_zona_id, vigente_desde desc) where estado = 'vigente'`.

**`parcelas.porciones_de_cruces`**: `cruce_id`, `zona_id`, `localidad_id`, `tipo_de_zona_id` (uuid, no nulos) y `porcentaje numeric(5,2)` no nulo.
Llave primaria `porciones_de_cruces_pk (cruce_id, zona_id)`. Las dos llaves foráneas, `porciones_de_cruces_cruce_fk` y `porciones_de_cruces_zona_fk`,
incluyen empresa, localidad y tipo: la base impide cruzar un pante con la válvula en el cruce de cables. `porciones_de_cruces_porcentaje_valido`
(> 0 y ≤ 100). Índice `porciones_de_cruces_zona_idx (zona_id)`. La suma ≤ 100 la revisa el dominio, bajo candado.

### 6.3 Donde diferían los estudios

**Porcentaje, no m²** (E4 pide porcentaje; E6, m²). El mayordomo lo sabe como «casi todo por el 3»; un porcentaje sigue
sirviendo cuando el pante se vuelve a medir, y los m² no; y para pasar costo de pante a cable solo hace falta la proporción. La pantalla
deja escribir la superficie y la convierte.

**Puede sumar menos de 100** (E4 pide 100; E6 y E7, hasta 100). Obligar a 100 hace inventar. Lo que falta sale como «Sin ubicar en cables», y la
pantalla avisa «Falta ubicar el 15 % de este pante». Partes iguales entre tres: 33.34, 33.33 y 33.33; el sobrante va a la primera por código.

**Con vigencia desde el primer día** (E6 la dejaba para después; E4 y E7 la piden). Agregarla luego obligaría a adivinar desde cuándo vale cada
cruce. Cuesta una tabla más y repite el patrón de `mediciones` [C, `parcelas/infraestructura/persistencia/mediciones.restricciones.ts`].
Rige el último con `vigente_desde` ≤ **fecha de la labor**. Un cambio real es otro cruce; un error se anula con motivo y se registra de nuevo. Al anular
vuelve a regir el anterior, y eso **sí** mueve lo ya visto en la otra vista. La ventana lo dice: «Cambia lo que los reportes muestran desde el {fecha}
como traído de los cables. El total no cambia.»

**Ni renglones de dinero en el auxiliar ni reparto con bases vivas** (E7 pide renglones; E6, reparto al leer). Se guarda el **peso** de cada
lugar al anotar la labor y el dinero se reparte al leer:

- El costo real llega después, en una o varias planillas, con reversas. Con renglones de dinero, cada ajuste escribiría uno por lugar (unas 156,000
  filas más al año en la finca de E6 §6) y cambiaría el único del auxiliar.
- Con peso fijo, corregir hoy el área de un pante no mueve los meses pasados de lo anotado **en pantes o en cables**, que es lo que pide el contador al
  hablar de congelar.
- Su cuadre 2 (renglones + sin ubicar = monto) se cumple siempre, porque los renglones salen del monto y no se guardan aparte.
- **Dos columnas todavía usan el área sembrada de hoy:** «Repartido de toda la siembra» y «Desde los cables» (porcentaje × área). El área no tiene vigencia
  hasta CC-15. El contador lo acepta para las labores si el reporte lo dice (§13.1, leyendas).

### 6.4 Casos de uso, permisos y API

Los catálogos se generan con `npm run generar -- recurso`: `tipos-de-zona` de catálogo y `zonas` completo.

| Ruta | Permiso |
|---|---|
| `GET/POST /parcelas/tipos-de-zona`, `PUT/DELETE …/:id`, `POST …/inactivar`, `…/reactivar` | `parcelas.tipos-de-zona.ver/.crear/.editar/.eliminar` |
| `GET/POST /parcelas/zonas`, `PUT/DELETE …/:id`, `POST …/inactivar`, `…/reactivar` | `parcelas.zonas.ver/.crear/.editar/.eliminar` |
| `POST /parcelas/zonas/en-serie { localidadId, tipoDeZonaId, desde, hasta }` («del 1 al 6») | `parcelas.zonas.crear` |
| Excel de cada una (`exportar`, `plantilla`, `importar`): **CC-4x**, antes del primer cliente | `.importar`, `.exportar`, que nacen en ese paso |
| `GET /parcelas/parcelas/:parcelaId/cruces` | `parcelas.zonas.ver` y `parcelas.parcelas.ver` |
| `POST /parcelas/parcelas/:parcelaId/cruces`, `POST …/cruces/:cruceId/anular { motivo }` | `parcelas.cruces.crear`, `parcelas.cruces.anular` |
| Excel de cruces (fecha, pante, tipo, zona, porcentaje, fuente) | `parcelas.cruces.importar`, `parcelas.cruces.exportar` |

En serie: de 1 a 200 a la vez, código con dos dígitos (`C-01`), todo o nada; si un código existe: «Ya existe el cable C-04 en esta finca.»

Errores: `zona_con_registros` «{Tipo} {código} ya se usó en labores o conteos: inactívelo en vez de eliminarlo.»; `cruce_mayor_que_cien` «Los porcentajes de
{parcela} suman {n} %: no pueden pasar de 100.»; `cruce_de_parcela_con_divisiones` «{Parcela} tiene divisiones: anote el cruce en cada una.»;
`cruce_con_fecha_futura` «La fecha no puede ser futura.» Registrar un cruce toma `pg_advisory_xact_lock(hashtextextended('parcelas.cruce:<parcela>:<tipo>', 0))`.

**Privilegios:** nuevo `core/base-datos/restricciones-de-parcelas.ts`. `cruces_de_zonas`: `sin: ['delete']`, solo se actualizan estado, anulación y marcas.
`porciones_de_cruces`: `sin: ['update', 'delete']`. En `null`, a propósito: `tipos_de_zona`, `zonas` y las ocho de hoy (`contratos`, `cuotas_de_renta`,
`mediciones`, `parcelas`, `parcelas_de_contratos`, `parcelas_de_inmuebles`, `tipos_de_parcela`, `usos`).

**RLS:** todas `politicaPorEmpresa()`; `zonas`, `cruces_de_zonas` y `porciones_de_cruces`, además `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')`.

**Auditoría:** eliminar, inactivar y reactivar en `parcelas.tipos-de-zona` y `parcelas.zonas`; crear y anular en `parcelas.cruces`, con el cruce anterior.
`parcelas.cruces` entra a `core.recursos_de_auditoria_permanente` («Mueve el costo por cable de meses ya vistos»).

## 7. Lugares de la labor (CC-6 a CC-8b)

### 7.1 Qué división se propone

En `cultivos.tipos_de_labor`, porque Planilla no puede apuntar a Parcelas:

| Columna | Tipo | Nulo | Valor inicial | Nota |
|---|---|---|---|---|
| `lugar_propuesto` | text | no | `parcela` | `finca`, `siembra`, `parcela`, `zona`: `tipos_de_labor_lugar_valido` |
| `tipo_de_zona_id` | uuid | sí | nulo | `tipos_de_labor_tipo_de_zona_fk (tipo_de_zona_id, empresa_id)`, con índice |
| `permite_otro_lugar` | boolean | no | true | Enlace «Anotar por cable» |
| `dias_entre_vueltas` | smallint | sí | nulo | 1 a 365; nulo = no sale en «Vuelta de labores» |

`tipos_de_labor_zona_de_su_lugar`: `lugar_propuesto = 'zona'` exige `tipo_de_zona_id`. Con `parcela` también se puede llenar: es la otra división que se ofrece.
Los tipos existentes quedan en `parcela` con otro lugar permitido, que es lo de hoy (parcela opcional). La oficina decide; la
propuesta por labor es la de E4 §2. El lugar y la vuelta son **de la labor, no del cultivo**: por eso el corte de banano es una labor aparte del «Corte»
general (§12).

**Qué se copia de la última vez.** Quien trabaja por vueltas avanza: el pante de ayer es justo el que hoy no toca. En papaya, tabaco y milpa se sigue
en el mismo lote. Lo distingue la división, no la labor, así que va en `parcelas.tipos_de_parcela`:

| Columna | Tipo | Nulo | Valor inicial | Nota |
|---|---|---|---|---|
| `se_recorre_por_vueltas` | boolean | no | `false` | «¿La gente avanza de una a otra cada día?» «Pante» viene en sí; lote, tablón y demás, en no |

La siembra se copia siempre. Sus parcelas, solo si ninguna es de un tipo que se recorre por vueltas. Las zonas, nunca.

### 7.2 `cultivos.lugares_de_labor`

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id`, `labor_id`, `ciclo_id`, `localidad_id` | uuid | no | |
| `parcela_id`, `zona_id` | uuid | sí | `lugares_de_labor_un_lugar`: exactamente uno |
| `area_m2` | numeric(14,2) | sí | > 0; «medio pante» |
| `cantidad` | numeric(14,4) | sí | > 0; racimos, sacos, metros |
| `peso` | numeric(18,4) | no | > 0; lo fija el servidor, nunca el cliente |

Con marcas y autoría. Llaves: `lugares_de_labor_labor_fk (labor_id, ciclo_id, empresa_id, localidad_id)` (exige el único nuevo
`labores_id_ciclo_empresa_localidad_unico`), `lugares_de_labor_parcela_del_ciclo_fk (ciclo_id, parcela_id, empresa_id)` a `parcelas_de_ciclos`,
`lugares_de_labor_zona_fk (zona_id, empresa_id, localidad_id)`. Únicos parciales `lugares_de_labor_parcela_unica (labor_id, parcela_id)` y
`lugares_de_labor_zona_unica (labor_id, zona_id)`. Índices `lugares_de_labor_ciclo_parcela_idx (ciclo_id, parcela_id)`, `lugares_de_labor_parcela_idx`,
`lugares_de_labor_zona_idx`, los dos últimos parciales `is not null`. RLS por empresa y localidad. Privilegios: `sin: ['update', 'delete']`.

En `cultivos.labores`: `base_de_lugares text` nulo, `labores_base_de_lugares_valida` (`cantidad`, `superficie`, `partes_iguales`). `labores.parcela_id` **se
conserva** como copia cuando hay un solo lugar y es parcela.

### 7.3 Cómo se fija el peso

Una función pura, `cultivos/dominio/pesos-de-lugares.ts`. La misma base para todos los lugares de la labor, la primera que se pueda:

1. **`cantidad`**, si todos la traen.
2. **`superficie`**, si de todos se sabe. Parcela: `area_m2` si se anotó, o su área sembrada en esa siembra. Zona: `area_m2`, o Σ(porcentaje del cruce × área sembrada de cada
   pante de la siembra), o su superficie informativa.
3. **`partes_iguales`**, peso 1. Solo ocurre con zonas sin medir. El reporte lo dice.

No se reescriben pesos: así un cambio posterior del área o del cruce no mueve el pasado. **Corregir un lugar, su área o su cantidad** es anular la labor y anotar otra.
**Corregir solo la gente** conserva la labor, sus lugares y sus pesos, porque el peso no depende de las personas (lo detalla el otro documento, §10.1).

La cantidad por lugar **solo reparte el costo; nunca cambia un pago**. La única cantidad que sí se paga y sale de los lugares es la del área (§9, punto 8).

### 7.4 Reglas y errores

| Código | Texto |
|---|---|
| `lugares_mezclados` | «Una labor se anota en pantes o en cables, no en los dos. Anote una para cada uno.» (con los nombres de la empresa) |
| `lugar_repetido` | «{Lugar} está dos veces en la misma labor.» |
| `lugar_fuera_de_la_siembra` | «{Parcela} no es de la siembra {código}.» |
| `lugar_no_disponible` | «{Lugar} está inactivo.» |
| `area_del_lugar_mayor` | «En {parcela} hay {área} sembradas: no se pueden trabajar {pedida}.» |
| `lugares_de_varias_siembras` | «Esos lugares son de siembras distintas: anote una labor para cada siembra.» (hasta CC-12) |
| `siembra_por_elegir` | «¿De qué siembra es esta labor?» con las opciones en `detalles` |
| `parcela_con_labores` | «No se puede quitar {parcela}: tiene labores anotadas.» (traduce el choque de la llave al editar o dividir la siembra) |

Máximo 200 lugares por labor. **De qué siembra es:** la dada; si no, la única siembra abierta que contiene todas las parcelas; con zonas, la única abierta con pantes en ese cable según el cruce o, sin
cruce, la única abierta de la finca. Si hay más de una (también con un cultivo asociado), pregunta.

### 7.5 Lo que ya lee la parcela de la labor

Cambian todos en CC-8, que se une a `main` **junto con CC-7**: si un lector se queda atrás, una labor en tres pantes desaparece de él. CC-7 cambia además la orden
`cultivos.registrar_labores_del_dia`, que en el bloque 1 escribe solo `labores.parcela_id`.

| Lector [C] | Cambio |
|---|---|
| `cultivos/infraestructura/persistencia/referencias-de-siembras.drizzle.ts:152-165` (`parcelasConLabores`; lo usan `editar-ciclo.ts:64` y `dividir-ciclo.ts:162`) | También mira `lugares_de_labor` |
| `rentabilidad-por-parcela.sql.ts:69-74` | El costo de una labor con lugares deja de caer en «sin parcela»: entra por el peso. Coordinar con CU-CT-c |
| `consultas-de-reportes-de-campo.drizzle.ts:19` y `consultas-de-labores.drizzle.ts` | Muestran «P-07, P-08 y P-09» |
| `casos-uso/labores/armar-datos-de-labor.ts:122-125` | Pasa a validar lugares |

La API de labores acepta `lugares: [{ parcelaId? , zonaId?, areaM2?, cantidad? }]` y conserva `parcelaId` como atajo de un lugar; mandar los dos es `labor_invalida`. La pantalla «Registrar labor»
(`cliente/src/modulos/cultivos/paginas/RegistrarLabor.vue` [C]) usa el mismo selector del §10.1.

**Migración:** crea el único, las columnas y la tabla, y copia las labores con `parcela_id` a un lugar con peso = área trabajada, o sembrada, y base `superficie`.
Anuladas incluidas, porque su costo y su reversa deben caer en el mismo pante. Se comprueba con un conteo antes y después dentro de la migración.

**Aplicaciones de insumos:** no cambian de forma. Si no traen parcela pero sí `labor_id`, el reporte usa los lugares de esa labor **solo si está vigente**.
Cuando una corrección reemplaza la labor, el otro documento decide si la aplicación pasa a la nueva o se avisa. Mientras apunte a una anulada, cae en
«toda la siembra» y suma a «Insumos por revisar»: nunca se queda en el pante viejo en silencio.

## 8. Conteo de racimos (CC-9, antes del primer cliente)

El representante lo sacó de la demo para hacer espacio (§20). Vuelve antes del primer bananero, porque el dueño pidió que cada empresa elija
entre contar por cable o solo tener el total (E1, 2). Lo anota quien **recibe la fruta**, no el caporal, y durante el día (E4 §4). Por eso no cuelga de
la cosecha, como proponía E6: la cosecha la registra otra persona, exige bodega y puede llegar después.

### 8.1 Una pregunta por empresa

`cultivos.conteos.activos`, apagada: **«¿Cuentan los racimos por cable?»**, con la ayuda «Si solo sabe el total de la empacadora, déjelo en no: el costo por caja
sale para toda la finca». Está en la configuración de Cultivos y en la pantalla de Banano y de Plátano. `cultivos.cultivos.unidad_de_conteo text` nulo solo da la
palabra («racimo»; Banano y Plátano la traen) y dice a qué cultivos les toca. Mientras la pregunta esté en «no», nadie ve el conteo, aunque el cultivo tenga unidad.

### 8.2 Tablas

**`cultivos.conteos_de_fruta`**

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id`, `localidad_id`, `cultivo_id` | uuid | no | Llaves compuestas con empresa |
| `fecha` | date | no | No futura |
| `zona_id`, `parcela_id` | uuid | sí | `conteos_de_fruta_un_lugar`: exactamente uno |
| `cuadrilla_id` | uuid | sí | `conteos_de_fruta_cuadrilla_fk (cuadrilla_id, empresa_id)` a `planilla.cuadrillas` |
| `recibidos` | integer | no | ≥ 0 |
| `rechazados` | integer | no | 0 a `recibidos` |
| `estado` y anulación | | | `restriccionesDeAnulacion('conteos_de_fruta', t)` |

Único parcial `conteos_de_fruta_unico (empresa_id, localidad_id, fecha, cultivo_id, coalesce(zona_id, parcela_id), coalesce(cuadrilla_id, '00000000-0000-0000-0000-000000000000')) where estado = 'vigente'`.
Índices por `(localidad_id, fecha)`, `zona_id`, `parcela_id`, `cuadrilla_id` y `cultivo_id`. RLS por empresa y localidad. Privilegios: `sin: ['delete']`, solo la anulación. La llave a cuadrillas
usa `cuadrillas_id_empresa_unico`, que PL-CU ya trae [R].

**`cultivos.operaciones_idempotentes`**: `empresa_id uuid`, `clave uuid`, `operacion text` (operación y usuario), `huella text` (SHA-256 del cuerpo sin la clave) y `resultado jsonb`, todos no
nulos, más marcas y autoría. Llave primaria `(empresa_id, clave)`; `politicaPorEmpresa()`; privilegios `sin: ['update', 'delete']`. La clave es del **envío**, no del renglón: con la columna que
este diseño ponía en cada conteo, el segundo cable chocaba y no se podía guardar más de uno.

### 8.3 Reglas

- **«Sin contar» es la falta de fila**, y se distingue de cero recibidos.
- **El mismo racimo no se cuenta dos veces:** si el cable ya tiene ese día un conteo sin cuadrilla, no admite otro con cuadrilla, ni al revés. El único no lo ve; lo revisa el dominio con
  `pg_advisory_xact_lock(hashtextextended('cultivos.conteo:<localidad>:<fecha>', 0))`.
- **Los rechazados son dato de gestión: no bajan el pago.** Si la labor se paga solo por racimo aceptado, se configura antes, en la forma de la labor (dictamen del abogado). Ninguna orden lleva este dato a Planilla.
- La cuadrilla se valida entre las que el usuario **ve**: la llave foránea no aplica RLS. Si no la ve, «Esa cuadrilla no existe».
- **Corregir** no pide anular a mano: en la misma transacción se anula el conteo anterior con el motivo «Corregido» y se guarda el nuevo. Pide un motivo escrito solo si corrige otra persona, como en el día de la cuadrilla.

| Ruta | Permiso |
|---|---|
| `GET /cultivos/conteos-de-fruta` | `cultivos.conteos.ver` |
| `POST /cultivos/conteos-de-fruta { claveDeIdempotencia, fecha, localidadId, cultivoId, renglones[] }` | `cultivos.conteos.crear` |
| `PUT /cultivos/conteos-de-fruta/:id { recibidos, rechazados, motivo? }` | `cultivos.conteos.editar` |
| `POST /cultivos/conteos-de-fruta/:id/anular { motivo }` | `cultivos.conteos.anular` |

Es operación: sin Excel. Auditoría al corregir y anular, con el conteo anterior. El `POST` guarda todo o nada; toma primero el candado de la clave. Repetir la clave con el mismo contenido devuelve lo guardado.

| Error | Texto |
|---|---|
| `conteo_repetido` | «Ya hay un conteo del {lugar} para ese día. Ábralo para corregirlo.» |
| `conteo_con_y_sin_cuadrilla` | «El {lugar} ya se contó ese día {sin cuadrilla / por cuadrilla}. Corrija ese conteo.» |
| `clave_con_otro_contenido` (409) | «Este conteo ya se había guardado con otros datos. Ábralo y compare.» |

**Propuesta en el corte:** al anotar una labor `es_cosecha` en cables ya contados ese día, el selector propone esas cantidades. Si el conteo llega después, el peso no cambia solo.

**Cajas por cable (CC-13, antes del primer cliente):** cajas del día en la finca × (recibidos − rechazados) del cable ÷ (recibidos − rechazados) del día, con resto mayor. Siempre «estimado», porque la fruta se mezcla en
la empacadora. Los días sin contar no se reparten, salvo que la empresa encienda `cultivos.centros.repartir_cajas_sin_conteo`; entonces va por superficie con la leyenda «Repartido por superficie: no sirve para comparar cables».

## 9. Lo que se acuerda con «El día de la cuadrilla»

1. **Forma común**, en `core/contratos/cultivos.contratos.ts`: `LugarDeLabor = { tipo: 'parcela' | 'zona'; id: string; areaM2: string | null; cantidad: string | null }`. Planilla la pasa y no la interpreta.
2. **La orden `cultivos.lugares_para_labores` nace en PL-DIA-8a y CC-8 la amplía.** El bloque 1 va antes que el 2, así que no puede esperar a CC-8:

   | | Bloque 1 (PL-DIA-8a) | Lo que suma CC-8 |
   |---|---|---|
   | Datos | `localidadId`, `fecha` | `trabajadorIds[]` opcional |
   | Respuesta | Siembras abiertas (código, nombre, cultivo) y sus parcelas (id, código, sección, área sembrada en m²), y los tipos de labor enlazados | Por parcela, si se recorre por vueltas; zonas activas por tipo; por tipo de labor: lugar propuesto, si permite otro, lugares y fecha de la última vez, y hasta 30 pantes **atrasados** con sus días; por trabajador, los últimos lugares suyos |

   Sin dinero, con el alcance por localidad de quien captura. En el bloque 1 cada labor lleva **ninguna** parcela («toda la siembra») o **una**, que va a `labores.parcela_id`.
3. La orden con que Planilla envía las labores del día trae `lugares` y `cicloId | null`. Cultivos valida con §7.4, fija pesos y guarda en la misma transacción. Si falla una, no se guarda ninguna y el error dice cuál.
4. En `cultivos.labores`, el vínculo a la labor del día admite **varias filas, una por siembra**: único parcial `(labor_del_dia_id, ciclo_id) where estado = 'vigente'`. Sin eso CC-12 no cabe.
5. Trabajo general de la finca: sin siembra ni lugares; no crea labor en Cultivos y su costo sigue el camino de aquel documento hacia la bolsa.
6. **Costo estimado hasta PL-11:** orden `planilla.costo_estimado_de_labores { localidadId, desde, hasta }`. Lo que Cultivos necesita, sumado por labor y sin personas:

   | Campo | Qué trae |
   |---|---|
   | `laborDelDiaId` | La labor |
   | `salarialCentavos` | Pago directo pendiente + complementos (sin el tiempo que cortó la empresa) + séptimo (la suma ÷ el divisor de la empresa; sin él para quien tiene sueldo) |
   | `salarialConIgssCentavos` | La parte de afiliados: solo a ella le toca la cuota patronal |
   | `bonificacionCentavos` | Mensual ÷ 30 × parte del día × (1 + 1 ÷ divisor); con sueldo, sin el descanso |
   | `renglonesPendientes`, `renglonesIncompletos` | Cuántos faltan de aprobar, y cuántos están sin precio o sin cantidad. Con alguno incompleto no hay costo por caja |

   - Las cargas las pone Cultivos con sus factores de hoy, `cultivos.jornales.factor_de_prestaciones` y `…factor_de_cuotas_patronales`: así no se piden dos veces ni Planilla lee configuración ajena.
   - **Lo pendiente se mide por renglón, no por labor.** Una labor puede pagarse en dos planillas; mientras un renglón no esté en una aprobada, su parte sigue como estimada.
   - Responde completo aunque quien consulta no vea todos los grupos de pago; si no, el total cambiaría según quien mire. A cambio, **la función misma comprueba que el usuario ve la localidad** (la expresión de `cultivos.ve_la_localidad` [C],
     escrita en Planilla) y, si no la ve, devuelve cero filas. El mediador no revisa permisos: el de costos lo exige la ruta.
   - Lo mismo vale para el costo real de PL-11b.
7. **«Cada uno en lo suyo».** Una sola tarjeta en pantalla; cada persona manda sus `lugares`. Planilla agrupa por lugares iguales y crea por dentro una tarjeta por grupo; cada una es una labor en Cultivos. La tarjeta suma `orden` compartido y `cada_uno_en_lo_suyo`, para volver a juntarlas en pantalla. Cambia el tope: la orden de Cultivos acepta
   hasta 400 labores por día de cuadrilla, que es el tope de renglones de aquel documento, y sigue el máximo de 200 lugares por labor. Entre pantes de una misma persona, el costo se parte por área.
8. **«La cantidad sale del área del lugar».** Marca de la forma de la labor (en Planilla) para lo que se paga por superficie. La forma guarda `m2_por_unidad`; cantidad = Σ de áreas en m² ÷ `m2_por_unidad`, a dos decimales.
   - Ese factor lo llena el formulario al crear la forma, con la unidad de la empresa. Si se leyera cada vez, cambiar cómo se *muestran* las superficies cambiaría lo que se *paga*.
   - Si alguien no terminó, se corrige el **pante** («No terminó P-08: ¿cuánto hizo?»), no la suma: queda en `areaM2` y sirve a la vez para el pago, el costo y la vuelta a medias.
   - Con una zona, solo si tiene superficie; si no, se escribe.
9. **Trabajo en domingo, descanso o asueto:** no cambia nada aquí. El lugar y el costo se guardan igual; lo que se paga es del otro documento.

**Candados, en este orden:** los de Planilla; siembras por id (el de hoy es `for update`, `cultivos/aplicacion/casos-uso/labores/dependencias-de-labores.ts:45-50` [C]; basta `for share` si la siembra ya está en curso, para que dos caporales no se esperen);
correlativo de labores reservado en bloque con `reservar(clave, fecha, n)` (`core/compartido/infraestructura/correlativos-postgres.ts` [C]), siempre al final. Este documento no agrega candados propios al guardar labores.

## 10. Pantallas

Celular de 360 px, a pleno sol, botones de 48 px. Vocabulario de E8 y del §2. Ninguna guarda datos sin conexión.

### 10.1 Selector de lugares (componente común)

Va en `cliente/src/modulos/core/componentes/`, porque lo usan pantallas de Planilla y de Cultivos y los módulos del cliente no se importan (`eslint.config.js:129-140`, en la raíz [C]). Recibe opciones y `v-model`; no llama a la API.

1. Título según la labor: **«¿En qué pantes?»** o **«¿En qué cables?»**. Nunca las dos listas a la vez.
2. **Pantes y cables no vienen marcados** (el agrónomo corrigió aquí su E4 §5.7). Arriba dice «Ayer: P-01, P-02 y P-03», o la fecha si no fue ayer, con el botón **«Los mismos»**. Una parcela que no se recorre por vueltas (§7.1) sí viene marcada.
3. Cuadrícula de botones con letra y número, `P-07` o `C-12`, siempre en el mismo orden; borde redondo para zonas y cuadrado para parcelas. Con más de 30, primero se toca la sección. Los pantes atrasados en esa labor llevan borde grueso y sus días: `P-14 · 52 d`.
4. Tocar marca y desmarca. «Del… al…»: tocar el primero y el último marca el rango. «Todos» marca la sección.
5. Si la labor lo permite, enlace «Anotar por cable». Al cambiar con algo marcado: «Se quitarán los 3 pantes marcados».
6. «Toda la siembra» siempre está disponible. Mientras no se elija nada, la tarjeta dice **«Falta decir dónde»** y el botón «Toda la siembra» queda a la vista. No se guarda el día con una labor así: se resuelve con un toque y no se adivina.
7. Pie fijo con la confirmación: «Deshije en **3 pantes**: P-07, P-08 y P-09. 4.2 hectáreas». Botón «Listo».
8. «Poner cantidad en cada uno», cerrado de entrada, abre una casilla numérica por lugar, con la ayuda «Solo reparte el costo; no cambia lo que se paga».

**«Cada uno en lo suyo»** (bloque 2). Interruptor en la tarjeta: **«Todos en lo mismo / Cada uno en lo suyo»**. Solo aparece si la siembra tiene dos o más divisiones. Encendido:

- Se toca a la persona y se abre el mismo selector: «¿En qué pantes trabajó Juan?», con «Ayer: P-07 y P-08» y «Los mismos», que son los **suyos**.
- Los pantes que ya tiene otro se ven con sus iniciales y se pueden repetir: dos personas pueden compartir uno.
- El pie cuenta: «Deshije: 18 de 20 con pante. Faltan Juan y Pedro». Si la labor se paga por área, junto a cada nombre sale la suya: «Juan · P-07 y P-08 · 2.9».

Toques: una finca con un solo lote, 0; «Los mismos», 2; tres pantes seguidos, 4. El agrónomo calculó para la bananera de 30 personas y 6 labores, 20 de ellas en pantes propios, unos 170 toques y casi 8 minutos con el diseño anterior, y unos 95 y
4 minutos con este y «Total del grupo». Es cálculo: se mide en PL-DIA-10. Si la finca no tiene divisiones, el paso no aparece. Con una sola división, no se nombra la otra.

### 10.2 Contar racimos (CC-9, antes del primer cliente)

En Campo, botón «Contar racimos», solo si la empresa respondió que sí los cuenta (§8.1) y la finca tiene un cultivo con unidad de conteo. Permiso
`cultivos.conteos.crear`.

1. Fecha de hoy y finca (la última usada). Si la empresa usa cuadrillas, «¿Qué cuadrilla?», opcional.
2. Una fila por cable: `C-05`, **Recibidos** y **Rechazados**, con teclado numérico. Lo que queda en blanco dice «Sin contar».
3. Pie: «500 racimos recibidos, 12 rechazados. 4 cables sin contar.» Botón «Guardar».
4. Lo ya contado ese día sale con su cifra y se corrige ahí mismo, sin anular a mano.
5. Si falla el envío: «No se guardó: no hay conexión. Sus datos siguen aquí.» con «Volver a intentar», que manda la misma clave. Si algo cambió antes de reintentar, la clave es nueva. Salir con datos sin guardar pide confirmación.

### 10.3 Oficina

- **Cables, válvulas y otras divisiones** (menú de Parcelas): lista por finca y tipo, «Crear varios» («del 1 al 6») y su ventana.
- **Ficha del pante → «Cables que lo cruzan»** (CC-11): una fila por cable con porcentaje, «Partes iguales», fecha y si salió del plano o es estimado; historial debajo.
- **Tipo de parcela:** «¿La gente avanza de una a otra cada día?», con la ayuda «Con sí, la pantalla del día muestra lo de ayer, pero no lo marca».
- **Tipo de labor:** «¿Dónde se anota?» (Pantes, Cables, Toda la siembra, Toda la finca), «¿Se puede anotar también por…?» y «Vuelta cada … días». Si se pone el embolse por pante y el corte por cable: «Así, la cuenta de cintas solo sale para
  toda la finca.» (E4 §2)

## 11. Configuración y qué se oculta

| Clave | Módulo | Tipo | Por omisión | Niveles |
|---|---|---|---|---|
| `parcelas.zonas.activas` | Parcelas | sí/no, publica | **no** | empresa |
| `cultivos.conteos.activos` | Cultivos | sí/no, publica | **no** | empresa |
| `cultivos.centros.umbral_de_costo_repartido` | Cultivos | 0 a 100 | **40** | empresa, instalación |
| `cultivos.centros.repartir_cajas_sin_conteo` | Cultivos | sí/no | **no** | empresa, instalación |

No se configuran: el mínimo de 3 personas del §13.2 (si se pudiera bajar, dejaría de proteger salarios) ni que el costo sin cruce salga «sin ubicar».

Con `parcelas.zonas.activas` en no: sin menú de zonas, sin cables en tipos de labor, selector ni reportes. Si se apaga con datos, se deja de capturar y los reportes de meses con zonas las siguen mostrando.

| Situación | Qué pasa |
|---|---|
| Finca sin divisiones, o con un solo lote por siembra (tabaco, milpa, papaya) | No ve selector, «Cada uno en lo suyo», zonas ni conteo; «Vuelta de labores», solo si pone días en alguna labor |
| Solo conoce el total de la empacadora | Con el conteo apagado no ve botón ni columnas de racimos. El costo por caja sale para toda la finca, marcado «provisional» |
| Cultivos apagado | Sin lugares: Planilla anota solo la finca. Parcelas no ofrece zonas, aunque estén activas, porque nadie las usa |
| Planilla apagada | Sin cuadrilla en el conteo, sin «Mano de obra estimada» y con una sola cifra de costo; las labores con tarifa de Cultivos funcionan con lugares |
| Inventarios | Cultivos depende de él; nada que ocultar |
| Contabilidad apagada | Nada cambia: estos reportes no la leen |
| Sin `cultivos.costos.ver` | No ve «Costo por centro»; sí «Vuelta de labores» y racimos |

Ocultar `cultivos.jornales.origen` ya lo hizo CU-JOR [C] (`cultivos/configuracion.ts:24-32`). En una empresa real no se ve ni se elige «De Planilla» hasta unir
PL-11b **y** PL-11c: sin ellos, la siembra queda sin mano de obra y la cosecha entra barata a bodega. Solo la pone la instalación de la demo, desde PL-DIA-8a (`diseno-dia-de-la-cuadrilla.md` §10.3).

## 12. Semillas (CC-3 y CC-6)

- **Tipos de parcela:** suman Sección y Pante. CC-4 marca Pante como «se recorre por vueltas».
- **Banano**, como `plantacion` y con la caja como unidad de cosecha. CC-9 les pone a Banano y a Plátano la palabra «racimo» para contar.
- **Plátano no se toca aquí.** El dueño respondió el 2026-12-23: el que va a durar más de 3 años se **propone como plantación** y cada empresa puede cambiarlo (completa su CU-P27 = c del 2026-12-02, `diseno-cultivos.md` §22.11). Lo
  hace el paso CU-PLAT, antes del primer cliente de plátano.
- **Labores por cultivo, con botón.** En la lista de tipos de labor, «Agregar las labores de…» **banano y plátano**, **tabaco**, **milpa** y **papaya**. No entran a la semilla general: una finca de milpa no debe ver nueve labores de banano.

> **Mandan las listas corregidas por el agrónomo** (`estudios-dia-de-la-cuadrilla/13-labores-por-cultivo-del-agronomo.md`, 2026-12-23): nombres, unidad, forma de pago y vueltas. La tabla de abajo queda como referencia.

| Botón | Crea (lo que ya existe con ese nombre se salta) |
|---|---|
| Banano y plátano | Deshije, Deshoje, Desflore, Embolse, Apuntalado, Drenes, Mantenimiento de cable vía, **Corte de banano** (es cosecha), **Acarreo de banano**, **Empaque**; Resiembra, Fertilización y Control de malezas ya están |
| Tabaco | Trasplante, Aporque, Capado, Deshije de tabaco, Limpia; Corte de hoja y Ensartado ya están |
| Milpa | Limpia, Abonada, Dobla, Tapisca; Picado y ensilado ya está |
| Papaya | Trasplante, Raleo, Deshoje, Limpia; Corte ya está |

- **Corte de banano es una labor aparte.** El único «Corte» de hoy lo comparten todos los cultivos y el lugar se decide por labor: ponerlo en «cable» haría preguntar cables al cortar papaya.
- El botón abre una ventana con la lista marcada; se quita lo que no se quiere. Cada una nace editable, con su rubro y con una **unidad de pago propuesta, sin precio**, en la columna nueva `cultivos.tipos_de_labor.unidad_sugerida text` nula (1 a 30): «caja» en Corte de
  banano, «racimo» en Embolse, por ejemplo. La lee «Traer las labores de Cultivos» del otro documento; Cultivos no paga con ella. `agronomo-guatemala` revisa las listas antes de programar.
- **CC-6 completa las listas** con el lugar y la vuelta, que en CC-3 todavía no tienen columna:

| Labor | Lugar | Vuelta propuesta |
|---|---|---|
| Deshije | Pante | 42 días (pacto de Bananera Guatemalteca Independiente, art. 50) |
| Deshoje, Embolse | Pante | 7 días (práctica) |
| Fertilización | Pante | 30 días (práctica) |
| Control de malezas | Pante | 45 días (práctica) |
| Desflore, Apuntalado, Resiembra, Drenes | Pante | Sin vuelta |
| Corte de banano, Mantenimiento de cable vía | Cable, si la empresa usa zonas; si no, pante | Sin vuelta |
| Acarreo de banano, Empaque | Toda la siembra | Sin vuelta |

  A una labor que **ya existe** no se le cambia nada sin preguntar: la ventana ofrece, sin marcar, «Fertilización ya existe: ponerle vuelta de 30 días», y avisa que valdrá para todos los cultivos que la usen.
- **Ningún tipo de zona sembrado.** Al encender las zonas, la pantalla ofrece «Cable» y «Válvula» como sugerencias de un toque.
- La semilla corre una sola vez y solo en empresas nuevas. Para las que ya existen (hoy, solo demostración) sirve el botón; no se migran catálogos que la empresa ya editó.

**CC-3, hecho (2026-12-23): servidor y pantallas.**

- `cultivos.tipos_de_labor.unidad_sugerida` (migración 0070, 1 a 30 caracteres o nulo). Va en el DTO, el formulario y el Excel («Unidad de pago sugerida»).
  Si al editar no se envía `unidadSugerida`, se conserva; en blanco o `null`, se quita.
- Semillas de empresas nuevas: tipos de parcela Sección y Pante, y el cultivo Banano (plantación, 9 meses, 300 días, 120 meses, «caja», sin rendimiento).
- Listas de tabaco, milpa y papaya (estudio 13): `GET /api/cultivos/tipos-de-labor/sugeridas` (permiso `.crear`) devuelve por lista cada labor con `rubro`,
  `rubroId` (nulo si la empresa no tiene ese rubro activo), `tipoDeLaborId`, `aplicaInsumos`, `esCosecha`, `unidadSugerida`, `marcada` y `estado`
  (`nueva`, `ofrecer_unidad` o `ya_existe`). `POST` a la misma ruta con `{ lista, labores: [nombres], unidades: [nombres] }` devuelve `{ creadas, conUnidad }`;
  `unidades` pide además `.editar`. Todo o nada; repetirlo no duplica.
- Decisiones: «Corte para silo» solo se ofrece con Ganadería (como el destino Silo, MOD-VIS-2). «Ensartado» y «Corte» solo aparecen si la empresa los
  conserva, para ofrecerles la unidad. Si falta el rubro de una labor, no se crea ni se reactiva solo: se pide hacerlo antes.
- Pantallas: en «Tipos de labor», un botón por cultivo (por nombre; solo con `.crear`) abre la ventana con las labores nuevas y sus casillas (rubro, unidad,
  cosecha, insumos; sin rubro, la casilla queda deshabilitada y dice cómo resolverlo), las que ya existen y pueden recibir unidad (sin marcar, solo con
  `.editar`, con el aviso de que vale para todos los cultivos) y las que no se tocan. El botón de enviar dice cuántas; no hay segunda confirmación.
  «Editable» es escoger cuáles y cambiarlas después con «Editar»: en la ventana no se reescriben nombre ni unidad.
- El formulario del tipo de labor tiene «Unidad de pago sugerida» y la tarjeta la muestra si la hay.
- Destinos: el recordatorio del silo y el forraje solo sale si «Silo» o «Forraje verde» está inactivo (se reconocen por su nombre de semilla; si la
  empresa los renombra, no sale). Sigue saliendo sin Ganadería, porque hay quien los vende sin ganado.
- Pendiente: banano y plátano, con lugar y vuelta, son de CC-6. Falta ver las pantallas en el navegador y la revisión de `agronomo-guatemala`.
- Pendientes menores de MOD-VIS-2, cerrados aparte: activar lo de ganado deja `reactivar` en la auditoría por cada registro y activa también el rubro de la
  labor; un artículo inactivo que ya era producto del cultivo no impide guardar los demás; `parcelasDePastoreo` y `cultivosConDestino` tienen prueba con PostgreSQL.

## 13. Reportes (CC-10)

Se suman a `cultivos/aplicacion/reportes/catalogo-de-reportes.ts`, con sus rutas `/cultivos/reportes/<clave>` y `/exportar`, límites e impresión de hoy. La consulta de hoy solo recibe `desde` y `hasta` (`cultivos/http/reportes.esquemas-http.ts` [C]): cada definición podrá
declarar filtros propios (`localidadId`, `cicloId`, `rubroId`, `verPor`, `tipoDeZonaId`); los demás reportes los rechazan.

### 13.1 «Costo por centro» (`costo-por-centro`, con dinero)

**Tres cifras, siempre separadas** (la misma regla en los dos documentos):

| Cifra | Qué es |
|---|---|
| **Costo registrado** | Filas de `costos_del_ciclo` con origen de cargo (`ORIGENES_DE_CARGO` [C]) y `fecha_del_hecho` en el período |
| **Mano de obra estimada, por confirmar** | Lo de Planilla que aún no está en una planilla aprobada, **ya con séptimo, bonificación, prestaciones y cuotas** (§9, punto 6). Se mide por renglón: una labor puede tener una parte registrada y otra estimada |
| **Total con lo estimado** | La suma de las dos |

El pago directo solo sería el 57 % del costo de un jornal al mínimo (Q758.16 de Q1,325.14 por semana): sin las cargas, un pante con planilla aprobada parecería 75 % más caro que otro igual sin aprobar. Trae los complementos, menos el tiempo que cortó la empresa. No trae
las horas extra por revisar ni el trabajo en asueto o descanso. La ayuda lo dice.

- Cada fila con algo estimado lleva la marca «por confirmar».
- **Si faltan los factores** (prestaciones en 0, o cuotas en 0 con afiliados): «A la mano de obra estimada le faltan las prestaciones y las cuotas: pídale los porcentajes a su contador», con el enlace a la configuración, y **no se da costo por caja**.
- Con renglones incompletos (sin precio o sin cantidad): «Faltan precios o cantidades en 2 labores», nunca Q0.00.
- Si para la demo no alcanza el cálculo con cargas, sale el pago directo en renglón aparte, sin sumarlo y sin costo por caja (representante, punto 7).

**De dónde sale el lugar de cada fila:** jornales → lugares de la labor; insumos → `parcela_id`, y si no trae, los de su labor vigente; las demás → `parcela_id` si la trae; si no, «toda la siembra». Los recálculos de insumos siguen a su aplicación. El costo de PL-11 llega con la labor en
`cultivos.costos_de_planilla` y usa los mismos lugares.

**Reparto:** primero se suma cada labor y rubro con sus reversas; después se reparte por peso, en centavos, con resto mayor y desempate por código. El resto mayor se aplica **sobre el valor absoluto y luego se pone el signo**: así una reversa que cae en otro mes resta
en cada pante lo mismo que el original sumó, y la labor anulada da cero.

| Ver por | Filas | Columnas |
|---|---|---|
| **Pante y sección** | Pante; subtotal por sección; «Anotado en cables, sin ubicar en pantes» | Directo · Desde los cables · Repartido de toda la siembra · **Costo registrado** · **Mano de obra estimada** · **Total con lo estimado** · Por {unidad} · Labores sin costo |
| **Cable** (cada tipo de zona) | Cable; «Anotado en pantes, sin ubicar en cables»; «Anotado en otras divisiones»; «Toda la siembra» | Directo · Estimado desde los pantes · **Costo registrado** · **Mano de obra estimada** · **Total con lo estimado** |

Las primeras columnas desglosan solo lo registrado. «Desde los cables» y «Estimado desde los pantes» llegan con CC-11. «Racimos» y «Costo del corte por racimo», con CC-9.

- **«Desde los cables»** necesita cruce: peso = porcentaje × área sembrada **de hoy** de cada pante; el porcentaje sí es el de la fecha de la labor. Sin cruce, todo va a «sin ubicar». No hay costo en dos filas: **las dos vistas suman lo mismo y nunca se suman entre sí.**
- En la vista por cable, «toda la siembra» no se reparte entre cables: sería una estimación sobre otra.
- **Resumen de la finca**, siempre arriba, con las tres cifras: anotado en pantes, una línea por tipo de zona, toda la siembra, gastos generales repartidos (origen `reparto`) y **total**. Fuera del total: «Gastos generales sin repartir al {hasta}» (saldo de la bolsa, `cultivos/infraestructura/persistencia/bolsa-de-la-localidad.drizzle.ts` [C]).
- **Por {unidad}:** en la unidad de la empresa («Por manzana», «Por hectárea»). Filtrado por siembra, área sembrada; sin filtro, superficie útil a `hasta`. Una zona sin superficie ni cruce lo deja en blanco. La superficie promedio del contador es de CC-15.
- **Costo del corte por racimo:** solo los días con conteo; «2 días sin contar no entran».
- **Detalle:** tocar un pante abre su costo **por tipo de labor y rubro**, nunca por labor, día ni persona. Pasa también por el §13.2.

**Costo por caja, «provisional»** (o por la unidad de cosecha). Un renglón **por cultivo**: total con lo estimado de sus siembras **en producción** ÷ lo cosechado del producto principal en el período.

- La formación y los demás cultivos van en líneas aparte, fuera del divisor. En formación: siembras de clase `formacion`, y las `productivo` hasta su primera cosecha.
- Con Q150,000 de costo, Q50,000 de ellos en un lote en formación, y 2,000 cajas: **Q50.00** por caja, no Q75.00.
- No sale si faltan los factores, si hay renglones incompletos o si el cultivo tiene más de un producto principal con unidades distintas.
- En un cultivo anual, si el período empieza después de la siembra: «No incluye lo gastado antes del {desde}».

Una siembra en formación y otra en producción se muestran por separado, nunca repartidas entre sí: ahí el reparto sí es contable (E7 §3).

**Leyendas**

| Cuándo | Texto |
|---|---|
| Siempre | «Información de gestión; no sustituye los estados financieros.» · «Por fecha del trabajo; Contabilidad lo registra en la fecha de la planilla.» |
| Hay mano de obra estimada | «Mano de obra estimada, por confirmar al aprobar la planilla. No trae las horas extra por revisar ni el trabajo en asueto o descanso.» |
| Hay algo repartido de toda la siembra o traído de los cables (hasta CC-15) | «Lo repartido y lo traído de los cables usa el área de hoy: se recalcula si cambia el área o el cruce. El total no cambia.» |
| Zonas sin racimos ni superficie | «Partido en partes iguales: los cables {lista} no tienen racimos ni superficie. No sirve para comparar cables.» |
| Pasa del umbral repartido | «El {n} % de este costo está repartido: tómelo como orientación, no para comparar pantes.» |
| Se juntó mano de obra (§13.2) | «La mano de obra de menos de 3 personas se muestra junta.» |

### 13.2 Mínimo de 3 personas (CC-10c, antes del primer cliente)

`cultivos.costos.ver` abre los totales, y su descripción pasa a decir «Ver el dinero de los ciclos: presupuesto y costos, **incluida la mano de obra**». Pero con un pante, un día y una persona, el costo es su pago. **Sin `planilla.montos.ver`:**

1. Se cuentan las personas distintas (`trabajadores_de_labor.trabajador_id`, solo renglones `vigente`) de la mano de obra de Planilla, registrada y estimada, **de cada lugar donde se anotó** (pante, cable, toda la siembra), antes de repartir o traer nada de otra vista. Si se contara después, la parte
   repartida dejaría sacar el pago con una regla de tres.
2. Donde haya menos de 3, esa mano de obra no se suma a su fila: va junta a **«Mano de obra de grupos pequeños»**. Los insumos, la máquina y lo demás se quedan en su fila.
3. Si aun junta no llega a 3 personas, se le suma la mano de obra de la fila siguiente **de menor monto**, hasta llegar.
4. Si todo el reporte tiene menos de 3, dice **«Reservado»**, no entra en el total y lo aclara una nota.
5. Igual en el detalle por tipo de labor, en la impresión y en el Excel. «Por {unidad}» de una fila afectada dice «sin mano de obra».

El 3 es fijo. Planilla no manda personas: el conteo sale de lo que Cultivos ya guarda. Queda un riesgo menor, comparar dos consultas con fechas distintas, que `seguridad` acepta. **Con «Cada uno en lo suyo» casi todos los pantes tendrán una sola persona**: quien no ve montos encontrará
casi toda la mano de obra junta, y conserva «Vuelta de labores», que no lleva dinero. `seguridad` lo confirma antes de CC-10c (§18).

Para la demo no hace falta: el script usa cuadrillas de 3 o más y no baja el estimado a la labor.

### 13.3 «Vuelta de labores» (`vuelta-de-labores`, sin dinero)

Una fila por pante sembrado y tipo de labor con `dias_entre_vueltas`: última vez, días, vuelta configurada y atraso; los más atrasados primero. «P-14: 52 días sin deshije (vuelta de 42).» Sin ninguna labor, cuenta desde la siembra y lo dice. Una labor por cable cuenta para el cable, no para sus pantes. «Toda la siembra» cuenta para todos.

**Pante a medias.** Si se trabajó menos que el área sembrada, dice «a medias: 0.7 de 1.4» y **la cuenta no se reinicia** hasta completarlo. Se suman las partes hechas dentro de una misma vuelta; al llegar al área sembrada, la fecha es la de la última parte. Una mitad más vieja que
la vuelta ya no cuenta. Es una función pura, `cultivos/dominio/vuelta-de-labores.ts`, sobre las labores que trae una sola consulta; la misma alimenta los atrasados del selector.

Los dos reportes imprimen y exportan, con `cultivos.reportes.ver` y `.exportar`; el primero exige además `cultivos.costos.ver`.

## 14. Volumen

Medido en E6 §6, no repetido aquí: 500 pantes, 60 cables y 500 labores por semana con 6 lugares cada una. Un mes son 13,000 renglones y 0.3 s; un año, 156,000 y 1.0 s sin JIT (3.3 s con JIT); cuatro años, 624,000 y 4.0 s. El tope de 366 días de los reportes deja el peor caso en el año. Con «Cada uno en lo suyo» los
renglones no crecen (cada pante se anota una vez), pero las labores sí: 10 cuadrillas de 20 personas en pantes propios son unas 1,200 por semana en lugar de 500 (cálculo, no medida).
CC-10a mide también ese caso. La consulta corre con
`set local jit = off`, si BD-JIT no lo resolvió antes. CC-10 repite la medición con la consulta definitiva: más de 2 s en un año obliga a revisar índices antes de unir. La superficie cultivable pasa de tres consultas por parcela a una sola.

## 15. Migraciones y convivencia

Los números se asignan al unir, porque hay ramas que chocan. En `integracion-b` ya están Parcelas `0007`, Cultivos hasta `0064` (CU-5de y CU-9d) y Planilla `0095` (R-6) [C]; CU-CT-c pasa a ir desde Cultivos `0065`, y PL-MIN27 y PL-CU, desde Planilla `0096`.

| Orden | Módulo | Migración |
|---|---|---|
| CC-3 | Cultivos | `tipos_de_labor.unidad_sugerida` |
| CC-4 | Parcelas | `tipos_de_zona`, `zonas`; `tipos_de_parcela.se_recorre_por_vueltas` (en sí para «Pante»); permisos |
| CC-6 | Cultivos | Cuatro columnas de `tipos_de_labor` |
| CC-7 | Cultivos | Único y columna de `labores`; `lugares_de_labor` y copia de las existentes, también las del día de la cuadrilla con una parcela |
| CC-9 | Cultivos | `unidad_de_conteo`, `conteos_de_fruta`, `operaciones_idempotentes`; permisos |
| CC-11 | Parcelas | `cruces_de_zonas`, `porciones_de_cruces`; permisos y auditoría permanente |

- **Permisos existentes:** quien tenía `parcelas.parcelas.X` recibe `parcelas.zonas.X` y `parcelas.tipos-de-zona.X`; quien tenía `cultivos.cosechas.crear` y `.anular` recibe los de conteos (`.editar` va a quien tenía los dos). En `core.rol_permisos` **y** `core.usuario_permisos`. Los de importar y exportar, en CC-4x.
- `cultivos/modulo.ts` suma `planilla` a `usaTablasDe` si el otro documento no lo hizo ya. **Planilla no puede sumar `cultivos`:** el migrador rechaza el ciclo (`core/base-datos/migrador.ts:36-62` [C]). El comentario de `planilla/modulo.ts:33-37`, que lo anuncia, se corrige.
- CC-2 y PA-DIV parten de CU-5de, ya unida a `integracion-b`. CC-8 y CC-10, después de CU-CT-c, que reescribe los reportes de rentabilidad.
- **PL-DIA-8a va antes que CC-7 y CC-8**, no después: el bloque 1 se enseña con la siembra completa o un solo lote. CC-7 cambia la orden que PL-DIA-8a dejó.
- CC-1 puede ir ya: solo toca Parcelas y un archivo de Cultivos.
- Activos fijos, Contabilidad, Ganadería y Ventas: sin cambios. `parcelas.zonas` queda disponible para Ganadería, que no la usa hoy.

## 16. Pruebas con cifras

| # | Caso | Resultado |
|---|---|---|
| 1 | Finca con 20 pantes de 5 ha y 6 cables con superficie informativa | 100 ha, con y sin cables |
| 2 | Los nueve casos del §4.1 | Su tabla; el de 88 y 100, con «Faltan 12 ha por dividir» |
| 3 | Terreno de 100 ha con una sección de 20; siembra de 90 en el terreno y otra de 15 en la sección | Rechazo: 105 contra 100. Con 10, pasa |
| 4 | Dos transacciones a la vez en un terreno de 100: 60 en el terreno y 50 en una sección de 50 | Una entra, la otra se rechaza |
| 5 | Contrato 12 del terreno; contrato 15 propio del Lote 3, marzo a junio | Febrero manda el 12; abril, el 15; julio, otra vez el 12 |
| 6 | Contrato del terreno al 10 %; siembra en Lote 1 (6 ha) y tierra propia (4 ha); 1,000 qq | Cuentan 600 qq; renta, 60 qq |
| 7 | Contrato parcial sobre el terreno | No cubre lotes; sale el aviso |
| 8 | Labor de Q100.00 en pantes de 1.4, 1.5 y 1.3 ha | Q33.33, Q35.72 y Q30.95 = Q100.00 |
| 9 | Corte de Q1,000 en cables 5 y 6 con 300 y 200 racimos | Q600 y Q400 |
| 10 | 500 racimos y 450 cajas (factor 0.90) | 270 y 180, «estimado» |
| 11 | Pante 14 con Q4,000 y cruce 60/40 | Cables: Q2,400 y Q1,600 estimado; el total no sube |
| 12 | El mismo pante con cruce 60/25 | Q2,400, Q1,000 y Q600 «sin ubicar» |
| 13 | Cambiar el cruce el 1 de marzo | Febrero igual, al centavo |
| 14 | Q80,000 en pantes, Q25,000 en cables, Q8,000 en riego y Q37,000 de toda la siembra | Q150,000 de costo registrado en el resumen y en cada vista |
| 15 | Q100,000 = Q55,000 pantes + Q15,000 cables + Q30,000 siembra, sin cruce | Por pante: Q85,000 en pantes y Q15,000 sin ubicar. Por cable: Q15,000 en cables, Q55,000 sin ubicar y Q30,000 de siembra |
| 16 | Labor de Q100.00 en los pantes del caso 8, con la reversa en el mes siguiente | −Q33.33, −Q35.72 y −Q30.95: cero en cada pante al sumar los dos meses |
| 17 | Medir de nuevo un pante en abril | Lo anotado en pantes en marzo no cambia. «Desde los cables» y «Repartido» sí pueden, con su leyenda; el total, nunca |
| 18 | Quitar de la siembra un pante con labores | `parcela_con_labores` |
| 19 | Deshije en pante 7 y corte en cable 7, el mismo día | Dos filas distintas; se distinguen en la confirmación |
| 20 | Conteo de seis cables con una clave, enviado dos veces | Seis renglones, una vez. La misma clave con otra cifra: `clave_con_otro_contenido` |
| 21 | Usuario de otra finca; usuario de otra empresa | No ve zonas, cruces, lugares ni conteos |
| 22 | Finca sin divisiones, zonas apagadas | Ninguna pregunta ni menú nuevo |
| 23 | Migrar una labor con `parcela_id` | Un lugar; los reportes dan lo mismo que antes |
| 24 | Seis jornales de Q126.36 sin planilla aprobada, todos afiliados; factores 30.55 y 12.67; Q2,000.00 ya registrados | Estimada: 758.16 + séptimo 126.36 + bonificación 58.33 + cuotas 112.07 + prestaciones 270.22 = **Q1,325.14**. Total con lo estimado: Q3,325.14 |
| 25 | El mismo, con los factores en 0 | Estimada Q942.85, «faltan las cargas», y sin costo por caja |
| 26 | Labor de Q1,200: Q720 en una planilla aprobada y Q480 de otro grupo, pendiente | Registrado con lo de la primera; estimado solo de los Q480; la labor sigue marcada como pendiente |
| 27 | Finca con Q150,000, de ellos Q50,000 de un lote en formación, y 2,000 cajas | **Q50.00** por caja, no Q75.00 |
| 28 | La misma finca, más Q12,000 de milpa y 300 quintales de maíz | Banano, Q50.00 por caja; maíz, Q40.00 por quintal, en otro renglón |
| 29 | Sin permiso de montos: pante A, 1 persona, Q900; B, otra persona, Q700; C, 3 personas, Q1,500; D, 4 personas, Q2,400 | «Mano de obra de grupos pequeños» Q3,100 (A, B y C); D, Q2,400; total Q5,500 |
| 30 | Una semana con dos personas en toda la finca, sin permiso de montos | «Reservado», fuera del total y con su nota |
| 31 | Deshije en 0.7 de un pante de 1.4 y, dos días después, en el resto | «A medias: 0.7 de 1.4»; la vuelta se reinicia el segundo día |
| 32 | Ayer, deshije en P-01 a P-03; hoy se abre la misma labor | Nada marcado, «Ayer: P-01, P-02 y P-03» y «Los mismos». En papaya, el Lote 3 viene marcado |
| 33 | Una tarjeta de deshije, 20 personas, cada una en dos pantes suyos | 20 labores en Cultivos, 40 lugares, una sola tarjeta en pantalla; el área de cada quien sale de sus pantes |
| 34 | Conteo del cable 5 sin cuadrilla y luego otro con la cuadrilla 2, el mismo día; y al revés | El segundo se rechaza |
| 35 | Dos órdenes de costo estimado: de una finca que el usuario no ve y de otra empresa | Cero filas |
| 36 | Empresa en manzanas | Selector, reportes, avisos y cantidad por área en manzanas |

## 17. Pasos

Cada paso es un commit con sus pruebas. Caja chica ya usó `CC-1` a `CC-13`: en commits y en `DONDE-QUEDAMOS.md`, escriba «Cultivos CC-n».

| Id | Qué | Lado | Depende de | Cuándo |
|---|---|---|---|---|
| CC-1 | **Hecho (2026-12-23).** Superficie cultivable sin doble conteo: orden de Parcelas, función pura, aviso de divisiones de más y cambio en Cultivos (§4.1) | Servidor | Ninguno | Demo, bloque 1 |
| CC-2 | **Hecho (2026-12-23).** El terreno y sus divisiones comparten la superficie sembrada; candados de la rama y avisos de Parcelas (§4.2) | Servidor | CC-1, CU-5de | Demo, bloque 1 |
| PA-DIVa | **Hecho (2026-12-23).** Contratos sobre divisiones: regla, órdenes y lecturas de Cultivos (§5.1 a §5.3) | Servidor | CC-2, CU-5de | Demo, bloque 1 |
| PA-DIVb | **Hecho (2026-12-23).** Ficha del contrato con los lotes que cubre, ayudas y avisos (§5.4) | Cliente | PA-DIVa | Demo, bloque 1 |
| CC-3 | **Hecho (2026-12-23); las listas de banano y plátano pasan a CC-6.** Semillas: Sección, Pante, Banano; botones de labores de banano, tabaco, milpa y papaya con su unidad propuesta (§12). Ocultar `cultivos.jornales.origen` ya lo hizo CU-JOR | Servidor y cliente | Ninguno | Demo, bloque 1 |
| CC-4 | Tipos de zona y zonas: tablas, permisos, interruptor, crear en serie, «se recorre por vueltas», privilegios de Parcelas; **sin Excel** (§6) | Servidor | CU-5de | Demo, bloque 2 |
| CC-5 | Pantallas de zonas (§10.3) | Cliente | CC-4 | Demo, bloque 2 |
| CC-6 | Lugar y vuelta en los tipos de labor, con su formulario, y en los botones; **sin Excel** (§7.1, §12) | Servidor y cliente | CC-3, CC-4 | Demo, bloque 2 |
| CC-7 | `lugares_de_labor`: tabla, migración, pesos, reglas, API de labores y orden del día con varios lugares (§7.2 a §7.4) | Servidor | CC-6, PL-DIA-8a | Demo, bloque 2 |
| CC-8 | Lectores que miraban una sola parcela; ampliar `cultivos.lugares_para_labores` con lo último, los atrasados y lo de cada persona; candados (§7.5, §9) | Servidor | CC-7, CU-CT-c | Demo, bloque 2; se une con CC-7 |
| CC-8b | Selector de lugares común, con «Los mismos» y «Cada uno en lo suyo», y su uso en «Registrar labor» (§10.1) | Cliente | CC-8 | Demo, bloque 2 |
| CC-10a | «Costo por centro» con las tres cifras, resumen, costo por caja «provisional» y «Vuelta de labores»; filtros propios y medición (§13, §14) | Servidor | CC-8, PL-DIA-8b (costo estimado con cargas) | Demo, bloque 2 |
| CC-10b | Pantallas e impresión de los dos reportes | Cliente | CC-10a | Demo, bloque 2 |
| CC-1b | Aviso de tierra sin dividir, en la ficha y en el reparto (§4.1) | Servidor y cliente | CC-1 | Primer cliente con Cultivos |
| CC-4x | Excel de tipos de zona y zonas, y columnas nuevas en los de tipos de labor y de parcela | Servidor y cliente | CC-5, CC-6 | Primer cliente con cables o pantes |
| CC-9 | Conteo de racimos: pregunta por empresa, servidor, pantalla y columnas de racimos (§8, §10.2) | Servidor y cliente | CC-10b, PL-CU | Primer cliente con cables o pantes |
| CC-10c | Mínimo de 3 personas y descripción de `cultivos.costos.ver` (§13.2) | Servidor y cliente | CC-10b, `seguridad` (§18) | Primer cliente con Cultivos y Planilla |
| CC-11 | Cruce de zonas con vigencia, su ficha, Excel y las columnas «Desde los cables» y «Estimado desde los pantes» (§6) | Servidor y cliente | CC-10b | Primer cliente con cables o pantes |
| CC-12 | Una labor del día en varias siembras, partida por peso | Servidor | CC-11, enlace del día | Primer bananero |
| CC-13 | Cajas y costo por caja de cada cable, estimados (§8) | Servidor y cliente | CC-9, CC-11 | Primer cliente con cables o pantes |
| CC-14 | Crear pantes en serie, sembrar una sección completa y Excel de siembra en bloque | Servidor y cliente | CC-2 | Primer cliente con cables o pantes |
| CC-18 | Exigir producción esperada y presupuesto antes de la primera cosecha de una siembra `productivo` (E7 §0) | Servidor y cliente | CU-CT-c | Primer cliente con Cultivos |
| CC-15 | Vigencia del área sembrada, superficie promedio y base congelada de «toda la siembra» y de «Desde los cables» | Servidor | CC-10a, CC-11 | Después |
| CC-16 | Zona y varios lugares en asignaciones, aplicaciones y depreciación; bases por cajas y por área fumigada | Servidor y cliente | CC-10a | Después |
| CC-17 | Pante partido o unido (sucesores), baja parcial, presupuesto por actividad, ratio, merma y recobro de cinta | Por planificar | CC-15 | Después |

**CC-1, decisiones al programarlo:**

- El puerto `SuperficieUtilDeLaFinca` de Cultivos sí cambió (§4.1 decía que no): ahora devuelve la superficie y los avisos, para que salgan en la
  propuesta y al registrar el reparto. El cálculo del reparto no cambió, ni los repartos ya guardados.
- El aviso de divisiones de más no sale si en la unidad de la empresa las dos cifras se leen igual (redondeo de medidas).
- En la ficha sale solo en la del terreno, con las medidas de hoy. En el reparto salen todos los terrenos de la finca, uno por aviso.
- Una división activa cuya madre no está a la vista (inactiva) cuenta como raíz.
- En el cliente solo cambian el tipo del código del aviso y la llave de la lista de avisos de la propuesta.

**CC-1, pendiente:** el aviso de tierra sin dividir (CC-1b). En la ficha, los períodos de uso no se heredan: una división sin período sigue
mostrándose sin uso y para sembrarla se le exige el suyo (§4.2); heredar solo sirve para esta cuenta.

**CC-2, decisiones al programarlo:**

- `parcelas.rama_de_parcelas` devuelve los árboles completos (cada parcela con su madre), no «ancestros y descendientes por cada una»: el
  ancestro necesita también a las hermanas. Trae además el nombre, que usan los textos.
- Las parcelas de una misma siembra se suman juntas en su terreno. La reapertura pasa todas al validador de una vez, por la misma razón.
- El texto «entre todas sus divisiones» sale cuando en la suma entra una división, también si el que se pasa es el terreno que se está sembrando,
  y va en la unidad de la empresa. Sin divisiones, el error es el de siempre (en m²).
- Lo ya sembrado dos veces se edita si el ciclo no sube su área en ese terreno ni suma más que en sus fechas de antes. Vale solo en terrenos
  con divisiones.
- La ficha manda `avisos` (`tierra_sembrada_dos_veces`) solo si hay alguno; la pantalla los muestra junto a los del ciclo. Si el terreno no está
  sembrado y son sus divisiones las que suman de más, el texto lo dice así.
- Al cambiar una medida se revisa la parcela con todo lo que tiene debajo. `parcela_por_inactivar` y `parcela_por_eliminar` siguen mirando la
  parcela exacta: Parcelas ya rechaza inactivar un terreno con divisiones activas (una inactiva no tiene siembras abiertas) y eliminar uno con
  divisiones, así que revisar la rama ahí no se alcanzaría nunca.

**CC-2, correcciones de la revisión:**

- Lo que ocupa un terreno en un rango es la mayor ocupación simultánea, no la suma de todo lo que se cruza con el rango: el relevo en un
  lote ya no bloquea ni avisa en falso la siembra del lote vecino. Vale al sembrar, en la ficha y al cambiar una medida.
- Cuando en la suma entran divisiones se admite de más una centésima de m² por parte sumada: es el redondeo de las medidas. Sin divisiones
  la comparación sigue exacta.

**CC-2, pendiente:** dividir un ciclo cuya tierra ya estaba sembrada dos veces se rechaza, aunque no suba el área total (no hay datos así: se
sembraría solo por fuera de estas reglas o bajando antes una medida).

**PA-DIVa, decisiones al programarlo:**

- Parcelas resuelve todo §5.1 al consultar (`dominio/contratos-de-la-rama.ts`): `cubiertas` incluye también los días en que nadie rige y
  manda el último que venció. Cultivos ya no decide quién manda: cuenta la cosecha si el contrato manda ese día y avisa si ya no regía.
- Un contrato en dinero (o sin renta) tapa a los de más arriba, pero no le quita a la renta en especie **de su mismo nivel** la cosecha que
  cae después de vencida. Sin eso cambiaba el cierre de quien no divide sus parcelas.
- `divisiones` del contrato trae además `activa` y `madreSuperficieUtilM2`, y lista también las inactivas: una renta ya devengada en una
  división que después se inactivó sigue teniendo sustento. Para la mezcla de ciclo y bolsa solo cuentan las activas; queda «sin dividir»
  lo que la madre medida tenga de más sobre la suma de sus hijas (con una centésima de m² por hija de redondeo).
- El tope del porcentaje al devengar suma las parcelas en que el contrato manda algún día entre la siembra y el cierre: así el contrato del
  terreno no cuenta el lote cuyo contrato propio cubre toda la siembra. El cierre sigue contando día por día.
- Lo de servidor de §5.4 se programó aquí, porque PA-DIVb es solo de cliente: los tres avisos (los de contrato van en `avisos` de la ficha;
  el de la siembra, en los avisos de sus costos con el código `contrato_en_una_division`) y `divisiones` en la ficha del contrato, cada una
  con `mandaOtro: { contratoId, numero, hasta } | null`. Orden nueva `parcelas.contratos_de_divisiones`. Sin migraciones ni permisos.
- El aviso de la siembra en el terreno sale con cualquier contrato vigente con renta (no aparcería) sobre una de sus divisiones.

**PA-DIVa, pendiente:**

- PA-DIVb: la pantalla de «Renta en especie» ofrece solo los ciclos que tienen una parcela escrita en el contrato
  (`composables/renta/opciones-de-renta.ts`); debe sumar las de `divisiones`. Sin eso, el aviso de una siembra en lotes lleva a una
  pantalla que no la ofrece.
- Con siembra en el terreno entero, la renta del contrato de una división no se puede devengar en ese ciclo (§5.3 solo mira hacia abajo): el
  aviso dice que se revise; se anota sembrando por lotes o asignando el costo a mano.
- El devengo a mano mira si el ciclo tiene tierra del contrato (parcelas o divisiones), no si ese mes manda en ella: se puede registrar la
  renta del terreno en un lote con contrato propio. El cierre en porcentaje sí lo cuenta por día.

**PA-DIVb, decisiones al programarlo:**

- La ficha titula «Lotes que cubre» solo si el contrato tiene divisiones; sin ellas sigue «Parcelas que cubre». La división con contrato
  propio muestra «Manda el contrato {n} hasta el {fecha}» con enlace a ese contrato; las demás, «Incluido».
- La ayuda del formulario sale solo en un contrato recibido y si la localidad tiene alguna parcela dividida. Para eso el catálogo de
  contratos trae `parcelaMadreId`.
- «Renta en especie» pide la ficha del contrato elegido y ofrece también las siembras de sus divisiones. Antes de guardar dice en qué lotes de la
  siembra manda hoy otro contrato; al guardar, el servidor avisa por el mes anotado (`lote_con_otro_contrato`). Ninguno bloquea.
- Un aviso por contrato: «Pante 3 y 2 más». `parcelas.contratos_de_divisiones` devuelve `parcelaNombres`, y cada división de un contrato trae
  `nombre`.
- «Ocultar» del aviso `contrato_en_una_division` (que ahora trae `contratoId`) se recuerda en el navegador, por usuario, siembra y contrato, y se
  puede volver a mostrar. No pide tabla ni migración.
- Sin permisos ni migraciones.

- Corrección de la revisión: la pestaña «Contratos» de una división muestra también los contratos de sus terrenos de arriba que la cubren
  (`GET /parcelas/contratos/que-cubren/:parcelaId`, con cuál manda hoy); «Renta en especie» vuelve a pedir los lotes en cada apertura y, si
  no llegan, lo dice con «Reintentar» en vez de «No hay ciclos».

**PA-DIVb, pendiente:** revisar las pantallas en el navegador y con `agronomo-guatemala`; el aviso oculto no pasa de un dispositivo a otro;
con siembra en el terreno entero sigue sin poder anotarse ahí la renta del contrato de una división (PA-DIVa).

**Si hay que recortar:** primero el recibo con detalle (del otro documento), luego el costo por caja y, solo si el dueño lo acepta, el bloque 2 completo. «Vuelta de labores» no se recorta suelta: cuesta poco y es lo que más convence a un bananero.
CC-10c sin CC-10 no tiene sentido: si el bloque 2 pasa a una segunda vuelta, se mueve con él.

**Guion de la demo bananera:** lo siembra el script, con unidad en hectáreas, 20 pantes, 6 cables numerados aparte, los factores de prestaciones y cuotas llenos, cuadrillas de 3 o más, producción esperada y presupuesto (sin los dos, el primer corte carga toda la formación, E7 §0; el
script lo cubre y exigirlo en la aplicación es CC-18), y sin cruce ni racimos, que no se mencionan. **Una siembra por finca.** Evita domingos, el 1 de enero y sábados de medio día.

CC-12 no cabe en la demo porque una labor solo admite medios jornales (`labores_jornales_en_medios` [C]): partir un día entre dos siembras exige que el enlace con Planilla relaje esa regla. Es obligatorio antes del primer bananero: lo usual es sembrar por sección o por fecha, y
entonces un cable cruza dos siembras.

### 17.1 Lista única de pasos, por olas

Es **la misma lista en los dos documentos** (este y `diseno-dia-de-la-cuadrilla.md`): si cambia, se cambia en ambos. Sale de la última lectura (estudio 12, D) y manda sobre
cualquier otro orden escrito aquí. Los pasos de una misma ola van en paralelo sin compartir archivos, salvo lo anotado. Siempre se unen de uno en uno, porque chocan las migraciones y su índice,
`modulo.ts` y `configuracion`.

**Demo, bloque 1 (finca, comercio y oficina)**

| Ola | Pasos | Cuidado |
|---|---|---|
| 0. Unir | PL-CU (con `encargado_obligatorio` en `false` y los nombres de menú), PL-MIN27, CU-CT-c | CU-CT-c reescribe el cierre de siembra: va antes de 8a y 8b. PL-MIN27 trae Planilla `0095`, que ya ocupó R-6: se renumera. CU-5de, CU-9d, CU-JOR y R-6 ya están en `integracion-b` |
| 1 | **PL-DIA-1** · **CC-1** · **CC-3** | MOD-VIS-2 también toca menú y configuración de Cultivos: unir antes o después de CC-3, no a la vez |
| 2 | **PL-DIA-2a** · **PL-DIA-3** · **CC-2** | 1, 2a y 2b tocan el motor: nunca a la vez |
| 3 | **PL-DIA-2b** · **PL-DIA-4** · **PL-DIA-5a** · **PA-DIVa** | Unir 2b antes de 5b: las dos tocan aprobar la planilla |
| 4 | **PL-DIA-5b** (se une con 5a) · **PA-DIVb** | CU-5dec toca la misma ficha de contrato que PA-DIVb |
| 5 | **PL-DIA-6a** · **PL-DIA-6b** · **PL-DIA-7a** · **PL-DIA-11** (primera en recortarse) | 6a y 6b comparten rutas, controlador y repositorio del día: unir 6a primero |
| 6 | **PL-DIA-7b** · **PL-DIA-8a** | Cliente y servidor |
| 7 | **PL-DIA-8b** | Después de PA-DIVa: las dos tocan el cierre |
| 8 | **PL-DIA-9** | |
| 9 | **PL-DIA-10**: medir y revisar con el agrónomo | |

**Camino más largo:** PL-CU → 1 → 2a → 5a → 5b → 6a → 8a → 8b → 9 → 10.

**Demo, bloque 2 (bananera; segunda vuelta, decidido por el dueño el 2026-12-23)**

| Orden | Pasos | Cuidado |
|---|---|---|
| 1 | **CC-4** | Puede adelantarse desde la ola 1: solo Parcelas |
| 2 | **CC-5** · **CC-6** | CC-6 no a la vez que CC-3 ni PL-DIA-8a: misma tabla `tipos_de_labor` |
| 3 | **CC-7** y luego **CC-8**, unidas juntas | Necesitan PL-DIA-8a; se hacen después de PL-DIA-8b, que toca lo mismo |
| 4 | **CC-8b** · **CC-10a** | CC-10a necesita PL-DIA-8b |
| 5 | **CC-10b** · **PL-DIA-9b** | 9b, después de PL-DIA-10 |

**Obligatorio antes del primer cliente**

| Para quién | Pasos |
|---|---|
| Todo cliente con Planilla | En serie, por el motor: PL-DIA-14 → PL-DIA-13 → PL-ASU → PL-DIA-20. PL-DIA-11, si se recortó. En paralelo: PL-DIA-12, 18 y 21. Uno tras otro, por la pantalla y los precios: PL-DIA-19 y 15 |
| Con jornaleros afiliados | PL-IGSS-MIN |
| Con Cultivos y Planilla | PL-JC. PL-11a → 11b → 11c (después de PL-DIA-11). CC-10c, tras la respuesta de `seguridad` |
| Con Cultivos | CC-1b, CC-18, y CU-TXT al final, porque toca todos los textos |
| Con cables o pantes | CC-4x · CC-14 · CC-9 → CC-11 (las dos tocan «Costo por centro») → CC-13. CC-12, después de CC-11 y antes del primer bananero |

**Después:** PL-DIA-16, 17 y 22; CC-15 → CC-17; CC-16.

## 18. Preguntas

Las de `agronomo-guatemala`, `contador-guatemala`, `seguridad` y `representante-del-usuario` quedaron respondidas (§20). De los cuatro puntos que el representante escaló al dueño, tres tocan este documento; el otro, el complemento al
mínimo de quien cobra solo por jornal, está en `diseno-dia-de-la-cuadrilla.md` §18. Siguen abiertas:

| Para | Pregunta | Recomendación | ¿Frena? |
|---|---|---|---|
| Dueño | ¿La primera demo espera a cables y pantes? | Ver primero el bloque 1 y mostrar cables y pantes en una segunda vuelta, antes de enseñarlo a un bananero | No: el bloque 1 hace falta en los dos casos |
| Dueño | ¿Puede conseguir la hoja real de un día de una bananera, la del caporal y la de la empacadora, y un caporal por 20 minutos? | Sí, tapando nombres y DPI. Dirá si cada quien tiene sus pantes y si el corte se paga por total | No; si no se consigue, sigue lo que dijo el agrónomo |
| Dueño | ¿El plátano que dura más de 3 años viene propuesto como plantación? | **Respondida (2026-12-23): sí**, y cada empresa puede cambiarlo | No |
| `seguridad` | Con «Cada uno en lo suyo», ¿se acepta que quien no ve montos encuentre casi toda la mano de obra en «grupos pequeños»? Y si el reporte dice «Reservado», ¿la ficha de la siembra puede seguir dando el total, que deja calcularlo por resta? | Sí a la primera. En la segunda, que la ficha diga también «Reservado» cuando la siembra tenga menos de 3 personas | Solo a CC-10c |
| `agronomo-guatemala` | Las listas del §12: ¿faltan o sobran labores de tabaco, milpa y papaya, y qué unidad de pago se propone en cada una? | Revisarlas antes de CC-3 | Solo a los botones de esos tres; si se atrasan, los siembra el guion |

## 19. Sin comprobar

- Los tiempos del §14 son de E6 y con otra consulta; las 1,200 labores por semana y los toques del §10.1 son cálculos.
- Los archivos de CU-5de, CU-CT-c, CU-9d y PL-CU se leyeron en sus ramas; las líneas pueden moverse al unir. CU-5de y CU-9d ya están en `integracion-b`: lo marcado [R] de ellas se vuelve a mirar al programar.
- El 1 % del §4.1 y la marca «se recorre por vueltas» son la forma que propone este diseño para dos hallazgos del agrónomo: que la vea al revisar pantallas.
- El otro documento se corrigió a la vez que este. La última lectura (estudio 12) los cotejó y sus correcciones ya están aquí: `salarialCentavos` y `bonificacionCentavos`, `renglonesIncompletos` y PL-DIA-8a (§9), `orden` y `cada_uno_en_lo_suyo` (§9, 7), `m2_por_unidad` (§9, 8), `falta_el_lugar` (§2), lo que el
  estimado no trae (§13.1), solo renglones `vigente` (§13.2) y CU-JOR (§11). Si vuelven a diferir en el enlace o en el costo estimado, manda el otro, que es su dueño.

## 20. Dictámenes y respuesta (2026-12-23)

Extractos de lo que toca a este documento («[…]» marca lo omitido); lo del pago y la captura está en `diseno-dia-de-la-cuadrilla.md`.

### 20.1 Dictamen de `agronomo-guatemala`: correcto con ajustes

> La base calza con el trabajo de campo: primero la labor y luego la gente, precios puestos antes por la oficina, cables aparte de los pantes y sin sumar tierra, y corregir sin anular a mano. **La finca de tabaco, milpa y papaya cumple la meta de 3 minutos. La bananera no**, mientras cada trabajador con sus
> propios pantes pida una tarjeta. Solo leí código y diseños; los tiempos son cálculos a 2 s por toque y 5 s por cantidad, no mediciones.
>
> | Recorrido con 30 personas | Toques | Tiempo calculado |
> |---|---|---|
> | […] | | |
> | Bananera, 6 labores, 20 personas en pantes propios, como está | Unos 170 | Casi 8 min |
> | La misma, con «Cada uno en lo suyo» y «Total del grupo» | Unos 95 | Unos 4 min |
>
> […] 5\. «Cada uno en lo suyo»: pantes por persona en una sola tarjeta, y la cantidad por área sale del pante.
> 6\. Pantes y cables no vienen marcados: se muestra lo de ayer y un botón «Los mismos». Corrige E4 §5.7.
>
> **Para recortar la demo:** salen primero el Excel de labores y de zonas y el conteo de racimos. «Vuelta de labores» se queda: cuesta poco y es lo que más convence a un bananero. No conviene quitar el enlace con Cultivos si se enseña a una finca.
>
> | Pregunta | Respuesta |
> |---|---|
> | Centros 1: ¿lo no dividido sigue contando? | Sí, con aviso si sobra tierra: pueden ser caminos o drenes |
> | Centros 2: ¿cruce que suma menos de 100 %? | Sí, con «sin ubicar» |
> | Centros 3: ¿partes iguales entre cables sin medida? | Sí, con su leyenda y sin usarlo para comparar cables |
> | Centros 4: ¿siembra por finca, sección o fecha? | Lo usual es por sección o por fecha de siembra, así que un cable cruza dos siembras. En la demo, una por finca; CC-12 es obligatorio antes del primer bananero |
> | Centros 5: ¿vueltas sugeridas? | Deshije, 42 días (pacto BGI, art. 50). Lo demás es práctica: deshoje y embolse, 7; fertilización, 30; malezas, 45. Se sugieren y no se dan por fijas |
>
> **Buena práctica con fuente:** pacto de Frutera del Motagua 2011-2014, arts. 32 y 37, en [wageindicator.org](https://wageindicator.org/es-gt/trabajo-en-guatemala/convenios-colectivos/pacto-colectivo-de-condiciones-de-trabajo-celebrado-entre-la-empresa-frutera-del-motagua-sociedad-anonima-y-el-sindicato-de-trabajadores-bananeros-de-izabal-sitrabi-2011-2014/).
> **Práctica u opinión mía, sin fuente:** pantes propios por trabajador, gente no llamada, dos fincas en un día y vueltas distintas del deshije.

### 20.2 Dictamen de `abogado-laboral-guatemala`: correcto con ajustes

> […] **Centros de costo:** sin objeción laboral. Conviene escribir que los racimos rechazados no bajan el pago.

### 20.3 Dictamen de `contador-guatemala`: correcto con ajustes

> Solo leí documentos y código; no corrí pruebas. La base es buena: el costo se guarda una vez y se mira por pante o por cable, Contabilidad no lleva pantes, el precio se copia al guardar y el complemento entra antes del séptimo.
>
> | Tema | Resultado |
> |---|---|
> | Reparto al centavo por pante, cable y finca (centros §16, casos 8 a 12, 14 y 15) | Correcto: Q33.33 + Q35.72 + Q30.95 = Q100.00; las dos vistas suman lo mismo |
> | Superficie útil (centros §4.1, seis casos) | Correcto. Con Q100,000 de bolsa, hoy Q50,000 van a gasto por error; después, Q0 |
> | Renta sobre divisiones (centros §16, caso 6) | Correcto: 600 qq y renta de 60 qq |
>
> […] 2\. **El estimado no se mezcla con el costo registrado.** Los dos diseños se contradicen. El pago directo es solo el 57 % del costo de un jornal al mínimo (Q758.16 de Q1,325.14 por semana, con cuotas y prestaciones). Se muestra aparte o ya con sus cargas. Se decide antes de la demo.
> […] 4\. **Lo pendiente se mide por renglón, no por labor.** Una labor puede pagarse en dos planillas; con la primera ya parecería completa y dejaría cerrar la siembra. Antes del primer cliente.
>
> **Respuestas a lo que se me preguntó:** el peso fijo se acepta para las labores; el costo por caja puede salir en la demo como «provisional» solo con siembras en producción y mano de obra con cargas.

### 20.4 Dictamen de `seguridad`: correcto con ajustes

> Se revisó leyendo el diseño y el código, sin correr pruebas. No se encontró acceso a datos de otra empresa: las tablas nuevas llevan RLS por empresa y, donde toca, por localidad y grupo, con llaves compuestas […].
>
> **Se corrige antes de programar el paso que lo toca:** […] (3) el costo estimado no se muestra en la labor sin `planilla.montos.ver`.
>
> *Centros, §18, seguridad 1:* el permiso solo no basta; sin `planilla.montos.ver`, la mano de obra de menos de 3 personas se junta con otra. *Centros, §18, seguridad 2:* se acepta que la función responda completo por ser agregado, si ella misma comprueba que el usuario ve la localidad.
>
> **Para la demo:** […] la comprobación de localidad y la clave del conteo. **Antes del primer cliente:** el mínimo de 3 personas […].
>
> **Fuentes:** [OWASP API1:2023](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/); [OWASP API3:2023](https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/); [PostgreSQL, `CREATE FUNCTION`](https://www.postgresql.org/docs/current/sql-createfunction.html); [BLS, supresión de
> celdas pequeñas en datos de salarios](https://www.bls.gov/osmr/research-papers/2004/pdf/st040100.pdf). Se consultaron por los resultados del buscador, sin abrir los documentos completos; el mínimo de 3 es una recomendación de esta revisión, no una exigencia legal.

La clave del conteo se arregla con CC-9, que ya no es de la demo.

### 20.5 Respuesta del representante del usuario (2026-12-23), extracto

El dueño puede revisarla y cambiarla. Sale de sus respuestas del 2026-12-23 (estudio 1), de los dos diseños y de los cuatro dictámenes. Los hallazgos de gravedad alta se adoptan como están. «Demo» quiere decir antes de la demo; «cliente», obligatorio antes del primer cliente al que le toque.

| # | Pregunta | Decisión y motivo | ¿Configurable? | Cuándo |
|---|---|---|---|---|
| 3 | ¿«Cada uno en lo suyo»? | **Entra, junto con pantes y cables.** Sin él, el caporal de una bananera tarda casi 8 minutos y la meta es de 3 a 5 | Es una opción de la tarjeta. No se ve si la finca no tiene divisiones | Demo, bloque 2 |
| 4 | ¿Qué sale para hacerles espacio? | **Los Excel de labores y precios y de zonas, y el conteo de racimos (CC-9).** Todo vuelve antes del cliente: el dueño pidió que cada empresa elija entre racimos por cable o solo el total | Conteo: «¿Cuentan los racimos por cable?», por empresa, apagado | Cliente |
| 7 | ¿Mano de obra estimada con cargas o solo el pago directo? | **Con cargas**, marcada «por confirmar». Se muestran tres cifras: costo registrado, mano de obra estimada y total con lo estimado. Solo así sale el costo por caja | Se reutilizan los dos factores de `cultivos.jornales`, para no pedirlos dos veces. Si están en 0, la pantalla dice que faltan las cargas y no da costo por caja | Demo. Si no alcanza: pago directo en renglón aparte, sin sumarlo y sin costo por caja |
| 9 | ¿«De Planilla» bloqueada en empresas reales? | **Sí, hasta unir PL-11b y PL-11c.** No se ve ni se elige; solo la activa el guion de la demo | Fijo mientras falte. Después, por empresa y con fecha | Demo |
| 10 | Mano de obra de menos de 3 personas, sin permiso de montos | **Se junta en «Mano de obra de grupos pequeños».** El dueño y la oficina, con su permiso, ven todo | Fijo en 3: si se pudiera bajar, dejaría de proteger salarios | Cliente. En la demo, el estimado no sale en la labor |
| 12 | Aviso de «demasiado costo repartido» | **Desde 40 %.** Solo avisa | Sí: empresa e instalación | Demo, bloque 2 |
| 13 | Costo sin cruce entre cable y pante | **«Sin ubicar».** No se inventa una precisión que nadie midió | Fijo. Quien quiera repartirlo registra el cruce, que tiene «Partes iguales» | Demo, bloque 2 |
| 14 | Zonas (cable, válvula, motor) | **Apagadas.** Quien no las usa no las ve | `parcelas.zonas.activas`, por empresa | Demo, bloque 2 |
| 15 | Labores de banano y plátano con botón | **Sí**, con «Corte de banano» aparte del «Corte» general. Botones iguales para tabaco, milpa y papaya, que son los cultivos de la finca de referencia | Cada botón crea solo lo que falta, editable y sin precio | Banano: demo. Los otros: demo si solo son listas; si no, los siembra el guion y quedan para cliente |
| 16 | ¿«Siembra» o «ciclo»? | **«Siembra», en todo Cultivos y de una sola vez, en CU-TXT.** Mientras tanto, las pantallas nuevas muestran el nombre («Papaya 2026»). El Excel acepta también los títulos viejos | Fijo: es un texto | Cliente (CU-TXT) |

**De los especialistas, se adopta:** terreno dividido en parte (la cuenta, demo; el aviso, cliente); cruce que suma menos de 100 % (cliente, CC-11); cables sin racimos ni superficie en partes iguales (demo, bloque 2); una siembra por finca en la demo y CC-12 antes del primer bananero; días entre vueltas; peso fijo y
reparto al leer, con «Toda la siembra» y «Desde los cables» sobre el área de hoy y dicho en el reporte; costo por caja «provisional» solo con siembras en producción de ese cultivo y mano de obra con cargas; el estimado de una labor exige `cultivos.costos.ver` y `planilla.montos.ver` y se quita de la demo; el costo
estimado completo por finca, si la función comprueba que el usuario ve esa finca.

**Choques.** «Cada uno en lo suyo» contra el mínimo de 3 personas: manda `seguridad`; quien no ve montos conserva «Vuelta de labores», y `seguridad` confirma el caso. Los dos diseños se contradecían sobre sumar el estimado: rige el punto 7 y se escribe igual en ambos.

**Orden:** bloque 1, CC-1, CC-2, PA-DIV y CC-3; bloque 2, CC-4 a CC-8b sin Excel, «Cada uno en lo suyo», CC-10a y CC-10b. Antes del primer cliente: con cables y pantes, CC-9, CC-11 a CC-14 y Excel de zonas; con Cultivos, CC-18 y CU-TXT. Después, CC-15 a CC-17.

**Escala al dueño** cuatro puntos: los tres del §18 y el complemento al mínimo de quien cobra solo por jornal, que es del otro documento.

### 20.6 Qué se hizo con cada hallazgo

| De | Hallazgo | Dónde quedó |
|---|---|---|
| Agrónomo | «Cada uno en lo suyo» y cantidad por área | §9 (7 y 8), §10.1, CC-8b. **Con un ajuste:** la forma de la labor guarda el factor `m2_por_unidad`; si se leyera la unidad de mostrar, cambiar una preferencia de pantalla cambiaría pagos ya pactados |
| Agrónomo | Pantes y cables sin marcar | §7.1, §10.1. La diferencia con el lote la da el tipo de parcela |
| Agrónomo | Unidad de la empresa | §2, §10.1, §13 |
| Agrónomo | «Da lo mismo que contar hojas» y aviso de tierra sin dividir | §4.1, CC-1b |
| Agrónomo | Labores de banano, tabaco, milpa y papaya | §12 |
| Agrónomo | «Siembra» o «ciclo» | §2 |
| Agrónomo | Conteo: pregunta clara, sin contar dos veces, corregir sin anular | §8 |
| Agrónomo | Pante a medias | §13.3 |
| Agrónomo | Insumos ligados a una labor corregida | §7.3 y §7.5; el traslado es del otro documento |
| Abogado | Rechazados no bajan el pago | §8.3 |
| Contador | Tres cifras y cargas; pendiente por renglón | §9 (6), §13.1, casos 24 a 26 |
| Contador | Costo por caja solo en producción y por cultivo | §13.1, casos 27 y 28 |
| Contador | «Desde los cables» usa área viva; anular un cruce mueve meses; signo del resto mayor | §6.3, §13.1, casos 16 y 17. **Se marcó la columna** en vez de guardar el área con cada cruce: así lo decidió el representante, y CC-15 la congela |
| Contador | «De Planilla» bloqueada; fecha del trabajo contra fecha de la planilla | §11, §13.1 |
| Seguridad | Mínimo de 3 personas | §13.2, CC-10c. **Con una precisión:** se cuenta en el lugar donde se anotó, antes de repartir; después, la parte repartida dejaría calcular el pago |
| Seguridad | La función comprueba la localidad | §9 (6), caso 35 |
| Seguridad | Clave del conteo y cuadrilla a la vista | §8.2, §8.3, caso 20 |
| Seguridad | Estimado en la labor | §13.2: no baja a la labor |

No se rechazó ningún hallazgo de este documento.
