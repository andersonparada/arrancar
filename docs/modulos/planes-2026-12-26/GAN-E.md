# GAN-E

## Decisión del representante

# GAN-E: respuesta del representante del dueño (2026-12-26)

**Nada se escala.** El plan respeta lo que el dueño ya decidió: GP-17 = a, GP-18 = c, GP-19 = a y GP-20 = a (`diseno-ganaderia.md` §22.12). Se aprueba con los ajustes de abajo.

**Comprobado en el código** (solo lectura)
- `ESPECIES_DE_LA_FASE_1` es a la vez lo permitido y el valor por omisión.
- `aplicaciones.animal_id` es `not null`.
- `SalidasDelHato.anular` termina sin auditoría ni evento si la baja no tiene animal.
- `AnularCompra` compara filas de animales contra cabezas.
- El conteo guarda siempre `loteId: null`.
- El servicio solo exige que el padre sea macho.
- El retiro toma en silencio los días del producto.
- El arete es obligatorio salvo en nacimientos.
- La última migración es la `0026`.

## Alcance
- **Primera entrega: solo E-a** (E-a1, E-a2 y E-a3): ovejas, cabras, caballos, burros y mulas por animal. Se publica junta, no por partes.
- **Segunda: E-b1 a E-b8**, con las pantallas al final. E-b9 (instalaciones) cierra el bloque.
- **Tercera: E-c** (cerdos y aves). **Después:** registro diario con huevos, y luego camadas de cerda.
- **Prioridad:** «Después» en la lista de la primera finca. El dueño aceptó ese recorte el 2026-12-24 y GAN-E no está en ella. No le quita turno a esa lista, pero tampoco espera a que un cliente lo pida.

## Decisiones (todas decididas)
| # | Decisión | Por qué |
|---|---|---|
| 1 | **Sí:** ovejas y cabras con arete o por cabezas, a elegir por lote | Las dos prácticas existen: se soportan ambas |
| 2 | **Sí:** muertes del día y sanidad mínima en la primera versión **de lotes** (E-b) | Sin ellas se vendería carne en retiro sin aviso |
| 3 | **Sí** a los topes 0.5 %/3, 1 %/2 y 0. **Ajuste:** los dos son `auditada: true`, solo por empresa, con motivo y rastro permanente | GP-18 = c. Subir el tope debilita el control contra ventas escondidas como muertes |
| 4 | **Toda la captura** pide causa | Es un solo hecho y es más simple |
| 5 | **Sí**, con `muertes.crear`, pero **solo muerte y eutanasia**. Robo, extravío, consumo, donación y devolución siguen pidiendo `bajas.crear` | El galponero anota el día malo sin abrir otra salida |
| 6 | **Sí:** caballos, burros y mulas con nombre o arete | Ya estaba en §22.6.4 |
| 7 | **Sí:** la cría de yegua con burro, o de burra con caballo, nace `mular` | Ya estaba en §22.6.4. Un potro sería un dato falso. Es biología: no se configura |
| 8 | Instalaciones **al final de E-b** | GP-19 = a dice dónde viven, no cuándo |
| 9 | **No** se ofrece como solución para granja de postura. Sí se pueden llevar gallinas por cabezas, con aviso de que aún no lleva huevos ni su retiro | Sirve a la finca con 20 gallinas sin prometer de más |
| 10 | **Sí se programa**, con la prioridad de arriba | Regla de seguir avanzando sin frenar la primera finca |
| 11 | Los descartes **cuentan** para el tope | Si no, serían la salida fácil. El ganadero lo confirma antes de E-b1 |

**Se aceptan los tres desacuerdos del arquitecto** (mula, nombre en vez de arete y columna «Manejo» en Excel) y sus decisiones técnicas: saldo calculado del libro, retiro congelado en la entrada y `aplicaciones` ampliada.

## Ajustes obligatorios al plan
1. **Fincas:** las dos funciones `security definer` nuevas devuelven toda la empresa. Quien las llame filtra por las fincas que el usuario ve, como dice `0021`, con prueba en E-b1 y E-b6. Al trasladar un lote completo, quien lo recibe ve su historia: se acepta y se anota.
2. **Retiro de leche:** en ovejas y cabras se confirman también los días de leche, desde E-a2.
3. **Empresa que no cambia nada:** sigue con bovinos y búfalos, sin menús ni textos nuevos. Es condición para publicar E-a.
4. **Cifras configurables:** días de destete, meses de adulto, topes y días de diagnóstico son valores iniciales por empresa, no normas.
5. **Granja de cerdos con cerdas:** servicio y parto quedan bloqueados con mensaje claro. Mientras tanto, los nacimientos se anotan en el lote. No se ofrece como manejo reproductivo completo.

## Consultas a especialistas
- **`experto-ganadero`, antes de E-a1:** pesos típicos (12) y razas iniciales (13). Un peso vacío no puede contar 0 en la carga del potrero sin que el reporte lo advierta. Los días de diagnóstico y entre partos (14) no frenan.
- **`contador-guatemala`, antes de GA-2:** V-E10, faltante al cerrar el lote y V-E6. No frenan E-a ni E-b. Hasta entonces la pantalla no dice que una muerte sea deducible ni que esté libre de IVA.
- **Sin confirmar:** texto del SINART y registro de granjas (V-E8). El dispositivo oficial queda opcional, la guía avisa sin bloquear y el campo del registro no entra.

## Casos raros con salida manual
Se aprueba la tabla del §9 del plan. Esquila, herraje, microchip, enlace con Activos fijos, Excel del inventario inicial de lotes e identificar una cabeza quedan para después.

## Texto para `docs/modulos/diseno-ganaderia.md`
> **Respuesta del representante del usuario (2026-12-26), GAN-E.** Primera entrega: ovejas, cabras, caballos, burros y mulas por animal (E-a). Después, el núcleo de lotes (E-b1 a E-b8, con instalaciones al final) y luego cerdos y aves (E-c); huevos y camadas van a continuación. Queda en «Después» de la lista de la primera finca: no le quita turno ni espera a que un cliente lo pida. Ovejas, cabras y cerdos se llevan con arete o por cabezas, a elegir por lote; las aves, siempre por cabezas. Tope diario de muertes y descartes sin causa: el mayor entre 0.5 % y 3 cabezas (aves), 1 % y 2 (cerdos), y 0 (ovejas y cabras); se cambia por empresa, con motivo y auditoría. Si se pasa, toda la captura pide causa. Quien anota muertes puede guardar también esas, pero solo muerte y eutanasia. Caballos, burros y mulas llevan nombre o arete, y el cruce de caballo y burro nace mula. No se ofrece para granjas de postura hasta tener huevos. Fuera de bovinos y búfalos se confirman los días de retiro de la etiqueta, también los de leche. La empresa que no cambia su configuración sigue viendo solo bovinos y búfalos. Los reportes de lotes respetan las fincas del usuario. Sustituye de §22.5 el lote «mixto» y la tabla `existencias_de_lote`. Nada se escaló al dueño, que puede cambiar cualquiera de estos puntos.

