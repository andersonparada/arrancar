# Finca con cerdos y reses: qué cambia (representante del usuario, 2026-12-27)

**Veredicto:** todo decidido; nada se escala. «Antes del primer día» sube de 24 a 26 trabajos: **PRECIO-VENTA** (ya en marcha) y **GAN-LABOR** (nuevo, corto). PL-GA y GA-2 no entran. Las camadas pasan antes de lo que falta de huevos.
Leí documentos y parte del código; no corrí pruebas. **Supuesto hasta que conteste el papá:** pocas cabezas, de carne, cría y engorde, sin ordeño para vender.

> **Corregido por los especialistas el 2026-12-27; donde contradiga lo de abajo, vale esto.** Dictámenes completos en `finca-ganado/`
> (`contador.md`, `ganadero.md`, `abogado.md`): cuentas y partidas, hoja de conteo para imprimir, labores y papeles, reglas laborales.
>
> - **Régimen fiscal:** falta preguntar el RTU. Define factura especial, deducciones y si conviene Primario o Pecuario.
> - **Valor del hato:** precio fijo por categoría, firmado por el contador. Solo así el jornal de animales va al gasto. Ata a GA-2.
> - **Dos cuentas de ganado, no una:** engorde y crías (1.1.29, corriente) y reproductor (1.2.11, no corriente), con dos conceptos de compra.
>   Se enlazan también para lo pagado con el dinero guardado, y así el contador no tiene que pasar nada a mano.
> - **La partida del mes** incluye además nacimientos, robo, extravío, donación y cambios de categoría.
> - **Toda res necesita arete** en el sistema (no basta el nombre). Aretar antes del conteo o usar número provisional marcado.
> - **Retiros de medicina anteriores al alta:** se anotan con la fecha del conteo y los días que faltan.
> - **Cerdos en dos lotes:** cría y engorde. El retiro vale para todo el lote.
> - **Excel de reses:** escribir siempre la categoría; vacía, una vaca parida entra como novilla.
> - **Entrada de cerdos:** motivo «Ya estaban (inventario inicial)».
> - **Cerco, corral o porqueriza nuevos** son mejora (activo), no jornal corriente. Reparar sí va en «Con los animales».
> - **Papeles:** carta de venta, guía de conducción y fierro en cada venta. Preguntar en la municipalidad y en la sede del MAGA.
> - **Quien cuida:** definir **antes de darlo de alta** sueldo mensual, día fijo de descanso y quién lo cubre. La esposa y los hijos del
>   cuidador que ayudan son trabajadores (Código de Trabajo, art. 139). PL-DESC-b solo sube si cobra por día, tarea o mixto y se le valora
>   comida o casa, o si tiene embargo.

## 1. Qué entra y cuándo

**Antes del primer día**

| Qué | Por qué |
|---|---|
| **PRECIO-VENTA** | Cada animal se vende a su precio. Ya habíamos dicho que subía a «antes» si el precio cambia en casi cada venta |
| **GAN-LABOR: hecho (2026-12-27)** (solo pantalla). En «¿En qué se trabaja?», con Ganadería encendida, agregar **«Con los animales»**, que guarda destino «Producción», y aclarar «Para toda la finca» | Hoy las opciones son siembra, toda la finca («se reparte entre las siembras») y «No es del campo». Quien cuida reses elegiría la segunda, y su jornal **inflaría el costo de la papaya**. Con «Producción» sin siembra, el código lo lleva a «Mano de obra de producción», sin tocar siembras |
| **Contar y cargar el hato** (sin código) | Sin la foto del primer día no hay existencia ni apertura correctas |
| **Cuentas de ganado** (sin código) | La nomenclatura sugerida no trae ninguna. Una compra de reses caería en «Gastos generales» y bajaría la utilidad |
| **Recorrido GAN-E-c2**, solo reses y cerdos | Ya está en marcha; lo que falle ahí se mide con la misma vara |

**Lo que no entra**