## Consulta posterior: experto ganadero (2026-12-26; manda sobre las reglas y el plan)

**Veredicto: correcto con ajustes.** Los pesos y las razas de abajo se pueden cargar en E-a1. Son valores iniciales de práctica y opinión mía, no norma. La decisión 11 queda confirmada, con dos precisiones. No escribí ni corrí nada.

## 12. Pesos típicos (kg) para `pesos-tipicos.ts`
| Especie | Hembras | Machos |
|---|---|---|
| `ovino` | cordera 10, borrega 24, **oveja 35** | cordero 11, borrego 27, capon 38, **carnero 48** |
| `caprino` | cabrita 10, cabra_de_reemplazo 25, **cabra 40** | cabrito 11, macho_joven 28, castrado 42, **macho_cabrio 55** |
| `equino` | potranca 170, **yegua 280** | potro 180, **caballo 300**, semental 330 |
| `asnal` | cria_de_burro 80, **burra 145** | cria_de_burro 80, **burro 150**, garanon 180 |
| `mular` | muleto 140, **mula 250** | muleto 140, **macho_mular 260** |

**Motivo**
- **Peso medio de la etapa:** no es el peso al nacer ni el máximo. Potros, crías de burro y muletos cubren de 0 a 36 meses, por eso parecen altos para una cría.
- **Ovejas:** 35 kg es un punto medio. La criolla del altiplano ronda 27 kg (carnero 35); la Black Belly, 40 a 50 (macho 60 a 85).
- **Burros:** un estudio del sureste de México da 147 kg en hembras y 152 en machos.
- **Caballos y mulas:** el valor es para la bestia criolla de trabajo. Un Cuarto de Milla ronda 500 kg y hay que pesarlo.
- **Efecto, con la UA de 450 kg:** 100 ovejas son 7.78 UA; 10 caballos, 6.67. El último pesaje siempre manda sobre el típico.

**Para el programador**
- La prueba «una categoría sin peso conocido…» de `carga-animal.prueba.ts` usa `equino`/`yegua` y fallará al cargar la tabla. Con dos yeguas daría 1.24 UA. Debe probar el peso vacío con una categoría inexistente.
- `unidadesDelGrupo` sigue devolviendo 0 si falta el peso. El reporte debe decir cuántas cabezas quedaron sin peso.

## 13. Razas iniciales para `razas-iniciales.ts`
| Especie | Lista |
|---|---|
| `ovino` | Criolla, Pelibuey, Black Belly, Dorper, Katahdin, Hampshire, Corriedale, Cruzada |
| `caprino` | Criolla, Nubia, Saanen, Alpina, Toggenburg, Boer, Cruzada |
| `equino` | Criollo, Cuarto de Milla, Pura Raza Española, Iberoamericano, Peruano de Paso, Árabe, Cruzado |
| `asnal` | Criollo, Cruzado |
| `mular` | Sin lista (`[]`) |

**Motivo**
- **Listas cortas y editables:** pelo para tierra caliente, lana para el altiplano, leche y carne en cabras, trabajo y silla en caballos.
- **La mula es un cruce, no una raza:** la raza ya es opcional. Si se quiere, se anota en `detalleDeRaza` («yegua criolla x burro»).
- **Siembra:** `SembrarRazas` no hace nada si ya existe alguna raza. Debe revisar especie por especie, como ya pide el plan.

## 11. Descartes y tope: **confirmada**
Los descartes del día suman con las muertes. En el galpón, el animal que se sacrifica por malo es pérdida igual que el muerto; si no contara, bastaría con cambiarle el nombre.
1. **«Descarte» es solo el animal sacrificado o eliminado sin venderse.** La gallina o cerda vieja que se vende va por Venta; la que se come, por Baja de consumo. Ninguna suma al tope. La pantalla debe decir «Descartes (sacrificados, no vendidos)».
2. **Si se pasa el tope,** la causa `eutanasia` para los descartes es correcta solo con esa definición.

En ovejas y cabras el tope es 0: toda muerte o descarte pide causa.

## Por cotejar (no frena E-a1)
- **Ovejas:** los 27 y 35 kg de la criolla los vi en el resumen de una búsqueda que cita un manual de Quetzaltenango de 2010, no en el original. No pude abrir las tablas de los informes de [USAC-DIGI 2022](https://digi.usac.edu.gt/bvirtual/informes/puicb/Inf-2022-04.pdf) ni de [ICTA-CRIA, San Marcos](https://www.icta.gob.gt/publicaciones/Informes%20Finales%20IICA-CRIA%202020/12%20OVINOS/Caracterizaci%C3%B3n%20Producci%C3%B3n-CUSAM-Rub%C3%A9n%20Ru%C3%ADz/CARACTERIZACION%20OVINA.pdf).
- **Black Belly y burros:** son cifras de México, también leídas en resumen ([burros](https://www.scielo.org.mx/pdf/rmcp/v16s4/2448-6698-rmcp-16-s4-11.pdf)).
- **Cabras, caballos y mulas:** no encontré pesos medidos en Guatemala. Tampoco hallé fuente para las categorías jóvenes de ninguna especie. Son estimación mía; conviene cotejarlos con pesajes de una finca.
- **Razas:** no hallé un listado oficial del MAGA. Las menos seguras son Hampshire, Corriedale, Katahdin y Toggenburg.

**Pregunta para el representante (no frena):** ¿los pesos típicos se podrán cambiar por empresa? Hoy están fijos en el código. Recomiendo que sí, más adelante: una finca de Dorper o de Cuarto de Milla se aparta bastante de estos valores. Mientras tanto, se corrige pesando.

## Reglas

# Dictamen GAN-E0d y GAN-E1 (núcleo de lotes y otras especies)

**Veredicto: correcto con ajustes.** El saldo de cabezas por lote con libro de movimientos es la forma correcta. Lo escrito falla en siete puntos y trae de más para empezar. Leí el código y el diseño; no corrí pruebas.
Marcas: **[N]** norma, **[P]** práctica, **[O]** mi opinión.

## 1. Qué hay de verdad en el código
| Hecho | No existe |
|---|---|
| Catálogo de 9 especies. `bajas` admite `lote_id` y `cabezas`; las líneas de conteo admiten `lote_id`; el pesaje por muestra y el alimento van por lote; el ordeño va por especie | Instalaciones, existencias, movimientos y sanidad de lote, esquila, herraje |
| Solo se manejan bovinos y búfalos | Categorías, destete, razas y pesos típicos de las otras 7 especies |
| | Baja, venta y compra de cabezas de lote: `salidas-del-hato.ts` fija `loteId: null, cabezas: 1` y la compra cuenta filas de animales |

**Lo que se rompe si solo se «habilita»:**
- `ESPECIES_DE_LA_FASE_1` es a la vez lo permitido y el valor por omisión. Al ampliarla, a toda empresa que no cambió la opción le aparecen cerdos y gallinas. Hay que separarlas; por omisión siguen bovino y búfalo.
- `crias-del-parto.ts` rechaza el parto si la especie no tiene regla de categoría.
- `registrar-servicio.ts` solo exige que el padre sea macho: un toro podría servir a una oveja. Debe ser de la misma especie (salvo caballo con burra y burro con yegua).
- El conteo de vientres (`esVientre`) y las crías al pie solo conocen nombres bovinos. El cliente tiene su propia lista de categorías, y «vaca», «toro» o «ternero» aparecen en 29 archivos.

## 2. Qué corregir de §22
| # | Lo escrito | Problema | Regla |
|---|---|---|---|
| 1 | Ovejas y cabras solo por animal | Muchos rebaños no llevan arete, y la compra lo exige **[P]** | Aves: siempre por cabezas. Cerdos, ovejas y cabras: con arete o por cabezas, a elegir **por lote**. Bovinos, búfalos y equinos: por animal |
| 2 | Lote «mixto» | Confunde conteo y saldo | Se quita. Las cerdas van en un lote identificado y los lechones en otro por cabezas |
| 3 | `movimientos_de_lote` sin finca | Al trasladar el lote, los reportes pasados cambian de finca | Cada movimiento guarda su `localidad_id` |
| 4 | Solo se cuida que el saldo de hoy sea ≥ 0 | Una venta con fecha atrasada deja negativo un día pasado | El saldo debe ser ≥ 0 **todos los días** desde esa fecha. En un mismo día, primero entradas y luego salidas. Vale también al anular |
| 5 | `nacimiento` exige parto y `mortalidad` exige registro diario | Esas piezas llegan en E2 y E3 | Enlaces opcionales. `clave_de_captura` en el movimiento, por la mala señal |
| 6 | Umbral de mortalidad solo en % | Con 20 gallinas, 0.5 % es 0: cada muerte pediría causa | El mayor entre % y un mínimo de cabezas |
| 7 | La sanidad del lote llega en E2 | Se vendería pollo en retiro sin aviso | Aplicación mínima al lote desde E1 |

**Categorías confirmadas, con cambios:**
- `cria_de_burro` y `muleto` van en las listas de hembras **y** de machos, porque todo animal lleva sexo.
- Se agrega `otra_ave` (chompipes, patos), con el tipo escrito en la línea genética.
- `lechon`, `destetado`, `cerdo_de_engorde` y todas las de aves son solo de lote.

| Propuesta de categoría **[O]** | Cría → destete | Adulto |
|---|---|---|
| Ovejas | cordera/cordero → borrega/borrego (75 días) | oveja al parir; carnero si es reproductor de 12 meses; capón si está castrado |
| Cabras | cabrita/cabrito → reemplazo/macho joven (75 días) | cabra al parir; macho cabrío si es reproductor de 12 meses; castrado |
| Caballos, burros y mulas | potranca/potro, cría de burro, muleto | 36 meses, o al parir |
| Cerdas | primeriza | cerda al parir |

Se configuran por empresa: especies, días de destete, meses de adulto y umbral de mortalidad.

## 3. Reglas del núcleo (E1)
1. **Lote por cabezas:** una especie, una finca, una propiedad. La forma de manejo y la propiedad no cambian si ya hay movimientos.
2. **Entradas:** inventario inicial, compra, nacimiento, recibido de tercero y otra alta (con detalle). En la compra entran **las cabezas vivas recibidas**, no las facturadas.
3. **Muertes del día:** lote, muertes, descartes, guardar. Tope sin causa: aves 0.5 % o 3 cabezas; cerdos 1 % o 2; ovejas y cabras 0. El % es sobre el saldo al empezar el día, redondeado hacia abajo. Se suma lo ya anotado ese día. Lo que pase se registra como baja con causa; el soporte avisa y no bloquea, como hoy (GP-18 = c).
4. **Venta:** líneas de lote, categoría y cabezas, todas de una finca. Cada línea crea una baja. No se mezclan animales con arete y cabezas en la misma venta.
5. **Pasar cabezas:** a otro lote de la misma especie y propiedad, o a otra categoría, siempre con salida y entrada iguales. Entre fincas es un traslado con guía.
6. **Retiro:** al aplicar un producto, en especies que no son bovino ni búfalo **se confirman los días de la etiqueta** (los del catálogo suelen ser de bovino). Las cabezas que pasan a otro lote llevan su retiro: el destino queda con la fecha más larga. Se fuerza como hoy, con permiso y motivo.
7. **Conteo por lote y cierre:** lo que falta es una baja y lo que sobra, otra alta con detalle. Nunca hay ajuste silencioso. El lote cierra solo con saldo 0.
8. **Anular:** con motivo, auditoría y respeto al cierre de Ganadería. No se anula una compra si ya no quedan esas cabezas.
9. **Dos celulares a la vez:** se bloquea la fila del lote. El segundo recibe «Quedan 4».
10. **Reportes:** `CabezasDelHato` suma los lotes en existencias, movimiento y mortalidad. La muerte normal sale como «muerte», sin causa.

## 4. Ejemplo en cifras (pollo de engorde)
| Hecho | Cabezas | Saldo |
|---|---|---|
| Compra: 5,000 pagados + 100 de bonificación − 12 muertos al llegar | +5,088 | 5,088 |
| Muertes normales en 42 días | −150 | 4,938 |
| Ola de calor en un día (baja con causa) | −60 | 4,878 |
| Venta | −4,860 | 18 |
| Faltan al contar: extravío con detalle | −18 | 0, cierra |

- Mortalidad: 210 ÷ 5,088 = **4.13 %**.
- Muestra: 100 pollos, 230 kg → **2.30 kg** cada uno.
- Tope del primer día: 5,088 × 0.5 % = 25.44 → **25**.

## 5. Casos de prueba
1. 25 muertes el primer día pasan; 26 piden causa. Con 20 ya anotadas, otras 10 la piden.
2. 20 gallinas: 3 muertes pasan; 4 piden causa.
3. Entran 100 el 1 de febrero y 50 el 10. Venta de 120 fechada el 5: se rechaza (quedaría en −20), aunque hoy haya 150.
4. Saldo 10 y dos ventas de 6 a la vez: pasa una y la otra se rechaza.
5. 200 cerdos en la finca A; el 15 de marzo pasan 80 a la B. Al 14: A 200, B 0. Al 15: A 120, B 80. La empresa siempre tiene 200.
6. Retiro de 10 días aplicado el 1 de abril: la venta del 11 se rechaza y la del 12 pasa. Un lote que recibió 30 de esas cabezas queda igual.
7. Nacen 11 lechones, muere 1 y se destetan 10: 11 nacimientos, 1 muerte, final 10. La reclasificación suma 0.
8. Oveja servida el 1 de marzo de 2027: parto probable el 29 de julio. Pare 3: tres filas. Destete desde el 12 de octubre.
9. Anular la compra de 5,088 con 4,860 vendidos: se rechaza y dice qué anular antes.
10. Empresa que no tocó la configuración: sigue viendo solo bovinos y búfalos.
11. Oveja servida por un toro: se rechaza. Servicio a una mula: se rechaza.
12. Repetir la misma captura por mala señal: una sola muerte.
13. Un usuario de la finca A no ve lotes ni movimientos de la B.

## 6. Primera versión: qué entra y qué se recorta
**Orden** (respeta GP-17 = a):
- **E-a:** ovejas, cabras, caballos, burros y mulas por animal, con textos por especie.
- **E-b:** núcleo de lotes y sus pantallas (Ficha del lote, Muertes del día, Pasar cabezas, Vender).
- **E-c:** habilitar cerdos y aves.

| Se recorta | Salida mientras tanto |
|---|---|
| Esquila, herraje, microchip, enlace con Activos fijos | Observaciones del animal |
| Instalaciones completas | Solo finca, nombre, tipo y capacidad, ligadas al lote (GP-19 = a) |
| Retiros por especie | Días de la etiqueta en cada aplicación |
| Identificar una cabeza del lote | Raro. Baja y alta manual con detalle; infla el movimiento del hato |
| Excel de lotes | Son pocos: a mano |
| Parto de cerda con camada (E3) | `nacimiento` en el lote. Servicio y parto de cerdas quedan **bloqueados con mensaje claro**: hoy el sistema crearía una fila por lechón |
| Huevos, conversión e IEP (E2, E4) | **Una granja de postura todavía no queda servida**; no ofrecerla. Lo primero después: registro diario con huevos |
| Mula nacida de yegua | Raro. Alta manual como «otra», con su madre |
| Carga del potrero con cabezas de lote | El reporte lo advierte |

**[O]** Nada de esto hace falta antes del primer cliente: su lista todavía pregunta si tiene ganado.

## 7. Norma y consultas
- **[N]** El SINART (Acuerdos 119-2026 y 120-2026) crea de inmediato los programas bovino y porcino, con dispositivo oficial DIIO para bovinos y DIO para cerdos, y una guía única. Aves y equinos vendrán después, de forma gradual. Lo sé por prensa; **no pude leer el acuerdo**. Por eso el DIO queda opcional y la guía avisa sin bloquear, también en aves y cerdos.
- **Sin confirmar:** nombre y obligatoriedad del registro de granjas (V-E8). Ese campo no entra todavía.

**Para `contador-guatemala`.** No frena E-a ni E-b, porque el módulo todavía no contabiliza ganado; sí frena GA-2:
- V-E10: ¿la muerte normal sin acta es deducible y sin IVA por faltante?
- Los 18 que faltan al cerrar, ¿son merma normal o faltante gravado?
- V-E6: el caballo de trabajo como activo fijo. La clase «Semovientes de trabajo» ya existe, al 20 %; no pude verificar esa tasa en la ley.

**Para `representante-del-usuario`:**
| Pregunta | Recomiendo |
|---|---|
| ¿Ovejas y cabras también por cabezas? | Sí |
| ¿Adelantar a E1 las muertes del día y la sanidad mínima del lote? | Sí; sin ellas el lote no sirve |
| ¿Topes de 0.5 %/3 y 1 %/2, configurables por empresa? | Sí |
| ¿Ofrecer aves de postura antes de tener huevos? | No |

**Fuentes:** [La Hora, SINART](https://lahora.gt/?p=992543) (15 de julio de 2026); diseño §22 y código de `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/ganaderia`. Los umbrales, edades y categorías son práctica y opinión mía, no norma.

## Plan técnico

# Plan técnico GAN-E: otras especies y núcleo de lotes

Leí el código de `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b` (commit `29f2ccaa`), `docs/modulos/diseno-ganaderia.md` §22 y el dictamen. No escribí archivos, no corrí pruebas y no abrí la base. Rutas relativas a `servidor/src/modulos/ganaderia/`, salvo indicación.

## 0. Resumen
- **Forma elegida:** un libro de cabezas por lote (`movimientos_de_lote`), del que se calcula el saldo. No se guarda copia del saldo.
- **Tamaño:** 14 entregas: 3 de E-a, 9 de E-b y 2 de E-c. Unas 5 migraciones, desde `ganaderia/0027`.
- **Tablas nuevas:** 2 (`movimientos_de_lote` e `instalaciones`). Se amplían `lotes`, `aplicaciones` y los `check` de categorías.
- **Prueba temprana:** ovejas y cabras quedan habilitadas en E-a, así que el núcleo se prueba con ellas antes de abrir cerdos y aves.
- **Me aparto del dictamen en tres puntos:** la mula nacida de yegua sí entra, el nombre puede sustituir al arete en caballos, burros y mulas, y los lotes sí se distinguen en el Excel que ya existe (§8).

## 1. Qué hay de verdad
| Pieza | Estado |
|---|---|
| `bajas` con `lote_id`, `cabezas`, `categoria`, checks y dos políticas de padre | Hecho en la tabla; ningún caso de uso crea bajas de lote |
| `lineas_de_conteo.lote_id` con su único | Hecho en la tabla; `registrar-lineas-de-conteo.ts` lo pone siempre en `null` |
| `pesajes_de_lote`, `suministros` | Sirven sin cambios: solo piden lote abierto y fecha, no cuentan animales |
| `ordenos.especie` | Ya admite oveja y cabra |
| Eventos con `loteId` y `cabezas` | Contrato listo; nadie los emite así |
| `CabezasDelHato` | Puerto listo; su única fuente son los animales (`loteId: null`) |
| `aplicaciones.animal_id` | **`not null`**: hoy no hay sanidad de lote |
| `lotes` | Sin forma de manejo, propiedad, línea genética ni instalación |

**Fallas que el dictamen no nombra y hay que cubrir:**
1. **`SalidasDelHato.anular`** sale con `if (animalId === null) return;` después de guardar. Anular una baja de lote no dejaría auditoría ni evento.
2. **`AnularCompra`** exige `compra.animales.length === compra.cabezas`: toda compra de lote sería imposible de anular.
3. **`CerrarLote` y `EliminarLote`** solo cuentan animales. Un lote con 5,000 pollos se podría cerrar.
4. **`SembrarRazas`** no actúa si ya hay alguna raza. Quien habilite ovejas después no recibiría sus razas.
5. **`RegistradorDeAplicacion`** toma los días del producto si no se dan. En ovejas aplicaría en silencio el retiro de bovino, ya desde E-a.
6. **`exigirPadreMacho`** tampoco revisa la especie al dar de alta (`referencias-del-animal.ts`), no solo en el servicio.
7. **Listas bovinas fijas** también en `destete.ts`, `ganado-ajeno.ts` (crías al pie), `categoria-contra-la-edad.ts` (etapas), `pesos-tipicos.ts` y `lotes.columnas.ts`.
8. **`pesoTipicoKg` nulo** cuenta 0 UA. Sin pesos típicos, las ovejas pastorearían «gratis».
9. **Editor por especie del cliente** (`valores-por-especie.ts`) solo admite enteros desde 1: no sirve para 0.5 % ni para 0.
10. **Bajas en listas:** `consultas-de-bajas.drizzle.ts` filtra por la finca del animal. Una baja de lote desaparecería al filtrar por finca.

## 2. Decisiones técnicas
| Punto | Opciones | Elegida y por qué |
|---|---|---|
| Saldo | a) tabla `existencias_de_lote` como copia; b) calcularlo del libro | **b**. Una sola verdad y pocas filas por lote. El `check (cabezas >= 0)` de la copia solo cuida el saldo de hoy, y la regla es de todos los días. Lo cuidan el caso de uso y un disparador diferido (precedente: `planilla/0130`, `0132`, `0142`) |
| Dos celulares | — | `select … for update` de la fila del lote antes de leer el saldo. Si son dos lotes, en orden de id, para no trabarse |
| Sanidad de lote | a) tabla `aplicaciones_de_lote`; b) ampliar `aplicaciones` | **b**, como `bajas`. Reutiliza descarga de bodega, anulación, clave de captura y auditoría |
| Retiro heredado | a) recorrer los pases hacia atrás; b) congelar la fecha en la entrada | **b**. Con a, si el lote de origen está en una finca que el usuario no ve, RLS esconde la aplicación y se vendería carne en retiro sin aviso |
| Traslado parcial entre fincas | a) documento nuevo; b) `traslados` | **b**: guía, correlativo y documentos ya funcionan |
| Reportes | a) reescribir las funciones; b) dos funciones nuevas que el puerto suma | **b**: no se toca lo probado |
| Checks de categorías | por entrega o todos juntos | **Juntos en `0027`**, para las 9 especies. Lo que se puede usar lo decide `ESPECIES_MANEJADAS` |