| Qué | Dónde queda | Mientras tanto |
|---|---|---|
| **PL-GA** | **No se programa como está.** Su diseño es anterior a «El día de la cuadrilla» y haría anotar a la gente en dos lugares | Labores de animales en Planilla, con su precio. Si alguien hace las dos cosas el mismo día, dos labores |
| **Costo por lote o animal, y partidas automáticas (GA-2)** | Después, **lista antes del 1 de enero de 2028**: su valuación solo puede empezar un 1 de enero | El contador hace una partida al mes por lo vendido, muerto o consumido, con el reporte «Movimiento del hato» |
| **Vender una sola vez** (Ganadería abre la venta en Ventas y cobros, GP-7 b) | Después. Sube a «Primer mes» si vende animales cada semana | Dos registros: la venta en Ganadería quita las cabezas; la de Ventas y cobros lleva el dinero y la factura. La de Ganadería no crea cobro ni ingreso |
| **Camadas (C)** | Después, pero primero en la fila de Ganadería | Lechones como entrada «Nacimiento» en su lote; servicios y partos, en el cuaderno |
| **Huevos (H3 a H6)** | Después | Cuaderno |

**Lado contable, a mano en 2027**
- **Compra con factura:** concepto «Compra de ganado», enlazado a una cuenta de activo biológico, no de gasto. El rol no muestra límite de rubro; pruébelo en el ensayo.
- **Compra sin factura:** si se paga con el dinero guardado como «Gasto», el contador la pasa a la cuenta de ganado. Si toca factura especial, lo dice él.
- **Venta:** producto **sin existencia**, con su concepto de ingreso. No se crea como artículo de bodega: pediría existencias que no hay.
- **Alimento propio:** el silo o el maíz entra a bodega como cosecha y sale por **Suministros** con el concepto «Alimento de animales».
- **Existencias al 30 de junio y 31 de diciembre:** el sistema da cabezas; el valor lo pone el contador, si su régimen lo obliga.

## 2. Orden de trabajo

| # | Trabajo | Nota |
|---|---|---|
| 1 | Unir lo pendiente (GAN-E-c2) y suite s71 | Ya empezado |
| 2 | **PRECIO-VENTA** y **GAN-LABOR** | Los dos antes del primer día |
| 3 | Terminar y unir **H1 y H2**, y **pausar ahí** | No se tira lo hecho; quedan ocultos |
| 4 | **Bono 14** | Tiene fecha (junio) y le toca a la finca. Hoy se paga como novedad; no confirmé si hay cálculo para toda la planilla |
| 5 | **C**, y luego **H3 a H6** | Cambia mi orden de hoy: sabemos que hay cerdos, no que haya gallinas |
| 6 | **Diseño de GA-2** (GAV-0d) | Segundo semestre de 2027 |

- C ya no espera a que H esté publicada. En el plan no vi que use sus tablas; `arquitecto-de-datos` lo confirma y renumera las migraciones.

## 3. Cinco preguntas para el papá

| Pregunta | Qué cambia |
|---|---|
| 1. ¿Cuántas reses y cuántos cerdos tiene? ¿Todos son suyos, o hay ajenos o a medias? ¿Tienen arete? ¿Tiene gallinas? | Reses con arete o nombre, por Excel; cerdos, por lote. Lo ajeno va marcado y fuera del valor de la finca. **Con gallinas y sin cerdas de cría, H va antes que C** |
| 2. ¿Vende leche? ¿Le paren las vacas y las cerdas, o compra animales para engordar? | Leche: se suma el ordeño al alta y al recorrido. Cerdas que paren: C queda en su lugar. **Solo engorde: C baja al final** |
| 3. ¿Cada cuánto compra y vende animales? ¿Por cabeza o por libra? ¿Le dan o da factura? | **Cada semana: la venta en un solo paso sube al primer mes.** Sin factura: lo ve el contador antes de la primera compra |
| 4. ¿Quién los cuida? ¿Le paga por eso? ¿Trabaja domingos? ¿Le da leche, maíz, comida o casa? | Si es la familia y no cobra, no va en Planilla. Domingos: el recargo ya está hecho. **Si algo de eso es parte del pago, PL-DESC-b sube a «antes»** |
| 5. ¿Les da su propio silo o maíz? ¿Matan animales para la casa? | Sí al alimento: bodega y Suministros. Sí a la casa: baja por «consumo», con aviso al contador |

## 4. Alta, roles y recorrido