## 3. Tablas

### 3.1 `0027` (E-a): especies
- **`animales_categoria_de_la_especie`:** pares nuevos, sin las categorías que son solo de lote.
- **`lineas_de_conteo_categoria_de_la_especie`:** todos los pares.
- **`categorias_de_animales_categoria_valida`:** todas las categorías.
- **`animales_arete_obligatorio`:** `arete is not null or origen = 'nacimiento' or (especie in ('equino','asnal','mular') and nombre is not null)`.

Datos existentes: ninguno cambia, porque los `check` solo se ensanchan.

| Especie | Hembras (de joven a adulta) | Machos | Solo de lote |
|---|---|---|---|
| ovino | cordera, borrega, oveja | cordero, borrego, capon, carnero | — |
| caprino | cabrita, cabra_de_reemplazo, cabra | cabrito, macho_joven, castrado, macho_cabrio | — |
| equino | potranca, yegua | potro, caballo, semental | — |
| asnal | cria_de_burro, burra | cria_de_burro, burro, garanon | — |
| mular | muleto, mula | muleto, macho_mular | — |
| porcino | primeriza, cerda | verraco | lechon, destetado, cerdo_de_engorde |
| ave | — | — | pollo_de_engorde, pollita, polla, gallina, gallo, otra_ave |

- El orden importa: `proponerCategoria` nunca baja de rango.
- `categoriasDe` debe quitar repetidas (`cria_de_burro`, `muleto`).
- Un lote por cabezas admite también las categorías de hembra y macho (30 ovejas sin arete).

### 3.2 `0028` (E-b1): `lotes` y `movimientos_de_lote`
**`lotes`, columnas nuevas**
| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `manejo` | text | no, `default 'por_animal'` | `in ('por_animal','por_cabezas')`. Aves: solo `por_cabezas`. Bovino, bubalino, equino, asnal y mular: solo `por_animal`. Porcino, ovino y caprino: cualquiera |
| `propiedad` | text | sí | `(manejo = 'por_cabezas') = (propiedad is not null)`; lista de `PROPIEDADES` |
| `propietario_id` / `propietario` / `porcentaje_propio` | uuid / text / igual que en `propiedades_de_animales` | sí | Los mismos `check` de `propiedades_de_animales` |
| `linea_genetica` | text | sí | 1–80. Obligatoria si entra `otra_ave` (dominio) |

Los lotes existentes quedan `por_animal`, sin convertir datos. `manejo` y propiedad se bloquean con el primer movimiento.

**`ganaderia.movimientos_de_lote`**
| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id`, `empresa_id` | uuid | no | Únicos `(id)` y `(id, empresa_id)` |
| `lote_id` | uuid | no | FK compuesta a `lotes (id, empresa_id)`, **sin** cascada |
| `localidad_id` | uuid | no | FK a `localidades`: la finca de ese día |
| `fecha` | date | no | Dominio: no futura, no anterior al inicio del lote, Ganadería abierta |
| `tipo` | text | no | Entradas: `alta_inicial`, `compra`, `nacimiento`, `recibido_de_tercero`, `otra_alta`, `paso_entrada`, `traslado_entrada`. Salidas: `muerte`, `descarte`, `baja`, `paso_salida`, `traslado_salida` |
| `categoria` | text | no | Lista de todas; el par con la especie lo revisa el dominio |
| `cabezas` | integer | no | `between 1 and 1000000`; el signo sale del tipo |
| `peso_total_kg` | numeric(10,2) | sí | `> 0` |
| `compra_id`, `baja_id`, `traslado_id` | uuid | sí | FK compuestas; un `check` los exige según el tipo |
| `parto_id`, `conteo_id` | uuid | sí | FK compuestas, **opcionales** |
| `par_id` | uuid | sí | Obligatorio y exclusivo de pasos y traslados: une salida y entrada |
| `retiro_de_carne_hasta`, `retiro_producto_id` | date, uuid | sí | Van juntos, solo en entradas de paso o traslado; FK al producto |
| `detalle` | text | sí | 1–300; obligatorio en `otra_alta` |
| `clave_de_captura`, `renglon` | uuid, smallint `default 1` | sí / no | Único parcial `(empresa_id, clave_de_captura, renglon)`: una captura puede dejar 2 filas |
| `estado` + anulación, marcas, autoría | | | `check` de anulación completa, como `bajas` |

- **Índices:** `(lote_id, categoria, fecha)` y `(empresa_id, fecha)`, ambos `where estado = 'vigente'`. Parciales en `baja_id` (único), `compra_id`, `traslado_id`, `par_id`, `conteo_id`, `parto_id`. Además `localidad_id` y `retiro_producto_id`.
- **RLS:** `politicaPorEmpresa()` y `politicaPorPadreConAlcance({ padre: 'ganaderia.lotes', columna: 'lote_id' })`. Quien solo ve la finca A no puede escribir la entrada en un lote de B.
- **Límite de esa política:** quien ve hoy el lote ve toda su historia, también la de la finca anterior.
- **Privilegios** (`core/base-datos/restricciones-de-ganaderia.ts`): `{ sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION }`.

### 3.3 `0029` (E-b1, `--custom`)
- **Disparador** `constraint trigger … deferrable initially deferred`, al insertar o cambiar `estado`: bloquea el lote y rechaza si algún día queda negativo. El caso de uso revisa antes y da el mensaje claro; esto es la última defensa.
- **`ganaderia.cabezas_de_lotes_en_fecha(date)`** y **`ganaderia.movimientos_de_lotes(date, date)`**: `security definer`, empresa desde `app.empresa_id`, `search_path` fijo terminado en `pg_temp`, sin `execute` para `public`. Se declaran en `core/base-datos/ejecucion-de-funciones.ts`.
- **`create or replace` de `cabezas_sin_peso_al_alta`**, para sumar los lotes iniciales sin peso.
- **Permisos** para quien ya tenía otros (§5), en `core.rol_permisos` **y** `core.usuario_permisos`.
- **Auditoría permanente:** `ganaderia.lotes` entra en `core.recursos_de_auditoria_permanente`.

### 3.4 `0030` (E-b3): sanidad en `aplicaciones`
- `animal_id` pasa a nulo. Se agregan `lote_id` (FK compuesta e índice) y `cabezas integer`.
- Checks: `num_nonnulls(animal_id, lote_id) = 1` y `(lote_id is null) = (cabezas is null)`.
- Vías nuevas: `agua_de_bebida`, `aspersion`, `ocular`.
- RLS: la política de `animales` pasa a opcional y se suma la opcional de `lotes`, como en `bajas`.

### 3.5 `0031` (E-b9): `instalaciones`
- Columnas: `localidad_id`, `codigo`, `nombre`, `tipo`, `capacidad_cabezas` (nula), `activo`.
- Tipos: galpon, corral, maternidad, precebo, aprisco, caballeriza, establo, otro.
- RLS: empresa y `politicaPorAlcance(ALCANCE_DE_LOCALIDADES)`. Privilegios: `null`.
- `lotes.instalacion_id`: FK compuesta `(instalacion_id, empresa_id, localidad_id)`. Se vacía al trasladar el lote de finca.

## 4. Reglas que hay que dejar escritas
1. **Saldo diario:** suma por lote, categoría y día, acumulada; debe ser ≥ 0 desde la fecha tocada. Como en el día van primero las entradas, basta revisar el cierre de cada día. Vale también al anular.
2. **Base del tope de muertes:** saldo de ayer **más las entradas de hoy**. Sin eso, el primer día la base sería 0 y no daría 25.
3. **Tope:** `max(piso(base × %), mínimo)`, por lote y no por categoría. Suman muertes y descartes normales ya anotados ese día; las bajas con causa no suman.
4. **Si se pasa del tope:** toda la captura va como baja con causa, no solo el exceso. Los descartes de esa captura van en otra baja con causa `eutanasia`, para que «descarte» no sirva de escape.
5. **Lote cerrado:** no admite movimientos. Anular una venta de un lote ya cerrado pide reabrirlo.
6. **Pasar cabezas:** mismo día, especie y propiedad. Puede cambiar lote y categoría a la vez (el destete). Anular deshace las dos filas.
7. **Traslado del lote completo:** no anterior a su último movimiento. Solo se anula si es el último.
8. **Retiro del lote:** la fecha más larga entre sus aplicaciones vigentes y sus entradas con retiro, con fecha de aplicación o entrada ≤ la de la salida.
9. **Días de etiqueta:** fuera de bovino y búfalo, el servidor rechaza la aplicación si no llegan los días de carne (`retiro_sin_confirmar`), y los de leche si la especie se ordeña. Vale por animal, en serie y por lote.
10. **Compra y venta:** animales con arete **o** líneas de lote, nunca las dos. La compra solo entra a lotes propios de su finca. La venta crea una baja por línea.
11. **Conteo:** lo que falta va a baja y lo que sobra a `otra_alta`, ambos con `conteo_id`, para no registrar dos veces la misma diferencia.
12. **Cerdas:** servicio y parto se rechazan con mensaje claro mientras `destinoDeLasCrias = 'lote'`.

## 5. Permisos, configuración, auditoría y Excel
| Permiso | Uso | Quién lo recibe por migración |
|---|---|---|
| `ganaderia.muertes.crear` (nuevo) | Muertes del día, también con causa | Quien tenía `ganaderia.bajas.crear` |
| `ganaderia.lotes.anular` (nuevo) | Anular entradas, muertes y pasos | Quien tenía `ganaderia.bajas.anular` |
| `ganaderia.instalaciones.{ver,crear,editar,eliminar,importar,exportar}` (nuevos) | Catálogo | Nadie; el acceso total los incluye |
| Existentes | Entradas: `animales.crear`. Pasar: `lotes.editar`. Entre fincas: `traslados.crear`. Otras bajas, compras, ventas, conteo y sanidad: los suyos. Ver saldos: `lotes.ver` | — |

**Configuración** (empresa e instalación):
- `ganaderia.especies.habilitadas`: el esquema acepta `ESPECIES_MANEJADAS`; el valor por omisión sigue en bovino y búfalo.
- `ganaderia.categorias.meses_de_adulto` (nueva): equino, asnal y mular 36.
- `ganaderia.categorias.meses_macho_reproductor`: ovino y caprino 12.
- `ganaderia.lotes.mortalidad_sin_causa_porcentaje` (nueva): ave 0.5; porcino 1; ovino y caprino 0.
- `ganaderia.lotes.mortalidad_sin_causa_cabezas` (nueva): ave 3; porcino 2; ovino y caprino 0.
- El editor muestra solo las especies habilitadas y admite 0 y decimales donde toca.

**Auditoría:** `anular` en `ganaderia.lotes` con el movimiento como estaba. Compras, ventas, bajas, traslados y sanidad conservan sus recursos.

**Excel:** la lista de Lotes (administración) suma «Manejo», «Propiedad» y «Línea genética», opcionales al importar. Los movimientos no se importan. Instalaciones importa y exporta con el generador.

## 6. Rutas
| Ruta | Qué hace |
|---|---|
| `GET /ganaderia/lotes/:loteId/movimientos` | Libro con saldo por día |
| `POST /ganaderia/lotes/:loteId/entradas` | Inventario inicial, nacimiento, recibido de tercero, otra alta |
| `POST /ganaderia/lotes/:loteId/muertes` | Fecha, categoría (si hay varias), muertes, descartes, causa opcional y clave. Sin causa y sobre el tope: `mortalidad_pide_causa`, con tope y ya anotadas |
| `POST /ganaderia/lotes/:loteId/pasos` | Pasar a otro lote de la misma finca o a otra categoría |
| `POST /ganaderia/movimientos-de-lote/:movimientoId/anulacion` | Entradas, muertes y pasos; los de compra, venta, baja o traslado se anulan en su documento |
| `POST /ganaderia/lotes/:loteId/aplicaciones` | Sanidad del lote |
| `/ganaderia/instalaciones` | Catálogo |

**Rutas que se amplían:**
- `POST /bajas`: animal, o lote con categoría y cabezas.
- `POST /compras` y `POST /ventas`: `lineasDeLote`.
- `POST /traslados`: lote por cabezas completo o parcial, con lote de destino.
- `PUT /conteos/:id/lineas`: `loteId`.
- `POST /conteos/:id/faltantes`: lote y cabezas. `POST /conteos/:id/sobrantes` es nueva.
- `GET /aplicaciones/en-retiro`: incluye lotes.

## 7. Entregas, en orden
Cada fila es un commit que un programador termina de una vez.

| # | Entrega | Archivos principales | Pruebas (caso del dictamen) |
|---|---|---|---|
| **E-a1** servidor | Catálogo: `ESPECIES_MANEJADAS` y `ESPECIES_POR_OMISION` en lugar de `ESPECIES_DE_LA_FASE_1`, categorías, propuesta, destete, crías al pie, etapas, pesos típicos, razas por especie y `0027` | `dominio/{especies,habilitacion-de-especies,categorias,categoria-propuesta,destete,ganado-ajeno,categoria-contra-la-edad,pesos-tipicos,razas-iniciales}.ts`, `configuracion.ts`, `sembrar-razas.ts`, `animales.restricciones.ts`, `conteos.reglas.ts`, `historiales-de-animales.tablas.ts` | 10; tabla de categorías por especie; razas al habilitar después |
| **E-a2** servidor | Especie del padre y de la cría, vientres por especie, etiqueta obligatoria, nombre en vez de arete, Excel | `registrar-servicio.ts`, `referencias-del-animal.ts`, `crias-del-parto.ts`, `indicadores-del-hato.ts`, `registrador-de-aplicacion.ts`, `identificacion-del-animal.ts`, `http/{animales,lotes}.columnas.ts` | 8 (reloj de prueba en 2027), 11 |
| **E-a3** cliente | Un solo diccionario de textos y categorías por especie; configuración; días de etiqueta en ficha y manga | `composables/animales/textos-de-animales.ts`, `reproduccion/{crias,pendientes-de-la-manga,edicion-de-servicio}.ts`, `configuracion/valores-por-especie.ts` y unos 20 archivos con «vaca», «toro» o «ternero» | Con solo bovinos, nada cambia en pantalla |
| **E-b1** servidor | `0028`, `0029`, dominio del libro (`saldo-diario.ts`, `movimiento-de-lote.ts`, `tope-de-mortalidad.ts`), repositorio, privilegios, permisos y configuración | Nuevos, más `lotes.tablas.ts`, `lote.ts`, `modulo.ts` | 1, 2, 3 en dominio; 13; aislamiento; disparador |
| **E-b2** servidor | Entradas, muertes, pasos, anular, cerrar y eliminar lote, saldos en lista y ficha. Impide meter animales con arete en un lote por cabezas | `aplicacion/casos-uso/lotes/`, `consultas-lotes.drizzle.ts`, `poner-en-lote-al-alta.ts` | 1, 2, 7, 12; dos muertes a la vez |
| **E-b3** servidor | `0030`, sanidad de lote, retiro heredado, lista «En retiro» | `aplicaciones.*`, `registrador-de-aplicacion.ts`, `consultas-aplicaciones.drizzle.ts` | 6 en dominio y consulta |
| **E-b4** servidor | Bajas, compras y ventas de lote, con sus anulaciones | `SalidasDeLote` (nueva), `registrar-compra.ts`, `anular-compra.ts`, `registrar-venta.ts`, `anular-venta.ts`, `consultas-de-bajas.drizzle.ts`, esquemas http | 3, 4, 6, 9; auditoría al anular |
| **E-b5** servidor | Traslados y conteo por lote | `trasladar.ts` (delega en `trasladar-cabezas.ts`), `anular-traslado.ts`, `casos-uso/conteos/` | 5; faltante y sobrante una sola vez |
| **E-b6** servidor | Reportes: existencias, movimiento, mortalidad y revisión del cierre de carga | `cabezas-del-hato.drizzle.ts`, `mortalidad.ts` | 5, 7; ejemplo del pollo completo; el movimiento cuadra |
| **E-b7** cliente | Formulario y ficha del lote, Muertes del día, Pasar cabezas, entradas, anular | `FormularioDeLote.vue`, `FichaDeLote.vue` (partir en secciones: ya pasa de 100 líneas), página nueva `MuertesDelDia.vue` | Reintento con la misma clave; 360 px |
| **E-b8** cliente | Lotes en compra, venta, baja, traslado, conteo, sanidad y reportes | `composables/salidas/`, `conteos/`, `traslados/`, `sanidad/`, `reportes/` | Edición sin Vue de cada formulario |
| **E-b9** ambos | Instalaciones con el generador, `0031`, selector en el lote | `generador/definiciones/ganaderia/instalacion.ts` | Aislamiento; instalación de otra finca |
| **E-c1** ambos | Habilitar `porcino` y `ave`, bloqueo de cerdas, topes, semillas de razas, textos | `especies.ts`, `hembra-que-se-reproduce.ts` | 1, 2, 7 por la API; cerda bloqueada |
| **E-c2** QA | Recorrido en celular: ejemplo del pollo, cerdos entre fincas, ovejas sin arete, usuario de una finca | `pruebas-qa` | Los 13 casos |

- **Dependencias:** E-b3 va antes de E-b4, para que nunca exista venta de lote sin revisión de retiro.
- **En paralelo:** E-a3 con E-b1, y E-b9 con E-b7. E-b9 puede quedar para después sin frenar nada.
- **Exposición:** las pantallas de lotes salen en E-b7 y E-b8, cuando el servidor ya está completo.
- **Documentos:** cada entrega actualiza `docs/modulos/diseno-ganaderia.md` (§22.5 queda sustituido) y la bitácora de `docs/PLAN.md`.

## 8. Desacuerdos con el dictamen
1. **Mula nacida de yegua:** conviene incluirla. Si se permite servir una yegua con un burro, el parto crearía un potro, que es un dato falso. `especieDeLaCria(madre, padre)` cuesta lo mismo que bloquearlo. Con padre escrito a mano, la cría sale de la especie de la madre y se corrige a mano.
2. **Caballos sin arete:** el dictamen no lo menciona, pero la base lo exige. Sin este cambio, nadie registra un caballo por su nombre.
3. **Excel de lotes:** ya existe. Sin la columna «Manejo», importar un lote de aves fallaría.

## 9. Casos raros: salida manual
| Caso | Salida |
|---|---|
| Aplicación con fecha atrasada después de pasar cabezas | Anular el paso, anotar la aplicación y repetirlo |
| Aplicación anulada cuyo retiro ya heredó otro lote | Forzar con permiso y motivo |
| Destete de potros | No cambia de categoría: se anota en observaciones |
| Lote ajeno (pastaje) en «Ganado ajeno» | El reporte advierte que no incluye lotes por cabezas |
| Mortalidad de un lote que empezó y cerró en el período | El reporte da porcentaje vacío; el correcto (4.13 %) sale en la ficha del lote, sobre lo que entró |
| Lote por cabezas en potrero | No lleva potrero, no carga el potrero y no aplica «potrero obligatorio»; el reporte lo advierte |
| Propósito en Existencias | Sale de la finalidad del lote; «otro» se muestra como cría |

## 10. Preguntas abiertas
**Para `representante-del-usuario`**
| # | Pregunta | Recomiendo |
|---|---|---|
| 1 | ¿Ovejas y cabras también por cabezas, a elegir por lote? | Sí |
| 2 | ¿Muertes del día y sanidad mínima del lote desde la primera versión? | Sí |
| 3 | ¿Topes de 0.5 %/3 (aves), 1 %/2 (cerdos) y 0 (ovejas y cabras), configurables por empresa? | Sí |
| 4 | Al pasar el tope, ¿toda la captura pide causa o solo el exceso? | Toda: es un solo hecho y es más simple |
| 5 | ¿Quien anota muertes puede guardar también las que piden causa, sin permiso de bajas? | Sí: si no, el galponero no podría anotar justo el día malo. Quedan en «Bajas sin soporte» |
| 6 | ¿Caballos, burros y mulas con nombre en vez de arete? | Sí |
| 7 | ¿Entra la mula nacida de yegua? | Sí (§8) |
| 8 | ¿Instalaciones ahora o después? | Al final de E-b; no frena nada |
| 9 | ¿Ofrecer gallinas de postura antes de tener huevos? | No. La pantalla avisa que todavía no lleva huevos |
| 10 | ¿Se programa GAN-E antes del primer cliente? | Solo si ese cliente tiene otra especie; si no, después |

**Para `experto-ganadero`**
- 11. ¿Los descartes del día cuentan para el tope junto con las muertes? Supuse que sí.
- 12. Pesos típicos por categoría de ovejas, cabras, caballos, burros y mulas, para la carga del potrero.
- 13. Lista corta de razas iniciales por especie.
- 14. Días para diagnóstico y mínimos entre partos en ovejas y cabras. Mientras tanto quedan sin valor y no hay lista «Por palpar» para ellas.

**Para `contador-guatemala`** (no frenan E-a ni E-b; sí GA-2)
- 15. V-E10: ¿la muerte normal sin acta es deducible y sin IVA por faltante?
- 16. ¿Lo que falta al cerrar un lote es merma normal o faltante gravado?
- 17. V-E6: el caballo de trabajo como activo fijo y su tasa.

**Sin confirmar en la norma:** el registro de granjas (V-E8) y el texto de los acuerdos del SINART. Ese campo no entra y el DIIO sigue opcional.