**Hoja de alta, en este orden**
1. Soporte enciende Ganadería y marca **Bovinos y Cerdos** (Cerdos no viene marcado).
2. Después de las parcelas: potreros con su uso, porqueriza si quiere, y lotes. **Las cerdas de cría, una por una con ficha y arete**; el engorde y los lechones, **por cabezas** (el de engorde con arete no tiene categoría propia; corregido en PLANTILLA-FINCA-2).
3. El mismo día en que se cuenta el efectivo, contar los animales entre dos personas y firmar. Las reses se importan por Excel; los cerdos, con «Entrada», «Inventario inicial».
4. Anotar los **retiros de medicina vigentes**; si no, se podría vender carne en retiro.
5. Labores con «Con los animales»: cuidar, ordeñar, dar de comer, vacunar. **Cercos y chapeo de potreros también van ahí**, no en «Para toda la finca».
6. El contador importa la nomenclatura (ya trae las cuentas de ganado, PLANTILLA-FINCA-2) y enlaza a mano los conceptos **antes de la primera compra o venta**. El valor inicial va en su partida de Apertura.
7. Crear los productos «Res en pie» y «Cerdo en pie», sin existencia, con «El precio se pacta en cada venta» y «No pasa por bodega» (PRECIO-VENTA-2; detalle en el paso 14 de la hoja de alta, `lista-primer-cliente-finca.md`).

**Roles** (se suman aparte; los 103, 3 y 228 actuales no cambian). `seguridad` coteja las claves exactas con el catálogo:
- **Caporal, solo si cuida animales:** ver animales y lotes; ver y crear pesajes, sanidad y reproducción; anotar muertes en lotes por cabezas (`ganaderia.muertes.crear` y `ganaderia.lotes.ver`; **sin** `ganaderia.bajas.crear`: la muerte de una res y todo robo, extravío, consumo o donación los registra la dueña). **Sin precios.**
- **Oficina:** ver animales y lotes; ver y crear compras y ventas de ganado; ligar la venta con su documento. **No anula ni fuerza retiros.**
- **Contador externo:** ver y exportar los reportes; ver animales, lotes, compras, ventas, bajas, conteos y cierre.
- **Dueña:** bajas con causa, anulaciones, conteos y forzar retiros.

**Recorrido final (se suma a la tanda 4, en el Android)**
1. Un jornal de cuidar reses y otro de papaya, la misma persona y día: el costo de la papaya **no cambia** por el primero.
2. Comprar dos reses y diez cerdos, y ver la partida.
3. Aplicar medicina con retiro e intentar vender: se bloquea.
4. Vender una res al precio pactado, en los dos módulos, y cobrarla **una sola vez**.
5. Muerte de un cerdo, conteo, y «Movimiento del hato» cuadrado a mano.

## 5. Quién valida

| Especialista | Qué | Cuándo |
|---|---|---|
| `contador-guatemala` | Cuentas y enlaces de ganado; partida mensual y de apertura; compra sin factura, muerte sin acta y consumo de la casa; que el jornal de animales vaya al gasto del período en 2027 | **Antes del primer día** |
| `experto-ganadero` | Hoja de conteo inicial, categorías de cerdos, lista de labores y papeles para mover o vender animales; con `agronomo-guatemala`, potreros y silo | **Antes del primer día** |
| `abogado-laboral-guatemala` | Quien cuida todos los días: descanso, domingos, casa y comida; familiares que ayudan | **Antes de su primer pago** |
| Abogado y contador | Bono 14 | Antes de programarlo |

**Para el dueño:** nada que decidir; solo conseguir las cinco respuestas. Las más urgentes son la 1 y la 4.

## Texto para pegar

> **Respuesta del representante del usuario (2026-12-27): la primera finca tiene cerdos y reses.** Sustituye el supuesto de solo tabaco, milpa y papaya, y el orden de huevos y camadas decidido ese mismo día. Entran en «Antes del primer día» dos trabajos (quedan 26): el precio escrito al vender, porque cada animal se vende a su precio, y GAN-LABOR, que agrega «Con los animales» a «¿En qué se trabaja?» para que ese jornal no se reparta entre las siembras. También entran, sin código, el conteo y la carga del hato y las cuentas de ganado, que propone `contador-guatemala` y firma el contador de la finca. PL-GA no se programa como está diseñado: los jornales se anotan una sola vez, en Planilla. GA-2 sigue en «Después», lista antes del 1 de enero de 2028; durante 2027 el contador hace a mano una partida al mes. La compra de animales va a una cuenta de activo biológico, no a gasto; la venta se anota en Ganadería (cabezas) y en Ventas y cobros (dinero). Orden: precio al vender y GAN-LABOR; H1 y H2, y pausa; Bono 14; camadas; el resto de huevos; diseño de GA-2. Si hay gallinas y no cerdas de cría, huevos va antes; si solo engorda, camadas baja al final. Se supone una finca pequeña de carne hasta que el papá conteste cinco preguntas. Principios: no anotar dos veces a la gente, no dar cifras malas y no frenar el arranque por lo que tiene salida manual. Nada se escaló; el dueño puede cambiarlo.
